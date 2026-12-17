# Backlog de Telaraña

Actualizado el 2026-12-02. Complementa el [plan](plan.md): allí está el estado general; aquí, el trabajo pendiente con sus criterios de aceptación.

## Cómo leerlo

- **Nivel de detalle.** Los bloques A, B y C están detallados con criterios y tareas. Los bloques D y E se construyen a nivel de historia. El bloque F se detalla cuando le llegue el turno, porque va a cambiar con el uso. El bloque G es la versión 2: cada historia con sus criterios, agrupadas en G1 a G8 (G8, el arnés del agente, se sumó el 2026-12-04).
- **Estados.** `Por verificar` (el código existe, nadie comprobó los criterios), `Pendiente`, `Bloqueada` (espera una decisión), `Hecha`.
- **Cómo se comprobó.** Los bloques A, B, C, D y E se cerraron el 2026-12-02 con dos tipos de evidencia: las pruebas automáticas (`node --test`, hoy 163 pruebas) y una verificación de la interfaz en Edge manejada por un script ([`pruebas/interfaz/`](../pruebas/interfaz/LEEME.md), hoy 171 comprobaciones). Falta lo que ningún script reemplaza: que el usuario la use con sus datos reales.
- **Criterios.** En formato *Dado / Cuando / Entonces*. Una historia está terminada cuando se cumplen todos.

## Definición de «hecho»

Una historia se cierra solo si:

1. Todos sus criterios de aceptación se comprobaron, y quedó anotado cómo (prueba automática o prueba manual en navegador).
2. Lo que toca el servidor tiene una prueba automática en `pruebas/` que corre con `node --test` contra una carpeta de datos de prueba, nunca contra `datos/`.
3. Lo que toca la interfaz se probó en Edge o Chrome, a 1366 px de ancho o más y en una ventana angosta: a mano o con `pruebas/interfaz/verificar.js`.
4. Ningún texto que venga de un recurso se inserta como HTML.
5. Si cambió una decisión de arquitectura, hay un ADR nuevo o actualizado; si cambió una pantalla, el mockup o su título de estado se ajustó.
6. `docs/plan.md` refleja el nuevo estado.

## Orden sugerido

A (verificar lo construido) → B (revisar la clasificación) → C (crear recursos a mano) → D (incrustaciones) → E (futuros) → F (telaraña).

A, B, C, D y E están hechos. F (telaraña) quedó pospuesto por el usuario el 2026-12-02: se retoma cuando, tras usar la aplicación, haya una pregunta que el árbol no resuelva. G-18 propone esa pregunta (la trazabilidad), y F pasa a ser G-19.

Versión 2 (bloque G): G1 (proteger) → G2 (una sola fuente) → G3 (conectar) → G4 (capturar) → G5 (tiempo) → G6 y G7 según el uso; G8 (el arnés del agente, ADR 0030) en paralelo, empezando por G-46 y G-47. Dentro de cada grupo, primero la prioridad A. Las decisiones D-05 (datos fuera de git) y D-06 (vault vivo) se tomaron el 2026-12-02.

---

## Bloque A · Verificar lo construido

### A-01 · Navegar por la Bandeja, Todos y los temas — `Hecha`

Como usuario quiero recorrer mis recursos por tema para encontrar lo que guardé.

**Criterios de aceptación**

1. *Dado* que abro la aplicación, *cuando* termina de cargar, *entonces* veo seleccionada la Bandeja con los recursos que no tienen padre y no son temas.
2. *Dado* el árbol, *cuando* miro la cantidad junto a cada tema, *entonces* coincide con el número de recursos que cuelgan directamente de él.
3. *Dado* un tema con subtemas, *cuando* pulso su flecha, *entonces* se despliegan o pliegan sus subtemas sin cambiar el tema seleccionado.
4. *Dado* un tema seleccionado, *cuando* pulso otro, *entonces* la lista cambia a sus recursos, vuelve a la página 1 y se limpia la selección de casillas.
5. *Dado* un recurso con dos padres, *cuando* abro cualquiera de los dos temas, *entonces* aparece en ambos.

**Comprobado:** los cinco criterios con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos); `GET /api/recursos` con prueba automática en `pruebas/servidor.test.mjs`. De paso se corrigieron dos defectos de aspecto: aparecía el texto «null» en la lista y el detalle, y las cantidades del árbol se salían de su columna.

### A-02 · Buscar, filtrar y paginar la lista — `Hecha`

**Criterios de aceptación**

1. *Dado* un tema abierto, *cuando* escribo en el buscador, *entonces* la lista muestra solo los recursos cuyo título, dirección, nota o metacampos contienen el texto, sin distinguir mayúsculas.
2. *Dado* un tema con links e imágenes, *cuando* pulso el filtro «imagen», *entonces* solo veo imágenes y el contador dice «N de M».
3. *Dado* que hay dominios repetidos, *cuando* pulso el botón de un dominio, *entonces* se filtra por él; *cuando* lo pulso otra vez, *entonces* se quita el filtro.
4. *Dado* una lista de más de 25 recursos, *cuando* elijo «10 por página», *entonces* veo 10, el rango y el total de páginas se recalculan, y la elección se conserva al recargar la página del navegador.
5. *Dado* que estoy en la última página, *cuando* miro el paginador, *entonces* «Siguiente» está deshabilitado.
6. *Dado* un filtro sin resultados, *cuando* miro la lista, *entonces* dice que ningún recurso coincide, y no aparece el paginador.

**Comprobado:** los seis criterios con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). La búsqueda ahora ignora tildes además de mayúsculas («guia» encuentra «Guía»).

**Detalle conocido:** el botón de un dominio filtra buscando ese texto, así que puede mostrar algún recurso más que la cantidad del botón (los que mencionan el dominio en su nota).

### A-03 · Anidar varios recursos de una vez — `Hecha`

Como usuario quiero mover un grupo de recursos a un tema para clasificar rápido.

**Criterios de aceptación**

1. *Dado* tres recursos marcados, *cuando* escribo el nombre de un tema existente y lo elijo, *entonces* los tres quedan con ese tema como padre, se muestra un aviso con la cantidad y la selección se limpia.
2. *Dado* recursos marcados, *cuando* escribo un nombre que no existe y elijo «Crear el tema», *entonces* se crea el tema y los recursos quedan anidados en él.
3. *Dado* un tema marcado junto con otros recursos, *cuando* intento anidarlos dentro de un descendiente de ese tema, *entonces* la operación se rechaza completa con el mensaje de ciclo y ningún archivo cambia.
4. *Dado* que uno de los recursos marcados ya tenía ese padre, *cuando* anido, *entonces* no se duplica el padre.
5. *Dado* que pulso «Seleccionar esta página», *entonces* se marcan solo los recursos visibles en esa página.

**Comprobado:** `POST /api/anidar` (éxito, ciclo, id inexistente, sin escritura parcial, sin duplicar el padre) con prueba automática en `pruebas/servidor.test.mjs`; los cinco criterios con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos).

**Nota:** «anidar» agrega un padre; para quitar el anterior está «Mover a…» (B-02).

### A-04 · Ver y editar el detalle de un recurso — `Hecha`

**Criterios de aceptación**

1. *Dado* un link, *cuando* lo abro, *entonces* veo tipo, fecha, título, dirección como enlace que abre en otra pestaña, la vista previa si existe, sus padres, metacampos y notas.
2. *Dado* una imagen, *cuando* la abro, *entonces* se muestra la imagen guardada en `datos/imagenes/`.
3. *Dado* el título, *cuando* lo cambio y salgo del campo, *entonces* se guarda en el archivo y la lista y el árbol muestran el nuevo título; *cuando* lo dejo vacío, *entonces* se rechaza y se conserva el anterior.
4. *Dado* un padre, *cuando* pulso «Quitar», *entonces* el recurso deja de colgar de él; si era el único, vuelve a la Bandeja.
5. *Dado* los metacampos, *cuando* agrego, renombro, cambio o elimino uno, *entonces* el archivo refleja el cambio y los demás metacampos no se alteran.
6. *Dado* las notas, *cuando* edito y pulso «Guardar notas», *entonces* el cuerpo del archivo cambia y el bloque de origen de Teams se conserva intacto.
7. *Dado* una pantalla de 1100 px o más, *cuando* desplazo la lista, *entonces* el detalle queda fijo y completo a la vista.
8. *Dado* una dirección que no empieza por http o https, *cuando* abro ese recurso, *entonces* se muestra como texto y no como enlace.

**Comprobado:** `PATCH /api/recursos/:id` (cada campo, rechazos, conservación del bloque de origen y de campos desconocidos) con prueba automática en `pruebas/servidor.test.mjs`; los ocho criterios con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). Se corrigió que un título rechazado por vacío se quedaba escrito en pantalla: ahora vuelve el anterior.

### A-05 · Recargar datos — `Hecha`

**Criterios de aceptación**

1. *Dado* que edité un archivo por fuera de la aplicación, *cuando* pulso «Recargar datos», *entonces* la lista y el detalle muestran el cambio sin reiniciar el servidor.
2. *Dado* que el recurso abierto fue eliminado por fuera, *cuando* recargo, *entonces* el detalle se cierra sin error.
3. *Dado* dos archivos con el mismo id, *cuando* recargo, *entonces* se carga uno, y el aviso dice cuántos archivos se omitieron.

**Comprobado:** `POST /api/recargar` con prueba automática en `pruebas/servidor.test.mjs`; criterios 1 y 3 con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). El criterio 2 (el recurso abierto desaparece por fuera) se comprobó en la interfaz por la vía equivalente de eliminar el recurso abierto: el detalle se cierra sin error.

### A-06 · Protecciones del servidor — `Hecha`

Los criterios se comprobaron a mano el 2026-12-01 con peticiones directas. Ver [ADR 0008](adr/0008-seguridad-del-servidor-local.md).

1. Una petición de escritura sin la cabecera `X-Telarana` recibe 403.
2. Una petición con otro anfitrión o con un origen ajeno recibe 403.
3. Una ruta que intenta salir de `web/` o de `datos/imagenes/` recibe 403.
4. El servidor solo escucha en `127.0.0.1`.

**Comprobado:** las cuatro están en `pruebas/servidor.test.mjs` desde el 2026-12-02, junto con una quinta: un campo `archivo` manipulado no puede sacar nada de `datos/imagenes/` ni de `datos/archivos/` al eliminar.

### A-07 · Conjunto de pruebas del servidor — `Hecha`

Habilita la definición de «hecho» del resto del backlog.

**Criterios de aceptación**

1. *Dado* el proyecto recién clonado, *cuando* ejecuto `node --test` en la raíz, *entonces* corren las pruebas sin instalar nada. (Con Node 24 el comando no lleva la carpeta: `node --test pruebas/` falla; sin argumentos encuentra solo los `*.test.mjs`.)
2. *Dado* que corren las pruebas, *cuando* terminan, *entonces* `datos/` no cambió: usan una carpeta temporal mediante `TELARANA_DATOS`.
3. Están cubiertos: lectura y escritura de un recurso (ida y vuelta sin pérdida), validación de ciclos, validación de metacampos, y las protecciones de A-06.
4. Las funciones puras de `extraer.mjs`, `enriquecer.mjs` y `unir.mjs` que hoy se probaron con guiones sueltos tienen su prueba en `pruebas/`.

**Comprobado:** 56 pruebas en `pruebas/servidor.test.mjs`, `pruebas/papelera.test.mjs` y `pruebas/scripts.test.mjs`. El servidor exporta `iniciar({ datos, puerto })`; cada prueba usa una carpeta temporal. `unir.mjs` no tiene funciones exportadas: se prueba ejecutándolo sobre una carpeta temporal. `clasificar.mjs` sigue sin prueba.

---

## Bloque B · Revisar la clasificación

### B-01 · Ver cómo se clasificó cada recurso — `Hecha`

Como usuario quiero encontrar los recursos clasificados con menos certeza para revisarlos primero.

**Criterios de aceptación**

1. *Dado* un recurso clasificado por el programa, *cuando* lo abro, *entonces* el detalle dice si fue por palabras clave o por cercanía.
2. *Dado* un tema, *cuando* activo el filtro «clasificados por cercanía», *entonces* la lista muestra solo esos.
3. *Dado* que cambio a mano los padres de un recurso, *cuando* se guarda, *entonces* deja de figurar como clasificado por el programa.

**Comprobado:** los tres criterios con prueba automática en `pruebas/servidor.test.mjs` y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos).

### B-02 · Mover un recurso de un tema a otro — `Hecha`

**Criterios de aceptación**

1. *Dado* recursos marcados dentro de un tema, *cuando* elijo «Mover a…» y un destino, *entonces* dejan de colgar del tema actual y pasan a colgar del destino; sus otros padres no cambian.
2. *Dado* la misma selección, *cuando* elijo «Agregar a…», *entonces* conservan el tema actual y suman el destino.
3. *Dado* que estoy en la Bandeja o en Todos, *cuando* marco recursos, *entonces* solo se ofrece «Agregar a…», porque no hay tema de origen.
4. *Dado* un movimiento que formaría un ciclo, *entonces* se rechaza completo.

**Comprobado:** los cuatro criterios con prueba automática en `pruebas/servidor.test.mjs` y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). «Mover a…» se elige cada vez: después de mover, la barra vuelve a «Agregar a…» para no sacar nada de un tema por descuido.

### B-03 · Renombrar, unir y vaciar temas — `Hecha`

**Criterios de aceptación**

1. *Dado* un tema, *cuando* le cambio el título, *entonces* sus recursos siguen anidados en él.
2. *Dado* dos temas, *cuando* uno se une al otro, *entonces* todos los recursos y subtemas del primero pasan al segundo y el primero va a la papelera.
3. *Dado* un tema vacío, *cuando* lo elimino, *entonces* va a la papelera; si no está vacío, se me pregunta qué hacer con su contenido.

**Comprobado:** los tres criterios con prueba automática en `pruebas/servidor.test.mjs` y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). Unir está en el detalle del tema («Unir con otro tema») y se puede deshacer. No se permite unir un tema con uno de sus subtemas.

---

## Bloque C · Crear recursos a mano

Mockups de referencia: pantallas 4 a 7 del lienzo. Se construye una versión más simple que la dibujada: sin plantillas heredadas ni sugerencia de destino, que dependen de D-04.

### C-01 · Crear un link — `Hecha`

Como usuario quiero guardar un link sin pasar por Teams.

**Criterios de aceptación**

1. *Dado* que estoy en un tema, *cuando* pulso «Nuevo recurso» y pego una dirección válida, *entonces* se crea un recurso de tipo link anidado en ese tema y aparece en la lista sin recargar.
2. *Dado* que estoy en la Bandeja o en Todos, *cuando* creo un link, *entonces* queda sin padre.
3. *Dado* que no escribo título, *cuando* guardo, *entonces* el título es el dominio y la ruta de la dirección.
4. *Dado* una dirección que no empieza por http o https, *cuando* intento guardar, *entonces* se rechaza con un mensaje y no se crea ningún archivo.
5. *Dado* un link recién creado, *cuando* reviso su archivo, *entonces* tiene id, tipo, título, dirección y fecha de creación, y no tiene bloque de origen.

**Comprobado:** los cinco criterios con prueba automática en `pruebas/servidor.test.mjs` y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos).

### C-02 · Avisar si la dirección ya existe — `Hecha`

**Criterios de aceptación**

1. *Dado* que la dirección ya está en otro recurso, *cuando* la pego en el formulario, *entonces* se muestra cuál es, con la opción de abrirlo.
2. *Dado* ese aviso, *cuando* decido crear de todos modos, *entonces* se crea; el aviso no bloquea.
3. La comparación ignora la barra final y las mayúsculas del dominio.

**Comprobado:** los tres criterios con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). La comparación vive en la interfaz, no en el servidor.

### C-03 · Traer título y descripción al crear un link — `Hecha`

**Criterios de aceptación**

1. *Dado* una dirección pública pegada en el formulario, *cuando* pulso «Traer datos de la página», *entonces* el título se completa con el de la página y se guarda su vista previa.
2. *Dado* que yo ya escribí un título, *cuando* llegan los datos, *entonces* no se sobrescribe.
3. *Dado* una dirección interna o de un sitio que exige sesión, *entonces* el botón no consulta nada y lo dice.
4. *Dado* que la página no responde en 12 segundos, *entonces* el formulario sigue utilizable y se puede guardar sin vista previa.

**Comprobado:** criterios 1 a 3 con prueba automática en `pruebas/servidor.test.mjs` (con una consulta simulada, porque el servicio se niega a consultar direcciones locales) y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos) contra `https://example.com/`. El criterio 4 se comprobó en el servidor (la espera agotada devuelve un mensaje y no un error); en la interfaz no se esperó de verdad los 12 segundos.

**Atención:** es la primera vez que el servidor hace peticiones a internet. Se dispara solo por una acción explícita, nunca al escribir.

### C-04 · Crear una nota o un texto — `Hecha`

**Criterios de aceptación**

1. *Dado* el formulario en tipo «nota», *cuando* escribo título y contenido y guardo, *entonces* se crea el recurso con el contenido como cuerpo del archivo.
2. *Dado* que pego texto sin título, *cuando* guardo, *entonces* el título es la primera línea, cortada a 80 caracteres.
3. *Dado* un título vacío y un contenido vacío, *entonces* no se puede guardar.

**Comprobado:** los tres criterios con prueba automática en `pruebas/servidor.test.mjs` y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos).

**Decisión tomada:** «texto» (lo que vino de Teams) y «nota» (lo creado a mano) siguen siendo dos tipos ([ADR 0010](adr/0010-papelera-creacion-y-subidas-desde-la-interfaz.md)).

### C-05 · Crear una imagen o un PDF — `Hecha`

**Criterios de aceptación**

1. *Dado* el formulario abierto, *cuando* pego una imagen del portapapeles o arrastro un archivo de imagen, *entonces* se guarda en `datos/imagenes/` con su hash como nombre y se crea el recurso de tipo imagen.
2. *Dado* un PDF arrastrado, *entonces* se guarda en `datos/archivos/` y se crea un recurso de tipo pdf titulado con el nombre del archivo.
3. *Dado* un archivo que no es imagen ni PDF, o que pesa más de 20 MB, *entonces* se rechaza con un mensaje y no se guarda nada.
4. *Dado* una imagen idéntica a una ya guardada, *entonces* no se duplica el archivo, pero sí se crea el recurso.
5. *Dado* un PDF, *cuando* abro su detalle, *entonces* puedo abrirlo en otra pestaña.

**Comprobado:** los cinco criterios con prueba automática en `pruebas/servidor.test.mjs` y con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). Pegar y arrastrar se simularon con eventos del navegador. Del criterio 5 se comprobó que el enlace existe y que el servidor entrega el PDF; **falta ver a ojo que el visor del navegador lo abra.**

### C-06 · Borrar entradas (enviar a la papelera) — `Hecha`

Como usuario quiero borrar los recursos que no me sirven, de a uno o varios a la vez, sin riesgo de perderlos por error.

**Criterios de aceptación**

1. *Dado* un recurso sin hijos, *cuando* elijo «Eliminar» y confirmo, *entonces* su archivo pasa a `datos/_papelera/` y desaparece de la lista.
2. *Dado* un recurso con hijos, *cuando* intento eliminarlo, *entonces* se me pregunta si los hijos suben al padre del eliminado o quedan en la Bandeja; no se eliminan en cascada.
3. *Dado* un recurso eliminado, *cuando* otros lo tenían como padre, *entonces* ninguno queda apuntando a un id inexistente.
4. *Dado* una imagen usada por un solo recurso, *cuando* elimino ese recurso, *entonces* el archivo de imagen también va a la papelera.
5. *Dado* varios recursos marcados en la lista, *cuando* elijo «Eliminar seleccionados» y confirmo, *entonces* todos van a la papelera; la confirmación dice cuántos son y cuántos tienen hijos.
6. *Dado* una eliminación en lote, *cuando* alguno de los recursos no se puede eliminar, *entonces* no se elimina ninguno y se indica cuál lo impidió.
7. *Dado* que acabo de eliminar, *cuando* aparece el aviso, *entonces* ofrece «Deshacer» y, al pulsarlo, los recursos vuelven con sus padres originales.
8. *Dado* un recurso en la papelera, *cuando* recargo datos o reinicio el servidor, *entonces* sigue sin aparecer en la lista ni en el árbol.

**Comprobado:** los ocho criterios con prueba automática en `pruebas/servidor.test.mjs`; 1, 2, 3, 5, 7 y 8 también con la verificación en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos). «Deshacer» funciona mientras el servidor siga abierto (recuerda las últimas 20 operaciones); ver [ADR 0010](adr/0010-papelera-creacion-y-subidas-desde-la-interfaz.md).

**Fuera del alcance:** la pantalla de la papelera, que se hizo después en C-07.

### C-07 · Papelera: restaurar y borrar definitivamente — `Hecha`

**Como** usuario, **quiero** ver lo que eliminé, devolverlo o borrarlo del disco, **para** no acumular basura ni depender de mover archivos a mano.

**Criterios de aceptación**

1. *Dado* recursos eliminados, *cuando* abro «Papelera» en el árbol, *entonces* veo cada entrada con su título, tipo y nombre de archivo, incluidas las de sesiones anteriores.
2. *Dado* varias entradas marcadas (o «Seleccionar todo»), *cuando* elijo «Borrar definitivamente» y confirmo, *entonces* sus archivos y sus imágenes o PDF sin otro uso desaparecen del disco; si cancelo, no se borra nada.
3. *Dado* una selección con un nombre que no está en la papelera, *cuando* pido borrar o restaurar, *entonces* se rechaza todo y no se toca ningún archivo.
4. *Dado* una entrada de la papelera, *cuando* elijo «Restaurar», *entonces* vuelve a `datos/recursos/` con su imagen o PDF y con los padres que aún existen.
5. *Dado* una entrada cuyo id o nombre de archivo ya está en uso, *cuando* la restauro, *entonces* se rechaza y sigue en la papelera.
6. *Dado* una eliminación con «Deshacer» pendiente, *cuando* borro definitivamente sus archivos, *entonces* ese «Deshacer» deja de estar disponible.

**Comprobado:** los seis con prueba automática en `pruebas/papelera.test.mjs`; 1, 2 y 4 también en Edge a 1366 px y 420 px sobre una copia de los datos (2026-12-02). El borrado definitivo no tiene «Deshacer»: es la única acción irreversible de la aplicación.

### C-08 · Papelera: ver una entrada antes de decidir — `Hecha`

Pedida por el usuario el 2026-12-02: en la papelera solo se veía el título y el nombre de archivo, y no se podía saber qué era una entrada sin restaurarla.

**Como** usuario, **quiero** abrir una entrada de la papelera y ver su contenido, **para** decidir si la restauro o la borro sin tener que devolverla primero.

**Criterios de aceptación**

1. *Dado* una entrada de la papelera, *cuando* pulso su título, *entonces* se abre a la derecha un detalle de solo lectura (tipo, fecha, título, link, notas interpretadas como Markdown, metacampos y vista previa), y la entrada no queda marcada ni sale de la papelera.
2. *Dado* ese detalle, *entonces* dice en qué temas estaba y ofrece «Restaurar» y «Borrar definitivamente» solo para esa entrada.
3. *Dado* una imagen o un PDF eliminados, *cuando* abro la entrada, *entonces* se ven desde la papelera; si otro recurso vivo sigue usando ese archivo, se ven desde su carpeta.
4. *Dado* un nombre que no está en la papelera o una ruta que sale de ella, *cuando* se pide al servidor, *entonces* responde 403 o 404 y no entrega nada.

**Comprobado:** 1, 3 y 4 con prueba automática en `pruebas/papelera.test.mjs` (`GET /api/papelera/<archivo>` y `/papelera/imagenes|archivos/…`); 1, 2 y 3 en Edge con `pruebas/interfaz/verificar.js` (C-08.1 a C-08.4) sobre una copia de los datos (2026-12-02). Para que la verificación no dependa de cuánto quede en la Bandeja real, `preparar.mjs` agrega a la copia 15 textos de relleno sin tema. El usuario la confirmó con sus datos reales el mismo día.

---

## Bloque D · Incrustaciones — `Hecha`

Mockup: pantalla 8. Las decisiones D-01 y D-03 se tomaron el 2026-12-02 y están en el [ADR 0011](adr/0011-incrustaciones-y-markdown-propio.md): una incrustación se escribe `![[id|Título]]` y el Markdown se interpreta con un módulo propio, sin librería.

