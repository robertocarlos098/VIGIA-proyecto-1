// VIGIA 400.07UI - Motor de busqueda avanzada.
// Normaliza acentos, entiende abreviaturas de calles, puntua por palabras,
// prefijos y errores pequenos de escritura, y mide cercania al punto actual.
function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
const ABREVIATURAS = {
  av: "avenida", ave: "avenida", esq: "esquina", sto: "santo", sta: "santa",
  hnos: "hermanos", gral: "general", dr: "doctor", ing: "ingeniero"
};
function tokens(texto) {
  return normalizar(texto).split(" ").filter(Boolean)
    .map(t => ABREVIATURAS[t] || t);
}
function distanciaEdicion(a, b) {
  const filas = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) filas[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      filas[i][j] = Math.min(
        filas[i - 1][j] + 1,
        filas[i][j - 1] + 1,
        filas[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return filas[a.length][b.length];
}
function puntuarTexto(consulta, texto) {
  const q = tokens(consulta), hay = normalizar(texto), palabras = hay.split(" ").filter(Boolean);
  if (!q.length || !hay) return 0;
  let puntos = 0;
  if (hay.includes(q.join(" "))) puntos += 12;
  for (const t of q) {
    if (palabras.includes(t)) puntos += 6;
    else if (hay.includes(t)) puntos += 4;
    else if (palabras.some(p => p.startsWith(t) || t.startsWith(p))) puntos += 3;
    else if (t.length >= 5 && palabras.some(p => distanciaEdicion(t, p) <= (t.length >= 8 ? 2 : 1))) puntos += 2;
  }
  return puntos;
}
function distanciaKm(lat1, lon1, lat2, lon2) {
  const rad = g => g * Math.PI / 180, R = 6371;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
function variantesConsulta(consulta) {
  const limpia = String(consulta || "").trim().replace(/\s+/g, " ");
  const expandida = tokens(limpia).join(" ");
  const variantes = [expandida, limpia];
  if (!/dominicana|la romana|santo domingo|santiago/i.test(limpia)) {
    variantes.push(expandida + ", Republica Dominicana");
  }
  return [...new Set(variantes.filter(v => v.length >= 3))].slice(0, 3);
}
module.exports = { normalizar, tokens, puntuarTexto, distanciaKm, variantesConsulta };
