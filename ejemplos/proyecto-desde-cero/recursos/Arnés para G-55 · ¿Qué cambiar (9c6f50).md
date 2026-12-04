---
id: "local-1796422858118-9c6f50"
tipo: "decision"
titulo: "Arnés para G-55 · ¿Qué cambiar?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-04T22:20:58.118Z"
clase: "tecnica"
criterios: ["Pruebas verdes","Fallas","Vueltas","Minutos","Tokens"]
modificado: "2026-12-04T22:40:19.670Z"
elegido: {"camino":["local-1796422858154-4f9762","local-1796424019620-93400f"],"texto":"Dominio · mapa del código para la historia → Sin fallas y la mejor de la revisión ciega","fecha":"2026-12-04T22:40:19.669Z","motivo":"Mejor en fallas (0 contra 1), minutos (5,8 contra 7,7) y tokens (casi empate, −0,9 %), y la primera de la revisión ciega. Empeora en «Pruebas verdes» (332 contra 334): esa cifra cuenta cuántas pruebas se escribieron, no si pasaron. Al pie de la letra, G-55 no cumple el criterio de éxito de G-48 («sin empeorar ninguno»). Se integra su código, con los arreglos que pidió el revisor.","descartados":[{"camino":["local-1796422858122-3f2865","local-1796424019640-394cfd"],"texto":"Referencia · el arnés base sin cambios → La última de la revisión ciega","motivo":"Peor en fallas, minutos y tokens que la de dominio, y la última de la revisión ciega."},{"camino":["local-1796422858139-d5c7e0","local-1796424019631-2da62e"],"texto":"Invariante · pruebas primero y nada de heredoc → Pruebas primero, pero un --restaurar débil","motivo":"Más fallas y más minutos que la de dominio; segunda en la revisión ciega. Sus reglas de consola no se usaron en esta historia, así que no dan evidencia a las lecciones pospuestas."}]}
---

## Contexto
Primera historia del piloto del paso contrastivo (G-48): G-55, respaldo automático de lo que se cambia desde la interfaz, de prioridad A. Cada opción se construye en su propio worktree, con el mismo modelo y sobre copias, nunca sobre `datos/`, con un tope de 1,5 millones de tokens.

## Opciones
- **Referencia:** el arnés base sin cambios.
- **Invariante:** reglas contra vicios generales del agente.
- **Dominio:** un mapa del código de Telaraña para esta historia.

## Elección
Se elige después de comparar los tres resultados contra la definición de «hecho», con un revisor que no sabe qué opción produjo cada uno.
