# Motor de calculo

- `motor-calculo.js`: motor real del servidor. Lo llama `POST /api/motores/calc` con sesion y `GET /api/motores/estado` dice sus operaciones.
- Operaciones: distancia GPS, cubicacion, presupuesto, penalidad, avance, rendimiento y busqueda avanzada.
- En la app, `VigiaEngine.calc` intenta primero este motor, luego el admin existente (`api/engine/calc`) y al final el calculo local del telefono. Si uno falla, sigue el otro, no se cae.
- Codigo del mismo motor en C++, Java y Python: `06-motores/07-codigo-motores`, con las mismas operaciones y el mismo contrato JSON.
