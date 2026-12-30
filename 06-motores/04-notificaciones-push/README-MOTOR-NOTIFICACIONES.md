# Motor de notificaciones

- `motor-notificaciones.js`: Web Push real sin dependencias, extraido de `server.js` sin cambiar su logica. Cifra el aviso, firma VAPID y lo envia aunque la app este cerrada.
- Se dispara cuando administracion crea una notificacion. Las suscripciones de cada equipo viven en Supabase, coleccion `push`, con `push.subscribe` y `push.unsubscribe`.
- Necesita `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` en el servidor. Sin esas llaves no envia nada y `/api/motores/estado` y `/health` lo dicen en `push` / `notificaciones.configurado`. No finge el envio.
- Si un equipo ya no existe (404 o 410), borra su suscripcion para no seguir intentando.
- La parte del telefono sigue en `01-frontend/01-mobile/sw.js` y en el `index.html`.
