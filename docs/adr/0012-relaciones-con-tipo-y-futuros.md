# ADR 0012 · Relaciones con tipo y modelo de Futuros

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

El bloque E pide modelar decisiones: sus opciones, las consecuencias encadenadas de cada una («lleva a», con condición opcional) y los recursos que sirven de evidencia a favor o en contra. Hasta ahora la única relación entre recursos era `padres`, una lista de ids sin tipo ni atributos ([ADR 0004](0004-modelo-de-recurso-y-anidacion.md)); con eso no se puede decir «lleva a, solo si…» ni «es evidencia en contra de». Además había dos decisiones del usuario pendientes, que tomó el 2026-12-02: qué tipo de decisiones va a modelar (D-02) y si el árbol de Futuros justifica una librería (D-03).

## Decisión

- **D-02: se modelan decisiones técnicas, personales y de negocio, y también decisiones sin criterios fijos.** Cada decisión tiene una `clase` que solo sirve para proponer sus criterios al crearla: técnica (Esfuerzo, Riesgo, Reversibilidad, Mantenimiento), personal (Costo, Tiempo, Impacto, Reversibilidad), de negocio (Costo, Ingreso esperado, Riesgo, Plazo) o libre (ninguno). Los criterios quedan en la decisión, en `criterios`, y se pueden agregar y quitar después.
- **D-03: Futuros se construye a mano, sin librería**, igual que el resto ([ADR 0002](0002-sin-framework-ni-dependencias.md)). Se vuelve a plantear solo si el árbol con nodos compartidos (E-E) o el grafo (bloque F) no se pueden mantener así.
- **Tres tipos de recurso nuevos:** `decision`, `opcion` y `consecuencia`. Son recursos como los demás: tienen título, notas, metacampos y archivo propio. Una opción o una consecuencia es una *etapa*.
- **Las etapas cuelgan de su decisión por `padres`.** `padres` sigue significando «está contenido en»: la decisión contiene sus opciones y consecuencias. El orden entre ellas no sale de `padres`.
- **Un campo nuevo, `relaciones`, guarda las relaciones con tipo.** Va en el recurso del que sale la relación, como una lista en una sola línea:
  `relaciones: [{"tipo":"lleva_a","a":"<id>","condicion":"Solo si hay varios usuarios"},{"tipo":"evidencia","a":"<id>","sentido":"a_favor"}]`
  - `lleva_a`: de una etapa a una consecuencia de la misma decisión. Atributo opcional `condicion`. El servidor rechaza los ciclos. Dos etapas pueden llevar a la misma consecuencia (nodo compartido).
  - `evidencia`: de una etapa a cualquier recurso que no sea otra etapa. Atributo obligatorio `sentido`: `a_favor` o `en_contra`. Se guarda en la etapa, así el recurso que sirve de evidencia no se modifica.
  - `abre` (ampliación del mismo día, subdecisiones de E-E): de una etapa a otra decisión. El usuario confirmó que una etapa puede abrir otra decisión. La subdecisión es una decisión completa, con sus opciones, su mapa y su elección; no cuelga de la decisión madre por `padres`, sino que queda en el mismo tema, y lo único que las une es esta relación. Una etapa puede abrir varias decisiones y una decisión puede salir de varias etapas. El servidor rechaza que una etapa abra su propia decisión o una que lleve de vuelta a ella.
- **El valor de una etapa en cada criterio es un metacampo suyo** con el nombre del criterio (`{"Esfuerzo":"Alto"}`). No hay un almacén aparte: la interfaz ofrece Bajo, Medio y Alto, y respeta cualquier otro valor escrito a mano.
- **Un futuro no se guarda: se calcula.** Es cada camino de una opción hasta una punta siguiendo `lleva_a`. La regla está en `web/futuros.js`, un módulo sin DOM que usan la interfaz, el servidor y las pruebas, igual que `web/markdown.js`.
- **Descartar se guarda en la etapa** (ampliación del mismo día, historia E-F): `descartada: {"motivo":"…","fecha":"…"}`. El motivo es obligatorio. Un futuro está descartado si pasa por alguna etapa descartada, así que descartar una etapa descarta todo lo que pasa por ella sin tocar otros archivos. Reabrir borra el campo.
- **Elegir se guarda en la decisión:** `elegido: {"camino":[ids],"texto":"A → B","fecha":"…","motivo":"…","descartados":[{"camino":[ids],"texto":"…","motivo":"…"}]}`. Registra cuál camino, cuándo, por qué (opcional) y una copia de los futuros que estaban descartados en ese momento. `texto` guarda los títulos para que el registro se pueda leer aunque después cambien o se eliminen las etapas. Hay una sola elección por decisión; elegir otro futuro la reemplaza.
- **Reglas entre las dos:** no se elige un futuro descartado ni un camino que no llegue a una punta, y no se descarta una etapa del futuro elegido sin quitar antes la elección. Elegir no descarta los demás futuros: pueden seguir abiertos.
- **API:** `POST /api/futuros/descartar`, `/reabrir`, `/elegir` y `/quitar-eleccion`. `POST /api/recursos` crea los tres tipos (una opción pide `decision`; una consecuencia pide `desde`, la etapa que lleva a ella, y `condicion` opcional). `POST /api/relaciones` agrega una relación o cambia sus atributos; `POST /api/relaciones/quitar` la quita. `PATCH /api/recursos/:id` acepta `criterios` en una decisión.

