/* AVERON Hotel server. Zero dependencies: only Node's built-in modules (Node 22.13 or newer). */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

/* ---- .env (tiny loader, so no dotenv package is needed) ---- */
const ROOT = path.join(__dirname, "..");
try {
  for (const line of fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}

const { HOTEL, RATES, EXPERIENCES, REVIEWS, FAQ } = require("./content");
const db = require("./db");
const mail = require("./mail");
const paystack = require("./paystack");
const auth = require("./auth");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(ROOT, "public");
const IS_PROD = process.env.NODE_ENV === "production";
const SITE_URL = (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`).replace(/\/$/, ""); // never taken from the request, so emailed links cannot be spoofed
const HOLD_MINUTES = Number(process.env.HOLD_MINUTES) || 30;

/* ---- helpers ---- */
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".mp4": "video/mp4", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };
const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  ...(IS_PROD ? { "Strict-Transport-Security": "max-age=31536000" } : {}),
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
};
const json = (res, code, body, extra = {}) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SEC_HEADERS, ...extra }); res.end(JSON.stringify(body)); };
const fail = (res, code, message) => json(res, code, { success: false, message });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const emailOk = s => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(s);
const today = () => new Date().toISOString().slice(0, 10);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const nightsBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const ACTIVE = ["pending", "confirmed", "checked_in"];

function rawBody(req, limit = 100 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(Object.assign(new Error("Request too large"), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function body(req) {
  const raw = await rawBody(req);
  try { return (raw.length && JSON.parse(raw.toString("utf8"))) || {}; } catch { throw Object.assign(new Error("Invalid JSON"), { code: 400 }); }
}

/* ---- rate limiting (in memory) ---- */
const hits = new Map();
const clientIp = req => (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").toString().split(",")[0].trim().slice(0, 60);
function limited(req, bucket, max, windowMs) {
  const ip = clientIp(req);
  const key = bucket + "|" + ip, now = Date.now();
  const h = (hits.get(key) || []).filter(t => now - t < windowMs);
  h.push(now); hits.set(key, h);
  return h.length > max;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 3600000)) hits.delete(k); }, 600000).unref();

/* ---- admin session cookie ---- */
const cookies = req => Object.fromEntries((req.headers.cookie || "").split(";").map(c => c.trim().split(/=(.*)/s).slice(0, 2)).filter(p => p[0]));
const guestCookie = (value, age) => `averon_guest=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${IS_PROD ? "; Secure" : ""}`;
const adminCookie = (value, age) => `averon_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${IS_PROD ? "; Secure" : ""}`;

/* ---- booking logic ---- */
const toRoom = r => ({ ...JSON.parse(r.data), slug: r.slug, price: r.price, inventory: r.inventory });
const getRooms = async () => (await db.all(`SELECT * FROM rooms ORDER BY position`)).map(toRoom);
const getRoom = async slug => { const r = await db.one(`SELECT * FROM rooms WHERE slug = ?`, [String(slug || "")]); return r && toRoom(r); };
const toBooking = r => r && ({ id: r.id, reference: r.reference, status: r.status, paymentStatus: r.payment_status, paidRef: r.paid_ref, roomSlug: r.room_slug, roomName: r.room_name, checkIn: r.check_in, checkOut: r.check_out, nights: r.nights,
  adults: r.adults, children: r.children, name: r.name, email: r.email, phone: r.phone, requests: r.requests, arrival: r.arrival, breakfast: !!r.breakfast, transfer: !!r.transfer, price: JSON.parse(r.price), total: r.total, createdAt: r.created_at, holdUntil: r.hold_until });
const bookingById = async id => toBooking(await db.one(`SELECT * FROM bookings WHERE id = ?`, [id]));
const findGuestBooking = async b => toBooking(await db.one(`SELECT * FROM bookings WHERE reference = ? AND email = ?`, [clean(b.reference, 20).toUpperCase(), clean(b.email, 200).toLowerCase()]));

/* Unpaid online bookings release their room when the hold runs out. */
const expireHolds = () => db.exec(`UPDATE bookings SET status = 'expired' WHERE status = 'pending' AND hold_until IS NOT NULL AND hold_until < ?`, [new Date().toISOString()]);
const holdTime = () => new Date(Date.now() + HOLD_MINUTES * 60000).toISOString();

/* SQL that is true only if every night of a stay still has a free room. It runs inside the same
   statement as the write, so two guests can never take the last room. Args: in, out, out, slug, ignoreId, slug */
const NIGHTS = `WITH RECURSIVE nights(d) AS (SELECT ? UNION ALL SELECT date(d, '+1 day') FROM nights WHERE date(d, '+1 day') < ?)`;
const HAS_ROOM = `NOT EXISTS (SELECT 1 FROM nights WHERE (SELECT COUNT(*) FROM bookings x WHERE x.room_slug = ? AND x.id != ? AND x.status IN ('pending','confirmed','checked_in') AND x.check_in <= nights.d AND nights.d < x.check_out) >= (SELECT inventory FROM rooms WHERE slug = ?))`;

/* Move a booking back to an active status only if its room is still free. */
const reactivate = (b, status, extra = "", args = []) => db.exec(`${NIGHTS} UPDATE bookings SET status = ?, hold_until = NULL, cancelled_at = NULL ${extra} WHERE id = ? AND status = ? AND ${HAS_ROOM}`,
  [b.checkIn, b.checkOut, status, ...args, b.id, b.status, b.roomSlug, b.id, b.roomSlug]);

async function freeRooms(rooms, checkIn, checkOut) {
  await expireHolds();
  const rows = await db.all(`SELECT room_slug, check_in, check_out FROM bookings WHERE status IN ('pending','confirmed','checked_in') AND check_in < ? AND check_out > ?`, [checkOut, checkIn]);
  return Object.fromEntries(rooms.map(room => {
    let worst = 0;
    for (let d = checkIn; d < checkOut; d = addDays(d, 1)) worst = Math.max(worst, rows.filter(b => b.room_slug === room.slug && b.check_in <= d && d < b.check_out).length);
    return [room.slug, Math.max(0, room.inventory - worst)];
  }));
}

function quote(room, checkIn, checkOut, adults, children, opts) {
  const nights = nightsBetween(checkIn, checkOut);
  const included = room.slug === "presidential-residence";
  const roomTotal = room.price * nights;
  const breakfast = included ? 0 : (opts.breakfast ? RATES.breakfastPerPerson * adults * nights : 0);
  const transfer = included ? 0 : (opts.transfer ? RATES.transfer : 0);
  const service = Math.round((roomTotal + breakfast) * RATES.service);
  const vat = Math.round((roomTotal + breakfast + service) * RATES.vat);
  const total = roomTotal + breakfast + transfer + service + vat;
  return { nights, perNight: room.price, roomTotal, breakfast, transfer, service, vat, total, breakfastIncluded: included, transferIncluded: included };
}

function validateStay(q) {
  const checkIn = String(q.checkIn || ""), checkOut = String(q.checkOut || "");
  if (!isDate(checkIn) || !isDate(checkOut)) return { error: "Choose your check-in and check-out dates." };
  if (checkIn < addDays(today(), -1)) return { error: "Check-in cannot be in the past." };
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) return { error: "Check-out must be after check-in." };
  if (nights > 30) return { error: "Stays are limited to 30 nights. Please contact us for longer stays." };
  const adults = Math.min(10, Math.max(1, parseInt(q.adults ?? q.guests ?? 1, 10) || 1));
  const children = Math.min(10, Math.max(0, parseInt(q.children ?? 0, 10) || 0));
  return { checkIn, checkOut, nights, adults, children };
}

const publicRoom = (r, extra = {}) => ({ slug: r.slug, name: r.name, kind: r.kind, tagline: r.tagline, description: r.description, price: r.price, maxGuests: r.maxGuests, size: r.size, bed: r.bed, view: r.view, amenities: r.amenities, palette: r.palette, ...extra });
const ref = () => "AV-" + crypto.randomBytes(4).toString("hex").toUpperCase();
const publicBooking = b => ({ reference: b.reference, status: b.status, paymentStatus: b.paymentStatus, roomSlug: b.roomSlug, roomName: b.roomName, checkIn: b.checkIn, checkOut: b.checkOut, nights: b.nights, adults: b.adults, children: b.children, name: b.name, email: b.email, breakfast: b.breakfast, transfer: b.transfer, total: b.total, price: b.price, createdAt: b.createdAt, holdUntil: b.holdUntil });

/* ---- payments ---- */
async function startPayment(b) {
  const psRef = `${b.reference}-${crypto.randomBytes(8).toString("hex")}`;
  await db.exec(`INSERT INTO payments (ps_reference, booking_id, amount, status, created_at) VALUES (?, ?, ?, 'pending', ?)`, [psRef, b.id, b.total * 100, new Date().toISOString()]);
  const data = await paystack.initialize({ email: b.email, amount: b.total * 100, reference: psRef, callbackUrl: SITE_URL + "/payment", bookingRef: b.reference });
  return data.authorization_url;
}

/* The only place a payment is accepted: ask Paystack directly, check the amount, apply once.
   Safe to call many times (return page, webhook, manage page). */
async function settle(psRef) {
  const pay = await db.one(`SELECT * FROM payments WHERE ps_reference = ?`, [psRef]);
  if (!pay) return null;
  let b = await bookingById(pay.booking_id);
  if (pay.status !== "pending") return { booking: b, state: "success" };
  const v = await paystack.verify(psRef);
  if (v.status !== "success") return { booking: b, state: v.status };
  if (v.amount !== pay.amount || v.currency !== "NGN") { console.error(`[payment] ${psRef}: amount or currency does not match`); return { booking: b, state: "mismatch" }; }

  await expireHolds();
  const paid = `, payment_status = 'paid', paid_ref = ?, paid_at = ?`, args = [psRef, new Date().toISOString()];
  let kind = null;
  for (let attempt = 0; attempt < 3 && !kind; attempt++) {
    b = await bookingById(pay.booking_id);
    if (b.paidRef === psRef) break; // another request got here first and sent the emails
    if (b.paidRef) { // paid twice
      if (await db.exec(`UPDATE payments SET status = 'duplicate' WHERE ps_reference = ? AND status = 'pending'`, [psRef])) mail.booking("refund", { ...b, paymentStatus: "refund_due" }, SITE_URL, `Second payment received (${psRef}). Refund it in Paystack.`);
      return { booking: b, state: "success" };
    }
    if (["confirmed", "checked_in", "checked_out"].includes(b.status)) { if (await db.exec(`UPDATE bookings SET payment_status = 'paid', paid_ref = ?, paid_at = ? WHERE id = ? AND status = ? AND paid_ref IS NULL`, [...args, b.id, b.status])) kind = "confirmed"; }
    else if (b.status === "expired" && await reactivate(b, "confirmed", paid, args)) kind = "confirmed";
    else if (b.status === "pending" && await db.exec(`UPDATE bookings SET status = 'confirmed', hold_until = NULL, payment_status = 'paid', paid_ref = ?, paid_at = ? WHERE id = ? AND status = 'pending' AND paid_ref IS NULL`, [...args, b.id])) kind = "confirmed"; // it already holds its room
    else if (["cancelled", "expired"].includes(b.status) && await db.exec(`UPDATE bookings SET payment_status = 'refund_due', paid_ref = ?, paid_at = ? WHERE id = ? AND status = ? AND paid_ref IS NULL`, [...args, b.id, b.status])) kind = "refund";
  }
  await db.exec(`UPDATE payments SET status = 'success' WHERE ps_reference = ? AND status = 'pending'`, [psRef]);
  b = await bookingById(pay.booking_id);
  if (kind) mail.booking(kind, b, SITE_URL, kind === "refund" ? "Money arrived for a cancelled or expired booking. Refund it in Paystack." : "Paid online with Paystack.");
  return { booking: b, state: "success" };
}

/* Catch payments whose return page and webhook were both missed. */
async function recheck(b) {
  if (!paystack.enabled() || b.paidRef) return b;
  const open = await db.all(`SELECT ps_reference FROM payments WHERE booking_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 3`, [b.id]);
  for (const p of open) { try { await settle(p.ps_reference); } catch (e) { console.warn("[payment] " + e.message); } }
  return bookingById(b.id);
}

async function cancel(b, byStaff) {
  const changed = await db.exec(`UPDATE bookings SET status = 'cancelled', hold_until = NULL, cancelled_at = ?, payment_status = CASE WHEN payment_status = 'paid' THEN 'refund_due' ELSE payment_status END WHERE id = ? AND status = ?`, [new Date().toISOString(), b.id, b.status]);
  if (!changed) return null;
  const after = await bookingById(b.id);
  const late = Date.parse(after.checkIn + "T13:00:00Z") - Date.now() < 48 * 3600000; // 2 PM Lagos check-in
  mail.booking("cancelled", after, SITE_URL, [byStaff ? `Cancelled by ${byStaff}.` : "Cancelled by the guest.", after.paymentStatus === "refund_due" ? `Refund due${late ? " (inside the 48-hour window, so check your policy)" : ""}.` : ""].join(" ").trim());
  return after;
}

const faq = () => FAQ.map(([q, a]) => q.startsWith("How do I pay") && paystack.enabled()
  ? [q, `Pay online with Paystack (card or bank transfer) straight after you reserve. Your booking is confirmed as soon as payment succeeds. Unpaid rooms are held for ${HOLD_MINUTES} minutes.`] : [q, a]);

/* ---- API ---- */
async function api(req, res, url) {
  const p = url.pathname, m = req.method, q = Object.fromEntries(url.searchParams);

  if (p === "/api/health") return json(res, 200, { success: true, service: "AVERON", time: new Date().toISOString() });

  if (p === "/api/config" && m === "GET") {
    return json(res, 200, {
      hotel: HOTEL, rates: RATES, experiences: EXPERIENCES, reviews: REVIEWS, faq: faq(),
      payments: { online: paystack.enabled(), test: paystack.testMode(), holdMinutes: HOLD_MINUTES },
      bank: { name: process.env.BANK_NAME || "Your bank name", account: process.env.BANK_ACCOUNT_NUMBER || "0000000000", holder: process.env.BANK_ACCOUNT_NAME || "AVERON Hotel & Suites Ltd" },
      whatsapp: (process.env.HOTEL_WHATSAPP || "").replace(/\D/g, ""),
    });
  }

  if (p === "/api/rooms" && m === "GET") return json(res, 200, { success: true, rooms: (await getRooms()).map(r => publicRoom(r)) });

  if (p.startsWith("/api/rooms/") && m === "GET") {
    const r = await getRoom(p.slice(11));
    return r ? json(res, 200, { success: true, room: publicRoom(r) }) : fail(res, 404, "Room not found.");
  }

  if (p === "/api/availability" && m === "GET") {
    const s = validateStay(q); if (s.error) return fail(res, 400, s.error);
    const guests = s.adults + s.children, all = await getRooms(), free = await freeRooms(all, s.checkIn, s.checkOut);
    const rooms = all.map(r => publicRoom(r, { left: free[r.slug], available: free[r.slug] > 0 && guests <= r.maxGuests, fits: guests <= r.maxGuests, quote: quote(r, s.checkIn, s.checkOut, s.adults, s.children, {}) }));
    return json(res, 200, { success: true, nights: s.nights, rooms });
  }

  if (p === "/api/quote" && m === "GET") {
    const s = validateStay(q); if (s.error) return fail(res, 400, s.error);
    const r = await getRoom(q.room); if (!r) return fail(res, 404, "Room not found.");
    return json(res, 200, { success: true, quote: quote(r, s.checkIn, s.checkOut, s.adults, s.children, { breakfast: q.breakfast === "1", transfer: q.transfer === "1" }), left: (await freeRooms([r], s.checkIn, s.checkOut))[r.slug] });
  }

  if (p === "/api/bookings" && m === "POST") {
    if (limited(req, "book", 10, 15 * 60000)) return fail(res, 429, "Too many booking attempts. Please wait a few minutes.");
    const b = await body(req);
    const s = validateStay(b); if (s.error) return fail(res, 400, s.error);
    const room = await getRoom(b.room); if (!room) return fail(res, 404, "Room not found.");
    if (s.adults + s.children > room.maxGuests) return fail(res, 400, `This room sleeps up to ${room.maxGuests} guests.`);
    const name = clean(b.name, 100), email = clean(b.email, 200).toLowerCase(), phone = clean(b.phone, 40);
    if (name.length < 2) return fail(res, 400, "Please enter your full name.");
    if (!emailOk(email)) return fail(res, 400, "Please enter a valid email address.");
    if (phone.replace(/\D/g, "").length < 7) return fail(res, 400, "Please enter a phone number we can reach you on.");
    const opts = { breakfast: !!b.breakfast, transfer: !!b.transfer };
    const qt = quote(room, s.checkIn, s.checkOut, s.adults, s.children, opts);
    await expireHolds();
    const reference = ref();
    const added = await db.exec(`${NIGHTS} INSERT INTO bookings (reference, status, room_slug, room_name, check_in, check_out, nights, adults, children, name, email, phone, requests, arrival, breakfast, transfer, price, total, created_at, hold_until)
      SELECT ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${HAS_ROOM}`,
      [s.checkIn, s.checkOut, reference, room.slug, room.name, s.checkIn, s.checkOut, s.nights, s.adults, s.children, name, email, phone, clean(b.requests, 600), clean(b.arrival, 40),
        opts.breakfast || qt.breakfastIncluded ? 1 : 0, opts.transfer || qt.transferIncluded ? 1 : 0, JSON.stringify(qt), qt.total, new Date().toISOString(), paystack.enabled() ? holdTime() : null,
        room.slug, 0, room.slug]);
    if (!added) return fail(res, 409, "Sorry, that room was just taken for those dates. Please choose another room or different dates.");
    const rec = toBooking(await db.one(`SELECT * FROM bookings WHERE reference = ?`, [reference]));
    console.log(`[booking] ${reference} ${room.name} ${s.checkIn} → ${s.checkOut}`);
    mail.booking("made", rec, SITE_URL);
    let paymentUrl = null;
    if (paystack.enabled()) { try { paymentUrl = await startPayment(rec); } catch (e) { console.error("[payment] " + e.message); } } // the booking stands; the guest can retry
    return json(res, 201, { success: true, booking: publicBooking(rec), paymentUrl });
  }

  if (p === "/api/payments/start" && m === "POST") {
    if (limited(req, "pay", 10, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
    if (!paystack.enabled()) return fail(res, 503, "Online payment is not switched on.");
    let r = await findGuestBooking(await body(req)); if (!r) return fail(res, 404, "Booking not found.");
    r = await recheck(r); await expireHolds(); r = await bookingById(r.id);
    if (r.status !== "pending" || r.paidRef) return fail(res, 400, r.status === "expired" ? "The hold on this room has run out. Please book again." : "This booking does not need a payment.");
    await db.exec(`UPDATE bookings SET hold_until = ? WHERE id = ? AND status = 'pending'`, [holdTime(), r.id]);
    try { return json(res, 200, { success: true, paymentUrl: await startPayment(r) }); }
    catch (e) { console.error("[payment] " + e.message); return fail(res, 502, "We could not reach Paystack. Please try again."); }
  }

  if (p === "/api/payments/verify" && m === "POST") {
    if (limited(req, "verify", 30, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
    let result;
    try { result = await settle(clean((await body(req)).reference, 80)); }
    catch (e) { console.error("[payment] " + e.message); return fail(res, 502, "We could not check the payment yet. Please try again."); }
    if (!result) return fail(res, 404, "Payment not found.");
    const { name, email, price, ...safe } = publicBooking(result.booking);
    return json(res, 200, { success: true, state: result.state, booking: safe });
  }

  if (p === "/api/paystack/webhook" && m === "POST") {
    const raw = await rawBody(req);
    if (!paystack.validWebhook(req.headers, raw)) return fail(res, 401, "Bad signature.");
    const event = JSON.parse(raw.toString("utf8"));
    if (event.event === "charge.success") await settle(String(event.data?.reference || "")); // an error answers 500, so Paystack retries
    return json(res, 200, { success: true });
  }

  if (p === "/api/bookings/lookup" && m === "POST") {
    if (limited(req, "lookup", 15, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
    let r = await findGuestBooking(await body(req));
    if (!r) return fail(res, 404, "We could not find that booking. Check the reference and the email you booked with.");
    r = await recheck(r); await expireHolds();
    return json(res, 200, { success: true, booking: publicBooking(await bookingById(r.id)) });
  }

  if (p === "/api/bookings/cancel" && m === "POST") {
    if (limited(req, "cancel", 10, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
    const r = await findGuestBooking(await body(req));
    if (!r) return fail(res, 404, "Booking not found.");
    if (!["pending", "confirmed"].includes(r.status)) return fail(res, 400, "This booking can no longer be cancelled online. Please contact the front desk.");
    if (r.checkIn <= today()) return fail(res, 400, "Check-in has started, so please contact the front desk.");
    const after = await cancel(r);
    if (!after) return fail(res, 409, "This booking just changed. Please look it up again.");
    return json(res, 200, { success: true, booking: publicBooking(after) });
  }

  if (p === "/api/contact" && m === "POST") {
    if (limited(req, "contact", 6, 15 * 60000)) return fail(res, 429, "Too many messages. Please wait a few minutes.");
    const b = await body(req);
    const name = clean(b.name, 100), email = clean(b.email, 200).toLowerCase(), message = clean(b.message, 3000);
    if (!name || !emailOk(email) || message.length < 5) return fail(res, 400, "Please complete your name, a valid email and a message.");
    await db.exec(`INSERT INTO messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)`, [name, email, clean(b.subject, 150), message, new Date().toISOString()]);
    return json(res, 201, { success: true });
  }

  if (p === "/api/newsletter" && m === "POST") {
    if (limited(req, "news", 6, 15 * 60000)) return fail(res, 429, "Too many requests.");
    const email = clean((await body(req)).email, 200).toLowerCase();
    if (!emailOk(email)) return fail(res, 400, "Please enter a valid email address.");
    await db.exec(`INSERT OR IGNORE INTO subscribers (email, created_at) VALUES (?, ?)`, [email, new Date().toISOString()]);
    return json(res, 200, { success: true });
  }

  /* ---- guest accounts ---- */
  if (p.startsWith("/api/account/")) {
    const token = cookies(req).averon_guest;
    if (m !== "GET" && (req.headers["x-requested-with"] || "") !== "averon") return fail(res, 403, "Bad request.");
    if (p === "/api/account/signup" && m === "POST") {
      if (limited(req, "signup", 8, 60 * 60000)) return fail(res, 429, "Too many sign-ups from this connection. Please try again later.");
      const b = await body(req), name = clean(b.name, 100), email = clean(b.email, 200).toLowerCase(), phone = clean(b.phone, 40);
      if (name.length < 2) return fail(res, 400, "Please enter your full name.");
      if (!emailOk(email)) return fail(res, 400, "Please enter a valid email address.");
      if (phone && phone.replace(/\D/g, "").length < 7) return fail(res, 400, "That phone number looks too short.");
      const r = await auth.signup({ name, email, phone, password: String(b.password || "").slice(0, 200) });
      if (r.error) return fail(res, r.code, r.error);
      return json(res, 201, { success: true, customer: r.customer }, { "Set-Cookie": guestCookie(r.token, auth.GUEST_DAYS * 86400) });
    }
    if (p === "/api/account/login" && m === "POST") {
      if (limited(req, "glogin", 12, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
      const b = await body(req);
      const r = await auth.guestLogin(clean(b.email, 200).toLowerCase(), String(b.password || "").slice(0, 200));
      if (r.error) return fail(res, r.code, r.error);
      return json(res, 200, { success: true, customer: r.customer }, { "Set-Cookie": guestCookie(r.token, auth.GUEST_DAYS * 86400) });
    }
    if (p === "/api/account/logout" && m === "POST") { await auth.guestLogout(token); return json(res, 200, { success: true }, { "Set-Cookie": guestCookie("", 0) }); }
    const me = await auth.guestSession(token);
    if (p === "/api/account/me" && m === "GET") return json(res, 200, { success: true, loggedIn: !!me, customer: me });
    if (!me) return fail(res, 401, "Please sign in.");
    if (p === "/api/account/bookings" && m === "GET") {
      await expireHolds();
      const rows = await db.all(`SELECT * FROM bookings WHERE email = ? ORDER BY id DESC LIMIT 100`, [me.email]);
      return json(res, 200, { success: true, bookings: rows.map(r => publicBooking(toBooking(r))) });
    }
    return fail(res, 404, "Not found.");
  }

  /* ---- admin ---- */
  if (p.startsWith("/api/admin/")) {
    const token = cookies(req).averon_admin;
    if (m !== "GET" && (req.headers["x-requested-with"] || "") !== "averon") return fail(res, 403, "Bad request."); // simple CSRF guard

    if (p === "/api/admin/login" && m === "POST") {
      if (limited(req, "login", 20, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
      const b = await body(req);
      const r = await auth.login(clean(b.email, 200).toLowerCase(), String(b.password || "").slice(0, 200), clientIp(req), clean(req.headers["user-agent"], 200));
      if (r.error) return fail(res, r.code, r.error);
      return json(res, 200, { success: true }, { "Set-Cookie": adminCookie(r.token, auth.SESSION_HOURS * 3600) });
    }
    if (p === "/api/admin/forgot" && m === "POST") {
      if (limited(req, "forgot", 5, 15 * 60000)) return fail(res, 429, "Too many requests. Please wait a few minutes.");
      const u = await db.one(`SELECT * FROM users WHERE email = ? AND active = 1`, [clean((await body(req)).email, 200).toLowerCase()]);
      if (u) await auth.sendReset(u, SITE_URL);
      return json(res, 200, { success: true }); // same answer either way, so emails cannot be probed
    }
    if (p === "/api/admin/reset" && m === "POST") {
      if (limited(req, "reset", 10, 15 * 60000)) return fail(res, 429, "Too many attempts. Please wait a few minutes.");
      const b = await body(req);
      const r = await auth.reset(String(b.token || ""), String(b.password || "").slice(0, 200));
      return r.error ? fail(res, 400, r.error) : json(res, 200, { success: true });
    }
    if (p === "/api/admin/logout" && m === "POST") { await auth.logout(token); return json(res, 200, { success: true }, { "Set-Cookie": adminCookie("", 0) }); }

    const user = await auth.session(token);
    if (p === "/api/admin/me" && m === "GET") return json(res, 200, { success: true, loggedIn: !!user, user });
    if (!user) return fail(res, 401, "Please log in.");
    const owner = user.role === "owner";
    const ownerOnly = () => fail(res, 403, "Only an owner can do that.");

    if (p === "/api/admin/overview" && m === "GET") {
      await expireHolds();
      const t = today(), act = `status IN ('pending','confirmed','checked_in')`;
      const o = await db.one(`SELECT
        (SELECT COUNT(*) FROM bookings WHERE status = 'pending') AS pending,
        (SELECT COUNT(*) FROM bookings WHERE ${act} AND check_in = ?) AS arrivals,
        (SELECT COUNT(*) FROM bookings WHERE ${act} AND check_out = ?) AS departures,
        (SELECT COUNT(*) FROM bookings WHERE ${act} AND check_in <= ? AND ? < check_out) AS inHouse,
        (SELECT COALESCE(SUM(inventory), 0) FROM rooms) AS inventory,
        (SELECT COALESCE(SUM(total), 0) FROM bookings WHERE status IN ('confirmed','checked_in','checked_out')) AS revenue,
        (SELECT COUNT(*) FROM bookings WHERE payment_status = 'refund_due') AS refunds,
        (SELECT COUNT(*) FROM messages WHERE read = 0) AS unread,
        (SELECT COUNT(*) FROM subscribers) AS subscribers,
        (SELECT COUNT(*) FROM bookings) AS total`, [t, t, t, t]);
      return json(res, 200, { success: true, ...o, occupancy: o.inventory ? Math.round(o.inHouse / o.inventory * 100) : 0 });
    }
    if (p === "/api/admin/bookings" && m === "GET") { await expireHolds(); return json(res, 200, { success: true, bookings: (await db.all(`SELECT * FROM bookings ORDER BY id DESC LIMIT 500`)).map(toBooking) }); }
    const bm = p.match(/^\/api\/admin\/bookings\/(\d+)$/);
    if (bm && m === "PATCH") {
      await expireHolds();
      const r = await bookingById(Number(bm[1])); if (!r) return fail(res, 404, "Booking not found.");
      const b = await body(req);
      if (b.refunded) {
        if (!owner) return ownerOnly();
        await db.exec(`UPDATE bookings SET payment_status = 'refunded' WHERE id = ? AND payment_status = 'refund_due'`, [r.id]);
        return json(res, 200, { success: true });
      }
      const st = clean(b.status, 20);
      if (!["pending", "confirmed", "checked_in", "checked_out", "cancelled"].includes(st)) return fail(res, 400, "Invalid status.");
      if (st === r.status) return json(res, 200, { success: true });
      if (st === "cancelled") { if (!await cancel(r, user.name)) return fail(res, 409, "This booking just changed. Reload and try again."); return json(res, 200, { success: true }); }
      const restoring = ["cancelled", "expired"].includes(r.status);
      const changed = restoring && ["pending", "confirmed", "checked_in"].includes(st)
        ? await reactivate(r, st, `, payment_status = CASE WHEN payment_status = 'refund_due' THEN 'paid' ELSE payment_status END`)
        : await db.exec(`UPDATE bookings SET status = ?, hold_until = NULL WHERE id = ? AND status = ?`, [st, r.id, r.status]);
      if (!changed) return fail(res, 409, restoring ? "That room is fully booked for these dates, so this booking cannot be restored." : "This booking just changed. Reload and try again.");
      if (st === "confirmed" && ["pending", "cancelled", "expired"].includes(r.status)) mail.booking("confirmed", await bookingById(r.id), SITE_URL, `Confirmed by ${user.name}.`);
      return json(res, 200, { success: true });
    }
    if (p === "/api/admin/rooms" && m === "GET") return json(res, 200, { success: true, rooms: await getRooms() });
    const rm = p.match(/^\/api\/admin\/rooms\/([a-z0-9-]+)$/);
    if (rm && m === "PATCH") {
      if (!owner) return ownerOnly();
      const b = await body(req), price = Math.round(Number(b.price)), inv = Math.round(Number(b.inventory));
      if (!(price >= 1000 && price <= 100000000) || !(inv >= 0 && inv <= 500)) return fail(res, 400, "Check the price and number of rooms.");
      if (!await db.exec(`UPDATE rooms SET price = ?, inventory = ? WHERE slug = ?`, [price, inv, rm[1]])) return fail(res, 404, "Room not found.");
      return json(res, 200, { success: true });
    }
    if (p === "/api/admin/messages" && m === "GET") return json(res, 200, { success: true, messages: (await db.all(`SELECT * FROM messages ORDER BY id DESC LIMIT 500`)).map(x => ({ ...x, read: !!x.read, createdAt: x.created_at })) });
    const mm = p.match(/^\/api\/admin\/messages\/(\d+)$/);
    if (mm && m === "PATCH") { if (!await db.exec(`UPDATE messages SET read = ? WHERE id = ?`, [(await body(req)).read ? 1 : 0, Number(mm[1])])) return fail(res, 404, "Not found."); return json(res, 200, { success: true }); }
    if (mm && m === "DELETE") { await db.exec(`DELETE FROM messages WHERE id = ?`, [Number(mm[1])]); return json(res, 200, { success: true }); }
    if (p === "/api/admin/subscribers" && m === "GET") return json(res, 200, { success: true, subscribers: await db.all(`SELECT email, created_at AS createdAt FROM subscribers`) });

    /* staff and login history: owners only */
    if (p === "/api/admin/staff" || p.startsWith("/api/admin/staff/") || p === "/api/admin/logins") {
      if (!owner) return ownerOnly();
      if (p === "/api/admin/logins" && m === "GET") return json(res, 200, { success: true, logins: await db.all(`SELECT email, ok, note, ip, agent, created_at AS createdAt FROM login_log ORDER BY id DESC LIMIT 200`) });
      if (p === "/api/admin/staff" && m === "GET") return json(res, 200, { success: true, me: user.id, staff: await db.all(`SELECT id, email, name, role, active FROM users ORDER BY id`) });
      const invite = async u => { const r = await auth.sendReset(u, SITE_URL, true); const sent = await r.sent; return json(res, 200, { success: true, sent, link: sent ? null : r.url }); };
      if (p === "/api/admin/staff" && m === "POST") {
        const b = await body(req), name = clean(b.name, 100), email = clean(b.email, 200).toLowerCase(), role = b.role === "owner" ? "owner" : "staff";
        if (name.length < 2 || !emailOk(email)) return fail(res, 400, "Enter a name and a valid email.");
        if (!await db.exec(`INSERT OR IGNORE INTO users (email, name, role, created_at) VALUES (?, ?, ?, ?)`, [email, name, role, new Date().toISOString()])) return fail(res, 409, "That email already has an account.");
        return invite(await db.one(`SELECT * FROM users WHERE email = ?`, [email]));
      }
      const sm = p.match(/^\/api\/admin\/staff\/(\d+)(\/reset)?$/);
      const target = sm && await db.one(`SELECT * FROM users WHERE id = ?`, [Number(sm[1])]);
      if (!target) return fail(res, 404, "Account not found.");
      if (sm[2] && m === "POST") return invite(target);
      if (!sm[2] && m === "PATCH") {
        if (target.id === user.id) return fail(res, 400, "You cannot disable your own account.");
        const active = (await body(req)).active ? 1 : 0;
        await db.exec(`UPDATE users SET active = ? WHERE id = ?`, [active, target.id]);
        if (!active) { await db.exec(`DELETE FROM sessions WHERE user_id = ?`, [target.id]); await db.exec(`UPDATE resets SET used = 1 WHERE user_id = ?`, [target.id]); }
        return json(res, 200, { success: true });
      }
    }
  }

  return fail(res, 404, "Not found.");
}

/* ---- pages & static files ---- */
const PAGES = { "/": "index.html", "/rooms": "rooms.html", "/book": "book.html", "/experiences": "experiences.html", "/gallery": "gallery.html", "/about": "about.html", "/contact": "contact.html", "/manage": "manage.html", "/payment": "payment.html", "/login": "login.html", "/signup": "signup.html", "/account": "account.html", "/admin": "admin.html" };

function sendFile(req, res, file, code = 200) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(req, res);
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    const cache = ext === ".html" ? "no-cache" : /\.(js|css)$/.test(ext) ? "no-cache" : "public, max-age=604800";
    const etag = `"${st.size}-${Math.round(st.mtimeMs)}"`;
    if (req.headers["if-none-match"] === etag && code === 200) { res.writeHead(304, { ETag: etag, ...SEC_HEADERS }); return res.end(); }
    res.writeHead(code, { "Content-Type": type, "Content-Length": st.size, "Cache-Control": cache, ETag: etag, ...SEC_HEADERS });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
function notFound(req, res) {
  if ((req.headers.accept || "").includes("text/html")) return sendFile(req, res, path.join(PUBLIC, "404.html"), 404);
  res.writeHead(404, { "Content-Type": "text/plain", ...SEC_HEADERS }); res.end("Not found");
}

async function sitemap(host) {
  const urls = ["/", "/rooms", "/experiences", "/gallery", "/about", "/contact", "/book", ...(await getRooms()).map(r => "/rooms/" + r.slug)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${esc(host + u)}</loc></url>`).join("\n")}\n</urlset>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let p = decodeURIComponent(url.pathname);
    if (p.startsWith("/api/")) { await ready; return await api(req, res, url); }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, SEC_HEADERS); return res.end(); }
    const host = SITE_URL;
    if (p === "/photos.js") { // lists real photos you have added under public/images so pages never request missing files
      const found = []; const walk = (d, rel) => { try { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.isDirectory()) walk(path.join(d, f.name), rel + f.name + "/"); else if (/\.(jpe?g|png|webp|avif|mp4|webm)$/i.test(f.name)) found.push("/images/" + rel + f.name); } } catch {} };
      walk(path.join(PUBLIC, "images"), "");
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache", ...SEC_HEADERS }); return res.end("window.AVERON_PHOTOS=" + JSON.stringify(found) + ";");
    }
    if (p === "/robots.txt") { res.writeHead(200, { "Content-Type": "text/plain", ...SEC_HEADERS }); return res.end(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${host}/sitemap.xml\n`); }
    if (p === "/sitemap.xml") { await ready; const xml = await sitemap(host); res.writeHead(200, { "Content-Type": "application/xml", ...SEC_HEADERS }); return res.end(xml); }
    if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
    if (PAGES[p]) return sendFile(req, res, path.join(PUBLIC, PAGES[p]));
    if (/^\/rooms\/[a-z0-9-]+$/.test(p)) return sendFile(req, res, path.join(PUBLIC, "room.html"));
    const file = path.normalize(path.join(PUBLIC, p));
    if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403, SEC_HEADERS); return res.end(); }
    return sendFile(req, res, file);
  } catch (e) {
    if (e.code === 413 || e.code === 400) return fail(res, e.code, e.message);
    console.error("[error]", e);
    if (!res.headersSent) fail(res, 500, "Something went wrong on our side. Please try again.");
  }
});

const ready = db.init().then(auth.bootstrap);

if (require.main === module) {
  ready.then(() => server.listen(PORT, () => {
    console.log(`\n  AVERON Hotel running at http://localhost:${PORT}`);
    console.log(`  Database: ${db.label()}`);
    console.log(`  Payments: ${paystack.enabled() ? `Paystack (${paystack.testMode() ? "TEST mode" : "LIVE"})` : "bank transfer (add PAYSTACK_SECRET_KEY for Paystack)"}`);
    console.log(`  Email: ${mail.configured() ? "Brevo" : "OFF (add BREVO_API_KEY and BREVO_SENDER_EMAIL)"}`);
    console.log(`  Admin: http://localhost:${PORT}/admin\n`);
  })).catch(e => { console.error("[startup]", e.message); process.exit(1); });
} else ready.catch(() => {});
server.ready = ready;
module.exports = server;
