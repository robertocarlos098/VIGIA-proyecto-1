// Rutas que pertenecen al admin existente. El frontend las llama en relativo;
// no se cambia ninguna llamada dentro de index.html.
const RUTAS_ADMIN = [/^\/actions(\?|$)/, /^\/auth\//, /^\/api\//];
const esRutaAdmin = (url) => RUTAS_ADMIN.some((r) => r.test(url));
module.exports = { esRutaAdmin };
