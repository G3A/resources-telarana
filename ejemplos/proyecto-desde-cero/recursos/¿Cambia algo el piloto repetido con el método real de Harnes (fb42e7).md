---
id: "local-1796682168511-fb42e7"
tipo: "decision"
titulo: "¿Cambia algo el piloto repetido con el método real de Harness²?"
padres: ["local-1796421098772-130f59"]
metacampos: {}
creado: "2026-12-07T22:22:48.511Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-07T22:22:48.570Z"
elegido: {"camino":["local-1796682168514-fc630c","local-1796682168521-a71df3"],"texto":"No cambia nada → La lección del heredoc queda como candidata","fecha":"2026-12-07T22:22:48.563Z","motivo":"El criterio fijado antes de empezar no se cumple (una de tres, y en G-56 la compuesta pasa menos). La lección del heredoc es la única que se repite, pero solo G-57 la respalda con un control.","descartados":[{"camino":["local-1796682168517-e6ded6","local-1796682168532-7bdc4a"],"texto":"Promover «Cómo trabajar en el worktree» al arnés base → Una regla en el arnés base con una sola historia de contraste","motivo":"Solo una de las tres historias la respalda con un control; en las otras dos quedó confundida. El arnés base solo cambia con evidencia más clara."}]}
---

## Contexto
Después de leer el código de `google-research/harness2`, el piloto G-48 se repitió con su método en G-55, G-56 y G-57 (decisiones «Arnés para G-xx (Harness²) · ¿Qué cambiar?»). Criterio fijado antes de empezar: en dos de tres historias, la compuesta pasa más pruebas ocultas que la base, o las mismas y el revisor la prefiere, y en ninguna pasa menos.

## Resultado
| Historia | Pruebas ocultas, base / compuesta | Revisor a ciegas | ¿Gana la compuesta? |
|---|---|---|---|
| G-55 | 0 / 0 de 12 | base | No |
| G-56 | 9 / 7 de 12 | base | No, y pasa menos |
| G-57 | 25 / 26 de 32 | base | Sí |

No cumple: una de tres. Costo: unos 3,3 millones de tokens en 27 subagentes.

## Lo que se aprendió
- Una lección se repitió en las tres historias: los tres editores invariantes propusieron por su cuenta «Cómo trabajar en el worktree» (editar con Edit o Write, sin heredoc ni ensayos en línea). En G-57 la reflexión la dio por buena, con el candidato de dominio como control. Es la misma «Lección · El heredoc de Git Bash pierde las barras invertidas», ahora con contraste.
- Las skills de dominio cambiaron la entrega (en G-56, negarse con 409; en G-57, reportar lo que seguía diciendo «no hay tablas»), y el revisor las castigó por hacer más de lo pedido. En G-56, la integración real sí tiene ese 409.
- El juez es el punto débil: las pruebas ocultas premian coincidir con los nombres y los textos de la integración real.
