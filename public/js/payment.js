/* Where Paystack sends the guest back. The server checks the payment with Paystack; the browser is never trusted. */
(function () {
  const { $, esc, naira, api } = window.Averon;
  const reference = new URLSearchParams(location.search).get("reference"), out = $("#pstate");
  async function check() {
    if (!reference) { out.innerHTML = 'No payment to check. <a href="/manage">Manage your booking</a>.'; return; }
    out.textContent = "Checking your payment…";
    try {
      const { state, booking: b } = await api("/api/payments/verify", { method: "POST", body: { reference } });
      const ok = state === "success" && b.paymentStatus === "paid";
      const title = ok ? "Payment received. You're booked." : state === "success" ? "Payment received, but the room is no longer held" : "Payment not completed";
      const text = ok ? "A confirmation email is on its way." : state === "success" ? "The front desk will contact you about a refund." : "If you were charged, wait a minute and check again.";
      out.innerHTML = `<h2>${title}</h2><p>${text}</p><div class="refbox">${esc(b.reference)}</div><p class="note">${esc(b.roomName)} · ${esc(b.checkIn)} to ${esc(b.checkOut)} · ${naira(b.total)}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">${state === "success" ? "" : '<button class="btn" id="again">Check again</button>'}<a class="btn dark" href="/manage?ref=${esc(b.reference)}">Manage booking</a><a class="btn line" href="/">Home</a></div>`;
      $("#again")?.addEventListener("click", check);
    } catch (e) {
      out.innerHTML = `<div class="msg err">${esc(e.message)}</div><button class="btn" id="again">Check again</button>`;
      $("#again").addEventListener("click", check);
    }
  }
  check();
})();
