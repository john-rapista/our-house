import * as C from "./core.js";
import * as DB from "./store.js";
const { cash, dn, ds, nice, niceDay, fmt, mod } = C, $ = s => document.querySelector(s), view = $("#view"), sheet = $("#sheet");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const today = () => C.nzNow().t, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cents = v => { const r = String(v).replace(/[$,\s]/g, ""); return /^\d+(\.\d{1,2})?$/.test(r) ? Math.round(+r * 100) : 0; }, money = c => (c / 100).toFixed(2);
const S = () => DB.S(), house = () => S().settings.house || { name: "Our house", people: ["One", "Two", "Three"] }, P = [0, 1, 2];
const nm = p => P.includes(p) ? house().people[p] : "All three", you = p => p === DB.me() ? "You" : nm(p);
const av = p => P.includes(p) ? `<span class="av" aria-hidden="true">${esc([...nm(p)][0])}</span>` : `<span class="av" aria-hidden="true">3</span>`;
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s"), svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = { home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', money: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>', chores: '<path d="M4 7l2 2 3-4M4 16l2 2 3-4M13 7h7M13 16h7"/>', shopping: '<path d="M4 8h16l-1.500 12h-13zM8.500 8a3.500 3.500 0 0 1 7 0"/>', calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', plus: '<path d="M12 5v14M5 12h14"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M7 7l10 10M17 7L7 17"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>', go: '<path d="M9 6l6 6-6 6"/>',
  Power: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', Internet: '<path d="M3 9c5-5 13-5 18 0M6.500 13c3-3 8-3 11 0M12 18h.01"/>', Water: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', Gas: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 3-5 0 2 1 3 2 3 1-3 0-6 1-9z"/>', Other: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>' };
const TABS = ["home", "money", "chores", "shopping", "calendar"], NAMES = ["Home", "Money", "Chores", "Shopping", "Calendar"], KINDS = ["Power", "Internet", "Water", "Gas", "Other"];
const EM = { Power: "Power", Internet: "Internet", Water: "Water", Gas: "Gas", Other: "Other" }, mi = k => `<span class="mi">${svg(I[k] || I.Other)}</span>`;
let tab = "home", seg = "rent", week = null, day = null, month = null, sel = "", full = false, installEvt = null, note = "";
const arr = c => Object.entries(S()[c]).map(([id, x]) => ({ ...x, id }));

let remStep = false, inBrowser = false, tT, undoFn; const T = $("#toast"), freeToast = () => { if (T.parentNode !== document.body) document.body.append(T); };
function toast(t, u) { (sheet.open ? sheet : document.body).append(T); T.firstElementChild.textContent = t; undoFn = u; T.lastElementChild.hidden = !u; T.hidden = false; clearTimeout(tT); tT = setTimeout(() => T.hidden = true, 6000); }
T.lastElementChild.onclick = () => { T.hidden = true; undoFn && undoFn(); };
const save = (col, id, data, msg) => { const old = S()[col][id]; DB.put(col, id, data); if (msg) toast(msg, () => DB.put(col, id, old || null)); };

