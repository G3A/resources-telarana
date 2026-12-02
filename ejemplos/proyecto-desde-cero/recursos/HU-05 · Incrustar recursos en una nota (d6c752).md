---
id: "local-1796241533222-d6c752"
tipo: "nota"
titulo: "HU-05 · Incrustar recursos en una nota"
padres: ["local-1796241532985-d377bf"]
metacampos: {"prioridad":"Should","estado":"hecha","puntos":8,"iteracion":2}
creado: "2026-12-02T19:58:53.222Z"
---

**Como** usuario, **quiero** mostrar dentro de una nota otro recurso o una parte de él, **para** armar resúmenes sin copiar y pegar.

## Criterios de aceptación
1. *Dado* `![[id#Encabezado]]`, *cuando* veo la nota, *entonces* aparece solo esa sección del original.
2. *Dado* que el original cambia, *cuando* vuelvo a abrir la nota, *entonces* veo el cambio.
3. *Dado* una incrustación circular, *cuando* veo la nota, *entonces* aparece un aviso y el resto de la nota se ve igual.
