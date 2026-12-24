/* Database: Turso (hosted SQLite, over HTTPS) when TURSO_DATABASE_URL is set,
   otherwise a local SQLite file using Node's built-in node:sqlite. No packages. */
const fs = require("fs");
const path = require("path");
const { ROOMS } = require("./content");

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS rooms (slug TEXT PRIMARY KEY, position INTEGER NOT NULL, price INTEGER NOT NULL, inventory INTEGER NOT NULL, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE, status TEXT NOT NULL, payment_status TEXT NOT NULL DEFAULT 'unpaid', paid_ref TEXT,
    room_slug TEXT NOT NULL, room_name TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL, nights INTEGER NOT NULL, adults INTEGER NOT NULL, children INTEGER NOT NULL,
    name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, requests TEXT, arrival TEXT, breakfast INTEGER NOT NULL, transfer INTEGER NOT NULL, price TEXT NOT NULL, total INTEGER NOT NULL,
    created_at TEXT NOT NULL, hold_until TEXT, paid_at TEXT, cancelled_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS bookings_stay ON bookings (room_slug, check_in, check_out)`,
  `CREATE TABLE IF NOT EXISTS payments (ps_reference TEXT PRIMARY KEY, booking_id INTEGER NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, subject TEXT, message TEXT, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS subscribers (email TEXT PRIMARY KEY, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL, password_hash TEXT, active INTEGER NOT NULL DEFAULT 1, unlocked_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS resets (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, phone TEXT, password_hash TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS customer_sessions (token_hash TEXT PRIMARY KEY, customer_id INTEGER NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_log (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, ok INTEGER NOT NULL, note TEXT, ip TEXT, agent TEXT, created_at TEXT NOT NULL)`,
];

let run; // async (sql, args) => { rows, changes }
let label = "";

function turso(url, token) {
  const endpoint = url.replace(/^libsql:/, "https:").replace(/\/$/, "") + "/v2/pipeline";
  const enc = v => v === null || v === undefined ? { type: "null" } : typeof v === "number" ? (Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v }) : { type: "text", value: String(v) };
  const dec = c => c.type === "null" ? null : c.type === "integer" || c.type === "float" ? Number(c.value) : c.value;
  return async (sql, args = []) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ requests: [{ type: "execute", stmt: { sql, args: args.map(enc) } }, { type: "close" }] }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Turso request failed (${res.status}). Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.`);
    const first = (await res.json()).results[0];
    if (first.type !== "ok") throw new Error("Turso: " + (first.error?.message || "query failed"));
    const r = first.response.result;
    return { rows: r.rows.map(row => Object.fromEntries(row.map((c, i) => [r.cols[i].name, dec(c)]))), changes: r.affected_row_count };
  };
}

function local(file) {
  const { DatabaseSync } = require("node:sqlite");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  return async (sql, args = []) => {
    const st = db.prepare(sql);
    if (/^\s*(SELECT|PRAGMA)/i.test(sql)) return { rows: st.all(...args).map(r => ({ ...r })), changes: 0 };
    return { rows: [], changes: Number(st.run(...args).changes) };
  };
}

async function init() {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) {
    run = turso(url, process.env.TURSO_AUTH_TOKEN || "");
    label = "Turso";
  } else {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DB !== "1")
      throw new Error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Most hosts erase local files, so a local database would lose bookings (set ALLOW_LOCAL_DB=1 only if your server keeps its disk).");
    const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, "..", "data");
    run = local(path.join(dir, "averon.db"));
    label = path.join(dir, "averon.db");
  }
  for (const sql of SCHEMA) await run(sql);
  for (const [i, r] of ROOMS.entries()) {
    const { slug, price, inventory, ...data } = r;
    await run(`INSERT OR IGNORE INTO rooms (slug, position, price, inventory, data) VALUES (?, ?, ?, ?, ?)`, [slug, i, price, inventory, JSON.stringify(data)]);
  }
}

const all = async (sql, args) => (await run(sql, args)).rows;
const one = async (sql, args) => (await run(sql, args)).rows[0] || null;
const exec = async (sql, args) => (await run(sql, args)).changes;

module.exports = { init, all, one, exec, label: () => label };