/* ---- Forms: one sheet that every form uses ---- */
let F = null, menuTop = 0; const leaveForm = () => F && F.back ? F.back() : sheet.close();
function openForm(o) {
  // Opened from the menu? Then stay inside it, with a way back.
  const back = sheet.open && sheet.classList.contains("menu") ? menu : null; if (back && !(F && F.back)) menuTop = sheet.scrollTop; if (!back) sheet.classList.remove("menu");
  F = { ...o, back, v: Object.fromEntries((o.fields || []).filter(f => f.k).map(f => [f.k, f.v])) };
  freeToast(); sheet.innerHTML = `<form class="f" novalidate>${back ? `<div class="shead"><button type="button" data-a="shut" aria-label="Back to menu">${svg(I.back)}</button><h2 id="sheetH" tabindex="-1" autofocus>${esc(o.title)}</h2></div>` : `<h2 id="sheetH" tabindex="-1" autofocus style="font-size:22px">${esc(o.title)}</h2>`}${(o.fields || []).map(f => {
    if (f.html) return f.html; const id = "f-" + f.k, c = f.half ? "half" : "";
    if (f.t === "pick" || f.t === "many") return `<div role="group" aria-label="${esc(f.l)}"><span style="font-weight:550">${esc(f.l)}</span><div class="pick">${f.o.map(([v, l]) => `<button type="button" data-pick="${f.k}" data-v="${v}" class="x">${esc(l)}</button>`).join("")}</div></div>`;
    if (f.t === "sel") return `<label class="${c}" id="l-${f.k}">${f.l}<select id="${id}">${f.o.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(f.v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
    if (f.t === "area") return `<label class="${c}">${f.l}<textarea id="${id}" rows="4" maxlength="400">${esc(f.v)}</textarea></label>`;
    return `<label class="${c}" id="l-${f.k}">${f.l}<input id="${id}" type="${f.t === "money" ? "text" : f.t || "text"}" ${f.t === "money" ? 'inputmode="decimal" placeholder="0.00"' : `maxlength="80" placeholder="${esc(f.ph || "")}"`} autocomplete="off" value="${esc(f.v)}"></label>`;
  }).join("")}<p id="info" class="soft" hidden></p><p class="err" role="alert" hidden></p><div class="bt" style="margin-top:4px">${o.save ? `<button class="go">${esc(o.ok || "Save")}</button>` : ""}${back && !o.save ? "" : `<button type="button" class="pill" data-a="shut">${o.save ? "Cancel" : "Close"}</button>`}${o.del ? '<button type="button" class="pill warn" data-a="del">Delete</button>' : ""}</div></form>`;
  picks(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; o.live && o.live(read());
}
const fieldOf = k => F.fields.find(f => f.k === k);
function picks() { sheet.querySelectorAll("[data-pick]").forEach(b => { const f = fieldOf(b.dataset.pick), v = f.o.find(x => String(x[0]) === b.dataset.v)[0], c = F.v[f.k]; b.setAttribute("aria-pressed", f.t === "many" ? c.includes(v) : c === v); }); }
function read() { for (const f of F.fields) if (f.k && f.t !== "pick" && f.t !== "many") F.v[f.k] = $("#f-" + f.k).value.trim(); return F.v; }
const info = t => { $("#info").hidden = !t; $("#info").textContent = t || ""; };
sheet.addEventListener("input", () => F && F.live && F.live(read()));
sheet.addEventListener("submit", e => { e.preventDefault(); if (!F.save) return; const er = F.save(read()), p = sheet.querySelector(".err"); if (typeof er === "string") { p.textContent = er; p.hidden = false; p.scrollIntoView({ block: "nearest" }); } else leaveForm(); });
sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => { F = null; menuTop = 0; sheet.classList.remove("menu"); freeToast(); sheet.innerHTML = ""; });
const who = (k, l, v, extra = []) => ({ k, l, t: "pick", v, o: [...P.map(p => [p, nm(p)]), ...extra] });

/* ---- Money forms ---- */
const cur = () => C.currentHome(S(), today(), sel);
function payForm(id) {
  const h = cur(); if (!h) return homeForm(); const p = S().rentpay[id], L = C.ledger(S(), h, today(), p && id), un = L.W.filter(w => !w.paid), sum = a => a.reduce((s, w) => s + w.due - w.got, 0);
  openForm({ title: p ? "Edit rent payment" : "Record rent payment", fields: [
    { html: `<div class="pick">${[1, 2, 4].map(n => `<button type="button" data-fill="${money(sum(un.slice(0, n)))}">${plural(n, "week")}</button>`).join("")}</div>` },
    { k: "amount", l: "Amount", t: "money", half: 1, v: money(p ? p.amount : sum(un.slice(0, 2))) }, { k: "date", l: "Date paid", t: "date", half: 1, v: p ? p.date : ds(today()) },
    who("by", "Paid by", p ? p.by : "all", [["all", "All three"]]), { k: "ref", l: "Reference (optional)", v: p ? p.ref : "" }],
    live(v) { let left = cents(v.amount), last = null, part = 0; for (const w of un) { const d = w.due - w.got; if (left >= d) { left -= d; last = w; } else { part = left; break; } } info(!cents(v.amount) ? "" : last ? `Covers ${nice(un[0].a)} to ${nice(last.z)}${part ? `, plus ${cash(part)} towards the next week` : ""}.` : un[0] ? `Part payment for the week of ${nice(un[0].a)}.` : "Every week is already paid."); },
    save(v) { const amount = cents(v.amount); if (!amount) return "Enter an amount, such as 2200."; if (!v.date) return "Pick the date it was paid."; save("rentpay", p ? id : uid(), { home: h.id, amount, date: v.date, by: v.by, ref: v.ref, at: p ? p.at : Date.now() }, "Payment saved"); },
    del: p && (() => save("rentpay", id, null, "Payment deleted")) });
}
function homeForm(id) {
  const h = S().homes[id] || {}, e = !!S().homes[id];
  openForm({ title: e ? "House and rent" : "Add a house", fields: [{ k: "name", l: "Name", v: h.name || "", ph: "Street or suburb" }, { k: "rent", l: "Rent a week", t: "money", half: 1, v: h.rent ? money(h.rent) : "" }, { k: "start", l: "First day", t: "date", half: 1, v: h.start || "" }, { k: "end", l: "Last day (optional)", t: "date", v: h.end || "" }, { k: "rent2", l: "New rent (optional)", t: "money", half: 1, v: h.rent2 ? money(h.rent2) : "" }, { k: "from2", l: "New rent from", t: "date", half: 1, v: h.from2 || "" }],
    save(v) { const rent = cents(v.rent), rent2 = cents(v.rent2); if (!v.name) return "Give the house a name."; if (!rent) return "Enter the weekly rent."; if (!v.start) return "Pick the first day."; if (v.end && v.end < v.start) return "The last day is before the first day."; if (!rent2 !== !v.from2) return "Enter both the new rent and the date it starts."; const k = e ? id : uid(); sel = k; save("homes", k, { name: v.name, rent, start: v.start, end: v.end, rent2, from2: v.from2 }, "House saved"); } });
}
function billForm(id, paying) {
  const b = S().bills[id];
  openForm({ title: paying ? "Mark bill as paid" : b ? "Edit bill" : "Add a bill", fields: [{ k: "kind", l: "Type", t: "sel", half: 1, v: b ? b.kind : "Power", o: KINDS.map(k => [k, k]) }, { k: "amount", l: "Amount", t: "money", half: 1, v: b ? money(b.amount) : "" }, { k: "due", l: "Due date", t: "date", v: b ? b.due : ds(today() + 14) }, { k: "note", l: "Period or note (optional)", v: b ? b.note : "", ph: "15 Jan to 14 Feb" },
    who("by", "Paid by", b && b.paidOn ? b.by : paying ? DB.me() : "", [["all", "All three"], ["", "Not paid yet"]]), { k: "paidOn", l: "Date paid", t: "date", v: b && b.paidOn || ds(today()) }],
    live(v) { $("#l-paidOn").hidden = v.by === ""; const a = cents(v.amount); info(P.includes(v.by) && a ? `${nm(v.by)} paid, so the other two each owe about ${cash(Math.round(a / 3))} in Settle up.` : v.by === "all" ? "Everyone paid their own share, so nobody owes anything." : ""); },
    save(v) { const amount = cents(v.amount); if (!amount) return "Enter an amount, such as 184.50."; if (!v.due) return "Pick the due date."; if (v.by !== "" && !v.paidOn) return "Pick the date it was paid."; save("bills", b ? id : uid(), { kind: v.kind, amount, due: v.due, note: v.note, by: v.by, paidOn: v.by === "" ? "" : v.paidOn, at: b ? b.at : Date.now() }, "Bill saved"); },
    del: b && (() => save("bills", id, null, "Bill deleted")) });
}
function costForm(id, preset) {
  const c = S().costs[id];
  openForm({ title: c ? "Edit shared cost" : "Add a shared cost", fields: [{ k: "what", l: "What was it for?", v: c ? c.what : preset || "", ph: "Groceries" }, { k: "amount", l: "Amount", t: "money", half: 1, v: c ? money(c.amount) : "" }, { k: "date", l: "Date", t: "date", half: 1, v: c ? c.date : ds(today()) }, who("by", "Who paid?", c ? c.by : DB.me()), { k: "split", l: "Split between", t: "many", v: c ? [...c.split] : [0, 1, 2], o: P.map(p => [p, nm(p)]) }],
    live(v) { const a = cents(v.amount), n = v.split.length; info(a && n ? `${n > 1 && a % n ? "About " : ""}${cash(Math.floor(a / n))} each.` : ""); },
    save(v) { const amount = cents(v.amount); if (!v.what) return "Say what it was for."; if (!amount) return "Enter an amount, such as 86.40."; if (!v.date) return "Pick the date."; if (!v.split.length) return "Pick who shares the cost."; save("costs", c ? id : uid(), { what: v.what, amount, date: v.date, by: v.by, split: [...v.split].sort(), at: c ? c.at : Date.now() }, "Cost saved"); },
    del: c && (() => save("costs", id, null, "Cost deleted")) });
}
function settleForm(id, d) {
  const c = S().settle[id] || d || { from: DB.me(), to: P.find(p => p !== DB.me()), amount: 0 }, e = !!S().settle[id];
  openForm({ title: e ? "Edit repayment" : "Record a repayment", ok: "Save repayment", fields: [who("from", "Who paid?", c.from), who("to", "Who got it?", c.to), { k: "amount", l: "Amount", t: "money", half: 1, v: c.amount ? money(c.amount) : "" }, { k: "date", l: "Date", t: "date", half: 1, v: c.date || ds(today()) }],
    save(v) { const amount = cents(v.amount); if (v.from === v.to) return "Pick two different people."; if (!amount) return "Enter an amount, such as 40."; if (!v.date) return "Pick the date."; save("settle", e ? id : uid(), { from: v.from, to: v.to, amount, date: v.date, at: c.at || Date.now() }, "Repayment saved"); },
    del: e && (() => save("settle", id, null, "Repayment deleted")) });
}
function eventForm(id) {
  const e = S().events[id];
  openForm({ title: e ? "Edit event" : "Add to calendar", fields: [{ k: "what", l: "What's on?", v: e ? e.what : "", ph: "Flat inspection" }, { k: "date", l: "Date", t: "date", half: 1, v: e ? e.date : ds(day ?? today()) }, { k: "time", l: "Time (optional)", t: "time", half: 1, v: e ? e.time : "" }, { k: "note", l: "Note (optional)", v: e ? e.note : "" }, who("by", "Who's it for?", e ? e.by : "all", [["all", "All three"]])],
    save(v) { if (!v.what) return "Say what's on."; if (!v.date) return "Pick the date."; day = dn(v.date); month = v.date.slice(0, 7); save("events", e ? id : uid(), { what: v.what, date: v.date, time: v.time, note: v.note, by: v.by }, "Added to calendar"); },
    del: e && (() => save("events", id, null, "Event deleted")) });
}
function noticeForm(id) {
  const n = S().notices[id];
  openForm({ title: n ? "Edit notice" : "Post a notice", ok: n ? "Save notice" : "Post notice", fields: [{ k: "text", l: "Message", t: "area", v: n ? n.text : "" }], save(v) { if (!v.text) return "Write a message first."; save("notices", n ? id : uid(), { text: v.text, by: n ? n.by : DB.me(), at: n ? n.at : Date.now() }, n ? "Notice saved" : "Notice posted"); }, del: n && (() => save("notices", id, null, "Notice deleted")) });
}

/* ---- Shopping prices: what one of you last paid, and where ---- */
const SHOPS = ["Pak'nSave", "Woolworths", "New World", "Other"], pkey = s => String(s).trim().toLowerCase().replace(/\s+/g, " ");
// The newest price at each shop, cheapest first.
function pricesFor(name) { const k = pkey(name), by = {}; for (const p of arr("prices")) if (pkey(p.item) === k && p.price > 0 && (!by[p.shop] || (p.date + String(p.at)).localeCompare(by[p.shop].date + String(by[p.shop].at)) > 0)) by[p.shop] = p; return Object.values(by).sort((a, b) => a.price - b.price); }
function itemForm(id) {
  const x = S().shop[id]; if (!x) return; const L = pricesFor(x.name); let last = ""; try { last = localStorage.getItem("our-house-shop") || ""; } catch {}
  openForm({ title: x.name, ok: "Save", fields: [
    { html: `<div>${L.length ? `<h3 class="lab">Last paid</h3><div class="list">${L.map((p, i) => `<div class="row"><span class="g"><b>${esc(p.shop)}</b><span class="soft" style="display:block">${nice(dn(p.date))}, ${esc(nm(p.by))}</span></span><b class="n ${i === 0 && L.length > 1 ? "ok" : ""}">${cash(p.price)}</b><button type="button" class="gear" style="margin-right:-12px" data-a="unprice" data-id="${esc(p.id)}" data-n="${esc(id)}" aria-label="Remove this price">${svg(I.x)}</button></div>`).join("")}</div>` : `<p class="soft">No price saved yet. Add what you paid below and it'll show on the list next time.</p>`}</div>` },
    { html: `<a class="pill link" href="https://grocer.nz/search?term=${encodeURIComponent(x.name)}" target="_blank" rel="noopener noreferrer">Compare prices on Grocer</a>` },
    { k: "name", l: "Item", v: x.name }, { k: "price", l: "Price paid (optional)", t: "money", half: 1, v: "" }, { k: "date", l: "Date", t: "date", half: 1, v: ds(today()) }, { k: "shop", l: "Shop", t: "pick", v: SHOPS.includes(last) ? last : SHOPS[0], o: SHOPS.map(s => [s, s]) }],
    save(v) {
      if (!v.name) return "The item needs a name."; const price = cents(v.price); if (v.price && !price) return "Enter a price, such as 3.49."; if (price && !v.date) return "Pick the date.";
      if (v.name !== x.name) DB.put("shop", id, { ...x, name: v.name });
      if (price) { try { localStorage.setItem("our-house-shop", v.shop); } catch {} save("prices", uid(), { item: v.name, price, shop: v.shop, date: v.date, by: DB.me(), at: Date.now() }, "Price saved"); } },
    del: () => save("shop", id, null, "Removed") });
}

/* ---- Reminders ---- */
const RK = "our-house-reminders"; let R = { on: false, ...C.PREFS }; try { R = { ...R, ...JSON.parse(localStorage.getItem(RK) || "{}") }; } catch {}
const canPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window, standalone = matchMedia("(display-mode:standalone)").matches || navigator.standalone, iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const keepR = () => { try { localStorage.setItem(RK, JSON.stringify(R)); } catch {} };
async function subscribe(prefs) {
  if (await Notification.requestPermission() !== "granted") return "Notifications are blocked for this app. Allow them in your phone's settings, then try again.";
  const hi = await DB.service({ hello: 1 }); if (!hi || !hi.key) return "The reminder service isn't answering. Check that it's set up in Supabase.";
  const reg = await navigator.serviceWorker.ready, key = Uint8Array.from(atob(hi.key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  let s = await reg.pushManager.getSubscription(); if (s && s.options.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(key)) { await s.unsubscribe(); s = null; }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return await DB.rpc("save_device", { sub: s.toJSON(), person: DB.me(), prefs }) ? "" : "This phone couldn't be saved for reminders. Try again.";
}
const prefsOnly = () => { const { on, ...p } = R; return p; };
async function unsubscribe() { const s = canPush && await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { await DB.rpc("drop_device", { device: s.endpoint }); await s.unsubscribe(); } }
function reminderForm() {
  const why = DB.isLocal() ? "Reminders start once the house is shared between your phones." : canPush && Notification.permission === "denied" ? "Notifications are blocked. In your phone's settings, open Notifications, choose Our house and allow them. Then come back here." : iOS && !standalone ? "On iPhone, reminders only work from the Home Screen app. Tap Share, then Add to Home Screen, and open it from there." : !canPush ? "This browser can't show reminders. Use Chrome on Android, or Safari on iPhone with the app on your Home Screen." : "";
  if (why) return openForm({ title: "Reminders", fields: [{ html: `<p>${why}</p>` }] });
  const T = [["rent", "Rent"], ["bills", "Bills"], ["chores", "Chores"], ["events", "Calendar"], ["notices", "Notices"]];
  openForm({ title: "Reminders on this phone", ok: R.on ? "Save" : "Turn on reminders", fields: [{ k: "kinds", l: "Remind me about", t: "many", v: T.filter(([k]) => R[k]).map(([k]) => k), o: T }, { k: "hour", l: "Time of day", t: "sel", v: R.hour, o: Array.from({ length: 14 }, (_, i) => [i + 7, C.time12(String(i + 7).padStart(2, "0") + ":00")]) },
    { html: `<p class="soft small">Rent and calendar: the day before. Bills: within three days, on the day, and if overdue. Your chores: Friday, and Sunday if any are left. Notices arrive within about 15 minutes, between 7 am and 10 pm.</p><p class="soft small" id="last"></p>${R.on ? '<div class="pick"><button type="button" data-a="test">Send a test</button><button type="button" data-a="off">Turn off</button></div>' : ""}${R.on ? `<div style="margin-top:20px"><b>Not popping up on screen?</b><p class="soft small" style="margin-top:4px">${iOS ? "In iPhone Settings, open Notifications, then Our house. Turn on Banners and Sounds. Also check that Focus or Do Not Disturb is off." : "Hold down one of the notifications and tap Settings. Set it to Alert, and turn on Pop on screen. Also check that Do Not Disturb is off."}</p></div>` : ""}` }],
    save(v) { const p = { hour: +v.hour }; T.forEach(([k]) => p[k] = v.kinds.includes(k)); toast("Setting up reminders"); subscribe(p).catch(() => "Reminders couldn't be turned on. Try again.").then(er => { if (er) return toast(er); R = { on: true, ...p }; keepR(); toast("Reminders are on"); paint(); inMenu(); }); } });
  if (R.on) DB.service({ hello: 1 }).then(h => { const l = $("#last"); if (!l || !h) return; const m = h.last && Math.round((Date.now() - new Date(h.last)) / 6e4); l.textContent = !h.last ? "The service hasn't run a check yet. It should within 15 minutes." : m > 60 ? "The last check was over an hour ago, so reminders may be stopped." : `Last checked ${m < 1 ? "just now" : plural(m, "minute") + " ago"}.`; });
}

/* ---- Menus ---- */
const VERSION = "12", say = (b, x) => { const v = b && b.querySelector(".v1"); if (v) v.textContent = x; return !!v; };
const mrow = (n, v, attr, c = "") => `<button type="button" class="mrow ${c}" ${attr}><span class="n1">${esc(n)}</span>${v === undefined ? "" : `<span class="v1" ${n === "House code" ? 'id="code"' : ""}>${esc(v)}</span>`}</button>`;
function openMenu(title, groups, tall) {
  F = { fields: [], live: null }; freeToast(); sheet.innerHTML = `<div class="shead"><button type="button" data-a="shut" aria-label="Back">${svg(I.back)}</button><h2 id="sheetH" tabindex="-1" autofocus>${title}</h2></div>${groups.map(([h, r]) => `<section class="mg"><h3>${h}</h3><div class="list">${r.join("")}</div></section>`).join("")}`;
  sheet.classList.toggle("menu", !!tall); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
const addMenu = () => openMenu("Add", [["Money", [mrow("Rent payment", undefined, 'data-a="pay"'), mrow("Bill", undefined, 'data-a="bill"'), mrow("Shared cost", undefined, 'data-a="cost"')]], ["House", [mrow("Shopping item", undefined, 'data-a="goshop"'), mrow("Calendar event", undefined, 'data-a="event"'), mrow("Notice", undefined, 'data-a="notice"')]]]);
async function menu() {
  const loc = DB.isLocal(), h = cur();
  openMenu("Menu", [
    ["House", [mrow("Names", house().people.join(", "), 'data-a="names"'), mrow("Rent details", h ? cash(h.rent) + " a week" : "Not set", `data-a="house" data-id="${esc((h || {}).id || "")}"`)]],
    ["This phone", [mrow("App version", VERSION, 'data-a="update"'), mrow("Reminders", R.on ? C.time12(String(R.hour).padStart(2, "0") + ":00") : "Off", 'data-a="remind"')]],
    ...(loc ? [] : [["Housemates", [mrow("House code", "Loading", 'data-a="copy"', "end"), mrow("Install on a phone", undefined, 'data-a="how"'), mrow("Change the house code", undefined, 'data-a="newcode"')]]]),
    ["Backup", [mrow("Save a backup", undefined, 'data-a="backup"'), mrow("Restore a backup", undefined, 'data-a="restore"')]],
    ["Account", [mrow(loc ? "Clear this trial" : "Sign out on this phone", undefined, 'data-a="leave"', "end warn")]]], true);
  sheet.scrollTop = menuTop; menuTop = 0;
  if (!loc) { const c = await DB.rpc("house_code"); if ($("#code")) $("#code").textContent = typeof c === "string" ? c : "You're offline"; }
}
// Refresh the menu if that is what is showing.
const inMenu = () => { if (sheet.open && sheet.classList.contains("menu") && $("#sheetH").textContent === "Menu") menu(); };
function namesForm() {
  const o = house();
  openForm({ title: "Names", fields: [{ k: "name", l: "House name", v: o.name }, ...P.map(p => ({ k: "n" + p, l: "Person " + (p + 1), v: o.people[p] })), who("me", "This phone belongs to", DB.me())],
    save(v) { const people = P.map(p => v["n" + p]); if (!v.name || people.some(x => !x)) return "The house and all three people need names."; if (v.me !== DB.me()) { DB.setMe(v.me); if (R.on) subscribe(prefsOnly()).then(e => e && toast(e)); } if (v.name !== o.name || String(people) !== String(o.people)) save("settings", "house", { ...o, name: v.name, people }, "House saved"); paint(); } });
}
const ask = (title, text, ok, fn) => openForm({ title, ok, fields: [{ html: `<p>${text}</p>` }], save() { fn(); } });
async function saveFile() {
  const name = "Our house backup " + ds(today()) + ".json", f = new File([DB.backup()], name, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
function loadFile() { const i = document.createElement("input"); i.type = "file"; i.hidden = true; document.body.append(i); i.accept = ".json,application/json"; i.onchange = async () => { try { const n = DB.restore(await i.files[0].text()); toast(plural(n, "record") + " restored"); } catch { toast("That isn't an Our house backup."); } i.remove(); }; i.click(); }

/* ---- Screens ---- */
const tick = (a, id, on, l, c = "") => `<button class="tick ${c}" data-a="${a}" data-id="${esc(id)}" aria-pressed="${!!on}" aria-label="${esc(l)}"><i></i></button>`;
const jobName = s => s.k === "clean" ? s.l : s.l, jobSub = s => s.k === "laundry" ? s.t : s.k === "clean" ? "Clean" : "Take out";
const dueText = b => { const d = dn(b.due) - today(); return b.paidOn ? `<span class="soft">Paid ${nice(dn(b.paidOn))}${P.includes(b.by) ? " by " + esc(nm(b.by)) : ""}</span>` : d < 0 ? `<span class="warn">Overdue since ${nice(dn(b.due))}</span>` : `<span class="soft">Due ${d === 0 ? "today" : d === 1 ? "tomorrow" : nice(dn(b.due))}</span>`; };
const rentText = L => L.lastPaid ? "Paid to " + nice(L.lastPaid.z) : L.st > today() ? "Starts " + nice(L.st) : "Nothing paid yet";
const rentNext = L => !L.next ? `<span class="soft">Every week is paid</span>` : L.next.late ? `<span class="warn">${cash(L.owing)} behind, from the week of ${nice(L.next.a)}</span>` : `<span class="soft">${cash(L.next.due - L.next.got)} due ${L.next.a === today() ? "today" : nice(L.next.a)}</span>`;
const owe = d => d.from === DB.me() ? `You owe ${esc(nm(d.to))}` : d.to === DB.me() ? `${esc(nm(d.from))} owes you` : `${esc(nm(d.from))} owes ${esc(nm(d.to))}`;
const eventRow = e => `<button class="row" data-a="event" data-id="${esc(e.id)}">${av(e.by)}<span class="g"><b>${esc(e.what)}</b><span class="soft" style="display:block">${[niceDay(dn(e.date)), C.time12(e.time), esc(e.note)].filter(Boolean).join(", ")}</span></span></button>`;
const events = () => arr("events").sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
const head = (h, btn = "") => btn ? `<div class="head" style="justify-content:flex-end">${btn}</div>` : "";
const V = {
  home() {
    const t = today(), w = C.weekOf(t), J = C.slots(S(), w), me = DB.me(), h = cur(), L = h && C.ledger(S(), h, t), D = C.debts(C.balances(S())).filter(d => d.from === me || d.to === me), shop = arr("shop").filter(x => !x.done).sort((a, b) => a.at - b.at), N = arr("notices").sort((a, b) => b.at - a.at), mine = J.filter(s => s.who === me);
    const label = s => s.k === "laundry" ? "Laundry" : s.k === "garbage" ? "Take out the garbage" : s.l, short = s => s.k === "laundry" ? "laundry " + s.t : s.l.toLowerCase();
    // Rent, bills and events in one list, soonest first.
    const next = [...(L && L.next ? [{ d: L.next.a, day: L.next.a, a: 'data-go="money/rent"', n: "Rent", s: L.next.late ? `${cash(L.owing)} behind` : `${cash(Math.round((L.next.due - L.next.got) / 3))} each`, v: cash(L.next.due - L.next.got), late: L.next.late }] : []),
      ...arr("bills").filter(b => !b.paidOn).map(b => ({ d: dn(b.due), day: dn(b.due), a: 'data-go="money/bills"', n: b.kind, s: dn(b.due) < t ? "Overdue" : `${cash(Math.round(b.amount / 3))} each`, v: cash(b.amount), late: dn(b.due) < t })),
      ...events().filter(e => dn(e.date) >= t).map(e => ({ d: dn(e.date), day: dn(e.date), a: `data-a="event" data-id="${esc(e.id)}"`, n: e.what, s: [C.time12(e.time), P.includes(e.by) ? nm(e.by) : "", e.note].filter(Boolean).join(", "), v: "" }))].sort((a, b) => a.d - b.d || a.n.localeCompare(b.n));
    const date = d => `<span class="dt ${d === t ? "now" : ""}"><b>${+ds(d).slice(8)}</b>${fmt(d, { month: "short" })}</span>`;
    return `<div class="w home">${note ? `<p class="err" style="margin-top:14px">${esc(note)}</p>` : ""}<p class="day">${fmt(t, { weekday: "long", day: "numeric", month: "long" })}</p>
    ${DB.isLocal() || DB.waiting() ? `<p class="soft small">${DB.isLocal() ? "You're trying the app on this phone only. Nothing is shared yet." : "Waiting to share " + plural(DB.waiting(), "change") + "."}</p>` : ""}
    ${canAsk() ? `<button class="row nudge" data-a="askrem"><span class="g"><b>Turn on reminders</b><span class="soft" style="display:block">Rent, bills, your chores and notices</span></span>${svg(I.go)}</button>` : ""}
    <section class="sec"><h2>Your weekend</h2>${mine.map(s => `<div class="row big1 ${s.done ? "done" : ""}">${tick("job", s.key, s.done, label(s) + ", done", "rd")}<span class="g"><b>${label(s)}</b></span><span class="soft">${s.k === "laundry" ? s.t : ""}</span></div>`).join("") || '<p class="soft" style="padding:10px 0">You have nothing on this weekend.</p>'}
    ${P.filter(p => p !== me).map(p => { const m = J.filter(s => s.who === p), dn1 = m.length && m.every(s => s.done), x = m.map(short).join(", "); return `<button class="row other" data-go="chores"><span class="who1">${esc(nm(p))}</span><span class="g soft">${x ? x[0].toUpperCase() + x.slice(1) : "Nothing on"}</span>${dn1 ? '<span class="ok">Done</span>' : ""}</button>`; }).join("")}</section>
    <section class="sec"><div class="head"><h2>Next up</h2><button class="add" data-a="event">Add event</button></div>${next.slice(0, 6).map(x => `<button class="row" ${x.a}>${date(x.day)}<span class="g"><b>${esc(x.n)}</b>${x.s ? `<span class="${x.late ? "warn" : "soft"}" style="display:block">${esc(x.s)}</span>` : ""}</span>${x.v ? `<span class="n amt">${x.v}</span>` : ""}</button>`).join("") || `<p class="soft" style="padding:10px 0">${h ? "Nothing coming up." : "Add your house in Money to see rent here."}</p>`}</section>
    ${D.length ? `<section class="sec"><h2>Between you</h2>${D.map(d => `<button class="row" data-go="money/settle"><span class="g"><b>${owe(d)}</b></span><span class="n amt">${cash(d.amount)}</span></button>`).join("")}</section>` : ""}
    <section class="sec"><div class="head"><h2>Notices</h2><button class="add" data-a="notice">Post</button></div>${N.map(n => `<button class="row" data-a="notice" data-id="${esc(n.id)}"><span class="g"><span style="display:block;white-space:pre-wrap;overflow-wrap:anywhere">${esc(n.text)}</span><span class="soft" style="display:block">${esc(nm(n.by))}, ${nice(C.nzNow(new Date(n.at)).t)}</span></span></button>`).join("") || '<p class="soft" style="padding:10px 0">Nothing posted.</p>'}</section>
    <section class="sec"><div class="head"><h2>Shopping</h2><button class="add" data-go="shopping">${shop.length ? "Open list" : "Add"}</button></div><p class="soft" style="padding:8px 0">${shop.length ? esc(shop.slice(0, 6).map(x => x.name).join(", ")) + (shop.length > 6 ? ` and ${shop.length - 6} more` : "") : "The list is empty."}</p></section></div>`;
  },
  money() {
    const sg = `<div class="seg">${[["rent", "Rent"], ["bills", "Bills"], ["settle", "Settle up"]].map(([k, l]) => `<button data-go="money/${k}" aria-pressed="${seg === k}">${l}</button>`).join("")}</div>`;
    return `<div class="w">${head("Money")}${sg}${this[seg]()}</div>`;
  },
  rent() {
    const h = cur(), t = today(); if (!h) return `<p class="big">No house yet</p><p class="soft">Add your weekly rent and first day to start the ledger.</p><div class="bt"><button class="go" data-a="house">Add your house</button></div>`;
    const L = C.ledger(S(), h, t), hs = C.homes(S()), from = Math.max(0, Math.min(Math.floor(Math.max(0, t - L.st) / 364) * 52, L.W.length - 1)), W = L.W.slice(from, from + 52), n = L.W.filter(w => w.paid).length, unpaid = L.W.filter(w => !w.paid), due = unpaid.slice(0, Math.max(4, unpaid.filter(w => w.a <= t).length)), paidW = L.W.filter(w => w.paid).reverse(), show = full ? paidW : paidW.slice(0, 4), wk = w => `<div class="row"><span class="g"><b>${nice(w.a)} to ${nice(w.z)}</b><span style="display:block" class="${w.late ? "warn" : w.paid ? "ok" : "soft"}">${w.paid ? "Paid " + nice(dn(w.on)) : w.late ? (w.got ? cash(w.due - w.got) + " overdue since " : "Overdue since ") + nice(w.a) : (w.got ? cash(w.due - w.got) + " due " : "Due ") + (w.a === t ? "today" : nice(w.a))}</span></span><span>${cash(w.due)}</span></div>`;
    return `${hs.length > 1 ? `<div class="pick" style="margin-top:14px">${hs.map(x => `<button class="x" data-a="pickhome" data-id="${esc(x.id)}" aria-pressed="${x.id === h.id}">${esc(x.name)}</button>`).join("")}</div>` : ""}<p class="big">${rentText(L)}</p><p class="n">${rentNext(L)}</p><div class="wks" role="img" aria-label="${plural(n, "week")} paid">${W.map(w => `<i class="${w.paid ? "p" : w.late ? "o" : w.got ? "h" : ""} ${w.a <= t && w.z >= t ? "now" : ""}"></i>`).join("")}</div><div class="head soft small n"><span>One box is one week. ${plural(n, "week")} paid</span></div>
    <div class="bt"><button class="go" data-a="pay">Record a payment</button><button class="pill" data-a="house" data-id="${esc(h.id)}">House and rent</button></div>
    ${due.length ? `<div class="sec"><h2>Due next</h2><div class="list n">${due.map(wk).join("")}</div></div>` : ""}
    ${paidW.length ? `<div class="sec"><h2>Paid weeks</h2><div class="list n">${show.map(wk).join("")}</div>${paidW.length > 4 ? `<div class="bt"><button class="pill" data-a="full">${full ? "Show fewer" : `Show all ${paidW.length} weeks`}</button></div>` : ""}</div>` : ""}
    <div class="sec"><h2>Payments</h2>${L.pay.length ? `<div class="list n">${[...L.pay].reverse().map(p => `<button class="row" data-a="pay" data-id="${esc(p.id)}">${av(p.by)}<span class="g"><b>${cash(p.amount)}</b><span class="soft" style="display:block">${nice(dn(p.date))}, ${esc(nm(p.by))}${p.ref ? ". " + esc(p.ref) : ""}</span></span></button>`).join("")}</div>` : '<p class="soft" style="margin-top:6px">Each payment you record is kept here with its date and reference.</p>'}</div>`;
  },
  bills() {
    const B = arr("bills"), un = B.filter(b => !b.paidOn).sort((a, b) => a.due.localeCompare(b.due)), pd = B.filter(b => b.paidOn).sort((a, b) => b.paidOn.localeCompare(a.paidOn)), tot = un.reduce((s, b) => s + b.amount, 0);
    const row = b => `<div class="row"><button class="g" style="display:flex;gap:12px;align-items:center" data-a="bill" data-id="${esc(b.id)}">${mi(EM[b.kind])}<span class="g"><b>${esc(b.kind)}</b><span style="display:block">${dueText(b)}</span>${b.note ? `<span class="soft" style="display:block">${esc(b.note)}</span>` : ""}</span><span class="r n"><b>${cash(b.amount)}</b><span class="soft small" style="display:block">${cash(Math.round(b.amount / 3))} each</span></span></button>${b.paidOn ? "" : `<button class="pill" data-a="billpaid" data-id="${esc(b.id)}">Paid</button>`}</div>`;
    return `<p class="big n">${un.length ? cash(tot) + " to pay" : B.length ? "All bills paid" : "No bills yet"}</p><p class="soft">${un.length ? `${cash(Math.round(tot / 3))} each, across ${plural(un.length, "bill")}` : B.length ? "Add the next one when it comes in." : "Add power, internet or water when a bill comes in. It splits each one three ways."}</p><div class="bt"><button class="go" data-a="bill">Add a bill</button></div>${un.length ? `<div class="sec"><h2>To pay</h2><div class="list">${un.map(row).join("")}</div></div>` : ""}${pd.length ? `<div class="sec"><h2>Paid</h2><div class="list">${pd.map(row).join("")}</div></div>` : ""}`;
  },
  settle() {
    const D = C.debts(C.balances(S())), E = C.entries(S());
    return `<p class="big">${!D.length ? "All square" : D.some(d => d.from === DB.me()) ? `You owe ${cash(D.filter(d => d.from === DB.me()).reduce((s, d) => s + d.amount, 0))}` : D.some(d => d.to === DB.me()) ? `You're owed ${cash(D.filter(d => d.to === DB.me()).reduce((s, d) => s + d.amount, 0))}` : "You're square"}</p><p class="soft">Counts shared costs and bills one person paid. Rent isn't included.</p>
    ${D.length ? `<div class="list">${D.map((d, i) => `<div class="row">${av(d.from)}<span class="g"><b>${owe(d)}</b><span class="n" style="display:block">${cash(d.amount)}</span></span><button class="pill" data-a="settle" data-n="${i}">Settle</button></div>`).join("")}</div>` : ""}
    <div class="bt"><button class="go" data-a="cost">Add a cost</button><button class="pill" data-a="settle">Record a repayment</button></div>
    <div class="sec"><h2>History</h2>${E.length ? `<div class="list">${E.map(e => `<button class="row" data-a="${e.kind === "cost" ? "cost" : e.kind === "bill" ? "bill" : "settle"}" data-id="${esc(e.id)}">${av(e.kind === "settle" ? e.from : e.by)}<span class="g"><b>${e.kind === "settle" ? `${esc(nm(e.from))} repaid ${esc(nm(e.to))}` : esc(e.what)}</b><span class="soft" style="display:block">${nice(dn(e.date))}${e.kind === "settle" ? "" : `, paid by ${esc(nm(e.by))}${e.split.length < 3 ? ", for " + esc(e.split.map(nm).join(" and ")) : ""}`}</span></span><b class="n">${cash(e.amount)}</b></button>`).join("")}</div>` : '<p class="soft" style="margin-top:6px">Add something one of you paid for, such as groceries or cleaning supplies.</p>'}</div>`;
  },
  chores() {
    const cw = C.weekOf(today()), w = week ?? cw, a = C.A0 + w * 7, J = C.slots(S(), w), me = DB.me(), sat = a + 5, sun = a + 6, same = ds(sat).slice(0, 7) === ds(sun).slice(0, 7), long = { day: "numeric", month: "long" };
    const when = w === cw ? "This weekend" : w === cw + 1 ? "Next weekend" : w === cw - 1 ? "Last weekend" : w > cw ? `In ${w - cw} weeks` : `${cw - w} weeks ago`;
    const name = s => s.k === "laundry" ? "Laundry" : s.k === "garbage" ? "Garbage" : s.l, clean = J.some(s => s.k === "clean"), nx = C.A0 + C.nextClean(w) * 7;
    const row = s => `<div class="row job1 ${s.done ? "done" : ""}">${tick("job", s.key, s.done, name(s) + ", " + nm(s.who) + ", done", "rd")}<span class="g"><b>${name(s)}</b>${s.info && s.who === me ? `<span class="soft small" style="display:block;margin-top:2px">${s.info}</span>` : ""}</span><span class="soft">${s.k === "laundry" ? s.t : ""}</span></div>`;
    return `<div class="w home"><div class="head" style="margin-top:16px;align-items:flex-start"><div><p class="day" style="margin:0">${same ? `${fmt(sat, { day: "numeric" })} and ${fmt(sun, long)}` : `${nice(sat)} and ${nice(sun)}`}</p><p class="soft" style="margin-top:4px">${when}</p></div><div class="arrows"><button data-a="week" data-n="-1" aria-label="Earlier weekend">${svg(I.back)}</button><button data-a="week" data-n="1" aria-label="Later weekend">${svg(I.go)}</button></div></div>
    ${[me, ...P.filter(p => p !== me)].map(p => { const m = J.filter(s => s.who === p); return `<section class="sec"><h2>${esc(you(p))}</h2>${m.map(row).join("") || '<p class="soft" style="padding:10px 0">Nothing on.</p>'}</section>`; }).join("")}
    <section class="sec"><h2>Cleaning</h2><p class="soft" style="padding:8px 0 0">${clean ? "Everyone has one cleaning job this time." : `None this time. Next is ${nice(nx + 5)} and ${nice(nx + 6)}.`} The bathroom is everyone's job, and your bedroom is your own.</p><button class="add" style="padding:0" data-a="jobs">What each job includes</button></section></div>`;
  },
  shopping() {
    const all = arr("shop").sort((a, b) => a.at - b.at), un = all.filter(x => !x.done), dn_ = all.filter(x => x.done), row = x => `<div class="row ${x.done ? "done" : ""}">${tick("bought", x.id, x.done, x.name + ", bought", "rd")}<button class="g itm" data-a="item" data-id="${esc(x.id)}"><b>${esc(x.name)}</b>${(p => p ? `<span class="soft" style="display:block">${cash(p.price)} at ${esc(p.shop)}, ${nice(dn(p.date))}</span>` : "")(pricesFor(x.name)[0])}</button><span class="soft small">${esc(nm(x.by))}</span><button class="gear" style="margin-right:-12px" data-a="unshop" data-id="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">${svg(I.x)}</button></div>`;
    return `<div class="w">${head("Shopping")}<form class="quick" id="shopF"><input id="shopI" maxlength="60" placeholder="Add milk, rice, bin bags" aria-label="Add to the shopping list" autocomplete="off" enterkeyhint="done"><button class="go">Add</button></form>${un.length ? `<div class="list">${un.map(row).join("")}</div><p class="soft small" style="margin-top:12px">Tap an item to compare prices or save what you paid.</p>` : `<p class="soft" style="margin-top:18px">${all.length ? "Everything's been bought." : "The list is empty. Anyone can add to it, and everyone sees the same list."}</p>`}${dn_.length ? `<div class="sec"><h2>Bought</h2><div class="list">${dn_.map(row).join("")}</div><div class="bt"><button class="go" data-a="shopcost">Add what it cost</button><button class="pill" data-a="clear">Clear bought</button></div></div>` : ""}</div>`;
  },
  calendar() {
    const t = today(), mo = month || ds(day ?? t).slice(0, 7), first = dn(mo + "-01"), lead = mod(first + 3, 7), start = first - lead, days = dn(ds(first + 32).slice(0, 7) + "-01") - first, cells = Math.ceil((lead + days) / 7) * 7, E = events(), B = arr("bills").filter(b => !b.paidOn), h = cur(), L = h && C.ledger(S(), h, t), d = day ?? t;
    const on = n => { const o = E.filter(e => dn(e.date) === n).map(e => ["ev", e]); B.filter(b => dn(b.due) === n).forEach(b => o.push(["bill", b])); if (L && L.next && L.next.a === n) o.push(["rent", L.next]); return o; }, X = on(d), col = x => x[0] === "ev" ? "var(--go)" : "var(--soft)";
    const later = E.filter(e => dn(e.date) > d).slice(0, 8);
    return `<div class="w"><div class="head" style="margin-top:14px"><button class="pill" data-a="month" data-n="-1">Back</button><b>${fmt(first, { month: "long", year: "numeric" })}</b><button class="pill" data-a="month" data-n="1">Next</button></div>
    <div class="cal">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(x => `<span>${x}</span>`).join("")}${Array.from({ length: cells }, (_, i) => { const n = start + i, o = on(n); return `<button data-a="day" data-n="${n}" class="${ds(n).slice(0, 7) !== mo ? "out" : ""} ${n === t ? "now" : ""}" aria-pressed="${n === d}" aria-label="${niceDay(n)}${o.length ? ", " + plural(o.length, "thing") : ""}">${+ds(n).slice(8)}<em>${o.slice(0, 3).map(x => `<i ${n === d ? "" : `style="background:${col(x)}"`}></i>`).join("")}</em></button>`; }).join("")}</div>
    <div class="sec"><div class="head"><h2>${d === t ? "Today" : fmt(d, { weekday: "long", day: "numeric", month: "long" })}</h2><button class="add" data-a="event">Add event</button></div>${X.length ? `<div class="list">${X.map(([k, x]) => k === "ev" ? eventRow(x) : `<button class="row" data-go="money/${k === "bill" ? "bills" : "rent"}">${mi(k === "bill" ? EM[x.kind] : "key")}<span class="g"><b>${k === "bill" ? esc(x.kind) + " bill due" : "Rent due"}</b></span><b class="n">${cash(k === "bill" ? x.amount : x.due - x.got)}</b></button>`).join("")}</div>` : '<p class="soft" style="margin-top:6px">Nothing on.</p>'}</div>${later.length ? `<div class="sec"><h2>Later</h2><div class="list">${later.map(eventRow).join("")}</div></div>` : ""}</div>`;
  }
};
const ua = navigator.userAgent, phone = iOS || /Android/.test(ua), inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|; wv\)/.test(ua);
const shareI = '<path d="M12 15V4M8 7.500L12 3.500l4 4M7 11H5.500v9h13v-9H17"/>', STEPS = {
  iphone: [["Open the link in Safari", "Not inside Messenger, Instagram or another app."], [`Tap Share ${svg(shareI)}`, "It's at the bottom of the screen. If you can't see it, tap the three dots first."], ["Tap Add to Home Screen, then Add", "You may need to scroll down the list."], ["Open Our house from your Home Screen", "Enter the house code, pick your name and turn on reminders."]],
  android: [["Open the link in Chrome", "Not inside Messenger, Instagram or another app."], ["Tap the three dots at the top right", ""], ["Tap Add to Home screen, then Install", "On some phones it says Install app."], ["Open Our house from your Home Screen", "Enter the house code, pick your name and turn on reminders."]] };
