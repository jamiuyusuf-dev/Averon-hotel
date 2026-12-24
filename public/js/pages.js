/* Gallery, contact + FAQ, manage booking. Each block runs only on its own page. */
(function () {
  const { $, $$, esc, naira, api, I, scene, media, motion, fmt, toast, PAL } = window.Averon;

  /* ---------- photo credits (about page) ---------- */
  const cr = $("#credits-list");
  if (cr) {
    const seen = new Map(); Object.values(window.Averon.REMOTE).forEach(r => seen.set(r.page, r.by));
    cr.innerHTML = [...seen].map(([url, by]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(by)}</a></li>`).join("");
  }

  /* ---------- gallery + lightbox ---------- */
  const gal = $("#masonry");
  if (gal) {
    const items = [
      ["room", "green", "Classic Room", "rooms", "4/3"], ["pool", "teal", "Sky Lagoon at golden hour", "wellness", "3/4"], ["dining", "brown", "Saffron & Salt", "dining", "4/3"],
      ["lobby", "green", "The lobby", "hotel", "3/4"], ["suite", "brown", "Executive Suite", "rooms", "4/3"], ["spa", "green", "The Still Room", "wellness", "4/3"],
      ["terrace", "teal", "Lagoon Terrace", "rooms", "3/4"], ["skyline", "blue", "Evening over Victoria Island", "hotel", "4/3"], ["residence", "night", "Presidential Residence", "rooms", "4/3"],
      ["dining", "night", "Private dining", "dining", "3/4"], ["pool", "blue", "Morning swim", "wellness", "4/3"], ["lobby", "night", "Arrival", "hotel", "4/3"],
    ].map(([k, p, t, c, ar], i) => ({ k, p, t, c, ar, i }));
    let cat = "all", shown = items;
    const draw = () => {
      shown = items.filter(x => cat === "all" || x.c === cat);
      gal.innerHTML = shown.map((x, i) => `<button class="gitem" data-i="${i}" data-title="${esc(x.t)}" style="--ar:${x.ar}" aria-label="Open ${esc(x.t)}" data-reveal><div class="media" data-scene="${x.k}" data-palette="${x.p}" data-photo="/images/gallery/${x.i + 1}.jpg"></div></button>`).join("");
      window.Averon.hydrate(gal); motion(gal);
    };
    draw();
    $$("[data-cat]").forEach(b => b.addEventListener("click", () => { cat = b.dataset.cat; $$("[data-cat]").forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); }));
    const lb = $("#lightbox"), stage = $(".stage", lb); let cur = 0;
    const show = i => { cur = (i + shown.length) % shown.length; const x = shown[cur]; stage.innerHTML = `<div class="media">${scene(x.k, PAL[x.p])}${window.Averon.hasPhoto(`/images/gallery/${x.i + 1}.jpg`) ? `<img src="${window.Averon.photoSrc(`/images/gallery/${x.i + 1}.jpg`, 2000)}" alt="" decoding="async" referrerpolicy="no-referrer">` : ""}</div><div class="cap">${esc(x.t)}</div>`; };
    const open = i => { show(i); lb.classList.add("on"); lb.setAttribute("aria-hidden", "false"); $(".x", lb).focus(); document.body.style.overflow = "hidden"; };
    const close = () => { lb.classList.remove("on"); lb.setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; };
    gal.addEventListener("click", e => { const b = e.target.closest(".gitem"); if (b) open(Number(b.dataset.i)); });
    $(".x", lb).addEventListener("click", close); $(".p", lb).addEventListener("click", () => show(cur - 1)); $(".n", lb).addEventListener("click", () => show(cur + 1));
    lb.addEventListener("click", e => { if (e.target === lb) close(); });
    addEventListener("keydown", e => { if (!lb.classList.contains("on")) return; if (e.key === "Escape") close(); if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); });
    let sx = null; lb.addEventListener("touchstart", e => (sx = e.touches[0].clientX), { passive: true });
    lb.addEventListener("touchend", e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); sx = null; });
  }

  /* ---------- contact + faq ---------- */
  const cf = $("#contact-form");
  if (cf) {
    cf.addEventListener("submit", async e => {
      e.preventDefault(); const btn = $("button[type=submit]", cf), msg = $("#cmsg"); btn.disabled = true; msg.hidden = true;
      try {
        await api("/api/contact", { method: "POST", body: { name: cf.name.value, email: cf.email.value, subject: cf.subject.value, message: cf.message.value } });
        msg.className = "msg ok"; msg.textContent = "Thank you. Your message has reached our team and we'll reply within a few hours."; msg.hidden = false; cf.reset();
      } catch (er) { msg.className = "msg err"; msg.textContent = er.message; msg.hidden = false; }
      btn.disabled = false;
    });
    window.Averon.config().then(c => {
      if (!c) return; const h = c.hotel;
      $("#info").innerHTML = `<li>${I.pin}<div><b>Address</b><span>${esc(h.address)}</span></div></li><li>${I.phone}<div><b>Phone</b><span>${esc(h.phone)}</span></div></li><li>${I.mail}<div><b>Email</b><span>${esc(h.email)}</span></div></li><li>${I.clock}<div><b>Front desk</b><span>Open 24 hours. Check-in ${esc(h.checkIn)}, check-out ${esc(h.checkOut)}.</span></div></li>`;
      $("#faq").innerHTML = c.faq.map(([a, b]) => `<details data-reveal><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join(""); motion($("#faq"));
      const map = $("#maplink"); if (map) map.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h.address);
    });
  }

  /* ---------- manage booking ---------- */
  const mf = $("#manage-form");
  if (mf) {
    const out = $("#mresult"); let cur = null, online = false;
    window.Averon.config().then(c => { online = !!c?.payments.online; });
    const render = b => {
      cur = b; const st = { pending: "Awaiting payment", confirmed: "Confirmed", checked_in: "Checked in", checked_out: "Checked out", cancelled: "Cancelled", expired: "Expired (not paid)" }[b.status] || b.status;
      const can = ["pending", "confirmed"].includes(b.status) && b.checkIn > window.Averon.todayISO();
      out.innerHTML = `<div class="card" data-reveal><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div class="refbox" style="font-size:1.8rem;padding:8px 18px;margin:0">${esc(b.reference)}</div><span class="tag ${esc(b.status)}">${esc(st)}</span></div>
        <h3 style="margin:22px 0 4px">${esc(b.roomName)}</h3><p style="color:var(--muted)">${fmt(b.checkIn, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} to ${fmt(b.checkOut, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${b.nights} night${b.nights > 1 ? "s" : ""} · ${b.adults + b.children} guest${b.adults + b.children > 1 ? "s" : ""}</p>
        <div class="bigfacts" style="grid-template-columns:repeat(2,1fr)"><div><small>Guest</small><b>${esc(b.name)}</b></div><div><small>Total</small><b>${naira(b.total)}</b></div></div>
        ${b.status === "pending" ? (online
          ? `<div class="msg ok" style="margin-bottom:16px">This booking is not paid yet. <button class="btn sm" id="pay" type="button">Pay ${naira(b.total)} with Paystack</button></div>`
          : `<div class="msg ok" style="margin-bottom:16px">Please complete your bank transfer using <b>${esc(b.reference)}</b> as the narration. We'll confirm as soon as it reaches us.</div>`) : ""}
        ${b.paymentStatus === "paid" ? `<div class="msg ok" style="margin-bottom:16px">Payment received.</div>` : b.paymentStatus === "refund_due" ? `<div class="msg ok" style="margin-bottom:16px">A refund is due. The front desk will contact you.</div>` : b.paymentStatus === "refunded" ? `<div class="msg ok" style="margin-bottom:16px">Your payment was refunded.</div>` : ""}
        ${can ? `<button class="btn line" id="cancel">Cancel this booking</button>` : `<p class="note">${b.status === "cancelled" ? "This booking has been cancelled." : b.status === "expired" ? "The hold ran out. Please book again." : "To change this booking, please contact the front desk."}</p>`}</div>`;
      $("#pay")?.addEventListener("click", async e => {
        e.target.disabled = true;
        try { location.href = (await api("/api/payments/start", { method: "POST", body: { reference: b.reference, email: mf.email.value } })).paymentUrl; } catch (er) { toast(er.message, true); e.target.disabled = false; }
      });
      motion(out);
      $("#cancel")?.addEventListener("click", async () => {
        if (!confirm("Cancel this booking? This cannot be undone.")) return;
        try { const r = await api("/api/bookings/cancel", { method: "POST", body: { reference: b.reference, email: mf.email.value } }); render(r.booking); toast("Your booking has been cancelled."); } catch (e) { toast(e.message, true); }
      });
    };
    const params = new URLSearchParams(location.search); if (params.get("ref")) mf.reference.value = params.get("ref");
    mf.addEventListener("submit", async e => {
      e.preventDefault(); const btn = $("button[type=submit]", mf); btn.disabled = true; out.innerHTML = "";
      try { render((await api("/api/bookings/lookup", { method: "POST", body: { reference: mf.reference.value, email: mf.email.value } })).booking); }
      catch (er) { out.innerHTML = `<div class="msg err" role="alert">${esc(er.message)}</div>`; }
      btn.disabled = false;
    });
  }
})();
