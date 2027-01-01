# 02-backend

- `server.js`: backend real de la movil, Node sin dependencias, el mismo que ya funcionaba en Render.
- Sirve el frontend desde `../01-frontend/publica`.
- Atiende `/health`, `/actions`, `/auth/providers`, `/auth/google`, `/auth/google/callback`, `/api/admin/estado` y `/api/gps/`.
- Google, login, sesiones, push y pagos `planes.checkout` / `planes.capture` intactos; llaves solo por variables de entorno.
- No es un admin nuevo ni un proxy a sio1. Se comunica con el admin de vigia-sio1 por Supabase compartido, `VIGIA_SECRET`, CORS para `vigia-sio1.onrender.com` y `/api/admin/estado`.
