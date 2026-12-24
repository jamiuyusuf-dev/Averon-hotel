/* Run with: npm test   (uses a temporary data folder, never touches your real bookings) */
const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("os"), fs = require("fs"), path = require("path");

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "averon-test-"));
// set everything explicitly so a real .env is never used by the tests
Object.assign(process.env, { NODE_ENV: "test", SITE_URL: "http://site.test", ADMIN_EMAIL: "owner@example.com", ADMIN_PASSWORD: "test-password-123", HOTEL_EMAIL: "desk@example.com",
  PAYSTACK_SECRET_KEY: "sk_test_fake", PAYSTACK_WEBHOOK_SECRET: "whsec_fake", BREVO_API_KEY: "fake", BREVO_SENDER_EMAIL: "hotel@example.com", HOLD_MINUTES: "30",
  TURSO_DATABASE_URL: process.env.TEST_TURSO ? "libsql://fake.turso.test" : "", TURSO_AUTH_TOKEN: "t" });

// stand-ins for Paystack, Brevo and (optionally) Turso: no test touches the internet
const mails = [], charges = new Map(), realFetch = global.fetch;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
let sqlite;
global.fetch = async (url, o = {}) => {
  url = String(url);
  if (url.startsWith("https://api.brevo.com/")) { mails.push(JSON.parse(o.body)); return reply({ messageId: "1" }, 201); }
  if (url === "https://api.paystack.co/transaction/initialize") { const b = JSON.parse(o.body); charges.set(b.reference, { status: "abandoned", amount: b.amount, currency: "NGN" }); return reply({ status: true, data: { authorization_url: "https://checkout.paystack.test/" + b.reference } }); }
  if (url.startsWith("https://api.paystack.co/transaction/verify/")) return reply({ status: true, data: charges.get(url.split("/").pop()) });
  if (url === "https://fake.turso.test/v2/pipeline") {
    const { DatabaseSync } = require("node:sqlite"); sqlite ||= new DatabaseSync(":memory:");
    const { sql, args } = JSON.parse(o.body).requests[0].stmt;
    const st = sqlite.prepare(sql), vals = args.map(a => a.type === "null" ? null : a.type === "text" ? a.value : Number(a.value));
    const read = /^\s*SELECT/i.test(sql), rows = read ? st.all(...vals) : [], changes = read ? 0 : Number(st.run(...vals).changes);
    const cols = st.columns().map(c => ({ name: c.name }));
    const cell = v => v === null ? { type: "null" } : typeof v === "number" ? { type: "integer", value: String(v) } : { type: "text", value: v };
    return reply({ results: [{ type: "ok", response: { type: "execute", result: { cols, rows: rows.map(r => cols.map(c => cell(r[c.name]))), affected_row_count: changes } } }] });
  }
  return realFetch(url, o);
};
const server = require("../backend/server");
const mail = require("../backend/mail");
const crypto = require("crypto");

let base;
test.before(async () => { await server.ready; await new Promise(r => server.listen(0, () => { base = "http://127.0.0.1:" + server.address().port; r(); })); });
test.after(() => server.close());

