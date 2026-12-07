---
id: "local-1796649551583-20dae5"
tipo: "opcion"
titulo: "Dominio · mapa del código para la historia (G-56)"
padres: ["local-1796649551507-9d16d5"]
relaciones: [{"tipo":"evidencia","a":"local-1796650163469-95c3f2","sentido":"en_contra"},{"tipo":"lleva_a","a":"local-1796650364335-3323ca"}]
metacampos: {"alcance":"dominio"}
creado: "2026-12-07T13:19:11.583Z"
modificado: "2026-12-07T13:32:44.374Z"
descartada: {"motivo":"Segunda en la revisión ciega: deja Futuros incoherente al deshacer. Se toman de ella dos pasos de verificar.js y no anotar una relación sin cambios.","fecha":"2026-12-07T13:32:44.374Z"}
---

Al arnés base se suma un mapa de dónde está lo que la historia toca:

- `servidor.mjs`, `enOperacion(meta, pasos, hacer)` (cerca de la línea 439): anota los pasos (`{ escribir: ruta }` o `{ desde, hasta }`) antes de escribir, revierte si `hacer` falla y devuelve el id de la operación. `deshacerOperacion(id)` (cerca de la 463) la deshace, y se niega si un archivo cambió después (`diario.comprobar`). El diario está en `operaciones.mjs` (ADR 0018).
- El modelo a copiar es `repasar` (cerca de la línea 722): una sola escritura dentro de `enOperacion({ tipo, descripcion }, [{ escribir: enRecursos(r) }], …)` y la respuesta con `operacion`.
- Lo que hoy escribe sin pasar por el diario: `relacionar` y `quitarRelacion` (cerca de las líneas 591 y 602; la evidencia es una relación de tipo `evidencia`), y `descartar`, `reabrir`, `elegir` y `quitarEleccion` (cerca de las 636 a 670). Sus rutas: `/api/relaciones`, `/api/relaciones/quitar` y `/api/futuros/*`, cerca de la línea 1343, que hoy devuelven `resumen(...)` sin `operacion`.
- La interfaz: `deshacer(id, mensaje)` en `web/app.js` (cerca de la línea 476) arma el botón «Deshacer» del aviso a partir de la `operacion` que devuelve el servidor; las llamadas a `/api/futuros/descartar` y `/api/futuros/elegir` están cerca de las líneas 1111 y 1133.
- Pruebas: `pruebas/operaciones.test.mjs` (el diario, deshacer y la recuperación al arrancar, con `s.reiniciar(opciones, entre)` y `fallarAlEscribir`), `pruebas/futuros.test.mjs` y `pruebas/relaciones.test.mjs`.
