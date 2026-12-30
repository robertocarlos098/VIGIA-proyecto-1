# 3-api

Contrato de conexion existente. No duplica codigo.

- GET /health: estado del backend y de Supabase.
- POST /actions: login, registro, registros por usuario, link de cliente, planes y avisos de la app movil.
- GET /api/gps/buscar?q=: busqueda de direcciones.
- GET /api/gps/direccion?lat=&lon=: direccion desde coordenadas.
- /api/* y /auth/*: rutas del admin existente cuando se entra por Cloudflare.

El admin no esta creado en este proyecto. Ya existe y se conecta por estas rutas y por Supabase.