| Historia | Criterio general | Estado |
|---|---|---|
| D-0 · Ver las notas como Markdown | Las notas se muestran interpretadas; «Editar notas» abre el cuadro de texto. Nada de lo escrito se inserta como HTML | Hecha |
| D-A · Incrustar un recurso completo con `![[...]]` | El contenido incrustado se ve en el lugar, de solo lectura, con enlace al original, y cambia cuando cambia el original | Hecha |
| D-B · Incrustar una sección o un bloque | `#Encabezado` y `#^id` muestran solo esa parte; el id de bloque se agrega al origen al incrustar | Hecha |
| D-C · Incrustar una imagen con tamaño | `\|300` y `\|300x200` fijan el ancho o ambas medidas | Hecha |
| D-D · Incrustar un PDF con página y alto | `#page=3&height=400` abre en esa página con ese alto | Hecha; falta verlo a ojo con un PDF real |
| D-E · Autocompletar al escribir `![[` | Se listan recursos, secciones y bloques; solo se puede elegir algo que existe | Hecha |
| D-F · Incrustación rota o circular | Se muestra un aviso en el lugar y la página sigue funcionando | Hecha |
| D-G · Ver «Incrusta a» e «Incrustado en» | El detalle lista ambas direcciones | Hecha |

**Comprobado:** el intérprete, las referencias, las secciones, los bloques y la resolución de destinos con 14 pruebas automáticas en `pruebas/markdown.test.mjs` (incluye `POST /api/recursos/:id/bloque` y que un link que no es http(s) nunca se vuelve enlace); las siete historias con 12 comprobaciones nuevas en Edge con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos).

**Detalles conocidos:**

- El autocompletado está en las notas del detalle y en el contenido de una nota nueva, no en la nota de un link nuevo.
- Quien escribe una incrustación a mano puede poner cualquier cosa: si no existe, se ve como aviso (D-F). «Solo se puede elegir algo que existe» vale para el autocompletado.
- Del PDF incrustado se comprobó que el marco apunta a la página pedida y tiene el alto pedido, con un PDF de prueba vacío; no se vio un PDF real dentro del visor.
- El mockup de la pantalla 8 no se ajustó a lo construido.

## Bloque E · Futuros — `Hecha`

A nivel de historia. Mockups: pantallas 9 y 10. Las decisiones D-02 y D-03 se tomaron el 2026-12-02 y están, con el modelo de relaciones con tipo, en el [ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md).

| Historia | Criterio general | Estado |
|---|---|---|
| E-A · Crear una decisión con opciones | Una decisión es un recurso; sus opciones cuelgan de ella | Hecha |
| E-B · Encadenar consecuencias con «lleva a» | Cada etapa admite varias ramas, a cualquier profundidad, con condición opcional | Hecha |
| E-C · Conectar recursos como evidencia | A favor o en contra de una opción o consecuencia | Hecha |
| E-D · Ver los futuros en filas | Cada camino de la raíz a una punta es una fila con su estado | Hecha |
| E-E · Ver los futuros en árbol | Ramas plegables, subdecisiones y nodos compartidos | Hecha: el mapa tiene ramas plegables, marca los nodos compartidos y muestra las subdecisiones bajo la etapa que las abre |
| E-F · Descartar y elegir | Descartar una etapa descarta lo que pasa por ella y exige un motivo; elegir registra cuál, cuándo y qué se descartó | Hecha |
| E-G · Sugerir relaciones por reglas | Las sugerencias se distinguen a la vista y no se guardan hasta aceptarlas | Hecha: el detalle de una etapa sugiere evidencia por palabras en común con su título y por tema ([ADR 0013](adr/0013-sugerencias-de-evidencia-por-reglas.md)) |

**Comprobado (E-A a E-D y E-F):** las reglas, la API y los rechazos con 19 pruebas automáticas en `pruebas/futuros.test.mjs`; las historias con 38 comprobaciones nuevas en Edge (12 del mapa y 5 de las subdecisiones) con `pruebas/interfaz/verificar.js` (1366 px y 420 px, sobre una copia de los datos).

**Rediseño para crear futuros (2026-12-02, a pedido del usuario: lo más simple posible, sin perder funciones y muy visual):**

- El árbol de la izquierda tiene una entrada fija **«Futuros»**. Su portada pide una sola cosa, «¿Qué necesitas decidir?», con el tipo de decisión como fichas, y debajo lista las decisiones como tarjetas con su resumen.
- Una decisión se abre en el **mapa**: las opciones a la izquierda y lo que sigue a cada una hacia la derecha, unidas por líneas. Se crea escribiendo y pulsando Enter, sin diálogos: el cuadro queda abierto para la siguiente. El «+» de cada tarjeta agrega lo que pasa después, con su condición.
- Cada punta del mapa es un futuro, con su estado y los botones «Elegir» y «Descartar». El camino elegido queda resaltado y lo descartado, atenuado. Una rama se pliega y dice cuántos futuros guarda.
- No se perdió nada: la vista de filas sigue en la ficha «Filas», el detalle de cada tarjeta conserva evidencia, criterios, condiciones y conexión con una consecuencia que ya existe, y «Nuevo recurso › Decisión» sigue ahí para crear una decisión dentro de un tema.
- Una decisión sin tema ya no cuenta en la Bandeja ni aparece entre los temas: vive en «Futuros».

**Subdecisiones (2026-12-02; el usuario confirmó que una etapa puede abrir otra decisión):**

- En el mapa, el «+» de una tarjeta tiene el botón «Es otra decisión»: lo escrito se abre como una decisión propia en vez de una consecuencia. Desde el detalle de la etapa también se abre una nueva o se enlaza una que ya existe.
- La subdecisión aparece bajo la tarjeta de la etapa, con un resumen de cómo va (cuántos futuros tiene o cuál se eligió). Al entrar, su cabecera dice de qué etapa sale y lleva de vuelta a la decisión madre.
- Hereda el tema y el tipo de la decisión madre, y se rechaza que una decisión termine abriéndose a sí misma.

**Detalles conocidos:**

- En el mapa, un nodo compartido se dibuja una vez en cada camino que pasa por él, con la marca «compartida»; no se dibuja como un solo nodo con varias entradas.
- El mapa crece hacia la derecha: con caminos largos o con el detalle abierto se desplaza a lo ancho dentro de su recuadro.
- Al crear una decisión se elige su tipo (técnica, personal, de negocio o sin criterios fijos), que trae los criterios por defecto. Cada etapa se valora en cada criterio con Bajo, Medio o Alto; el valor es un metacampo de la etapa.
- Los nodos compartidos se crean desde el detalle de una etapa («conectar con una consecuencia que ya existe»).
- Una consecuencia a la que ninguna opción llega se muestra aparte, como «sin conectar».
- Eliminar una decisión se lleva a la papelera sus opciones y consecuencias; esto se hizo sin historia propia y lo cubre `verificar.js`.
- Lo que se elige en una subdecisión no elige ni descarta nada en la decisión madre; solo se ve resumido bajo la etapa. Eliminar la decisión madre no elimina sus subdecisiones.
- Descartar se hace desde la fila («Descartar este futuro» descarta su última etapa) o desde el detalle de cualquier etapa; siempre pide el motivo y se puede reabrir. Elegir se hace desde la fila; el motivo es opcional.
- Elegir un futuro no descarta los demás: pueden seguir abiertos, como en el mockup.
- Si el camino elegido cambia después de elegirlo, la vista avisa que la elección ya no coincide con ningún futuro y ofrece reabrir la decisión (desde G-15, la elección queda en su historial).
- Los mockups de las pantallas 9 y 10 muestran las sugerencias de otra forma que la construida.

**Sugerencias (E-G, 2026-12-02; el usuario confirmó que son solo por reglas: palabras en común con el título de la etapa, con más peso para el mismo tema de la decisión):**

- En el detalle de una opción o consecuencia, dentro de «Evidencia», un recuadro punteado lista hasta 5 recursos sugeridos, cada uno con la marca «Sugerido» y el porqué («Por: nodejs, código · mismo tema»).
- «A favor» y «En contra» la aceptan: se guarda como cualquier otra evidencia y deja de sugerirse. «No sirve» la oculta en esa etapa hasta recargar la página.
- Nada se escribe hasta aceptar: las sugerencias se calculan en la interfaz y no existen en los archivos.
- Solo se sugiere evidencia; no se sugieren consecuencias ni conexiones entre etapas.
- **Comprobado:** 3 pruebas automáticas (la regla y que la etapa no cambia hasta aceptar) y 4 comprobaciones en Edge sobre una copia de los datos.

## Bloque F · Telaraña — `Hecha` (como G-19)

| Historia | Criterio general |
|---|---|
| F-A · Ver el vecindario de un recurso como grafo | Parte del recurso elegido y muestra sus conexiones directas |
| F-B · Expandir por clic y resaltar conexiones | Abrir un nodo trae sus vecinos; seleccionar atenúa el resto |
| F-C · Distinguir tipos de conexión | Contiene, relacionado e incrusta se diferencian sin depender solo del color |

**Pospuesta por el usuario el 2026-12-02:** todavía no había una pregunta que el árbol no resolviera. G-18 la definió (la trazabilidad), y el bloque se construyó ese mismo día como G-19 ([ADR 0016](adr/0016-telarana-grafo-a-mano.md)).

---

## Bloque G · Versión 2: que el conocimiento evolucione — `Pendiente`

Definido el 2026-12-02 en la noche, a partir de una mesa de expertos que evaluó la primera versión con los seis sombreros de De Bono: arquitectura de software, desarrollo senior, liderazgo técnico, innovación, UX, UI, arquitectura de información, QA, seguridad, producto y DevOps. La pregunta fue qué le falta a la aplicación para que los recursos, empezando por el vault que la describe a ella misma (`ejemplos/proyecto-desde-cero/`), crezcan y envejezcan dentro de ella en lugar de regenerarse con un script.

La mesa coincidió en tres líneas, que dan el orden de los grupos:

1. **Proteger lo construido** (G1): el proyecto no está en git y «Deshacer» se pierde al cerrar el servidor.
2. **Una sola fuente** (G2): hoy `docs/` y el vault describen la aplicación por separado, con otra numeración de ADR, y `--rehacer` borra lo que se edite a mano en el vault.
3. **Conexiones y tiempo** (G3 a G5): sin links simples, relaciones con tipo, estados y repaso, el conocimiento viejo pesa igual que el vigente.

Lo vistoso (grafo, IA, modo oscuro) va después y se justifica con el uso (G6 y G7).

**Prioridad:** A (antes de seguir), M (media), B (baja o exploratoria). **Origen:** quién lo planteó en la mesa. Las historias que dependen de una decisión del usuario están `Bloqueada` y la decisión está en la tabla «Decisiones que bloquean» (D-04 y D-06 a D-10).

### G1 · Proteger lo construido

#### G-01 · Versionar el proyecto en git — `Hecha` · A · DevOps, Líder técnico

**Como** usuario, **quiero** que cada cambio del código, la documentación y el vault quede en un historial, **para** volver atrás si un script o un error de mano estropea algo.

1. *Dado* el proyecto, *cuando* ejecuto `git status` en la raíz, *entonces* responde un repositorio con el código, `docs/`, `ejemplos/` y `pruebas/`.
2. *Dado* el `.gitignore`, *entonces* excluye `respaldos/`, `.playwright-cli/` y lo que la D-05 decida sobre `datos/`.
3. *Dado* el primer commit, *cuando* clono el repositorio en otra carpeta y corro `node --test`, *entonces* las pruebas pasan sin instalar nada.

**Hecho el 2026-12-02 (D-05: datos fuera de git).** Repositorio local en la rama `main`, todavía sin repositorio remoto. Además de los criterios:

- `.gitattributes` fija LF para el texto, como lo escriben el servidor y los scripts, y marca como binarios los PDF e imágenes. Sin esto, la conversión a CRLF de la configuración global de git corrompía los PDF del vault al clonar.
- El id del tenant y el de la aplicación de Entra ID salieron de `extraer.mjs`: ahora los lee de `TELARANA_TENANT` y `TELARANA_CLIENT_ID`. Así no quedan en el historial, que es público si el repositorio se publica.
- `prueba-acceso.mjs` se movió a `respaldos/retirados/`, fuera del repositorio, porque llevaba los mismos ids (G-11).
- Se agregó un `package.json` sin dependencias que declara `"type": "module"`. El primer clon, hecho en una carpeta temporal, falló sus 5 archivos de prueba: un `package.json` de una carpeta superior (`AppData/Local/Temp`) declaraba `"commonjs"`, y Node leía `web/futuros.js` como CommonJS. Antes, el proyecto dependía de que ninguna carpeta superior tuviera un `package.json`.
- La identidad de git (`user.name` y `user.email`) está en la configuración local del repositorio, no en la global.

**Comprobado:** `git status` responde en la raíz; `git check-ignore` confirma que `datos/`, `respaldos/` y `.playwright-cli/` quedan fuera; ningún archivo del índice contiene los ids; un clon en una carpeta temporal pasa `node --test` sin instalar nada y abre el PDF del vault con los mismos bytes que el original.

#### G-02 · Una prueba que genera el vault de ejemplo — `Hecha` · A · QA

**Como** desarrollador, **quiero** que `node --test` construya el vault de ejemplo, **para** que cualquier cambio en la API que lo rompa se vea antes de llegar al usuario.

1. *Dado* `node --test`, *cuando* corre, *entonces* una prueba ejecuta `crear-ejemplo.mjs` sobre una carpeta temporal y nunca sobre `ejemplos/` ni `datos/`.
2. *Dado* el vault generado, *entonces* la prueba comprueba la cantidad de recursos, que cada ADR es una decisión con camino elegido y que ninguna incrustación queda rota.
3. *Dado* un cambio en el servidor que rechaza una llamada del script, *cuando* corro las pruebas, *entonces* fallan con el mensaje del rechazo.

**Hecho el 2026-12-02.** `pruebas/ejemplo.test.mjs` ejecuta el script hacia una carpeta temporal y revisa el resultado con el mismo servidor que usa la aplicación. Comprueba:

- 124 recursos.
- Los ADR 0001 a 0005 son decisiones con camino elegido, dentro del tema de ADR, y tienen las secciones Contexto, Decisión y Consecuencias.
- Cada incrustación resuelve su destino, sin ambigüedad, como lo hace la interfaz, y la sección o el bloque pedidos existen. Un PDF pedido por página es un PDF. Hay 20 o más incrustaciones revisadas.

**Lo que encontró en su primera corrida:** «Registro de riesgos» incrustaba `#^regla-datos` de «Estrategia de pruebas», pero ese id estaba al final del *primer* ítem de una lista. El intérprete solo reconoce un id al final del *último* ítem, y ahí nombra la lista entera. La incrustación se veía como aviso desde que se creó el vault. Se corrigió en el script y en el vault vivo: la regla pasó a ser un párrafo propio con su id.

**Comprobado:** pasa en 1 s dentro de `node --test` (100 pruebas). Para el criterio 3 se quitó a propósito `consecuencia` de los tipos que el servidor acepta: la prueba falló con «crear-ejemplo.mjs falló: Error: POST /api/recursos: Tipo de recurso desconocido.» y después se restauró `servidor.mjs`.

#### G-03 · Integración continua — `Hecha` (depende de G-01) · M · DevOps

El 2026-12-03 el usuario decidió no crear el repositorio remoto por ahora ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)). El 2026-12-16 se creó, público, en GitHub: `G3A/resources-telarana`. Esta historia ya no espera nada.

1. *Dado* un commit enviado al repositorio remoto, *cuando* llega, *entonces* corre `node --test` y el resultado queda visible en el commit.
2. *Dado* una prueba que falla, *entonces* el commit queda marcado en rojo con el nombre de la prueba.
3. La integración no instala dependencias: solo Node.

**Hecho el 2026-12-17**, con el [ADR 0033](adr/0033-integracion-continua-con-github-actions.md).

- **Workflow:** `.github/workflows/pruebas.yml` corre `node --test` con Node 24 en `ubuntu-latest` y `windows-latest` con cada push y cada pull request. Solo usa `actions/checkout@v7` y `actions/setup-node@v7`, y los permisos son de solo lectura.
- **Reportero:** `scripts/reportero-github.mjs` (sin dependencias) convierte cada prueba que falla en una anotación `::error` con el nombre, el archivo y la línea. Así el commit queda en rojo con el nombre de la prueba (criterio 2).
- **Lo que encontró la primera corrida en Linux, y no las pruebas:** una ruta con `..\` (`/imagenes/..%5c..%5cservidor.mjs`) daba 403 en Windows y 404 en Linux, porque en Linux `\` no separa carpetas. No salía de la carpeta, pero el contenedor de Docker también corre en Linux. Ahora `estatico()` del servidor rechaza con 403 cualquier ruta con barra invertida, en los dos sistemas.
- **Sin preguntar:** Linux y Windows a la vez (Docker corre en Linux y el usuario trabaja en Windows); un push nuevo a la misma rama cancela la corrida anterior; tope de 15 minutos; sin Dependabot.
- **Comprobado:**
  - 4 pruebas nuevas en `pruebas/integracion-continua.test.mjs`. Dos corren `node --test` de verdad con el reportero sobre una prueba que falla y otra que pasa; las otras dos revisan el escape de los mensajes y el workflow como texto. La suite tiene 375.
  - Con el comando exacto del workflow: 375 de 375 en Windows, y 375 de 375 en Linux (`node:24` en Docker, sobre una copia limpia del repositorio, sin `datos/`). La primera vez en Linux, el reportero marcó como `::error` las pruebas que fallaban, con su archivo y su línea.
  - Al cerrar, en Windows falló 1 prueba en una corrida y no se repitió en las 3 siguientes. La primera corrida en GitHub la nombró: G-23 «lo que ya estaba en la entrada se trae al arrancar» (`pruebas/entrada.test.mjs`), la misma que falló en G-57. Era una carrera de la prueba: el recurso entra al índice un instante antes de que el original salga de la entrada, y la prueba listaba la carpeta sin esperar ese movimiento. Ahora espera ese dato. Linux pasó en verde desde la primera corrida.
  - No cambia nada en pantalla: no hay pasos nuevos en Edge.

#### G-04 · Respaldo automático antes de un script que escribe — `Hecha` · M · DevOps

Lo pidió la retrospectiva de la iteración 1 del vault. Hasta ahora se hacía a mano.

1. *Dado* `unir.mjs --aplicar` o `clasificar.mjs --aplicar`, *cuando* empiezan, *entonces* copian `recursos/` e `imagenes/` a `respaldos/<script>-<fecha>/` antes de escribir.
2. *Dado* que el respaldo falla (disco lleno, sin permiso), *entonces* el script se detiene sin escribir nada.
3. *Dado* más de 10 respaldos del mismo script, *entonces* el script avisa cuánto ocupan; no borra ninguno por su cuenta.

**Hecho el 2026-12-02.** Lo hace el módulo nuevo `respaldo.mjs`:

- Copia `recursos/` e `imagenes/` a `respaldos/<script>-AAAAMMDD-HHMMSS/`.
- Comprueba que la copia tenga la misma cantidad de archivos y de bytes.
- Deja un `LEEME.txt` que dice de qué carpeta salió y cómo volver a ese estado.
- Si algo falla, el script termina con «No se pudo hacer el respaldo… No se escribió nada.».

Cuándo respalda cada script:

| Script | Cuándo respalda |
|---|---|
| `unir.mjs --aplicar` | Si hay algo que unir o retirar |
| `clasificar.mjs --aplicar` | Si hay algo que clasificar |
| `enriquecer.mjs` | Si hay links por consultar; también reescribe recursos, aunque los criterios no lo nombraban |

Una simulación (sin `--aplicar`) no respalda. `extraer.mjs` no respalda, porque solo agrega archivos nuevos y nunca sobrescribe.

Los respaldos van a `respaldos/` de la raíz, que está fuera de git, o a la carpeta de `TELARANA_RESPALDOS`. Las pruebas usan esa variable para no tocar los respaldos del proyecto.

**Comprobado:** 4 pruebas en `pruebas/respaldo.test.mjs` (la suite tiene 107):

- que la copia queda igual a como estaban los archivos antes de escribir, incluida la imagen;
- que `clasificar.mjs` respalda con `--aplicar` y no en la simulación;
- que un respaldo imposible (la carpeta de respaldos es un archivo) detiene `unir.mjs` sin escribir ni crear la papelera;
- que con 12 respaldos de `unir` se avisa del tamaño, no se borra ninguno y los de otro script no cuentan.

`enriquecer.mjs` no tiene prueba propia porque consultaría internet. Usa la misma función, llamada antes del primer guardado.

La nota «Respaldos y recuperación» del vault vivo se actualizó con la API para describir el respaldo automático.

#### G-05 · Operaciones de varios archivos que se recuperan si se cortan — `Hecha` · M · Chief architect

1. *Dado* anidar o mover en lote, *cuando* el proceso se corta a mitad de la escritura, *entonces* al arrancar el servidor detecta la operación incompleta y la termina o la revierte.
2. *Dado* esa recuperación, *entonces* el aviso al arrancar dice qué operación era y qué hizo con ella.
3. Una prueba automática corta la operación a mitad (simulando el error de escritura) y comprueba los dos criterios anteriores.

#### G-06 · «Deshacer» que sobrevive al reinicio y cubre más operaciones — `Hecha` · M · Desarrollador senior

1. *Dado* que eliminé un recurso y reinicié el servidor, *cuando* abro el historial de operaciones, *entonces* puedo deshacer esa eliminación.
2. *Dado* anidar, mover o editar título, padres, metacampos o notas, *cuando* pulso «Deshacer», *entonces* el recurso vuelve a como estaba.
3. *Dado* un recurso que cambió después de la operación, *cuando* intento deshacerla, *entonces* se rechaza con un mensaje en vez de pisar el cambio nuevo.

**G-05 y G-06 hechas juntas el 2026-12-02**, con el [ADR 0018](adr/0018-diario-de-operaciones.md): las dos salen del mismo diario de operaciones.

- **Diario:** `operaciones.mjs`, en `_operaciones/` de la carpeta de datos.
  - Antes de escribir, la operación anota el contenido anterior de cada archivo y cada movimiento (`en-curso-<id>.json`, forzado al disco).
  - Al terminar, la anotación pasa a `historial/` con el antes y el después. Se guardan 50.
- **Recuperación (G-05):** al arrancar, lo que quedó en curso se revierte en orden inverso. Se eligió revertir y no terminar, porque revertir solo necesita lo anotado. Lo que ya estaba en el historial solo se cierra. Se quitan los temporales de una escritura cortada. El aviso sale en la consola, una vez en la interfaz y arriba de «Historial».
- **Qué se anota:** anidar y mover en lote, eliminar, unir temas, restaurar desde la papelera, crear una consecuencia o subdecisión (dos archivos) y editar un recurso. Si algo falla a mitad, se revierte en el momento y el índice se vuelve a leer del disco.
- **«Deshacer» (G-06):** `POST /api/deshacer` (y `/api/restaurar`, el nombre de antes) lee el historial, así que sirve después de reiniciar.
  - Solo procede si cada archivo sigue como lo dejó la operación. Si no, el mensaje nombra el recurso que cambió.
  - Deshacer también se anota.
  - El aviso de editar, anidar y mover ahora ofrece «Deshacer», y la vista «Historial» lista las operaciones con «Deshacer», «Deshecha» o «No se puede» y el motivo.
- **Escrituras de a una:** el servidor pone en cola las peticiones que escriben, salvo «Traer datos de la página».
- **Cambia la API:** `POST /api/anidar` responde `{ recursos, operacion }` y `PATCH` agrega `operacion`. Las pruebas de anidar se ajustaron a eso. `pruebas/ayuda.mjs` tiene `reiniciar()`.

**Comprobado:**

- 15 pruebas automáticas en `pruebas/operaciones.test.mjs` (la suite tiene 191):
  - el diario sin servidor (orden inverso y archivo escrito después de moverlo);
  - un error simulado a mitad de anidar y de mover a la papelera (G-05.3);
  - cortes simulados que se revierten al arrancar, con el mensaje (G-05.1 y .2), y uno que ya había terminado;
  - una consecuencia que no queda suelta;
  - deshacer después de reiniciar (G-06.1);
  - deshacer editar, anidar y mover (G-06.2);
  - el rechazo si cambió después y si el archivo salió de la papelera (G-06.3);
  - deshacer una restauración;
  - el límite de 50 y la cabecera propia.
- Las pruebas que ya existían de «Deshacer» (eliminar con hijos e imagen, unir temas, evidencia que vuelve) pasan sin cambios con el diario.
- 6 comprobaciones nuevas en Edge (G-05.1, G-05.2, G-06.1, G-06.2, G-06.3 y 420 px). `preparar.mjs` deja en la copia una operación a medias que el servidor debe revertir al arrancar.
  - Tres corridas completas sobre copias nuevas: 185 de 185 en las tres.
  - Otra corrida se colgó dentro de playwright-cli y no dio resultados; no se identificó la causa.

#### G-07 · Filtro de direcciones internas por IP resuelta — `Hecha` · M · Seguridad

1. *Dado* un nombre público que resuelve a `127.0.0.1`, `10.x`, `192.168.x` o `169.254.x`, *cuando* pido «Traer datos de la página», *entonces* se rechaza.
2. *Dado* un nombre validado, *entonces* la conexión se hace a la misma IP que se validó, no a una segunda resolución.
3. Pruebas automáticas cubren los dos criterios con un resolvedor simulado, sin salir a internet.

**Hecho el 2026-12-02** ([ADR 0010](adr/0010-papelera-creacion-y-subidas-desde-la-interfaz.md), ampliado). En `enriquecer.mjs`, que usan tanto el servidor como el script:

- `esIpPublica` clasifica una IP: además de las cuatro redes del criterio, rechaza `0.x`, `172.16–31.x`, `100.64/10`, `192.0.0/24`, multidifusión, y en IPv6 `::1`, `fc00::/7`, `fe80::/10`, `ff00::/8`, todo lo que empieza en `0000` y las IPv4 dentro de IPv6.
- `resolverPublica` resuelve el nombre una vez y rechaza si alguna de sus IP es interna.
- `pedir` deja `fetch` y conecta con `http`/`https` y un `lookup` fijo (`lookupFijo`), que entrega la IP validada sin volver a resolver. Cada redirección se valida de nuevo.
- El servidor responde «La dirección apunta a una red interna: no se consultó.»; la interfaz muestra ese motivo como ya mostraba el de un nombre interno.

**Comprobado:**

- 10 pruebas en `pruebas/direcciones.test.mjs` (la suite tiene 163), con un resolvedor y un `http` simulados:
  - la tabla de IP públicas e internas;
  - un nombre público que resuelve a cada red interna se rechaza, y basta una respuesta interna entre varias;
  - `pedir` no llega a conectar;
  - con un DNS que responde una IP pública y después `127.0.0.1`, se resuelve una sola vez y se conecta a la pública;
  - una redirección hacia un nombre interno se rechaza sin conectar;
  - `/api/vista-previa` responde «no se consultó».
- Una prueba con el `http` real de Node contra un servidor local: con `lookupFijo`, un nombre que no existe en ningún DNS llega a la IP fijada y la cabecera `Host` conserva el nombre.
- En Edge, una corrida completa de `verificar.js` tras el cambio: 171 de 171, incluida C-03.1, que trae la vista previa de example.com por el servidor.
- Contra internet, con `node enriquecer.mjs --prueba`: example.com, GitHub (también desde `http://`, con redirección), un canal de YouTube (cabeceras grandes) y un video por oEmbed dan su vista previa como antes.

