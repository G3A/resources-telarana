# ADR 0018 · Diario de operaciones: recuperar lo que se corta y «Deshacer» que sobrevive al reinicio

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

Cada archivo se escribe de forma atómica (temporal y `rename`), pero una operación puede tocar varios: anidar o mover en lote, eliminar con los hijos reubicados, unir temas, restaurar desde la papelera, crear una consecuencia (la nueva y su etapa). Eliminar y unir ya revertían si fallaba una escritura, pero si el proceso se cortaba (Ctrl+C, un cierre, un corte de luz) quedaba a medias. Anidar y mover validaban antes de escribir, pero tampoco se recuperaban de un corte. Además, «Deshacer» vivía en la memoria del servidor: se perdía al reiniciar y solo cubría eliminar y unir temas ([ADR 0010](0010-papelera-creacion-y-subidas-desde-la-interfaz.md)).

G-05 pide que una operación cortada se termine o se revierta al arrancar, y que el aviso diga cuál era y qué se hizo. G-06 pide que «Deshacer» sobreviva al reinicio, que cubra anidar, mover y editar, y que se niegue si el recurso cambió después.

## Decisión

- **Un diario en la carpeta de datos**, `_operaciones/` (`operaciones.mjs`). Antes de tocar nada, la operación escribe `en-curso-<id>.json` con lo que hará, en orden:
  - por cada archivo que escribirá, su contenido anterior (`null` si no existía);
  - por cada archivo que moverá, de dónde a dónde. Los destinos en la papelera se eligen antes de empezar.

  La anotación se escribe en un temporal, se fuerza al disco y se pone en su lugar con `rename`: o está entera o no está.
- **Al arrancar, lo que quedó «en curso» se revierte** (G-05.1), y no se intenta terminar. Revertir solo necesita lo anotado; terminar exigiría repetir la lógica de cada operación.
  - Cada paso se deshace en orden inverso y solo si hace falta: un archivo vuelve a su contenido anterior y un movimiento vuelve si el archivo está en el destino y no en el origen. Repetirlo no daña nada.
  - Si la operación ya estaba en el historial (se cortó justo después de terminarla), no se revierte: solo se quita la anotación.
  - También se quitan los temporales de una escritura cortada.
  - Si una anotación no se puede leer, no se toca nada y se avisa.
- **El aviso** (G-05.2) sale en la consola al arrancar («Operación a medias del …: «Mover 2 recursos a «Pruebas»» quedó a medias y se revirtió…»), una vez en la interfaz al cargarla y, de forma permanente, arriba de la vista «Historial».
- **Al terminar, la anotación pasa al historial**, `historial/<id>.json`, con el contenido de antes y de después de cada archivo. Se guardan las últimas 50 operaciones. Si guardar el historial falla, la anotación se quita igual: la operación ya está hecha, y dejarla haría que el próximo arranque la revirtiera.
- **«Deshacer» lee el historial** (G-06.1), así que funciona después de reiniciar. Cubre editar (título, temas, metacampos, criterios y notas), anidar, mover, eliminar, unir temas y restaurar desde la papelera (G-06.2).
  - El aviso de cada operación ofrece «Deshacer», y la vista «Historial» lista las operaciones con su estado: «Deshacer», «Deshecha» o «No se puede», con el motivo.
  - `POST /api/deshacer { id }` (y `/api/restaurar { lote }`, el nombre de antes). `GET /api/operaciones` da el historial y lo recuperado al arrancar.
- **Solo se deshace si nada cambió después** (G-06.3): cada archivo debe seguir igual a como lo dejó la operación y cada movido debe seguir donde quedó. Si no, se rechaza con un mensaje que nombra el recurso («No se deshizo: «X» cambió después de esta operación, y deshacerla pisaría ese cambio»). Deshacer en orden inverso, de lo último a lo primero, siempre se puede.
- **Deshacer también se anota.** Si se corta a mitad, al arrancar se revierte y todo queda como antes de pulsarlo. Lo deshecho queda marcado y no se deshace dos veces; deshacer un «Deshacer» no está previsto.
- **Las escrituras van de a una:** el servidor pone en cola las peticiones que escriben, para que dos operaciones no se intercalen sobre los mismos archivos ni sobre sus anotaciones. «Traer datos de la página» queda fuera de la cola, porque espera a internet y no escribe.
- **Fuera del diario** quedan:
  - las escrituras de un solo archivo sin «Deshacer»: marcar un bloque, subir un archivo (las relaciones y Futuros entraron con G-56, más abajo);
  - los tipos de metacampos y las vistas guardadas ([ADR 0017](0017-metacampos-con-tipo-y-vistas-guardadas.md));
  - «Borrar definitivamente», que no se deshace por definición.
