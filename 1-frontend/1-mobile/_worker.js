/ VIGIA Mobile en Cloudflare.
// /actions y GPS van al backend movil nuevo.
// /api y /auth siguen yendo al admin existente.
const BACKEND_MOVIL = "https://vigia-proyecto-1.onrender.com";
const BACKEND_ADMIN = "https://vigia-sio1.onrender.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let destino = null;

    if (url.pathname === "/actions" || url.pathname.startsWith("/api/gps/")) {
      destino = BACKEND_MOVIL;
    } else if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
      destino = BACKEND_ADMIN;
    }

    if (destino) {
      return fetch(destino + url.pathname + url.search, {
        method: request.method,
        headers: request.headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
        redirect: "manual"
      });
    }

    return env.ASSETS.fetch(request);
  }
};
