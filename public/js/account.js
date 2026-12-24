/* Guest accounts: sign in, sign up and "my account" (bookings, pay, cancel). Passwords are hashed on the server. */
(function () {
  const { $, esc, naira, api, toast, fmt, me } = window.Averon;
  const params = new URLSearchParams(location.search);
  const next = (() => { const n = params.get("next") || ""; return n.startsWith("/") && !n.startsWith("//") ? n : "/account"; })();
  const STATUS = { pending: "Awaiting payment", confirmed: "Confirmed", checked_in: "Checked in", checked_out: "Checked out", cancelled: "Cancelled", expired: "Hold expired" };
  const PAY = { unpaid: "Unpaid", paid: "Paid", refund_due: "Refund due", refunded: "Refunded" };

  /* ---- sign in / sign up ---- */
  function authForm(id, url) {
    const f = $(id); if (!f) return;
    me().then(c => { if (c) location.replace(next); });
    f.addEventListener("submit", async e => {
      e.preventDefault(); const msg = $("#amsg"), btn = $("button[type=submit]", f); msg.hidden = true; btn.disabled = true;
      try {
        const body = Object.fromEntries(new FormData(f));
        await api(url, { method: "POST", body });
        location.href = next;
      } catch (er) { msg.textContent = er.message; msg.hidden = false; btn.disabled = false; }
    });
  }
  authForm("#login-form", "/api/account/login");
  authForm("#signup-form", "/api/account/signup");

  /* ---- my account ---- */
  const box = $("#acct"); if (!box) return;
  async function load() {
    const c = await me(true);
    if (!c) { location.replace("/login?next=/account"); return; }
    let list = [], online = false;
    try { list = (await api("/api/account/bookings")).bookings; online = (await window.Averon.config()).payments.online; } catch (e) { box.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; return; }
    box.innerHTML = `<div class="acct-head"><div><h2 style="font-size:1.9rem;margin:0">Hello, ${esc(c.name.split(" ")[0])}</h2><p class="note" style="margin:4px 0 0">${esc(c.email)}${c.phone ? " · " + esc(c.phone) : ""}</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="/book">Book a stay</a><button class="btn line" id="out" type="button">Sign out</button></div></div>
      ${list.length ? list.map(b => {
        const canPay = online && b.status === "pending" && b.paymentStatus === "unpaid";
        const canCancel = ["pending", "confirmed"].includes(b.status) && b.checkIn > new Date().toISOString().slice(0, 10);
        return `<div class="card bk" data-ref="${esc(b.reference)}"><div class="top"><div class="refbox" style="font-size:1.4rem;padding:6px 14px;margin:0">${esc(b.reference)}</div><span class="tag ${esc(b.status)}">${esc(STATUS[b.status] || b.status)}</span></div>
          <div><b>${esc(b.roomName)}</b><p class="note" style="margin:4px 0 0">${fmt(b.checkIn, { day: "numeric", month: "short", year: "numeric" })} to ${fmt(b.checkOut, { day: "numeric", month: "short", year: "numeric" })} · ${b.nights} night${b.nights > 1 ? "s" : ""} · ${naira(b.total)} · ${esc(PAY[b.paymentStatus] || "")}</p></div>
          <div class="acts">${canPay ? `<button class="btn sm" data-pay>Pay ${naira(b.total)} with Paystack</button>` : ""}<a class="btn line sm" href="/manage?ref=${esc(b.reference)}">Details</a>${canCancel ? `<button class="btn line sm" data-cancel>Cancel</button>` : ""}</div></div>`;
      }).join("") : '<div class="card" style="text-align:center"><p>You have no bookings yet.</p><a class="btn" href="/book">Find a room</a></div>'}`;
    $("#out").addEventListener("click", async () => { await api("/api/account/logout", { method: "POST" }).catch(() => {}); location.href = "/"; });
    box.querySelectorAll("[data-pay]").forEach(b => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Opening Paystack…";
      try { const r = await api("/api/payments/start", { method: "POST", body: { reference: b.closest("[data-ref]").dataset.ref, email: c.email } }); location.href = r.paymentUrl; }
      catch (e) { toast(e.message, true); b.disabled = false; b.textContent = "Try again"; }
    }));
    box.querySelectorAll("[data-cancel]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm("Cancel this booking?")) return;
      try { await api("/api/bookings/cancel", { method: "POST", body: { reference: b.closest("[data-ref]").dataset.ref, email: c.email } }); toast("Booking cancelled."); load(); } catch (e) { toast(e.message, true); }
    }));
  }
  load();
})();
