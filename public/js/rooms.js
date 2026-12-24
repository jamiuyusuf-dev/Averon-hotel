/* Rooms list page and single room page. */
(function () {
  const { $, $$, esc, naira, api, I, roomMedia, dateRange, guests, motion, fmt, nightsOf, toast } = window.Averon;

  const card = (r, i, extra = "") => `
    <a class="rcard zoomable" href="/rooms/${esc(r.slug)}${extra}" data-reveal style="--d:${(i % 3) * 0.08}s">
      <div class="pic">${roomMedia(r)}<span class="badge">${esc(r.size)} m²</span></div>
      <div class="body"><h3>${esc(r.name)}</h3><p>${esc(r.tagline)}</p>
        <ul class="facts"><li>${I.user}Up to ${r.maxGuests} guests</li><li>${I.bed}${esc(r.bed)}</li><li>${I.view}${esc(r.view)}</li></ul>
        <div class="foot"><div class="price">${naira(r.price)}<small>per night, before tax</small></div><span class="link-arrow">View ${I.arrow}</span></div></div>
    </a>`;

  /* ---------- list ---------- */
  const grid = $("#grid");
  if (grid) {
    let rooms = [], cap = 0, sort = "price-asc";
    const draw = () => {
      let list = rooms.filter(r => !cap || r.maxGuests >= cap);
      list.sort((a, b) => sort === "price-asc" ? a.price - b.price : sort === "price-desc" ? b.price - a.price : b.size - a.size);
      grid.innerHTML = list.length ? list.map((r, i) => card(r, i)).join("") : '<div class="empty" style="grid-column:1/-1">No rooms fit that many guests. Please contact us for group bookings.</div>';
      motion(grid);
    };
    api("/api/rooms").then(d => { rooms = d.rooms; draw(); }).catch(e => { grid.innerHTML = `<div class="empty" style="grid-column:1/-1">${esc(e.message)}</div>`; });
    $$("[data-cap]").forEach(b => b.addEventListener("click", () => { cap = Number(b.dataset.cap); $$("[data-cap]").forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); }));
    $("#sort").addEventListener("change", e => { sort = e.target.value; draw(); });
    return;
  }

  /* ---------- room photo gallery: main photo, arrows, thumbnails ---------- */
  function gallery(r) {
    const box = $("#rg"); if (!box) return;
    const { hasPhoto, photoSrc, scene, PAL } = window.Averon;
    let list = [`/images/rooms/${r.slug}.jpg`, ...[2, 3, 4, 5, 6, 7].map(n => `/images/rooms/${r.slug}-${n}.jpg`)].filter(hasPhoto);
    if (list.length < 2) return;
    let cur = 0, sx = null;
    const draw = () => {
      box.hidden = false;
      box.innerHTML = `<div class="rg-main"><div class="media">${scene(r.kind, PAL[r.palette] || PAL.green)}<img src="${esc(photoSrc(list[cur], 1600))}" alt="${esc(r.name)}, photo ${cur + 1}" decoding="async" referrerpolicy="no-referrer" data-main></div>
        <button class="rg-arrow p" type="button" aria-label="Previous photo">${I.left}</button><button class="rg-arrow n" type="button" aria-label="Next photo">${I.right}</button><span class="rg-count">${cur + 1} / ${list.length} photos</span></div>
        <div class="rg-thumbs">${list.map((p, i) => `<button type="button" data-i="${i}" aria-label="Show photo ${i + 1}" aria-current="${i === cur}"><div class="media"><img src="${esc(photoSrc(p, 400))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div></button>`).join("")}</div>`;
      box.querySelector("[data-main]").addEventListener("error", () => { list.splice(cur, 1); cur = 0; if (list.length < 2) box.hidden = true; else draw(); });
    };
    const go = n => { cur = (n + list.length) % list.length; draw(); };
    box.addEventListener("click", e => { const t = e.target.closest("[data-i]"), a = e.target.closest(".rg-arrow"); if (t) go(Number(t.dataset.i)); else if (a) go(cur + (a.classList.contains("n") ? 1 : -1)); });
    box.addEventListener("touchstart", e => (sx = e.touches[0].clientX), { passive: true });
    box.addEventListener("touchend", e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); sx = null; });
    box.tabIndex = 0; box.addEventListener("keydown", e => { if (e.key === "ArrowRight") go(cur + 1); if (e.key === "ArrowLeft") go(cur - 1); });
    draw();
  }

  /* ---------- single room ---------- */
  const root = $("#room"); if (!root) return;
  const slug = location.pathname.split("/").filter(Boolean).pop();
  const q = new URLSearchParams(location.search);
  Promise.all([api("/api/rooms/" + encodeURIComponent(slug)), api("/api/rooms")]).then(([{ room: r }, { rooms }]) => {
    document.title = `${r.name} · AVERON Hotel & Suites`;
    $("#rd-hero").innerHTML = `${roomMedia(r)}<div class="container"><div class="crumbs"><a href="/">Home</a> / <a href="/rooms">Rooms</a> / ${esc(r.name)}</div><span class="eyebrow">${esc(r.kind === "room" ? "Room" : "Suite")} · ${esc(r.size)} m²</span><h1 data-split>${esc(r.name)}</h1><p class="lead" style="margin-top:14px;color:var(--muted-l)">${esc(r.tagline)}</p></div>`;
    $("#rd-body").innerHTML = `<div class="rg" id="rg" hidden></div>
      <div class="bigfacts" data-reveal><div><small>Size</small><b>${esc(r.size)} m²</b></div><div><small>Sleeps</small><b>${r.maxGuests} guests</b></div><div><small>Bed</small><b>${esc(r.bed)}</b></div><div><small>View</small><b>${esc(r.view)}</b></div></div>
      <h2 style="font-size:clamp(1.8rem,3.4vw,2.6rem)" data-reveal>About this ${r.kind === "room" ? "room" : "suite"}</h2>
      <p class="lead" data-reveal style="margin-top:16px">${esc(r.description)}</p>
      <h3 style="margin-top:44px" data-reveal>What's included</h3>
      <ul class="amen">${r.amenities.map((a, i) => `<li data-reveal style="--d:${i * .04}s">${I.tick}${esc(a)}</li>`).join("")}</ul>
      <h3 style="margin-top:44px" data-reveal>Good to know</h3>
      <ul class="ticks" data-reveal><li>${I.tick}<span>Check-in from 2:00 PM, check-out by 12:00 noon.</span></li><li>${I.tick}<span>Free cancellation up to 48 hours before arrival.</span></li><li>${I.tick}<span>Prices are in naira. 5% service charge and 7.5% VAT are added at booking.</span></li></ul>`;
    gallery(r);
    $("#rd-card").innerHTML = `
      <div class="price">${naira(r.price)}<small>per night, before tax</small></div>
      <div class="bar-lite"><div id="dr"></div><div id="gs"></div></div>
      <div id="rq" class="note" style="min-height:24px">Choose your dates to see the total.</div>
      <a class="btn" id="go" href="#" style="pointer-events:none;opacity:.55">Reserve this room ${I.arrow}</a>
      <p class="note" style="margin:0;text-align:center">Nothing is charged until you reserve and choose to pay.</p>`;
    $("#more").innerHTML = rooms.filter(x => x.slug !== r.slug).slice(0, 3).map((x, i) => card(x, i)).join("");

    const dr = dateRange($("#dr"), { start: q.get("checkIn") || "", end: q.get("checkOut") || "", onChange: update });
    const gs = guests($("#gs"), { adults: Number(q.get("adults")) || 2, children: Number(q.get("children")) || 0, onChange: update });
    let tk = 0;
    function update() {
      const d = dr.get(), g = gs.get(), go = $("#go"), box = $("#rq");
      const off = () => { go.style.pointerEvents = "none"; go.style.opacity = .55; go.href = "#"; };
      if (!d.start || !d.end) { box.textContent = "Choose your dates to see the total."; return off(); }
      if (g.adults + g.children > r.maxGuests) { box.innerHTML = `<span style="color:var(--bad)">This room sleeps up to ${r.maxGuests} guests.</span>`; return off(); }
      const my = ++tk;
      api(`/api/quote?room=${r.slug}&checkIn=${d.start}&checkOut=${d.end}&adults=${g.adults}&children=${g.children}`).then(({ quote: z, left }) => {
        if (my !== tk) return;
        if (left < 1) { box.innerHTML = `<span style="color:var(--bad);font-weight:600">Not available for these dates.</span> Try other dates or another room.`; return off(); }
        box.innerHTML = `<div class="tot"><span>${z.nights} night${z.nights > 1 ? "s" : ""} · taxes included</span><b>${naira(z.total)}</b></div>${left <= 2 ? `<div class="left-tag" style="margin-top:8px">ONLY ${left} LEFT FOR THESE DATES</div>` : ""}`;
        go.style.pointerEvents = ""; go.style.opacity = 1; go.href = `/book?room=${r.slug}&checkIn=${d.start}&checkOut=${d.end}&adults=${g.adults}&children=${g.children}`;
      }).catch(e => { if (my === tk) { box.innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`; off(); } });
    }
    update(); motion(root); window.Averon.hydrate(root);
  }).catch(e => { root.innerHTML = `<div class="container sec"><div class="empty">${esc(e.message)} <a class="link-arrow" href="/rooms">All rooms</a></div></div>`; });
})();
