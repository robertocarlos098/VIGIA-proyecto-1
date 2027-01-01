// Puente con el admin YA existente. No crea admin nuevo ni guarda claves.
// Todo lo que el frontend ya llamaba en relativo (actions, auth/, api/)
// se reenvia tal cual al backend actual, conservando sesion y pagos.
const http = require("http");
const https = require("https");

const PRIMARIO = (process.env.ADMIN_API_URL || "https://vigia-proyecto-1.onrender.com").replace(/\/$/, "");
const RESPALDO = (process.env.ADMIN_API_URL_FALLBACK || "https://vigia-sio1.onrender.com").replace(/\/$/, "");

function reenviar(base, req, cuerpo) {
  return new Promise((resolve, reject) => {
    const destino = new URL(req.url, base + "/");
    const lib = destino.protocol === "https:" ? https : http;
    const cabeceras = { ...req.headers, host: destino.host };
    delete cabeceras["content-length"];
    if (cuerpo.length) cabeceras["content-length"] = cuerpo.length;
    const salida = lib.request(destino, { method: req.method, headers: cabeceras, timeout: 60000 }, (r) => {
      const partes = [];
      r.on("data", (c) => partes.push(c));
      r.on("end", () => resolve({ estado: r.statusCode, cabeceras: r.headers, cuerpo: Buffer.concat(partes) }));
    });
    salida.on("timeout", () => salida.destroy(new Error("timeout")));
    salida.on("error", reject);
    if (cuerpo.length) salida.write(cuerpo);
    salida.end();
  });
}

async function proxyAdmin(req, res, cuerpo) {
  try {
    let r = await reenviar(PRIMARIO, req, cuerpo);
    // Respaldo solo en lecturas (GET): un POST de pago o de guardado nunca se repite.
    if (req.method === "GET" && [404, 502, 503].includes(r.estado) && RESPALDO !== PRIMARIO) {
      try { const r2 = await reenviar(RESPALDO, req, cuerpo); if (r2.estado < 500) r = r2; } catch (_) {}
    }
    const cab = { ...r.cabeceras };
    delete cab["transfer-encoding"]; delete cab["content-length"]; delete cab["content-encoding"];
    res.writeHead(r.estado, cab);
    res.end(r.cuerpo);
  } catch (_) {
    res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: false, error: "Admin no disponible. Revisa ADMIN_API_URL en Render." }));
  }
}
module.exports = { proxyAdmin, PRIMARIO };
