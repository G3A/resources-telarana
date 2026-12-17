---
id: "local-1796318904339-4b93d6"
tipo: "nota"
titulo: "Estado y próximos pasos"
padres: ["local-1796241533032-55723c"]
metacampos: {}
creado: "2026-12-03T17:28:24.339Z"
modificado: "2026-12-17T22:30:53.174Z"
revisar: "2026-12-31"
---

Dónde va el proyecto y qué queda abierto. Se actualiza al cerrar cada iteración.

## Dónde estamos
Semana 10. Las iteraciones 1 a 4 están cerradas: importar, organizar, Futuros, y capturar y reutilizar. Diez ADR registrados como decisiones; el último, [[local-1797544160193-b52ca7|el ADR 0034]], decide que los vaults sean el segundo cerebro y Claude Code, su bibliotecario.

![[local-1796318904212-b2d656#Cierre|Iteración 4 · Plan]]

## Qué queda abierto
- **Decisión de negocio:** [[local-1796241533643-06a0e8|¿Construir ya la vista de grafo?]] Antes hay que responder qué pregunta resuelve el grafo que el árbol no ([[local-1796241533236-c4c476|HU-07]]).
- **Elegidas el 2026-12-17, del ADR 0034:** [[local-1797544161532-eab3b2|¿El bibliotecario escribe en datos/ real?]] y [[local-1797544161698-04e4a6|¿Puede salir de tu computador el contenido de datos/?]]
- **Hallazgos de la prueba con material real:** [[local-1797544277820-41452e|el futuro elegido no cabe en el mapa y el PDF incrustado no se lee]].
- **Riesgo:** la búsqueda por significado no se probó con el modelo real ([[local-1796241533805-693111|Registro de riesgos]]).
- **Bandeja:** [[local-1796241533848-c54f29|Idea: exportar una decisión a PDF]] y [[local-1796241533842-09d1b1|Mermaid · diagramas como texto]], sin ordenar.

## Qué sigue
1. Repetir el piloto del bibliotecario en `datos/`, con los temas que elija el usuario: las dos decisiones del ADR 0034 ya están elegidas. Las tres piezas ya están ([[local-1797546085642-71d6e4|Cómo usar el bibliotecario]]), y el piloto en este vault dejó [[local-1797546091075-0f5de0|una revisión de salud]] con tres contradicciones por corregir.
2. Instalar el modelo y decidir con el uso si la búsqueda por significado sirve.
3. Revisar la Bandeja: cada recurso, a un tema o a la papelera.
4. **Arnés del agente:** el tema «08 · Arnés» ya tiene su arnés base, la biblioteca con tres lecciones pospuestas y las plantillas «Corrida», «Lección» y «Decisión de arnés» (G-46). Desde G-47 se carga al empezar cada sesión y cada sesión se mide: «08 · Arnés / Corridas» tiene las siete de línea base. El piloto del paso contrastivo (G-48) cerró el 2026-12-07 sin cumplir su criterio: [[local-1796657024245-2549d1|¿Seguir con G-49 y G-50 después del piloto del arnés?]]

## Cómo saber si el vault está sano
`node salud.mjs ejemplos/proyecto-desde-cero`, desde la carpeta del repositorio. Ver [[local-1796241533798-9bebc3|Estrategia de pruebas]].
