---
id: "local-1796421098848-25a5ff"
tipo: "nota"
titulo: "Lección · El vault de ejemplo es vivo"
padres: ["local-1796421098778-123dc3"]
metacampos: {"alcance":"dominio","estado":"pospuesta"}
creado: "2026-12-04T21:51:38.848Z"
modificado: "2026-12-04T21:51:38.868Z"
revisar: "2027-01-04"
---

## Cuándo aplica
Al cambiar cualquier cosa de `ejemplos/proyecto-desde-cero`.

## Lección
Se edita con la API del servidor del 4174 y nunca se regenera; `crear-ejemplo.mjs` solo hace demostraciones en otra carpeta. Si cambia el título de un recurso, se renombra su archivo con `git mv` y después se llama a `/api/recargar`. Después de editarlo, `node salud.mjs ejemplos/proyecto-desde-cero` debe salir sano.

## Evidencia
Viene de la memoria del agente (D-06, G-12). Todavía sin una corrida que la respalde: queda pospuesta.
