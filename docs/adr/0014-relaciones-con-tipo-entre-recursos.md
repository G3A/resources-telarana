# ADR 0014 · Relaciones con tipo entre recursos cualquiera

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

La versión 2 (bloque G del [backlog](../backlog.md)) busca que el conocimiento crezca conectado. Hasta aquí, dos recursos se podían unir de cuatro maneras:

- colgando uno del otro (`padres`);
- incrustándolo con `![[…]]` ([ADR 0011](0011-incrustaciones-y-markdown-propio.md));
- enlazándolo con `[[…]]` (G-16);
- dentro de Futuros, con las relaciones con tipo `lleva_a`, `evidencia` y `abre` ([ADR 0012](0012-relaciones-con-tipo-y-futuros.md)), que solo pueden salir de una opción o una consecuencia.

Ninguna dice *qué* relación hay entre, por ejemplo, una tarea y la historia que implementa, o entre un ADR y el que lo reemplaza. G-17 pide relaciones con tipo entre recursos cualquiera. Además, son la base de la trazabilidad (G-18) y del ciclo de vida de un ADR (G-15).

## Decisión

- **Se reutiliza el modelo del ADR 0012:** cada relación se guarda una sola vez, en el recurso de origen, en su lista `relaciones`, como `{"tipo":"implementa","a":"<id>"}`. El sentido contrario no se guarda: la interfaz lo calcula al cargar.
- **Cinco tipos, fijos** (un sexto, `verifica`, se agregó para G-18 en el [ADR 0015](0015-trazabilidad-por-reglas.md)), en `VINCULOS` de `web/futuros.js`. Cada uno tiene un texto para el origen y otro para el destino:

  | Tipo | Se lee desde el origen | Se lee desde el destino |
  |---|---|---|
  | `implementa` | Implementa a | Implementado por |
  | `depende_de` | Depende de | Necesario para |
  | `reemplaza` | Reemplaza a | Reemplazado por |
  | `contradice` | Contradice a | Contradicho por |
  | `relacionado` | Relacionado con | Relacionado con |
  | `verifica` (ADR 0015) | Verifica a | Verificado por |

- **Cualquier recurso puede ser origen o destino**, incluidos temas, imágenes, decisiones y etapas. Las reglas propias de `lleva_a`, `evidencia` y `abre` no cambian: siguen saliendo solo de una etapa.
- **Validaciones:**
  - un recurso no se relaciona consigo mismo;
  - `reemplaza` no puede formar un ciclo (A reemplaza a B, que reemplaza a A);
  - `relacionado`, que es simétrica, no se guarda dos veces en sentidos opuestos;
  - relacionar dos veces lo mismo no duplica la relación.
- **Al eliminar y al borrar,** se sigue el ADR 0012:
  - mientras el destino está en la papelera, la relación se oculta, y vuelve si se restaura;
  - al borrarlo definitivamente, la relación se quita del archivo de cada recurso que lo nombraba, para que no queden ids sin destino. Esto vale también para `lleva_a`, `evidencia` y `abre`.
- **La interfaz** muestra en cada detalle una sección «Relaciones», con las que salen y las que llegan. Cada una se puede quitar desde cualquiera de los dos lados, y se agrega eligiendo el tipo y el otro recurso.

## Consecuencias

- Los tipos son fijos: agregar uno es un cambio de código (una línea en `VINCULOS`) y no algo que el usuario defina. Se eligió así para que la trazabilidad (G-18) pueda razonar sobre tipos conocidos. Si con el uso hace falta un tipo libre, se revisa este ADR.
- Para saber qué llega a un recurso hay que recorrer todos los recursos, igual que con Futuros; con menos de mil recursos es instantáneo.
- Un archivo editado a mano puede traer un tipo desconocido: `relacionesValidas` lo ignora al leer, sin borrarlo.
- G-15 («Reemplazada por») y G-18 (huecos de trazabilidad) se construyen sobre estos tipos, sin nuevo formato de archivo.
