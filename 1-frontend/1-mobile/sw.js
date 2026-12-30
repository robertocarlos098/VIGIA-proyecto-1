/* VIGIA Mobile 4.12.116UI - service worker */
const CACHE = "vigia-mobile-4.12.116UI-proyecto-1";
const BASE = ["./", "manifest.json", "icon-512.png", "icon-192.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.includes("/actions") || url.pathname.includes("/api/") || url.pathname.includes("/auth/")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put("./", copia));
      return r;
    }).catch(() => caches.match("./")));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok && url.origin === location.origin) {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
    }
    return r;
  })));
});
self.addEventListener("push", (e) => {
  let datos = {};
  try { datos = e.data ? e.data.json() : {}; } catch (_) { datos = { mensaje: e.data ? e.data.text() : "" }; }
  const titulo = datos.titulo || datos.title || "VIGIA";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: datos.mensaje || datos.body || "Tienes un aviso en VIGIA",
    icon: "icon-512.png",
    badge: "icon-512.png",
    data: { url: datos.url || "./" }
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
    for (const c of lista) { if ("focus" in c) return c.focus(); }
    return clients.openWindow(destino);
  }));
});
