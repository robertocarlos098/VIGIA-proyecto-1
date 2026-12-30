# 06-motores

Registro de motores de VIGIA 400.07UI. No se duplico codigo: cada motor queda donde trabaja y aqui se dice su carpeta, su archivo y su ruta.

| Motor | Carpeta | Donde trabaja el codigo | Ruta o uso |
| --- | --- | --- | --- |
| GPS | `01-gps` | `01-gps/motor-gps.js`, mapa y ubicacion en el `index.html` | `/api/gps/buscar`, `/api/gps/direccion` |
| Calculo de obra | `02-calculo-obra` | `VigiaEngine` dentro del `index.html` y motores del admin existente | `api/engines`, `api/engine/calc` |
| Pagos | `03-pagos` | `planes.checkout` y `planes.capture` en `02-backend/server.js` | PayPal/tarjeta, sin cambios |
| Notificaciones push | `04-notificaciones-push` | Push en `02-backend/server.js` y en `01-frontend/01-mobile/sw.js` | Avisos del admin a la app |
| Sincronizacion con admin | `05-sincronizacion-admin` | `03-api/worker.js`, CORS y estado en `02-backend/server.js` | Admin existente `vigia-sio1` |
| Busqueda avanzada | `06-busqueda-avanzada` | `06-busqueda-avanzada/motor-busqueda.js` y busqueda local en el `index.html` | Ordena calles, sectores, obras y lugares |
| Codigo C++, Java y Python | `07-codigo-motores` | `cpp/vigia_engine.cpp`, `java/VigiaEngine.java`, `python/vigia_engine.py` | Mismas operaciones y busqueda, mismo contrato JSON |

El motor de calculo del telefono no se saco del `index.html` porque ese HTML unico es el que se abre, se instala y se cachea. Sacarlo a otro archivo obligaria a cargarlo aparte y pondria en riesgo la app que ya funciona.
