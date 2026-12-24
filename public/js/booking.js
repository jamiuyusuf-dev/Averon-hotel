/* Booking flow: 1) dates + room  2) guest details  3) confirmation. All prices come from the server. */
(function () {
  const { $, $$, esc, naira, api, I, roomMedia, dateRange, guests, motion, fmt, nightsOf, toast } = window.Averon;
  const q = new URLSearchParams(location.search);
  const S = { room: null, rooms: [], d: null, extras: { breakfast: false, transfer: false } };
  let CFG = null;

  const dr = dateRange($("#dr"), { start: q.get("checkIn") || "", end: q.get("checkOut") || "" });
  const gs = guests($("#gs"), { adults: Number(q.get("adults")) || 2, children: Number(q.get("children")) || 0 });
  const stage = n => {
    ["s1", "s2", "s3"].forEach((id, i) => { $("#" + id).hidden = i + 1 !== n; });
    $$(".steps li").forEach((li, i) => { li.classList.toggle("on", i + 1 === n); li.classList.toggle("done", i + 1 < n); });
    scrollTo({ top: 0, behavior: window.Averon.reduce ? "auto" : "smooth" });
  };

  /* ---- step 1: availability ---- */
  async function search(auto) {
    const d = dr.get(), g = gs.get(), out = $("#results");
    if (!d.start || !d.end) { if (!auto) { dr.open(); toast("Choose your check-in and check-out dates."); } return; }
    out.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
    try {
      const r = await api(`/api/availability?checkIn=${d.start}&checkOut=${d.end}&adults=${g.adults}&children=${g.children}`);
      S.d = { ...d, ...g, nights: r.nights }; S.rooms = r.rooms;
      const free = r.rooms.filter(x => x.available).length;
      out.innerHTML = `<p class="note" style="margin:0 0 6px">${fmt(d.start, { weekday: "short", day: "numeric", month: "short" })} to ${fmt(d.end, { weekday: "short", day: "numeric", month: "short" })} · ${r.nights} night${r.nights > 1 ? "s" : ""} · ${g.adults + g.children} guest${g.adults + g.children > 1 ? "s" : ""}. ${free ? `${free} room type${free > 1 ? "s" : ""} available.` : "<b>Nothing available for these dates.</b> Try different dates or contact us."}</p>
      <div class="avail-list">${r.rooms.map((x, i) => `
        <article class="arow${x.available ? "" : " soldout"}" data-reveal style="--d:${i * .06}s">
          <div class="pic">${roomMedia(x)}</div>
          <div class="body"><div><h3>${esc(x.name)}</h3><p style="color:var(--muted);margin:6px 0 0">${esc(x.tagline)}</p></div>
            <ul class="facts"><li>${I.size}${x.size} m²</li><li>${I.user}Up to ${x.maxGuests}</li><li>${I.bed}${esc(x.bed)}</li></ul>
            <div class="foot"><div class="price">${naira(x.quote.roomTotal)}<small>${r.nights} night${r.nights > 1 ? "s" : ""} · ${naira(x.price)} per night</small>${x.available && x.left <= 2 ? `<div class="left-tag" style="margin-top:6px">ONLY ${x.left} LEFT</div>` : ""}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end"><a class="btn line sm" href="/rooms/${esc(x.slug)}" target="_blank" rel="noopener">Details</a>
              <button class="btn sm" data-pick="${esc(x.slug)}" ${x.available ? "" : "disabled"}>${x.available ? "Select" : x.fits ? "Sold out" : `Sleeps ${x.maxGuests}`}</button></div></div></div>
        </article>`).join("")}</div>`;
      motion(out);
      return true;
    } catch (e) { out.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
  }
  $("#s1form").addEventListener("submit", e => { e.preventDefault(); search(); });
  $("#results").addEventListener("click", e => { const b = e.target.closest("[data-pick]"); if (b) pick(b.dataset.pick); });

  /* ---- step 2: details ---- */
  function pick(slug) {
    S.room = S.rooms.find(r => r.slug === slug); if (!S.room) return;
    $("#sum").innerHTML = `<div class="pic">${roomMedia(S.room)}</div><div class="in"><h3>${esc(S.room.name)}</h3><div style="color:var(--muted-l);font-size:.9rem">${fmt(S.d.start, { weekday: "short", day: "numeric", month: "short" })} → ${fmt(S.d.end, { weekday: "short", day: "numeric", month: "short" })} · ${S.d.nights} night${S.d.nights > 1 ? "s" : ""}<br>${S.d.adults} adult${S.d.adults > 1 ? "s" : ""}${S.d.children ? `, ${S.d.children} child${S.d.children > 1 ? "ren" : ""}` : ""}</div><dl id="lines"></dl></div>`;
    const incl = S.room.slug === "presidential-residence";
    $("#extras").innerHTML = incl
      ? `<div class="msg ok">Airport transfer and daily breakfast are included with the Presidential Residence.</div>`
      : `<label class="check"><input type="checkbox" id="x-b"><div><b>Daily breakfast</b><small>Saffron & Salt buffet, per adult per night</small></div><em>${naira(CFG.rates.breakfastPerPerson)}</em></label>
         <label class="check"><input type="checkbox" id="x-t"><div><b>Airport transfer</b><small>Private pick-up from Murtala Muhammed Airport</small></div><em>${naira(CFG.rates.transfer)}</em></label>`;
    S.extras = { breakfast: false, transfer: false };
    $$("#extras input").forEach(i => i.addEventListener("change", () => { S.extras = { breakfast: !!$("#x-b")?.checked, transfer: !!$("#x-t")?.checked }; quote(); }));
    $("#err").hidden = true; stage(2); quote(); window.Averon.hydrate($("#sum"));
  }
  let qt = 0;
  async function quote() {
    const my = ++qt, d = S.d;
    try {
      const { quote: z } = await api(`/api/quote?room=${S.room.slug}&checkIn=${d.start}&checkOut=${d.end}&adults=${d.adults}&children=${d.children}&breakfast=${S.extras.breakfast ? 1 : 0}&transfer=${S.extras.transfer ? 1 : 0}`);
      if (my !== qt) return; S.quote = z;
      const L = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
      $("#lines").innerHTML = L(`${naira(z.perNight)} × ${z.nights} night${z.nights > 1 ? "s" : ""}`, naira(z.roomTotal)) + (z.breakfastIncluded ? L("Breakfast", "Included") : z.breakfast ? L("Breakfast", naira(z.breakfast)) : "") + (z.transferIncluded ? L("Airport transfer", "Included") : z.transfer ? L("Airport transfer", naira(z.transfer)) : "") + L("Service charge (5%)", naira(z.service)) + L("VAT (7.5%)", naira(z.vat)) + `<div class="tot"><dt>Total</dt><dd>${naira(z.total)}</dd></div>`;
    } catch (e) { toast(e.message, true); }
  }
  $("#back1").addEventListener("click", () => stage(1));
  $("#s2form").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, err = $("#err"), btn = $("button[type=submit]", f); err.hidden = true; btn.disabled = true; btn.firstChild.textContent = "Reserving… ";
    try {
      const { booking: b, paymentUrl } = await api("/api/bookings", { method: "POST", body: { room: S.room.slug, checkIn: S.d.start, checkOut: S.d.end, adults: S.d.adults, children: S.d.children, name: f.name.value, email: f.email.value, phone: f.phone.value, arrival: f.arrival.value, requests: f.requests.value, breakfast: S.extras.breakfast, transfer: S.extras.transfer } });
      done(b, paymentUrl);
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false; err.scrollIntoView({ block: "center", behavior: "smooth" });
      if (ex.status === 409) { const again = await search(true); if (again) setTimeout(() => stage(1), 1200); }
    }
    btn.disabled = false; btn.firstChild.textContent = "Confirm reservation ";
  });

  /* ---- step 3: done ---- */
  function done(b, paymentUrl) {
    const bank = CFG.bank, wa = CFG.whatsapp, online = CFG.payments.online;
    $("#done").innerHTML = `<svg class="check-anim" viewBox="0 0 84 84" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="42" cy="42" r="38"/><path d="M26 43l11 11 21-23"/></svg>
      <h2>Reservation received</h2><p class="lead" style="margin:12px auto 0">Thank you, ${esc(b.name.split(" ")[0])}. Keep your reference. You'll need it, with your email, to view or cancel the booking.</p>
      <div class="refbox" id="ref">${esc(b.reference)}</div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn line sm" id="copy">Copy reference</button><button class="btn line sm" id="ics">Add to calendar</button><button class="btn line sm" id="prt">Print</button></div>
      ${online ? `<div class="bank"><b style="font-family:var(--serif);font-size:1.4rem;font-weight:500">Complete your payment</b><span class="note">We hold your room for ${CFG.payments.holdMinutes} minutes. Pay by card or bank transfer on Paystack's secure page.${CFG.payments.test ? " <b>Test mode: no real money is taken.</b>" : ""}</span>
        <div><span>Amount due</span><b>${naira(b.total)}</b></div>${paymentUrl ? `<a class="btn" href="${esc(paymentUrl)}">Pay ${naira(b.total)} now</a>` : `<a class="btn" href="/manage?ref=${esc(b.reference)}">Retry payment</a>`}</div>` : `<div class="bank"><b style="font-family:var(--serif);font-size:1.4rem;font-weight:500">Complete your payment</b><span class="note">Transfer the total below. Your booking is confirmed once the front desk matches your payment. Use <b>${esc(b.reference)}</b> as the payment narration.</span>
        <div><span>Amount due</span><b>${naira(b.total)}</b></div><div><span>Bank</span><b>${esc(bank.name)}</b></div><div><span>Account number</span><b>${esc(bank.account)}</b></div><div><span>Account name</span><b>${esc(bank.holder)}</b></div></div>`}
      <div class="card" style="text-align:left"><b>${esc(b.roomName)}</b><br><span class="note">${fmt(b.checkIn, { weekday: "long", day: "numeric", month: "long" })} to ${fmt(b.checkOut, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${b.nights} night${b.nights > 1 ? "s" : ""}<br>Status: <b>Awaiting payment</b> · Free cancellation until 48 hours before arrival</span></div>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:28px">${wa && !online ? `<a class="btn" href="https://wa.me/${wa}?text=${encodeURIComponent(`Hello, my booking reference is ${b.reference}. I've made the transfer.`)}" target="_blank" rel="noopener">Send proof on WhatsApp</a>` : ""}<a class="btn dark" href="/manage">Manage booking</a><a class="btn line" href="/">Back to home</a></div>`;
    $("#prt").addEventListener("click", () => print());
    $("#copy").addEventListener("click", () => { navigator.clipboard?.writeText(b.reference).then(() => toast("Reference copied"), () => toast("Copy it manually: " + b.reference)); });
    $("#ics").addEventListener("click", () => {
      const d = s => s.replace(/-/g, "");
      const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AVERON//Booking//EN", "BEGIN:VEVENT", `UID:${b.reference}@averon`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`, `DTSTART;VALUE=DATE:${d(b.checkIn)}`, `DTEND;VALUE=DATE:${d(b.checkOut)}`, `SUMMARY:Stay at AVERON Hotel (${b.reference})`, `LOCATION:${CFG.hotel.address}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics], { type: "text/calendar" })), download: `averon-${b.reference}.ics` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    stage(3); motion($("#done"));
    /* straight to Paystack: the guest has just reserved, so open the secure payment page without another click */
    if (online && paymentUrl) {
      $("#done").insertAdjacentHTML("afterbegin", `<div class="redirecting" role="status"><i></i><span>Taking you to Paystack to pay…</span></div>`);
      setTimeout(() => { location.href = paymentUrl; }, 1800);
    }
  }

  /* ---- start ---- */
  stage(1);
  window.Averon.me().then(c => { if (!c) return; const f = $("#s2form"); if (f.name && !f.name.value) f.name.value = c.name; if (f.email && !f.email.value) f.email.value = c.email; if (f.phone && !f.phone.value && c.phone) f.phone.value = c.phone; });
  window.Averon.config().then(async c => {
    CFG = c;
    $("#paynote").textContent = c.payments.online ? "You'll pay securely with Paystack after reserving." : "You'll pay by bank transfer after booking.";
    if (q.get("checkIn") && q.get("checkOut")) { const ok = await search(true); if (ok && q.get("room")) { const r = S.rooms.find(x => x.slug === q.get("room")); if (r && r.available) pick(r.slug); } }
  });
})();
