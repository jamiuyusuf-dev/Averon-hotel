/* AVERON Hotel: shared code (navigation, footer, animations, illustrated scenes, date + guest pickers). */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const naira = n => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");

  /* ---------- icons ---------- */
  const I = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.6"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5"/></svg>',
    size: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/></svg>',
    view: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.2.2-.3.4-.1.7.2.4.9 1.4 1.9 2.3 1.300 1.100 2.400 1.500 2.700 1.700.3.1.5.1.7-.1l.9-1.100c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.4.1.2.1.8-.2 1.600z"/></svg>',
    arch: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 42V22a16 16 0 0 1 32 0v20M15 42V23a9 9 0 0 1 18 0v19M24 42V14" stroke-linecap="round"/></svg>',
  };

  /* ---------- api + toast ---------- */
  async function api(path, opt = {}) {
    const o = { method: opt.method || "GET", headers: { "Content-Type": "application/json", "X-Requested-With": "averon" }, credentials: "same-origin" };
    if (opt.body) o.body = JSON.stringify(opt.body);
    let res, data;
    try { res = await fetch(path, o); data = await res.json(); } catch { throw new Error("Could not reach the server. Check your connection and try again."); }
    if (!res.ok || data.success === false) { const e = new Error(data.message || "Something went wrong."); e.status = res.status; throw e; }
    return data;
  }
  function toast(msg, err) {
    let box = $(".toasts"); if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); document.body.appendChild(box); }
    const t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.textContent = msg; box.appendChild(t);
    setTimeout(() => { t.style.transition = "opacity .4s"; t.style.opacity = 0; setTimeout(() => t.remove(), 450); }, 4200);
  }

  /* ---------- illustrated scenes (shown until you add real photos) ---------- */
  let gid = 0;
  const SKY = (a, b) => `<linearGradient id="@s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  function mix(h1, h2, t) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const a = p(h1), b = p(h2); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
  const skyline = (x, y, w, h, c, seed = 1) => { let s = "", cx = x, r = seed; while (cx < x + w) { r = (r * 9301 + 49297) % 233280; const bw = 26 + (r / 233280) * 46, bh = 30 + ((r * 7) % 233280) / 233280 * h; s += `<rect x="${cx}" y="${y - bh}" width="${bw}" height="${bh + 400}" fill="${c}"/>`; if (bh > h * .6) for (let k = 0; k < 3; k++) s += `<rect x="${cx + 6 + k * 12}" y="${y - bh + 12}" width="3" height="3" fill="#ffe7a8" opacity=".75"/>`; cx += bw + 3; } return s; };
  function scene(kind, pal) {
    const id = "g" + (++gid), [dark, gold, light] = pal || ["#2b3a33", "#c9a45c", "#efe6d2"];
    const wall = mix(dark, "#000000", .15), floor = mix(dark, "#000000", .45), warm = mix(gold, "#ffffff", .35);
    const defs = `<defs>${SKY(mix(light, dark, .25), mix(light, gold, .35)).replace("@s", id + "s")}<radialGradient id="${id}l"><stop offset="0" stop-color="${warm}" stop-opacity=".9"/><stop offset="1" stop-color="${warm}" stop-opacity="0"/></radialGradient><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(gold, "#7fb0c0", .5)}"/><stop offset="1" stop-color="${mix(dark, "#1a6a80", .5)}"/></linearGradient><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(dark, "#000", .1)}"/><stop offset="1" stop-color="${floor}"/></linearGradient></defs>`;
    const grain = `<rect width="800" height="600" fill="url(#${id}f)" opacity=".0"/>`;
    let b = "";
    const windowBlock = (x, y, w, h) => `<rect x="${x - 8}" y="${y - 8}" width="${w + 16}" height="${h + 16}" fill="${mix(dark, "#000", .5)}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}s)"/><g clip-path="inset(0)"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden">${skyline(0, h - 14, w, h * .5, mix(dark, "#000", .35), (x | 0) + 3)}</svg></g><rect x="${x + w / 2 - 2}" y="${y}" width="4" height="${h}" fill="${mix(dark, "#000", .5)}"/>`;
    const bed = (x, y, w) => `<rect x="${x - 14}" y="${y - 120}" width="${w + 28}" height="150" rx="10" fill="${mix(dark, gold, .25)}"/><rect x="${x}" y="${y - 16}" width="${w}" height="92" rx="14" fill="${light}"/><rect x="${x}" y="${y + 24}" width="${w}" height="52" rx="12" fill="${mix(gold, dark, .35)}"/><rect x="${x + 16}" y="${y - 36}" width="${w / 2 - 28}" height="38" rx="12" fill="#fff" opacity=".92"/><rect x="${x + w / 2 + 12}" y="${y - 36}" width="${w / 2 - 28}" height="38" rx="12" fill="#fff" opacity=".92"/><rect x="${x - 8}" y="${y + 70}" width="${w + 16}" height="16" fill="${floor}" opacity=".6"/>`;
    const lamp = (x, y) => `<circle cx="${x}" cy="${y - 20}" r="90" fill="url(#${id}l)"/><rect x="${x - 3}" y="${y}" width="6" height="52" fill="${gold}"/><path d="M${x - 24} ${y} L${x - 14} ${y - 36} H${x + 14} L${x + 24} ${y}Z" fill="${warm}"/><rect x="${x - 26}" y="${y + 52}" width="52" height="64" rx="4" fill="${mix(dark, gold, .3)}"/>`;
    const floorRect = `<rect y="420" width="800" height="180" fill="url(#${id}f)"/><ellipse cx="400" cy="520" rx="280" ry="36" fill="${mix(gold, dark, .6)}" opacity=".5"/>`;
    switch (kind) {
      case "pool":
        b = `<rect width="800" height="600" fill="url(#${id}s)"/><circle cx="560" cy="170" r="70" fill="${warm}" opacity=".85"/>${skyline(0, 320, 800, 110, mix(dark, gold, .25), 11)}<rect y="320" width="800" height="280" fill="${mix(light, dark, .5)}"/><rect x="60" y="360" width="680" height="190" rx="10" fill="url(#${id}w)"/>${[1, 2, 3, 4, 5].map(i => `<path d="M${60 + i * 110} 365 V545" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`).join("")}<path d="M80 400q40-10 80 0t80 0 80 0 80 0 80 0 80 0 80 0" stroke="#fff" stroke-opacity=".35" fill="none" stroke-width="2"/><path d="M80 450q40-10 80 0t80 0 80 0 80 0 80 0 80 0 80 0" stroke="#fff" stroke-opacity=".25" fill="none" stroke-width="2"/>${[90, 190, 560, 660].map(x => `<rect x="${x}" y="565" width="70" height="14" rx="6" fill="#fff" opacity=".9"/>`).join("")}<path d="M10 330q20-90 60-110M10 330q40-60 90-50M10 330q-10-70-50-90" stroke="${mix(dark, "#2a6a40", .5)}" stroke-width="6" fill="none"/>`;
        break;
      case "dining":
        b = `<rect width="800" height="600" fill="${wall}"/>${[150, 400, 650].map(x => `<line x1="${x}" y1="0" x2="${x}" y2="130" stroke="${gold}" stroke-width="2"/><circle cx="${x}" cy="150" r="120" fill="url(#${id}l)"/><path d="M${x - 34} 170 Q${x} 100 ${x + 34} 170Z" fill="${gold}"/>`).join("")}<rect y="400" width="800" height="200" fill="url(#${id}f)"/>${[130, 400, 670].map(x => `<ellipse cx="${x}" cy="470" rx="110" ry="26" fill="${light}"/><ellipse cx="${x}" cy="468" rx="60" ry="12" fill="${mix(light, dark, .2)}"/><rect x="${x - 6}" y="420" width="12" height="40" fill="${warm}"/><circle cx="${x}" cy="414" r="26" fill="url(#${id}l)"/><rect x="${x - 4}" y="496" width="8" height="90" fill="${floor}"/>`).join("")}<rect x="40" y="250" width="720" height="10" fill="${mix(dark, gold, .3)}" opacity=".6"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${80 + i * 115}" y="205" width="12" height="45" rx="4" fill="${mix(gold, dark, .3)}"/>`).join("")}`;
        break;
      case "spa":
        b = `<rect width="800" height="600" fill="${wall}"/><rect x="540" y="60" width="200" height="300" rx="100" fill="url(#${id}s)" opacity=".9"/>${floorRect}<ellipse cx="400" cy="470" rx="230" ry="60" fill="url(#${id}w)" opacity=".85"/><ellipse cx="400" cy="470" rx="250" ry="70" fill="none" stroke="${warm}" stroke-opacity=".4" stroke-width="3"/>${[[180, 380, 70], [210, 346, 52], [232, 318, 36]].map(([x, y, w]) => `<ellipse cx="${x}" cy="${y + 20}" rx="${w}" ry="${w * .36}" fill="${mix(dark, light, .5)}"/>`).join("")}<circle cx="640" cy="440" r="70" fill="url(#${id}l)"/><rect x="624" y="420" width="32" height="30" rx="5" fill="${light}"/><path d="M640 418q-8-18 0-30 8 12 0 30z" fill="${warm}"/>${[0, 1, 2].map(i => `<path d="M${380 + i * 20} 400q-20-40 0-80t0-60" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none"/>`).join("")}`;
        break;
      case "lobby":
        b = `<rect width="800" height="600" fill="${wall}"/>${[0, 1, 2].map(i => { const w = 520 - i * 140, x = 400 - w / 2, h = 380 - i * 40; return `<path d="M${x} 440 V${440 - h + w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 V440" fill="${i % 2 ? mix(dark, "#000", .3) : mix(dark, gold, .12)}" stroke="${gold}" stroke-opacity="${.9 - i * .25}" stroke-width="3"/>` }).join("")}<circle cx="400" cy="210" r="140" fill="url(#${id}l)"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${400 + (i - 3) * 22}" cy="${130 + Math.abs(i - 3) * 14}" r="6" fill="${warm}"/>`).join("")}<rect y="440" width="800" height="160" fill="url(#${id}f)"/><rect x="250" y="440" width="300" height="160" fill="${gold}" opacity=".12"/><rect x="40" y="170" width="46" height="270" fill="${mix(dark, gold, .2)}"/><rect x="714" y="170" width="46" height="270" fill="${mix(dark, gold, .2)}"/>`;
        break;
      case "terrace":
        b = `<rect width="800" height="600" fill="url(#${id}s)"/><circle cx="520" cy="300" r="90" fill="${warm}"/><circle cx="520" cy="300" r="170" fill="url(#${id}l)"/><rect y="340" width="800" height="120" fill="url(#${id}w)"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${420 + i * 18} ${350 + i * 18}h${160 - i * 30}" stroke="${warm}" stroke-opacity=".55" stroke-width="2"/>`).join("")}${skyline(0, 346, 300, 70, mix(dark, gold, .22), 5)}<rect y="450" width="800" height="150" fill="url(#${id}f)"/><rect x="0" y="420" width="800" height="12" fill="${floor}"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 52 + 14}" y="420" width="6" height="60" fill="${floor}"/>`).join("")}<g fill="${mix(dark, "#000", .35)}"><rect x="130" y="500" width="100" height="14" rx="6"/><rect x="140" y="470" width="14" height="40"/><rect x="560" y="500" width="100" height="14" rx="6"/><rect x="640" y="470" width="14" height="40"/><circle cx="400" cy="520" r="34"/></g>`;
        break;
      case "residence":
        b = `<rect width="800" height="600" fill="${wall}"/>${windowBlock(60, 70, 680, 270)}<circle cx="400" cy="40" r="120" fill="url(#${id}l)"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${400 + (i - 2) * 30}" cy="${40 + (i % 2) * 20}" r="7" fill="${warm}"/>`).join("")}${floorRect}<rect x="120" y="380" width="360" height="86" rx="18" fill="${mix(dark, gold, .35)}"/><rect x="120" y="340" width="360" height="62" rx="16" fill="${mix(dark, gold, .25)}"/><rect x="560" y="410" width="160" height="14" rx="6" fill="${light}"/><rect x="580" y="424" width="10" height="50" fill="${floor}"/><rect x="690" y="424" width="10" height="50" fill="${floor}"/>${[590, 640, 690].map(x => `<circle cx="${x}" cy="400" r="9" fill="${warm}"/>`).join("")}`;
        break;
      case "suite":
        b = `<rect width="800" height="600" fill="${wall}"/>${windowBlock(420, 80, 320, 260)}${floorRect}${bed(440, 420, 260)}${lamp(410, 310)}<rect x="40" y="360" width="250" height="90" rx="20" fill="${mix(dark, gold, .35)}"/><rect x="40" y="320" width="250" height="60" rx="18" fill="${mix(dark, gold, .22)}"/><rect x="80" y="456" width="170" height="10" rx="5" fill="${warm}" opacity=".7"/>`;
        break;
      case "skyline":
        b = `<rect width="800" height="600" fill="url(#${id}s)"/><circle cx="600" cy="230" r="120" fill="url(#${id}l)"/><circle cx="600" cy="230" r="60" fill="${warm}"/>${skyline(0, 460, 800, 240, mix(dark, "#000", .15), 21)}<rect y="460" width="800" height="140" fill="url(#${id}w)"/>`;
        break;
      default: // room
        b = `<rect width="800" height="600" fill="${wall}"/>${windowBlock(80, 90, 250, 230)}${floorRect}${bed(380, 420, 330)}${lamp(300, 340)}${lamp(750, 340).replace(/cx="750"/, 'cx="750"')}<rect x="60" y="520" width="170" height="8" rx="4" fill="${warm}" opacity=".6"/>`;
    }
    return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${defs}${b}${grain}<rect width="800" height="600" fill="url(#${id}l)" opacity="0"/></svg>`;
  }
  const PHOTOS = new Set(window.AVERON_PHOTOS || []); // your own files found in /public/images (see /photos.js)
  const REMOTE = window.AVERON_REMOTE || {};            // Unsplash fallbacks (js/photos-remote.js)
  const hasPhoto = p => !!p && (PHOTOS.has(p) || !!REMOTE[p]);
  const photoSrc = (p, w = 1600) => PHOTOS.has(p) ? p : REMOTE[p] ? `https://images.unsplash.com/${REMOTE[p].id}?auto=format&fit=crop&w=${w}&q=70` : "";
  function media(kind, pal, photo, w) {
    return `<div class="media">${scene(kind, pal)}${hasPhoto(photo) ? `<img src="${esc(photoSrc(photo, w))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</div>`;
  }
  // a photo that fails to load (file missing) is simply removed, so the illustrated scene underneath shows
  document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest(".media")) t.remove(); }, true);
  const PAL = { green: ["#2b3a33", "#c9a45c", "#efe6d2"], blue: ["#1f3340", "#d8b46a", "#e9eef0"], brown: ["#33281f", "#c9a45c", "#f0e4cf"], teal: ["#173a3a", "#e2bd72", "#e7f0ec"], night: ["#1a1a1f", "#d4af61", "#efe9dc"] };
  function hydrate(root = document) {
    $$("[data-scene]", root).forEach(el => { if (el.dataset.done) return; el.dataset.done = 1; const pal = PAL[el.dataset.palette] || (el.dataset.palette ? el.dataset.palette.split(",") : null); el.insertAdjacentHTML("afterbegin", media(el.dataset.scene, pal, el.dataset.photo)); });
  }
  const roomMedia = r => media(r.kind, r.palette, `/images/rooms/${r.slug}.jpg`);

  /* ---------- header, drawer, footer ---------- */
  const LINKS = [["/rooms", "Rooms & Suites"], ["/experiences", "Experiences"], ["/gallery", "Gallery"], ["/about", "About"], ["/contact", "Contact"]];
  let CONFIG = null;
  const cfgPromise = fetch("/api/config").then(r => r.json()).then(c => (CONFIG = c)).catch(() => null);

  function chrome() {
    const page = location.pathname.replace(/\/$/, "") || "/";
    const cur = h => (page === h || (h === "/rooms" && page.startsWith("/rooms/"))) ? ' aria-current="page"' : "";
    document.body.insertAdjacentHTML("afterbegin", `<a class="skip" href="#main">Skip to content</a><div class="progress" aria-hidden="true"></div>
<header class="nav" id="nav"><div class="container">
<div class="nav-l">${page === "/" ? "" : `<button class="navback" type="button" aria-label="Go back">${I.left}<span>Back</span></button>`}<a class="logo" href="/" aria-label="AVERON Hotel, home">${I.arch}<span>Averon<small>HOTEL & SUITES</small></span></a></div>
<nav class="links" aria-label="Main">${[["/", "Home"], ...LINKS].map(([h, t]) => `<a href="${h}"${cur(h)}>${t}</a>`).join("")}</nav>
<div class="nav-cta"><a class="navlink" id="nav-acct" href="/login">Sign in</a><a class="btn sm" href="/book">Book now ${I.arrow}</a><button class="burger" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><i></i></button></div>
</div></header>
<div class="drawer" id="drawer"><a class="big" href="/">Home</a>${LINKS.map(([h, t]) => `<a class="big" href="${h}">${t}</a>`).join("")}<a class="big" href="/book" style="color:var(--gold)">Book your stay</a><a class="big" id="dr-acct" href="/login">Sign in</a><a class="big" id="dr-signup" href="/signup">Create account</a><p class="meta">Victoria Island, Lagos · <a href="/manage" style="text-decoration:underline">Manage a booking</a></p></div>`);
    const main = $("main"); if (main && !main.id) main.id = "main";
    /* guest account link: "Sign in" becomes "My account" once signed in */
    window.Averon.me().then(c => { if (!c) return; const a = $("#nav-acct"), d = $("#dr-acct"); if (a) { a.textContent = c.name.split(" ")[0]; a.href = "/account"; a.title = "My account"; } if (d) { d.textContent = "My account"; d.href = "/account"; } $("#dr-signup")?.remove(); });
    $(".navback")?.addEventListener("click", () => { const same = document.referrer && new URL(document.referrer).origin === location.origin; if (same && history.length > 1) history.back(); else location.href = page.startsWith("/rooms/") ? "/rooms" : "/"; });
    const HP = { "/rooms": "/images/rooms/executive-suite.jpg", "/experiences": "/images/experiences/dining.jpg", "/gallery": "/images/lobby.jpg", "/about": "/images/about.jpg", "/contact": "/images/terrace.jpg", "/book": "/images/rooms/lagoon-terrace-suite.jpg", "/manage": "/images/lobby.jpg", "/login": "/images/lobby.jpg", "/signup": "/images/terrace.jpg", "/account": "/images/about.jpg" }[page];
    const ph = $(".page-hero");
    if (ph && HP && hasPhoto(HP)) { ph.classList.add("has-ph"); ph.insertAdjacentHTML("afterbegin", `<div class="media ph-media"><img src="${esc(photoSrc(HP, 2000))}" alt="" decoding="async" fetchpriority="high" referrerpolicy="no-referrer"></div>`); }
    document.body.insertAdjacentHTML("beforeend", `<footer class="footer"><div class="container">
<div class="f-grid"><div><a class="logo" href="/">${I.arch}<span>Averon</span></a><p style="margin:20px 0 0;max-width:36ch;color:var(--muted-l)" id="f-tag">Where Lagos comes to rest.</p></div>
<div><h4>Explore</h4><ul><li><a href="/rooms">Rooms & Suites</a></li><li><a href="/experiences">Dining & Spa</a></li><li><a href="/gallery">Gallery</a></li><li><a href="/about">Our story</a></li></ul></div>
<div><h4>Guests</h4><ul><li><a href="/book">Book a room</a></li><li><a href="/manage">Manage booking</a></li><li><a href="/contact">Contact & FAQ</a></li></ul></div>
<div><h4>Visit</h4><ul id="f-visit"><li>Victoria Island, Lagos</li><li>Check-in 2:00 PM · Check-out 12:00</li></ul></div></div>
<div class="big-word" aria-hidden="true">AVERON</div>
<div class="f-bottom"><span>© ${new Date().getFullYear()} AVERON Hotel & Suites. All rights reserved.</span><span>Crafted by AVERON</span></div></div></footer>`);
    const nav = $("#nav"); let last = 0;
    const onScroll = () => {
      const y = scrollY; nav.classList.toggle("solid", y > 30 || document.body.hasAttribute("data-solid-nav"));
      if (!document.body.classList.contains("menu-open")) nav.classList.toggle("hide", y > 500 && y > last + 4 ? true : y < last - 4 ? false : nav.classList.contains("hide"));
      last = y;
      const h = document.documentElement.scrollHeight - innerHeight; $(".progress").style.transform = `scaleX(${h > 0 ? Math.min(1, y / h) : 0})`;
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    const burger = $(".burger"), setMenu = on => { document.body.classList.toggle("menu-open", on); burger.setAttribute("aria-expanded", on); burger.setAttribute("aria-label", on ? "Close menu" : "Open menu"); nav.classList.remove("hide"); };
    burger.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
    $$("#drawer a").forEach(a => a.addEventListener("click", () => setMenu(false)));
    addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });
    addEventListener("resize", () => { if (innerWidth >= 1000) setMenu(false); });
    // smooth fade between pages
    document.addEventListener("click", e => {
      const a = e.target.closest("a[href]"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target || reduce) return;
      const u = new URL(a.href, location.href); if (u.origin !== location.origin || u.pathname === location.pathname || /\.[a-z0-9]+$/i.test(u.pathname)) return;
      e.preventDefault(); document.body.classList.add("leaving"); setTimeout(() => (location.href = a.href), 220);
    });
    addEventListener("pageshow", e => { if (e.persisted) document.body.classList.remove("leaving"); });
    cfgPromise.then(c => {
      if (!c) return; const h = c.hotel;
      $("#f-tag").textContent = h.tagline;
      $("#f-visit").innerHTML = `<li>${esc(h.address)}</li><li>${esc(h.phone)}</li><li>${esc(h.email)}</li><li>Check-in ${esc(h.checkIn)} · Check-out ${esc(h.checkOut)}</li>`;
      if (c.whatsapp) document.body.insertAdjacentHTML("beforeend", `<a class="wa" href="https://wa.me/${c.whatsapp}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${I.wa}</a>`);
    });
  }

  /* ---------- scroll animations ---------- */
  function split(el) {
    if (el.dataset.splitDone) return; el.dataset.splitDone = 1;
    const out = []; let i = 0;
    const walk = (node, target) => node.childNodes.forEach(n => {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) target.appendChild(document.createTextNode(" ")); else { const w = document.createElement("span"); w.className = "w"; w.innerHTML = `<span style="--i:${i++}">${esc(t)}</span>`; target.appendChild(w); } });
      else if (n.nodeName === "BR") target.appendChild(document.createElement("br"));
      else { const c = n.cloneNode(false); target.appendChild(c); walk(n, c); }
    });
    const frag = document.createDocumentFragment(); walk(el, frag);
    el.setAttribute("aria-label", el.textContent); el.textContent = ""; el.appendChild(frag); el.classList.add("split");
    $$(".w", el).forEach(w => w.setAttribute("aria-hidden", "true"));
  }
  function counter(el) {
    const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split(".")[1] || "").length, suf = el.dataset.suffix || "";
    if (reduce) { el.textContent = end.toFixed(dec) + suf; return; }
    const t0 = performance.now(), dur = 1800;
    const tick = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = (end * e).toFixed(dec) + suf; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  let io;
  function motion(root = document) {
    $$("[data-split]", root).forEach(split);
    if (!io) io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); if (e.target.dataset.count) counter(e.target); io.unobserve(e.target); } }), { threshold: .14, rootMargin: "0px 0px -6% 0px" });
    $$("[data-reveal],[data-split],.mask,[data-count]", root).forEach(el => { if (!el.dataset.obs) { el.dataset.obs = 1; io.observe(el); } });
  }
  function parallax() {
    if (reduce) return; const els = $$("[data-parallax]"); if (!els.length) return; let tick = false;
    const run = () => { tick = false; els.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) return; const k = parseFloat(el.dataset.parallax) || .1; el.style.transform = `translate3d(0,${((r.top + r.height / 2 - innerHeight / 2) * -k).toFixed(1)}px,0)`; }); };
    addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true }); run();
  }
  function rails() {
    $$("[data-rail]").forEach(wrap => {
      const rail = $(".rail", wrap), step = () => Math.min(rail.clientWidth * .8, 420);
      $("[data-prev]", wrap)?.addEventListener("click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
      $("[data-next]", wrap)?.addEventListener("click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
      let down = false, sx = 0, sl = 0, moved = false;
      rail.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft; rail.style.scrollSnapType = "none"; });
      addEventListener("pointermove", e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) moved = true; rail.scrollLeft = sl - dx; });
      addEventListener("pointerup", () => { if (!down) return; down = false; rail.style.scrollSnapType = ""; });
      rail.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    });
  }
  function magnetic() {
    if (reduce || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    $$(".btn:not(.sm)").forEach(b => { b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .15}px,${(e.clientY - r.top - r.height / 2) * .25}px)`; }); b.addEventListener("pointerleave", () => (b.style.transform = "")); });
  }
  function newsletter() {
    $$("[data-newsletter]").forEach(f => f.addEventListener("submit", async e => {
      e.preventDefault(); const btn = $("button", f), em = $("input", f).value; btn.disabled = true;
      try { await api("/api/newsletter", { method: "POST", body: { email: em } }); toast("Thank you. You're on the list."); f.reset(); } catch (er) { toast(er.message, true); }
      btn.disabled = false;
    }));
  }

  /* ---------- date range + guests pickers ---------- */
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const todayISO = () => iso(new Date());
  const fmt = (s, o) => s ? parse(s).toLocaleDateString("en-GB", o || { weekday: "short", day: "numeric", month: "short" }) : "";
  const nightsOf = (a, b) => a && b ? Math.round((parse(b) - parse(a)) / 86400000) : 0;
  const addISO = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const openPops = new Set();
  function setPop(pop, btn, on) {
    pop.classList.toggle("open", on); btn.setAttribute("aria-expanded", on);
    if (on) openPops.add(pop); else openPops.delete(pop);
    const mobile = innerWidth < 760, bd = pop.parentElement.querySelector(".backdrop"); if (bd) bd.classList.toggle("on", on && mobile);
    if (on) { // flip upwards if there is no room below (desktop)
      pop.classList.remove("up"); if (!mobile) { const r = pop.getBoundingClientRect(); if (r.bottom > innerHeight - 8 && btn.getBoundingClientRect().top > r.height + 20) pop.classList.add("up"); }
    }
  }
  const closeAll = () => { [...openPops].forEach(p => { p.classList.remove("open"); p._btn && p._btn.setAttribute("aria-expanded", false); }); openPops.clear(); $$(".backdrop.on").forEach(b => b.classList.remove("on")); };
  document.addEventListener("click", e => { if (e.target.classList && e.target.classList.contains("backdrop")) return closeAll(); const path = e.composedPath(); /* path is fixed at click time, so it survives the calendar redrawing itself */ if (openPops.size && ![...openPops].some(p => path.includes(p.parentElement))) closeAll(); });
  addEventListener("keydown", e => { if (e.key === "Escape") closeAll(); });

  function dateRange(root, opt = {}) {
    const st = { start: opt.start || "", end: opt.end || "", hover: "", view: null };
    const t = todayISO(); st.view = parse((st.start || t).slice(0, 8) + "01");
    root.classList.add("pick");
    root.innerHTML = `<div class="dr-field field" role="button" tabindex="0" aria-haspopup="dialog" aria-expanded="false" style="padding:0"><div class="half"><span>Check in</span><b></b></div><div class="half"><span>Check out</span><b></b></div><i class="nights"></i></div><div class="backdrop"></div><div class="pop dates" role="dialog" aria-label="Choose dates"></div>`;
    const field = $(".dr-field", root), pop = $(".pop", root); pop._btn = field;
    const draw = () => {
      const [b1, b2] = $$(".half b", field), n = nightsOf(st.start, st.end);
      b1.textContent = st.start ? fmt(st.start) : "Add date"; b1.className = st.start ? "" : "ph"; b2.textContent = st.end ? fmt(st.end) : "Add date"; b2.className = st.end ? "" : "ph";
      const nb = $(".nights", field); nb.textContent = n ? `${n} night${n > 1 ? "s" : ""}` : ""; nb.classList.toggle("on", !!n);
    };
    const month = (d) => {
      const y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      let h = `<div class="cal"><h4>${d.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h4><div class="cal-grid">${["M", "T", "W", "T", "F", "S", "S"].map(x => `<div class="dow">${x}</div>`).join("")}${"<span></span>".repeat(first)}`;
      const end = st.end || st.hover;
      for (let i = 1; i <= days; i++) {
        const s = `${y}-${pad(m + 1)}-${pad(i)}`, dis = s < t;
        const edgeS = s === st.start, edgeE = s === st.end, inR = st.start && end && s > st.start && s < end && !dis;
        h += `<button type="button" data-d="${s}" class="${s === t ? "today " : ""}${edgeS ? "edge s " + (st.end ? "has-end " : "") : ""}${edgeE ? "edge e " : ""}${inR ? "range" : ""}"${dis ? " disabled" : ""} aria-label="${parse(s).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}"${edgeS || edgeE ? ' aria-pressed="true"' : ""}>${i}</button>`;
      }
      return h + "</div></div>";
    };
    const render = () => {
      const two = innerWidth >= 760, a = st.view, b = new Date(a.getFullYear(), a.getMonth() + 1, 1), n = nightsOf(st.start, st.end);
      const canPrev = a > parse(t.slice(0, 8) + "01");
      pop.innerHTML = `<div class="cal-nav"><button type="button" data-nav="-1" aria-label="Previous month"${canPrev ? "" : " disabled"}>${I.left}</button><button type="button" data-nav="1" aria-label="Next month">${I.right}</button></div><div class="cal-months">${month(a)}${two ? month(b) : ""}</div><div class="cal-foot"><span>${n ? `<b>${n} night${n > 1 ? "s" : ""}</b> · ${fmt(st.start, { day: "numeric", month: "short" })} to ${fmt(st.end, { day: "numeric", month: "short" })}` : st.start ? "Now choose your check-out date" : "Choose your check-in date"}</span><span style="display:flex;gap:16px">${st.start ? '<button type="button" data-clear>Clear</button>' : ""}<button type="button" data-close>Done</button></span></div>`;
    };
    pop.addEventListener("click", e => {
      const nb = e.target.closest("[data-nav]"), day = e.target.closest("[data-d]");
      if (nb) { st.view = new Date(st.view.getFullYear(), st.view.getMonth() + Number(nb.dataset.nav), 1); render(); return; }
      if (e.target.closest("[data-clear]")) { st.start = st.end = ""; draw(); render(); opt.onChange && opt.onChange(st.start, st.end); return; }
      if (e.target.closest("[data-close]")) { setPop(pop, field, false); return; }
      if (day) {
        const d = day.dataset.d;
        if (!st.start || st.end || d <= st.start) { st.start = d; st.end = ""; } else { st.end = d; }
        draw(); render(); opt.onChange && opt.onChange(st.start, st.end);
        if (st.end) setTimeout(() => setPop(pop, field, false), 380);
      }
    });
    pop.addEventListener("pointerover", e => { const day = e.target.closest("[data-d]"); if (!day || !st.start || st.end) return; st.hover = day.dataset.d; $$("[data-d]", pop).forEach(b => { const s = b.dataset.d; b.classList.toggle("range", s > st.start && s < st.hover && !b.disabled); }); });
    const toggle = () => { const on = !pop.classList.contains("open"); closeAll(); if (on) { render(); setPop(pop, field, true); } };
    field.addEventListener("click", toggle);
    field.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    draw();
    return { get: () => ({ start: st.start, end: st.end }), set(s, e) { st.start = s || ""; st.end = e || ""; if (s) st.view = parse(s.slice(0, 8) + "01"); draw(); }, open: toggle };
  }

  function guests(root, opt = {}) {
    const st = { adults: opt.adults || 2, children: opt.children || 0 };
    root.classList.add("pick");
    root.innerHTML = `<button type="button" class="field" aria-haspopup="dialog" aria-expanded="false"><span>Guests</span><b></b></button><div class="backdrop"></div><div class="pop guests right" role="dialog" aria-label="Guests"></div>`;
    const btn = $(".field", root), pop = $(".pop", root); pop._btn = btn;
    const label = () => { const g = st.adults + st.children; $("b", btn).textContent = `${g} guest${g > 1 ? "s" : ""}${st.children ? ` · ${st.children} child${st.children > 1 ? "ren" : ""}` : ""}`; };
    const row = (k, t, s, min, max) => `<div class="g-row"><div><b>${t}</b><small>${s}</small></div><div class="step"><button type="button" data-k="${k}" data-v="-1" aria-label="Fewer ${t.toLowerCase()}"${st[k] <= min ? " disabled" : ""}>−</button><output>${st[k]}</output><button type="button" data-k="${k}" data-v="1" aria-label="More ${t.toLowerCase()}"${st[k] >= max ? " disabled" : ""}>+</button></div></div>`;
    const render = () => { pop.innerHTML = row("adults", "Adults", "Age 13+", 1, 8) + row("children", "Children", "Age 0 to 12", 0, 6) + `<div class="cal-foot"><span></span><button type="button" data-close>Done</button></div>`; };
    pop.addEventListener("click", e => {
      const b = e.target.closest("[data-k]"); if (e.target.closest("[data-close]")) return setPop(pop, btn, false);
      if (b) { st[b.dataset.k] += Number(b.dataset.v); label(); render(); opt.onChange && opt.onChange({ ...st }); }
    });
    btn.addEventListener("click", () => { const on = !pop.classList.contains("open"); closeAll(); if (on) { render(); setPop(pop, btn, true); } });
    label();
    return { get: () => ({ ...st }), set(a, c) { st.adults = a; st.children = c; label(); } };
  }

  /* ---------- boot ---------- */
  /* pointer effects: spotlight glow on cards, 3D tilt on room cards + gallery tiles, soft cursor light (desktop only) */
  function fx() {
    if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const SPOT = ".rcard,.panel,.bookcard,.card,.amen li,.kpi,.arow,.gitem,.stats div,.bigfacts div,.cta", TILT = ".rcard,.gitem";
    const glow = document.createElement("div"); glow.className = "cursor-light"; document.body.appendChild(glow);
    let gx = 0, gy = 0, raf = 0;
    addEventListener("pointermove", e => {
      gx = e.clientX; gy = e.clientY; glow.classList.add("on");
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; glow.style.transform = `translate(${gx}px,${gy}px)`; });
      const t = e.target.closest && e.target.closest(SPOT); if (!t) return;
      t.classList.add("spot"); const b = t.getBoundingClientRect(); t.style.setProperty("--mx", e.clientX - b.left + "px"); t.style.setProperty("--my", e.clientY - b.top + "px");
      if (!reduce && t.matches(TILT)) { const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; t.classList.add("tilt", "moving"); t.style.transform = `perspective(900px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg) translateY(-6px)`; }
    }, { passive: true });
    document.addEventListener("pointerout", e => { const t = e.target.closest && e.target.closest(TILT); if (t && !t.contains(e.relatedTarget)) { t.classList.remove("moving"); t.style.transform = ""; } });
    document.addEventListener("mouseleave", () => glow.classList.remove("on"));
  }
  /* eye button on every password box: tap to show or hide what you typed */
  const EYE = '<svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A16.6 16.6 0 0 0 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/></svg>';
  function eyes(root = document) {
    root.querySelectorAll('input[type="password"]:not([data-eye])').forEach(inp => {
      inp.dataset.eye = "1";
      const wrap = document.createElement("span"); wrap.className = "pw-wrap"; inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
      const b = document.createElement("button"); b.type = "button"; b.className = "pw-eye"; b.setAttribute("aria-label", "Show password"); b.setAttribute("aria-pressed", "false"); b.innerHTML = EYE; wrap.appendChild(b);
      b.addEventListener("click", () => { const show = inp.type === "password"; inp.type = show ? "text" : "password"; b.setAttribute("aria-pressed", String(show)); b.setAttribute("aria-label", show ? "Hide password" : "Show password"); inp.focus({ preventScroll: true }); });
    });
  }
  function boot() { eyes(); new MutationObserver(() => eyes()).observe(document.body, { childList: true, subtree: true }); fx(); chrome(); hydrate(); motion(); parallax(); rails(); magnetic(); newsletter(); }
  let mePromise; const me = force => (mePromise = (!force && mePromise) || api("/api/account/me").then(r => (r.loggedIn ? r.customer : null)).catch(() => null));
  window.Averon = { me, hasPhoto, photoSrc, REMOTE, $, $$, esc, naira, api, toast, I, scene, media, roomMedia, hydrate, motion, dateRange, guests, fmt, nightsOf, addISO, todayISO, config: () => cfgPromise, PAL, reduce };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
