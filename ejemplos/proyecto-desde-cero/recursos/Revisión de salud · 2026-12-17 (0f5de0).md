---
id: "local-1797546091075-0f5de0"
tipo: "nota"
titulo: "Revisión de salud · 2026-12-17"
padres: ["local-1797546085633-9c01ed"]
metacampos: {}
creado: "2026-12-17T22:21:31.075Z"
modificado: "2026-12-17T22:21:31.075Z"
---

**Pregunta:** revisión de salud del vault: contradicciones entre recursos, afirmaciones sin fuente, temas sin página propia y los tres apuntes que más falta hacen. `node salud.mjs` dice que el vault está sano; esto es lo que las reglas no ven.

## Contradicciones

1. **¿Hay tablas en las notas?** [[local-1796241533752-b5dfcd|Intérprete de Markdown e incrustaciones]] dice «Sin tablas», y [[local-1796241533805-693111|Registro de riesgos]] lo repite como riesgo. Pero la historia G-57, «Tablas en las notas», tiene su decisión elegida ([[local-1796654288604-f03cad|Arnés para G-57 · ¿Qué cambiar?]]), y [[local-1796657024245-2549d1|¿Seguir con G-49 y G-50 después del piloto del arnés?]] ya tiene una tabla. Los dos primeros quedaron atrás.
2. **¿Exige `salud.mjs` evidencia a cada lección vigente?** El camino elegido del [[local-1796405538242-5f20ab|ADR 0030]] pasa por [[local-1796405538323-4e82ca|esa consecuencia]]. Después se descartó construirla: es la G-49, descartada en [[local-1796657024245-2549d1|¿Seguir con G-49 y G-50 después del piloto del arnés?]]. Y la lista de lo que revisa `salud.mjs`, en [[local-1796241533798-9bebc3|Estrategia de pruebas]], no la incluye. El ADR 0030 no dice que esa parte de su camino no se hizo.
3. **¿Futuros solo se probó con ejemplos?** [[local-1796241533805-693111|Registro de riesgos]] lo sigue diciendo y apunta a «la tarea pendiente». Esa tarea, [[local-1796241533791-142497|Probar Futuros con una decisión real de muchas ramas]], quedó hecha el 2026-12-17.

## Afirmaciones sin fuente

- Las cuatro retrospectivas y [[local-1796318904372-88666e|la bitácora de las semanas 2 a 10]] no enlazan ningún recurso. Ejemplo: [[local-1796241533836-b7fc8e|la retrospectiva 2]] dice que las incrustaciones tomaron 16 horas contra 8 estimadas. Las 16 están en la tarea; la estimación de 8 no está en ninguna parte.
- [[local-1796241533805-693111|Registro de riesgos]] dice «Revisado en la semana 10», sin decir quién ni contra qué.
- **La búsqueda por significado con el modelo real.** El vault dice en cuatro apuntes que no se probó ([[local-1796318904212-b2d656|Iteración 4 · Plan]], [[local-1796318904181-55c653|retrospectiva 4]], Registro de riesgos y [[local-1796318904339-4b93d6|Estado y próximos pasos]]). Fuera del vault, `docs/plan.md` dice que sí se probó sobre este mismo vault. Ese resultado no está aquí.

## Temas sin página propia

Por reglas, dos temas tienen material y ningún apunte que lo resuma: [[local-1796241532979-cf7011|02 · Requisitos]] y [[local-1796241533003-4c6530|ADR · Decisiones de arquitectura]].

## Los tres apuntes que más falta hacen

1. **Un índice de decisiones** en «ADR · Decisiones de arquitectura»: qué eligió cada ADR, qué parte de su camino no se construyó y cuáles siguen abiertas. Cerraría la contradicción 2.
2. **«Registro de riesgos» al día**, con cada riesgo enlazado a lo que lo cerró o lo mantiene. Cerraría las contradicciones 1 y 3.
3. **El resultado de la búsqueda por significado con el modelo real**, traído de `docs/plan.md`, con sus números.

## Propuesta para las reglas de este vault

Al cerrar una historia, buscar en el vault los apuntes que afirman lo contrario de lo que se construyó. No la agrego yo: si te sirve, muévela al tema «Bibliotecario».
