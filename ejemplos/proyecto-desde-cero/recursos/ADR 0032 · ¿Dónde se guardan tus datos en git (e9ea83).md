---
id: "local-1797456519869-e9ea83"
tipo: "decision"
titulo: "ADR 0032 · ¿Dónde se guardan tus datos en git?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-16T21:28:39.869Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-16T21:28:40.010Z"
elegido: {"camino":["local-1797456519874-f4108b","local-1797456519878-8b78db"],"texto":"Un repositorio privado aparte, guardado a mano → Copia fuera del computador, con la historia completa","fecha":"2026-12-16T21:28:40.006Z","motivo":"Lo eligió el usuario el 2026-12-16: el código es público y tus datos van aparte, en privado; guardar a mano deja decidir cuándo, y el servidor sigue sin git ni credenciales.","descartados":[{"camino":["local-1797456519889-6053b6","local-1797456519892-ab8fd4"],"texto":"Solo los respaldos, como en la D-05 → Todo queda en el mismo disco","motivo":"No protege de perder el disco ni guarda la historia larga, que es lo que pidió el usuario."},{"camino":["local-1797456519916-996cf3","local-1797456519919-3dc1f7"],"texto":"En el repositorio del código → Tus recursos reales quedan públicos","motivo":"El repositorio del código es público."},{"camino":["local-1797456519943-de3c99","local-1797456519945-f6cf57"],"texto":"El servidor sube después de cada respaldo → Git y un token de GitHub dentro de la imagen","motivo":"Pide git y un token de GitHub dentro del contenedor, contra la imagen solo con el código del ADR 0029."},{"camino":["local-1797456519965-fc2781","local-1797456519968-5dca4d"],"texto":"Una tarea programada que guarde cada día → Se guarda solo, sin decidir cuándo","motivo":"El usuario prefirió decidir cuándo guardar."}]}
---

## Contexto
La D-05 dejó `datos/` fuera del repositorio del código, y el ADR 0031 dejó abierta la pregunta de si tus datos entran a git. El 2026-12-16 el código se publicó en GitHub como repositorio **público**. Los respaldos de `respaldos/` quedan en el mismo disco y guardan solo los últimos 14 días.

El servidor corre en Docker, en una imagen sin git y sin credenciales (ADR 0029).

Detalle: `docs/adr/0032-datos-en-un-repositorio-privado-aparte.md` e historia G-58.