#### G-08 · Pruebas de `clasificar.mjs` y de `unir.mjs` por funciones — `Hecha` · M · QA, Desarrollador senior

1. *Dado* `clasificar.mjs`, *entonces* sus reglas (palabras clave con peso del título y cercanía de 5 minutos) tienen pruebas sobre una carpeta temporal.
2. *Dado* `unir.mjs`, *entonces* exporta sus funciones puras y cada una tiene su prueba, además de la que lo ejecuta completo.

**Hecho el 2026-12-02.** Los dos scripts exportan sus reglas como funciones que no leen ni escriben archivos, y solo se ejecutan si se llaman directamente, con la misma guarda que `extraer.mjs` y `enriquecer.mjs`:

- `clasificar.mjs`: `normal`, `puntuar`, `partesDe` (las partes del recurso con su peso, en `PESOS`), `fechaDe`, `enBandeja`, `porPalabras`, `porCercania` y `clasificar`, que aplica las dos reglas en orden.
- `unir.mjs`: `datosDeOrigen`, `conNota`, `nuevoPlan`, `unirCitas`, `unirDuplicados`, `idFinal`, `reapuntar` y `planificar`, que aplica las tres etapas. Trabajan sobre un «plan» en memoria; la lectura de `datos/`, el respaldo y la escritura quedaron en la función principal.

Antes de escribir las pruebas se comparó la simulación de la versión anterior con la nueva sobre `datos/`, el vault de ejemplo y una copia del respaldo más antiguo (17 recursos en la Bandeja): la salida es idéntica en los tres.

**Comprobado:** 26 pruebas nuevas (la suite tiene 153):

- `pruebas/clasificar.test.mjs` (13): que el título pesa 3, la dirección 2, la nota y la página 1; que una palabra en el título gana a dos en la nota; que a igual puntaje gana el tema que va primero en la lista; que una clave cuenta una vez por parte y solo como palabra entera; que la cercanía alcanza a 5 minutos justos y no a 6, prefiere al vecino más cercano antes o después, salta lo que no tiene tema y no se contagia en cadena; y el script completo sobre una carpeta temporal (simulación y `--aplicar`, con los temas que crea y los que ya existían).
- `pruebas/unir.test.mjs` (13): una o más pruebas por función, y el script completo sobre una carpeta temporal: simulación, `--aplicar` con links repetidos, y `--aplicar` con un comentario citado leído de `_crudo/`. Las dos pruebas que ejecutaban `unir.mjs` salieron de `scripts.test.mjs`.
- Para saber si las pruebas atrapan un cambio de regla, se bajó a propósito el peso del título a 1 (fallaron 4) y se subió la cercanía a 6 minutos (fallaron 2). Después se restauró el script.

En el vault vivo se registraron `pruebas/clasificar.test.mjs` y `pruebas/unir.test.mjs` en «05 · Calidad», con `rol: prueba` y «Verifica a» hacia sus tareas, y «Estrategia de pruebas» las enlaza. `scripts.test.mjs` dejó de verificar la tarea de `unir.mjs`. «Huecos» bajó de 2 a 1: queda la «Prueba de acceso a Graph», que fue un experimento manual. Se comprobó en Edge, sobre el servidor del vault.

**Tropiezo anotado:** en la primera corrida, la prueba que ejecuta `clasificar.mjs --aplicar` le pasó las variables de entorno a `execFile` sin envolverlas en `{ env }`. El script corrió sobre `datos/` y anidó el único recurso de la Bandeja real en «Java y Spring Boot». El respaldo automático de G-04 se había hecho antes de escribir (`respaldos/clasificar-20261202-162428/`): se restauró ese archivo desde ahí y se comprobó que `datos/recursos` quedó igual al respaldo. La prueba ya pasa `{ env }` con `TELARANA_DATOS` y `TELARANA_RESPALDOS` en una carpeta temporal.

#### G-09 · Esperas por dato en `verificar.js` — `Hecha` · M · QA

1. *Dado* `pruebas/interfaz/verificar.js`, *entonces* ninguna comprobación espera un tiempo fijo: espera el dato o el aviso propio de su paso, como ya hacen C-01.2 y C-05.1.
2. *Dado* cinco corridas seguidas, *entonces* todas las comprobaciones pasan en las cinco.

**Hecho el 2026-12-02.** Había dos causas:

- **El aviso del paso anterior.** `aviso(texto)` aceptaba cualquier aviso visible con ese texto, también uno que seguía en pantalla desde el paso previo (dura 2,5 s). Ahora la prueba numera cada aviso que muestra la app (`data-serie`, con un observador que instala antes de abrir la página), y cada clic, tecla, pegado o arrastre marca un corte. `aviso` solo acepta un aviso posterior al último corte. Con eso, `recargar()` ya no necesita ocultar el aviso antes de pulsar: la app avisa «Datos recargados» después de cargar todo, así que esperar ese aviso es esperar el dato.
- **El detalle que se vuelve a pintar.** `pintarDetalle()` pide el recurso al servidor y después pinta; no había una señal de cuándo terminaba, y por eso había cuatro esperas de 400 ms. Ahora `#detalle` lleva `aria-busy="true"` mientras se pide y se pinta (también lo anuncia a los lectores de pantalla, ver G-35), y la prueba espera a que se quite.

Las otras esperas fijas pasaron a esperar su dato: el metacampo guardado en el servidor, el desplazamiento de la página y el link con vista previa (C-03.1, con `hasta`). Ya no queda ningún `waitForTimeout` fuera de `hasta`, que pregunta por el dato cada 200 ms hasta 5 s.

**Comprobado:**

- Cinco corridas completas seguidas en Edge, cada una sobre una copia nueva preparada con `preparar.mjs` y `por-fuera.mjs`: 171 de 171 en las cinco, en 53 a 68 s cada una.
- Una comprobación aparte del mecanismo, sobre otra copia: tras «Recargar datos» y un clic en «Todos», el aviso «Datos recargados» seguía visible y `aviso` ya no lo acepta (la versión anterior sí). Al abrir un recurso, `#detalle` lleva `aria-busy` mientras se pinta y lo quita al terminar.
- La primera corrida falló «Sin errores en la consola»: el observador también se instalaba en documentos sin `#aviso`, como el marco de un PDF. Ahora no hace nada en esos documentos.
- `node --test`: 153 de 153 (no cambian).

#### G-10 · README de entrada al proyecto — `Hecha` · M · Líder técnico

1. *Dado* el repositorio recién clonado, *cuando* abro el `README.md` de la raíz, *entonces* dice qué es la aplicación, cómo arrancarla, cómo abrir el vault de ejemplo y dónde están el plan, el backlog y los ADR.
2. *Dado* el README, *entonces* no repite lo que ya está en `docs/plan.md`: lo enlaza.

**Hecho el 2026-12-02.** `README.md` en la raíz con cuatro partes: arrancar, ver el vault de ejemplo, probar y dónde está cada cosa. La tabla de archivos, el formato de un recurso, la arquitectura y los riesgos se quedan en el plan; el README los enlaza.

**Comprobado** en un clon nuevo, en una carpeta temporal:

- `node servidor.mjs` arranca sin `datos/` («0 recursos cargados»), crea la carpeta vacía y el clon sigue limpio en `git status`, porque `datos/` está fuera de git.
- El comando del vault de ejemplo abre 130 recursos, y la nota «Empieza aquí · cómo leer este vault» existe.
- Los 7 enlaces internos del README apuntan a archivos que existen.

#### G-11 · Retirar `prueba-acceso.mjs` — `Hecha` · B · Desarrollador senior

Se hizo junto con G-01: el archivo está en `respaldos/retirados/`, fuera del repositorio.

1. *Dado* el proyecto, *entonces* `prueba-acceso.mjs` ya no está y `docs/plan.md` no lo menciona como archivo vigente.

### G2 · Una sola fuente: el vault como documentación viva

#### G-12 · El vault que describe la aplicación deja de regenerarse — `Hecha` · A · Arquitectura de información

**Como** usuario, **quiero** editar el vault de la aplicación con la misma aplicación, **para** que crezca con el proyecto en vez de ser una maqueta.

1. *Dado* el vault vivo, *cuando* lo edito en la aplicación y vuelvo a abrirlo después, *entonces* los cambios siguen ahí: ningún script lo borra.
2. *Dado* `crear-ejemplo.mjs`, *entonces* solo crea vaults de demostración en una carpeta nueva o temporal (lo usa G-02) y se niega a escribir sobre el vault vivo.

**Hecho el 2026-12-02 (D-06: vivo).** Cómo se comporta ahora `crear-ejemplo.mjs`:

- **Sin argumentos**, crea la demostración en una carpeta temporal nueva y al final dice cómo abrirla (puerto 4175; el 4174 queda para el vault vivo).
- **Con una carpeta**, escribe solo si no existe o está vacía.
- **Con `--rehacer`**, borra y vuelve a crear solo una carpeta que el script marcó con `.demo-telarana`; una carpeta ajena no se borra nunca.
- **El vault vivo, cualquier carpeta dentro de él, `datos/` y la raíz** se rechazan siempre, también con `--rehacer`.

El criterio 1 lo cumplen esos rechazos y git, que guarda cada edición del vault vivo.

**Comprobado:** 3 pruebas nuevas en `pruebas/ejemplo.test.mjs`, de modo que la suite tiene 103:

- los rechazos, y que la lista de archivos del vault vivo no cambia;
- que una carpeta con archivos y sin la marca no se borra, ni siquiera con `--rehacer`;
- que `--rehacer` sí vuelve a crear una demostración marcada.

A mano, `node ejemplos/crear-ejemplo.mjs` sin argumentos creó los 124 recursos en `%TEMP%\telarana-demo-…`.

#### G-13 · Una sola numeración de ADR — `Hecha` (criterio 1; el 2 no aplica desde la D-07) · A · Chief architect

Antes, el ADR 0004 del vault era la seguridad del servidor, que en `docs/adr/` es el 0008.

1. *Dado* un número de ADR, *cuando* lo busco en `docs/adr/` y en el vault, *entonces* es la misma decisión en los dos.
2. *Dado* el vault, *entonces* tiene los 13 ADR de `docs/adr/` como decisiones de Futuros, con sus opciones cuando el ADR original las nombra.

**Criterio 1, hecho el 2026-12-02.** Los ADR 0001 a 0003 del vault ya coincidían. El 0004 (seguridad) pasó a 0008 y el 0005 (caminos de una decisión) a 0012, en el vault vivo y en `crear-ejemplo.mjs`.

- En el vault vivo se cambió el título con la API del servidor abierto y se renombró el archivo con `git mv`, porque cambiar el título no cambia el nombre del archivo. Después «Recargar datos» volvió a leer la carpeta.
- El tema «ADR · Decisiones de arquitectura» ahora dice que los números son los de `docs/adr/` y que los que faltan aún no se cargaron.
- `pruebas/ejemplo.test.mjs` espera 0001, 0002, 0003, 0008 y 0012.

**Tropiezo anotado:** el primer cambio de título se envió con `curl` desde Git Bash y llegó sin UTF-8: las tildes, el «·» y el «¿» se guardaron como «�». Se corrigió en el momento enviando los títulos con `fetch` de Node, y se comprobó que ningún archivo del vault tiene ese carácter. Para escribir texto con tildes por la API desde la consola de Windows, conviene usar Node y no `curl`.

El criterio 2 dependía de la D-07. Tomada el 2026-12-03 ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)): `docs/` es la documentación del proyecto y el vault de ejemplo es una demostración de uso, no una copia. No se le cargan los demás ADR y la historia se cierra con el criterio 1.

#### G-14 · `docs/` y el vault, una sola fuente — `Descartada (D-07)` · A · Chief architect, Arquitectura de información

Descartada el 2026-12-03: no hay fuente única. `docs/` documenta el proyecto y un vault es la carpeta de trabajo del usuario, fuera del repositorio; el de ejemplo se queda como demostración ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)).

1. *Dado* un ADR, el plan o el backlog, *cuando* cambio su contenido, *entonces* lo hago en un solo lugar y el otro lado lo refleja sin copiar a mano.
2. *Dado* GitHub o Azure Repos, *cuando* abro la documentación del proyecto, *entonces* se lee como Markdown, con los diagramas Mermaid, sin la aplicación.
3. *Dado* una incrustación `![[…]]` en lo que se publica fuera de la aplicación, *entonces* se ve como texto o enlace legible, no como la sintaxis cruda.

#### G-15 · Ciclo de vida de un ADR: reemplazar y reabrir — `Hecha` · A · Chief architect

1. *Dado* un ADR elegido, *cuando* creo otro y marco «Reemplaza a ADR NNNN», *entonces* el anterior muestra «Reemplazada por ADR MMMM» y en Futuros se distingue a la vista de los vigentes.
2. *Dado* una decisión elegida, *cuando* pulso «Reabrir», *entonces* la elección anterior se conserva en un historial con su fecha, camino y motivo, y la decisión vuelve a estar abierta.
3. *Dado* una decisión con historial, *cuando* la abro, *entonces* veo cuántas veces se decidió y por qué cambió.

**Hecho el 2026-12-02.** Se amplió el [ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md).

- **Reemplazar:** se usa la relación `reemplaza` de G-17, desde la decisión nueva hacia la vieja; no hizo falta un formato nuevo. La tarjeta de la vieja en Futuros se ve atenuada y con borde punteado, con «Reemplazada por «…»». Su mapa y su detalle avisan y llevan a la nueva. La elección de la vieja se conserva como registro.
- **Reabrir:** «Quitar la elección» pasó a ser «Reabrir la decisión» y pregunta por qué (es opcional). El servidor mueve el `elegido` a `historial`, con `reabierta` y `motivo_reapertura`.
- **Historial:** el detalle muestra «Historial · N» con cuántas veces se decidió, cuándo se eligió y se reabrió cada vez, por qué se eligió y por qué cambió. La portada dice «Decidida N veces».

**Comprobado:**

- 2 pruebas automáticas nuevas en `pruebas/futuros.test.mjs` (la suite tiene 123): el historial suma en orden y guarda fecha, camino, motivo y por qué cambió; el motivo debe ser texto; y una decisión reemplazada conserva su elección y no puede reemplazar a la que la reemplaza.
- 6 comprobaciones nuevas en Edge: G-15.1 en Futuros, en el mapa y la navegación a la nueva; G-15.2 y G-15.3 en la sección de Futuros, sustituyendo «quitar la elección». La corrida completa dio 165 de 165.

### G3 · Conectar

#### G-16 · Links simples `[[…]]` y «Mencionado en» — `Hecha` · A · Arquitectura de información

1. *Dado* una nota con `[[id|Título]]`, *cuando* la veo, *entonces* aparece un enlace con el título actual del destino que abre su detalle, sin incrustar su contenido.
2. *Dado* que escribo `[[`, *entonces* el autocompletado ofrece recursos como en `![[`.
3. *Dado* un recurso mencionado, *cuando* lo abro, *entonces* el detalle lista «Mencionado en» con cada recurso que lo enlaza.
4. *Dado* un destino que no existe, *entonces* el enlace se ve como aviso y el resto de la nota se ve igual.

**Hecho el 2026-12-02.** Se amplió el [ADR 0011](adr/0011-incrustaciones-y-markdown-propio.md); no hubo que decidir nada nuevo.

- **`web/markdown.js`:** reconoce la pieza `mencion`, que es `[[…]]` sin `!` y se lee con la misma referencia que una incrustación. Agrega `mencionesDe` y `escribirMencion`. En el extracto, un link queda como el título del destino.
- **Servidor:** cada resumen trae `menciona`.
- **Interfaz:** el link es un botón en línea con el título actual (y `› Sección` si la referencia la trae) que abre el detalle. Si el destino no existe o es ambiguo, se ve el texto escrito con fondo de aviso y el motivo al pasar el mouse. Un link a una imagen o un PDF por nombre de archivo lo abre en otra pestaña. El detalle lista «Menciona a» y «Mencionado en». El autocompletado distingue `[[` de `![[`, y el texto de ayuda dice las dos cosas.

**Comprobado:**

- 4 pruebas automáticas en `pruebas/markdown.test.mjs` (la suite tiene 111):
  - una mención no es una incrustación, y al revés;
  - se encuentran en listas, citas y títulos, pero no en código;
  - el alias se limpia y el extracto usa el título actual;
  - el servidor entrega `menciona` sin repetir destinos.
- 6 comprobaciones nuevas en Edge en `verificar.js` (G-16.1 a G-16.4), sobre una copia de los datos: la corrida completa dio 150 de 150.

**Fuera del alcance:** un link no lleva a la sección dentro del destino; abre el detalle desde arriba. El vault vivo todavía no usa `[[…]]`.

#### G-17 · Relaciones con tipo entre recursos cualquiera — `Hecha` · A · Chief architect

Amplía las relaciones del [ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md), que hoy salen solo de opciones y consecuencias. Requiere un ADR nuevo.

1. *Dado* dos recursos cualquiera, *cuando* los relaciono desde el detalle, *entonces* elijo un tipo: «implementa», «depende de», «reemplaza», «contradice» o «relacionado».
2. *Dado* una relación, *entonces* se ve en los dos recursos, con el sentido correcto («Implementa a» y «Implementado por»).
3. *Dado* el archivo `.md`, *entonces* la relación se guarda en el recurso de origen, en `relaciones`, como las de Futuros.
4. *Dado* que elimino uno de los dos recursos, *entonces* ninguna relación queda apuntando a un id inexistente.

**Hecho el 2026-12-02**, con el [ADR 0014](adr/0014-relaciones-con-tipo-entre-recursos.md).

- **Tipos:** cinco, fijos, en `VINCULOS` de `web/futuros.js`: `implementa`, `depende_de`, `reemplaza`, `contradice` y `relacionado` (simétrica). Cada uno tiene un texto para el origen y otro para el destino.
- **Servidor:** los acepta entre recursos cualquiera. Rechaza relacionar un recurso consigo mismo, un ciclo de reemplazos y un «relacionado» repetido al revés. Las reglas de `lleva_a`, `evidencia` y `abre` no cambian.
- **Interfaz:** cada detalle tiene la sección «Relaciones · N», con las que salen y las que llegan. Cada una se quita desde cualquiera de los dos lados, y se agrega eligiendo el tipo y el otro recurso.
- **Criterio 4:** se cumple como en Futuros. Con el destino en la papelera, la relación no se entrega ni se muestra, y vuelve al restaurarlo. Al borrarlo definitivamente, se quita del archivo de cada recurso que lo nombraba; esto vale también para las relaciones de Futuros.

**Comprobado:**

- 5 pruebas automáticas en `pruebas/relaciones.test.mjs` (la suite tiene 116):
  - cada tipo entre recursos cualquiera, guardado solo en el origen;
  - no se duplica y se puede quitar;
  - los rechazos;
  - lo que pasa al eliminar, restaurar y borrar definitivamente;
  - que las reglas de Futuros no cambiaron.
- 4 comprobaciones nuevas en Edge en `verificar.js` (G-17.1 a G-17.3, y quitar desde el lado que la recibe): la corrida completa dio 154 de 154.

#### G-18 · Trazabilidad y huecos — `Hecha` · A · Innovación, Chief architect

Es la pregunta que el árbol no responde y que destraba el bloque F: «¿qué historias, tareas, pruebas y decisiones están conectadas, y dónde falta una conexión?».

1. *Dado* una historia, *cuando* la abro, *entonces* veo sus tareas, las pruebas que la cubren y los ADR de los que depende.
2. *Dado* la vista «Huecos», *entonces* lista las historias sin tareas, los ADR sin evidencia en ninguna etapa y las tareas «hecha» sin prueba relacionada.
3. *Dado* que conecto lo que faltaba, *cuando* vuelvo a «Huecos», *entonces* ese caso ya no aparece.

**Hecho el 2026-12-02**, con el [ADR 0015](adr/0015-trazabilidad-por-reglas.md).

- **Reglas:** en `web/trazabilidad.js`, sin DOM.
  - Historia: el título empieza con «HU-n», o `rol: historia`.
  - Tarea: el metacampo `historia` con el código de una historia, o «Implementa a» hacia una historia, o `rol: tarea`.
  - Prueba: la relación nueva «Verifica a» (`verifica`, sexto tipo del ADR 0014), o `rol: prueba`.
  - ADR: una decisión «ADR NNNN · …».
  - Una historia depende de un ADR con «Depende de».
- **Huecos:** historias sin tareas (salvo pospuestas, descartadas o canceladas), ADR sin evidencia en sus etapas, y tareas «hecha» sin una prueba que las verifique a ellas o a su historia.
- **Interfaz:** el árbol tiene la entrada «Huecos» con el total. La vista lista los tres grupos con su regla, y cada caso abre su detalle. La historia muestra «Trazabilidad» (tareas, pruebas que la cubren y ADR de los que depende) y la tarea muestra su historia. Nada se guarda: conectar lo que faltaba saca el caso de la vista.
- **En el vault vivo** marca 10 tareas hechas sin prueba: el proyecto tiene pruebas, pero no están registradas como recursos. No hay historias sin tareas (la HU-07 está pospuesta) ni ADR sin evidencia.
- **Actualización del 2026-12-02:** se registraron en el vault, en «05 · Calidad», las cuatro pruebas reales que verifican tareas: `scripts.test.mjs`, `markdown.test.mjs`, `futuros.test.mjs` e `interfaz/verificar.js`. Llevan `rol: prueba` y «Verifica a» hacia 8 tareas, y «Estrategia de pruebas» las enlaza con `[[…]]`. Los huecos bajaron de 10 a 2, y los 2 que quedan son reales:
  - `clasificar.mjs` no tiene pruebas de sus reglas (G-08);
  - la «Prueba de acceso a Graph» fue un experimento manual sin prueba repetible.

  No se conectaron a nada que no las verifique. Con G-08 se registraron `clasificar.test.mjs` y `unir.test.mjs`, y queda 1 hueco: la «Prueba de acceso a Graph».

**Comprobado:**

- 5 pruebas automáticas en `pruebas/trazabilidad.test.mjs` (la suite tiene 121):
  - las reglas de cada rol, incluido que «Prueba de acceso a Graph» es una tarea;
  - lo que muestra una historia;
  - los tres huecos;
  - que conectar lo que faltaba los vacía;
  - datos incompletos.
- 5 comprobaciones nuevas en Edge en `verificar.js` (G-18.1 a G-18.3): la corrida completa dio 159 de 159.

De paso, `recargar()` de `verificar.js` oculta el aviso anterior antes de pulsar el botón. Una recarga tardía devolvía la vista a la Bandeja a mitad de la sección de Futuros. Es una parte de G-09, que después lo resolvió numerando los avisos.

#### G-19 · Grafo del vecindario de un recurso — `Hecha` · M · Innovación, UI

Es el bloque F (F-A a F-C), con la pregunta que pedía su posposición ya definida en G-18.

