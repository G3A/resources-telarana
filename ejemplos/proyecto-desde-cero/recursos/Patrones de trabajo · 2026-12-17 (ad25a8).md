---
id: "local-1797546099168-ad25a8"
tipo: "nota"
titulo: "Patrones de trabajo · 2026-12-17"
padres: ["local-1797546085633-9c01ed"]
metacampos: {}
creado: "2026-12-17T22:21:39.168Z"
modificado: "2026-12-17T22:21:39.169Z"
---

**Pregunta:** ¿en qué se va el tiempo, qué problemas se repiten, cuál es el cuello de botella más frecuente y qué habría que investigar más? Sale de las cuatro retrospectivas y de la bitácora.

## En qué se va el tiempo

Según [[local-1796318904372-88666e|la bitácora de las semanas 2 a 10]], las dos iteraciones más largas fueron organizar (semanas 3 a 5) y Futuros (semanas 6 a 8): tres semanas cada una, de diez. Dentro de la primera, las incrustaciones tomaron el doble de lo estimado: 16 horas contra 8 ([[local-1796241533836-b7fc8e|retrospectiva 2]]; las 16 están en [[local-1796241533752-b5dfcd|la tarea]]). Es la tarea con más horas de todo el vault.

## Problemas que se repiten

1. **Historias demasiado grandes.** La retrospectiva 2 propuso partir las de más de 8 puntos. En la iteración siguiente, la HU-06 tenía 13 y no se partió ([[local-1796318902842-fb50e7|retrospectiva 3]]). Se corrigió en la iteración 4, con historias de 5 puntos o menos ([[local-1796318904181-55c653|retrospectiva 4]]).
2. **Probar con ejemplos y no con lo real.** Futuros solo se probó con decisiones de ejemplo (retrospectiva 3) y la búsqueda por significado no se pudo probar con el modelo real (retrospectiva 4). Lo primero se cerró el 2026-12-17 con [[local-1797544277820-41452e|la prueba con material real]].
3. **El vault se queda atrás.** La retrospectiva 4 lo anota: se había quedado en la iteración 3, con referencias rotas y temas sin descripción. Volvió a pasar: [[local-1797546091075-0f5de0|la revisión de salud del 2026-12-17]] encontró tres apuntes que siguen diciendo lo que ya cambió.

## El cuello de botella más frecuente

Las decisiones que esperan al usuario. La retrospectiva 4 dice que preguntarlas en una sola ronda destrabó cuatro historias el mismo día. Hoy hay dos esperando: [[local-1797544161532-eab3b2|¿El bibliotecario escribe en datos/ real?]] y [[local-1797544161698-04e4a6|¿Puede salir de tu computador el contenido de datos/?]]

## Tres cosas para investigar más

1. **Cómo se lee Futuros con muchas ramas.** La prueba con material real encontró que el futuro elegido no cabe en el mapa.
2. **La búsqueda por significado con el modelo real.** Este vault sigue sin tener ese resultado ([[local-1796241533805-693111|Registro de riesgos]]).
3. **Cómo mantener el vault al día sin esperar al cierre de una iteración.** `node salud.mjs` encuentra lo roto, pero no lo que quedó desactualizado.

## Lo que el vault no cubre

Las tareas de las iteraciones 1 a 3 llevan sus horas reales; las de la iteración 4, no. Ninguna guarda la estimación. Con eso no se puede comprobar con números si estimar mejoró: solo queda lo que dicen las retrospectivas.
