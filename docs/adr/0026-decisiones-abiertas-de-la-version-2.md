# ADR 0026 · Decisiones abiertas de la versión 2: captura, fuente de la documentación, nombres, plantillas y celular

- **Estado:** Aceptada; la D-07 se enmendó el 2026-12-04 en el [ADR 0030](0030-arnes-homoiconico-en-el-vault.md) (el vault de ejemplo es también la fuente del arnés del agente)
- **Fecha:** 2026-12-03

## Contexto

Al cierre del 2026-12-02 no quedaban historias que se pudieran hacer sin una definición del usuario. Las decisiones D-04 (alcance), D-07, D-08, D-09 y D-10 del backlog, más el modelo de G-41 y el remoto de G-03, se le preguntaron en una sola ronda el 2026-12-03. Este ADR anota lo que decidió y qué historias destraba o descarta.

## Decisión

- **D-08 · Marcador del navegador (G-22): una ventana de la aplicación que pide confirmar.** El marcador abre `http://127.0.0.1:<puerto>/capturar` con el título y la dirección de la página en la consulta; esa ventana es de la aplicación, muestra lo que se va a guardar y crea el link solo cuando el usuario pulsa «Guardar». La escritura sale del mismo origen, con la cabecera `X-Telarana`, así que las protecciones del [ADR 0008](0008-seguridad-del-servidor-local.md) no cambian: no hay CORS ni token. Se descartaron el token (abre el servidor a peticiones de otros orígenes, y los navegadores ya limitan que una página pública llame a `127.0.0.1`) y el portapapeles (dos pasos).
- **D-07 · Fuente de la documentación: no hay fuente única.** `docs/` es la documentación de este proyecto y se escribe ahí. Un vault es una carpeta de datos con lo que el usuario trabaja de verdad, fuera del repositorio (`TELARANA_DATOS`). El vault de ejemplo `ejemplos/proyecto-desde-cero` se queda en el repositorio como demostración de uso, sin sincronizarse con `docs/`. Por eso G-14 se descarta y G-13 se cierra con su criterio 1: el ejemplo conserva los ADR que ya tiene, con los números de `docs/adr/`, y no se le cargan los demás.
- **D-09 · `texto` y `nota` (G-21): se renombra solo en la interfaz.** Los archivos no cambian (el tipo sigue siendo `texto` y el cuerpo sigue siendo el cuerpo); en pantalla el tipo y el cuerpo dejan de llamarse igual.
- **D-04 · Alcance:** «sin plantillas» se refiere a los metacampos heredados por tema. Las plantillas de cuerpo (el texto inicial de un ADR, una historia, una tarea o una retrospectiva) sí se hacen: G-28 queda destrabada.
- **Cómo se reconoce una plantilla (G-28, agregado al construirla):** un apunte o mensaje que cuelga directamente de un tema llamado «Plantillas» (sin distinguir mayúsculas ni tildes). Así es un recurso más, que se edita, se mueve o se elimina como cualquier otro, sin un tipo ni un archivo de configuración nuevos. Lo nuevo copia el texto de la plantilla al crearse y no queda unido a ella: cambiar la plantilla no cambia lo ya creado.
- **D-10 · Celular (G-42): no.** El servidor sigue escuchando solo en `127.0.0.1`. G-42 se descarta. Si la carpeta de datos está en una carpeta sincronizada, lo que se suelte en `entrada/` desde otro dispositivo llega a la Bandeja por G-23, sin abrir el servidor a la red.
- **G-41 · Búsqueda por significado** (el modelo se cambió el mismo día a `embeddinggemma`, después de medir cinco: ver el [ADR 0027](0027-busqueda-por-significado-con-ollama.md))**:** el modelo es `qwen3-embedding:0.6b`, servido por Ollama en el mismo computador. El usuario preguntó cuál rinde mejor en español; no hay un ranking solo de español, y en el promedio multilingüe (MMTEB) es el mejor de menos de 1 GB (64,33). El detalle y cómo convive con el [ADR 0007](0007-clasificacion-por-reglas.md) van en el ADR propio de la historia.
- **G-03 · Repositorio remoto: no por ahora.** G-03 sigue pendiente; crear el remoto es del usuario.

## Consecuencias

- Destrabadas, en el orden del backlog: G-21, G-22, G-28 y G-41.
- Descartadas: G-14 y G-42. G-13 queda hecha con su criterio 1; su criterio 2 ya no aplica.
- `docs/` y el vault de ejemplo pueden diferir: el ejemplo muestra cómo se usa la aplicación, no es la documentación oficial.
- El marcador necesita que el servidor esté abierto y que el navegador permita ventanas emergentes desde la página que se captura.
