# Motor GPS

- `motor-gps.js`: busqueda real de calles, sectores y lugares de Republica Dominicana y direccion inversa del punto señalado.
- Rutas: `/api/gps/buscar?q=&lat=&lon=` y `/api/gps/direccion?lat=&lon=`.
- Ordena por coincidencia de texto, cercania al punto del usuario e importancia del lugar. Quita duplicados y guarda cache de 10 minutos.
- Usa el motor de busqueda avanzada de `06-busqueda-avanzada` y, si `python3` esta disponible, el motor Python de `07-codigo-motores` para ordenar. Si Python no esta, usa JavaScript y no se cae.
- En la UI, el buscador del GPS llama primero a este motor con la ruta relativa `api/gps/...`. Si no encuentra nada, usa el admin existente como respaldo. No se quito esa conexion.
- El mapa, el pin, Mi ubicacion y la precision siguen en `01-frontend/01-mobile/index.html`. El buscador ahora dice "Busca calle, sector, obra o coordenadas" y la busqueda local encuentra sin acentos y por palabras.
