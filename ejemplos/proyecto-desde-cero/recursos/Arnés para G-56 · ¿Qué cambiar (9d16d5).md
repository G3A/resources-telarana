---
id: "local-1796649551507-9d16d5"
tipo: "decision"
titulo: "Arnés para G-56 · ¿Qué cambiar?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T13:19:11.507Z"
clase: "tecnica"
criterios: ["Pruebas verdes","Fallas","Vueltas","Minutos","Tokens"]
modificado: "2026-12-07T13:32:44.409Z"
elegido: {"camino":["local-1796649551551-1bcc3d","local-1796650364312-64c832"],"texto":"Invariante · pruebas primero y nada de heredoc (G-56) → La única que no deja Futuros incoherente","fecha":"2026-12-07T13:32:44.408Z","motivo":"Elegida por calidad: es la única que cumple por completo el criterio 3, porque no deja Futuros incoherente. Frente a la referencia mejora tokens (−1,6 %) y pruebas verdes (+2) y empeora fallas, vueltas y minutos. No cumple el criterio de éxito de G-48. En G-55 ganó dominio y aquí invariante: el arnés que gana depende de la historia, y los números no siguieron a la calidad.","descartados":[{"camino":["local-1796649551517-b0bcb1","local-1796650364351-7191b7"],"texto":"Referencia · el arnés base sin cambios (G-56) → Correcta y mínima, con menos cobertura","motivo":"La última de la revisión ciega: deja Futuros incoherente al deshacer y prueba menos."},{"camino":["local-1796649551583-20dae5","local-1796650364335-3323ca"],"texto":"Dominio · mapa del código para la historia (G-56) → La más limpia, pero deja pasar estados incoherentes","motivo":"Segunda en la revisión ciega: deja Futuros incoherente al deshacer. Se toman de ella dos pasos de verificar.js y no anotar una relación sin cambios."}]}
---

## Contexto
Segunda historia del piloto del paso contrastivo (G-48): G-56, «Deshacer» en Futuros y en las relaciones, de prioridad A. Igual que en G-55: cada opción en su worktree, con el mismo modelo y sobre copias, con un tope de 1,5 millones de tokens. Las opciones son de las mismas tres clases que en G-55, para poder comparar las historias.

## Opciones
- **Referencia:** el arnés base sin cambios.
- **Invariante:** las mismas tres reglas generales que en G-55.
- **Dominio:** un mapa del código de Telaraña para esta historia.

## Elección
Se elige después de comparar los tres resultados contra la definición de «hecho», con un revisor que no sabe qué opción produjo cada uno.
