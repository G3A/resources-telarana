---
id: "local-1796682167906-354dc5"
tipo: "decision"
titulo: "Arnés para G-56 (Harness²) · ¿Qué cambiar?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T22:22:47.906Z"
clase: "tecnica"
criterios: ["Pruebas ocultas","Revisor a ciegas","Pruebas verdes","Fallas","Tokens"]
modificado: "2026-12-07T22:22:48.203Z"
elegido: {"camino":["local-1796682167909-48fd2f","local-1796682167962-309f03"],"texto":"Referencia · el arnés base (G-56, Harness²) → Entrega completa con menos código, elegida por el revisor","fecha":"2026-12-07T22:22:48.198Z","motivo":"Pruebas ocultas: base 9, compuesta 7 de 12. La compuesta falla 5 por el texto exacto de la descripción en el historial; la base falla 2 por texto y 1 por conducta (no se niega con 409). El revisor a ciegas eligió la base, por conformidad. Harness² habría adoptado la compuesta igual; su arnés quedó en la biblioteca del experimento.","descartados":[{"camino":["local-1796682167975-2ddf88","local-1796682168022-12e747"],"texto":"Invariante · editado desde la trayectoria de la base (G-56, Harness²) → Entrega completa y más corta","motivo":"El juez compara solo la base y la compuesta; este candidato se probó una vez y sirvió como evidencia para el compositor."},{"camino":["local-1796682168032-4846e5","local-1796682168080-7f642e"],"texto":"Dominio · editado desde la trayectoria de la base (G-56, Harness²) → Se niega a deshacer lo que rompería una regla","motivo":"El juez compara solo la base y la compuesta; este candidato se probó una vez y sirvió como evidencia para el compositor."},{"camino":["local-1796682168091-3b19bb","local-1796682168139-6ce68a"],"texto":"Compuesta · el arnés que escribe el compositor (G-56, Harness²) → La más protegida, castigada por hacer más de lo pedido","motivo":"El juez prefirió la base. Pruebas ocultas: base 9, compuesta 7 de 12. La compuesta falla 5 por el texto exacto de la descripción en el historial; la base falla 2 por texto y 1 por conducta (no se niega con 409). El revisor a ciegas eligió la base, por conformidad."}]}
---

## Contexto
El piloto G-48 repetido con el método real de Harness² (ADR 0030, ampliación «El piloto otra vez, con el método real de Harness²»). G-56, ««Deshacer» en Futuros y en las relaciones», desde el commit 3c84d34, k=1. La base corre primero; un editor invariante y uno de dominio leen su trayectoria y editan el arnés; un compositor lee las tres corridas y escribe un arnés nuevo, que se vuelve a correr. Cada corrida en su worktree, con el mismo modelo.

## Juez
No se usó al mejorar el arnés: las pruebas que quedaron en el commit real de la historia (12) y un revisor a ciegas, base contra compuesta. En Harness² se adopta la compuesta siempre; aquí se elige según el juez.

Pruebas ocultas: base 9, compuesta 7 de 12. La compuesta falla 5 por el texto exacto de la descripción en el historial; la base falla 2 por texto y 1 por conducta (no se niega con 409). El revisor a ciegas eligió la base, por conformidad.
