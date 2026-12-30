# 04-configuracion

- `.env.example`: nombres de todas las variables que lee `02-backend/server.js`, sin claves reales.
- Los valores reales van en Render, en el servicio mobile existente `vigia-proyecto-1`. No van en el codigo ni en GitHub.
- `package.json`, `render.yaml` y `wrangler.toml` quedan en la raiz porque Node, Render y Cloudflare los leen ahi. No estan duplicados en esta carpeta.
- Conexion con el admin existente: este backend y el admin `vigia-sio1` deben llevar el mismo `SUPABASE_URL`, la misma llave secreta de Supabase, el mismo `VIGIA_SECRET` y tu correo en `VIGIA_ADMIN_EMAILS`.
- Pagos: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` y `PAYPAL_ENV` se quedan como estan en Render. No se cambiaron.
