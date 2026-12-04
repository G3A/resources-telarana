---
id: "local-1796421098902-53504d"
tipo: "nota"
titulo: "Lección · El heredoc de Git Bash pierde las barras invertidas"
padres: ["local-1796421098778-123dc3"]
metacampos: {"alcance":"invariante","estado":"pospuesta"}
creado: "2026-12-04T21:51:38.902Z"
modificado: "2026-12-04T21:51:38.922Z"
revisar: "2027-01-04"
---

## Cuándo aplica
Al insertar código o texto con barras invertidas (expresiones regulares, rutas de Windows, `\n` dentro de un texto) desde la consola.

## Lección
No se escribe por un heredoc de Git Bash, aunque vaya entre comillas: las barras llegan perdidas o convertidas. Se usa la herramienta de edición, o un script escrito con ella en un archivo, y después `node --check`.

## Evidencia
Viene de la memoria del agente. Volvió a pasar tres veces en la sesión del 2026-12-04, en la tarde (una prueba de contraste, un salto de línea en `servidor.mjs` y una ruta en el plan); no hubo corrida medida, así que sigue pospuesta.
