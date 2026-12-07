---
id: "local-1796682168213-139724"
tipo: "decision"
titulo: "Arnés para G-57 (Harness²) · ¿Qué cambiar?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T22:22:48.213Z"
clase: "tecnica"
criterios: ["Pruebas ocultas","Revisor a ciegas","Pruebas verdes","Fallas","Tokens"]
modificado: "2026-12-07T22:22:48.502Z"
elegido: {"camino":["local-1796682168379-97299c","local-1796682168429-bd0dd7"],"texto":"Compuesta · el arnés que escribe el compositor (G-57, Harness²) → Pasa una prueba oculta más que la base","fecha":"2026-12-07T22:22:48.496Z","motivo":"La compuesta pasa más pruebas ocultas que la base (26 contra 25 de 32), aunque el revisor prefirió la base. Es la única historia en que gana.","descartados":[{"camino":["local-1796682168216-0b9c76","local-1796682168260-cbe6b8"],"texto":"Referencia · el arnés base (G-57, Harness²) → Mide el contraste en Edge, elegida por el revisor","motivo":"Por la regla fijada antes de empezar, gana la compuesta. Pruebas ocultas: base 25, compuesta 26 de 32 (las seis fallas comunes son la forma del bloque de la integración real). El revisor a ciegas eligió la base, por consistencia interna. Por la regla fijada, gana la compuesta."},{"camino":["local-1796682168269-c19ccb","local-1796682168315-8d1007"],"texto":"Invariante · editado desde la trayectoria de la base (G-57, Harness²) → Sin un solo rechazo del aislamiento","motivo":"El juez compara solo la base y la compuesta; este candidato se probó una vez y sirvió como evidencia para el compositor."},{"camino":["local-1796682168327-9765a8","local-1796682168370-be6dd8"],"texto":"Dominio · editado desde la trayectoria de la base (G-57, Harness²) → Encuentra todo lo que sigue diciendo «no hay tablas»","motivo":"El juez compara solo la base y la compuesta; este candidato se probó una vez y sirvió como evidencia para el compositor."}]}
---

## Contexto
El piloto G-48 repetido con el método real de Harness² (ADR 0030, ampliación «El piloto otra vez, con el método real de Harness²»). G-57, «Tablas en las notas», desde el commit 279e823, k=1. La base corre primero; un editor invariante y uno de dominio leen su trayectoria y editan el arnés; un compositor lee las tres corridas y escribe un arnés nuevo, que se vuelve a correr. Cada corrida en su worktree, con el mismo modelo.

## Juez
No se usó al mejorar el arnés: las pruebas que quedaron en el commit real de la historia (32) y un revisor a ciegas, base contra compuesta. En Harness² se adopta la compuesta siempre; aquí se elige según el juez.

Pruebas ocultas: base 25, compuesta 26 de 32 (las seis fallas comunes son la forma del bloque de la integración real). El revisor a ciegas eligió la base, por consistencia interna. Por la regla fijada, gana la compuesta.
