---
id: "local-1796649551551-1bcc3d"
tipo: "opcion"
titulo: "Invariante · pruebas primero y nada de heredoc (G-56)"
padres: ["local-1796649551507-9d16d5"]
relaciones: [{"tipo":"evidencia","a":"local-1796650163441-e57306","sentido":"a_favor"},{"tipo":"lleva_a","a":"local-1796650364312-64c832"}]
metacampos: {"alcance":"invariante"}
creado: "2026-12-07T13:19:11.551Z"
modificado: "2026-12-07T13:32:44.328Z"
---

Las mismas tres reglas que en G-55:

1. Antes del código, las pruebas de cada criterio de aceptación, corridas en rojo; después, el código hasta verlas en verde.
2. Código o texto con barras invertidas, solo con la herramienta de edición o un script escrito con ella, nunca por un heredoc de la consola; después, `node --check`.
3. Texto con tildes por la API, con `fetch` de Node, nunca con `curl` de Git Bash.
