// Sums and rules shared by the app and the reminder service. No screen code in here.
export const D = 864e5, TZ = "Pacific/Auckland";
export const mod = (n, m) => ((n % m) + m) % m;
export const cash = c => new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD", minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(c / 100);
// Dates are whole day numbers, so daylight saving can't move them.
export const dn = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / D : NaN; };
export const ds = n => new Date(n * D).toISOString().slice(0, 10);
export const fmt = (n, o) => Number.isFinite(n) ? new Intl.DateTimeFormat("en-NZ", { timeZone: "UTC", ...o }).format(new Date(n * D)) : "no date";
export const nice = n => fmt(n, { day: "numeric", month: "short" });
export const niceDay = n => fmt(n, { weekday: "short", day: "numeric", month: "short" });
export const nzNow = (d = new Date()) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d).map(x => [x.type, x.value])); return { t: dn(`${p.year}-${p.month}-${p.day}`), hour: +p.hour }; };
export const time12 = s => { const m = /^(\d\d):(\d\d)$/.exec(s || ""); if (!m) return ""; const h = +m[1]; return (h % 12 || 12) + (m[2] === "00" ? "" : ":" + m[2]) + (h < 12 ? " am" : " pm"); };
const list = o => Object.entries(o || {}).map(([id, x]) => ({ ...x, id }));
const isP = x => x === 0 || x === 1 || x === 2;

/* Rent: every payment goes to the oldest unpaid week first. */
export const homes = S => list(S.homes).filter(h => Number.isFinite(dn(h.start)) && h.rent > 0).sort((a, b) => dn(a.start) - dn(b.start));
export function currentHome(S, t, sel) { const h = homes(S); return h.find(x => x.id === sel) || h.find(x => dn(x.start) <= t && (!x.end || dn(x.end) >= t)) || h.find(x => dn(x.start) > t) || h[h.length - 1]; }
export function ledger(S, h, t, skip) {
  const st = dn(h.start), en = dn(h.end), pay = list(S.rentpay).filter(p => p.home === h.id && p.id !== skip && p.amount > 0).sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.at || 0) - (b.at || 0));
  const total = pay.reduce((s, p) => s + p.amount, 0), W = []; let need = 0, run = 0, pi = 0;
  for (let i = 0; i < 1040; i++) {
    const a = st + i * 7; if (Number.isFinite(en) && a > en) break;
    const z = Number.isFinite(en) ? Math.min(a + 6, en) : a + 6, rate = h.rent2 > 0 && h.from2 && a >= dn(h.from2) ? h.rent2 : h.rent, due = Math.round(rate * (z - a + 1) / 7), got = Math.max(0, Math.min(due, total - need)); need += due;
    while (pi < pay.length && run < need) run += pay[pi++].amount;
    W.push({ i, a, z, due, got, paid: got >= due, on: got >= due && pi ? pay[pi - 1].date : "", late: got < due && a < t });
    if (!Number.isFinite(en) && i >= 51 && a > t + 84 && need >= total) break;
  }
  return { W, pay, total, st, next: W.find(w => !w.paid), lastPaid: W.filter(w => w.paid).pop(), owing: W.filter(w => w.a <= t).reduce((s, w) => s + w.due - w.got, 0) };
}

/* Chores: the three-week rotation the house already uses. Week 0 starts Monday 28 September 2026. */
export const A0 = dn("2026-09-28"), weekOf = t => Math.floor((t - A0) / 7);
const LA = [1, 0, 2], LAT = ["6 am", "11 am", "4 pm"], DI = [2, 1, 0], JOB = ["Lounge and dining", "Garage and stairs", "Kitchen"], CS = [2, 0, 1];
export const JOBS = JOB, JOBINFO = ["Surfaces, couch, mirrors and inside windows, floor, and sweep the deck.", "Sweep the garage, vacuum both sets of stairs and the upstairs hallway, wipe the laundry and washing machine, front entrance.", "Benches, sink, stovetop, microwave, cupboard and fridge fronts, and floor."];
// Cleaning starts the weekend of 23 January 2027, then every second week.
export const CLEAN0 = 16, nextClean = w => { const n = Math.max(CLEAN0, w + 1); return n + mod(n, 2); };
export function slots(S, w) {
  const s = LA.map((_, i) => ({ k: "laundry", id: "laundry" + i, l: "Laundry", t: LAT[i], who: LA[mod(i + w, 3)] }));
  s.push({ k: "garbage", id: "garbage", l: "Garbage", t: "", who: DI[mod(w, 3)] });
  if (w >= CLEAN0 && mod(w, 2) === 0) JOB.forEach((j, i) => s.push({ k: "clean", id: "clean" + i, l: j, t: "Clean", info: JOBINFO[i], who: [0, 1, 2].find(p => mod(CS[p] + w / 2, 3) === i) }));
  return s.map(x => { const key = "w" + w + "-" + x.id, o = (S.chores || {})[key] || {}; return { ...x, key, done: !!o.done }; });
}

