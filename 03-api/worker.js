// VIGIA Mobile 400.07UI en Cloudflare (03-api).
// /actions, GPS, motores y Google van al backend movil nuevo.
// El resto de /api y /auth sigue yendo al admin existente.
const BACKEND_MOVIL = "https://vigia-proyecto-1.onrender.com";
const BACKEND_ADMIN = "https://vigia-sio1.onrender.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let destino = null;

    if (
      url.pathname === "/actions" ||
      url.pathname.startsWith("/api/gps/") ||
      url.pathname.startsWith("/api/motores/") ||
      url.pathname === "/api/admin/estado" ||
      url.pathname === "/auth/providers" ||
      url.pathname === "/auth/google" ||
      url.pathname === "/auth/google/callback"
    ) {
      destino = BACKEND_MOVIL;
    } else if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
      destino = BACKEND_ADMIN;
    }

    if (destino) {
      const headers = new Headers(request.headers);
      headers.set("x-vigia-app-origin", url.origin);
      return fetch(destino + url.pathname + url.search, {
        method: request.method,
        headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
        redirect: "manual"
      });
    }

    return env.ASSETS.fetch(request);
  }
};
