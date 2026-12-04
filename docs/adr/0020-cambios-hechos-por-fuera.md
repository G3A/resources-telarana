# ADR 0020 · Ver los cambios hechos por fuera sin «Recargar datos»

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-24 pide tres cosas:

1. un `.md` de la carpeta de datos editado con otro editor se ve en la lista y en el detalle en menos de 3 s;
2. si en ese momento se están editando sus notas en la aplicación, se avisa en vez de pisarlas;
3. «Recargar datos» sigue existiendo para cuando la vigilancia falle.

Hasta ahora el servidor leía la carpeta al arrancar y con «Recargar datos». No hay dependencias (ADR 0002), así que no hay `chokidar` ni WebSocket. Las escrituras de la propia aplicación, también las del diario de operaciones (ADR 0018), no deben contarse como cambios externos.

## Decisión

- **Vigilar con `fs.watch`** sobre `recursos/`, sin recursividad (la carpeta es plana). Al primer aviso del sistema se espera 150 ms y se leen los archivos nombrados; si el aviso llega sin nombre, se revisa la carpeta completa. Los temporales `.tmp` de las escrituras atómicas se ignoran. La lectura entra en la **misma cola que las escrituras**, así que nunca se intercala con una operación de la aplicación.
- **Distinguir lo propio por una huella:** el servidor guarda, para cada archivo, el texto que leyó o escribió por última vez, con su fecha y tamaño. Si la fecha y el tamaño coinciden, no se vuelve a leer; si el texto es el de la huella, no cambió nada. Un archivo que se movió dentro de `recursos/` (restaurar de la papelera) cuenta como propio si es igual a lo que ya tiene el índice. Deshacer y la recuperación al arrancar vuelven a cargar todo, y con eso rehacen las huellas.
- **Lo que cambia por fuera se aplica igual que al cargar:** un archivo nuevo entra, uno borrado sale, uno renombrado conserva su id; un id repetido o sin id no entra (gana el archivo que ya estaba).
- **La página pregunta, no escucha:** cada 10 s (cada 1,5 s hasta G-52, el 2026-12-04, cuando el usuario lo pidió así) y al volver a la página (G-45) pide `GET /api/cambios?desde=<versión>` y recibe `{ version, cambiados, eliminados }`. Si hay algo, vuelve a pedir la lista y repinta árbol y lista; el detalle, solo si lo que cambió es el recurso abierto. No pregunta con la pestaña oculta. Se eligió preguntar y no eventos del servidor (SSE) porque es más simple de probar, sobrevive sola a un reinicio del servidor y el costo es una petición pequeña y local.
- **La versión parte de la hora de arranque.** Una página abierta antes de reiniciar el servidor pide una versión que el servidor no conoce y recibe `todo: true`: vuelve a pedir lista, papelera y esquema. El registro guarda los últimos 1000 cambios; pedir algo más viejo también da `todo`.
- **No pisar las notas (G-24.2), en dos capas:**
  - **Página:** si el recurso abierto cambió por fuera y sus notas tienen algo sin guardar, no se repinta. Aparece un aviso en la sección «Notas» con cómo quedaron en el archivo, «Guardar lo mío encima» y «Descartar lo mío y ver el archivo». Si por fuera cambió otra cosa y no las notas, se sigue editando sin aviso.
  - **Servidor:** el detalle trae `porFuera`, la versión del último cambio externo del recurso, y «Guardar notas» la manda. Si el archivo cambió por fuera después, el `PATCH` responde 409 con `conflicto: "por_fuera"`, el texto del archivo y la versión nueva, y no escribe. Antes de comprobarlo, el `PATCH` lee ese archivo, así que no depende de que el vigilante haya llegado. «Guardar lo mío encima» manda la versión nueva.
- **Ninguna escritura pisa un cambio sin leer:** `guardar()` compara el archivo con su huella antes de escribir. Si otro programa lo cambió y el índice aún no lo sabe (los 150 ms de espera), rechaza con 409; si era parte de una operación, el diario la revierte (ADR 0018).
- **«Recargar datos» se queda** y ahora también anota lo que encuentre cambiado, para que otras pestañas se enteren. Si `fs.watch` falla, el servidor lo dice en la consola y `/api/cambios` responde `vigila: false`.

## Consecuencias

- Editar un `.md` con otro editor se ve en la aplicación en la próxima consulta: a lo sumo unos 10 s con la página a la vista, o en el momento de volver a ella desde el editor (G-52). Con la consulta de 1,5 s, la prueba en Edge midió de 0,6 a 1 s desde que el servidor lo leyó.
- El servidor guarda en memoria el texto de todos los recursos una vez más (unos pocos MB con los datos de hoy).
- Lo editado por fuera no actualiza `modificado` (G-29): esa fecha sigue siendo la del último guardado desde la aplicación.
- Solo se vigila `recursos/`. Los cambios por fuera a `_metacampos.json`, `_vistas.json`, la papelera o los adjuntos siguen necesitando «Recargar datos».
- Un archivo con id repetido que queda sin su gemelo (porque se borró el original) no entra hasta «Recargar datos» o una revisión completa de la carpeta.
- `fs.watch` en una carpeta de red o sincronizada puede no avisar. Para eso queda «Recargar datos».
- La verificación en Edge necesita un «otro editor», porque el navegador no escribe archivos: `pruebas/interfaz/otro-editor.mjs` reescribe el `.md` cuando un recurso tiene el metacampo `editar_por_fuera`.
