/* Home page: booking bar, featured rooms, expanding panels, marquee, quotes. */
(function () {
  const { $, $$, esc, naira, api, I, roomMedia, dateRange, guests, motion, hydrate, toast } = window.Averon;

  /* hero: use a real video (hero.mp4 / hero.webm) or photo (hero.jpg) when you add one to public/images */
  (function () {
    const P = window.AVERON_PHOTOS || [], box = $("#hero-media"), hero = box && box.closest(".hero");
    const vid = ["/images/hero.mp4", "/images/hero.webm"].find(x => P.includes(x)), imgPath = ["/images/hero.jpg", "/images/hero.jpeg", "/images/hero.webp"].find(x => window.Averon.hasPhoto(x)), img = imgPath && window.Averon.photoSrc(imgPath, 2200);
    if (!vid && !img) return;
    hero.classList.add("has-hero-media");
    const m = window.Averon.reduce || !vid;
    box.innerHTML = m ? `<img src="${img || ""}" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">` : `<video autoplay muted loop playsinline preload="auto" ${img ? `poster="${img}"` : ""}><source src="${vid}"></video>`;
    if (m && !img) box.innerHTML = "";
    const bad = () => { hero.classList.remove("has-hero-media"); box.innerHTML = ""; };
    box.querySelector("img,video")?.addEventListener("error", bad); box.querySelector("source")?.addEventListener("error", bad);
  })();

  /* booking bar → /book with the chosen dates */
  const dr = dateRange($("#dr")), gs = guests($("#gs"));
  $("#bar").addEventListener("submit", e => {
    e.preventDefault();
    const d = dr.get();
    if (!d.start || !d.end) { dr.open(); toast("Choose your check-in and check-out dates."); return; }
    const g = gs.get();
    location.href = `/book?checkIn=${d.start}&checkOut=${d.end}&adults=${g.adults}&children=${g.children}`;
  });

  /* featured rooms */
  api("/api/rooms").then(({ rooms }) => {
    $("#room-rail").innerHTML = rooms.map((r, i) => `
      <a class="rcard zoomable" href="/rooms/${esc(r.slug)}">
        <div class="pic">${roomMedia(r)}<span class="badge">${esc(r.size)} m²</span></div>
        <div class="body"><h3>${esc(r.name)}</h3><p>${esc(r.tagline)}</p>
          <ul class="facts"><li>${I.user}Up to ${r.maxGuests}</li><li>${I.bed}${esc(r.bed)}</li></ul>
          <div class="foot"><div class="price">${naira(r.price)}<small>per night</small></div><span class="link-arrow">View ${I.arrow}</span></div></div>
      </a>`).join("");
  }).catch(() => { $("#room-rail").innerHTML = '<p style="color:var(--muted-l)">Rooms could not be loaded. Please refresh.</p>'; });

  /* expanding panels: tap to open on touch screens */
  const panels = $$(".panel");
  panels.forEach(p => { p.addEventListener("mouseenter", () => { panels.forEach(x => x.classList.toggle("act", x === p)); }); p.addEventListener("focusin", () => { panels.forEach(x => x.classList.toggle("act", x === p)); }); });

  /* marquee */
  const words = ["Rooftop sunsets", "Fire-cooked suya", "Silent rooms", "Lagoon mornings", "Late checkout", "Live jazz Fridays", "Slow breakfasts", "Power that never blinks"];
  $("#marq").innerHTML = [...words, ...words].map(w => `<span>${w}</span>`).join("");

  /* quotes (sample content: edit in backend/content.js) */
  window.Averon.config().then(c => {
    const box = $("#quotes"); if (!c || !c.reviews.length) return;
    box.innerHTML = c.reviews.map((r, i) => `<div class="quote${i ? "" : " on"}"><blockquote>“${esc(r.text)}”</blockquote><cite>${esc(r.name)} · ${esc(r.where)}</cite></div>`).join("") + `<div class="dots">${c.reviews.map((_, i) => `<button class="${i ? "" : "on"}" aria-label="Show quote ${i + 1}"></button>`).join("")}</div>`;
    const qs = $$(".quote", box), ds = $$(".dots button", box); let i = 0, t;
    const show = n => { i = (n + qs.length) % qs.length; qs.forEach((q, k) => q.classList.toggle("on", k === i)); ds.forEach((d, k) => d.classList.toggle("on", k === i)); };
    const play = () => { clearInterval(t); if (!window.Averon.reduce) t = setInterval(() => show(i + 1), 6500); };
    ds.forEach((d, k) => d.addEventListener("click", () => { show(k); play(); })); play();
  });
})();
