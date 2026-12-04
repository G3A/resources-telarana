---
id: "local-1796318904339-4b93d6"
tipo: "nota"
titulo: "Estado y próximos pasos"
padres: ["local-1796241533032-55723c"]
metacampos: {}
creado: "2026-12-03T17:28:24.339Z"
modificado: "2026-12-04T22:05:40.520Z"
revisar: "2026-12-17"
---

Dónde va el proyecto y qué queda abierto. Se actualiza al cerrar cada iteración.

## Dónde estamos
Semana 10. Las iteraciones 1 a 4 están cerradas: importar, organizar, Futuros, y capturar y reutilizar. Ocho ADR registrados como decisiones; el último, el ADR 0030, decide que el arnés del agente viva en este vault.

![[local-1796318904212-b2d656#Cierre|Iteración 4 · Plan]]

## Qué queda abierto
- **Decisión de negocio:** [[local-1796241533643-06a0e8|¿Construir ya la vista de grafo?]] Antes hay que responder qué pregunta resuelve el grafo que el árbol no ([[local-1796241533236-c4c476|HU-07]]).
- **Tarea pendiente:** [[local-1796241533791-142497|Probar Futuros con una decisión real de muchas ramas]].
- **Riesgo:** la búsqueda por significado no se probó con el modelo real ([[local-1796241533805-693111|Registro de riesgos]]).
- **Bandeja:** [[local-1796241533848-c54f29|Idea: exportar una decisión a PDF]] y [[local-1796241533842-09d1b1|Mermaid · diagramas como texto]], sin ordenar.

## Qué sigue
1. Probar Futuros con una decisión real.
2. Instalar el modelo y decidir con el uso si la búsqueda por significado sirve.
3. Revisar la Bandeja: cada recurso, a un tema o a la papelera.
4. **Arnés del agente:** el tema «08 · Arnés» ya tiene su arnés base, la biblioteca con tres lecciones pospuestas y las plantillas «Corrida», «Lección» y «Decisión de arnés» (G-46). Desde G-47 se carga al empezar cada sesión y cada sesión se mide: «08 · Arnés / Corridas» tiene las siete de línea base. Sigue el piloto del paso contrastivo (G-48), que espera elegir tres historias y un tope de tokens.

## Cómo saber si el vault está sano
`node salud.mjs ejemplos/proyecto-desde-cero`, desde la carpeta del repositorio. Ver [[local-1796241533798-9bebc3|Estrategia de pruebas]].
