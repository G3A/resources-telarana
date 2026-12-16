---
id: "local-1797456519874-f4108b"
tipo: "opcion"
titulo: "Un repositorio privado aparte, guardado a mano"
padres: ["local-1797456519869-e9ea83"]
relaciones: [{"tipo":"lleva_a","a":"local-1797456519878-8b78db"}]
metacampos: {}
creado: "2026-12-16T21:28:39.874Z"
modificado: "2026-12-16T21:28:39.885Z"
---

`datos/` tiene su propio repositorio git privado, y `guardar-datos.mjs` (o `scripts\guardar-datos.cmd`) hace el commit y la subida cuando el usuario lo pide. Se niega si la carpeta no tiene repositorio propio o si su remoto es el del código.
