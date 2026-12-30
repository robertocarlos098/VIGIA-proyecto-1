# Sincronizacion con el admin existente

- Admin existente: `https://vigia-sio1.onrender.com`. No se creo otro.
- Backend mobile: `https://vigia-proyecto-1.onrender.com`.
- `03-api/worker.js` reparte las rutas entre mobile y admin.
- `02-backend/server.js` permite CORS del admin y expone `GET /api/admin/estado` solo con sesion admin.
- Los dos servicios deben compartir Supabase, `VIGIA_SECRET` y `VIGIA_ADMIN_EMAILS`.
