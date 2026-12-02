---
id: "local-1796241533283-a5eddd"
tipo: "decision"
titulo: "ADR 0012 · ¿Cómo guardar los caminos de una decisión?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-02T19:58:53.283Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
elegido: {"camino":["local-1796241533600-02466b","local-1796241533612-f72a36","local-1796241533617-9de72a"],"texto":"Cada etapa guarda sus relaciones salientes → Los futuros se calculan, no se guardan → Hay que recorrer todos los recursos para saber qué llega a una etapa","fecha":"2026-12-02T19:58:53.639Z","motivo":"Un solo lugar de verdad por relación; recorrer menos de mil recursos es instantáneo.","descartados":[{"camino":["local-1796241533606-603d17","local-1796241533623-b65fe7"],"texto":"La decisión guarda cada futuro completo → Una etapa compartida se copia en cada futuro","motivo":"Dos copias de la misma etapa terminan diciendo cosas distintas."}]}
---

## Contexto
Hay que representar decisiones con caminos que se ramifican y comparten etapas, sin base de datos.

![[local-1796241533229-ea8f37|HU-06]]

## Decisión
Cada etapa guarda sus relaciones salientes (`lleva_a`, `evidencia`, `abre`). Los futuros se calculan, no se guardan.

## Consecuencias
- (+) Un solo lugar de verdad por relación.
- (−) Hay que recorrer todos los recursos para saber qué llega a una etapa.
