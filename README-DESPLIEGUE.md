# VIGIA Mobile 400.06UI

## Estructura
- `1-frontend/1-mobile/` app mobile (index.html, manifest.json, sw.js, icon-512.png)
- `2-backend/server.js` servidor Render (sin dependencias, Node 18+)
- `worker.js` + `wrangler.toml` Cloudflare: sirve la app y manda /actions, /api/gps y Google al backend mobile; el resto de /api y /auth al admin.

## GitHub
Sube el contenido del ZIP tal cual a la raiz del repo. No subas llaves ni .env.

## Render (backend mobile: vigia-proyecto-1)
- Build Command: (vacio)
- Start Command: `node 2-backend/server.js`
- Health Check Path: `/health`
- Variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VIGIA_SECRET,
  VIGIA_ADMIN_EMAILS (tu correo admin), GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI=https://vigia-proyecto-1.onrender.com/auth/google/callback,
  APP_ORIGIN (dominio Cloudflare), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
  VAPID_SUBJECT, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV.
- Comprobar: abrir https://vigia-proyecto-1.onrender.com/health
  Debe decir supabase:true, push:true, admin:true.

## Cloudflare
`npx wrangler deploy` con este wrangler.toml, o conecta el repo de GitHub en
Workers & Pages. La app queda servida desde 1-frontend/1-mobile.

## Notificaciones de admin
1. Admin envia aviso (records.create, coleccion notificaciones, solo admin).
2. La app lo lee cada 25 segundos y al volver a primer plano: campana con contador.
3. Push con app cerrada: el usuario activa "Notificaciones push" en Ajustes
   (la app debe estar instalada en iPhone) y el servidor envia el push al crear el aviso.

## Conexion App <-> Admin (400.06UI)
1. Admin: https://vigia-sio1.onrender.com  App/backend mobile: https://vigia-proyecto-1.onrender.com
2. Los dos servicios Render llevan EL MISMO Supabase: SUPABASE_URL y la llave secreta
   (SUPABASE_SERVICE_ROLE_KEY o SUPABASE_SECRET_KEY, el servidor acepta los dos nombres).
3. Los dos llevan el mismo VIGIA_SECRET y tu correo en VIGIA_ADMIN_EMAILS.
4. Comprobar: /health en los dos. Debe decir supabase:true y admin:true.
5. El admin puede llamar a /actions de este servidor: CORS ya permite vigia-sio1.
6. Estado para admin (con sesion admin): GET /api/admin/estado

## Lanzamiento 400.06UI
1. GitHub: sube el contenido de este ZIP a la raiz del repo (sin carpeta extra).
2. Render: Blueprint con render.yaml o servicio web manual. Build vacio,
   Start `node 2-backend/server.js`, Health `/health`. Pon las variables de
   render.yaml; APP_ORIGIN es tu dominio de Cloudflare.
3. Cloudflare: `npx wrangler deploy` desde la raiz. Sirve la app y manda
   /actions, GPS y Google al backend mobile; /api y /auth restantes al admin.
4. Comprobar: /health dice version 400.06UI, supabase:true, push:true,
   admin:true. En cada equipo (telefono, tablet, PC, Mac) activa el
   interruptor azul de Notificaciones push una vez: cada equipo se registra
   por separado y ya no se pisan entre si.
5. Correcciones: obra archivada o eliminada ya no reaparece (la cola offline
   sube antes de cargar y un guardado viejo no recrea la obra borrada);
   Mi cuenta e Informacion limpias, administracion y motores siguen
   trabajando por dentro y desde el admin.