1. Se cumplen los criterios generales de F-A, F-B y F-C.
2. *Dado* un recurso, *cuando* abro su grafo, *entonces* se distinguen sin depender solo del color: contiene, menciona, incrusta, evidencia y las relaciones con tipo de G-17.

**Hecho el 2026-12-02**, con el [ADR 0016](adr/0016-telarana-grafo-a-mano.md), sin librería: se mantiene la D-03.

- **Reglas:** `web/grafo.js`, sin DOM: aristas con tipo, vecindario que se abre nodo a nodo y disposición radial determinista.
- **Interfaz:**
  - el detalle de cualquier recurso tiene «Ver su telaraña»;
  - el SVG pone el recurso al centro y sus vecinos en anillo. Pulsar un nodo (el círculo o el nombre, o Enter con el teclado) trae sus vecinos, abre su detalle y atenúa lo que no está conectado con él;
  - «Volver a empezar» y «Centrar aquí»;
  - más de 24 conexiones nuevas se recortan con aviso.
- **Sin depender del color:** cada tipo tiene su trazo; las conexiones de evidencia, relaciones con tipo y Futuros del nodo seleccionado llevan etiqueta; cada nodo lleva la letra de su tipo; hay leyenda y `<title>` en nodos y aristas.
- **Revisado en Edge** con el ADR 0001 de un vault de demostración (14 nodos y 22 conexiones al abrir una opción). Se ajustaron tres cosas: los nombres van hacia el lado del nodo para no pisarse, los anillos son más amplios, y el nombre se puede pulsar (antes un clic sobre él caía en el fondo).

**Comprobado:**

- 6 pruebas automáticas en `pruebas/grafo.test.mjs` (la suite tiene 129):
  - las aristas y su tipo, sin destinos rotos;
  - un trazo distinto por tipo;
  - el vecindario directo en ambos sentidos;
  - abrir un nodo y no repetir nodos;
  - el recorte con aviso;
  - la disposición: centro, anillos, separación y que sea determinista.
- 6 comprobaciones nuevas en Edge (F-A, F-B ×2, F-C ×2 y 420 px): la corrida completa dio 171 de 171.

#### G-20 · Metacampos con tipo y vistas guardadas — `Hecha` · M · Desarrollador senior, Arquitectura de información

1. *Dado* un metacampo, *cuando* le asigno un tipo (texto, número, fecha o lista), *entonces* los valores que no calzan se marcan sin borrarse (por ejemplo `puntos: "?"`).
2. *Dado* el buscador, *cuando* escribo `estado:pendiente iteracion:3`, *entonces* filtra por esos metacampos, y `horas>4` compara como número.
3. *Dado* una búsqueda, *cuando* la guardo con un nombre, *entonces* aparece en el árbol y se recalcula cada vez que la abro.

**Hecho el 2026-12-02**, con el [ADR 0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md). El usuario eligió guardar las vistas en un archivo JSON (no como recursos) y que `clave:valor` signifique «contiene».

- **Reglas:** `web/metacampos.js`, sin DOM. Reconoce números y fechas, decide si un valor calza, separa los filtros del texto libre y compara.
- **Servidor:** `_metacampos.json` y `_vistas.json` en la carpeta de datos, escritos de forma atómica. Si uno está dañado, se avisa y no se escribe encima.
- **Interfaz:**
  - en el detalle, un valor que no calza se marca en el campo y con una línea que dice por qué; una lista sugiere sus valores;
  - «Tipos de metacampos…» (en el detalle) asigna o quita el tipo de cada nombre en uso y lista lo que no calza, con un link a cada recurso;
  - el buscador acepta `clave:valor`, `>`, `<`, `>=`, `<=` y comillas;
  - «Guardar como vista» aparece al buscar en todo, en un tema o dentro de otra vista. La vista queda en «Vistas» del árbol, con su cantidad, y en su lista se puede editar o eliminar.

**Comprobado:**

- 13 pruebas automáticas en `pruebas/metacampos.test.mjs` (la suite tiene 176): las reglas (números, fechas, calzar, limpiar definiciones, interpretar y cumplir consultas) y el servidor (tipos, vistas, lectura al arrancar y al recargar, archivo dañado y cabecera propia).
- 8 comprobaciones nuevas en Edge (G-20.1 ×3, G-20.2 ×2 y G-20.3 ×3): tres corridas completas sobre copias nuevas, 179 de 179 en las tres.

#### G-21 · Que `texto` y `nota` no confundan — `Hecha` · B · UX, Arquitectura de información

1. *Dado* la interfaz, *entonces* el tipo de recurso y «las notas» (el cuerpo) no se llaman igual en ningún lugar.
2. *Dado* lo que decida la D-09, *entonces* los archivos existentes siguen abriéndose sin reescribirlos, o se reescriben con respaldo previo (G-04).

**Hecho el 2026-12-03** (D-09: renombrar solo en la interfaz, [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)). Se eligió sin preguntar qué palabras: el tipo `nota` se llama **«apunte»** y el tipo `texto` (lo que vino de Teams) **«mensaje»**. «Notas» queda solo para el cuerpo de cualquier recurso.

- **Interfaz:** `web/tipos.js` tiene el nombre en pantalla de cada tipo; lo usan la lista, el detalle, los filtros, las tarjetas, la paleta y la telaraña (las letras pasan a A y M). «Nuevo recurso» ofrece «Apunte» («Guardar apunte», «Apunte guardado.»); la paleta dice «Nuevo apunte» y también lo encuentra escribiendo «nota». El campo del link es «Notas (opcional)». El buscador encuentra también por el nombre en pantalla («mensaje», «apunte»).
- **Archivos:** no cambian. El tipo interno sigue siendo `nota` o `texto` y la API lo devuelve igual.
- **Servidor:** el motivo de la carpeta de entrada dice «un apunte .md o .txt».

**Comprobado:** 2 pruebas automáticas en `pruebas/tipos.test.mjs` (la suite tiene 265): ningún tipo se llama «nota», nombres y letras únicos, y la interfaz no conserva los textos viejos. 5 comprobaciones nuevas en Edge (G-21.1 ×4 y G-21.2), y G-23 y G-27 ajustadas a «apunte». Dos corridas sobre copias nuevas, 262 de 262 en las dos.

### G4 · Capturar y ordenar

#### G-22 · Guardar la página abierta con un marcador del navegador — `Hecha` · A · Producto, UX

La entrada desde Teams está desactivada: sin una forma rápida de capturar, la Bandeja no se llena.

1. *Dado* una página abierta, *cuando* pulso el marcador, *entonces* se crea un link en la Bandeja con su título y dirección, y aparece un aviso de confirmación.
2. *Dado* que la dirección ya existe, *entonces* el aviso lo dice y ofrece abrir el recurso existente (como C-02).
3. *Dado* una página ajena que intenta crear recursos sin que el usuario pulse el marcador, *entonces* el servidor la rechaza.

**Hecho el 2026-12-03** (D-08: una ventana de la aplicación que pide confirmar, [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md); se amplió el [ADR 0008](adr/0008-seguridad-del-servidor-local.md)). Se tomó sin preguntar: la ventana se cierra sola 2,5 s después de guardar, el link va siempre a la Bandeja (sin elegir tema) y la descripción sale de la propia página, sin que el servidor la consulte.

- **El marcador** (`web/captura.js`, `marcadorDe`): un `javascript:` que no escribe nada. Lee la dirección, el título y la descripción (`meta description` u `og:description`) de la página y abre `/capturar` de la aplicación en una ventana emergente. No lleva `%`, que el navegador decodificaría al pulsarlo.
- **La ventana** (`web/capturar.html` y `web/capturar.js`): muestra la dirección, el título editable, la descripción y unas notas opcionales. Solo acepta direcciones http(s). Si la dirección ya existe lo dice, con «Abrir el que ya existe» (`/?abrir=<id>`, que abre la aplicación con ese recurso) y «Guardar de todos modos». «Guardar» crea el link en la Bandeja con su vista previa y confirma.
- **Interfaz:** la Bandeja dice «Para guardar la página que tienes abierta… el marcador «Guardar en Telaraña»» y abre un diálogo con el botón para arrastrar a favoritos y «Copiar el código». También está en la paleta (Ctrl+K, «Marcador para guardar páginas»). Pulsado dentro de la aplicación no hace nada y lo explica.
- **Servidor:** solo la ruta `/capturar`, que entrega la página. Las protecciones no cambian: guardar es un `POST` del mismo origen con `X-Telarana`; `frame-ancestors 'self'` impide que una página ajena enmarque la ventana para robar el clic.

**Comprobado:** 4 pruebas automáticas en `pruebas/captura.test.mjs` (la suite tiene 269): el marcador corrido como en una página cualquiera abre la ventana con los tres datos y no escribe; solo http(s); la dirección repetida; y el servidor entrega la ventana sin crear nada, rechaza la creación sin la cabecera y desde otro origen, y acepta la de la ventana. 11 comprobaciones nuevas en Edge: el marcador en la Bandeja, el marcador pulsado en `https://example.com/` (abre la ventana, no guarda hasta «Guardar», guarda en la Bandeja, confirma, se cierra sola y la Bandeja lo muestra sin recargar), la dirección repetida con «Abrir el que ya existe» y una dirección `file:`. Dos corridas sobre copias nuevas, 273 de 273 en las dos.

**Falta probar a mano:** arrastrar el botón a la barra de favoritos de Edge y pulsarlo en una página real. El navegador manejado por script no tiene barra de favoritos: la prueba corre el mismo código en la página.

#### G-23 · Carpeta de entrada vigilada — `Hecha` · M · Producto

1. *Dado* un archivo soltado en la carpeta de entrada, *cuando* el servidor está abierto, *entonces* en menos de 5 segundos aparece en la Bandeja como imagen, PDF o nota (`.md` o `.txt`).
2. *Dado* ese archivo, *entonces* sale de la carpeta de entrada; el original no se pierde.
3. *Dado* un tipo no admitido o de más de 20 MB, *entonces* se queda en la carpeta y la interfaz avisa por qué.

**Hecho el 2026-12-02**, con el [ADR 0023](adr/0023-carpeta-de-entrada.md). Se tomó sin preguntar: la carpeta es `<datos>/entrada/`, los originales quedan en `<datos>/_entrada-procesada/`, y una nota toma el nombre del archivo como título.

- **Servidor:** vigila la entrada con `fs.watch` y la revisa completa al arrancar; espera a que el archivo deje de crecer. Imágenes y PDF se traen como al subirlos (`prepararSubida`, que ahora comparte con «Subir»); `.md` y `.txt` en UTF-8, como notas. Crear el recurso y mover el original van en una operación anotada, sin historial. Lo rechazado se queda con su motivo, en `/api/cambios` y `GET /api/entrada`. Lo traído se anota como cambio, para que la página lo vea sola (G-24).
- **Interfaz:** la Bandeja dice dónde está la carpeta; la Bandeja y «Hoy» listan lo que no se trajo y por qué.
- **git:** `entrada/` y `_entrada-procesada/` en `.gitignore`.

**Comprobado:**

- 4 pruebas automáticas en `pruebas/entrada.test.mjs` (la suite tiene 251): los cuatro tipos en menos de 5 s, el original en `_entrada-procesada` sin pisar uno anterior, los tres rechazos con su motivo (y que el aviso se va al quitar el archivo), y lo que había al arrancar.
- 5 comprobaciones nuevas en Edge, con el «otro editor» soltando y quitando los archivos: la pista de la carpeta, la nota que llega sin recargar (1,4 s desde el pedido), el rechazo en la Bandeja y en «Hoy» y su desaparición. Dos corridas sobre copias nuevas, 241 de 241 en las dos.

#### G-24 · Ver los cambios hechos por fuera sin «Recargar datos» — `Hecha` · M · Desarrollador senior

1. *Dado* que edito un `.md` de la carpeta de datos con otro editor, *cuando* guardo, *entonces* en menos de 3 segundos la lista y el detalle muestran el cambio.
2. *Dado* que estoy editando las notas de ese mismo recurso en la aplicación, *entonces* se me avisa del cambio externo en vez de pisarlo.
3. «Recargar datos» sigue existiendo para el caso en que la vigilancia falle.

**Hecho el 2026-12-02**, con el [ADR 0020](adr/0020-cambios-hechos-por-fuera.md). Se tomó sin preguntar: la página pregunta cada 1,5 s (no eventos del servidor) y solo se vigila `recursos/`. *El 2026-12-04 el usuario pidió cada 10 s: G-52.*

- **Servidor:** `fs.watch` sobre `recursos/`; lo que cambió se lee en la cola de escrituras. Una huella por archivo (texto, fecha y tamaño) separa lo que escribe la aplicación de lo que escribe otro programa. `GET /api/cambios?desde=` dice qué ids cambiaron; `guardar()` no escribe sobre un cambio externo sin leer.
- **Interfaz:** con un cambio externo se repintan el árbol y la lista, y el detalle si es el recurso abierto. Con las notas a medio editar no se repinta: aparece un aviso con el texto del archivo, «Guardar lo mío encima» y «Descartar lo mío y ver el archivo». «Guardar notas» manda la versión con que se abrieron, y el servidor la rechaza (409) si el archivo cambió después.

**Comprobado:**

- 8 pruebas automáticas en `pruebas/por-fuera.test.mjs` (la suite tiene 211): editar, crear, renombrar y borrar por fuera; id repetido y sin id; que lo propio (editar, anidar, crear, eliminar, deshacer, relacionar) no cuente; el rechazo de las notas con el texto nuevo; otro campo que conserva lo externo; una operación que llega antes que el vigilante, y «Recargar datos» y el reinicio.
- 7 comprobaciones nuevas en Edge (G-24.1 ×2, G-24.2 ×4 y G-24.3), con `pruebas/interfaz/otro-editor.mjs` como «otro editor»: dos corridas sobre copias nuevas, 201 de 201 en las dos. La pantalla se puso al día entre 0,6 y 1 s después de que el servidor leyó el archivo. A-05 cambió: el archivo creado por fuera ya entra sin «Recargar datos».

#### G-25 · Sugerir el tema de lo nuevo — `Hecha` · M · Innovación

Usa las mismas reglas de las sugerencias de evidencia ([ADR 0013](adr/0013-sugerencias-de-evidencia-por-reglas.md)), sin modelo de lenguaje ([ADR 0007](adr/0007-clasificacion-por-reglas.md)).

1. *Dado* un recurso de la Bandeja, *cuando* lo abro, *entonces* veo hasta 3 temas sugeridos con el porqué («Por: pruebas, contrato»).
2. *Dado* una sugerencia, *cuando* la acepto, *entonces* el recurso queda en ese tema; nada se guarda hasta aceptar.

**Hecho el 2026-12-02**, con el [ADR 0021](adr/0021-temas-sugeridos-por-reglas.md). Se tomó sin preguntar: un tema suma por su nombre y por sus 5 recursos más parecidos, y el plural se quita desde 4 letras (también en la evidencia).

- **Regla:** `web/sugerir-tema.js`, sin DOM. Calibrada dejando fuera, uno a uno, los 631 recursos con tema de `datos/`: el primer tema sugerido es uno de los suyos en el 59 % de los casos, y alguno de los 3 en el 78 %.
- **Interfaz:** en «Cuelga de» de un recurso sin padres, un recuadro «Temas sugeridos» con dónde está cada tema, «Por: …», el recurso más parecido y «Poner aquí» (el mismo cambio de padres de siempre, que se deshace).

**Comprobado:**

- 8 pruebas automáticas en `pruebas/sugerir-tema.test.mjs` (la suite tiene 219): orden y porqué, el nombre del tema, el peso de las notas y la vista previa, que un tema grande no gane por tamaño, sin palabras en común, tipos que no se clasifican, temas de los que ya cuelga y empates.
- 5 comprobaciones nuevas en Edge (G-25.1 ×2, G-25.2 ×2 y 420 px): lo que se ve es lo que calcula la regla, importada en la misma página. Dos corridas sobre copias nuevas, 206 de 206 en las dos.

#### G-26 · Ordenar la Bandeja de a un recurso — `Hecha` · M · UX

1. *Dado* la Bandeja con recursos, *cuando* pulso «Ordenar de a uno», *entonces* veo el primero con su vista previa y los temas sugeridos.
2. *Dado* un recurso en ese modo, *cuando* le asigno tema, lo elimino o pulso «Saltar», *entonces* pasa al siguiente sin volver a la lista.
3. *Dado* el final de la Bandeja, *entonces* se dice cuántos se ordenaron y cuántos se saltaron.

*El 2026-12-04 el usuario pidió que la ronda sobreviva a recargar la página: G-53.*

**Hecho el 2026-12-02**, sin ADR: no cambia la arquitectura, usa los temas sugeridos de G-25 ([ADR 0021](adr/0021-temas-sugeridos-por-reglas.md)), el cambio de padres y el diálogo de eliminar de siempre.

- **Ronda:** `web/ordenar.js`, sin DOM. Guarda la lista con que empezó y por dónde va. No escucha a los botones: al pintar mira si el recurso actual sigue en la Bandeja y, si no, lo cuenta (ordenado o eliminado) y pasa al siguiente. Así da igual si salió por «Poner aquí», por el buscador, por el diálogo de eliminar o por un cambio hecho por fuera (G-24). Las cuentas del final miran cómo quedó cada uno: lo deshecho después vuelve a contar como pendiente.
- **Interfaz:** «Ordenar de a uno» en la Bandeja y en «Hoy». La vista ocupa la lista: progreso («3 de 18»), cuentas, una tarjeta con tipo, título, enlace, imagen o PDF, vista previa y notas, los temas sugeridos con «Poner aquí», un buscador de otro tema, «Saltar», «Eliminar» y «Terminar». Al cambiar de recurso, el foco va a su título. El final dice cuántos se ordenaron y cuántos se saltaron (y cuántos fueron a la papelera, volvieron con «Deshacer» o quedaron sin ver) y ofrece ordenar los saltados.

**Comprobado:**

- 7 pruebas automáticas en `pruebas/ordenar.test.mjs` (la suite tiene 226): empezar, avanzar por tema, eliminación y salto, salidas por otro camino, las cuentas y la frase del final, «Terminar», lo deshecho y la Bandeja vacía.
- 10 comprobaciones nuevas en Edge (G-26.1 ×2, G-26.2 ×3, G-26.3 ×3, volver y 420 px): dos corridas sobre copias nuevas, 216 de 216 en las dos.

#### G-27 · Paleta de comandos y atajos de teclado — `Hecha` · M · UX

1. *Dado* cualquier pantalla, *cuando* pulso Ctrl+K, *entonces* se abre un buscador de recursos y de acciones («Nuevo link», «Ir a Futuros», «Ordenar la Bandeja»).
2. *Dado* la tecla `?`, *entonces* se listan los atajos disponibles.
3. *Dado* un cuadro de texto con el foco, *entonces* los atajos de una letra no se disparan.

**Hecho el 2026-12-02**, sin ADR. Se tomó sin preguntar cuáles son los atajos de una letra (`/`, `n`, `b`, `h`, `t`, `f`, `o` y `s` al ordenar).

- **Regla:** `web/atajos.js`, sin DOM: la lista de atajos, qué es un cuadro de texto, qué hace cada tecla y qué muestra la paleta (acciones que coinciden y, con texto, recursos; sin tildes ni mayúsculas; hasta 10).
- **Interfaz:** Ctrl+K (o Cmd+K) abre «Ir a… o hacer…» en el diálogo de siempre: flechas para elegir, Enter para ir, Esc para cerrar. Tiene 16 acciones (nuevo link, nota, imagen o PDF, decisión o tema; ordenar la Bandeja; ir a cada vista; recargar; ver atajos) y los recursos: un tema o una decisión se abren en la lista, lo demás en el detalle. Con otro diálogo abierto, Ctrl+K no hace nada. `?` muestra la tabla de atajos. Los de una letra no actúan con el foco en un cuadro de texto, con un diálogo abierto ni con Ctrl, Alt o Cmd.

**Comprobado:** 5 pruebas automáticas en `pruebas/atajos.test.mjs` (la suite tiene 247) y 7 comprobaciones en Edge: la paleta con una acción y con un recurso, «Nueva nota», «s» y «b» al ordenar, «?», y «h» en el buscador y fuera de él. Dos corridas sobre copias nuevas, 236 de 236 en las dos.

#### G-28 · Plantillas de cuerpo para historia, ADR, tarea y retrospectiva — `Hecha` · M · UX

La D-04 rechazó plantillas de metacampos heredadas por tema. El 2026-12-03 el usuario confirmó que las plantillas de cuerpo sí se hacen ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)).

1. *Dado* «Nuevo recurso», *cuando* elijo una plantilla, *entonces* el cuerpo empieza con sus secciones (por ejemplo, Contexto, Decisión y Consecuencias para un ADR).
2. *Dado* una plantilla, *entonces* es un recurso más del vault, editable en la aplicación.

**Hecho el 2026-12-03** (D-04 confirmada, [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md), que se amplió con cómo se reconoce una plantilla). Se tomó sin preguntar: una plantilla es un apunte (o mensaje) que cuelga directamente de un tema llamado «Plantillas»; el nombre se compara sin mayúsculas ni tildes.

- **Regla** (`web/plantillas.js`, sin DOM): cuáles son las plantillas, qué pasa con el contenido al elegir una (si el cuadro está vacío o tiene la plantilla anterior sin tocar, se reemplaza; si hay algo escrito, la plantilla va debajo) y las cuatro de ejemplo.
- **Interfaz:** «Nuevo recurso» → «Apunte» tiene el campo «Plantilla». Al elegir una se trae su texto actual del servidor. Sin plantillas, el campo está apagado y se ofrece «Crear las de ejemplo (ADR, historia, tarea y retrospectiva)», que crea el tema y los cuatro apuntes. El apunte nuevo no hereda el tema ni los metacampos de la plantilla (D-04).
- **Servidor:** sin cambios.

**Comprobado:** 4 pruebas automáticas en `pruebas/plantillas.test.mjs` (la suite tiene 273): qué cuenta como plantilla, no pisar lo escrito, las cuatro de ejemplo, y por la API que una plantilla editada es la que se usa. 8 comprobaciones nuevas en Edge: crear las de ejemplo, elegir, cambiar sin haber escrito, elegir con algo escrito, guardar, y usar una plantilla editada. Dos corridas sobre copias nuevas, 281 de 281 en las dos.

### G5 · Tiempo y mantenimiento del conocimiento

#### G-29 · Fecha de última modificación — `Hecha` · M · Arquitectura de información

1. *Dado* cualquier cambio guardado desde la aplicación, *entonces* el recurso registra la fecha de modificación.
2. *Dado* la lista, *cuando* ordeno por «Modificado», *entonces* lo último tocado aparece primero.
3. *Dado* el filtro «sin tocar en más de N días», *entonces* muestra solo esos recursos.

**Hecho el 2026-12-02**, con el [ADR 0004 ampliado](adr/0004-modelo-de-recurso-y-anidacion.md).

- **Servidor:** `guardar()` escribe `modificado` en cada guardado desde la aplicación; la API la devuelve en cada recurso.
  - Un guardado sin cambios no la toca.
  - «Deshacer» devuelve la que tenía.
  - Lo importado de Teams no la tiene y cuenta su fecha de origen. No se usó la fecha del archivo en el disco, porque los scripts de reclasificación la dejaron igual para casi todo.
- **Interfaz:**
  - fila «Ordenar por: Fecha · Modificado», que se recuerda en el navegador;
  - «Sin tocar en más de: 30 días · 90 días · 180 días · 1 año»;
  - con «Modificado», la fecha de cada fila es la de modificación, en día local;
  - el detalle dice «Modificado el …» o «Sin cambios desde la aplicación».

**Comprobado:**

- 4 pruebas automáticas en `pruebas/modificado.test.mjs` (la suite tiene 195): lo importado sin fecha; crear y editar la registran, y un guardado sin cambios no; anidar y relacionar marcan solo lo que cambia; deshacer la devuelve.
- 3 comprobaciones nuevas en Edge (G-29.1 a G-29.3): dos corridas completas sobre copias nuevas, 188 de 188 en las dos. La primera corrida encontró que la fila mostraba el día en UTC y el detalle en hora local; se corrigió.

#### G-30 · Enlaces rotos y copia del texto de la página — `Hecha` · M · Arquitectura de información

1. *Dado* «Revisar enlaces» (en la interfaz o con un script), *cuando* termina, *entonces* cada link que no responde queda marcado con la fecha de la revisión, sin borrarse.
2. *Dado* un link, *cuando* pulso «Guardar copia del texto», *entonces* el texto legible de la página queda en el recurso, separado de las notas del usuario.
3. Las reglas de seguridad de C-03 y G-07 aplican a las dos acciones.

**Hecho el 2026-12-02**, con el [ADR 0024](adr/0024-enlaces-rotos-y-copia-del-texto.md). Se tomó sin preguntar: un 401, 403 o 429 no cuenta como roto; revisar no cambia la fecha de modificación; la copia guarda hasta 100 000 caracteres y va en el mismo archivo del link.

