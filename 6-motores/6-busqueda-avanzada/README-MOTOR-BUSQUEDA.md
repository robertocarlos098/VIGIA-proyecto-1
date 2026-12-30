# Motor de busqueda avanzada

- `motor-busqueda.js`: lo usa `06-motores/01-gps/motor-gps.js` en el servidor.
- Normaliza acentos y mayusculas, entiende abreviaturas como `av.` y `esq.`, busca por palabras, prefijos y errores pequenos de escritura.
- Ordena por coincidencia, cercania al punto del usuario e importancia del lugar, y quita duplicados.
- En el telefono, la busqueda local del GPS tambien quedo por palabras sin acentos y ordenada por coincidencia, para encontrar obras y lugares guardados aunque se escriba sin acento o en otro orden.
- El mismo puntaje de busqueda esta en C++, Java y Python en `06-motores/07-codigo-motores`.
