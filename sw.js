const C = "house-12", FILES = ["./", "index.html", "style.css", "app.js", "core.js", "store.js", "config.js", "supabase.js", "font.woff2", "manifest.webmanifest", "icon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("house-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Newest version when online, saved copy when not.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, e.request.mode === "navigate" ? {} : { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" ? caches.match("./") : Response.error())));
});
self.addEventListener("push", e => { let m = {}; try { m = e.data.json(); } catch {} e.waitUntil(self.registration.showNotification(m.title || "Our house", { body: m.body || "", tag: m.key === "test" ? "test-" + Date.now() : m.key || "house", renotify: true, silent: false, vibrate: [180, 90, 180], icon: "icon-192.png", data: { tab: m.tab || "home" } })); });
self.addEventListener("notificationclick", e => { e.notification.close(); const u = new URL("./#" + e.notification.data.tab, self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(w => { const x = w.find(c => c.url.startsWith(self.registration.scope)); if (x) { x.postMessage({ tab: e.notification.data.tab }); return x.focus(); } return clients.openWindow(u); })); });