- **Módulo y script:** `enlaces.mjs` comprueba un link, saca el texto legible de una página y revisa una lista (un sitio a la vez, cada dirección una vez). `node enlaces.mjs` revisa los links de la carpeta de datos con respaldo previo; `--prueba <url>` dice qué diría de una dirección. Todo pasa por `pedir()` de `enriquecer.mjs` (C-03, G-07).
- **Servidor:** `POST /api/enlaces/revisar` revisa en segundo plano y escribe las marcas (`enlace_revisado`) al final, en una operación anotada, sin tocar `modificado` y avisando a la página (G-24). `POST /api/recursos/<id>/copia` guarda `copia_pagina`, aparte de las notas, y se deshace. Las dos esperan a internet fuera de la cola de escrituras.
- **Interfaz:** «Revisar enlaces» en «Todos» y en la paleta, con su avance; la ficha «No responden · N» y la marca en cada fila; en el detalle de un link, la sección «La página» con la última revisión, la copia plegada y «Guardar copia del texto».

**Comprobado:**

- 7 pruebas automáticas en `pruebas/enlaces.test.mjs` (la suite tiene 258), sin salir a internet: qué cuenta como roto, las direcciones internas, con sesión o que resuelven a una red interna, el texto legible (y el título de `<title>`), una consulta por dirección, la revisión en el servidor (marca, fecha, sin tocar `modificado`, una a la vez, aviso a la página), la copia (aparte de las notas, se deshace, error sin escribir, solo links) y el script.
- 5 comprobaciones nuevas en Edge: el botón, la ficha y la marca en la lista, el motivo con la fecha en el detalle, y la copia de `example.com` (depende de internet). Dos corridas sobre copias nuevas, 246 de 246 en las dos.

#### G-31 · Repaso periódico y vista «Hoy» — `Hecha` · M · Producto

1. *Dado* una decisión con fecha de revisión, *cuando* llega la fecha, *entonces* aparece en «Hoy».
2. *Dado* «Hoy», *entonces* muestra lo que hay en la Bandeja, las revisiones que vencen y una selección de recursos sin tocar en 90 días.
3. *Dado* un recurso en esa selección, *cuando* pulso «Sigue vigente» o «Archivar», *entonces* deja de aparecer y la acción queda registrada.

**Hecho el 2026-12-02**, con el [ADR 0019](adr/0019-repaso-y-vista-hoy.md).

- **Reglas:** `web/hoy.js`, sin DOM, con el día local como entrada: revisiones vencidas y una selección de 5 de lo que lleva 90 días sin tocar. La selección es estable durante el día y cambia al siguiente.
- **Servidor:**
  - `revisar` (`aaaa-mm-dd`) se pone con `PATCH` y queda en el historial;
  - `POST /api/repaso` hace «Revisada», «Sigue vigente», «Archivar» y «Desarchivar». Cada una se registra en `repasos` del recurso y en el historial, así que se deshace.
- **Interfaz:**
  - la entrada «Hoy», primera del árbol, con tres grupos: la Bandeja, las revisiones que vencen y la selección «sin tocar»;
  - en el detalle, la sección «Repaso»: fecha de revisión, «Desarchivar» si está archivado y el registro de lo que se hizo.
- **Decidido sin preguntar:**
  - la fecha de revisión vale para cualquier recurso, no solo para las decisiones;
  - «Archivar» solo marca y saca de «Hoy»: no oculta de las listas;
  - la aplicación sigue abriendo en la Bandeja.

**Comprobado:**

- 8 pruebas automáticas en `pruebas/hoy.test.mjs` (la suite tiene 203):
  - cuándo vence una revisión;
  - qué entra en la selección y que sea estable;
  - la fecha de revisión y su validación;
  - «Sigue vigente», «Archivar» con «Deshacer» y «Desarchivar», y «Revisada»;
  - la validación del repaso.
- 6 comprobaciones nuevas en Edge (G-31.1 ×3, G-31.2, G-31.3 y 420 px): dos corridas completas sobre copias nuevas, 194 de 194 en las dos.

### G6 · Pulir la experiencia

#### G-32 · Restaurar un tema con lo que tenía anidado — `Hecha` · M · Desarrollador senior

1. *Dado* un tema restaurado desde la papelera, *entonces* los recursos que colgaban de él al eliminarlo y que siguen existiendo vuelven a colgar de él.
2. *Dado* un recurso que mientras tanto se movió a otro tema, *entonces* se agrega el tema restaurado como padre sin quitar el nuevo.

**Hecho el 2026-12-02**, con el [ADR 0022](adr/0022-restaurar-con-lo-anidado.md). Se tomó sin preguntar: también vale al restaurar el tema que se unió con otro, y lo que «subió al padre del eliminado» pierde ese padre al volver.

- **Servidor:** al eliminar o unir, lo que va a la papelera anota en su archivo (`contenia`) qué colgaba de él, con los padres de cada uno antes y después. Al restaurar, si un anidado sigue como lo dejó la eliminación, vuelve a sus padres de antes; si cambió, conserva los suyos y suma el restaurado; sin ciclos. Todo en la misma operación anotada: se revierte si se corta y se deshace.
- **Interfaz:** la entrada de la papelera muestra «Contenía · N»; el aviso al restaurar dice cuántos volvieron a colgar.

**Comprobado:**

- 8 pruebas automáticas en `pruebas/restaurar-anidados.test.mjs` (la suite tiene 235): volver a colgar, volver de «subir», lo movido mientras tanto, lo que ya no existe, restaurar junto con un anidado eliminado después, deshacer la restauración, el tema unido y el ciclo.
- 3 comprobaciones nuevas en Edge: la entrada dice qué contenía, al restaurar vuelve a colgar y lo movido conserva su tema. Dos corridas sobre copias nuevas, 223 de 223 en las dos.

#### G-33 · No perder las notas cuando el servidor las rechaza — `Hecha` · M · UX

1. *Dado* un cambio en las notas que el servidor rechaza, *entonces* el cuadro de texto sigue abierto con lo que escribí y el aviso dice por qué.

**Hecho el 2026-12-02**, sin ADR. El conflicto con un cambio externo ya lo resolvía G-24 ([ADR 0020](adr/0020-cambios-hechos-por-fuera.md)); esto cubre los demás rechazos.

- **Interfaz:** si el servidor no guarda las notas, el detalle no se repinta. El cuadro queda abierto con lo escrito, el aviso dice «No se guardaron las notas: <motivo>» y un recuadro en «Notas» repite el motivo, con «Reintentar». Sin respuesta del servidor (detenido o conexión cortada) el motivo lo dice así.
- **Servidor:** el rechazo por tamaño ahora dice el límite («el límite es de 2 MB»).

**Comprobado:**

- 1 prueba automática nueva en `pruebas/por-fuera.test.mjs` (la suite tiene 227): unas notas de más de 2 MB se rechazan con el motivo y el archivo no cambia.
- 4 comprobaciones nuevas en Edge: el rechazo real de más de 2 MB, un error del servidor y el servidor detenido (estos dos, simulados en la red con `page.route`), y «Reintentar» que guarda. Dos corridas sobre copias nuevas, 220 de 220 en las dos.

#### G-34 · Qué hacer con lo que salía de una opción eliminada — `Hecha` · B · UX

1. *Dado* una opción o consecuencia con etapas que salen de ella, *cuando* la elimino, *entonces* se pregunta si esas etapas también van a la papelera o quedan «sin conectar».

**Hecho el 2026-12-02**, sin ADR: es una pregunta más en el diálogo de eliminar, que manda los ids al mismo `POST /api/eliminar`.

- **Regla:** `quedanSinConectar` en `web/futuros.js`: las consecuencias a las que solo se llega pasando por lo que se elimina. Una a la que también llega otra etapa que se queda no cuenta. Eliminar la decisión entera no pregunta.
- **Interfaz:** el diálogo lista esas consecuencias y ofrece «Quedan sin conectar en la decisión» (marcada, como hasta ahora) o «También van a la papelera». Lo eliminado se deshace como siempre.

**Comprobado:** 1 prueba automática en `pruebas/futuros.test.mjs` (la suite tiene 242) y 4 comprobaciones en Edge (las dos respuestas, el plural y el singular). Dos corridas sobre copias nuevas, 229 de 229 en las dos.

#### G-35 · Accesibilidad — `Hecha` · M · UI

1. *Dado* cualquier pantalla, *entonces* el contraste de texto cumple WCAG AA y el foco se ve siempre.
2. *Dado* el mapa de Futuros, *cuando* lo recorro solo con el teclado, *entonces* llego a cada tarjeta y a sus botones.
3. *Dado* un lector de pantalla, *entonces* cada botón de ícono tiene nombre.

**Hecho el 2026-12-02**, junto con G-37 (comparten la hoja y la medición del [ADR 0025](adr/0025-sistema-de-diseno-y-modo-oscuro.md)).

- **Auditoría en el navegador:** `pruebas/interfaz/accesibilidad.js` mide el contraste de cada texto visible contra su fondo efectivo (WCAG AA, con las exenciones de deshabilitado y atenuado), que cada control tenga nombre (y cada botón de ícono, `aria-label`) y que el foco se vea al recorrer con Tab. `preparar.mjs` la copia dentro de `verificar.js`. Antes de usarla se comprobó que detecta un texto pálido, un botón «+» sin nombre y un foco oculto puestos a propósito.
- **Lo que encontró y se corrigió:** la línea ámbar del tema claro (2,97:1 → `#9E7409`) y el campo de fecha, cuyo botón de calendario recibe el foco sin que el campo cumpla `:focus` (ahora el contorno también va con `:focus-within`). Lo demás ya cumplía.

**Comprobado:** 5 comprobaciones nuevas en Edge: contraste en 9 pantallas en el tema claro y en el oscuro (Bandeja en lista y en tarjetas, detalle, «Hoy», Futuros, el mapa de una decisión, «Historial», Papelera y la paleta), nombres de los controles, foco en 70 pasos con Tab, y el mapa de Futuros recorrido entero con el teclado (12 de 12 botones). Dos corridas sobre copias nuevas, 257 de 257 en las dos.

#### G-36 · Mockups al día o archivados — `Hecha` · B · UI

1. *Dado* el lienzo de diseño, *entonces* las pantallas 4 a 10 muestran lo construido, o llevan el título «Archivado: no refleja la aplicación».

**Hecho el 2026-12-02**, en el [lienzo de diseño](https://claude.ai/artifact/PacN52LzqT4ZNxDMSmQw3J) (versión 27), sin cambios en el repositorio. Se eligió archivar en vez de redibujar: lo construido es más simple que lo dibujado y cambió mucho desde entonces.

- Las pantallas 4 a 10 (nuevo recurso: link, imagen, texto y PDF; detalle con incrustaciones; Futuros en filas y en árbol) se titulan «… · Archivado: no refleja la aplicación». El dibujo de cada una no se tocó.
- Quedan sin cambiar las demás: la 1 («diseño no construido»), la 2 («construido»), la 3 (Telaraña, que dice «pendiente» aunque se construyó en G-19) y de la 11 a la 16 («diferido»).

**Comprobado:** el índice del lienzo publicado tiene los siete títulos nuevos y los demás como estaban.

#### G-37 · Sistema de diseño, modo oscuro y vista de tarjetas — `Hecha` · B · UI

1. *Dado* `web/estilos.css`, *entonces* los colores, espacios y tipografías salen de variables definidas en un solo lugar.
2. *Dado* el sistema en modo oscuro, *entonces* la aplicación lo sigue sin perder contraste.
3. *Dado* la Bandeja o un tema, *cuando* elijo «Tarjetas», *entonces* cada recurso se ve con su imagen o vista previa.

**Hecho el 2026-12-02**, con el [ADR 0025](adr/0025-sistema-de-diseno-y-modo-oscuro.md). Se tomó sin preguntar: el tema oscuro sigue al sistema sin un interruptor propio; las alturas y anchos de los componentes quedan en cada regla. *El 2026-12-04 el usuario pidió el interruptor: G-54.*

- **Tokens:** `:root` define los colores por función (superficies, texto, acento, invertido, aviso, ámbar, error, estados de Futuros, telaraña), y las escalas de espacio, letra, radio y fuente. La hoja no tiene ningún color fuera de ahí.
- **Modo oscuro:** `prefers-color-scheme: dark` redefine solo los tokens de color; `color-scheme: light dark` cambia también los controles nativos.
- **Tarjetas:** «Ver como: Lista / Tarjetas» en cualquier lista; cada tarjeta con su imagen, la vista previa del link o sus notas. Se recuerda.

**Comprobado:**

- `pruebas/contraste.test.mjs` (la suite tiene 263): los pares de texto y fondo de los dos temas a 4,5:1, el foco y las líneas a 3:1, y ningún color fuera de los tokens.
- 6 comprobaciones nuevas en Edge: el tema oscuro aplicado, las tarjetas con su medio, la imagen, abrir el detalle, 420 px y que se recuerde. Dos corridas sobre copias nuevas, 257 de 257 en las dos.

### G7 · Uso real y exploración

#### G-38 · Probar con material real — `Pendiente` · M · QA, Producto

1. *Dado* un PDF escaneado o de muchas páginas subido por el usuario, *entonces* se ve incrustado en la página pedida y en otra pestaña.
2. *Dado* una decisión real del usuario con muchas ramas, *entonces* el mapa y las filas se leen sin perderse, o se anota qué falla.

**Avance del 2026-12-17: el criterio 2 está comprobado; el 1, a medias.** El usuario trajo material real: la plantilla «Segundo cerebro con Claude Code» (un PDF de 2 páginas, 188 KB, en `material/`, fuera de git). De ese PDF salió también la decisión real: el [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md) y el bloque G12.

- **Criterio 2, la decisión:** «ADR 0034 · ¿Cómo convertir los vaults en un segundo cerebro?» está en Futuros del vault de ejemplo, con 4 opciones, 9 consecuencias, 6 futuros y 4 subdecisiones (dos elegidas y dos abiertas, que responde el usuario). Se revisó en Edge a 1366 × 900.
  - El mapa se lee: los 6 futuros están a la vista, los descartados se atenúan con su motivo y cada subdecisión cuelga de su tarjeta con su estado.
  - **Falla:** el futuro elegido no cabe. Con tres consecuencias el mapa mide 1215 px y el recuadro muestra 1039: «Futuro 1 · Elegido» y su motivo quedan fuera, y la barra para desplazarse está al final del mapa, 1213 px más abajo.
  - **Molesta:** el motivo de un descarte se repite igual bajo cada futuro de la misma opción, y el motivo de la elección queda en una columna de unos 120 px.
- **Criterio 1, el PDF:** se subió a una copia del vault de ejemplo (puerto 4188).
  - En otra pestaña abre en la página pedida («2 de 2») y se lee bien. Incrustado con `#page=2` muestra la página 2.
  - **Falla:** en el panel de detalle el marco mide 282 px de ancho, también con la ventana a 1920 px. La página entra completa, pero el texto no se lee.
  - **Sin confirmar:** las primeras veces el marco quedó gris más de 10 segundos, también con el PDF de ejemplo de 3 páginas. Puede ser del navegador manejado por script; hay que verlo a mano.
  - **Sigue pendiente:** un PDF escaneado o de muchas páginas. Este trae texto y tiene 2.
- **En el vault de ejemplo:** la tarea «Probar Futuros con una decisión real de muchas ramas» quedó hecha, con su prueba «Prueba · Futuros y un PDF con material real (2026-12-17)». «Estado y próximos pasos» quedó al día. El vault sale sano (340 recursos).
- Las dos fallas quedaron en «Deuda conocida, sin historia todavía».

#### G-39 · Métricas del proyecto desde los metacampos — `Hecha` · B · Líder técnico

1. *Dado* un tema de iteración con tareas que llevan `horas` y `estado`, *cuando* lo abro, *entonces* veo el total de horas y cuántas tareas hay en cada estado.

**Hecho el 2026-12-02**, sin ADR. Se tomó sin preguntar: las métricas se ven en cualquier tema o vista, no solo en los «de iteración», y se calculan sobre lo que muestra la lista (respetan los filtros).

- **Regla:** `web/metricas.js`, sin DOM. Suma los metacampos de tipo número, o sin tipo si todos sus valores son números; cuenta los valores de los de tipo lista, o sin tipo con 8 valores distintos o menos. Un nombre en un solo recurso, sin tipo, no da métrica. Lo que no calza con un tipo número se cuenta aparte.
- **Interfaz:** un recuadro «Métricas» bajo el título de la lista: «horas: 10,5 en total (3 de 3) · estado: hecha 2 · pendiente 1».

**Comprobado:** 4 pruebas automáticas en `pruebas/metricas.test.mjs` y 1 comprobación en Edge con una iteración de tres tareas. Dos corridas sobre copias nuevas, 229 de 229 en las dos.

#### G-40 · Exportar una decisión o un ADR — `Hecha` · B · Innovación

Ya está como idea en la Bandeja del vault de ejemplo.

1. *Dado* una decisión, *cuando* pulso «Exportar», *entonces* se descarga un Markdown con sus notas, sus futuros, lo elegido y lo descartado, y con las incrustaciones resueltas como texto.

**Hecho el 2026-12-02**, sin ADR. Un ADR del vault es una decisión con camino elegido, así que exportar una decisión cubre los dos.

- **Exportador:** `web/exportar.js`, sin DOM. Arma el Markdown con el tema, las notas, los criterios, la elección (con por qué y lo descartado al elegir), los futuros con su estado, cada opción y consecuencia (descarte, notas, valoración, evidencia, a qué lleva y qué decisión abre) y el historial de reaperturas. Las incrustaciones quedan como citas con su texto (por sección o bloque); las rotas, circulares, imágenes y PDF, avisadas; los links `[[…]]`, como el título al que apuntan.
- **Servidor:** `GET /api/exportar/<id>` lo entrega como descarga (`text/markdown`, con el título como nombre de archivo). Solo lee.
- **Interfaz:** «Exportar en Markdown» en el detalle de una decisión, junto a «Ver sus futuros».

**Comprobado:** 2 pruebas automáticas en `pruebas/exportar.test.mjs` (una decisión completa por la API y la resolución de incrustaciones) y 1 comprobación en Edge. Dos corridas sobre copias nuevas, 229 de 229 en las dos.

#### G-41 · Búsqueda por significado, como experimento — `Hecha` · B · Innovación

El 2026-12-03 el usuario eligió `qwen3-embedding:0.6b` con Ollama: entre los modelos locales de menos de 1 GB es el de mejor promedio multilingüe (MMTEB 64,33), que incluye español ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)).

1. Antes de construirla hay un ADR que decide el modelo local y cómo convive con el [ADR 0007](adr/0007-clasificacion-por-reglas.md).
2. *Dado* el experimento, *entonces* se puede apagar, y apagado la aplicación funciona igual que antes.
3. Nada sale del computador del usuario.

**Hecho el 2026-12-03**, con el [ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md) (criterio 1). Se tomó sin preguntar: apagada por defecto y encendida con `TELARANA_SEMANTICA=1`; la caché en `<datos>/_semantica.json`; hasta 30 resultados; una búsqueda por significado no se guarda como vista. *El 2026-12-04 el usuario pidió encenderla desde la interfaz: G-51.*

- **Servidor** (`semantica.mjs`): pide los vectores a Ollama (`POST /api/embed`) por tandas de 16, en segundo plano, al arrancar y cuando cambian los datos (mira cada 3 s una huella barata: cantidad de recursos, último `modificado` y la versión de G-24). Solo acepta un Ollama en `127.0.0.1`, `localhost` o `[::1]` (criterio 3). Guarda la huella del texto y el vector de cada recurso; solo recalcula lo que cambió. `GET /api/semantica` dice si está encendida y cuántos recursos están preparados; `GET /api/semantica/buscar?q=` devuelve los más parecidos. La consulta lleva la instrucción que pide Qwen3; los recursos, no.
- **Interfaz:** con la búsqueda encendida, al escribir en el buscador aparece la ficha «Por significado» con lo que hace. Encendida, la lista trae lo más parecido primero y dice cuántos recursos están preparados; los filtros de tipo, plataforma y tema siguen valiendo. Si Ollama no responde, la lista lo dice.
- **Apagada** (criterio 2): el servidor no llama a nadie ni escribe nada nuevo, `/api/semantica` responde `{ activa: false }` y la página es la de antes.
- **git:** `_semantica.json` en `.gitignore`.

**Comprobado:** 6 pruebas automáticas en `pruebas/semantica.test.mjs` (la suite tiene 279), con un Ollama de mentira que entiende unos pocos sinónimos (`pruebas/interfaz/ollama-de-prueba.mjs`): solo direcciones locales; apagada no llama ni escribe; con una dirección ajena queda apagada sin pedir nada; encendida encuentra «el carro» buscando «automóvil», reutiliza la caché al reiniciar, recalcula solo lo que cambió y no devuelve lo eliminado; y si Ollama no responde lo dice sin afectar lo demás. En Edge, 1 comprobación nueva en `verificar.js` (apagada no se ve nada; dos corridas, 282 de 282) y 11 en `pruebas/interfaz/significado.js`, contra un servidor encendido con el Ollama de prueba (dos corridas, 11 de 11).

Con el modelo real se probó el 2026-12-03, en Docker (`ollama/ollama:0.40.1`, contenedor `telarana-ollama`, puerto 11436, GPU NVIDIA T600 de 4 GB), sobre una copia del vault de ejemplo: indexó 170 recursos en 203 s (cerca de 1,2 s cada uno) y cada consulta tardó unos 340 ms. En 10 consultas escritas sin las palabras del recurso buscado, el esperado salió entre los 3 primeros en 6: «dibujar las conexiones entre ideas» trae la HU-07 primero, y «how do I back up my files», en inglés, trae «Respaldos y recuperación» segundo. Falló en las consultas abstractas: «vocabulario del proyecto» no trae el Glosario, «qué falta por hacer» no trae «Estado y próximos pasos» y «lecciones aprendidas» no trae las retrospectivas. Los recursos de una sola línea, como las consecuencias de Futuros, quedan arriba con frecuencia. Los puntajes van de 0,4 a 0,6, así que no hay un corte claro entre lo pertinente y lo que no. En Edge, `significado.js` dio 9 de 11: las dos que fallan suponen los sinónimos del Ollama de prueba («automóvil» trae primero la HU-10, que nombra el carro y el automóvil; «receta» no trae el guiso). Con el Ollama de prueba sigue dando 11 de 11.

**Mejorado el mismo día**, a pedido del usuario ([ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md), ampliado). El texto de cada recurso lleva su tipo y sus temas, y las opciones y consecuencias van dentro del texto de su decisión, sin vector propio. Con las mismas 10 consultas y el modelo real:

| | Antes | Después |
|---|---|---|
| Entre los 3 primeros | 6 de 10 | 7 de 10 |
| En el primer puesto | 1 | 3 |
| Indexados | 170 recursos en 203 s | 114 en 142 s |

- Mejoró en las preguntas concretas: «base de datos relacional» trae el ADR 0001 primero (antes, ni entre los 3), y «proteger la app de sitios web maliciosos», el ADR 0008 primero (antes, segundo).
- Siguen fallando las tres abstractas: «lecciones aprendidas», «qué falta por hacer» y «vocabulario del proyecto». Parece un límite del modelo pequeño, no del texto.
- 1 prueba nueva en `pruebas/semantica.test.mjs`, y `significado.js` cuenta solo lo que tiene vector: con el Ollama de prueba, 11 de 11 en dos corridas.

**Comparado con `bge-m3` el mismo día**, a pedido del usuario. `TELARANA_MODELO` elige el modelo, y la instrucción de Qwen3 solo va con Qwen3. Con las mismas 10 consultas:

| | `qwen3-embedding:0.6b` | `bge-m3` |
|---|---|---|
| Entre los 3 primeros | 7 de 10 | 6 de 10 |
| En el primer puesto | 3 | 5 |
| Indexar 114 recursos | 142 s | 295 s |
| Cada consulta | unos 340 ms | entre 0,1 y 10 s |

Se complementan: `bge-m3` acierta las tres abstractas que fallaba Qwen3 (todas en el primer o segundo puesto) y falla en el grafo, la base de datos relacional, la IA y las conversaciones de Microsoft. El valor por defecto sigue siendo Qwen3 hasta probar con `datos/`.

**Cinco modelos comparados el mismo día**, a pedido del usuario. Cada familia recibe ahora el prefijo de su ficha oficial (ver el [ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md)). Con las mismas 10 consultas:

| Modelo | Tamaño | Entre los 3 primeros | En el primer puesto | Indexar 114 recursos | Cada consulta |
|---|---|---|---|---|---|
| `embeddinggemma` | 621 MB | **9 de 10** | **8** | **50 s** | **unos 100 ms** |
| `qwen3-embedding:4b` | 2,5 GB | 9 de 10 | 5 | 924 s | de 1 a 2,8 s |
| `snowflake-arctic-embed2` | 1,2 GB | 8 de 10 | 2 | 272 s | de 0,2 a 3,6 s |
| `qwen3-embedding:0.6b` (por defecto) | 639 MB | 7 de 10 | 3 | 142 s | unos 340 ms |
| `bge-m3` | 1,2 GB | 6 de 10 | 5 | 295 s | de 0,1 a 10 s |

