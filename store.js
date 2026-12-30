// Saves on the phone first, then shares with the house. Works offline and catches up later.
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
export const COLS = ["settings", "homes", "rentpay", "bills", "chores", "shop", "costs", "settle", "events", "notices", "prices"];
export const shared = !!(SUPABASE_URL && SUPABASE_KEY);
const KEY = "our-house-v1", blank = () => ({ rows: Object.fromEntries(COLS.map(c => [c, {}])), queue: [], cursor: "", me: null, house: "", local: false });
let st = blank(), sb = null, onChange = () => {}, onNote = () => {}, busy = false, again = false, chan = null;
try { st = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; COLS.forEach(c => { if (!st.rows[c]) { st.rows[c] = {}; st.cursor = ""; } }); } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { onNote("This phone's storage is full, so changes may not be kept."); } };
export const S = () => st.rows, me = () => st.me, isLocal = () => st.local, ready = () => (st.local || !!st.house) && st.me !== null, joined = () => st.local || !!st.house, waiting = () => st.queue.length;
export const setMe = p => { st.me = p; keep(); };
export function put(col, id, data) {
  if (data) st.rows[col][id] = data; else delete st.rows[col][id];
  if (!st.local) { st.queue = st.queue.filter(q => q.col !== col || q.id !== id); st.queue.push({ col, id, data }); }
  keep(); onChange(); sync();
}
async function flush() {
  while (st.queue.length) {
    const q = st.queue[0], { error, status } = await sb.from("items").upsert({ house: st.house, col: q.col, id: q.id, data: q.data, gone: !q.data }, { onConflict: "house,col,id" });
    if (error) { if (!status || status >= 500 || status === 401 || status === 408 || status === 429) return false; onNote("One change couldn't be shared. Please check it and try again."); st.cursor = ""; }
    st.queue = st.queue.filter(x => x !== q); keep();
  }
  return true;
}
async function pull() {
  const from = st.cursor, pend = new Set(st.queue.map(q => q.col + "/" + q.id)); let last = from, hit = false;
  const since = from ? new Date(new Date(from).getTime() - 30000).toISOString() : "2000-01-01";
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from("items").select("col,id,data,gone,updated_at").gt("updated_at", since).order("updated_at").order("col").order("id").range(i, i + 999);
    if (error) return false;
    for (const r of data) { if (r.updated_at > last) last = r.updated_at; if (!st.rows[r.col] || pend.has(r.col + "/" + r.id) || st.queue.some(q => q.col === r.col && q.id === r.id)) continue;
      const old = JSON.stringify(st.rows[r.col][r.id]); if (r.gone) delete st.rows[r.col][r.id]; else st.rows[r.col][r.id] = r.data; if (old !== JSON.stringify(st.rows[r.col][r.id])) hit = true; }
    if (data.length < 1000) break;
  }
  st.cursor = last; keep(); if (hit) onChange(); return true;
}
export async function sync() {
  if (!sb || !st.house) return; if (busy) { again = true; return; } busy = true;
  try { const n = st.queue.length; await flush(); await pull(); if (n !== st.queue.length) onChange(); } catch {} finally { busy = false; if (again) { again = false; sync(); } }
}
function listen() { if (chan) return; chan = sb.channel("house").on("postgres_changes", { event: "*", schema: "public", table: "items", filter: "house=eq." + st.house }, () => sync()).subscribe(); }
async function client() { if (!sb) { const { createClient } = await import("./supabase.js"); sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: "our-house-login" } }); } return sb; }
export async function start(change, note) {
  onChange = change; onNote = note; if (st.local || !shared || !st.house) return;
  await client(); listen(); sync();
  const { data, error } = await sb.rpc("house_code"); if (!error && !data) { st = blank(); keep(); onChange(); onNote("This phone was signed out of the house. Enter the current house code to get back in."); }
  setInterval(() => document.hidden || sync(), 60000); addEventListener("online", sync); document.addEventListener("visibilitychange", () => document.hidden || sync());
}
export async function join(code) {
  await client(); let { data: s } = await sb.auth.getSession();
  if (!s.session) { const { error } = await sb.auth.signInAnonymously(); if (error) return error.status === 422 || /disabled/i.test(error.message) ? "Anonymous sign-ins are turned off in Supabase. Turn them on, then try again." : "Can't reach the house right now. Check your connection and try again."; }
  const { data, error } = await sb.rpc("join_house", { house_code: code });
  if (error) return "Can't reach the house right now. Check your connection and try again."; if (!data) return "That code doesn't match. Check it and try again.";
  st = { ...blank(), house: data }; if (!(await pull())) { st = blank(); keep(); return "Joined, but the records didn't load. Try again."; } keep(); return "";
}
export function trial(names) { st = { ...blank(), local: true, me: 0 }; st.rows.settings.house = { name: "Our house", people: names }; keep(); }
export function leave() { st = blank(); keep(); const p = sb ? sb.auth.signOut().catch(() => {}) : Promise.resolve(); return p; }
export const rpc = async (f, a) => { try { const { data, error } = await sb.rpc(f, a); return error ? null : data ?? true; } catch { return null; } };
export const service = async body => { try { const { data, error } = await sb.functions.invoke("remind", { body }); return error ? null : data; } catch { return null; } };
export const backup = () => JSON.stringify({ app: "our-house", made: new Date().toISOString(), rows: st.rows }, null, 1);
export function restore(text) { const o = JSON.parse(text); if (o.app !== "our-house" || !o.rows) throw 0; let n = 0; for (const c of COLS) for (const [id, d] of Object.entries(o.rows[c] || {})) if (d && typeof d === "object" && /^[\w-]{1,60}$/.test(id)) { st.rows[c][id] = d; if (!st.local) { st.queue = st.queue.filter(q => q.col !== c || q.id !== id); st.queue.push({ col: c, id, data: d }); } n++; } keep(); onChange(); sync(); return n; }
