---
id: "local-1796241533208-9f1dca"
tipo: "nota"
titulo: "HU-03 · Organizar en temas anidados"
padres: ["local-1796241532985-d377bf"]
metacampos: {"prioridad":"Must","estado":"hecha","puntos":5,"iteracion":2}
creado: "2026-12-02T19:58:53.208Z"
---

**Como** usuario, **quiero** agrupar recursos en temas y subtemas, **para** encontrar todo lo de un asunto junto.

## Criterios de aceptación
1. *Dado* un recurso, *cuando* lo agrego a dos temas, *entonces* aparece en ambos sin copiarse.
2. *Dado* un tema con subtemas, *cuando* veo su número, *entonces* cuenta una vez cada recurso suyo y de sus subtemas.
3. *Dado* que intento anidar un tema dentro de su propio subtema, *cuando* guardo, *entonces* se rechaza por ciclo.
