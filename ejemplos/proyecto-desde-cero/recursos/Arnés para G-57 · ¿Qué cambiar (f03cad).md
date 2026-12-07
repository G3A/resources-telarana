---
id: "local-1796654288604-f03cad"
tipo: "decision"
titulo: "Arnés para G-57 · ¿Qué cambiar?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T14:38:08.604Z"
clase: "tecnica"
criterios: ["Pruebas verdes","Fallas","Vueltas","Minutos","Tokens"]
modificado: "2026-12-07T14:52:00.383Z"
elegido: {"camino":["local-1796654288654-bf29a6","local-1796655120252-73f26d"],"texto":"Dominio · mapa del código para la historia (G-57) → El intérprete más correcto en los casos límite","fecha":"2026-12-07T14:52:00.373Z","motivo":"Elegida por calidad: primera en la revisión ciega y la única que cumple los ocho criterios. Frente a la referencia mejora fallas (4 → 3), minutos (3,8 → 2,9) y tokens (−20,9 %), y empeora pruebas verdes (356 → 355) y vueltas (1 → 2). No cumple el criterio de éxito de G-48. Ganó dominio, como en G-55; en G-56 ganó invariante.","descartados":[{"camino":["local-1796654288615-2626ea","local-1796655120152-215a4a"],"texto":"Referencia · el arnés base sin cambios (G-57) → Cumple casi todo, pero una barra en código rompe la tabla","motivo":"Segunda en la revisión ciega: una barra dentro de código o un «[[» suelto rompen la tabla, y un título con barras se toma por tabla. Se toman de ella pintarTabla aparte, el nombre del recuadro para lectores de pantalla y el ancho mínimo de una incrustación en una celda."},{"camino":["local-1796654288636-5616a7","local-1796655120204-981f0f"],"texto":"Invariante · pruebas primero y nada de heredoc (G-57) → La mejor probada, pero un ^id al final destruye la tabla","motivo":"Tercera en la revisión ciega: un ^id al final de la fila destruye la tabla, no se puede elegir como bloque y un paso de verificar.js falla. Se toman de ella la prueba de la búsqueda por significado, la de las tablas mal formadas y el contraste medido en la página."}]}
---

## Contexto
Tercera y última historia del piloto del paso contrastivo (G-48): G-57, «Tablas en las notas», de prioridad A. Igual que en G-55 y G-56: cada opción en su worktree, con el mismo modelo y sobre copias, con un tope de 1,5 millones de tokens. Las opciones son de las mismas tres clases, para poder comparar las tres historias.

## Opciones
- **Referencia:** el arnés base sin cambios.
- **Invariante:** las mismas tres reglas generales que en G-55 y G-56.
- **Dominio:** un mapa del código de Telaraña para esta historia.

## Elección
Se elige después de comparar los tres resultados contra la definición de «hecho», con un revisor que no sabe qué opción produjo cada uno. Con esta historia se evalúa el criterio de éxito de G-48.
