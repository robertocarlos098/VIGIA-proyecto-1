# VIGIA - Control legal de obra

Version 400.23UI, reorganizada sin eliminar ni duplicar funcionalidad.

## Estructura
- `01-frontend/publica/` - Area publica/clientes: tu index.html intacto + manifest, sw.js e icono
- `02-backend/server.js` - Servidor Node sin dependencias: sirve la app y la ruta /instalar
- `03-api/` - Puente con tu admin YA existente: reenvia actions, auth/ y api/ tal cual
- `04-configuracion/` - Que variable va en que servicio
- `05-contenido/` - Textos nuevos; las vistas siguen dentro del index.html intacto
- `.env.example` - Nombres de variables, sin claves reales
- `render.yaml` / `Procfile` - Despliegue listo

## Admin y pagos
No se creo admin nuevo. El frontend sigue llamando en relativo a `actions`,
`auth/` y `api/`, y 03-api lo entrega a ADMIN_API_URL (tu backend actual),
conservando token de sesion. Planes, tarjeta y PayPal (`planes.checkout`,
`planes.capture`) viajan por ese mismo camino, sin cambios. Un POST nunca se
reintenta contra el respaldo, para no duplicar un pago ni un guardado.

## Subir a GitHub
1. Descomprime el ZIP.
2. Sube el CONTENIDO (01-frontend, 02-backend, ...), no una carpeta dentro de otra.
3. Confirma que en la raiz del repo se ven package.json y render.yaml.

## Desplegar en Render
1. New > Blueprint y elige el repo (lee render.yaml), o New > Web Service manual:
   Build Command vacio y Start Command `node 02-backend/server.js`.
2. En Environment deja ADMIN_API_URL apuntando a tu admin actual.
3. Deploy y abre /health: debe responder {"ok":true,...400.23UI}.
