# ADR 0013 · Sugerencias de evidencia por reglas, calculadas y sin guardar

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

La historia E-G pide que la aplicación sugiera relaciones en Futuros, que las sugerencias se distingan a la vista y que no se guarden hasta aceptarlas. El [ADR 0012](0012-relaciones-con-tipo-y-futuros.md) dejó fuera el tema a la espera de dos definiciones del usuario, que tomó el 2026-12-02: las sugerencias siguen siendo solo por reglas, y la regla es «palabras en común con el título de la etapa, con más peso para lo que está en el mismo tema de la decisión». La clasificación inicial ya se hizo por reglas y sin modelo de lenguaje ([ADR 0007](0007-clasificacion-por-reglas.md)).

## Decisión

- **Se sugiere una sola relación: evidencia para una etapa.** Es la única que une una etapa con los recursos que ya existen; «lleva a» y «abre» las escribe el usuario al armar el mapa.
- **La regla** (`sugerenciasDe` en `web/futuros.js`, sin DOM):
  - Del título de la etapa se toman las palabras que cuentan: sin tildes ni mayúsculas, de tres letras o más, que no sean números ni palabras vacías en español o inglés, y sin la «s» final del plural. Un trozo corto se une al vecino, para que «Node.js», «node js» y «nodejs» sean la misma palabra.
  - Un recurso es candidato si comparte al menos una. Cada palabra en común vale 2 puntos si está en el título del recurso y 1 si solo está en su extracto o en su vista previa.
  - Estar en un tema de la decisión (directamente o por un subtema) suma 2 puntos. Compartir tema sin compartir palabras no alcanza: se sugeriría el tema entero.
  - No se sugieren temas, decisiones, opciones ni consecuencias, ni lo que ya es evidencia de esa etapa.
  - Se muestran las 5 de más puntos; los empates se ordenan por id.
- **No se guarda nada.** La interfaz calcula las sugerencias cada vez que pinta el detalle de una etapa, con los resúmenes que ya tiene en memoria. No hay estado «sugerido» en los archivos ni ruta nueva en el servidor.
- **Aceptar es conectar.** Cada sugerencia tiene «A favor» y «En contra», que llaman al mismo `POST /api/relaciones` de siempre. Desde ahí es una evidencia como cualquier otra.
- **«No sirve» solo oculta.** La sugerencia deja de verse en esa etapa hasta recargar la página; no se escribe en disco.
- **A la vista:** van dentro de «Evidencia», en un recuadro punteado aparte, cada una con la marca «Sugerido» y el porqué («Por: nodejs, código · mismo tema»). No dependen solo del color.

## Consecuencias

- **A favor:** sin dependencias, sin salir a internet y sin datos nuevos que migrar; la regla se prueba como función pura; cambiarla no toca ningún archivo de `datos/`.
- **En contra:** compara palabras, no significados. No encuentra sinónimos ni traducciones («pruebas» no trae «testing») y una etapa con un título genérico trae sugerencias flojas. El plural se quita con una regla simple, que acierta en lo común y no en todo.
- **En contra:** lo ocultado con «No sirve» vuelve al recargar. Si molesta, habría que guardarlo en la etapa, y eso es otra decisión.
- **Límite conocido:** se recorren todos los recursos en cada pintada del detalle de una etapa. Con 729 recursos no se nota; con decenas de miles habría que indexar.
- **Queda abierto:** sugerir con un modelo de lenguaje sigue descartado mientras el usuario no lo pida.
