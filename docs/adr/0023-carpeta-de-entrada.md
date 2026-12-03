# ADR 0023 · Carpeta de entrada vigilada

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

Desde que se desactivó Teams ([ADR 0003](0003-origen-chat-propio-de-teams.md)) no hay una forma rápida de capturar. G-22 (el marcador del navegador) espera la D-08. G-23 pide otra puerta, que no depende de ninguna decisión:

1. un archivo soltado en la carpeta de entrada aparece en la Bandeja en menos de 5 segundos, como imagen, PDF o nota (`.md` o `.txt`);
2. el archivo sale de la carpeta y el original no se pierde;
3. un tipo no admitido, o de más de 20 MB, se queda en la carpeta y la interfaz dice por qué.

G-24 ya vigila `recursos/` con `fs.watch` y avisa a la página por `/api/cambios` ([ADR 0020](0020-cambios-hechos-por-fuera.md)).

## Decisión

- **La carpeta es `<datos>/entrada/`.** El servidor la crea al arrancar, trae lo que ya haya y la vigila con `fs.watch`, igual que G-24. Una vez que el sistema avisa, espera 400 ms y lee el archivo solo si su tamaño y su fecha no cambian en 300 ms, por si se está copiando. Lo que está bloqueado o vacío se vuelve a mirar al segundo. Se ignoran los ocultos (`.algo`, `~$algo`) y las descargas a medias (`.tmp`, `.part`, `.crdownload`). El trabajo entra en la cola de escrituras.
- **Qué se trae:** una imagen o un PDF, decidido por sus primeros bytes con la misma regla de «Subir» (`tipoReal`), y lo mismo que hace «Subir»: el archivo va a `imagenes/` o `archivos/` por su hash. Un `.md` o un `.txt` en UTF-8 se trae como nota, con el nombre del archivo como título y el texto como notas. Todo llega a la Bandeja, sin tema.
- **El original pasa a `<datos>/_entrada-procesada/`**, con «(2)» si ya hay uno con ese nombre. Crear el recurso y mover el original van en una operación anotada (ADR 0018): si se corta a mitad, al arrancar se revierte y el archivo vuelve a la entrada para traerse de nuevo, sin duplicar. No va al historial: deshacerlo devolvería el archivo a la entrada, que lo traería otra vez. Lo traído se elimina como cualquier recurso.
- **Lo que no se trae se queda**, con su motivo: pesa más de 20 MB, no es imagen, PDF ni nota, o no es texto UTF-8. La lista va en `/api/cambios` (la consulta que la página ya hace cada 1,5 s) y en `GET /api/entrada`. Un archivo rechazado se vuelve a mirar si se cambia o se reemplaza; al quitarlo, deja de avisarse.
- **La página se entera sola:** lo traído se anota como cambio (G-24), así que aparece sin recargar. La Bandeja dice dónde está la carpeta y, si hay rechazos, los lista con su motivo; «Hoy» también lista los rechazos.
- **git:** `entrada/` y `_entrada-procesada/` están en `.gitignore`, también en el vault de ejemplo. Lo traído queda en `recursos/`, `imagenes/` y `archivos/`; esas dos carpetas son copias locales.

## Consecuencias

- Capturar es arrastrar un archivo a una carpeta, sin la aplicación abierta en el navegador; basta con que el servidor esté corriendo.
- Un link no se puede soltar como archivo: para eso sigue «Nuevo link», hasta que la D-08 destrabe el marcador (G-22). Un `.url` de Windows o un `.webloc` se rechazan como tipo no admitido.
- Un `.md` con frontmatter se trae como nota, con el frontmatter dentro del texto: no se interpreta como un recurso de Telaraña.
- `_entrada-procesada/` crece con cada archivo traído. Se puede vaciar a mano: su contenido ya está en los recursos.
- `fs.watch` en una carpeta de red o sincronizada puede no avisar; al arrancar se revisa la carpeta completa.