- **El diario no entra a git** (`_operaciones/` en `.gitignore`): es estado local de cada computador, también en el vault de ejemplo.

## Ampliación (G-56, 2026-12-07): relaciones y Futuros también se deshacen

Una elección equivocada no tenía vuelta atrás desde el historial. Ahora entran al diario, cada una como una operación de un archivo (el recurso de origen o la decisión):

- **Qué entra y cómo se describe:** relacionar dos recursos («Relacionar: «X» implementa a «Y»») y quitar la relación; conectar, cambiar o quitar evidencia («Conectar «X» como evidencia a favor de «Y»»); conectar o quitar una consecuencia y su condición; enlazar o quitar una subdecisión; descartar y reabrir una etapa; elegir un futuro («Elegir «A → B» en «D»») y reabrir la decisión. Los tipos en el historial son `relacionar`, `quitar-relacion`, `descartar`, `reabrir-etapa`, `elegir` y `quitar-eleccion`.
- **La respuesta** de `POST /api/relaciones`, `/api/relaciones/quitar` y `/api/futuros/*` agrega `operacion` al recurso que cambió, y la interfaz ofrece «Deshacer» en el aviso, como al editar.
- **Lo mismo que las demás:** se anota antes de escribir (un corte a mitad se revierte al arrancar), el archivo vuelve exacto (deshacer una elección devuelve también su historial de elecciones, G-15) y se niega si el archivo cambió después.
- **Una regla más para Futuros:** deshacer escribe solo el archivo de la operación, así que podría dejar algo que las reglas de cada acción no permiten aunque ese archivo no haya cambiado. Se niega, y dice por qué, si deshacer:
  - volvería a descartar una etapa que hoy es parte del futuro elegido;
  - devolvería una elección que pasa por una etapa que hoy está descartada;
  - devolvería una relación que hoy se rechazaría (un ciclo de «lleva a» o de reemplazos, un «relacionado» que ya existe al revés).

  Una relación hacia un recurso que hoy está en la papelera no cuenta como rechazada: el resto de la aplicación ya tolera relaciones que apuntan a un recurso ausente.
- **Relacionar con exactamente lo mismo** no escribe ni anota nada (`operacion: null`), como editar sin cambios: así no ocupa uno de los 50 lugares del historial.
- **Cómo se eligió:** G-56 fue la segunda historia del piloto del paso contrastivo (G-48, ADR 0030). De las tres implementaciones, un revisor que no sabía cuál era cuál eligió la única con la regla de Futuros. De otra se tomaron la regla de relacionar sin cambios y dos pasos de `verificar.js`.
- **Crear una consecuencia desde una etapa** sigue siendo una sola operación de dos archivos: el enlace con la etapa se escribe dentro de ella, sin anotación propia.

## Consecuencias

- Un corte a mitad ya no deja la carpeta de datos a medias. Se resuelven los riesgos «Cambios a medias» y «el computador se apaga entre los pasos 3 y 4» del plan. Para el corte de luz, cuenta que la anotación se fuerza al disco; las escrituras de los recursos no se fuerzan una por una.
- «Deshacer» deja de depender de que el servidor siga abierto. A cambio, cada operación guarda el texto completo de los archivos que toca: eliminar un tema con cientos de recursos anidados ocupa del orden de un megabyte en el historial. Por eso se guardan solo 50 operaciones.
- Deshacer una operación vieja exige deshacer antes las posteriores que tocaron los mismos archivos. Es más estricto que lo anterior: deshacer una eliminación solo devolvía los padres, aunque otra cosa hubiera cambiado. Ahora nunca se pisa un cambio.
- La respuesta de `POST /api/anidar` pasa a ser `{ recursos, operacion }`, y la de `PATCH /api/recursos/:id` agrega `operacion`.
