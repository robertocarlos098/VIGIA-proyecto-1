// VIGIA 400.07UI - Motor de calculo real del servidor.
// Lo llama POST /api/motores/calc con sesion. La app lo intenta primero,
// luego el admin existente y al final el calculo local del telefono.
const { puntuarTexto } = require("../06-busqueda-avanzada/motor-busqueda.js");
const OPERACIONES = ["ping", "distancia_gps", "cubicacion", "presupuesto",
  "penalidad", "avance", "rendimiento", "buscar"];
const num = (p, clave) => {
  const valor = Number(p && p[clave]);
  return Number.isFinite(valor) ? valor : 0;
};
const r2 = valor => Math.round(valor * 100) / 100;
function calcular(op, p = {}) {
  switch (op) {
    case "ping":
      return {};
    case "distancia_gps": {
      const rad = g => g * Math.PI / 180;
      const dLat = rad(num(p, "lat2") - num(p, "lat1"));
      const dLon = rad(num(p, "lon2") - num(p, "lon1"));
      const a = Math.sin(dLat / 2) ** 2
        + Math.cos(rad(num(p, "lat1"))) * Math.cos(rad(num(p, "lat2"))) * Math.sin(dLon / 2) ** 2;
      const metros = 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
      return { metros: r2(metros), kilometros: r2(metros / 1000) };
    }
    case "cubicacion": {
      const cantidad = Math.max(1, num(p, "cantidad") || 1);
      const area = num(p, "largo") * num(p, "ancho");
      return { area: r2(area * cantidad), volumen: r2(area * num(p, "alto") * cantidad), cantidad };
    }
    case "presupuesto": {
      const presupuestado = num(p, "presupuestado"), gastado = num(p, "gastado");
      return { restante: r2(presupuestado - gastado),
        porcentaje: presupuestado > 0 ? r2(gastado / presupuestado * 100) : 0,
        excedido: gastado > presupuestado };
    }
    case "penalidad": {
      const monto = num(p, "monto"), dias = Math.max(0, Math.floor(num(p, "dias")));
      const porDia = monto * (num(p, "porcentajeDia") || 0.1) / 100;
      return { porDia: r2(porDia), acumulada: r2(Math.min(monto, porDia * dias)), dias };
    }
    case "avance": {
      const total = num(p, "total");
      return { porcentaje: total > 0 ? r2(Math.min(100, num(p, "completado") / total * 100)) : 0 };
    }
    case "rendimiento": {
      const horas = num(p, "horas");
      return { porHora: horas > 0 ? r2(num(p, "cantidad") / horas) : 0 };
    }
    case "buscar": {
      const resultados = (Array.isArray(p.textos) ? p.textos : [])
        .map((texto, indice) => ({ indice, texto, puntaje: puntuarTexto(p.q || "", texto) }))
        .sort((a, b) => b.puntaje - a.puntaje);
      return { resultados };
    }
    default:
      throw new Error("Operacion no valida: " + op);
  }
}
module.exports = { calcular, OPERACIONES };
