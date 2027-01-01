// VIGIA 400.24UI - servidor minimo, sin dependencias.
// Sirve 01-frontend y conecta con el admin existente via 03-api.
// Las claves viven solo en variables de entorno de Render, nunca aqui.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { proxyAdmin } = require("../03-api/proxy-admin");
const { esRutaAdmin } = require("../03-api/rutas");

const PUERTO = process.env.PORT || 3000;
const PUBLICA = path.join(__dirname, "..", "01-frontend", "publica");
const TIPOS = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".css": "text/css; charset=utf-8" };
const LIMITE = 25 * 1024 * 1024; // fotos de obra

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("referrer-policy", "strict-origin-when-cross-origin");

  if (url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, app: "VIGIA", version: "400.24UI" }));
  }
  if (esRutaAdmin(req.url)) {
    const partes = []; let total = 0;
    req.on("data", (c) => { total += c.length; if (total > LIMITE) req.destroy(); else partes.push(c); });
    req.on("end", () => proxyAdmin(req, res, Buffer.concat(partes)));
    return;
  }
  // Estatico: solo archivos dentro de 01-frontend/publica
  const nombre = (url === "/" || url === "/instalar") ? "index.html" : url.replace(/^\//, "");
  const archivo = path.normalize(path.join(PUBLICA, nombre));
  if (!archivo.startsWith(PUBLICA) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
    // Ruta de cliente (link de obra): devuelve la app, como ya funcionaba.
    res.writeHead(200, { "content-type": TIPOS[".html"], "cache-control": "no-store" });
    return fs.createReadStream(path.join(PUBLICA, "index.html")).pipe(res);
  }
  const ext = path.extname(archivo);
  res.writeHead(200, { "content-type": TIPOS[ext] || "application/octet-stream",
    "cache-control": (ext === ".html" || nombre === "sw.js") ? "no-store" : "public, max-age=86400" });
  fs.createReadStream(archivo).pipe(res);
});
servidor.listen(PUERTO, () => console.log("VIGIA 400.24UI en puerto " + PUERTO));
