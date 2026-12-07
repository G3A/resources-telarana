---
id: "local-1796654288654-bf29a6"
tipo: "opcion"
titulo: "Dominio · mapa del código para la historia (G-57)"
padres: ["local-1796654288604-f03cad"]
relaciones: [{"tipo":"evidencia","a":"local-1796654888461-5e6512","sentido":"a_favor"},{"tipo":"lleva_a","a":"local-1796655120252-73f26d"}]
metacampos: {"alcance":"dominio"}
creado: "2026-12-07T14:38:08.654Z"
modificado: "2026-12-07T14:52:00.265Z"
---

Al arnés base se suma un mapa de dónde está lo que la historia toca:

- `web/markdown.js` (sin DOM; lo usan la interfaz, el servidor y las pruebas):
  - `bloquesDe(texto)` (cerca de la línea 108) parte el texto en bloques `titulo`, `parrafo`, `lista`, `cita`, `codigo` y `regla`, cada uno con `desde`, `hasta` y `crudo`. Una tabla hoy cae en `parrafo`. `empiezaOtro` (cerca de la 98) decide qué corta un párrafo. Un bloque nuevo `tabla` debe llevar también `desde`, `hasta`, `crudo` e `id` (el `^id` final), para que `extraerParte` y las incrustaciones de bloque sigan sirviendo.
  - `enLinea(texto)` (cerca de la 61) reconoce negrita, cursiva, código, links, `![[…]]` y `[[…]]`: cada celda se pasa por ahí. El `\|` hay que resolverlo antes de cortar celdas, sin romper un `` `a|b` `` dentro de código.
  - `textoPlano` (cerca de la 186) da el extracto de la lista y el texto de la búsqueda por significado (`servidor.mjs`, `resumen()` cerca de la línea 100 y el texto para Ollama cerca de la 293); `referenciasDe` (cerca de la 167) encuentra incrustaciones y menciones (las relaciones «Mencionado en»): las dos recorren los bloques y necesitan el caso `tabla`.
  - `candidatosDe` (cerca de la 227) ofrece párrafos y listas al autocompletado; `extraerParte` (cerca de la 215) corta una sección o un bloque para incrustarlo.
- `web/app.js`, `pintarMarkdown(texto, ctx)` (cerca de la línea 403): convierte cada bloque con `h(etiqueta, atributos, ...hijos)`, que pone texto y nunca HTML (ADR 0011). Las celdas se pintan con `pintarEnLinea(enLinea(celda), ctx)`. `contenidoIncrustado` (cerca de la 337) usa `pintarMarkdown` para secciones y bloques incrustados, así que el criterio 5 sale solo si el bloque nuevo se pinta ahí.
- `web/estilos.css`, bloque «Notas interpretadas como Markdown» (cerca de la línea 192): reglas `.md …`. Para el criterio 7, un envoltorio con `overflow-x: auto` y `max-width: 100%` alrededor de la `<table>`. Colores solo con las variables del tema (`--borde2`, `--fondo`, `--superficie2`, `--tinta2`), que ya pasan `pruebas/contraste.test.mjs` en claro y oscuro.
- Pruebas: `pruebas/markdown.test.mjs` (las funciones de `markdown.js` sin servidor, y el extracto de `/api/recursos` con `con(...)`). En `pruebas/interfaz/verificar.js`, los pasos de incrustaciones (cerca de la línea 670) y los de «en 420 px: sin desplazamiento horizontal» (cerca de la 685) son el modelo para los pasos nuevos; sin navegador en esta corrida, los pasos se escriben pero no se corren.
- `web/exportar.js` exporta el Markdown tal cual: no necesita cambios.
