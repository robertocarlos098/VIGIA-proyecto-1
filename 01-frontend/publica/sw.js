// VIGIA 400.27UI - sin cache de HTML ni de API: evita mezclar version vieja con nueva.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", () => { /* red siempre; no interceptar actions/auth/api/pagos */ });
