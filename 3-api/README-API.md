# 03-api

- `worker.js`: puerta de entrada en Cloudflare, misma logica de rutas que ya tenia.
- Van al backend mobile `vigia-proyecto-1.onrender.com`: `/actions`, `/api/gps/`, `/api/admin/estado`, `/auth/providers`, `/auth/google` y `/auth/google/callback`.
- Van al admin existente `vigia-sio1.onrender.com`: el resto de `/api/` y `/auth/`.
- Todo lo demas se sirve desde los assets de `01-frontend/01-mobile`, segun `wrangler.toml` en la raiz.
- No se creo un admin nuevo y no se cambiaron esas direcciones.
