#!/usr/bin/env python3
"""Motor VIGIA en Python 400.07UI.

Mismo contrato que el motor JavaScript del telefono y que los motores
C++ y Java de esta carpeta: operacion y parametros clave=valor por
linea de comandos, respuesta JSON en una linea.

Ejemplos:
  python3 vigia_engine.py distancia_gps lat1=18.42 lon1=-69.93 lat2=18.48 lon2=-69.90
  python3 vigia_engine.py cubicacion largo=10 ancho=4 alto=0.2 cantidad=2
  python3 vigia_engine.py buscar q="los mina" texto="Los Mina, Santo Domingo Este" texto="La Romana"
"""
import json
import math
import sys
import unicodedata
from difflib import SequenceMatcher


def num(params, clave):
    try:
        return float(params.get(clave, 0) or 0)
    except (TypeError, ValueError):
        return 0.0


def r2(valor):
    return round(valor * 100) / 100


def normalizar(texto):
    sin_acentos = "".join(
        c for c in unicodedata.normalize("NFD", str(texto or ""))
        if unicodedata.category(c) != "Mn"
    )
    limpio = "".join(c if c.isalnum() else " " for c in sin_acentos.lower())
    return " ".join(limpio.split())


def puntuar(consulta, texto):
    q = normalizar(consulta).split()
    hay = normalizar(texto)
    palabras = hay.split()
    if not q or not hay:
        return 0
    puntos = 12 if " ".join(q) in hay else 0
    for token in q:
        if token in palabras:
            puntos += 6
        elif token in hay:
            puntos += 4
        elif any(p.startswith(token) or token.startswith(p) for p in palabras):
            puntos += 3
        elif len(token) >= 5 and any(SequenceMatcher(None, token, p).ratio() >= 0.78 for p in palabras):
            puntos += 2
    return puntos


def calcular(op, params, textos):
    if op == "ping":
        return {}
    if op == "distancia_gps":
        rad = math.radians
        d_lat = rad(num(params, "lat2") - num(params, "lat1"))
        d_lon = rad(num(params, "lon2") - num(params, "lon1"))
        a = (math.sin(d_lat / 2) ** 2
             + math.cos(rad(num(params, "lat1"))) * math.cos(rad(num(params, "lat2")))
             * math.sin(d_lon / 2) ** 2)
        metros = 2 * 6371000 * math.asin(min(1, math.sqrt(a)))
        return {"metros": r2(metros), "kilometros": r2(metros / 1000)}
    if op == "cubicacion":
        cantidad = max(1, num(params, "cantidad") or 1)
        area = num(params, "largo") * num(params, "ancho")
        return {"area": r2(area * cantidad),
                "volumen": r2(area * num(params, "alto") * cantidad),
                "cantidad": cantidad}
    if op == "presupuesto":
        presupuestado, gastado = num(params, "presupuestado"), num(params, "gastado")
        return {"restante": r2(presupuestado - gastado),
                "porcentaje": r2(gastado / presupuestado * 100) if presupuestado > 0 else 0,
                "excedido": gastado > presupuestado}
    if op == "penalidad":
        monto = num(params, "monto")
        dias = max(0, math.floor(num(params, "dias")))
        por_dia = monto * (num(params, "porcentajeDia") or 0.1) / 100
        return {"porDia": r2(por_dia), "acumulada": r2(min(monto, por_dia * dias)), "dias": dias}
    if op == "avance":
        total = num(params, "total")
        return {"porcentaje": r2(min(100, num(params, "completado") / total * 100)) if total > 0 else 0}
    if op == "rendimiento":
        horas = num(params, "horas")
        return {"porHora": r2(num(params, "cantidad") / horas) if horas > 0 else 0}
    if op == "buscar":
        resultados = [
            {"indice": i, "texto": texto, "puntaje": puntuar(params.get("q", ""), texto)}
            for i, texto in enumerate(textos)
        ]
        resultados.sort(key=lambda x: x["puntaje"], reverse=True)
        return {"resultados": resultados}
    raise ValueError("Operacion no valida: " + op)


def main(argv):
    if len(argv) < 2:
        print(json.dumps({"ok": False, "error": "Falta la operacion"}, ensure_ascii=False))
        return 1
    op = argv[1]
    params, textos = {}, []
    for arg in argv[2:]:
        if "=" not in arg:
            continue
        clave, valor = arg.split("=", 1)
        if clave == "texto":
            textos.append(valor)
        else:
            params[clave] = valor
    try:
        resultado = calcular(op, params, textos)
    except ValueError as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False))
        return 1
    print(json.dumps({"ok": True, "engine": "python", "op": op, "result": resultado},
                     ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
