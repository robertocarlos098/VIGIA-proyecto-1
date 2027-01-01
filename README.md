# VIGIA - Control legal de obra

Version 400.27UI.

## Estructura
- `01-frontend/publica/` - App movil 400.27UI: index.html, manifest, sw.js e icono
- `02-backend/server.js` - Backend real de la movil, sin dependencias: sirve la app y atiende `/health`, `/actions`, `/auth/providers`, `/auth/google`, `/auth/google/callback`, `/api/admin/estado` y `/api/gps/`
- `03-api/` - Nota de rutas; la API vive en `02-backend/server.js`, no hay proxy a sio1
- `04-configuracion/` - Variables de entorno de este servicio
- `05-contenido/` - Textos nuevos; las vistas siguen dentro del index.html

## Admin
El admin vive en vigia-sio1. Esta movil se comunica con el admin por Supabase compartido y por `/api/admin/estado` con CORS para vigia-sio1. Google, login, sesiones, push y pagos PayPal/tarjeta los atiende este backend en vigia-proyecto-1, igual que antes.

## Render
- Build Command: `yarn install` o vacio, Node sin dependencias
- Start Command: `node 02-backend/server.js`
- Environment: las mismas llaves que ya tiene vigia-proyecto-1. No se necesita ADMIN_API_URL.
- Prueba: `/health` debe responder version 400.27UI con supabase, google, push y admin.