## Consecuencias

- Los archivos existentes no cambian: ninguno tiene `relaciones`, y el campo solo aparece en las etapas.
- Una relación hacia un recurso que ya no existe no se borra del archivo: se ignora al leer, y vuelve a verse si el recurso se restaura. Es el mismo trato que reciben las incrustaciones rotas ([ADR 0011](0011-incrustaciones-y-markdown-propio.md)).
- Eliminar una decisión desde la interfaz se lleva a la papelera sus opciones y consecuencias, y «Deshacer» las devuelve con sus caminos. Eliminar una sola etapa deja a las consecuencias que salían de ella en la decisión, pero sin camino que llegue a ellas: la vista las muestra aparte como «sin conectar».
- Crear una consecuencia escribe dos archivos (la consecuencia y la etapa de origen). Si el segundo falla, el primero se borra; si el proceso se corta justo entre los dos, queda una consecuencia sin conectar, visible y recuperable desde la interfaz.
- Una decisión con muchas bifurcaciones genera muchos futuros (uno por camino): la vista muestra hasta 200 y avisa si hay más.
- Una decisión sin padre aparece en la Bandeja y, cuando tiene opciones, en el árbol de temas, como cualquier recurso que contiene otros.
- El estado de un futuro (abierto, elegido o descartado) tampoco se guarda: se calcula del descarte de sus etapas y de la elección de la decisión.
- Si el camino elegido cambia después (se le agrega una consecuencia o se elimina una de sus etapas), la elección deja de coincidir con un futuro. No se borra sola: la vista lo avisa y ofrece quitarla.
- «Descartar este futuro» en una fila descarta su última etapa. Si esa etapa es un nodo compartido, se descartan todos los caminos que terminan en ella, y el diálogo lo dice antes.
- Una subdecisión no cambia los futuros de la decisión madre: la etapa que la abre sigue siendo una etapa más de su camino. Lo que se elija en la subdecisión se ve resumido bajo la tarjeta de esa etapa, pero no elige ni descarta nada en la madre.
- Eliminar la decisión madre no elimina sus subdecisiones: quedan como decisiones independientes en «Futuros». Quitar el enlace tampoco las elimina.
- `POST /api/recursos` con `tipo: decision` y `desde` crea la subdecisión y escribe `abre` en la etapa; si lo segundo falla, la decisión se borra.
- **Queda fuera de este ADR:** las sugerencias, que se decidieron después en el [ADR 0013](0013-sugerencias-de-evidencia-por-reglas.md): se calculan por reglas y no se guardan, así que no hay estado «sugerido».
- `relaciones` admite más tipos sin otro cambio de modelo: el grafo del bloque F puede usar un tipo «relacionado» si llega a hacer falta.

## Ampliación del 2026-12-02 · Reabrir con historial y decisiones reemplazadas (G-15)

- **Reabrir una decisión ya no borra la elección.** `POST /api/futuros/quitar-eleccion` (con `motivo` opcional) pasa el `elegido` a una lista `historial` de la decisión, con `reabierta` (fecha) y `motivo_reapertura` (por qué cambió). La decisión queda abierta para volver a elegir. El resumen entrega `historial` ya validado (`historialDe` en `web/futuros.js`).
- **En la interfaz, «Quitar la elección» pasó a ser «Reabrir la decisión»** en las filas, el mapa, el aviso de elección que ya no coincide y el detalle. El botón pregunta por qué. El detalle muestra «Historial · N», con cuántas veces se decidió, y la portada de Futuros dice «Decidida N veces».
- **Una decisión reemplazada no cambia de formato:** se marca con la relación `reemplaza` del [ADR 0014](0014-relaciones-con-tipo-entre-recursos.md), desde la nueva hacia la vieja. La elección de la vieja se conserva como registro. Su tarjeta en Futuros se ve atenuada y con borde punteado, con «Reemplazada por «…»». Su mapa y su detalle avisan y llevan a la que la reemplaza.
