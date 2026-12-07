---
id: "local-1796654288636-5616a7"
tipo: "opcion"
titulo: "Invariante · pruebas primero y nada de heredoc (G-57)"
padres: ["local-1796654288604-f03cad"]
relaciones: [{"tipo":"evidencia","a":"local-1796654888437-526126","sentido":"en_contra"},{"tipo":"lleva_a","a":"local-1796655120204-981f0f"}]
metacampos: {"alcance":"invariante"}
creado: "2026-12-07T14:38:08.636Z"
modificado: "2026-12-07T14:52:00.308Z"
descartada: {"motivo":"Tercera en la revisión ciega: un ^id al final de la fila destruye la tabla, no se puede elegir como bloque y un paso de verificar.js falla. Se toman de ella la prueba de la búsqueda por significado, la de las tablas mal formadas y el contraste medido en la página.","fecha":"2026-12-07T14:52:00.301Z"}
---

Las mismas tres reglas que en G-55 y G-56:

1. Antes del código, las pruebas de cada criterio de aceptación, corridas en rojo; después, el código hasta verlas en verde.
2. Código o texto con barras invertidas, solo con la herramienta de edición o un script escrito con ella, nunca por un heredoc de la consola; después, `node --check`.
3. Texto con tildes por la API, con `fetch` de Node, nunca con `curl` de Git Bash.
