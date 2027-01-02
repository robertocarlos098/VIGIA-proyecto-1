// VIGIA 400.40UI - sin cache de HTML ni de API; avisos del sistema estilo iPhone/Android.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", () => { /* red siempre; no interceptar actions/auth/api/pagos */ });
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { mensaje: e.data ? e.data.text() : "" }; }
  const titulo = d.titulo || "VIGIA";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.mensaje || d.texto || "",
    icon: "icon-512.png",
    badge: "icon-512.png",
    tag: d.tag || "vigia-aviso",
    renotify: true,
    data: { url: d.url || "./" }
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
    for (const c of lista) { if ("focus" in c) return c.focus(); }
    if (clients.openWindow) return clients.openWindow(destino);
  }));
});
