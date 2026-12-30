# 01-frontend

Area publica / mobile de VIGIA.

- `01-mobile/index.html`: la app completa en un solo HTML, como venia. Solo se le subio la version a 400.07UI.
- `01-mobile/manifest.json`: instalacion PWA, sin cambios.
- `01-mobile/sw.js`: service worker y push, cache `vigia-mobile-400.07UI`.
- `01-mobile/icon-512.png`: faltaba y se creo desde el logo que pasaste. Lo piden el manifest, el HTML y el service worker.

Las vistas y textos siguen dentro del `index.html` para no duplicarlos ni romper la app. Los pagos que se ven en la app no se tocaron.
