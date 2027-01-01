# 04-configuracion

La unica plantilla de variables es `/.env.example` en la raiz (no se duplica aqui).
En Render se cargan en **Environment**, nunca en el codigo ni en GitHub.

| Variable | Donde va | Para que |
| --- | --- | --- |
| ADMIN_API_URL | Este servicio | Tu admin/backend actual. Todo `actions`, `auth/` y `api/` va ahi |
| ADMIN_API_URL_FALLBACK | Este servicio | Solo respaldo de lecturas GET |
| SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY | Solo tu admin actual | Base de datos y fotos |
| VIGIA_SECRET | Solo tu admin actual | Sesiones |
| GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET | Solo tu admin actual | Entrar con Google |
| PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET | Solo tu admin actual | Pagos PayPal y tarjeta, sin tocar |

Si tu admin principal es vigia-sio1 y no vigia-proyecto-1, cambia solo ADMIN_API_URL.
