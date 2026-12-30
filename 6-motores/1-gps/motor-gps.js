// VIGIA 400.14UI - Motor GPS real del servidor.
// Busca calles, sectores y lugares de Republica Dominicana, ordena por
// coincidencia de texto y cercania al punto del usuario, quita duplicados
// y guarda cache corta para responder rapido. La UI lo llama primero y,
// si no encuentra nada, sigue usando el admin existente como respaldo.
const path = require("path");
const { execFile } = require("child_process");
const { normalizar, puntuarTexto, distanciaKm, variantesConsulta } = require("../06-busqueda-avanzada/motor-busqueda.js");

const cache = new Map();
const TTL = 10 * 60 * 1000;
function deCache(clave) {
  const hit = cache.get(clave);
  if (!hit || Date.now() - hit.fecha > TTL) { cache.delete(clave); return null; }
  return hit.datos;
}
function aCache(clave, datos) {
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  cache.set(clave, { fecha: Date.now(), datos });
}
async function pedirJson(url) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 4500);
  try {
    const r = await fetch(url, {
      signal: control.signal,
      headers: { "user-agent": "VIGIA-Mobile/400.14UI", "accept-language": "es" }
    });
    if (!r.ok) throw new Error("GPS HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(reloj); }
}
function sectorDe(direccion) {
  const a = direccion || {};
  return a.suburb || a.neighbourhood || a.city_district || a.town || a.village || a.city || a.county || a.state || "";
}
function ciudadDe(direccion) {
  const a = direccion || {};
  return a.city || a.town || a.village || a.county || a.state || "";
}
// El motor Python ordena el texto si python3 esta disponible en el servidor.
// Si no esta o tarda, se usa el puntaje JavaScript y la busqueda no se cae.
function puntuarConPython(consulta, textos) {
  if (process.env.VIGIA_MOTOR_PYTHON === "0" || textos.length < 2) return Promise.resolve(null);
  const script = path.join(__dirname, "..", "07-codigo-motores", "python", "vigia_engine.py");
  const args = [script, "buscar", "q=" + consulta, ...textos.map(t => "texto=" + String(t).slice(0, 220))];
  return new Promise(resolve => {
    execFile("python3", args, { timeout: 900, maxBuffer: 256 * 1024 }, (error, salida) => {
      if (error) return resolve(null);
      try {
        const datos = JSON.parse(salida);
        const lista = datos && datos.result && datos.result.resultados;
        resolve(Array.isArray(lista) ? lista : null);
      } catch { resolve(null); }
    });
  });
}
async function buscarLugares(consulta, latUsuario, lonUsuario) {
  const clave = "buscar|" + normalizar(consulta) + "|" +
    (Number.isFinite(latUsuario) ? latUsuario.toFixed(3) : "") + "|" +
    (Number.isFinite(lonUsuario) ? lonUsuario.toFixed(3) : "");
  const guardado = deCache(clave);
  if (guardado) return guardado;

  const crudos = [];
  for (const variante of variantesConsulta(consulta)) {
    const params = new URLSearchParams({
      q: variante, format: "jsonv2", limit: "12", countrycodes: "do",
      addressdetails: "1", dedupe: "1", "accept-language": "es"
    });
    if (Number.isFinite(latUsuario) && Number.isFinite(lonUsuario)) {
      params.set("viewbox", [lonUsuario - 0.35, latUsuario + 0.35, lonUsuario + 0.35, latUsuario - 0.35].join(","));
      params.set("bounded", "0");
    }
    const datos = await pedirJson("https://nominatim.openstreetmap.org/search?" + params.toString());
    if (Array.isArray(datos)) crudos.push(...datos);
    if (crudos.length >= 3) break;
  }

  let resultados = crudos.map(x => {
    const lat = Number(x.lat), lon = Number(x.lon);
    const direccion = x.display_name || "";
    const nombre = x.name || (x.address && x.address.road) || direccion.split(",")[0] || "";
    const sector = sectorDe(x.address);
    const distancia = Number.isFinite(latUsuario) && Number.isFinite(lonUsuario)
      ? distanciaKm(latUsuario, lonUsuario, lat, lon) : null;
    const cercania = distancia === null ? 0 : Math.max(0, 10 - Math.min(10, distancia));
    const importancia = Number(x.importance || 0) * 4;
    return {
      lat, lon, nombre, calle: nombre, direccion, sector,
      ciudad: ciudadDe(x.address),
      distancia_km: distancia === null ? null : Math.round(distancia * 100) / 100,
      relevancia: Math.round(Number(x.importance || 0) * 100) / 100,
      _puntaje: puntuarTexto(consulta, nombre + " " + direccion + " " + sector) + cercania + importancia
    };
  }).filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon) && x.direccion);

  const python = await puntuarConPython(consulta, resultados.map(x => x.nombre + " " + x.direccion + " " + x.sector));
  if (python) {
    for (const item of python) {
      if (resultados[item.indice]) resultados[item.indice]._puntaje += Number(item.puntaje || 0) * 2;
    }
  }

  const vistos = new Set();
  resultados = resultados
    .sort((a, b) => b._puntaje - a._puntaje)
    .filter(x => {
      const llave = x.lat.toFixed(4) + "|" + x.lon.toFixed(4) + "|" + normalizar(x.direccion).slice(0, 60);
      if (vistos.has(llave)) return false;
      vistos.add(llave); return true;
    })
    .slice(0, 8)
    .map(({ _puntaje, ...limpio }) => limpio);

  aCache(clave, resultados);
  return resultados;
}
async function direccionDePunto(lat, lon) {
  const clave = "direccion|" + lat.toFixed(5) + "|" + lon.toFixed(5);
  const guardado = deCache(clave);
  if (guardado) return guardado;
  const params = new URLSearchParams({
    lat: String(lat), lon: String(lon), format: "jsonv2",
    addressdetails: "1", zoom: "18", "accept-language": "es"
  });
  const d = await pedirJson("https://nominatim.openstreetmap.org/reverse?" + params.toString());
  const resultado = {
    direccion: (d && d.display_name) || "",
    sector: sectorDe(d && d.address),
    calle: (d && d.address && d.address.road) || "",
    ciudad: ciudadDe(d && d.address),
    lat, lon
  };
  aCache(clave, resultado);
  return resultado;
}
async function buscarGps(url) {
  if (url.pathname.endsWith("buscar")) {
    const consulta = String(url.searchParams.get("q") || "").trim();
    if (consulta.length < 3) return [];
    return buscarLugares(consulta, Number(url.searchParams.get("lat")), Number(url.searchParams.get("lon")));
  }
  const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return { direccion: "", sector: "" };
  }
  return direccionDePunto(lat, lon);
}
module.exports = { buscarGps };