`embeddinggemma` acierta tanto las consultas abstractas como las técnicas, y es el más rápido.

**Modelo por defecto desde el 2026-12-03: `embeddinggemma`**, por decisión del usuario. Con el vault de ejemplo y sin `TELARANA_MODELO`, el servidor usa `embeddinggemma`. Indexó 114 recursos en 29 s y repitió 9 de 10 consultas, 8 en el primer puesto. En Edge, `significado.js` dio 10 de 11 con el modelo real (la que falla espera que «automóvil» traiga primero la nota del carro, y trae la HU-10, que nombra el carro y el automóvil) y 11 de 11 en dos corridas con el Ollama de prueba.

**Parecido mínimo** ([ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md), pedido por el usuario el mismo día): 0,22 para `embeddinggemma`, por modelo y cambiable con `TELARANA_MINIMO`. Si nada lo alcanza, la lista lo dice. Con el vault de ejemplo, los aciertos en el primer puesto dieron de 0,266 a 0,553, y lo mejor de seis preguntas sin nada que ver («receta de pizza napolitana», «precio del dólar», «cómo cuidar un gato»…), de 0,091 a 0,194. Con 0,22 lo ajeno no muestra nada y los 9 aciertos siguen; se pierde la retrospectiva de «lecciones aprendidas» (0,202), que salía séptima.

- **Comprobado:** 1 prueba nueva en `pruebas/semantica.test.mjs` (la suite tiene 289).
- **En Edge, `significado.js`:** 1 comprobación nueva, la lista sin resultados. Con el Ollama de prueba, 12 de 12 en dos corridas; con el modelo real, 11 de 12, con la falla de la HU-10 de siempre.
- **`verificar.js`:** 282 de 282 en dos corridas.
- **El Ollama de prueba** ahora quita los prefijos de EmbeddingGemma y de Arctic, como ya quitaba la instrucción de Qwen3.

De la comparación con `bge-m3` quedaron 1 prueba nueva y una comprobación más (otro modelo, sin la instrucción; la suite tiene 288). Una de las pruebas de la mejora anterior fallaba a veces con el equipo cargado: esperaba que el contador cuadrara y no que la decisión se recalculara con sus etapas. Ahora espera eso (5 corridas seguidas sin fallas).

**Falta del usuario:** decidir con el uso, sobre `datos/`, si el experimento sirve. La primera indexación de unos 680 recursos tomaría unos 14 minutos en esta GPU.

#### G-42 · Capturar desde el celular — `Descartada (D-10)` · B · Producto

Descartada el 2026-12-03: el servidor sigue solo en `127.0.0.1`. Con la carpeta de datos sincronizada, la carpeta de entrada (G-23) recibe lo que se suelte desde otro dispositivo ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)).

Choca con el [ADR 0008](adr/0008-seguridad-del-servidor-local.md): hoy el servidor solo escucha en `127.0.0.1`.

1. *Dado* lo que decida la D-10, *cuando* comparto un link desde el celular, *entonces* llega a la Bandeja sin que el servidor quede abierto a la red para cualquiera.

#### G-43 · Salud del vault — `Hecha` · M · Arquitectura de información

Pedida por el usuario el 2026-12-03, después de leer el vault de ejemplo de punta a punta y encontrar que se había quedado en la iteración 3 sin decirlo. Además tenía una referencia escrita a un recurso que no existe, valores distintos para lo mismo («cerrado» y «cerrada»), temas sin descripción y cosas «en curso» sin fecha de revisión. Nada de eso lo veía una prueba.

1. *Dado* un link, una incrustación, un tema o una relación que apunta a algo que no existe, *cuando* reviso la carpeta, *entonces* aparece con lo que hay que corregir.
2. *Dado* un metacampo con valores casi iguales o fuera de su tipo, *cuando* reviso, *entonces* aparece.
3. *Dado* un tema sin descripción, o algo «en curso» o «pendiente» sin fecha de revisión, *cuando* reviso, *entonces* aparece.
4. *Dado* el vault de ejemplo, *cuando* corren las pruebas, *entonces* sale sano.

**Hecho el 2026-12-03**, sin ADR: no cambia la arquitectura y no escribe nada.

- **`salud.mjs`:** ocho reglas que se calculan sobre los archivos, con lo que la interfaz ya usaba (`web/markdown.js` para las referencias y `web/metacampos.js` para los tipos): incrustación rota, link roto, «Ver «Título»» sin destino, tema o relación a un id que no existe, valor fuera de su tipo, valores casi iguales (solo cambian en el género o el plural; se marca la forma menos usada), tema sin descripción y abierto sin fecha de revisión (salvo lo archivado). Como script, `node salud.mjs [carpeta]` lee la carpeta (por defecto `TELARANA_DATOS` o `datos/`), dice qué encontró agrupado por regla y sale con código 1 si hay algo.
- **El vault de ejemplo**, corregido por la API del servidor, sin regenerarlo (D-06):
  - cierra la iteración 3 con su retrospectiva;
  - suma la iteración 4 («Capturar y reutilizar») con HU-08 a HU-12, sus tareas y sus pruebas, y los ADR 0026 y 0027 como decisiones de Futuros (pedido por el usuario; el ejemplo sigue sin cargar los demás ADR, como dice la D-07);
  - agrega «Estado y próximos pasos», enlazado desde «Empieza aquí»;
  - conecta las tareas con «Implementa a» en vez del metacampo `historia`;
  - fija tipos de metacampo (`estado` como lista, `puntos`, `iteracion`, `horas` y `semana` como número) y unifica los valores;
  - pone al día el Glosario (apunte, mensaje, plantilla, marcador), la Visión, el C4, los riesgos y la nota de `verificar.js`;
  - describe cada tema y da una línea de «por qué» a las notas de cada opción.

  Pasó de 130 a 170 recursos.

**Comprobado:** 7 pruebas en `pruebas/salud.test.mjs` (la suite tiene 286): cada regla con un caso que la cumple y otro que no, el script sobre carpetas temporales (código 1 con hallazgos, 0 sana) y el vault de ejemplo, que sale sano. Antes de corregirlo, el script encontró 13 hallazgos en sus 130 recursos. En «Huecos» del vault queda 1 caso, el que ya estaba: la «Prueba de acceso a Graph», que fue manual. Sin cambios en la interfaz, así que no hay comprobaciones nuevas en Edge.

**Falta del usuario:** sobre `datos/`, el script encuentra 41 hallazgos: 40 temas sin descripción y una relación a un recurso que no existe. Corregirlos es opcional; `node salud.mjs` dice cuáles son. Una vista de salud en la aplicación queda como idea, sin historia.


#### G-44 · Buscar imágenes por lo que se ve en ellas — `Hecha` · M · Innovación

Pedida por el usuario el 2026-12-03: después de agregarle imágenes al vault de ejemplo, que también se pudieran buscar por significado. Hasta ahora, la búsqueda por significado veía solo el título y las notas de una imagen. De las 48 imágenes de `datos/`, 42 no tienen notas propias.

1. *Dado* una imagen con texto o un diagrama, *cuando* busco por significado algo que solo se ve dentro de ella, *entonces* la encuentro.
2. *Dado* que falta el modelo de visión, *cuando* busco, *entonces* la imagen se encuentra por su título, como antes, y se avisa una vez.
3. Nada sale del computador y nada se escribe en los recursos.

**Hecho el 2026-12-03**, con el [ADR 0028](adr/0028-imagenes-descritas-por-un-modelo-de-vision.md). Antes se comparó, a pedido del usuario y con las mismas 6 imágenes y 6 preguntas, describir con un modelo de visión contra el vector multimodal de EmbeddingGemma 2:

| Camino | Imagen correcta en el 1.er puesto | Por imagen |
|---|---|---|
| Solo el título (antes) | 2 de 6 | — |
| **Describir con `qwen3-vl:4b-instruct`** | **6 de 6** | unos 180 s |
| EmbeddingGemma 2 | 5 de 6 | unos 29 s |

Con texto, EmbeddingGemma 2 bajaba de 9 a 6 de 10. Entre los modelos de visión, `qwen3-vl:4b-instruct` fue más preciso que `qwen3-vl:2b-instruct` y que `gemma3:4b`, que inventaba cosas. Las variantes de Qwen3-VL sin `-instruct` devolvían la descripción vacía.

- **`semantica.mjs`:**
  - el modelo de visión (`TELARANA_VISION`, por defecto `qwen3-vl:4b-instruct`; `no` lo apaga) describe las imágenes de a 5, después de indexar todo por su texto;
  - la descripción se suma al texto («Lo que muestra la imagen: …») y se recalculan los vectores de cada tanda;
  - las descripciones quedan en `_semantica.json`, por el hash de la imagen;
  - sin el modelo, avisa una vez y no insiste.
- **`servidor.mjs`:** pasa el archivo de cada imagen a la búsqueda y anuncia el modelo de visión al arrancar.
- **Interfaz:** la línea de «Por significado» dice «N de M imágenes descritas».
- **Ollama:** el contenedor `telarana-ollama` pasó a la imagen `ollama/ollama` más reciente, la 0.40.19, para poder probar EmbeddingGemma 2.

**Comprobado:**
- `pruebas/semantica.test.mjs`: 4 pruebas nuevas con un Ollama de mentira que «ve» un carro rojo. Comprueban que la imagen se encuentra por lo que se ve, que no se describe dos veces al reiniciar, que sin el modelo avisa una vez y busca por el título, y que con `no` se apaga.
- `significado.js` en Edge: 3 comprobaciones nuevas, 15 de 15 en dos corridas con el Ollama de prueba.
- De punta a punta con los modelos reales, sobre una copia del vault de ejemplo y sin configurar nada, `qwen3-vl:4b-instruct` describió las 3 capturas en 11,2 min. Con preguntas sobre lo que se ve en ellas («un grafo de nodos conectados con flechas y su leyenda», «opciones para guardar los datos: SQLite o PostgreSQL…»), cada captura salió primera entre las imágenes y tercera entre todos los recursos, detrás del apunte o la decisión que tratan lo mismo. Las descripciones tienen errores sueltos de lectura («TelaRaía»; toma el texto de ejemplo del buscador como un metacampo). `node --test`: 293 de 293. `verificar.js`: 282 de 282 en dos corridas.

**Falta del usuario:**
- Reiniciar el servidor con la búsqueda encendida. La primera vez describe las 48 imágenes de `datos/` en segundo plano (unas 2,4 horas con una GPU de 4 GB).
- El contenedor `telarana-ollama` se detuvo solo una vez durante las pruebas: si `Ollama no responde`, `docker start telarana-ollama`. *Desde G-45 ese contenedor no existe: Ollama es el servicio `ollama` del compose, con el mismo volumen.*

#### G-45 · Desplegar con docker compose — `Hecha` · M · DevOps

Pedida por el usuario el 2026-12-04: la infraestructura como código, todo en un `docker-compose.yml`, con su vault en un puerto y el de ejemplo en otro. Puso una condición: que no se pierda la edición desde Windows ni desde dentro del contenedor Linux.

1. *Dado* `docker compose up -d --build`, *entonces* `datos/` se abre en <http://127.0.0.1:4173> y el vault de ejemplo en <http://127.0.0.1:4174>, cada uno en su contenedor y con Ollama compartido.
2. *Dado* un `.md` creado, editado o borrado desde dentro del contenedor, *cuando* la página está abierta, *entonces* se ve en menos de 3 s, como pide G-24. *Dado* lo mismo desde Windows, *cuando* vuelvo a la página (foco, pestaña o recarga), *entonces* se ve en ese momento. *Cambiado el 2026-12-04 a pedido del usuario: antes pedía que lo de Windows también se viera mientras se mira la página, lo que costaba ~20 % de un núcleo.*
3. Ningún puerto queda abierto a la red: todos se publican solo en `127.0.0.1`, y el control de anfitrión del ADR 0008 sigue igual.
4. *Dado* una ruta de datos mal escrita, *entonces* el contenedor no arranca, en vez de abrir un vault vacío.
5. *Dado* un servidor que ya tiene abierta una carpeta, *cuando* otro intenta abrirla, sea en Windows o en un contenedor, *entonces* el segundo no arranca y dice quién la tiene.
6. Fuera de Docker, sin las variables nuevas, todo funciona como antes.

**Hecho el 2026-12-04**, con el [ADR 0029](adr/0029-despliegue-con-docker-compose.md). Antes de decidir se midió que lo guardado desde Windows en una carpeta montada da 0 avisos a `fs.watch` dentro del contenedor. Lo editado adentro sí avisa.

- **`Dockerfile`, `.dockerignore`, `docker-compose.yml`:** la imagen `telarana:local` sobre `node:24-alpine`, con solo el código, y tres servicios: `telarana-mio`, `telarana-ejemplo` y `ollama`, este con el volumen `telarana-ollama` de antes, declarado externo. Las carpetas se montan desde el disco con `create_host_path: false`, y los puertos se publican como `127.0.0.1:N:N`.
- **`servidor.mjs`:**
  - `TELARANA_ESCUCHAR`: dónde escucha; por defecto, `127.0.0.1`.
  - `TELARANA_SONDEO`: barre `recursos/` y `entrada/` además de `fs.watch`, una vez por minuto en Docker y cuando una página vuelve (`/api/cambios?revisar=1` barre antes de responder). Lee de a 32 archivos en paralelo.
  - `TELARANA_EXIGIR_DATOS`: no arranca sin `recursos/`.
  - Ctrl+C y SIGTERM sueltan el cerrojo.
- **`cerrojo.mjs`:** `_servidor.lock`, con un contador de latidos, para que haya un solo servidor por carpeta. En el mismo equipo pregunta si el proceso vive; en otro, mira si el contador sube. Está en `.gitignore`.
- **`semantica.mjs`:** `TELARANA_OLLAMA_LOCALES` acepta como locales los servicios del compose que nombre. Solo nombres de una palabra, nunca un dominio ni una IP.
- **`scripts\levantar.cmd`:** abre Docker Desktop si hace falta, avisa si un `node servidor.mjs` ocupa los puertos, levanta, espera a que los servidores estén sanos y limpia las imágenes viejas. Con `-Detener`, baja todo.
- **`web/app.js`:** al recargar, al recuperar el foco la ventana y al volver a verse la pestaña, pide `revisar=1`. Las consultas a `/api/cambios` van de a una.

**Decisiones revisadas con el usuario el 2026-12-04:**
- **Lo de Windows se ve al volver a la página, no mientras se mira.** Era cada 1 s con la página abierta. Se cambió: ver lo de Windows en 1 s costaba entre 17 % y 24 % de un núcleo; ahora, cerca de 0 %.
- **Se confirmaron:** Ollama siempre encendido en el compose (no en un perfil, como se había dicho en la conversación), búsqueda por significado en los dos vaults, y arranque automático con Docker Desktop (`restart: unless-stopped`).
- **No se preguntaron, quedan como están:** `node:24-alpine`, `init: true`, el cerrojo que da por muerto a un dueño de otro equipo a los 15 s sin latidos, y `TELARANA_OLLAMA_LOCALES`.

**Comprobado:**
- `pruebas/docker.test.mjs`, 16 pruebas, tres corridas sin fallas:
  - el sondeo con `fs.watch` mudo encuentra lo creado, editado y borrado, y sin sondeo no se ve nada;
  - lo escrito por la aplicación no cuenta como cambio por fuera;
  - la consulta de cada 1,5 s no barre; `revisar=1` barre y responde con lo cambiado, y un segundo aviso pegado al primero no barre otra vez;
  - la carpeta de entrada también se sondea;
  - dónde se escucha, y que el control de anfitrión sigue rechazando otros Host;
  - la carpeta exigida;
  - el cerrojo: dueño vivo, soltar al cerrar, abandonado en este equipo o en otro, y contador que sube;
  - el compose: solo `127.0.0.1`, el mismo puerto afuera y adentro, y montajes sin crear la carpeta.
- Una prueba nueva en `semantica.test.mjs`. `node --test`: 310 de 310. `verificar.js` en Edge: 282 de 282 en dos corridas sobre copias nuevas.
- **Contra los contenedores** (un script que escribe desde Windows y con `sed -i` por `docker compose exec`, y Edge con playwright-cli):
  - en Edge, un apunte creado desde Windows no aparece mientras se mira la página; al devolverle el foco aparece en 0,23 s, y al borrarlo desaparece en 0,26 s;
  - lo hecho dentro del contenedor se ve en menos de 1 s, con las tildes intactas al leerlo desde Windows;
  - con una página abierta y sin ella, cerca de 0 % de CPU;
  - `node servidor.mjs` en Windows sobre `datos/` se niega a arrancar a los 15 s: «ya la usa el proceso 7 en «telarana-mio»»;
  - `docker compose stop` suelta el cerrojo, y `levantar.cmd` termina con los dos servidores sanos.
- **Dos tropiezos encontrados al probar:**
  - el ADR 0027 rechazaba el Ollama del compose por llamarse `ollama` (de ahí `TELARANA_OLLAMA_LOCALES`);
  - barrer de a un archivo tardaba 1,5 s y daba hasta 4 s de demora (de ahí la lectura en paralelo).

**Falta del usuario:**
- Usar `scripts\levantar.cmd` en lugar de las dos consolas, y recargar las páginas abiertas con Ctrl+F5.
- Probar con VS Code o el Bloc de notas: editar un `.md` de `datos/recursos/`, volver a Edge y ver que la aplicación lo muestra sola.

### G8 · El arnés del agente, en el vault ([ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md))

Decidido por el usuario el 2026-12-04, a partir del paper *Harness²* (arXiv:2610.14224): el arnés que mejora a Telaraña vive en el vault de ejemplo, con la forma de cualquier otro dato (homoiconicidad). El detalle está en la [propuesta](propuesta-arnes-recursivo.md). G-46 y G-47 valen por sí solas; G-49 y G-50 se hacen solo si el piloto de G-48 cumple su criterio.

#### G-46 · El arnés base dentro del vault — `Hecha` · A · Arquitectura de información

1. *Dado* el vault de ejemplo, *entonces* tiene el tema «08 · Arnés» con los subtemas «Arnés base» y «Biblioteca», cada uno con descripción, y «Empieza aquí» y «Estado y próximos pasos» los nombran.
2. *Dado* `_metacampos.json`, *entonces* `componente` (prompt, guarda, skill, guía, script, subagente, hook) y `alcance` (referencia, invariante, dominio) son listas, y `pruebas_verdes`, `fallas`, `vueltas`, `minutos` y `tokens` son números.
3. *Dado* «Arnés base», *entonces* tiene un apunte por componente: la definición de «hecho», «nunca contra `datos/`», «Markdown propio, sin dependencias» y cómo se prueba.
4. *Dado* las tres lecciones de la memoria del agente (vault vivo, curl sin UTF-8, heredoc que pierde barras), *entonces* están en «Biblioteca» como `pospuesta`, hasta tener una corrida que las respalde.
5. *Dado* el tema «Plantillas», *entonces* tiene «Corrida», «Lección» y «Decisión de arnés».
6. Todo se crea por la API del servidor del 4174, y `node salud.mjs ejemplos/proyecto-desde-cero` sale sano.

**Hecho el 2026-12-04**, con el [ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md), sin código nuevo: 14 recursos creados por la API del 4174 con un script de un solo uso (el servidor corrió con `node servidor.mjs`, porque Docker no estaba arriba).

- **Temas:** «08 · Arnés», con «Arnés base» y «Biblioteca», cada uno con su descripción. El vault no tenía «Plantillas»: se creó en la raíz.
- **Arnés base:** «Definición de «hecho»» y «Cómo se prueba» (`componente: guía`), «Nunca contra datos/» y «Markdown propio, sin dependencias» (`guarda`), todos `vigente`.
- **Biblioteca:** las tres lecciones de la memoria, con «Cuándo aplica», «Lección» y «Evidencia», `pospuesta` y revisión el 2027-01-04. Sin preguntar: el vault vivo es `dominio`; curl y heredoc, `invariante` (pasan en cualquier tarea).
- **Plantillas:** «Corrida», «Lección» y «Decisión de arnés».
- **`_metacampos.json`:** `componente` y `alcance` (listas); `pruebas_verdes`, `fallas`, `vueltas`, `minutos` y `tokens` (números).
- «Empieza aquí» suma el paso 8 («08 · Arnés») y «Estado y próximos pasos», el punto 4 de «Qué sigue». Los dos decían «siete ADR» y ya eran ocho: se corrigió.
- **Comprobado:** `node salud.mjs ejemplos/proyecto-desde-cero` sano con 195 recursos; `node --test` 315 de 315.

#### G-47 · Cargar el arnés y medir cada corrida — `Hecha` · A · DevOps

1. *Dado* que empieza una sesión de Claude Code en el repositorio, *cuando* corre el hook `SessionStart`, *entonces* `arnes.mjs` entrega como contexto los componentes `vigente` de «Arnés base» y el título y «Cuándo aplica» de cada lección vigente, leídos con `leerRecurso` y sin el servidor.
2. *Dado* un componente `skill` vigente, *entonces* `arnes.mjs` lo proyecta a `.claude/skills/<slug>/SKILL.md` con la cabecera «generado desde el vault: no editar aquí», y esa carpeta está en `.gitignore`.
3. *Dado* que termina un turno del agente, *cuando* corre el hook `Stop`, *entonces* `.ia/captura` recibe el resultado de `node --test` (cuántas pasan y fallan).
4. *Dado* una sesión capturada, *cuando* corro `scripts/metricas-arnes.mjs`, *entonces* da fallas de herramienta, pedidos de permiso, vueltas (ediciones al mismo archivo tras una falla), minutos hasta el primer verde y tokens, y puede crear la corrida en el vault por la API.
5. Ninguna corrida guarda prompts, textos de recursos ni rutas personales: solo números y el id de la sesión.
6. Las 7 sesiones ya capturadas quedan como corridas de línea base.

**Hecho el 2026-12-04**, con el [ADR 0030 ampliado](adr/0030-arnes-homoiconico-en-el-vault.md). El usuario decidió que los hooks vayan en `.claude/settings.local.json`: dentro del repositorio pero fuera de git, solo en este computador.

- **`arnes.mjs`:** sin argumentos (hook `SessionStart`) lee el vault con `leerRecurso`, entrega como `additionalContext` los componentes vigentes de «Arnés base» y el título y «Cuándo aplica» de las lecciones vigentes, proyecta los componentes `skill` a `.claude/skills/<slug>/SKILL.md` con la marca «generado desde el vault» (borra los que dejaron de estar vigentes y no toca lo que no tiene la marca) y anota en la captura cuántos componentes cargó. Con `--stop` (hook `Stop`, en segundo plano con `async`) corre `node --test` solo si cambió la firma del árbol (HEAD, diff y archivos sin versionar) y anota cuántas pasan y fallan. Nunca bloquea la sesión.
- **`scripts/metricas-arnes.mjs`:** de la captura y del transcript (los dos en este computador) saca fallas, permisos, vueltas, minutos hasta el primer verde, tokens (entrada, escritura en caché y salida; sin las lecturas de caché) y pruebas verdes. `--crear` guarda la corrida en «08 · Arnés / Corridas» por la API del 4174; una sesión que ya tiene corrida no se repite.
- **Línea base (criterio 6):** las 7 sesiones cerradas, como corridas en el vault. Van de 336 mil a 1,7 millones de tokens, de 0 a 6 fallas y de 0 a 10 vueltas.
- **Sin preguntar:** el subtema «Corridas» dentro de «08 · Arnés» (la propuesta las ponía en el tema de la iteración, y la línea base no tiene iteración); el metacampo `permisos` (número); qué cuenta como vuelta (editar un archivo ya editado con una falla de cualquier herramienta entre medio); los tokens sin las lecturas de caché.
- **Comprobado:** 8 pruebas nuevas en `pruebas/arnes.test.mjs` (la suite tiene 323): qué entra del vault, el vault de ejemplo, la proyección de skills, el hook `SessionStart` y uno roto que no bloquea, el hook `Stop` que no repite con el mismo árbol (con un `node --test` de mentira), los números de una sesión y que solo salen números. `salud.mjs`: sano con 203 recursos.
- **Falta comprobar:** que Claude Code cargue el hook en la próxima sesión. Si lo hace, `.ia/captura/<sesión>.jsonl` tiene una línea `"evento":"Arnes"` y, después de cada turno con cambios, una `"evento":"Stop"`.

#### G-48 · Piloto del paso contrastivo en tres historias — `Hecha (no cumplió su criterio)` · A · Liderazgo técnico

