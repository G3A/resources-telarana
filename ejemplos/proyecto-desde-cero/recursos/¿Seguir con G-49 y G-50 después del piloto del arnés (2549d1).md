---
id: "local-1796657024245-2549d1"
tipo: "decision"
titulo: "¿Seguir con G-49 y G-50 después del piloto del arnés?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T15:23:44.245Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-07T15:23:44.316Z"
elegido: {"camino":["local-1796657024255-2fce86","local-1796657024262-d5d6ae"],"texto":"Descartar G-49 y G-50 → El arnés base queda como está y el piloto se cierra","fecha":"2026-12-07T15:23:44.311Z","motivo":"Lo fija el criterio de éxito de G-48, acordado antes del piloto: cero de tres historias lo cumplen. Ganó dominio en G-55 y G-57 e invariante en G-56; no hay una lección que se repita, y las métricas de una sola corrida son demasiado ruidosas para sostener una.","descartados":[{"camino":["local-1796657024258-38d3da","local-1796657024276-c237f8"],"texto":"Seguir con G-49 y G-50 → Más código sobre una mejora que no se pudo medir","motivo":"El piloto no cumplió su criterio de éxito en ninguna de las tres historias (cero de tres, se pedían dos)."}]}
---

## Contexto
El piloto G-48 corrió el paso contrastivo en tres historias: G-55, G-56 y G-57. Cada una tuvo tres variantes del arnés (referencia, invariante y dominio), con el mismo modelo, y un revisor a ciegas eligió una. Criterio de éxito, fijado antes de empezar: en dos de tres historias, el camino elegido mejora tres criterios sin empeorar ninguno. Si no se cumple, G-49 (la salud del vault exige evidencia) y G-50 (promover lecciones al arnés base) se descartan con una decisión que diga por qué. Es esta.

## Resultado
| Historia | Elegida | Mejora frente a la referencia | Empeora |
|---|---|---|---|
| G-55 | dominio | fallas, minutos, tokens | pruebas verdes |
| G-56 | invariante | pruebas verdes, tokens | fallas, vueltas, minutos |
| G-57 | dominio | fallas, minutos, tokens | pruebas verdes, vueltas |

Ninguna de las tres cumple: cero de tres.

## Lo que se aprendió
- Ganó dominio en dos historias e invariante en una. El arnés que gana depende de la historia, y no hay una lección que se repita en las tres.
- Los números no siguieron a la calidad: en G-56 la variante más rápida y con menos fallas fue la peor de la revisión ciega.
- Las métricas son ruidosas para comparar una sola corrida. «Pruebas verdes» cuenta cuántas pruebas escribió cada variante, no si cubren más; «minutos» premia correr un archivo de pruebas antes que la suite, y castiga escribir las pruebas primero. Con una corrida por variante, una diferencia de una prueba o de un minuto no dice nada.
- Lo que sí sirvió fue el paso contrastivo mismo: tres soluciones y un revisor a ciegas dieron, en las tres historias, una integración mejor que cualquiera de las variantes sola.
