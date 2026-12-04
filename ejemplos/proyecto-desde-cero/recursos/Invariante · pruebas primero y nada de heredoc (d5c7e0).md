---
id: "local-1796422858139-d5c7e0"
tipo: "opcion"
titulo: "Invariante · pruebas primero y nada de heredoc"
padres: ["local-1796422858118-9c6f50"]
relaciones: [{"tipo":"evidencia","a":"local-1796423767411-9bc627","sentido":"en_contra"},{"tipo":"lleva_a","a":"local-1796424019631-2da62e"}]
metacampos: {"alcance":"invariante"}
creado: "2026-12-04T22:20:58.139Z"
modificado: "2026-12-04T22:40:19.653Z"
descartada: {"motivo":"Más fallas y más minutos que la de dominio; segunda en la revisión ciega. Sus reglas de consola no se usaron en esta historia, así que no dan evidencia a las lecciones pospuestas.","fecha":"2026-12-04T22:40:19.653Z"}
---

Al arnés base se suman tres reglas contra vicios generales, que no dependen de Telaraña:

1. Antes del código, las pruebas de cada criterio de aceptación, corridas en rojo; después, el código hasta verlas en verde.
2. Código o texto con barras invertidas, solo con la herramienta de edición o un script escrito con ella, nunca por un heredoc de la consola; después, `node --check`.
3. Texto con tildes por la API, con `fetch` de Node, nunca con `curl` de Git Bash.

Las reglas 2 y 3 son las lecciones pospuestas de «Biblioteca»: esta corrida puede darles su primera evidencia.