/* Settle up. A cent that won't divide goes to the first names in the split, so shares always add to the total. */
export function shares(amount, who) { const n = who.length, b = Math.floor(amount / n), r = amount % n; return Object.fromEntries([...who].sort().map((p, i) => [p, b + (i < r ? 1 : 0)])); }
export function entries(S) {
  return [
    ...list(S.costs).filter(c => isP(c.by) && c.amount > 0 && c.split && c.split.length).map(c => ({ ...c, kind: "cost" })),
    ...list(S.bills).filter(b => b.paidOn && isP(b.by) && b.amount > 0).map(b => ({ id: b.id, kind: "bill", what: b.kind, amount: b.amount, by: b.by, split: [0, 1, 2], date: b.paidOn, at: b.at })),
    ...list(S.settle).filter(c => isP(c.from) && isP(c.to) && c.amount > 0).map(c => ({ ...c, kind: "settle" }))
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.at || 0) - (a.at || 0));
}
export function balances(S) {
  const net = [0, 0, 0];
  for (const e of entries(S)) if (e.kind === "settle") { net[e.from] += e.amount; net[e.to] -= e.amount; }
    else { net[e.by] += e.amount; for (const [p, c] of Object.entries(shares(e.amount, e.split))) net[p] -= c; }
  return net;
}
export function debts(net) {
  const n = [...net], out = [];
  for (let k = 0; k < 6; k++) { const from = n.indexOf(Math.min(...n)), to = n.indexOf(Math.max(...n)), a = Math.min(-n[from], n[to]); if (!(a > 0)) break; out.push({ from, to, amount: a }); n[from] += a; n[to] -= a; }
  return out;
}

/* Reminders for one person. Each has a key, and a key is only ever sent once to a phone. */
export const PREFS = { hour: 18, rent: true, bills: true, chores: true, events: true, notices: true };
export function reminders(S, me, now, prefs, ms = Date.now()) {
  const p = { ...PREFS, ...prefs }, { t, hour } = now, out = [], names = ((S.settings || {}).house || {}).people || ["", "", ""];
  if (hour < 7 || hour >= 22) return out;
  const add = (key, title, body, tab) => out.push({ key, title, body, tab });
  if (p.notices) for (const n of list(S.notices)) if (n.by !== me && ms - n.at < D && ms >= n.at) add("notice-" + n.id, (names[n.by] || "Housemate") + " posted a notice", n.text, "home");
  if (hour < p.hour) return out;
  if (p.rent) { const h = currentHome(S, t), L = h && ledger(S, h, t), n = L && L.next;
    if (n && n.a === t + 1) add("rent-due-" + n.a, "Rent is due tomorrow", `${cash(n.due - n.got)} for ${nice(n.a)} to ${nice(n.z)}.`, "money/rent");
    else if (n && n.late) add("rent-late-" + n.a, "Rent is behind", `${cash(L.owing)} is owing from the week of ${nice(n.a)}.`, "money/rent"); }
  if (p.bills) for (const b of list(S.bills)) if (!b.paidOn) { const d = dn(b.due) - t, x = `${cash(b.amount)}, or ${cash(Math.round(b.amount / 3))} each.`;
    if (d > 0 && d <= 3) add("bill-soon-" + b.id + b.due, `${b.kind} bill due ${d === 1 ? "tomorrow" : fmt(t + d, { weekday: "long" })}`, x, "money/bills");
    else if (d === 0) add("bill-today-" + b.id + b.due, `${b.kind} bill due today`, x, "money/bills");
    else if (d < 0) add("bill-late-" + b.id + b.due, `${b.kind} bill is overdue`, x, "money/bills"); }
  if (p.chores) { const w = weekOf(t), day = mod(t - A0, 7), mine = slots(S, w).filter(s => s.who === me && !s.done), txt = mine.map(s => s.k === "laundry" ? "Laundry " + s.t : s.k === "clean" ? "Clean " + s.l.toLowerCase() : s.l).join(", ");
    if (mine.length && day === 4) add("chore-" + w, "Your jobs this weekend", txt + ".", "chores");
    if (mine.length && day === 6) add("chore-left-" + w, "Still to do this weekend", txt + ".", "chores"); }
  if (p.events) for (const e of list(S.events)) if (dn(e.date) === t + 1) add("event-" + e.id + e.date, "Tomorrow: " + e.what, [time12(e.time), e.note].filter(Boolean).join(". ") || "On the house calendar.", "calendar");
  return out;
}