**Cerrado el 2026-12-07**, con G-55, G-56 y G-57. **No cumplió el criterio de éxito: cero de tres** (se pedían dos). Por eso G-49 y G-50 se descartaron, con la decisión «¿Seguir con G-49 y G-50 después del piloto del arnés?» en Futuros del vault de ejemplo ([ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md), ampliación del 2026-12-07).

| Historia | Elegida en la revisión ciega | Mejora frente a la referencia | Empeora |
|---|---|---|---|
| G-55 | dominio | fallas, minutos, tokens | pruebas verdes |
| G-56 | invariante | pruebas verdes, tokens | fallas, vueltas, minutos |
| G-57 | dominio | fallas, minutos, tokens | pruebas verdes, vueltas |

Lo que dejó: el arnés que gana depende de la historia y no hay una lección que se repita; los números de una sola corrida no siguieron a la calidad (en G-56, la más rápida fue la peor en la revisión); y el paso contrastivo sí sirvió como forma de trabajo, porque en las tres historias la integración de lo mejor de las tres variantes superó a cada una.

**Repetido el 2026-12-07 con el método real de Harness²**, después de leer su código. En cada historia, los candidatos salen de la trayectoria de la base, se compone un arnés y se corre, y una biblioteca pasa de una historia a la siguiente. El juez fueron las pruebas ocultas del commit real más un revisor a ciegas. **Tampoco cumplió su criterio:**
- la compuesta ganó solo en G-57 (26 contra 25 pruebas ocultas);
- en G-55 empató en las pruebas y perdió con el revisor;
- en G-56 pasó menos (7 contra 9).

Esta vez sí se repitió una lección: «Cómo trabajar en el worktree», sin heredoc. La decisión no cambia. El detalle está en el ADR 0030, ampliación «El piloto otra vez, con el método real de Harness²».

1. *Dado* una historia grande o de prioridad A, *cuando* empieza, *entonces* existe en Futuros la decisión «Arnés para HU-xx · ¿Qué cambiar?», con tres opciones (referencia, invariante, dominio) y los criterios Pruebas verdes, Fallas, Vueltas, Minutos y Tokens.
2. *Dado* las tres opciones, *entonces* cada una corre en su worktree, con el mismo modelo y sobre una copia de prueba, nunca sobre `datos/`. Cada una deja una corrida unida por `evidencia` a favor o en contra, y sus consecuencias con `lleva_a`.
3. *Dado* los tres diffs de código, *entonces* un agente que no ve las opciones los compara contra la definición de «hecho» antes de elegir.
4. *Dado* el camino elegido, *entonces* lleva motivo y los descartados el suyo.
5. **Criterio de éxito:** en dos de tres historias, el camino elegido mejora tres criterios sin empeorar ninguno. Si no, G-49 y G-50 se descartan con una decisión que diga por qué.
6. ~~Falta del usuario: elegir las tres historias y el tope de tokens por historia.~~ Elegidas el 2026-12-04: G-55 (respaldo automático de lo que se cambia desde la interfaz), G-56 («Deshacer» en Futuros y en las relaciones) y G-57 (tablas en las notas), todas de prioridad A. El tope es de 1,5 millones de tokens por variante, unos 4,5 millones por historia; una variante que llega al tope se corta y cuenta como la peor en «Tokens».

#### G-49 · La salud del vault exige evidencia — `Descartada (G-48)` · M · QA

Descartada el 2026-12-07: el piloto G-48 no cumplió su criterio de éxito. La decisión, en Futuros del vault de ejemplo.

1. *Dado* una lección `vigente` sin una relación `evidencia` `a_favor` hacia una corrida, *cuando* corro `salud.mjs`, *entonces* aparece como `leccionSinEvidencia`.
2. *Dado* una decisión de arnés con camino elegido y alguna opción sin corrida, *entonces* aparece como `decisionDeArnesSinCorridas`.
3. *Dado* una lección que dos historias seguidas no muestra efecto, *entonces* pasa a `pospuesta`. Toda lección lleva `revisar`.
4. Cada regla tiene en `pruebas/salud.test.mjs` un caso que la cumple y otro que no, y el vault de ejemplo sale sano.

#### G-50 · Promover lecciones al arnés base — `Descartada (G-48)` · B · Arquitectura de software

Descartada el 2026-12-07, por el mismo motivo que G-49.

1. *Dado* cinco historias cerradas desde la última revisión, *cuando* hay lecciones con evidencia en tres o más, *entonces* cada una se propone como decisión «¿Promover la lección X?».
2. *Dado* que se elige promoverla, *entonces* se mueve con «Mover a…» a «Arnés base», queda en el diario de operaciones y se puede deshacer.
3. Nada entra a «Arnés base» sin una decisión elegida.

### G9 · Ajustes tras revisar las decisiones tomadas sin preguntar

El 2026-12-04 el usuario revisó, una por una, las decisiones que se habían tomado sin preguntar en G-20 a G-43. Confirmó todas menos cuatro, que pasan a ser historias. También pidió marcar como archivada la pantalla 3 del lienzo (G-36); eso se hizo sin historia propia.

#### G-51 · Encender y apagar la búsqueda por significado desde la interfaz — `Hecha` · M · UX

Cambia una decisión de G-41: ahí se encendía solo con `TELARANA_SEMANTICA=1`.

1. *Dado* el servidor, *cuando* abro «Ajustes» o la paleta, *entonces* puedo encender o apagar la búsqueda por significado sin reiniciar nada, y veo con qué modelo y cuántos recursos tiene preparados.
2. *Dado* que la apago o la enciendo, *cuando* el servidor se reinicia, *entonces* sigue como la dejé. Si nunca la toqué, manda `TELARANA_SEMANTICA`, como antes.
3. *Dado* que la apago, *entonces* el servidor deja de llamar a Ollama y la caché `_semantica.json` se conserva, así encenderla otra vez no recalcula todo.
4. Sigue sin salir nada del computador: al encenderla vale la misma regla de direcciones locales del [ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md).

**Hecho el 2026-12-04**, con el [ADR 0027 ampliado](adr/0027-busqueda-por-significado-con-ollama.md).

- **Servidor:** `POST /api/semantica` con `{ activa }` crea o cierra la búsqueda; la elección va a `<datos>/_ajustes.json` (en `.gitignore`) y manda al arrancar sobre `TELARANA_SEMANTICA`. Apagarla responde enseguida: `semantica.mjs` corta el cálculo entre tandas. Apagada, `GET /api/semantica` dice con qué modelo se encendería.
- **Interfaz:** el botón «Ajustes» de la barra abre un diálogo con el estado (modelo y recursos preparados, o el error) y «Encender» / «Apagar». La paleta tiene «Encender o apagar la búsqueda por significado».
- **Comprobado:** 2 pruebas nuevas en `pruebas/semantica.test.mjs` (apagar sin reiniciar, no llama a Ollama, caché conservada, la elección sobrevive al reinicio, encender solo recalcula lo nuevo, valor inválido rechazado; y un Ollama ajeno no se usa). En Edge, 5 comprobaciones nuevas en `significado.js` (20 de 20 en dos corridas, con el Ollama de prueba) y 1 en `verificar.js` (apagada, «Ajustes» lo dice).

#### G-52 · Preguntar por los cambios hechos por fuera cada 10 s — `Hecha` · B · Desarrollador senior

Cambia una decisión de G-24: la página preguntaba cada 1,5 s.

1. *Dado* que la página está abierta y a la vista, *entonces* pregunta al servidor por los cambios cada 10 s.
2. *Dado* que vuelvo a la página (foco, pestaña o recarga), *entonces* pregunta en ese momento, como en G-45.
3. El criterio 1 de G-24 pasa de «menos de 3 s» a «en la próxima consulta: a lo sumo unos 10 s, o al volver a la página».

**Hecho el 2026-12-04**, con el [ADR 0020](adr/0020-cambios-hechos-por-fuera.md) enmendado. `CADA_CUANTO` en `web/app.js` pasa de 1500 a 10000 ms; al volver a la página se sigue preguntando en el momento (G-45). En `verificar.js` las esperas que dependen de la consulta (G-24, G-23 y G-30) llegan hasta 14 s, y G-24.1 mide menos de 11 s: en las dos corridas, la pantalla se puso al día a los pocos segundos.

#### G-53 · La ronda de la Bandeja sobrevive a recargar la página — `Hecha` · B · UX

Cambia una decisión de G-26: la ronda se perdía al recargar.

1. *Dado* que estoy ordenando la Bandeja de a uno, *cuando* recargo la página, *entonces* sigo en la ronda donde iba, con sus cuentas.
2. *Dado* que salgo de la ronda («Terminar» y volver, o voy a otra parte del árbol), *cuando* recargo, *entonces* abre la Bandeja como siempre.
3. *Dado* que mientras tanto un recurso de la ronda se ordenó o se eliminó por otro camino, *entonces* se cuenta igual que sin recargar.

**Hecho el 2026-12-04**, sin ADR. La ronda se guarda en `localStorage` (`telarana.ronda`, una por puerto) cada vez que se pinta, y se lee al cargar validando su forma (`textoDeOrden` y `ordenDeTexto` en `web/ordenar.js`). Ir a cualquier otro nodo la borra. No se mira antes de tener los recursos, para no contar todo como eliminado.

- **Comprobado:** 2 pruebas nuevas en `pruebas/ordenar.test.mjs` (ida y vuelta con lo eliminado por otro camino; lo que no tiene forma de ronda se ignora). En Edge, 3 comprobaciones nuevas (G-53.1 y G-53.2 ×2).

#### G-54 · Interruptor de tema claro, oscuro o del sistema — `Hecha` · B · UI

Cambia una decisión de G-37: el tema oscuro seguía al sistema sin interruptor.

1. *Dado* «Ajustes» o la paleta, *entonces* elijo entre «Claro», «Oscuro» y «Como el sistema» (el de siempre).
2. *Dado* una elección, *cuando* recargo o abro la ventana del marcador, *entonces* se mantiene, sin un parpadeo del otro tema al cargar.
3. Los dos temas siguen cumpliendo el contraste de G-35.

**Hecho el 2026-12-04**, con el [ADR 0025](adr/0025-sistema-de-diseno-y-modo-oscuro.md) enmendado. `web/tema.js`, un script clásico en `index.html` y `capturar.html`, pone `data-tema` en `<html>` antes de pintar; «Ajustes» y la paleta lo cambian y lo recuerdan en el navegador. La hoja tiene el oscuro bajo `prefers-color-scheme` (salvo con «Claro») y forzado con `:root[data-tema="oscuro"]`.

- **Comprobado:** 1 prueba nueva en `pruebas/contraste.test.mjs` (el oscuro elegido es igual al del sistema). En Edge, 6 comprobaciones nuevas: las tres opciones, «Oscuro» con el sistema en claro, al recargar sigue y ya estaba puesto al terminar de leerse la página, la ventana del marcador también, «Claro» con el sistema en oscuro y vuelta a «Como el sistema».

### G10 · Las historias del piloto del arnés (G-48)

Elegidas por el usuario el 2026-12-04, a partir de los riesgos que el plan ya tenía anotados. Son distintas a propósito: protección de datos en el servidor, un mecanismo que ya existe y crece, e intérprete más pantalla. Así, si el arnés mejora en dos de las tres, no es por un solo tipo de trabajo. Cada una se construye con el paso contrastivo de G-48: tres variantes (referencia, invariante y dominio), cada una con un tope de 1,5 millones de tokens, siempre sobre copias y nunca sobre `datos/`. Una variante que llega al tope se corta y cuenta como la peor en «Tokens».

#### G-55 · Respaldo automático de lo que se cambia desde la interfaz — `Hecha` · A · DevOps

Hoy `datos/` está fuera de git (D-05) y sus únicas copias son las de `respaldos/`, que solo hacen los scripts (G-04). Lo que se edita, mueve o une desde la pantalla no se respalda; solo lo eliminado va a la papelera.

1. *Dado* que el servidor arranca, *cuando* el último respaldo de la interfaz tiene más de un día, *entonces* copia `recursos/`, `imagenes/` y `archivos/` a `respaldos/interfaz-<fecha>/` antes de aceptar escrituras, y comprueba que la copia tenga los mismos archivos, como `respaldo.mjs`.
2. *Dado* que el servidor sigue abierto, *entonces* repite la copia una vez al día, y solo si algo cambió desde la anterior.
3. *Dado* más de N respaldos de la interfaz (N = 14 por defecto, cambiable por variable de entorno), *entonces* borra los más viejos. Los de los scripts no se tocan.
4. *Dado* que la copia falla (disco lleno, carpeta sin permiso), *entonces* el servidor lo dice en la consola y en la interfaz, y sigue funcionando.
5. *Dado* un respaldo, *entonces* `node respaldo.mjs --restaurar <carpeta> --en <destino>` lo copia a otra carpeta para revisarlo, sin pisar `datos/`.
6. Las pruebas usan `TELARANA_DATOS` y `TELARANA_RESPALDOS` en carpetas temporales.

**Hecho el 2026-12-04**, con el [ADR 0031](adr/0031-respaldo-automatico-de-la-interfaz.md), como primera historia del piloto G-48.

- **Cómo se construyó:**
  - Tres subagentes con el mismo modelo, cada uno en su worktree, con el arnés base y, según la opción, nada más (referencia), tres reglas generales (invariante) o un mapa del código (dominio).
  - Un revisor que no sabía qué opción era cada una eligió la de dominio.
  - Se integró su código con lo mejor de las otras dos y los arreglos que pidió el revisor (ver el ADR 0031).
- **Números de las corridas:**

  | | Referencia | Invariante | Dominio |
  |---|---|---|---|
  | Pruebas verdes | 334 | 338 | 332 |
  | Fallas | 1 | 2 | 0 |
  | Vueltas | 0 | 0 | 0 |
  | Minutos hasta el primer verde | 7,7 | 6,8 | 5,8 |
  | Tokens | 193.889 | 193.228 | 192.109 |
  | Revisión ciega | 3.ª | 2.ª | 1.ª |

  Comparada con la referencia, la de dominio mejora fallas, minutos y tokens (en tokens, −0,9 %: casi empate) y empeora «Pruebas verdes» en 2. Esa cifra cuenta cuántas pruebas escribió cada una, no si pasaron: las tres pasaron todas. Al pie de la letra, G-55 **no cumple** el criterio de éxito de G-48 («sin empeorar ninguno»). La decisión, con sus corridas, evidencia y motivos, está en Futuros del vault: «Arnés para G-55 · ¿Qué cambiar?».
- **Lo que quedó:**
  - `respaldo.mjs`: `respaldarInterfaz()`, la ficha `_respaldo.json` con `hecho_por`, el tope por carpeta de datos (`TELARANA_RESPALDOS_INTERFAZ`; con `0`, apagado) y `--restaurar` con rutas reales.
  - `servidor.mjs`: la copia al arrancar, antes de abrir el puerto, y la revisión cada hora en la cola. El estado va en `/api/operaciones` y en cada `/api/cambios`.
  - `web/app.js`: el aviso al cargar y con la página abierta, y el bloque de «Historial».
  - En Docker, `./respaldos` montado aparte, y el vault de ejemplo sin respaldo.
- **Sin preguntar:** también al arrancar se copia solo si algo cambió; «algo cambió» es una huella de ruta, tamaño y fecha (un cambio con el mismo tamaño y la misma fecha no se ve); el tope cuenta por carpeta de datos; la revisión es cada hora.
- **Comprobado:**
  - 18 pruebas en `pruebas/respaldo-interfaz.test.mjs` y 1 en `pruebas/docker.test.mjs`. La suite tiene 336, y después de correrla `respaldos/` del repositorio no tiene ninguna copia nueva.
  - En Edge, 4 comprobaciones nuevas: la falla del arranque avisada al cargar, «Historial», que se sigue guardando, y una falla nueva avisada con la página abierta. 296 de 296 en dos corridas seguidas sobre copias nuevas.
  - En el camino, dos tropiezos ajenos a G-55. Una corrida se cortó porque playwright-cli cerró el navegador (como ya había pasado con G-05). Además, G-31.3 falló el 2026-12-07: la selección «sin tocar» cambia con la fecha y tomó uno de los dos recursos de `datos/` titulados «Page moved | ZAPTEST.AI»; la prueba los buscaba por el título. Ahora reconoce cada uno por el repaso que recibió.
- **Falta comprobar:** cuánto tarda la copia sobre `datos/` real (unos 680 archivos), y que en Docker `./respaldos` reciba las copias.

#### G-56 · «Deshacer» en Futuros y en las relaciones — `Hecha` · A · Desarrollador senior

Desde G-06, «Deshacer» cubre editar, anidar, mover, eliminar, unir y restaurar, pero no las relaciones con tipo, la evidencia ni descartar, elegir o reabrir en Futuros ([ADR 0018](adr/0018-diario-de-operaciones.md)). Una elección equivocada no tiene vuelta atrás desde el historial.

1. *Dado* que relaciono dos recursos, conecto o quito evidencia, descarto o reabro una etapa, elijo un camino o quito la elección, *entonces* la operación queda en el historial con su descripción y el aviso ofrece «Deshacer».
2. *Dado* «Deshacer» sobre cualquiera de ellas, *entonces* los archivos vuelven a como estaban, también después de reiniciar el servidor.
3. *Dado* que un archivo de esa operación cambió después, *entonces* se niega a deshacer y dice por qué, como las demás operaciones.
4. *Dado* que el proceso se corta en medio de una de ellas, *entonces* el servidor la revierte al arrancar (G-05).
5. Deshacer una elección deja la decisión como estaba antes, incluido su historial de elecciones (G-15).

**Hecho el 2026-12-07**, con el [ADR 0018 ampliado](adr/0018-diario-de-operaciones.md), como segunda historia del piloto G-48.

- **Cómo se construyó:** igual que G-55. Tres subagentes con el mismo modelo y las mismas tres clases de arnés; un revisor a ciegas eligió la variante **invariante**. Es la única que no deja Futuros incoherente al deshacer: se niega, y dice por qué, si volvería a descartar una etapa del camino elegido, devolvería una elección que pasa por una etapa descartada o una relación que hoy se rechazaría.
- **Números de las corridas:**

  | | Referencia | Invariante | Dominio |
  |---|---|---|---|
  | Pruebas verdes | 344 | 346 | 342 |
  | Fallas | 1 | 2 | 1 |
  | Vueltas | 0 | 1 | 0 |
  | Minutos hasta el primer verde | 3,3 | 5,4 | 3,7 |
  | Tokens | 168.030 | 165.285 | 167.957 |
  | Revisión ciega | 3.ª | 1.ª | 2.ª |

  La elegida, frente a la referencia, mejora tokens (−1,6 %) y pruebas verdes, y empeora fallas, vueltas y minutos. G-56 **no cumple** el criterio de éxito de G-48. Esta vez la calidad y los números no coincidieron: la variante más rápida y con menos fallas fue la peor en la revisión.
- **Al integrar:** una relación hacia un recurso que está en la papelera no impide deshacer (la aplicación ya tolera esas relaciones); relacionar con exactamente lo mismo no escribe ni anota nada (de la variante de dominio); y dos pasos más en `verificar.js`, también de esa variante: quitar evidencia y reabrir una etapa, los dos deshechos desde el aviso.
- **Sin preguntar:** las descripciones del historial («Relacionar: «X» implementa a «Y»», «Elegir «A → B» en «D»») y los tipos `relacionar`, `quitar-relacion`, `descartar`, `reabrir-etapa`, `elegir` y `quitar-eleccion`. Entran más tipos al historial, que sigue guardando 50.
- **Comprobado:**
  - 12 pruebas en `pruebas/deshacer-futuros.test.mjs`; la suite tiene 348.
  - En Edge, 3 comprobaciones nuevas: quitar evidencia, elegir y reabrir una etapa, cada una deshecha desde el aviso. 299 de 299 en dos corridas seguidas sobre copias nuevas.
  - Antes de esas dos corridas hubo otras cuatro:
    - El paso de «Reabrir» que vino de la variante de dominio, que nunca lo había corrido, buscaba un botón «Reabrir» exacto. En las filas, el botón se llama «Reabrir «Opción dos E»».
    - El paso de elegir falló una vez sin causa clara. Ahora dice qué parte falla.
    - C-06.7 («Deshacer» de un lote) falló una vez. No lo toca ninguna historia de hoy y no se repitió.

#### G-57 · Tablas en las notas — `Hecha` · A · UX

El intérprete de Markdown es propio ([ADR 0011](adr/0011-incrustaciones-y-markdown-propio.md)) y deja las tablas como texto: una tabla pegada en una nota se ve con barras.

1. *Dado* una nota con una tabla con barras (fila de títulos, fila de guiones y filas de datos), *entonces* el detalle la muestra como tabla, con negrita, código, links y menciones `[[…]]` dentro de las celdas.
2. *Dado* `:---`, `:---:` o `---:` en la fila de guiones, *entonces* cada columna se alinea a la izquierda, al centro o a la derecha.
3. *Dado* `\|` dentro de una celda, *entonces* es una barra del texto y no separa columnas.
4. *Dado* una tabla mal formada (sin la fila de guiones, o con otra cantidad de columnas), *entonces* se ve como texto, como hoy, y el resto de la nota se ve igual.
5. *Dado* una sección o un bloque incrustado que tiene una tabla, *entonces* la incrustación también la muestra como tabla.
6. El extracto de la lista y la búsqueda por significado leen el texto de las celdas, sin las barras.
7. A 420 px, una tabla ancha se desplaza dentro de su recuadro y la página no se desplaza a lo ancho.
8. El texto sigue entrando como texto, nunca como HTML (ADR 0011); los dos temas cumplen el contraste de G-35.

**Hecho el 2026-12-07**, con el [ADR 0011 ampliado](adr/0011-incrustaciones-y-markdown-propio.md), como tercera y última historia del piloto G-48.

- **Cómo se construyó:** igual que G-55 y G-56. Un revisor a ciegas eligió la variante **dominio**: la única que cumplía los ocho criterios, y la más correcta en los casos límite. Por ejemplo, una barra dentro de código o de `[[id|Título]]` no separa columnas, una tabla puede ir bajo un párrafo o dentro de una cita, y el `^id` va al final o en la línea de abajo. En la referencia, una barra dentro de código rompía la tabla. En la invariante, un `^id` al final de la fila la deshacía, y un paso de `verificar.js` fallaba.
- **Números de las corridas:**

  | | Referencia | Invariante | Dominio |
  |---|---|---|---|
  | Pruebas verdes | 356 | 360 | 355 |
  | Fallas | 4 | 0 | 3 |
  | Vueltas | 1 | 0 | 2 |
  | Minutos hasta el primer verde | 3,8 | 6,0 | 2,9 |
  | Tokens | 142.002 | 131.429 | 112.287 |
  | Revisión ciega | 2.ª | 3.ª | 1.ª |

  La elegida, frente a la referencia, mejora fallas, minutos y tokens (−20,9 %), y empeora pruebas verdes (en 1) y vueltas. G-57 **no cumple** el criterio de éxito de G-48. La invariante mejoró cuatro criterios y empeoró solo los minutos (escribió primero las pruebas y las vio en rojo, como pedía su regla), pero fue la última en la revisión.
- **Al medir:** `scripts/metricas-arnes.mjs` solo contaba las corridas de `node --test` hechas por Bash. Dos variantes corrieron la suite por PowerShell y quedaban sin pruebas verdes ni minutos. Ahora cuenta las dos (con su prueba en `pruebas/arnes.test.mjs`).
- **Al integrar:**
  - Lo que pidió el revisor: una tabla con solo títulos lleva el `^id` en la fila de guiones y sigue siendo tabla al marcarla como bloque; el recuadro tiene `role="region"`, foco con el teclado y un nombre («Tabla de 12 columnas y 1 fila»). En el ADR se dejó escrito que un `^id` en una fila del medio cierra la tabla.
  - De la referencia: `pintarTabla` como función aparte, el ancho mínimo de una incrustación dentro de una celda, y las pruebas de una mención en una celda, de una tabla dentro de código y del HTML de una celda.
  - De la invariante: la prueba de la búsqueda por significado con un Ollama falso y la de cinco tablas mal formadas que dejan igual el resto de la nota.
- **Lo que encontró Edge, y no las pruebas:**
  - A 420 px, la tabla se desplazaba por dentro, pero el detalle crecía al ancho mínimo de la tabla y la página se desplazaba a lo ancho (460 de 420). Se arregló con `contain: inline-size` en el recuadro.
  - El paso que abría «Tablas G57» por la búsqueda abría «Fuente G57», que la incrusta con ese mismo alias. Ahora abre por el título de la fila, y la limpieza corre aunque la sección falle. Antes, una falla dejaba sus apuntes en la Bandeja y hacía fallar G-26.1.
