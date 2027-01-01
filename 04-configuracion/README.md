# 04-configuracion

La unica plantilla de variables es `/.env.example` en la raiz. En Render se cargan en **Environment** del servicio **vigia-proyecto-1**, nunca en el codigo ni en GitHub.

| Variable | Para que |
| --- | --- |
| SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY | Base de datos y fotos |
| VIGIA_SECRET | Sesiones |
| VIGIA_ADMIN_EMAILS | Administradores |
| GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET | Entrar con Google |
| GOOGLE_REDIRECT_URI | Regreso de Google a vigia-proyecto-1 |
| PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET / PAYPAL_ENV | Pagos PayPal y tarjeta |
| VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT | Push |

No se necesita ADMIN_API_URL.
