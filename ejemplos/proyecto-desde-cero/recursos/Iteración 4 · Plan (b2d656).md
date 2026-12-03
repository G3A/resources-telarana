---
id: "local-1796318904212-b2d656"
tipo: "nota"
titulo: "Iteración 4 · Plan"
padres: ["local-1796318902926-26772b"]
metacampos: {"estado":"cerrada","semanas":"9-10"}
creado: "2026-12-03T17:28:24.212Z"
modificado: "2026-12-03T17:28:24.232Z"
---

**Objetivo:** que guardar, escribir y volver a encontrar cueste menos, sin que nada salga del computador.

## Historias
![[local-1796318902956-100f88|HU-08]]

![[local-1796318902986-540f05|HU-09]]

![[local-1796318903019-f2229c|HU-10]]

![[local-1796318903054-3aeeb5|HU-11]]

![[local-1796318903087-e33906|HU-12]]

## Decisiones
- [[local-1796318903625-a81b20|ADR 0026 · ¿Cómo autoriza el servidor al marcador del navegador?]]
- [[local-1796318903928-8f0197|ADR 0027 · ¿Cómo buscar por significado sin que nada salga del computador?]]

## Definición de terminado
- Pruebas automáticas en verde con `node --test`.
- Cada criterio de aceptación con una prueba o una comprobación en Edge.
- `node salud.mjs` sin hallazgos sobre este vault.

## Cierre
Las cinco historias quedaron hechas. La búsqueda por significado se probó con un modelo de prueba; con el modelo real falta (ver [[local-1796241533805-693111|Registro de riesgos]]).

![[local-1796318904181-55c653|Retrospectiva · iteración 4]]
