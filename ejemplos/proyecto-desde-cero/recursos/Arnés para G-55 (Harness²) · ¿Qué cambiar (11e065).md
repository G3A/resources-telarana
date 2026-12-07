---
id: "local-1796682167550-11e065"
tipo: "decision"
titulo: "Arnés para G-55 (Harness²) · ¿Qué cambiar?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T22:22:47.550Z"
clase: "tecnica"
criterios: ["Pruebas ocultas","Revisor a ciegas","Pruebas verdes","Fallas","Tokens"]
modificado: "2026-12-07T22:22:47.897Z"
elegido: {"camino":["local-1796682167563-9707ad","local-1796682167619-b78863"],"texto":"Referencia · el arnés base (G-55, Harness²) → Entrega completa, elegida por el revisor","fecha":"2026-12-07T22:22:47.891Z","motivo":"Pruebas ocultas: 0 de 12 en las cuatro entregas, porque todas fallan al importar nombres internos de `respaldo.mjs` (empate). El revisor a ciegas eligió la base, por conformidad. Harness² habría adoptado la compuesta igual; su arnés quedó en la biblioteca del experimento.","descartados":[{"camino":["local-1796682167633-7758a4","local-1796682167681-9b0e5b"],"texto":"Invariante · editado desde la trayectoria de la base (G-55, Harness²) → Entrega completa con menos pruebas","motivo":"El juez compara solo la base y la compuesta; este candidato se probó una vez y sirvió como evidencia para el compositor."},{"camino":["local-1796682167692-25a6f8","local-1796682167741-a12cc4"],"texto":"Dominio · editado desde la trayectoria de la base (G-55, Harness²) → Sigue la letra del criterio 1 y deja el riesgo escrito","motivo":"El juez compara solo la base y la compuesta; este candidato se probó una vez y sirvió como evidencia para el compositor."},{"camino":["local-1796682167755-5b5292","local-1796682167821-4ffb98"],"texto":"Compuesta · el arnés que escribe el compositor (G-55, Harness²) → Nombra su desvío, pero cambia conductas que no se pidieron","motivo":"El juez prefirió la base. Pruebas ocultas: 0 de 12 en las cuatro entregas, porque todas fallan al importar nombres internos de `respaldo.mjs` (empate). El revisor a ciegas eligió la base, por conformidad."}]}
---

## Contexto
El piloto G-48 repetido con el método real de Harness² (ADR 0030, ampliación «El piloto otra vez, con el método real de Harness²»). G-55, «Respaldo automático de lo que se cambia desde la interfaz», desde el commit a8cc3dc, k=1. La base corre primero; un editor invariante y uno de dominio leen su trayectoria y editan el arnés; un compositor lee las tres corridas y escribe un arnés nuevo, que se vuelve a correr. Cada corrida en su worktree, con el mismo modelo.

## Juez
No se usó al mejorar el arnés: las pruebas que quedaron en el commit real de la historia (12) y un revisor a ciegas, base contra compuesta. En Harness² se adopta la compuesta siempre; aquí se elige según el juez.

Pruebas ocultas: 0 de 12 en las cuatro entregas, porque todas fallan al importar nombres internos de `respaldo.mjs` (empate). El revisor a ciegas eligió la base, por conformidad.
