---
id: "local-1796424019631-2da62e"
tipo: "consecuencia"
titulo: "Pruebas primero, pero un --restaurar débil"
padres: ["local-1796422858118-9c6f50"]
metacampos: {}
creado: "2026-12-04T22:40:19.631Z"
modificado: "2026-12-04T22:40:19.635Z"
---

Las 15 pruebas nuevas estuvieron primero en rojo, como pedía su regla, y fue la que más pruebas dejó (338). Dos fallas de herramienta. El revisor la puso segunda: el borrado más seguro, pero `--restaurar` puede escribir en `datos/` y no hay paso en Edge para la falla.
