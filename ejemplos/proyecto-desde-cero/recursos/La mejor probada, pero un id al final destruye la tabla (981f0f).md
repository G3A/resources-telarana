---
id: "local-1796655120204-981f0f"
tipo: "consecuencia"
titulo: "La mejor probada, pero un ^id al final destruye la tabla"
padres: ["local-1796654288604-f03cad"]
metacampos: {}
creado: "2026-12-07T14:52:00.204Z"
modificado: "2026-12-07T14:52:00.212Z"
---

Tercera en la revisión ciega: cumple los criterios 1 a 4, 6 y 8, y el 5 y el 7 a medias. Un `^id` al final de la última fila suma una columna y la tabla pasa a texto; el autocompletado no ofrece tablas, y un paso de `verificar.js` falla en modo estricto. Sus pruebas son las mejores: la búsqueda por significado con vectores falsos y el contraste medido en los dos temas.
