/* Transactional email through Brevo's HTTPS API. A failed email never fails a booking. */
const { HOTEL } = require("./content");

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const naira = n => "₦" + Number(n).toLocaleString("en-NG");
const pending = new Set();

const configured = () => !!(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);

async function deliver({ to, toName, subject, heading, lines = [], rows = [], link, replyTo }) {
  if (!configured()) {
    console.log(`[mail] not sent (Brevo is not set up): "${subject}" to ${to}`);
    if (link && process.env.NODE_ENV !== "production") console.log(`[mail] link: ${link.url}`);
    return false;
  }
  const htmlContent = `<!doctype html><html><body style="margin:0;background:#f4efe4;font-family:Arial,sans-serif;color:#1c231f">
<div style="max-width:560px;margin:0 auto;padding:24px"><div style="background:#0c1411;color:#c9a45c;padding:18px 24px;font-size:22px;letter-spacing:4px">${esc(HOTEL.name)}</div>
<div style="background:#fff;padding:24px"><h2 style="margin-top:0">${esc(heading)}</h2>${lines.map(l => `<p style="line-height:1.6">${esc(l)}</p>`).join("")}
${rows.length ? `<table style="width:100%;border-collapse:collapse">${rows.map(([a, b]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;color:#777">${esc(a)}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right"><b>${esc(b)}</b></td></tr>`).join("")}</table>` : ""}
${link ? `<p style="margin-top:24px"><a href="${esc(link.url)}" style="background:#0c1411;color:#fff;padding:12px 20px;text-decoration:none;display:inline-block">${esc(link.label)}</a></p>` : ""}</div>
<p style="font-size:12px;color:#888">${esc(HOTEL.full)} · ${esc(HOTEL.address)} · ${esc(HOTEL.phone)}</p></div></body></html>`;
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: process.env.BREVO_SENDER_EMAIL, name: HOTEL.full },
        to: [{ email: to, ...(toName ? { name: toName } : {}) }],
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        subject, htmlContent,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) { console.error(`[mail] Brevo refused "${subject}" (${res.status}): ${await res.text()}`); return false; }
    return true;
  } catch (e) { console.error(`[mail] could not send "${subject}": ${e.message}`); return false; }
}

function send(msg) {
  const p = deliver(msg).finally(() => pending.delete(p));
  pending.add(p);
  return p;
}
const flush = () => Promise.all([...pending]);

/* Booking emails: one to the guest and one to the hotel. */
const GUEST = {
  made: ["Reservation received", "We have your reservation. It is confirmed once payment is received."],
  confirmed: ["Booking confirmed", "Your booking is confirmed. We look forward to welcoming you."],
  cancelled: ["Booking cancelled", "Your booking has been cancelled."],
  refund: ["Payment received, refund due", "We received your payment, but this booking is not active. The front desk will contact you about a refund."],
};
const STAFF = { made: "New reservation", confirmed: "Booking confirmed", cancelled: "Booking cancelled", refund: "ACTION: refund due" };

function booking(kind, b, siteUrl, note) {
  const rows = [["Reference", b.reference], ["Room", b.roomName], ["Check-in", b.checkIn], ["Check-out", b.checkOut], ["Guests", b.adults + b.children], ["Total", naira(b.total)], ["Payment", b.paymentStatus.replace("_", " ")]];
  const [heading, text] = GUEST[kind];
  const extra = kind === "cancelled" && b.paymentStatus === "refund_due" ? ["The front desk will contact you about your refund."] : [];
  send({ to: b.email, toName: b.name, subject: `${heading} · ${b.reference}`, heading, lines: [`Hello ${b.name.split(" ")[0]},`, text, ...extra], rows, link: { url: `${siteUrl}/manage?ref=${b.reference}`, label: kind === "made" ? "View or pay for booking" : "View booking" } });
  const hotel = process.env.HOTEL_EMAIL;
  if (hotel) send({ to: hotel, replyTo: b.email, subject: `${STAFF[kind]} · ${b.reference} · ${b.name}`, heading: STAFF[kind], lines: note ? [note] : [], rows: [...rows, ["Guest", b.name], ["Email", b.email], ["Phone", b.phone]], link: { url: `${siteUrl}/admin`, label: "Open front desk" } });
}

module.exports = { send, booking, flush, configured };
