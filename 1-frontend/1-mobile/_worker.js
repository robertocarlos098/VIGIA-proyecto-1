// VIGIA Mobile en Cloudflare. Solo conexion con el backend y admin existentes.
const BACKEND = "https://vigia-sio1.onrender.com";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const esConexion = url.pathname === "/actions" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/");
    if (esConexion) {
      return fetch(BACKEND + url.pathname + url.search, {
        method: request.method,
        headers: request.headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
        redirect: "manual"
      });
    }
    return env.ASSETS.fetch(request);
  }
};
