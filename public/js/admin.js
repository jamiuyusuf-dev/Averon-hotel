/* Admin dashboard: overview, bookings, rooms & rates, messages. */
(function () {
  const { $, $$, esc, naira, api, toast, fmt } = window.Averon;
  const A = (p, o = {}) => api("/api/admin" + p, { ...o, admin: true });
  const LABEL = { pending: "Awaiting payment", confirmed: "Confirmed", checked_in: "Checked in", checked_out: "Checked out", cancelled: "Cancelled", expired: "Expired (not paid)" };
  const PAY = { unpaid: "Not paid", paid: "Paid online", refund_due: "REFUND DUE", refunded: "Refunded" };
  let me = null, tab = "overview", filter = "all";

  const resetToken = (location.hash.match(/^#reset=([a-f0-9]+)$/) || [])[1];
  async function start() {
    if (resetToken) { history.replaceState(null, "", "/admin"); $("#login").hidden = false; $("#lform").hidden = true; $("#rform").hidden = false; return; }
    try { const r = await A("/me"); show(r.user); } catch (e) { show(null); }
  }
  function show(user) {
    me = user || null; $("#login").hidden = !!me; $("#app").hidden = !me;
    if (!me) return;
    $("#who").textContent = `${me.name} (${me.role})`;
    $$("[data-owner]").forEach(x => { x.hidden = me.role !== "owner"; });
    tab = "overview"; $$("[data-tab]").forEach(x => x.setAttribute("aria-selected", x.dataset.tab === tab)); render();
  }

  $("#lform").addEventListener("submit", async e => {
    e.preventDefault(); const err = $("#lerr"); err.hidden = true;
    try { await A("/login", { method: "POST", body: { email: $("#le").value, password: $("#pw").value } }); $("#pw").value = ""; show((await A("/me")).user); } catch (er) { err.textContent = er.message; err.hidden = false; }
  });
  $("#forgot").addEventListener("click", async () => {
    const email = $("#le").value.trim(); if (!email) { toast("Type your email first.", true); return $("#le").focus(); }
    try { await A("/forgot", { method: "POST", body: { email } }); toast("If that account exists, a reset link is on its way."); } catch (er) { toast(er.message, true); }
  });
  $("#rform").addEventListener("submit", async e => {
    e.preventDefault(); const err = $("#rerr"); err.hidden = true;
    try { await A("/reset", { method: "POST", body: { token: resetToken, password: $("#np").value } }); $("#rform").hidden = true; $("#lform").hidden = false; toast("Password saved. Sign in now."); } catch (er) { err.textContent = er.message; err.hidden = false; }
  });
  $("#logout").addEventListener("click", async () => { await A("/logout", { method: "POST" }).catch(() => {}); show(null); });
  $$("[data-tab]").forEach(b => b.addEventListener("click", () => { tab = b.dataset.tab; $$("[data-tab]").forEach(x => x.setAttribute("aria-selected", x === b)); render(); }));

  async function badges() {
    try { const o = await A("/overview"); const b = $("#n-b"), m = $("#n-m"); b.hidden = !o.pending; b.textContent = o.pending; m.hidden = !o.unread; m.textContent = o.unread; return o; } catch { return null; }
  }
  async function render() {
    const v = $("#view"); v.innerHTML = '<div class="skeleton"></div>';
    try {
      if (tab === "overview") await overview(v); else if (tab === "bookings") await bookings(v); else if (tab === "rooms") await rooms(v); else if (tab === "staff") await staff(v); else if (tab === "logins") await logins(v); else await messages(v);
      badges();
    } catch (e) { if (e.status === 401) return show(null); v.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
  }

  async function overview(v) {
    const o = await badges(); if (!o) throw new Error("Could not load overview.");
    const K = (a, b) => `<div class="kpi"><small>${a}</small><b>${b}</b></div>`;
    v.innerHTML = `<div class="kpis">${K("Awaiting payment", o.pending)}${K("Arrivals today", o.arrivals)}${K("Departures today", o.departures)}${K("Occupancy today", o.occupancy + "%")}</div>
      <div class="kpis">${K("In house", o.inHouse)}${K("Confirmed revenue", naira(o.revenue))}${K("Unread messages", o.unread)}${K("Newsletter signups", o.subscribers)}</div>
      ${o.refunds ? `<div class="msg err">${o.refunds} booking(s) need a refund. Refund in your Paystack dashboard, then mark them in <b>Bookings</b>.</div>` : ""}<p class="note">Paystack payments confirm bookings automatically. For a bank transfer or cash payment, change the status to <b>Confirmed</b> in <b>Bookings</b>.</p>`;
  }

  async function bookings(v) {
    const { bookings: list } = await A("/bookings");
    const rows = list.filter(b => filter === "all" || b.status === filter);
    v.innerHTML = `<div class="filters"><div class="chips">${["all", "pending", "confirmed", "checked_in", "checked_out", "cancelled", "expired"].map(f => `<button class="chip" data-f="${f}" aria-pressed="${f === filter}">${f === "all" ? "All" : LABEL[f]}</button>`).join("")}</div><span class="note">${rows.length} booking${rows.length === 1 ? "" : "s"}</span></div>` +
      (rows.length ? `<table class="table"><thead><tr><th>Reference</th><th>Guest</th><th>Room</th><th>Stay</th><th>Total</th><th>Status</th></tr></thead><tbody>${rows.map(b => `<tr>
        <td data-l="Reference"><b>${esc(b.reference)}</b><br><span class="note">${esc(new Date(b.createdAt).toLocaleDateString("en-GB"))}</span></td>
        <td data-l="Guest">${esc(b.name)}<br><span class="note">${esc(b.email)}<br>${esc(b.phone)}</span>${b.requests ? `<br><span class="note"><i>“${esc(b.requests)}”</i></span>` : ""}</td>
        <td data-l="Room">${esc(b.roomName)}<br><span class="note">${b.adults + b.children} guest${b.adults + b.children > 1 ? "s" : ""}${b.breakfast ? " · breakfast" : ""}${b.transfer ? " · transfer" : ""}</span></td>
        <td data-l="Stay">${fmt(b.checkIn, { day: "numeric", month: "short" })} → ${fmt(b.checkOut, { day: "numeric", month: "short", year: "2-digit" })}<br><span class="note">${b.nights} night${b.nights > 1 ? "s" : ""}${b.arrival ? " · arrives " + esc(b.arrival.toLowerCase()) : ""}</span></td>
        <td data-l="Total"><b>${naira(b.total)}</b><br><span class="note">${PAY[b.paymentStatus]}</span>${b.paymentStatus === "refund_due" && me.role === "owner" ? `<br><button class="btn line sm" data-refund="${b.id}">Mark refunded</button>` : ""}</td>
        <td data-l="Status"><select data-id="${b.id}" aria-label="Status for ${esc(b.reference)}">${Object.entries(LABEL).filter(([k]) => k !== "expired" || b.status === k).map(([k, t]) => `<option value="${k}"${k === b.status ? " selected" : ""}>${t}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>` : '<div class="empty">No bookings here yet.</div>');
    $$("[data-f]", v).forEach(b => b.addEventListener("click", () => { filter = b.dataset.f; render(); }));
    $$("[data-refund]", v).forEach(x => x.addEventListener("click", async () => {
      if (!confirm("Have you sent the refund in Paystack?")) return;
      try { await A("/bookings/" + x.dataset.refund, { method: "PATCH", body: { refunded: true } }); render(); } catch (e) { toast(e.message, true); }
    }));
    $$("select[data-id]", v).forEach(s => s.addEventListener("change", async () => {
      try { await A("/bookings/" + s.dataset.id, { method: "PATCH", body: { status: s.value } }); toast("Status updated"); badges(); } catch (e) { toast(e.message, true); render(); }
    }));
  }

  async function rooms(v) {
    const { rooms: list } = await A("/rooms");
    v.innerHTML = `<p class="note" style="margin-bottom:14px">Change nightly price (₦) and how many rooms of each type you have. Changes apply to new bookings straight away.</p><table class="table"><thead><tr><th>Room</th><th>Price per night (₦)</th><th>Rooms available to sell</th><th></th></tr></thead><tbody>${list.map(r => `<tr data-slug="${esc(r.slug)}"><td data-l="Room"><b>${esc(r.name)}</b><br><span class="note">${r.size} m² · sleeps ${r.maxGuests}</span></td><td data-l="Price"><input type="number" min="1000" step="500" value="${r.price}" aria-label="Price for ${esc(r.name)}" style="min-height:42px;max-width:170px"></td><td data-l="Rooms"><input type="number" min="0" max="500" value="${r.inventory}" aria-label="Rooms of ${esc(r.name)}" style="min-height:42px;max-width:110px"></td><td>${me.role === "owner" ? `<button class="btn dark sm">Save</button>` : `<span class="note">Owner only</span>`}</td></tr>`).join("")}</tbody></table>`;
    $$("tr[data-slug]", v).forEach(tr => $(".btn", tr)?.addEventListener("click", async () => {
      const [p, i] = $$("input", tr);
      try { await A("/rooms/" + tr.dataset.slug, { method: "PATCH", body: { price: p.value, inventory: i.value } }); toast("Saved"); } catch (e) { toast(e.message, true); }
    }));
  }

  async function messages(v) {
    const { messages: list } = await A("/messages");
    v.innerHTML = list.length ? list.map(m => `<div class="msgcard${m.read ? "" : " unread"}"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><b>${esc(m.name)}</b><span class="note">${new Date(m.createdAt).toLocaleString("en-GB")}</span></div><div class="note"><a href="mailto:${esc(m.email)}" style="text-decoration:underline">${esc(m.email)}</a> · ${esc(m.subject || "No subject")}</div><p style="margin:12px 0">${esc(m.message).replace(/\n/g, "<br>")}</p><div style="display:flex;gap:8px"><button class="btn line sm" data-read="${m.id}" data-v="${m.read ? 0 : 1}">${m.read ? "Mark unread" : "Mark read"}</button><button class="btn line sm" data-del="${m.id}">Delete</button></div></div>`).join("") : '<div class="empty">No messages yet.</div>';
    $$("[data-read]", v).forEach(b => b.addEventListener("click", async () => { await A("/messages/" + b.dataset.read, { method: "PATCH", body: { read: b.dataset.v === "1" } }); render(); }));
    $$("[data-del]", v).forEach(b => b.addEventListener("click", async () => { if (!confirm("Delete this message?")) return; await A("/messages/" + b.dataset.del, { method: "DELETE" }); render(); }));
  }

  async function staff(v) {
    const { staff: list, me: mine } = await A("/staff");
    v.innerHTML = `<form class="card form" id="addstaff" style="margin-bottom:18px"><div class="row2"><div class="in-wrap"><label for="sn">Name</label><input id="sn" type="text" required></div><div class="in-wrap"><label for="se">Email</label><input id="se" type="email" required></div></div>
      <div class="in-wrap"><label for="sr">Role</label><select class="in" id="sr"><option value="staff">Staff: bookings and messages</option><option value="owner">Owner: also rates, staff, refunds, login history</option></select></div><button class="btn dark sm" type="submit">Invite</button><div id="invite" class="note" style="word-break:break-all"></div></form>
      <table class="table"><thead><tr><th>Name</th><th>Role</th><th>Account</th></tr></thead><tbody>${list.map(u => `<tr><td data-l="Name"><b>${esc(u.name)}</b><br><span class="note">${esc(u.email)}</span></td><td data-l="Role">${esc(u.role)}</td>
      <td data-l="Account">${u.active ? "Active" : "Disabled"} ${u.id === mine ? "(you)" : `<button class="btn line sm" data-toggle="${u.id}" data-v="${u.active ? 0 : 1}">${u.active ? "Disable" : "Enable"}</button>`} ${u.active ? `<button class="btn line sm" data-link="${u.id}">Send password link</button>` : ""}</td></tr>`).join("")}</tbody></table>`;
    const told = r => r.sent ? "Email sent." : "Email could not be sent. Give them this link yourself: " + r.link;
    $("#addstaff").addEventListener("submit", async e => {
      e.preventDefault();
      try { const r = await A("/staff", { method: "POST", body: { name: $("#sn").value, email: $("#se").value, role: $("#sr").value } }); await staff(v); $("#invite").textContent = told(r); } catch (er) { toast(er.message, true); }
    });
    $$("[data-link]", v).forEach(b => b.addEventListener("click", async () => { try { $("#invite").textContent = told(await A(`/staff/${b.dataset.link}/reset`, { method: "POST" })); } catch (er) { toast(er.message, true); } }));
    $$("[data-toggle]", v).forEach(b => b.addEventListener("click", async () => { try { await A("/staff/" + b.dataset.toggle, { method: "PATCH", body: { active: b.dataset.v === "1" } }); render(); } catch (er) { toast(er.message, true); } }));
  }

  async function logins(v) {
    const { logins: list } = await A("/logins");
    v.innerHTML = `<table class="table"><thead><tr><th>When</th><th>Account</th><th>Result</th><th>From</th></tr></thead><tbody>${list.map(l => `<tr><td data-l="When">${esc(new Date(l.createdAt).toLocaleString("en-GB"))}</td><td data-l="Account">${esc(l.email)}</td><td data-l="Result">${l.ok ? "✓" : "✗"} ${esc(l.note)}</td><td data-l="From">${esc(l.ip)}<br><span class="note">${esc(l.agent)}</span></td></tr>`).join("")}</tbody></table>`;
  }

  start();
})();
