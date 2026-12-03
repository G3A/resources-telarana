# ADR 0021 · Temas sugeridos para lo nuevo, por reglas y sin guardar

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-25 pide que, al abrir un recurso de la Bandeja, se vean hasta 3 temas sugeridos con el porqué («Por: pruebas, contrato»), y que nada se guarde hasta aceptar uno. La historia fija el método: las mismas reglas de las sugerencias de evidencia ([ADR 0013](0013-sugerencias-de-evidencia-por-reglas.md)), sin modelo de lenguaje ([ADR 0007](0007-clasificacion-por-reglas.md)).

La evidencia compara una etapa con recursos. Un tema, en cambio, casi no tiene texto propio: su nombre son dos o tres palabras. Lo que dice de qué trata un tema es lo que ya cuelga de él.

## Decisión

- **La regla** (`temasSugeridos` en `web/sugerir-tema.js`, sin DOM) usa `palabrasDe` del ADR 0013: sin tildes, sin palabras vacías, sin la «s» del plural.
  - Del recurso nuevo se toman sus palabras con peso: 2 si están en el título, 1 si solo están en las notas o en la vista previa.
  - **Nombre del tema:** cada palabra del recurso que está en el nombre del tema vale 3 veces su peso.
  - **Vecinos:** cada recurso que cuelga directamente del tema y comparte palabras con el título del recurso nuevo vale la suma de sus pesos. Solo cuentan los 5 mejores vecinos, para que un tema grande («Pruebas», con 225) no gane solo por tamaño.
  - Sin ninguna palabra en común no se sugiere. Nunca se sugiere un tema del que ya cuelga. Se muestran los 3 de más puntos; los empates se ordenan por id.
  - **El porqué** son las palabras del nombre del tema y las que más se repiten entre sus mejores vecinos (hasta 4), más el título del vecino más parecido: «Por: pruebas, contrato · como «Pruebas por contrato vs pruebas de integración»».
- **Calibrada con los datos de hoy:** se tomó, uno a uno, cada uno de los 631 recursos de `datos/` que tienen tema, se le quitó el tema y se pidió la sugerencia. El primer tema sugerido es uno de los suyos en el 59 % de los casos, y alguno de los 3 en el 78 %; 9 no reciben ninguna. Contar 1, 3, 8 o 12 vecinos, o dar al nombre peso 0, 1 o 5, da resultados peores.
- **El plural desde 4 letras:** `palabrasDe` quitaba la «s» solo en palabras de más de 4 letras, así que «APIs» no coincidía con «API». Ahora la quita desde 4 letras. Afecta también a las sugerencias de evidencia; la calibración subió de 58,3 % a 58,6 % (primer lugar) y de 77,2 % a 77,7 % (entre 3), y las pruebas de evidencia siguen pasando.
- **Dónde se ven:** en el detalle de un recurso sin padres, dentro de «Cuelga de», con el mismo recuadro punteado y la marca «Sugerido» de las sugerencias de evidencia. Cada sugerencia muestra dónde está el tema («Pruebas › Dobles de prueba»), un enlace que lo abre y «Poner aquí».
- **No se guarda nada al sugerir.** Se calcula al pintar el detalle, con los resúmenes que la página ya tiene. «Poner aquí» es el mismo `PATCH` de padres que anidar a mano: queda en el historial y se deshace (ADR 0018), y no marca `clasificado_por` (lo eligió el usuario).

## Consecuencias

- **A favor:** sin dependencias, sin salir a internet, sin datos nuevos; la regla se prueba como función pura y se puede volver a calibrar con el mismo método cuando cambien los datos.
- **En contra:** compara palabras, no significados, como el ADR 0013: «testing» no trae «pruebas». Un título genérico («Video interesante») recibe sugerencias flojas o ninguna.
- **En contra:** la palabra más común del vault («pruebas») aparece en muchos temas. Cuando es la única en común, las 3 sugerencias pueden ser temas de pruebas parecidos entre sí.
- **No hay «No sirve»:** el criterio no lo pide. G-26 (ordenar la Bandeja de a uno) tendrá «Saltar».
- **Límite conocido:** se recorren todos los recursos en cada pintada del detalle de un recurso de la Bandeja. Con 700 no se nota.
