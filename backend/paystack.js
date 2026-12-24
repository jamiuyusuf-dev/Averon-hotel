/* Paystack: start a checkout, verify a payment, check webhook signatures. Test keys (sk_test_…) move no real money. */
const crypto = require("crypto");

const key = () => process.env.PAYSTACK_SECRET_KEY || "";
const enabled = () => key().startsWith("sk_");
const testMode = () => key().startsWith("sk_test_");

async function call(path, body) {
  const res = await fetch("https://api.paystack.co" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + key(), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.status) throw new Error(`Paystack: ${data?.message || res.status}`);
  return data.data;
}

/* amount is in kobo */
const initialize = ({ email, amount, reference, callbackUrl, bookingRef }) =>
  call("/transaction/initialize", { email, amount, reference, currency: "NGN", callback_url: callbackUrl, metadata: { booking: bookingRef } });
const verify = reference => call("/transaction/verify/" + encodeURIComponent(reference));

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const hmac = (secret, data) => crypto.createHmac("sha512", secret).update(data).digest("hex");

/* Newer "Paystack-Signature" (signing secret) or the older "x-paystack-signature" (secret key). */
function validWebhook(headers, raw) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET;
  const header = headers["paystack-signature"];
  if (secret && header) {
    const parts = String(header).split(",").map(p => p.trim().split(/=(.*)/s));
    const t = parts.find(p => p[0] === "t")?.[1];
    if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
    const expected = hmac(secret, Buffer.concat([Buffer.from(t + "."), raw]));
    return parts.some(p => p[0] === "v1" && same(p[1].slice(p[1].indexOf(":") + 1), expected));
  }
  const old = headers["x-paystack-signature"];
  return !!(enabled() && old && same(old, hmac(key(), raw)));
}

module.exports = { enabled, testMode, initialize, verify, validWebhook };
