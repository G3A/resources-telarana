---
id: "local-1797456519943-de3c99"
tipo: "opcion"
titulo: "El servidor sube después de cada respaldo"
padres: ["local-1797456519869-e9ea83"]
relaciones: [{"tipo":"lleva_a","a":"local-1797456519945-f6cf57"}]
metacampos: {}
creado: "2026-12-16T21:28:39.943Z"
modificado: "2026-12-16T21:28:39.958Z"
descartada: {"motivo":"Pide git y un token de GitHub dentro del contenedor, contra la imagen solo con el código del ADR 0029.","fecha":"2026-12-16T21:28:39.955Z"}
---

Después del respaldo automático del día, el servidor hace commit y `git push`.
