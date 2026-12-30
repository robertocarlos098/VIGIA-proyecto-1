# Codigo de motores C++, Java y Python

Los tres archivos hacen las mismas operaciones que el motor JavaScript del telefono, con el mismo contrato: operacion y parametros `clave=valor`, respuesta JSON en una linea.

- `cpp/vigia_engine.cpp`: compilar con `g++ -std=c++17 -O2 vigia_engine.cpp -o vigia_engine`.
- `java/VigiaEngine.java`: compilar con `javac VigiaEngine.java` y correr con `java VigiaEngine ...`.
- `python/vigia_engine.py`: correr con `python3 vigia_engine.py ...`. Este si lo llama el motor GPS del servidor para ordenar resultados cuando `python3` esta disponible; si no esta, el servidor usa el puntaje JavaScript y no se cae.

Operaciones: `ping`, `distancia_gps`, `cubicacion`, `presupuesto`, `penalidad`, `avance`, `rendimiento` y `buscar`.

Ejemplo de busqueda avanzada:

`python3 vigia_engine.py buscar q="los mina" texto="Los Mina, Santo Domingo Este" texto="La Romana"`

C++ y Java quedan como codigo fuente del motor para el servidor de motores/admin donde existan esos compiladores. No se compilan dentro del servicio Node mobile de Render, y por eso no se promete que corran ahi. El GPS que usa el usuario corre con JavaScript en el servidor mobile y Python como apoyo de ordenamiento.
