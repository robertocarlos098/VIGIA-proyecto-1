# VIGIA - Proyecto 1 - Enterprise multinivel

Orden del proyecto:

1. 1-frontend: app movil existente. El admin existente no se crea ni se duplica aqui.
2. 2-backend: servidor existente de conexion con Supabase.
3. 3-api: contrato de rutas, sin codigo duplicado.
4. 4-keys-env: nombres de variables, sin llaves reales.
5. 5-content: SQL de Supabase y documento de conexion.

## GitHub
Subir el contenido de este ZIP a la raiz del repositorio. No crear carpeta dentro de carpeta.

## Render
Crear Web Service desde el repositorio. Render lee render.yaml.
Start command: node 2-backend/server.js
Variables: las de 4-keys-env/.env.example, con valores reales solo en Render.
Revision: abrir /health.

## Cloudflare
Publicar solo el contenido de 1-frontend/1-mobile.
La conexion con el backend y el admin existentes va en _worker.js y _redirects.

## Supabase
Ejecutar 5-content/supabase.sql una sola vez si las tablas moviles no existen.