- **Sin preguntar:** una tabla mal formada queda entera como texto (no se rellenan celdas como en GFM); una barra dentro de código no separa (en GFM sí); una tabla puede cortar el párrafo de arriba y termina en la primera línea sin barras; el autocompletado la ofrece como «Tabla: títulos…».
- **Comprobado:**
  - 11 pruebas nuevas en `pruebas/markdown.test.mjs` y 1 en `pruebas/arnes.test.mjs`. La suite tiene 360.
  - En Edge, 8 comprobaciones nuevas. Dos corridas sobre copias nuevas con el código final, 307 de 307 en cada una. En medio hubo otra corrida en la que **C-06.7 («Deshacer» después de eliminar) volvió a fallar**, la segunda vez después de G-56, y arrastró al resto de C-06. No la toca G-57. Si se repite, hay que mirarla: falla al esperar el aviso «volvió a su lugar».

### G11 · Tus datos en git

#### G-58 · Guardar `datos/` en su propio repositorio privado — `Hecha` · M · DevOps

El 2026-12-16 el código se publicó en GitHub como repositorio público (`G3A/resources-telarana`), y `datos/` pasó a tener su propio repositorio privado (`G3A/telarana-datos`). Lo pidió el usuario. Falta guardarlo sin escribir los comandos de git cada vez y sin que los datos puedan ir al repositorio público.

1. *Dado* que algo cambió en la carpeta de datos, *cuando* se corre `node guardar-datos.mjs` (o `scripts\guardar-datos.cmd`), *entonces* hace un commit con lo nuevo, lo cambiado y lo borrado y lo sube; `--mensaje` pone el mensaje.
2. Lo que es de cada computador (`_operaciones/`, `entrada/`, `_entrada-procesada/`, `_semantica.json`, `_servidor.lock`, `_ajustes.json` y sus `.tmp`) nunca entra, con o sin `.gitignore`, y sale si ya estaba, sin borrarse del computador.
3. *Dado* que no cambió nada y todo está subido, *entonces* no hace ningún commit.
4. *Dado* una carpeta sin repositorio git, *entonces* se niega sin crearlo y dice cómo prepararlo.
5. *Dado* una carpeta dentro de otro repositorio (el vault de ejemplo), la carpeta del código o un remoto igual al del código, *entonces* se niega sin escribir nada.
6. *Dado* que la subida falla, *entonces* el commit queda en el computador, sale con código 1 y la corrida siguiente lo sube. Sin remoto, guarda y avisa.

**Hecho el 2026-12-16**, con el [ADR 0032](adr/0032-datos-en-un-repositorio-privado-aparte.md).

- **Decidido por el usuario:** guardar a mano. Era una de tres opciones; las otras eran una tarea programada diaria o que el servidor empuje después de cada respaldo. Esta última pedía git y un token de GitHub dentro de la imagen de Docker.
- **Lo que encontró la primera corrida sobre el vault real, y no las pruebas:** excluir lo local con pathspecs en el mismo `git add` falla si el `.gitignore` ya lo ignora («The following paths are ignored»). Ahora se agrega todo y después sale del índice lo local. Se sumaron dos pruebas: con el `.gitignore` del vault, y con un archivo local que ya estaba en el repositorio.
- **Sin preguntar:** el mensaje por defecto es «Guardar el vault: N archivos (fecha)»; `TELARANA_CODIGO` cambia la carpeta del código contra la que se compara (solo para las pruebas).
- **Comprobado:**
  - 11 pruebas nuevas en `pruebas/guardar-datos.test.mjs`, con repositorios y remotos `bare` en carpetas temporales. La suite tenía 371 (375 desde G-03).
  - Sobre el vault real: «Nada que guardar… todo está subido». Sobre el vault de ejemplo: se niega porque está dentro del repositorio del código.
  - No cambia nada en pantalla: no hay pasos nuevos en Edge.

### G12 · Segundo cerebro: los vaults con un bibliotecario ([ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md))

Nace de G-38. La plantilla «Segundo cerebro con Claude Code» propone tres carpetas (RAW, WIKI y OUTPUTS), un archivo de reglas y un agente «bibliotecario». El usuario pidió partir de los dos vaults que ya existen. RAW y WIKI ya están (la Bandeja y la entrada; los temas, los apuntes y los links). Faltan las reglas, las salidas y la salud de la wiki. El usuario aprobó el plan el 2026-12-17.

#### G-59 · El bibliotecario lee: las reglas y el índice de un vault — `Hecha` · A · Producto, Arquitectura de información

1. *Dado* un vault con un tema «Bibliotecario», *cuando* corro `node bibliotecario.mjs <carpeta>`, *entonces* entrega las reglas por defecto, las del vault (los apuntes de ese tema que no estén archivados) y el índice: cada tema en una línea, con su nivel, su descripción y cuántos recursos tiene. `node bibliotecario.mjs tema <carpeta> <tema>` lista lo que hay en un tema.
2. El índice dice también cuánto hay en la Bandeja y cuáles son las últimas salidas.
3. *Dado* un vault sin el tema «Bibliotecario», *entonces* no entrega nada del contenido: dice cómo activarlo (crear el tema en la aplicación) y sale con código 1.
4. El script solo lee archivos: no usa el servidor y no escribe nada en la carpeta.
5. El vault de ejemplo tiene su tema «Bibliotecario» con las reglas, y sale sano.

**Hecho el 2026-12-17**, con el [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md).

- **Script:** `bibliotecario.mjs`, sin dependencias. Lee la carpeta como `salud.mjs` (`leerCarpeta`), sin el servidor.
  - Sin subcomando entrega: cómo trabaja el bibliotecario (cuatro reglas fijas), las reglas del vault, el índice de temas, la Bandeja (hasta 15 títulos) y las 5 últimas salidas.
  - `tema` lista los recursos de un tema, por título (sin mayúsculas ni tildes) o por id: tipo, título, dirección, fecha, id y archivo.
  - El número de cada tema es el que muestra el árbol de la aplicación: lo suyo y lo de sus subtemas, cada recurso una vez, sin entrar en las decisiones.
- **El interruptor:** un tema llamado «Bibliotecario», con o sin número delante («09 · Bibliotecario»). Sin él, ninguno de los dos comandos nombra un solo recurso del vault.
- **En el vault de ejemplo:** el tema «09 · Bibliotecario», con tres reglas: «Qué es este vault», «Lo que no tocas en este vault» y «Cómo escribes». Se crearon por la API del 4174. El contexto completo del vault ocupa unos 7 KB.
- **Sin preguntar:** las reglas son todos los apuntes directos del tema que no estén archivados (no hace falta `estado: vigente`, como en el arnés); la descripción de cada tema se corta a 200 caracteres; el índice solo lista temas, no los recursos que tienen otros anidados.
- **Comprobado:**
  - 8 pruebas nuevas en `pruebas/bibliotecario.test.mjs`, sobre carpetas temporales. Una lee el vault de ejemplo, sin escribirlo. La suite tiene 383.
  - `node salud.mjs ejemplos/proyecto-desde-cero`: sano, 344 recursos.
  - No cambia nada en pantalla: no hay pasos nuevos en Edge.

#### G-60 · Salidas: guardar una respuesta con sus fuentes — `Hecha` · A · Producto

1. *Dado* un servidor abierto sobre el vault, *cuando* corro `node bibliotecario.mjs guardar <carpeta> --titulo "…" --archivo respuesta.md`, *entonces* crea por la API un apunte en el tema «Salidas» con la fecha del día, y dice su id.
2. *Dado* que el tema «Salidas» no existe, *entonces* lo crea con su descripción.
3. *Dado* un texto sin ningún link `[[…]]` a un recurso que exista en el vault, *entonces* se niega: una salida lleva sus fuentes.
4. *Dado* que ningún servidor tiene abierta esa carpeta, *entonces* se niega y no escribe ningún archivo.
5. *Dado* un vault sin el tema «Bibliotecario», *entonces* se niega: el tema es el permiso para escribir ahí.

**Hecho el 2026-12-17**, con el [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md).

- **`guardar`:** comprueba todo antes de escribir (título, archivo, tema «Bibliotecario», fuentes y servidor). Después crea el apunte por la API, con «· aaaa-mm-dd» al final del título, y dice su id y la dirección para verlo.
  - El tema «Salidas» puede llevar número («10 · Salidas»). Si no existe, se crea en la raíz con su descripción.
  - Fuentes: cuentan los links `[[…]]` y las incrustaciones `![[…]]` que llevan a un recurso, por id o por título. Si uno no lleva a ninguno, o hay varios recursos con ese título, se niega y lo nombra.
- **Cómo encuentra al servidor:** el servidor anota su puerto en `_servidor.lock` al arrancar (`cerrojo.anotar`, en `cerrojo.mjs`). `guardar` lee ese archivo de la carpeta pedida, así que no puede escribir en otro vault. Un servidor abierto antes de este cambio no tiene el puerto anotado: hay que reiniciarlo.
- **El contexto** (`node bibliotecario.mjs <carpeta>`) dice ahora si hay un servidor abierto sobre el vault, y la regla 3 explica cómo guardar.
- **Lo que no hace:** crear un recurso no queda en el Historial (ninguna creación queda), así que no hay «Deshacer». Una salida se quita eliminándola en la aplicación: va a la papelera.
- **Sin preguntar:** la fecha va en el título (la lista también muestra la de creación); no hay metacampos en la salida; no hay una opción para guardar sin fuentes.
- **Comprobado:**
  - 7 pruebas nuevas en `pruebas/bibliotecario.test.mjs`, con el servidor sobre carpetas temporales. La suite tiene 390.
  - No cambia nada en pantalla: no hay pasos nuevos en Edge.

#### G-61 · Salud de la wiki: salidas sin fuente y los huecos del vault — `Hecha` · M · QA, Arquitectura de información

1. *Dado* un apunte del tema «Salidas» sin ningún link ni incrustación a otro recurso que exista, *cuando* corro `node salud.mjs`, *entonces* sale como hallazgo «Salida sin fuente».
2. *Dado* un vault con bibliotecario, *cuando* corro `node bibliotecario.mjs <carpeta>`, *entonces* la sección «Huecos» lista, por reglas y con sus cantidades: temas sin descripción, temas con recursos pero sin ningún apunte propio, lo que espera en la Bandeja, salidas sin fuente y relaciones «Contradice a».
3. *Dado* una salida sin fuente, *cuando* abro «Huecos» en la interfaz, *entonces* aparece en un grupo «Salidas sin fuente» con la regla explicada.
4. El vault de ejemplo sigue saliendo sano.

**Hecho el 2026-12-17**, con el [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md).

- **Una sola regla, en `web/salidas.js`** (sin DOM): una salida es un apunte que cuelga directo de un tema «Salidas», y le falta la fuente si ningún link `[[…]]` ni incrustación lleva a otro recurso. Un link a sí misma o a algo que no existe no cuenta. Sirve con los recursos leídos del disco (por su cuerpo) y con los resúmenes del servidor (por `menciona` e `incrusta`).
  - `salud.mjs` la anota como «Salida sin fuente» (criterio 1).
  - `web/trazabilidad.js` la suma a «Huecos», y la vista tiene un cuarto grupo, «Salidas sin fuente» (criterio 3). El número del árbol la cuenta.
- **Los huecos del bibliotecario** (`huecosDe`, en `bibliotecario.mjs`): cinco listas, de mayor a menor, con hasta 8 títulos cada una. Las que no tienen casos van en una sola línea. La regla 6 del bibliotecario le pide decir cuáles tocan la pregunta.
  - «Tema con material y sin ningún apunte propio»: tiene algún link, mensaje, imagen o PDF directo y ningún apunte (`nota`). No cuentan «Bibliotecario», «Salidas» ni «Plantillas».
  - Las contradicciones no se detectan por reglas: salen los pares que alguien ya anotó con «Contradice a». Encontrar una nueva es trabajo del bibliotecario al leer.
- **En el vault de ejemplo** los huecos son dos temas sin apunte propio («02 · Requisitos» y «ADR · Decisiones de arquitectura») y los 2 recursos de la Bandeja.
- **Sin preguntar:** «tema sin apunte propio» no es un hallazgo de `salud.mjs` ni aparece en «Huecos» de la interfaz, solo en lo que recibe el bibliotecario. En `datos/` marcaría casi todos los temas, y un vault sano no puede depender de eso.
- **Comprobado:**
  - 6 pruebas nuevas en `pruebas/salidas.test.mjs`. La suite tiene 396.
  - En Edge, con `verificar.js`: 3 comprobaciones nuevas (la salida aparece en «Huecos» con su regla y el árbol cuenta lo mismo, se abre desde ahí, y sale al enlazar una fuente). Dos corridas sobre copias nuevas: 310 de 310 en las dos.
  - `node salud.mjs ejemplos/proyecto-desde-cero`: sano.

#### G-62 · Piloto del ciclo completo — `Pendiente` · M · Producto

Los prompts 4 a 8 de la plantilla (construir la wiki, sintetizar, patrones, reglas y revisión de salud), con las piezas de G-59 a G-61.

1. *Dado* el vault de ejemplo, *cuando* el bibliotecario responde una pregunta de síntesis, hace el análisis de patrones y la revisión de salud, *entonces* cada respuesta queda en «Salidas» con sus fuentes y el vault sigue sano.
2. *Dado* una copia de `datos/`, *entonces* se repite el ciclo y se mide cuánto tarda y cuántos tokens cuesta. **Elegido el 2026-12-17:** solo los temas que el usuario elija (G-63). Espera que cree el tema «Bibliotecario» en `datos/`.
3. *Dado* `datos/` real, *entonces* el bibliotecario guarda ahí sus salidas. **Elegido el 2026-12-17:** sí, solo por la API.

**Avance del 2026-12-17: el criterio 1 está comprobado. Los criterios 2 y 3 esperan que el usuario cree el tema «Bibliotecario» en `datos/` (las dos subdecisiones ya están elegidas).**

- **El piloto en el vault de ejemplo.** El agente corrió `node bibliotecario.mjs ejemplos/proyecto-desde-cero`, leyó las retrospectivas, la bitácora, los riesgos y los ADR, y guardó tres salidas con `guardar`, en el tema «10 · Salidas»:
  - «Las tres decisiones de arquitectura que más pesaron» (8 fuentes): los ADR 0001, 0002 y 0012, con ventajas, limitaciones y dónde funciona mejor cada una.
  - «Patrones de trabajo» (10 fuentes): en qué se va el tiempo, tres problemas que se repiten, el cuello de botella y tres cosas para investigar.
  - «Revisión de salud» (15 fuentes): tres contradicciones que `salud.mjs` no ve, afirmaciones sin fuente, dos temas sin apunte propio y los tres apuntes que más falta hacen.
- **Lo que encontró la revisión de salud** (las tres contradicciones se corrigieron el mismo día, a pedido del usuario, por la API del 4174: «Intérprete de Markdown e incrustaciones» y «Registro de riesgos» ya dicen que hay tablas y que Futuros se probó con una decisión real, y el ADR 0030 y su consecuencia dicen que la G-49 no se construyó):
  - «Intérprete de Markdown e incrustaciones» y «Registro de riesgos» siguen diciendo «sin tablas», y G-57 las construyó.
  - El camino elegido del ADR 0030 pasa por «salud.mjs exige evidencia a cada lección vigente», que es la G-49, descartada después.
  - «Registro de riesgos» sigue diciendo que Futuros solo se probó con ejemplos.
  - El vault dice en cuatro apuntes que la búsqueda por significado no se probó con el modelo real; `docs/plan.md` dice que sí.
- **Una salida sin fuentes se negó**, como pide G-60: «No se guardó: una salida lleva sus fuentes».
- **También en el vault:** el apunte «Cómo usar el bibliotecario», en «06 · Entrega y operación», con los cinco pedidos del ciclo adaptados de la plantilla. «Estado y próximos pasos» quedó al día.
- **Ajuste que salió del piloto:** «Últimas salidas» repetía la fecha delante de un título que ya la lleva. Corregido, con su prueba.
- **Medido:** el contexto del vault de ejemplo ocupa 9 KB (349 recursos). No se midieron los tokens de todo el piloto: eso es el criterio 2.
- **Comprobado:** `node salud.mjs ejemplos/proyecto-desde-cero` sale sano con las tres salidas; «Huecos» sigue en 2; 396 pruebas pasan.

#### G-63 · El bibliotecario lee solo los temas que elijas — `Hecha` · A · Seguridad, Producto

El 2026-12-17 el usuario respondió las dos subdecisiones del ADR 0034: el bibliotecario escribe en `datos/` solo por la API, y del contenido de `datos/` sale solo lo de los temas que él elija.

1. *Dado* un tema «Bibliotecario» con el metacampo `lee: todo`, *entonces* el bibliotecario lee el vault entero.
2. *Dado* un tema «Bibliotecario» sin ese metacampo, *entonces* lee solo los temas que su descripción enlaza con `[[…]]`, con lo que cuelga de ellos, más sus reglas y las salidas. Lo demás no aparece en el índice, en la Bandeja ni en los huecos.
3. *Dado* que no hay temas enlazados ni `lee: todo`, *entonces* solo lee sus reglas y sus salidas, y `tema` responde que un tema de fuera no existe.
4. *Dado* una respuesta que cita un recurso fuera del alcance, *cuando* se guarda, *entonces* se niega y lo nombra.

**Hecho el 2026-12-17**, con el [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md) ampliado.

- **Código:** `alcanceDe` en `bibliotecario.mjs`. Recorre desde el tema «Bibliotecario», «Salidas» y los temas elegidos todo lo que cuelga de ellos, también las etapas de las decisiones. El contexto, `tema` y `guardar` trabajan solo con eso.
- **El contexto dice el alcance** en una línea en negrita, y si es parcial le pide al agente no abrir otros archivos de `recursos/`.
- **En Futuros del vault de ejemplo:** las dos subdecisiones quedaron elegidas, con el motivo y los descartes.
- **En el vault de ejemplo:** el tema «09 · Bibliotecario» tiene `lee: todo`; el apunte «Cómo usar el bibliotecario» explica cómo elegir temas.
- **Sin preguntar:** el alcance va en el tema «Bibliotecario» y no en un metacampo de cada tema; un tema fuera del alcance responde igual que uno que no existe, para no confirmar su nombre; un link a algo que no es tema no amplía el alcance.
- **Lo que no cubre:** es una guarda del script. Un agente al que se le pida abrir `datos/recursos/` directamente puede hacerlo.
- **Comprobado:** 4 pruebas nuevas en `pruebas/bibliotecario.test.mjs`. La suite tiene 400. No cambia nada en pantalla.
- **Falta, del usuario:** crear el tema «Bibliotecario» en `datos/` y enlazar en su descripción los temas que el bibliotecario puede leer. Con eso se hace el criterio 2 de G-62.

---

## Decisiones que bloquean

| # | Decisión | Bloquea | Opciones |
|---|---|---|---|
| D-01 | Cómo se resuelve `![[...]]` ahora que el nombre del archivo no es el título | — | **Tomada el 2026-12-02:** por id, con el título como alias (`![[id\|Título]]`). Ver [ADR 0011](adr/0011-incrustaciones-y-markdown-propio.md) |
| D-02 | Qué tipo de decisiones se modelan en Futuros y con qué criterios se comparan | — | **Tomada el 2026-12-02:** técnicas, personales, de negocio y sin criterios fijos; cada tipo trae sus criterios por defecto y se pueden cambiar en cada decisión. Ver [ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md) |
| D-03 | Si se admite alguna librería en la interfaz | F (grafo) | **Tomada el 2026-12-02 para Markdown y para Futuros:** todo a mano, sin librería ([ADR 0011](adr/0011-incrustaciones-y-markdown-propio.md), [ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md)). Se reabre solo si el árbol con nodos compartidos (E-E) o el grafo no se pueden mantener así. Ver [ADR 0002](adr/0002-sin-framework-ni-dependencias.md) |
| D-04 | Si los metacampos tendrán plantillas heredadas por tema | G-28 | **Tomada el 2026-12-02:** se dejan libres, clave y valor por recurso, como están. Sin plantillas ni herencia. El 2026-12-03 el usuario confirmó que no incluye las plantillas de cuerpo: G-28 se hace. Ver [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md) |
| D-05 | Si `datos/` entra al repositorio git o se excluye | — | **Tomada el 2026-12-02:** fuera. El repositorio lleva el código, `docs/`, `pruebas/` y el vault de ejemplo; `datos/`, `respaldos/` y `.playwright-cli/` están en `.gitignore`. Los datos reales se siguen protegiendo con los respaldos (G-04). **Ampliada el 2026-12-16:** `datos/` tiene su propio repositorio git privado, aparte del código (que es público), y se guarda a mano con `guardar-datos.mjs` (G-58). Ver [ADR 0032](adr/0032-datos-en-un-repositorio-privado-aparte.md) |
| D-06 | Si el vault que describe la aplicación es generado o vivo | — | **Tomada el 2026-12-02:** vivo. Se edita con la aplicación y queda en git; `crear-ejemplo.mjs` pasa a hacer solo demostraciones (G-12) |
| D-07 | Hacia dónde va la fuente única entre `docs/` y el vault | G-14 | **Tomada el 2026-12-03:** no hay fuente única. `docs/` es la documentación del proyecto; un vault es una carpeta de trabajo fuera del repositorio; el de ejemplo se queda como demostración. G-14 se descarta y G-13 se cierra. Ver [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md). **Enmendada el 2026-12-04:** el vault de ejemplo es además la fuente del arnés del agente; `docs/` no cambia. Ver [ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md) |
| D-08 | Cómo autoriza el servidor al marcador del navegador | G-22 | **Tomada el 2026-12-03:** una ventana de la aplicación que pide confirmar; el ADR 0008 no cambia. Ver [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md) |
| D-09 | Si `texto` y `nota` se unifican | G-21 | **Tomada el 2026-12-03:** renombrar solo en la interfaz; los archivos no cambian. Ver [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md) |
| D-10 | Si la aplicación acepta recursos desde el celular | G-42 | **Tomada el 2026-12-03:** no; el servidor sigue solo en `127.0.0.1` y G-42 se descarta. Ver [ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md) |

## Deuda conocida, sin historia todavía

Lo que ya tiene historia en el bloque G lleva su número.

- ~~«Deshacer» existe para eliminar y para unir temas, no para anidar, mover ni editar.~~ Resuelto en G-06: cubre editar, anidar, mover, eliminar, unir y restaurar.
- ~~Al restaurar un tema desde la papelera, lo que tenía anidado no vuelve a colgar de él.~~ Resuelto en G-32.
- Eliminar y unir revierten lo hecho si fallan a mitad de camino; anidar y mover en lote validan todo antes, pero si el proceso se corta mientras escriben pueden quedar a medias (G-05).
- `clasificar.mjs` y `unir.mjs` tienen pruebas por funciones desde el 2026-12-02 (G-08).
- Los mockups del lienzo (pantallas 4 a 10) no se ajustaron a lo que se construyó, que es más simple: desde G-36 llevan el título «Archivado», y desde el 2026-12-04 también la pantalla 3 (Telaraña), a pedido del usuario.
- Una decisión sin tema aparece en la Bandeja y, cuando tiene opciones, también en el árbol de temas.
- ~~Si se elimina una sola opción o consecuencia, lo que salía de ella queda «sin conectar».~~ Resuelto en G-34: se pregunta.
- ~~Un cambio en las notas que el servidor rechaza se pierde de la pantalla.~~ Resuelto en G-33 (y el conflicto con un cambio externo, en G-24).
- La sincronización con Teams está desactivada ([ADR 0003](adr/0003-origen-chat-propio-de-teams.md)); la entrada nueva está en G-22 y G-23.
- 133 de los 618 links no tienen título ni vista previa de la página. La Bandeja y los «por cercanía» se resolvieron el 2026-12-02 (ver el plan).
- La búsqueda en todos los recursos, el filtro por plataforma, el filtro por tipo de la papelera, «Eliminar este tema» y el contador del árbol con subtemas se hicieron el 2026-12-02 a pedido del usuario, sin historia propia; están cubiertos por `pruebas/interfaz/verificar.js`.
- Las esperas de `verificar.js` que podían tomar el aviso del paso anterior o dependían de 400 ms fijos se corrigieron el 2026-12-02 (G-09).
- `prueba-acceso.mjs` se retiró el 2026-12-02 a `respaldos/retirados/` (G-11).
- **El futuro elegido no cabe en el mapa de Futuros** (lo encontró G-38 el 2026-12-17). Con tres consecuencias, a 1366 px, el mapa mide 1215 px y el recuadro muestra 1039: «Futuro N · Elegido» y su motivo quedan fuera, y la barra para desplazarse está al final del mapa. Además, el motivo de un descarte se repite bajo cada futuro de la misma opción.
- **Un PDF incrustado no se lee en el panel de detalle** (G-38, 2026-12-17): el marco mide 282 px de ancho con cualquier tamaño de ventana, y una página real entra completa pero con el texto ilegible. Hoy hay que abrirla en otra pestaña.
- Un id de bloque (`^id`) solo se reconoce al final de un párrafo, en su propia línea debajo de un bloque o al final del último ítem de una lista, y en este último caso nombra la lista entera. En Obsidian, un id al final de cualquier ítem nombra ese ítem. Un `^id` en otro ítem queda como texto y no se puede incrustar (lo detectó G-02).
