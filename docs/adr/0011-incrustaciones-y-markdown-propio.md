# ADR 0011 · Incrustaciones por id con alias y Markdown interpretado a mano

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

El bloque D pide incrustar un recurso dentro de otro con `![[...]]`, al estilo Obsidian. Dos cosas lo bloqueaban. En Obsidian lo que va entre corchetes es el nombre del archivo, pero aquí la identidad es el `id` y el nombre del archivo es solo un título saneado ([ADR 0004](0004-modelo-de-recurso-y-anidacion.md)): había que decidir a qué apunta una incrustación (D-01). Y para ver una incrustación en su lugar las notas tienen que mostrarse como Markdown interpretado, no como un cuadro de texto: había que decidir si eso justificaba la primera librería del proyecto (D-03, [ADR 0002](0002-sin-framework-ni-dependencias.md)). El usuario tomó las dos decisiones el 2026-12-02.

## Decisión

- **Una incrustación apunta al id y lleva el título como alias:** `![[id|Título]]`. El id hace el enlace exacto aunque haya títulos repetidos o el recurso cambie de nombre; el alias solo sirve para que el archivo se pueda leer fuera de la aplicación. En pantalla siempre se muestra el título actual del recurso, no el alias.
- **El resto de la sintaxis es la de Obsidian:** `#Encabezado` (una sección, hasta el siguiente título de igual o mayor nivel), `#^id` (un bloque), `|300` o `|300x200` (medida de una imagen) y `#page=3&height=400` (página y alto de un PDF).
- **Un destino se resuelve en este orden:** id; nombre de un archivo de imagen o PDF (así escribió la importación las imágenes: `![[hash.png]]`); título exacto, si un solo recurso lo tiene. Si no hay coincidencia o hay varias, la incrustación se muestra como un aviso en su lugar.
- **El id de un bloque se escribe en el recurso de origen** como ` ^abc123` al final del bloque, la primera vez que alguien lo incrusta (`POST /api/recursos/:id/bloque`). Es la única escritura sobre un recurso que no es el que se está editando.
- **El Markdown se interpreta a mano, sin librería.** `web/markdown.js` reconoce un subconjunto: títulos, párrafos, listas, citas, bloques de código, reglas, negrita, cursiva, código en línea, links e incrustaciones. No devuelve HTML: devuelve datos, y la interfaz crea cada elemento y le pone el contenido como texto. Lo que no reconoce (tablas, HTML escrito en la nota) queda como texto.
- **Un solo módulo para interfaz, servidor y pruebas.** El servidor importa `web/markdown.js` para decir qué incrusta cada recurso y para poner ids de bloque; las pruebas lo ejercitan con `node --test`.
- **Las relaciones «Incrusta a» e «Incrustado en» no se guardan:** se calculan al cargar, leyendo los `![[...]]` de cada nota.
- **`frame-ancestors` pasa de `'none'` a `'self'`** para que la aplicación pueda mostrar un PDF propio dentro de la página. Una página ajena sigue sin poder enmarcar nada ([ADR 0008](0008-seguridad-del-servidor-local.md)).

## Consecuencias

- Se mantiene la regla de que ningún texto de un recurso se inserta como HTML: un `<script>` escrito en una nota se ve como texto, y un link solo es enlace si empieza por `http://` o `https://`.
- Las imágenes de otros sitios (`![alt](https://…)`) no se cargan: se muestran como enlace. La política de contenido solo permite imágenes propias.
- Una incrustación escrita a mano por título funciona mientras ese título sea único; la que inserta el autocompletado usa el id y no se rompe al renombrar.
- Si el original se elimina, la incrustación queda como aviso «rota» en su lugar; al restaurarlo vuelve a verse. Una incrustación circular o de más de cuatro niveles también se muestra como aviso.
- El intérprete propio no cubre todo Markdown ni es compatible al cien por ciento con Obsidian (por ejemplo, el id de un bloque al final de una lista nombra la lista completa, no su último elemento). Si hace falta más, se amplía el módulo o se reabre D-03.
- D-03 queda resuelta solo para Markdown: el árbol de Futuros y el grafo volverán a plantear si conviene una librería.

## Ampliación del 2026-12-02 · Links simples `[[...]]` (G-16)

- **`[[id|Título]]`, sin `!`, es un link al recurso, no una incrustación.** Usa la misma referencia (id, alias y, si se quiere, `#sección`) y se resuelve igual: por id, por nombre de archivo o por título exacto. Se ve en línea con el título *actual* del destino y abre su detalle. Si el destino no existe o es ambiguo, se ve el texto escrito marcado como aviso, y el resto de la nota no cambia.
- **«Menciona a» y «Mencionado en» tampoco se guardan:** se calculan al cargar, como «Incrusta a» e «Incrustado en». El servidor entrega en cada resumen la lista `menciona` con los destinos escritos.
- **El autocompletado reacciona a `[[` igual que a `![[`:** lista recursos y, al elegir uno, inserta `[[id|Título]]`, sin secciones ni bloques.
- En el extracto de la lista y en el buscador, un link queda como el título del destino, sin comillas (una incrustación queda «entre comillas»).

## Ampliación del 2026-12-07 · Tablas (G-57)

- **El intérprete reconoce tablas con barras**, sin librería: fila de títulos, fila de guiones y filas de datos. `bloquesDe` devuelve un bloque `tabla` con `titulos`, `alineacion` (`izquierda`, `centro`, `derecha` o ninguna, según `:---`, `:---:` y `---:`), `filas` e `id`, además de `desde`, `hasta` y `crudo`, como los demás bloques. Cada celda pasa por el mismo texto en línea, así que lleva negrita, código, links, menciones e incrustaciones.
- **Qué separa columnas:** una barra suelta. `\|` es una barra del texto, y una barra dentro de `` `código` `` o de `[[id|Título]]` tampoco separa, para que el alias de un link escrito por el autocompletado no rompa la fila (también vale `[[id\|Título]]`, como en Obsidian). Las barras de los bordes son opcionales.
- **Una tabla mal formada queda como texto, entera:** sin fila de guiones, o con una fila de otra cantidad de columnas, se ve igual que antes de G-57. No se rellenan ni se recortan celdas, como haría GFM, para no mostrar una tabla distinta de la escrita. La tabla termina en la primera línea en blanco o sin barras, y una tabla puede empezar justo debajo de un párrafo.
- **Una tabla es un bloque incrustable:** el autocompletado la ofrece como «Tabla: títulos…», y su id se escribe al final de la última fila (` ^abc123`) o en la línea de abajo. Una tabla con solo títulos lleva el id al final de la fila de guiones. El id cierra la tabla: si alguien lo escribe en una fila del medio, las filas que siguen quedan como texto. Una sección incrustada que contiene una tabla también la muestra como tabla.
- En el extracto y en la búsqueda por significado, una tabla aporta el texto de sus celdas, sin las barras ni la fila de guiones.
- En pantalla la tabla va dentro de un recuadro con `overflow-x: auto`: una tabla ancha se desplaza por dentro y la página no se desplaza a lo ancho. El recuadro recibe el foco, para desplazarlo con el teclado, y tiene un nombre para los lectores de pantalla («Tabla de 3 columnas y 2 filas»). Las celdas se crean como elementos con texto, nunca como HTML.