const installSteps = k => `${inApp && !DB.ready() ? `<p class="err st">You're inside another app. Open this link in ${k === "iphone" ? "Safari" : "Chrome"} first.</p>` : ""}<ol class="steps">${STEPS[k].map(([a, b]) => `<li><b>${a}</b>${b ? `<span class="soft">${b}</span>` : ""}</li>`).join("")}</ol>`;
const canAsk = () => canPush && !DB.isLocal() && !R.on && Notification.permission !== "denied" && !(iOS && !standalone);
function howForm() { const u = location.origin + location.pathname; openForm({ title: "Install on a phone", fields: [{ html: `<div><p class="soft">Send this link, and the house code separately.</p><div class="row" style="padding-bottom:0"><span class="g" style="overflow-wrap:anywhere">${esc(u)}</span><button type="button" class="pill" data-a="sharelink">Share</button></div></div><div><h2>iPhone</h2>${installSteps("iphone")}</div><div><h2>Android</h2>${installSteps("android")}</div>` }] }); }
function joinView() {
  const p = house().people;
  if (remStep) return `<div class="join"><div class="w"><h1>Turn on reminders</h1><p class="soft" style="margin-top:8px">Your phone will ask first. Tap Allow.</p><div class="list st">${[["Rent", "The day before it's due"], ["Bills", "Before they're due, and if they're late"], ["Your chores", "Friday, and Sunday if any are left"], ["Calendar", "The day before"], ["Notices", "When someone posts one"]].map(([n, d]) => `<div class="row"><span class="g"><b>${n}</b><span class="soft" style="display:block">${d}</span></span></div>`).join("")}</div><p class="soft small" style="margin-top:12px">They come at 6 pm. You can change the time or turn any of them off in the menu.</p><p class="err" role="alert" style="margin-top:12px" hidden></p><div class="st"><button class="go" data-a="remon">Turn on reminders</button></div><div style="text-align:center;margin-top:8px"><button class="add" style="padding:0 16px" data-a="remskip">Not now</button></div></div></div>`;
  if (DB.joined()) return `<div class="join"><div class="w"><h1>Who are you?</h1><p class="soft" style="margin-top:8px">This phone will show your turns and what you owe.</p><div class="st">${P.map(i => `<button class="who" data-a="iam" data-n="${i}">${av(i)}${esc(p[i])}</button>`).join("")}</div></div></div>`;
  if (!standalone && !inBrowser && phone && DB.shared) return `<div class="join"><div class="w"><h1>Put it on your phone</h1><p class="soft" style="margin-top:8px">It takes a minute, and you need it for reminders.</p>${note ? `<p class="err st">${esc(note)}</p>` : ""}${installEvt ? `<div class="st"><button class="go" data-a="install">Install the app</button></div>` : installSteps(iOS ? "iphone" : "android")}<p class="soft" style="margin-top:22px">Then enter the house code in the app, not here.</p><div class="bt"><button class="pill" data-a="browser">Use it in the browser instead</button></div></div></div>`;
  const inst = !standalone && (iOS ? `<p class="st"><b>First, put it on your Home Screen.</b> In Safari, tap Share, then Add to Home Screen. Open the app from there and enter the code.</p>` : installEvt ? `<div class="st"><button class="go" data-a="install">Install the app</button></div>` : "");
  return `<div class="join"><div class="w"><h1>Our house</h1><p class="soft" style="margin-top:8px">Rent, bills, chores and shopping for the three of you.</p>${note ? `<p class="err st">${esc(note)}</p>` : ""}${DB.shared ? `${inst || ""}<form id="joinF" class="st" novalidate><label style="font-weight:600">House code<input id="joinC" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label><p class="err" role="alert" style="margin-top:12px" hidden></p><button class="go" style="margin-top:14px">Join the house</button></form>` : `<form id="tryF" class="st" novalidate><h2>Try it on this phone</h2><p class="soft" style="margin:4px 0 14px">Nothing is shared until the house database is connected.</p>${P.map(i => `<label style="display:block;margin-top:12px;font-weight:600">${i ? "Housemate " + i : "Your name"}<input id="try${i}" maxlength="20" autocomplete="off"></label>`).join("")}<p class="err" role="alert" style="margin-top:12px" hidden></p><button class="go" style="margin-top:18px">Start</button></form>`}</div></div>`;
}
function paint() {
  const f = document.activeElement, id = f && f.id, val = f && f.tagName === "INPUT" && view.contains(f) ? f.value : null, pos = val !== null ? f.selectionStart : 0;
  const ok = DB.ready() && !remStep; $("#nav").hidden = $("#fam").hidden = !ok; $("#ttl").textContent = tab === "home" ? house().name : NAMES[TABS.indexOf(tab)]; $("#nav").style.setProperty("--i", TABS.indexOf(tab)); view.innerHTML = ok ? V[tab]() : joinView();
  document.querySelectorAll("#nav button").forEach((b, i) => TABS[i] === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  if (id && view.querySelector("#" + id)) { const e = view.querySelector("#" + id); if (val !== null) { e.value = val; try { e.setSelectionRange(pos, pos); } catch {} } e.focus({ preventScroll: true }); }
}
function go(h) { const [a, b] = String(h).replace(/^#/, "").split("/"); tab = TABS.includes(a) ? a : "home"; if (["rent", "bills", "settle"].includes(b)) seg = b; week = null; if (tab !== "calendar") day = month = null; if (sheet.open) sheet.close(); history.replaceState(null, "", "#" + tab + (tab === "money" ? "/" + seg : "")); paint(); view.scrollTo(0, 0); }

const setJob = (s, done) => DB.put("chores", s.key, done ? { done: true } : null);
const A = {
  shut: leaveForm, del: () => { F.del(); leaveForm(); }, menu, add: addMenu, names: namesForm, goshop: () => { go("shopping"); $("#shopI").focus(); }, remind: reminderForm, house: d => homeForm(d.id), pay: d => payForm(d.id), bill: d => billForm(d.id), billpaid: d => billForm(d.id, true), cost: d => costForm(d.id), event: d => eventForm(d.id), notice: d => noticeForm(d.id),
  settle: d => settleForm(d.id, d.n !== undefined && C.debts(C.balances(S()))[+d.n]), full: () => { full = !full; paint(); }, pickhome: d => { sel = d.id; full = false; paint(); },
  job: d => { const s = C.slots(S(), +/^w(-?\d+)-/.exec(d.id)[1]).find(x => x.key === d.id); s && setJob(s, !s.done); }, week: d => { const cw = C.weekOf(today()); week = d.n === "now" ? null : (week ?? cw) + +d.n; paint(); },
  jobs: () => openForm({ title: "Cleaning jobs", fields: [{ html: `<div>${C.JOBS.map((n, i) => `<div class="row"><span class="g"><b>${n}</b><span class="soft" style="display:block;margin-top:2px">${C.JOBINFO[i]}</span></span></div>`).join("")}</div>` }] }),
  item: d => itemForm(d.id), unprice: d => { save("prices", d.id, null, "Price removed"); itemForm(d.n); },
  bought: d => { const x = S().shop[d.id]; x && DB.put("shop", d.id, { ...x, done: !x.done }); }, unshop: d => save("shop", d.id, null, "Removed"),
  clear: () => { const old = arr("shop").filter(x => x.done); old.forEach(x => DB.put("shop", x.id, null)); toast("Cleared", () => old.forEach(({ id, ...x }) => DB.put("shop", id, x))); }, shopcost: () => costForm("", "Groceries"),
  day: d => { day = +d.n; month = ds(day).slice(0, 7); paint(); }, month: d => { const f = dn((month || ds(day ?? today()).slice(0, 7)) + "-01"); month = ds(+d.n > 0 ? f + 32 : f - 1).slice(0, 7); day = month === ds(today()).slice(0, 7) ? today() : dn(month + "-01"); paint(); },
  iam: d => { DB.setMe(+d.n); remStep = canAsk(); go("home"); }, browser: () => { inBrowser = true; paint(); }, how: howForm, remskip: () => { remStep = false; go("home"); },
  remon: async (d, b) => { const er = view.querySelector(".err"); b.disabled = true; b.textContent = "Turning on"; const t = await subscribe({ ...C.PREFS }).catch(() => "Reminders couldn't be turned on. Try again."); if (t) { b.disabled = false; b.textContent = "Try again"; if (er) { er.textContent = t; er.hidden = false; } return; } R = { on: true, ...C.PREFS }; keepR(); remStep = false; go("home"); toast("Reminders are on"); },
  askrem: () => { remStep = true; go("home"); },
  sharelink: async () => { const u = location.origin + location.pathname; try { if (navigator.share) await navigator.share({ title: "Our house", url: u }); else { await navigator.clipboard.writeText(u); toast("Link copied"); } } catch {} }, install: async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; paint(); },
  update: async (d, b) => { say(b, "Checking"); try { const live = /house-(\d+)/.exec(await (await fetch("sw.js?t=" + Date.now(), { cache: "no-store" })).text())[1]; if (+live <= +VERSION) return void say(b, VERSION + ", up to date"); say(b, "Updating to " + live); const r = await navigator.serviceWorker.getRegistration(); r && await r.update(); setTimeout(() => location.reload(), 1500); } catch { say(b, "Can't check while offline"); } },
  copy: async (d, b) => { const c = $("#code"), x = c.textContent; if (!/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test(x)) return; let ok = true; try { await navigator.clipboard.writeText(x); } catch { ok = false; } c.textContent = ok ? "Copied" : "Hold the code to copy it"; setTimeout(() => { if (c.isConnected) c.textContent = x; }, 1600); }, backup: saveFile, restore: loadFile,
  newcode: () => ask("Change the house code?", "The other phones will be signed out straight away. Send the new code to whoever should get back in.", "Change code", async () => { const ok = await DB.rpc("change_code"); inMenu(); toast(ok ? "Code changed. The new one is in the menu." : "The code couldn't be changed. Try again."); }),
  leave: () => ask(DB.isLocal() ? "Clear this trial?" : "Sign out on this phone?", DB.isLocal() ? "Everything you entered while trying the app will be deleted from this phone." : DB.waiting() ? "Some changes haven't been shared yet and will be lost. Everything already shared stays with the house." : "Your house records stay safe. You'll need the house code to get back in.", DB.isLocal() ? "Clear trial" : "Sign out", async () => { try { await unsubscribe(); } catch {} R = { ...R, on: false }; keepR(); await DB.leave(); location.reload(); }),
  test: async (d, b) => { b.textContent = "Sending"; const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(), r = s && await DB.service({ test: s.endpoint }); toast(r && r.ok ? "Test sent. It should appear in a few seconds." : "The test didn't go through. Turn reminders off and on, then try again."); if (b.isConnected) b.textContent = "Send a test"; },
  off: async () => { await unsubscribe().catch(() => {}); R.on = false; keepR(); leaveForm(); toast("Reminders are off on this phone"); }
};
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.go) go(d.go); else if (d.a && A[d.a]) A[d.a](d, b);
  else if (d.fill) { $("#f-amount").value = d.fill; F.live(read()); }
  else if (d.pick) { const f = fieldOf(d.pick), v = f.o.find(x => String(x[0]) === d.v)[0]; F.v[f.k] = f.t === "many" ? F.v[f.k].includes(v) ? F.v[f.k].filter(x => x !== v) : [...F.v[f.k], v] : v; picks(); F.live && F.live(read()); }
});
view.addEventListener("submit", async e => {
  e.preventDefault(); const er = t => { const p = e.target.querySelector(".err"); p.textContent = t; p.hidden = !t; };
  if (e.target.id === "shopF") { const i = $("#shopI"), names = i.value.split(",").map(x => x.trim()).filter(Boolean); i.value = ""; names.forEach((name, k) => DB.put("shop", uid(), { name, by: DB.me(), at: Date.now() + k, done: false })); $("#shopI").focus(); }
  if (e.target.id === "tryF") { const n = P.map(i => $("#try" + i).value.trim()); if (n.some(x => !x)) return er("Enter all three names."); DB.trial(n); go("home"); }
  if (e.target.id === "joinF") { const b = e.target.querySelector(".go"), c = $("#joinC").value; if (!c.trim()) return er("Enter the house code."); b.disabled = true; b.textContent = "Joining"; const t = await DB.join(c).catch(() => "Can't reach the house right now. Check your connection and try again."); b.disabled = false; b.textContent = "Join the house"; if (t) return er(t); note = ""; DB.start(paint, setNote); paint(); }
});
const setNote = t => { note = t; paint(); };
$("#nav").innerHTML = TABS.map((t, i) => `<button data-go="${t}">${svg(I[t])}${NAMES[i]}</button>`).join("");
$("#fam").innerHTML = `<button data-a="add" aria-label="Add">${svg(I.plus)}</button><h1 id="ttl"></h1><button data-a="menu" aria-label="Menu">${svg(I.menu)}</button>`;
// The blue outline is only for people using a keyboard to move around.
addEventListener("keydown", e => { if (e.key === "Tab") document.documentElement.classList.add("kb"); });
addEventListener("pointerdown", () => document.documentElement.classList.remove("kb"));
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (!DB.ready()) paint(); });
// One fixed size, like a normal app: no pinch or double-tap zoom.
for (const g of ["gesturestart", "gesturechange", "gestureend", "dblclick"]) document.addEventListener(g, e => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
addEventListener("wheel", e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener("hashchange", () => go(location.hash)); document.addEventListener("visibilitychange", () => { if (!document.hidden && !sheet.open) paint(); });
if ("serviceWorker" in navigator) { const had = !!navigator.serviceWorker.controller; let fresh = false;
  // A new version loads by itself, but never while a form is open.
  const swap = () => { if (fresh && !sheet.open && !(document.activeElement && document.activeElement.value)) location.reload(); };
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => { const look = () => document.hidden || r.update().catch(() => {}); document.addEventListener("visibilitychange", look); setInterval(look, 18e5); }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) { fresh = true; swap(); } }); sheet.addEventListener("close", swap); document.addEventListener("visibilitychange", swap); navigator.serviceWorker.addEventListener("message", e => e.data && e.data.tab && go(e.data.tab)); }
go(location.hash || "home"); DB.start(paint, setNote);
