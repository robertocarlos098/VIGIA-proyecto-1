# VIGIA Mobile 400.10UI

Reorganizacion de la app-90 a app-91. Misma app, misma logica, sin quitar funciones y sin duplicar archivos. Solo se ordenaron las carpetas, se creo lo que faltaba y se subio la version a 400.10UI para que no se mezcle con la cache anterior.

## Estructura

- `01-frontend/01-mobile/` app mobile publica: `index.html`, `manifest.json`, `sw.js`, `icon-512.png`.
- `02-backend/server.js` servidor Render, sin dependencias, Node 18+.
- `03-api/worker.js` Cloudflare: sirve la app y manda `/actions`, `/api/gps/`, `/api/admin/estado` y Google al backend mobile; el resto de `/api` y `/auth` al admin existente.
- `04-configuracion/.env.example` nombres de variables, sin claves reales.
- `05-contenido/01-marca/logo-vigia.jpg` logo original preservado.
- `06-motores/` registro de motores: GPS, calculo de obra, pagos, notificaciones push y sincronizacion con admin. El motor GPS del servidor vive en `06-motores/01-gps/motor-gps.js`.
- En la raiz quedan solo `package.json`, `render.yaml`, `wrangler.toml`, `.gitignore` y este README, porque Node, Render y Cloudflare leen esos archivos en la raiz.

## Que cambio en 400.10UI

1. Carpetas renumeradas: el frontend pasa a `01-frontend/01-mobile` y el backend a `02-backend`. Se actualizaron solo las rutas que apuntan ahi en `package.json`, `render.yaml`, `wrangler.toml` y `server.js`.
2. `worker.js` pasa a `03-api/worker.js`. Sus rutas y direcciones no cambiaron.
3. Se creo `04-configuracion/.env.example` y `.gitignore` para no subir claves.
4. Se creo `01-frontend/01-mobile/icon-512.png` desde el logo, porque faltaba y lo piden el manifest, el HTML y el service worker.
5. El bloque GPS del servidor se movio a `06-motores/01-gps/motor-gps.js` y quedo como motor GPS avanzado: busca en Republica Dominicana, ordena por coincidencia y cercania, quita duplicados y usa cache. No quedo duplicado en `server.js`.
   La UI del GPS lo llama primero y deja el admin existente como respaldo si no encuentra nada. La busqueda local de obras y lugares guardados quedo sin acentos, por palabras y ordenada.
   Se agrego `06-motores/06-busqueda-avanzada/motor-busqueda.js` y el codigo de motores en `06-motores/07-codigo-motores`: C++ (`cpp/vigia_engine.cpp`), Java (`java/VigiaEngine.java`) y Python (`python/vigia_engine.py`), con las mismas operaciones y busqueda avanzada. Python apoya el ordenamiento GPS si `python3` esta en el servidor; C++ y Java son codigo fuente para donde existan esos compiladores, no se compilan en el servicio Node mobile.
6. Version subida a 400.10UI en HTML, service worker, paquete y `/health`, para que la cache vieja no se quede pegada.
7. No se rediseño la interfaz ni se tocaron bitacora, obras, ajustes ni los pagos de tarjeta y PayPal. En GPS solo cambio el texto del buscador y como busca y ordena.

## GitHub

Sube el contenido del ZIP tal cual a la raiz del repo mobile. No subas el ZIP cerrado ni una carpeta extra encima.

Si el repo todavia tiene las carpetas y archivos viejos de la estructura anterior, borralos en GitHub para que no queden duplicados: la carpeta vieja del frontend, la carpeta vieja del backend y el `worker.js` suelto de la raiz. Deja solo esta estructura nueva.

No subas llaves ni un archivo `.env` real. El `.env.example` si va, porque no lleva claves.

No toques el repo ni el servicio del admin existente por esta actualizacion.

## Render (backend mobile: vigia-proyecto-1)

- Build Command: (vacio)
- Start Command: `node 02-backend/server.js`
- Health Check Path: `/health`
- Variables: las mismas que ya tienes. No cambies sus valores por esta reorganizacion: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VIGIA_SECRET, VIGIA_ADMIN_EMAILS, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI=https://vigia-proyecto-1.onrender.com/auth/google/callback, APP_ORIGIN, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV.
- Comprobar: abrir https://vigia-proyecto-1.onrender.com/health
  Debe decir version 400.10UI, supabase:true, push:true, admin:true.

## Cloudflare

`npx wrangler deploy` desde la raiz, o conecta el repo de GitHub en Workers & Pages. El `wrangler.toml` ya apunta a `03-api/worker.js` y sirve la app desde `01-frontend/01-mobile`.

## Notificaciones de admin

1. Admin envia aviso (records.create, coleccion notificaciones, solo admin).
2. La app lo lee cada 25 segundos y al volver a primer plano: campana con contador.
3. Push con app cerrada: el usuario activa "Notificaciones push" en Ajustes (la app debe estar instalada en iPhone) y el servidor envia el push al crear el aviso.

## Conexion App <-> Admin

1. Admin existente: https://vigia-sio1.onrender.com  App/backend mobile: https://vigia-proyecto-1.onrender.com
2. Los dos servicios Render llevan EL MISMO Supabase: SUPABASE_URL y la llave secreta (SUPABASE_SERVICE_ROLE_KEY o SUPABASE_SECRET_KEY, el servidor acepta los dos nombres).
3. Los dos llevan el mismo VIGIA_SECRET y tu correo en VIGIA_ADMIN_EMAILS.
4. Comprobar: /health en los dos. En mobile debe decir version 400.10UI, supabase:true y admin:true.
5. El admin puede llamar a /actions de este servidor: CORS ya permite vigia-sio1.
6. Estado para admin (con sesion admin): GET /api/admin/estado

## Lanzamiento 400.10UI

1. GitHub: sube el contenido de este ZIP a la raiz del repo mobile, sin carpeta extra, y borra la estructura vieja duplicada si todavia aparece.
2. Render: espera el despliegue de vigia-proyecto-1 o despliega manual. No cambies variables.
3. Cloudflare: `npx wrangler deploy` desde la raiz.
4. Comprobar: /health dice version 400.10UI. Abre la app, confirma que entra, que se ven tus obras y que en Ajustes la version es 400.10UI. Si un equipo sigue mostrando la version anterior, cierra y vuelve a abrir la app instalada para que tome el service worker nuevo.
5. Pagos: no se tocaron. Antes de cobrar en vivo, confirma en Render que PAYPAL_ENV y las llaves de PayPal son las que ya tenias funcionando.
