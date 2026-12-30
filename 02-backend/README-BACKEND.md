# 02-backend

- `server.js`: servidor Node sin dependencias que ya funcionaba en Render.
- Sirve el frontend desde `../01-frontend/01-mobile`.
- Atiende `/health`, `/actions`, `/auth/google`, `/api/admin/estado` y `/api/gps/` usando el motor de `../06-motores/01-gps/motor-gps.js`.
- Pagos intactos: acciones `planes.checkout` y `planes.capture` con PayPal/tarjeta, llaves solo por variables de entorno.
- No es un admin nuevo. Se comunica con el admin existente por Supabase compartido, `VIGIA_SECRET`, CORS para `vigia-sio1.onrender.com` y `/api/admin/estado`.
