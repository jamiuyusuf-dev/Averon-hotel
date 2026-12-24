/* Staff accounts: scrypt password hashes, database sessions, one-time reset links, login history. */
const crypto = require("crypto");
const { promisify } = require("util");
const db = require("./db");
const mail = require("./mail");

const scrypt = promisify(crypto.scrypt);
const SESSION_HOURS = 12, MAX_FAILS = 5, LOCK_MINUTES = 15, MIN_PASSWORD = 10;
const sha = v => crypto.createHash("sha256").update(v).digest("hex");
const token = () => crypto.randomBytes(32).toString("hex");
const now = () => new Date().toISOString();
const later = ms => new Date(Date.now() + ms).toISOString();

async function hash(password) {
  const salt = crypto.randomBytes(16);
  return salt.toString("hex") + ":" + (await scrypt(password, salt, 64)).toString("hex");
}
async function matches(password, stored) {
  const [salt, key] = String(stored || "00:00").split(":");
  const got = await scrypt(password, Buffer.from(salt, "hex"), 64), want = Buffer.from(key, "hex");
  return want.length === got.length && crypto.timingSafeEqual(got, want);
}

/* The first owner comes from .env, only while there are no accounts at all. */
async function bootstrap() {
  if (await db.one(`SELECT id FROM users LIMIT 1`)) return;
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase(), password = process.env.ADMIN_PASSWORD || "";
  if (!email || password.length < MIN_PASSWORD) { console.warn(`[admin] No staff accounts yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (${MIN_PASSWORD}+ characters), then restart.`); return; }
  await db.exec(`INSERT OR IGNORE INTO users (email, name, role, password_hash, created_at) VALUES (?, 'Owner', 'owner', ?, ?)`, [email, await hash(password), now()]);
  console.log(`[admin] Created the owner account for ${email}`);
}

async function login(email, password, ip, agent) {
  const log = (ok, note) => db.exec(`INSERT INTO login_log (email, ok, note, ip, agent, created_at) VALUES (?, ?, ?, ?, ?, ?)`, [email, ok ? 1 : 0, note, ip, agent, now()]);
  const user = await db.one(`SELECT * FROM users WHERE email = ?`, [email]);
  const since = [later(-LOCK_MINUTES * 60000), user?.unlocked_at || ""].sort().pop();
  const fails = (await db.one(`SELECT COUNT(*) AS n FROM login_log WHERE email = ? AND ok = 0 AND note = 'wrong password' AND created_at > ?`, [email, since])).n;
  if (fails >= MAX_FAILS) { await log(false, "locked"); return { error: `Too many wrong passwords. Wait ${LOCK_MINUTES} minutes or reset your password.`, code: 429 }; }
  const ok = await matches(password, user?.password_hash);
  if (!user || !ok || !user.active) { await log(false, !user ? "unknown email" : !user.active ? "account disabled" : "wrong password"); return { error: "Wrong email or password.", code: 401 }; }
  await log(true, "signed in");
  await db.exec(`UPDATE users SET unlocked_at = ? WHERE id = ?`, [now(), user.id]);
  const t = token();
  await db.exec(`DELETE FROM sessions WHERE expires_at < ?`, [now()]);
  await db.exec(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`, [sha(t), user.id, later(SESSION_HOURS * 3600000)]);
  return { token: t, user };
}

const session = async t => t ? db.one(`SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`, [sha(t), now()]) : null;
const logout = async t => { if (t) await db.exec(`DELETE FROM sessions WHERE token_hash = ?`, [sha(t)]); };

/* Used for "forgot password" and for inviting new staff. */
async function sendReset(user, siteUrl, invite = false) {
  const t = token(), url = `${siteUrl}/admin#reset=${t}`, minutes = invite ? 24 * 60 : 30;
  await db.exec(`UPDATE resets SET used = 1 WHERE user_id = ?`, [user.id]);
  await db.exec(`INSERT INTO resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)`, [sha(t), user.id, later(minutes * 60000)]);
  const sent = mail.send({ to: user.email, toName: user.name, subject: invite ? "Your front desk account" : "Reset your password", heading: invite ? "Set your password" : "Reset your password",
    lines: [`Hello ${user.name},`, invite ? "A staff account was created for you. Choose a password within 24 hours." : "Use this link within 30 minutes. If you did not ask for it, ignore this email."], link: { url, label: "Choose password" } });
  return { url, sent };
}

async function reset(t, password) {
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  const h = sha(t);
  const r = await db.one(`SELECT * FROM resets WHERE token_hash = ? AND used = 0 AND expires_at > ?`, [h, now()]);
  if (!r || !(await db.exec(`UPDATE resets SET used = 1 WHERE token_hash = ? AND used = 0`, [h]))) return { error: "This link has expired or was already used. Ask for a new one." };
  await db.exec(`UPDATE users SET password_hash = ?, unlocked_at = ? WHERE id = ?`, [await hash(password), now(), r.user_id]);
  await db.exec(`DELETE FROM sessions WHERE user_id = ?`, [r.user_id]);
  return { ok: true };
}

/* ---- guest accounts (sign up / sign in on the public site) ---- */
const GUEST_DAYS = 30, MIN_GUEST_PASSWORD = 8;
async function guestStart(id) {
  const t = token();
  await db.exec(`DELETE FROM customer_sessions WHERE expires_at < ?`, [now()]);
  await db.exec(`INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)`, [sha(t), id, later(GUEST_DAYS * 86400000)]);
  return t;
}
async function signup({ name, email, phone, password }) {
  if (password.length < MIN_GUEST_PASSWORD) return { error: `Use at least ${MIN_GUEST_PASSWORD} characters for your password.`, code: 400 };
  if (await db.one(`SELECT id FROM customers WHERE email = ?`, [email])) return { error: "An account with this email already exists. Please sign in.", code: 409 };
  await db.exec(`INSERT INTO customers (email, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)`, [email, name, phone, await hash(password), now()]);
  const c = await db.one(`SELECT id, email, name, phone FROM customers WHERE email = ?`, [email]);
  mail.send({ to: c.email, toName: c.name, subject: "Welcome to AVERON", heading: "Welcome to AVERON", lines: [`Hello ${c.name.split(" ")[0]},`, "Your account is ready. Sign in any time to see your bookings, pay for a reservation or plan your next stay."] });
  return { token: await guestStart(c.id), customer: c };
}
async function guestLogin(email, password) {
  const c = await db.one(`SELECT * FROM customers WHERE email = ?`, [email]);
  const ok = await matches(password, c?.password_hash); // always hash, so timing does not reveal which emails exist
  if (!c || !ok) return { error: "Wrong email or password.", code: 401 };
  return { token: await guestStart(c.id), customer: { id: c.id, email: c.email, name: c.name, phone: c.phone } };
}
const guestSession = async t => t ? db.one(`SELECT c.id, c.email, c.name, c.phone FROM customer_sessions s JOIN customers c ON c.id = s.customer_id WHERE s.token_hash = ? AND s.expires_at > ?`, [sha(t), now()]) : null;
const guestLogout = async t => { if (t) await db.exec(`DELETE FROM customer_sessions WHERE token_hash = ?`, [sha(t)]); };

module.exports = { bootstrap, login, logout, session, sendReset, reset, SESSION_HOURS, signup, guestLogin, guestSession, guestLogout, GUEST_DAYS };
