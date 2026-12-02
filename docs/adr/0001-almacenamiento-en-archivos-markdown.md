# ADR 0001 · Almacenamiento en archivos Markdown

- **Estado:** Aceptada
- **Fecha:** 2026-12-01

## Contexto

La aplicación tiene un solo usuario y maneja cientos de recursos (734 tras la primera importación). Se evaluó PostgreSQL contra una carpeta de archivos.

## Decisión

Cada recurso es un archivo `.md` en `datos/recursos/`: los datos van en un encabezado YAML (cada valor escrito como JSON de una línea) y las notas en el cuerpo. Las imágenes van en `datos/imagenes/`, nombradas por su hash. El servidor arma el índice y el grafo en memoria al arrancar; los archivos son la única fuente de verdad.

## Consecuencias

- Se editan con cualquier editor, se versionan con git y no hay servidor de base de datos que instalar ni respaldar.
- No hay transacciones ni concurrencia. Cada escritura es atómica por archivo (temporal + renombrado), pero un cambio que toca varios archivos puede quedar a medias.
- Los cambios hechos por fuera de la aplicación exigen recargar el índice (botón «Recargar datos»).
- Lo que no es un recurso (estado de sincronización, mensajes originales, papelera) vive en archivos y carpetas con prefijo `_`.
- Si el volumen pasa de decenas de miles de archivos habrá que agregar un índice en caché; el formato no cambiaría.