let ip = 0; // a new address per request keeps the rate limiter out of the way
const iso = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const call = async (p, o = {}) => { const r = await fetch(base + p, { ...o, headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0." + (ip++), ...(o.headers || {}) } }); return { status: r.status, body: await r.json().catch(() => null), headers: r.headers }; };
const post = (p, b, h) => call(p, { method: "POST", body: JSON.stringify(b), headers: h });
const guest = { name: "Ada Obi", email: "ada@example.com", phone: "08012345678" };

test("pages and security headers", async () => {
  for (const p of ["/", "/rooms", "/rooms/classic-room", "/book", "/admin", "/manage", "/contact", "/about", "/gallery", "/experiences", "/payment"]) {
    const r = await fetch(base + p); assert.equal(r.status, 200, p);
    assert.ok(r.headers.get("content-security-policy"));
  }
  assert.equal((await fetch(base + "/nope", { headers: { accept: "text/html" } })).status, 404);
  assert.equal((await fetch(base + "/..%2f..%2fetc/passwd")).status >= 400, true);
  assert.equal((await fetch(base + "/sitemap.xml")).status, 200);
});

test("rooms and availability", async () => {
  const rooms = await call("/api/rooms"); assert.equal(rooms.body.rooms.length, 5);
  const a = await call(`/api/availability?checkIn=${iso(10)}&checkOut=${iso(12)}&adults=2`);
  assert.equal(a.body.nights, 2);
  assert.equal(a.body.rooms.find(r => r.slug === "classic-room").quote.roomTotal, 190000);
  assert.equal((await call(`/api/availability?checkIn=${iso(10)}&checkOut=${iso(10)}`)).status, 400);
  assert.equal((await call(`/api/availability?checkIn=2020-01-01&checkOut=2020-01-03`)).status, 400);
});

test("booking validates, prevents double booking of the last room, and can be cancelled", async () => {
  const stay = { room: "presidential-residence", checkIn: iso(20), checkOut: iso(22), adults: 2 };
  assert.equal((await post("/api/bookings", { ...stay, ...guest, email: "bad" })).status, 400);
  assert.equal((await post("/api/bookings", { ...stay, ...guest, adults: 9 })).status, 400); // too many guests
  const ok = await post("/api/bookings", { ...stay, ...guest, breakfast: true });
  assert.equal(ok.status, 201); assert.match(ok.body.booking.reference, /^AV-[0-9A-F]{8}$/);
  assert.equal(ok.body.booking.price.breakfast, 0); // included in the Residence
  const dup = await post("/api/bookings", { ...stay, ...guest }); assert.equal(dup.status, 409); // only 1 residence
  const overlap = await post("/api/bookings", { ...stay, checkIn: iso(21), checkOut: iso(23), ...guest }); assert.equal(overlap.status, 409);
  const back = await post("/api/bookings", { ...stay, checkIn: iso(22), checkOut: iso(24), ...guest }); assert.equal(back.status, 201); // back-to-back is fine
  const ref = ok.body.booking.reference;
  assert.equal((await post("/api/bookings/lookup", { reference: ref, email: "other@example.com" })).status, 404);
  assert.equal((await post("/api/bookings/lookup", { reference: ref.toLowerCase(), email: "ADA@example.com" })).status, 200);
  assert.equal((await post("/api/bookings/cancel", { reference: ref, email: guest.email })).body.booking.status, "cancelled");
  assert.equal((await post("/api/bookings", { ...stay, ...guest })).status, 201); // freed up again
});

test("price is calculated by the server", async () => {
  const r = await post("/api/bookings", { room: "classic-room", checkIn: iso(30), checkOut: iso(33), adults: 2, children: 0, ...guest, breakfast: true, transfer: true, total: 1 });
  const p = r.body.booking.price;
  assert.equal(p.roomTotal, 285000); assert.equal(p.breakfast, 12000 * 2 * 3); assert.equal(p.transfer, 45000);
  assert.equal(p.total, p.roomTotal + p.breakfast + p.transfer + p.service + p.vat);
});

const X = { "X-Requested-With": "averon" };
async function signIn(email, password) {
  const r = await post("/api/admin/login", { email, password }, X);
  return { status: r.status, h: { ...X, cookie: (r.headers.get("set-cookie") || "").split(";")[0] } };
}
const patch = (p, b, h) => call(p, { method: "PATCH", body: JSON.stringify(b), headers: h });
const book = async (offset, extra = {}) => (await post("/api/bookings", { room: "deluxe-city-view", checkIn: iso(offset), checkOut: iso(offset + 2), adults: 2, ...guest, ...extra })).body;
const verify = reference => post("/api/payments/verify", { reference });
const psRefOf = url => url.split("/").pop();
const subjects = () => mails.map(m => m.to[0].email + " | " + m.subject);

test("admin is protected and works", async () => {
  assert.equal((await call("/api/admin/bookings")).status, 401);
  assert.equal((await signIn("owner@example.com", "wrong")).status, 401);
  const { status, h } = await signIn("owner@example.com", "test-password-123");
  assert.equal(status, 200);
  const list = await call("/api/admin/bookings", { headers: h }); assert.ok(list.body.bookings.length >= 3);
  assert.equal((await patch("/api/admin/rooms/classic-room", { price: 100000, inventory: 14 }, { cookie: h.cookie })).status, 403); // no CSRF header
  assert.equal((await patch("/api/admin/rooms/classic-room", { price: 100000, inventory: 14 }, h)).status, 200);
  assert.equal((await call("/api/rooms")).body.rooms.find(r => r.slug === "classic-room").price, 100000);
  const b = list.body.bookings.find(x => x.status === "pending");
  assert.equal((await patch("/api/admin/bookings/" + b.id, { status: "confirmed" }, h)).status, 200);
  assert.ok((await call("/api/admin/overview", { headers: h })).body.pending >= 0);
  await post("/api/admin/logout", {}, h);
  assert.equal((await call("/api/admin/bookings", { headers: h })).status, 401); // session is really gone
});

test("guest and hotel are emailed on booking and cancellation", async () => {
  mails.length = 0;
  const { booking } = await book(40);
  await post("/api/bookings/cancel", { reference: booking.reference, email: guest.email });
  await mail.flush();
  assert.equal(mails.length, 4);
  for (const to of ["ada@example.com", "desk@example.com"]) assert.equal(subjects().filter(x => x.startsWith(to)).length, 2);
});

test("payment is verified, applied once, and refunds are flagged", async () => {
  const { booking, paymentUrl } = await book(50), ps = psRefOf(paymentUrl);
  assert.equal(charges.get(ps).amount, booking.total * 100);
  assert.equal((await verify(ps)).body.booking.status, "pending"); // not paid yet
  charges.get(ps).amount = 100; charges.get(ps).status = "success";
  assert.equal((await verify(ps)).body.state, "mismatch");
  charges.get(ps).amount = booking.total * 100; mails.length = 0;
  const [a, b] = await Promise.all([verify(ps), verify(ps)]);
  assert.equal(a.body.booking.status, "confirmed"); assert.equal(b.body.booking.paymentStatus, "paid");
  assert.equal(a.body.booking.email, undefined);
  await mail.flush(); assert.equal(mails.length, 2);
  const c = await post("/api/bookings/cancel", { reference: booking.reference, email: guest.email });
  assert.equal(c.body.booking.paymentStatus, "refund_due");
});

test("webhook needs a valid signature (new and old styles)", async () => {
  const { booking, paymentUrl } = await book(60), ps = psRefOf(paymentUrl);
  charges.get(ps).status = "success";
  const raw = JSON.stringify({ event: "charge.success", data: { reference: ps } });
  const send = headers => call("/api/paystack/webhook", { method: "POST", body: raw, headers });
  const t = Math.floor(Date.now() / 1000), sig = (k, d) => crypto.createHmac("sha512", k).update(d).digest("hex");
  assert.equal((await send({})).status, 401);
  assert.equal((await send({ "paystack-signature": `t=${t},v1=whk_1:${sig("wrong", t + "." + raw)}` })).status, 401);
  assert.equal((await send({ "paystack-signature": `t=${t},v1=whk_1:${sig("whsec_fake", t + "." + raw)}` })).status, 200);
  assert.equal((await send({ "x-paystack-signature": sig("sk_test_fake", raw) })).status, 200);
  assert.equal((await post("/api/bookings/lookup", { reference: booking.reference, email: guest.email })).body.booking.status, "confirmed");
});

test("unpaid holds expire; late payment gets the room back or a refund", async () => {
  const db = require("../backend/db");
  const stay = { room: "presidential-residence", checkIn: iso(70), checkOut: iso(72) };
  const lapse = ref => db.exec("UPDATE bookings SET hold_until = '2000-01-01' WHERE reference = ?", [ref]);
  const first = await book(70, stay);
  assert.equal((await post("/api/bookings", { ...stay, ...guest, adults: 2 })).status, 409);
  await lapse(first.booking.reference);
  charges.get(psRefOf(first.paymentUrl)).status = "success";
  assert.equal((await verify(psRefOf(first.paymentUrl))).body.booking.status, "confirmed"); // still free
  const second = await book(80, { ...stay, checkIn: iso(80), checkOut: iso(82) });
  await lapse(second.booking.reference);
  assert.equal((await post("/api/bookings", { ...stay, checkIn: iso(80), checkOut: iso(82), ...guest, adults: 2 })).status, 201); // someone else takes it
  charges.get(psRefOf(second.paymentUrl)).status = "success";
  const late = await verify(psRefOf(second.paymentUrl));
  assert.equal(late.body.booking.status, "expired"); assert.equal(late.body.booking.paymentStatus, "refund_due");
});

test("many guests at once cannot oversell", async () => {
  const stay = { room: "lagoon-terrace-suite", checkIn: iso(90), checkOut: iso(92), adults: 2, ...guest };
  const results = await Promise.all(Array.from({ length: 12 }, () => post("/api/bookings", stay)));
  assert.equal(results.filter(r => r.status === 201).length, 4);
  assert.equal(results.filter(r => r.status === 409).length, 8);
});

test("staff accounts, password reset, lockout and login history", async () => {
  const { h } = await signIn("owner@example.com", "test-password-123");
  mails.length = 0;
  assert.equal((await post("/api/admin/staff", { name: "Bola", email: "bola@example.com", role: "staff" }, h)).status, 200);
  await mail.flush();
  const token = () => mails.at(-1).htmlContent.match(/#reset=([a-f0-9]+)/)[1];
  assert.ok(mails.at(-1).htmlContent.includes("http://site.test/admin#reset="));
  const first = token();
  assert.equal((await post("/api/admin/reset", { token: first, password: "short" }, X)).status, 400);
  assert.equal((await post("/api/admin/reset", { token: first, password: "bola-password-1" }, X)).status, 200);
  assert.equal((await post("/api/admin/reset", { token: first, password: "bola-password-2" }, X)).status, 400); // single use
  const bola = await signIn("bola@example.com", "bola-password-1");
  assert.equal((await call("/api/admin/bookings", { headers: bola.h })).status, 200);
  assert.equal((await call("/api/admin/logins", { headers: bola.h })).status, 403);
  assert.equal((await patch("/api/admin/rooms/classic-room", { price: 90000, inventory: 14 }, bola.h)).status, 403);
  for (let i = 0; i < 5; i++) await signIn("bola@example.com", "nope");
  assert.equal((await signIn("bola@example.com", "bola-password-1")).status, 429);
  await post("/api/admin/forgot", { email: "bola@example.com" }, X); await mail.flush();
  await post("/api/admin/reset", { token: token(), password: "bola-password-3" }, X);
  assert.equal((await call("/api/admin/bookings", { headers: bola.h })).status, 401); // old sessions ended
  assert.equal((await signIn("bola@example.com", "bola-password-3")).status, 200);
  const id = (await call("/api/admin/staff", { headers: h })).body.staff.find(u => u.email === "bola@example.com").id;
  await patch("/api/admin/staff/" + id, { active: false }, h);
  assert.equal((await signIn("bola@example.com", "bola-password-3")).status, 401);
  assert.ok((await call("/api/admin/logins", { headers: h })).body.logins.length > 5);
});

test("contact and newsletter", async () => {
  assert.equal((await post("/api/contact", { name: "A", email: "x", message: "hi" })).status, 400);
  assert.equal((await post("/api/contact", { name: "Ada", email: "ada@example.com", message: "Hello there" })).status, 201);
  assert.equal((await post("/api/newsletter", { email: "ada@example.com" })).status, 200);
});

test("guest accounts: sign up, sign in, my bookings, sign out", async () => {
  for (const p of ["/login", "/signup", "/account"]) assert.equal((await fetch(base + p)).status, 200, p);
  const X = { "X-Requested-With": "averon" }, acct = { name: "Tolu Ade", email: "tolu@example.com", phone: "08034856578", password: "long-enough-pw" };
  assert.equal((await post("/api/account/signup", acct)).status, 403); // needs the CSRF header
  assert.equal((await post("/api/account/signup", { ...acct, password: "short" }, X)).status, 400);
  assert.equal((await post("/api/account/signup", { ...acct, email: "bad" }, X)).status, 400);
  const up = await post("/api/account/signup", acct, X); assert.equal(up.status, 201);
  const cookie = up.headers.get("set-cookie").split(";")[0]; assert.match(cookie, /^averon_guest=/);
  assert.equal((await post("/api/account/signup", acct, X)).status, 409); // same email
  assert.equal((await post("/api/account/login", { email: acct.email, password: "wrong-password" }, X)).status, 401);
  assert.equal((await call("/api/account/me")).body.loggedIn, false);
  assert.equal((await call("/api/account/bookings")).status, 401);
  const login = await post("/api/account/login", { email: "TOLU@example.com", password: acct.password }, X); assert.equal(login.status, 200);
  const c = { cookie: login.headers.get("set-cookie").split(";")[0] };
  const me = await call("/api/account/me", { headers: c }); assert.equal(me.body.customer.email, "tolu@example.com");
  assert.equal(JSON.stringify(me.body).includes("password"), false);
  const stay = { room: "classic-room", checkIn: iso(60), checkOut: iso(62), adults: 1 };
  const bk = await post("/api/bookings", { ...stay, name: acct.name, email: acct.email, phone: acct.phone }); assert.equal(bk.status, 201);
  assert.ok(bk.body.paymentUrl, "Paystack checkout link comes back with the reservation");
  const mine = await call("/api/account/bookings", { headers: c }); assert.equal(mine.body.bookings[0].reference, bk.body.booking.reference);
  assert.equal((await post("/api/account/logout", {}, { ...X, ...c })).status, 200);
  assert.equal((await call("/api/account/bookings", { headers: c })).status, 401); // session is gone
});
