---
id: "local-1796241533699-69b567"
tipo: "nota"
titulo: "Iteración 1 · Plan"
padres: ["local-1796241533013-b4dce5"]
metacampos: {"estado":"cerrada","semanas":"1-2"}
creado: "2026-12-02T19:58:53.699Z"
---

**Objetivo:** tener todo el historial como archivos y poder verlo.

Requisitos de importación, en la página 2 de la especificación:

![[local-1796241533694-65adc0#page=2&height=420|Especificación de requisitos]]

## Historias
![[local-1796241533193-56a575|HU-01]]

![[local-1796241533200-30f54a|HU-02]]

## Definición de terminado
- Pruebas automáticas en verde con `node --test`.
- La importación corre dos veces sin duplicar.
- Respaldo de la carpeta de datos antes de cualquier script que escriba.
