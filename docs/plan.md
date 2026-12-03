# Plan de Telaraña de recursos

Actualizado el 2026-12-02 en la noche. Las decisiones detrás de este plan están en [`adr/`](adr/README.md) y los mockups en el [lienzo de diseño](https://claude.ai/artifact/PacN52LzqT4ZNxDMSmQw3J).

## Objetivo

Tener en un solo lugar los links, textos e imágenes que el usuario se envió a sí mismo por Teams, organizados por temas, con anidación sin límite de niveles y metacampos para enriquecer cada recurso. La primera versión cubre recursos, futuros (decisiones con sus caminos posibles) e incrustaciones al estilo Obsidian.

## Estado

| Fase | Qué incluye | Estado |
|---|---|---|
| 1 · Prueba de acceso | Registro en Entra ID y lectura del chat propio | Hecha |
| 2 · Importación | Historial completo a archivos Markdown e imágenes | Hecha |
| 3 · Vista previa de links | Título y descripción de cada página | Hecha (485 de 618 links) |
| 4 · Limpieza | Unión de duplicados y de mensajes citados | Hecha |
| 5 · Clasificación inicial | Temas por palabras clave y cercanía | Hecha (636 de 715) |
| 6 · Aplicación: recursos | Árbol, lista, detalle, metacampos, anidación en lote | Hecha y verificada en navegador (bloque A del [backlog](backlog.md)) |
| 6b · Revisar la clasificación | Ver cómo se clasificó, mover entre temas, renombrar y unir temas; repartir la Bandeja y dividir los temas grandes | Hecha: herramientas (bloque B), una primera reclasificación de los datos y la revisión aprobada por el usuario, todo el 2026-12-02; la Bandeja quedó vacía y no queda nada «por cercanía» |
| 7 · Crear recursos a mano | Links, notas, imágenes y PDF desde la interfaz | Hecha (bloque C) |
| 7b · Borrar entradas | Enviar a la papelera uno o varios recursos desde la interfaz, con «Deshacer»; la vista «Papelera» muestra cada entrada de solo lectura, la restaura o la borra definitivamente | Hecha (C-06, C-07 y C-08, [ADR 0010](adr/0010-papelera-creacion-y-subidas-desde-la-interfaz.md)) |
| 8 · Incrustaciones | Notas como Markdown; `![[...]]` de recursos, secciones, bloques, imágenes y PDF | Hecha y verificada en navegador (bloque D, [ADR 0011](adr/0011-incrustaciones-y-markdown-propio.md)) |
| 9 · Futuros | Decisiones, opciones, consecuencias, evidencia, vistas de filas y árbol, sugerencias | Hecha y verificada en navegador (bloque E: E-A a E-G, [ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md) y [ADR 0013](adr/0013-sugerencias-de-evidencia-por-reglas.md)) |
| 9b · Vault de ejemplo | `ejemplos/proyecto-desde-cero/`: esta misma aplicación llevada desde cero como proyecto de software (visión, requisitos, ADR, Futuros, iteraciones, calidad), para ver cómo se usa. 124 recursos, con 7 decisiones, 2 PDF (uno de 3 páginas) e incrustaciones de secciones, bloques y PDF. Los 5 ADR son decisiones de Futuros: sus notas son el registro (Contexto, Decisión, Consecuencias) y su mapa, las opciones comparadas; las otras 2 son una subdecisión del ADR 0001 y la del grafo, abierta | Hecho y revisado en Edge el 2026-12-02; los ADR pasaron de notas a decisiones el 2026-12-02 en la noche, sin revisar aún en el navegador |
| 9c · Correcciones tras revisar en navegador | El número de cada tema es lo que muestra su lista (antes contaba las etapas de las decisiones y la lista no traía lo de los subtemas); el extracto de la lista va sin marcas de Markdown; el detalle muestra la ruta real del archivo | Hechas el 2026-12-02 en la noche; los 73 nodos del árbol revisados en Edge (47 en una copia de los datos y 26 en el ejemplo) |
| 9d · Mitigar los riesgos de esas correcciones | Fichas «En:» para acotar la lista de un tema grande a lo directo o a un subtema; el extracto nombra lo incrustado («Título» o «Título › Sección»); PDF de varias páginas comprobado incrustado y en otra pestaña; la verificación de interfaz trae sus propios datos de prueba | Hechas el 2026-12-02 en la noche; 99 pruebas y 144 de 144 comprobaciones en Edge |
| 10 · Telaraña | Vista de grafo | Hecha el 2026-12-02 como G-19, después de que G-18 definiera su pregunta (la trazabilidad); a mano en SVG, sin librería ([ADR 0016](adr/0016-telarana-grafo-a-mano.md)) |
| Diferido | Motor de funciones, conexiones, código como datos, «Convertir en producto» | Solo diseñado ([ADR 0009](adr/0009-alcance-de-la-primera-version.md)) |
| **V2** · Que el conocimiento evolucione | Proteger lo construido, una sola fuente entre `docs/` y el vault, links y relaciones con tipo, captura, tiempo y repaso | Definida el 2026-12-02 en la noche: 42 historias en el bloque G del [backlog](backlog.md). Hechas G-01 (el proyecto en git), G-02 (prueba que genera el vault), G-04 (respaldo automático en los scripts), G-11, G-12 (el vault vivo ya no se regenera) G-16 (links simples `[[…]]`) G-17 (relaciones con tipo entre recursos, ADR 0014) G-18 (trazabilidad y «Huecos», ADR 0015) G-15 (ADR reemplazado y reabrir con historial), G-19 (la telaraña, ADR 0016), G-08 (pruebas de `clasificar.mjs` y `unir.mjs`), G-09 (esperas por dato en `verificar.js`), G-10 (README), G-07 (filtro por la IP resuelta, ADR 0010 ampliado), G-20 (metacampos con tipo y vistas guardadas, ADR 0017), G-05 y G-06 (operaciones que se recuperan si se cortan y «Deshacer» persistente, ADR 0018) G-29 (fecha de última modificación, ADR 0004 ampliado) y G-31 (repaso y vista «Hoy», ADR 0019); G-13 a medias. Cómo seguir: «Para continuar en una nueva sesión». D-05 y D-06 tomadas; quedan abiertas D-07 a D-10 y confirmar el alcance de la D-04 |

## Los datos hoy

| | Cantidad |
|---|---|
| Mensajes leídos del chat | 656 |
| Recursos en `datos/recursos/` | 678 (40 temas, 18 de ellos en la raíz; 633 de contenido; y 5 de Futuros) |
| Links / imágenes / textos | 523 / 48 / 62 |
| Decisiones / opciones / consecuencias | 1 / 1 / 3 («java o nodejs para esta aplicación?») |
| Recursos clasificados en temas | Los 633; ninguno queda marcado «por cercanía» |
| En la Bandeja | 0 (las decisiones sin tema no cuentan aquí, están en «Futuros») |
| Links con metacampos | 523 con `formato`; además `canal` en 52 (los videos) y `autor` en 50 (donde el dominio es de una persona conocida). Ningún recurso tiene `estado` |
| Links con otro link anidado | 2: «Validate and sanitize incoming data» (en Seguridad) contiene un link de GitHub, y «Kent Beck» (en TDD y pruebas unitarias) contiene «The unit testing diet». Por eso aparecen en el árbol como si fueran subtemas; el usuario decide si los deja así |
| Archivos en la papelera | 3 (Guardariel, rivalquest y medium.com/@bytewise010, que nadie sabía qué eran); el usuario vació el resto |

Cifras contadas el 2026-12-02 al final del día, sobre los archivos; cambian con el uso (en la mañana eran 741 recursos y 20 en la Bandeja). El 2026-12-02 en la tarde los 54 fragmentos de los hilos de comentarios de YouTube (más los 3 de un hilo en «JPA, Hibernate y bases de datos») se unieron en 9 notas, una por hilo: el texto se conserva y los avatares, links a perfiles y «hace N años» pasaron a la papelera. Después se aplicó la revisión aprobada por el usuario: 11 de los 14 «por cercanía» confirmados o movidos, 14 de los 16 de la Bandeja ubicados (con los temas nuevos «Herramientas», «Negocio y emprendimiento» y «Personal»), la nota vacía «.» a la papelera y título descriptivo para las 43 imágenes que se llamaban «Imagen del…». Al final del día el usuario resolvió los 2 que quedaban en la Bandeja, vació la papelera y mandó a ella los 3 «por cercanía» sin identificar. La copia de la mañana en `respaldos/` ya no existe; antes de unir los hilos se guardó `respaldos/recursos-20261202-124327/` y `respaldos/imagenes-20261202-124327/`, y antes de la revisión `respaldos/recursos-20261202-124635/`. Esas dos reorganizaciones se hicieron con scripts de un solo uso que no quedaron en el proyecto: no se pueden repetir tal cual, pero su resultado está en los archivos y lo anterior, en los respaldos.

La sincronización con Teams está desactivada: el registro de la aplicación en Entra ID se eliminó después de importar ([ADR 0003](adr/0003-origen-chat-propio-de-teams.md)).

## Cómo se llegó a los datos actuales

Resumen: cinco pasos independientes, cada uno un script que se puede repetir, llevaron los mensajes de Teams a recursos clasificados.

```mermaid
flowchart TD
    A["1 · extraer.mjs<br/>Graph · chat 48:notes · Chat.Read delegado"] --> B["2 · 656 mensajes → 749 recursos<br/>datos/recursos + datos/imagenes"]
    B --> C["3 · enriquecer.mjs<br/>HTTP a cada página · título y descripción"]
    C --> D["4 · unir.mjs<br/>29 copias y 3 comentarios → datos/_papelera"]
    D --> E["5 · clasificar.mjs<br/>palabras clave y cercanía · 16 temas"]
    E --> F["6 · servidor.mjs + web/<br/>organizar a mano lo que falta"]
```

Sin confirmar: que el identificador `48:notes` siga funcionando si se vuelve a registrar una aplicación, y que el permiso `Files.Read` baste para descargar adjuntos.

## Arquitectura

### N2 · Contenedores

```mermaid
flowchart LR
    U["Usuario"]:::persona
    subgraph local["Telaraña · computador del usuario"]
        WEB["Interfaz web<br/>HTML, CSS y JS nativos"]:::spa
        SRV["Servidor local<br/>Node, sin dependencias · 127.0.0.1:4173"]:::cont
        SCR["Scripts de línea de comandos<br/>extraer, enriquecer, unir, clasificar"]:::cont
        MD[("Carpeta datos/<br/>Markdown + YAML, imágenes")]:::cont
    end
    G["Microsoft Graph<br/>(sincronización desactivada)"]:::ext
    P["Sitios web de los links"]:::ext

    U -->|navegador| WEB
    U -->|ejecuta| SCR
    WEB -->|"REST / JSON + cabecera propia"| SRV
    SRV -->|lee y escribe archivos| MD
    SRV -->|"HTTP GET sin sesión · solo «Traer datos de la página»"| P
    SCR -->|lee y escribe archivos| MD
    SCR -.->|"REST / JSON + token delegado"| G
    SCR -->|"HTTP GET sin sesión"| P

    classDef persona fill:#083F75,color:#fff,stroke:#083F75
    classDef cont fill:#23A2D9,color:#fff,stroke:#23A2D9
    classDef spa fill:#138D90,color:#fff,stroke:#138D90
    classDef ext fill:#8C8496,color:#fff,stroke:#8C8496
```

### Archivos del proyecto

| Archivo | Para qué |
|---|---|
| `README.md` | Entrada al proyecto: qué es, cómo arrancar, cómo abrir el vault de ejemplo y dónde está cada documento (G-10). Enlaza este plan en vez de repetirlo |
| `servidor.mjs` | Servidor local: sirve la interfaz y la API sobre `datos/` |
| `web/` | Interfaz: `index.html`, `app.js`, `estilos.css`, `markdown.js` (intérprete de Markdown e incrustaciones), `futuros.js` (reglas de decisiones, relaciones, caminos y sugerencias) y `metacampos.js` (tipos de metacampos y consultas del buscador, G-20). Esos tres no usan DOM y también los usa el servidor. Además, `trazabilidad.js` y `grafo.js` (reglas de «Huecos» y de la telaraña) |
| `extraer.mjs` | Importa el chat de Teams (`--crudo` guarda los mensajes originales). Lee el tenant y la aplicación de Entra ID de `TELARANA_TENANT` y `TELARANA_CLIENT_ID` |
| `enriquecer.mjs` | Trae la vista previa de los links (`--reintentar`, `--prueba <url>`) |
| `unir.mjs` | Une duplicados y mensajes citados (`--aplicar`) |
| `clasificar.mjs` | Clasifica la Bandeja por temas (`--aplicar`, `--muestra`) |
| `operaciones.mjs` | El diario de operaciones del servidor (G-05, G-06): anota antes de escribir lo que hará una operación de varios archivos, la revierte al arrancar si quedó a medias y guarda el historial con el que funciona «Deshacer» ([ADR 0018](adr/0018-diario-de-operaciones.md)) |
| `respaldo.mjs` | Lo usan `unir`, `clasificar` y `enriquecer`: copia `recursos/` e `imagenes/` a `respaldos/<script>-<fecha>/` antes de escribir y se detiene si la copia falla (G-04). `TELARANA_RESPALDOS` cambia la carpeta |
| `package.json` | Sin dependencias: declara que los `.js` son módulos ES y los comandos `npm start` y `npm test` |
| `.gitignore`, `.gitattributes` | Lo que no entra al repositorio (`datos/`, `respaldos/`, `.playwright-cli/` y cualquier `_operaciones/`, también la del vault) y finales de línea LF, con PDF e imágenes como binarios |
| `datos/` | `recursos/`, `imagenes/`, `archivos/` (PDF subidos), `_crudo/`, `_papelera/`, `_sincronizacion.json`, desde G-20 `_metacampos.json` (tipos) y `_vistas.json` (vistas guardadas), y desde G-05 `_operaciones/` (anotaciones en curso e historial de las últimas 50 operaciones). Se crean al usarlos |
| `ejemplos/` | Vault de ejemplo `proyecto-desde-cero/`: esta misma aplicación llevada como proyecto de software (visión, requisitos, ADR, Futuros, iteraciones). Es vivo (D-06): se edita con la aplicación y se versiona en git. `crear-ejemplo.mjs`, que lo creó con la API del servidor, ahora solo hace demostraciones en otra carpeta: se niega a escribir sobre el vault vivo, `datos/` o la raíz (G-12) |
| `pruebas/` | Pruebas automáticas del servidor y de los scripts; `interfaz/` verifica la aplicación en un navegador |

### Formato de un recurso

```markdown
---
id: "teams-1700000000001-1"
tipo: "link"
titulo: "Guía del modelo C4"
url: "https://c4model.com/"
padres: ["tema-arquitectura"]
metacampos: {"prioridad":"alta"}
vista_previa: {"titulo":"…","descripcion":"…","sitio":"…","consultado":"2026-12-01"}
clasificado_por: "palabras"
origen:
  fuente: teams
  mensaje_id: "1700000000001"
  fecha: "2026-11-28T14:02:00Z"
---

La nota que venía en el mismo mensaje.
```

Lo que se crea desde la aplicación lleva `creado`, y cada guardado desde ella escribe `modificado` (G-29). El repaso agrega `revisar` (fecha de revisión), `archivado` y `repasos` (G-31); lo importado de Teams no tiene ninguno de los dos y usa la fecha de `origen`.

Las opciones y consecuencias de una decisión llevan además `relaciones`, una lista de relaciones con tipo que salen de ese recurso: `{"tipo":"lleva_a","a":"<id>","condicion":"…"}` `{"tipo":"evidencia","a":"<id>","sentido":"a_favor"}` y `{"tipo":"abre","a":"<id de otra decisión>"}`. Una etapa descartada lleva `descartada` (motivo y fecha). Una decisión guarda `clase`, `criterios` y, si ya se eligió, `elegido` (camino, fecha, motivo y lo que estaba descartado) ([ADR 0012](adr/0012-relaciones-con-tipo-y-futuros.md)).

El cuerpo es Markdown y puede incrustar otros recursos: `![[id|Título]]` (todo), `![[id#Encabezado|Título]]` (una sección), `![[id#^abc123|Título]]` (un bloque), `![[id|Título|300]]` (una imagen con ancho) y `![[id#page=3&height=400|Título]]` (un PDF).

## Cómo se prueba

- **Servidor, scripts, intérprete de Markdown y reglas de Futuros:** `node --test` en la raíz del proyecto. Son 203 pruebas, no instalan nada y usan carpetas temporales, nunca `datos/`. `pruebas/ejemplo.test.mjs` genera un vault de demostración completo con la API y revisa que cada ADR sea una decisión elegida y que ninguna incrustación quede rota (G-02). También comprueba que el script no puede escribir sobre el vault vivo (G-12).
- **Interfaz:** `node pruebas/interfaz/preparar.mjs` copia los datos y da los pasos para correr 194 comprobaciones en Edge con playwright-cli ([detalle](../pruebas/interfaz/LEEME.md)). Última corrida: 2026-12-02 en la noche, con G-31, dos corridas sobre copias nuevas, 194 de 194 en las dos. Con G-05 y G-06, una corrida se colgó dentro de playwright-cli sin dar resultados, sin causa identificada. Desde G-09 ninguna comprobación espera un tiempo fijo. La copia lleva datos de prueba agregados (relleno en la Bandeja, un tema con recursos «por cercanía», una imagen en la papelera y una operación a medias que el servidor debe revertir al arrancar), así no depende de cómo estén los datos reales.
- **Vault de ejemplo:** es vivo y no se regenera. Para abrirlo: `$env:TELARANA_DATOS="ejemplos\proyecto-desde-cero"; $env:TELARANA_PUERTO="4174"; node servidor.mjs`. `node ejemplos/crear-ejemplo.mjs` crea una demostración nueva en una carpeta temporal (la ruta y cómo abrirla, en el puerto 4175, salen al final); `--rehacer` solo vuelve a crear una carpeta que el script marcó con `.demo-telarana`.

### Flujo de una incrustación

Resumen: la nota guarda solo la referencia; el contenido incrustado se lee del original cada vez que se abre el detalle, por eso cambia cuando cambia el original.

```mermaid
flowchart TD
    A["1 · Interfaz<br/>el usuario abre una incrustación en las notas"] --> B["2 · Interfaz<br/>lista recursos; al elegir uno, sus secciones y bloques"]
    B -->|"elige un bloque · POST /api/recursos/:id/bloque + X-Telarana"| C["3 · Servidor<br/>agrega « ^id» al bloque en el .md de origen"]
    B -->|elige todo o una sección| D
    C --> D["4 · Interfaz<br/>inserta la referencia (id, parte y título como alias) y guarda con PATCH"]
    D --> E["5 · Servidor<br/>escribe la nota en datos/recursos"]
    E --> F["6 · Interfaz · markdown.js<br/>interpreta la nota y resuelve cada destino: id, archivo o título"]
    F -->|"GET /api/recursos/:id"| G["7 · Interfaz<br/>pinta el original en su lugar, de solo lectura"]
    F -->|no existe, ambiguo o circular| X["Aviso en el lugar · el resto de la nota se ve igual"]
```

Sin confirmar: un PDF escaneado o pesado. El 2026-12-02 se vio en Edge, en el vault de ejemplo, un PDF de 3 páginas incrustado que abre en la página pedida.

### Flujo de una decisión y sus futuros

Resumen: una decisión contiene opciones y consecuencias; lo que las ordena son relaciones «lleva a» guardadas en cada etapa. Los futuros no se guardan: la interfaz los calcula recorriendo esas relaciones.

```mermaid
flowchart TD
    A["1 · Interfaz<br/>Nuevo recurso › Decisión · título y tipo"] -->|"POST /api/recursos + X-Telarana"| B["2 · Servidor<br/>crea la decisión con los criterios de su tipo en datos/recursos"]
    B --> C["3 · Interfaz<br/>Agregar opción"]
    C -->|"POST /api/recursos · tipo opcion + decision"| D["4 · Servidor<br/>crea la opción con la decisión como padre"]
    D --> E["5 · Interfaz<br/>Agregar consecuencia desde una etapa · condición opcional"]
    E -->|"POST /api/recursos · tipo consecuencia + desde"| F["6 · Servidor<br/>crea la consecuencia y escribe «lleva_a» en la etapa de origen"]
    F -->|"falla el segundo archivo"| X["Se borra la consecuencia · nada queda a medias"]
    F --> G["7 · Interfaz<br/>conecta un recurso como evidencia o valora un criterio"]
    G -->|"POST /api/relaciones · PATCH metacampos"| H["8 · Servidor<br/>reescribe solo la etapa en datos/recursos"]
    H --> I["9 · Interfaz · futuros.js<br/>recorre «lleva_a» desde cada opción: un camino, una fila"]
    I -->|"Descartar · POST /api/futuros/descartar + motivo"| J["10 · Servidor<br/>escribe «descartada» en la etapa"]
    I -->|"Elegir · POST /api/futuros/elegir + camino"| K["11 · Servidor<br/>valida el camino y escribe «elegido» en la decisión,<br/>con copia de lo descartado"]
    K -->|"camino descartado o incompleto"| Y["Rechazo · no se escribe nada"]
    J --> L["12 · Interfaz · futuros.js<br/>calcula el estado de cada fila: elegido, descartado o abierto"]
    K --> L
    H --> M["13 · Interfaz · futuros.js<br/>al abrir una etapa sugiere evidencia: palabras en común con su título<br/>y tema de la decisión · no guarda nada"]
    M -->|"A favor o En contra · POST /api/relaciones"| H
```

Sin confirmar: cómo se lee la vista de filas con una decisión real de muchas ramas (se probó con tres futuros; se corta en 200), y si las sugerencias por palabras sirven con decisiones reales.

### Flujo de eliminar y deshacer

Resumen: eliminar no borra; lo eliminado se mueve a la papelera. Antes de mover nada, el servidor anota la operación completa: si se corta, al arrancar la revierte. Se devuelve con «Deshacer», desde el aviso o desde la vista «Historial» aunque el servidor se haya reiniciado, siempre que nada haya cambiado después. También se devuelve desde la vista «Papelera», donde cada entrada se puede ver antes de decidir y que es también el único lugar donde se borra del disco ([ADR 0018](adr/0018-diario-de-operaciones.md)).

```mermaid
flowchart TD
    A["1 · Interfaz<br/>Eliminar uno o varios · diálogo de confirmación"] -->|"POST /api/eliminar + X-Telarana"| B["2 · Servidor<br/>valida todo: ids existen, opción para los anidados"]
    B -->|algo no cumple| X["Rechazo · no se toca ningún archivo"]
    B --> B2["3 · Servidor<br/>anota en _operaciones/en-curso: contenido anterior<br/>de los anidados y cada movimiento a la papelera"]
    B2 --> C["4 · Servidor<br/>reescribe los padres de los anidados en datos/recursos"]
    C --> D["5 · Servidor<br/>mueve .md a datos/_papelera e imagen o PDF sin otro uso<br/>· la anotación pasa a _operaciones/historial"]
    D -.->|"falla a mitad, o se corta y al arrancar"| R["Revierte con la anotación · se avisa qué era"]
    D --> E["6 · Interfaz<br/>aviso con «Deshacer» · o vista «Historial»"]
    E -->|"POST /api/deshacer + id"| F["7 · Servidor<br/>¿cada archivo sigue como lo dejó? sí: devuelve archivos y padres"]
    F -->|"algo cambió después"| Y["Rechazo con el nombre del recurso · no se pisa nada"]
    D --> G["8 · Interfaz<br/>vista «Papelera» · pulsar el título de una entrada"]
    G -->|"GET /api/papelera/:archivo"| H["9 · Servidor<br/>lee el .md de datos/_papelera; sin mover nada"]
    H -->|"imagen o PDF · GET /papelera/imagenes/… o /imagenes/… si otro lo usa"| I["10 · Interfaz<br/>detalle de solo lectura"]
    I -->|"POST /api/papelera/restaurar"| J["11 · Servidor<br/>anota y devuelve .md y adjunto a datos/ con los padres que existen"]
    I -->|"POST /api/papelera/borrar · tras confirmar"| K["12 · Servidor<br/>borra del disco · sin «Deshacer»"]
```

Sin confirmar: un corte de luz en mitad de la operación. La anotación se fuerza al disco antes de empezar; las escrituras de los recursos no se fuerzan una por una. Un corte del proceso a mitad se probó, y se revierte.

### Flujo de una búsqueda por metacampo y una vista guardada

Resumen: el buscador separa los filtros por metacampo del texto libre y los compara según el tipo de cada campo. Una vista guarda solo el texto de la búsqueda, y la lista se vuelve a calcular cada vez que se abre ([ADR 0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md)).

```mermaid
flowchart TD
    A["1 · Interfaz<br/>buscador: «estado:pendiente horas>4 tdd»"] --> B["2 · Interfaz · metacampos.js<br/>un trozo es filtro solo si su nombre es un metacampo que existe"]
    B --> C["3 · Interfaz · metacampos.js<br/>«:» contiene · entre números, igual · «> <» como número o fecha según el tipo"]
    C --> D["4 · Interfaz<br/>lista filtrada · «Guardar como vista» con un nombre"]
    D -->|"POST /api/vistas + X-Telarana"| E["5 · Servidor<br/>valida nombre, búsqueda y tema · escribe _vistas.json (atómico)"]
    E -->|"_vistas.json dañado"| X["Rechazo 409 · no se escribe encima"]
    E --> F["6 · Interfaz<br/>árbol › Vistas, con su cantidad · al abrirla, repite 2 y 3"]
    G["7 · Interfaz<br/>«Tipos de metacampos…»"] -->|"POST /api/metacampos/tipo"| H["8 · Servidor<br/>escribe _metacampos.json · los recursos no se tocan"]
    H --> I["9 · Interfaz<br/>marca los valores que no calzan, en el detalle y en el diálogo"]
```

Sin confirmar: si la sintaxis del buscador se descubre sola con el texto de ejemplo del cuadro, o si hace falta una ayuda a la vista.

## Qué hace la aplicación hoy

- **Árbol:** Hoy, Bandeja, Todos, Futuros, Huecos, Papelera, Historial, las vistas guardadas y los temas, con subtemas plegables. El número de cada tema cuenta una vez cada recurso suyo y de sus subtemas (no los subtemas mismos ni las opciones y consecuencias de una decisión, que viven dentro de ella), y es lo mismo que muestra la lista al abrirlo.
- **Lista:** al abrir un tema trae también lo de sus subtemas, con una marca «› Subtema» en cada fila que viene de uno. La fila de fichas «En:» la acota sin salir del tema: «Directos» deja lo que cuelga del tema mismo y cada subtema de primer nivel tiene su ficha con su cantidad (incluye lo de sus propios subtemas). «Mover a…» saca de ese tema y de sus subtemas. Cada fila muestra el comienzo de la nota como texto, sin las marcas de Markdown; lo incrustado aparece con su título actual entre comillas («Título» o «Título › Sección»), sin su contenido. Filtro por tipo, por «clasificados por cercanía» y por plataforma del link (YouTube, GitHub, LinkedIn, Medium y otras), y paginador de 10 o 25. Se ordena por «Fecha» (cuándo llegó o se creó) o por «Modificado» (lo último que se guardó desde la aplicación primero; el orden se recuerda), y «Sin tocar en más de» 30, 90 o 180 días o 1 año deja lo que no se guarda hace tiempo; lo importado de Teams cuenta desde su fecha (G-29). El detalle dice cuándo se modificó.
- **Buscador:** busca en todos los recursos, no solo en el tema abierto, y se puede acotar a ese tema. Acepta varios trozos de palabra en cualquier orden y mira título, dirección, nota, tipo, plataforma y metacampos, sin distinguir mayúsculas ni tildes. También filtra por metacampo: `estado:pendiente` (contiene), `iteracion:3` (entre números, igual), `horas>4`, `<`, `>=` y `<=` (como número, o como fecha si el campo es de fecha) y `estado:"en curso"` (G-20).
- **Vistas guardadas:** «Guardar como vista» guarda la búsqueda con un nombre (en todo, en un tema o dentro de otra vista). Queda en el árbol, en «Vistas», con su cantidad, y se recalcula al abrirla. Desde su lista se edita su nombre o su búsqueda, o se elimina; los recursos no se tocan (G-20, [ADR 0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md)).
- **Metacampos con tipo:** «Tipos de metacampos…», en el detalle, da a cada nombre un tipo (texto, número, fecha o lista) o se lo quita. Un valor que no calza se marca en el detalle, con el motivo, y el diálogo lista cuáles son; nada se reescribe ni se borra. Una lista sugiere sus valores al escribir (G-20).
- **Selección en lote:** se marcan varios recursos y se agregan a un tema (existente o creado en el momento), se mueven del tema actual a otro, o se eliminan.
- **Nuevo recurso:** link (avisa si la dirección ya existe y puede traer el título y la descripción de la página), nota, e imagen o PDF eligiendo, arrastrando o pegando el archivo. Se guarda en el tema abierto o en la Bandeja.
- **Detalle:** título editable, link, imagen o PDF, vista previa de la página, padres, cómo lo clasificó el programa, metacampos libres y notas. Al pie, la ruta del archivo en la carpeta de datos abierta (`datos/` o la del vault de ejemplo). Queda fijo al desplazar la lista.
- **Notas en Markdown:** se ven interpretadas (títulos, listas, citas, código, negrita, cursiva y links); «Editar notas» abre el cuadro de texto.
- **Incrustaciones:** al escribir `![[` se elige un recurso y, si se quiere, una sección o un bloque; lo incrustado se ve en su lugar, de solo lectura, con «Abrir el original». Imágenes con medida y PDF con página y alto. Si el destino no existe o es circular, se ve un aviso. El detalle lista «Incrusta a» e «Incrustado en».
- **Links entre recursos:** al escribir `[[` (sin `!`) se elige un recurso y queda un link en línea con su título actual, que abre su detalle sin incrustarlo. Si el destino no existe, el link se ve como aviso. El detalle lista «Menciona a» y «Mencionado en» (G-16).
- **Relaciones con tipo:** desde el detalle de cualquier recurso se lo relaciona con otro como «Implementa a», «Depende de», «Reemplaza a», «Contradice a» o «Relacionado con». El otro recurso la muestra en sentido contrario («Implementado por», «Necesario para»…), y se quita desde cualquiera de los dos (G-17, [ADR 0014](adr/0014-relaciones-con-tipo-entre-recursos.md)).
- **Huecos y trazabilidad:** la entrada «Huecos» del árbol lista, por reglas que la vista explica, las historias sin tareas, los ADR sin evidencia y las tareas hechas sin prueba. El detalle de una historia muestra sus tareas, las pruebas que la cubren y los ADR de los que depende. Para conectar una prueba está la relación «Verifica a». Nada se guarda: al conectar lo que faltaba, el caso desaparece (G-18, [ADR 0015](adr/0015-trazabilidad-por-reglas.md)).
- **Telaraña:** «Ver su telaraña», en el detalle de cualquier recurso, lo dibuja al centro con sus conexiones directas. Pulsar un vecino trae las suyas y atenúa lo que no está conectado. Cada tipo de conexión tiene su trazo (contiene, incrusta, menciona, evidencia, relación con tipo y Futuros), hay leyenda, y cada nodo lleva la letra de su tipo (G-19, [ADR 0016](adr/0016-telarana-grafo-a-mano.md)).
- **Hoy y repaso:** la entrada «Hoy», primera del árbol, junta lo que pide atención: lo que está en la Bandeja, las revisiones que vencen (con «Revisada») y una selección del día de 5 recursos que llevan más de 90 días sin tocar (con «Sigue vigente» y «Archivar»). La fecha de revisión se pone en el detalle, en «Repaso», donde también se ve el registro de lo que se hizo y se desarchiva. Archivar solo saca de «Hoy»: el recurso sigue en sus temas y en el buscador. Todo se puede deshacer (G-31, [ADR 0019](adr/0019-repaso-y-vista-hoy.md)).
- **Eliminar:** desde el detalle o en lote; va a la papelera, pregunta qué hacer con lo anidado y ofrece «Deshacer».
- **«Deshacer» e Historial:** editar (título, temas, metacampos, criterios o notas), anidar, mover, eliminar, unir temas y restaurar desde la papelera ofrecen «Deshacer» en el aviso. La vista «Historial» lista las últimas 50 operaciones, lo más reciente primero, y cada una se deshace aunque el servidor se haya reiniciado. Si un recurso cambió después, dice «No se puede» y por qué, en vez de pisar el cambio. Si el servidor se cortó a mitad de una operación, al arrancar la revierte, lo dice en la consola y en la interfaz, y lo deja anotado arriba del historial (G-05, G-06, [ADR 0018](adr/0018-diario-de-operaciones.md)).
- **Papelera:** en el árbol, con su cantidad. Lista lo eliminado; al pulsar el título de una entrada se ve a la derecha, de solo lectura (notas, imagen o PDF, link, metacampos y en qué temas estaba), con «Restaurar» y «Borrar definitivamente» para esa sola entrada. Permite buscar, filtrar por tipo, seleccionar una, varias o todas las entradas, y restaurarlas o borrarlas definitivamente (con confirmación y sin «Deshacer»).
- **Futuros:** la entrada «Futuros» del árbol abre una portada donde se escribe la pregunta, se marca el tipo (técnica, personal, de negocio o sin criterios fijos) y se ven las decisiones que ya existen. Cada decisión se abre en un mapa: las opciones a la izquierda y sus consecuencias hacia la derecha. Se agrega escribiendo y pulsando Enter, y el «+» de cada tarjeta agrega lo que pasa después, con condición opcional; las ramas se pliegan. Cada punta es un futuro con «Elegir» y «Descartar». Si lo que sigue a una etapa es otra pregunta, «Es otra decisión» la abre como subdecisión, con su propio mapa; queda bajo la tarjeta de la etapa con un resumen de cómo va. La ficha «Filas» muestra cada futuro como una fila para compararlos. Desde el detalle de una etapa se agregan consecuencias, se conecta con una que ya existe, se conectan recursos como evidencia a favor o en contra y se valora cada criterio. Ahí mismo la aplicación sugiere hasta 5 recursos como evidencia, por palabras en común con el título de la etapa y por estar en el tema de la decisión: se aceptan con «A favor» o «En contra», se ocultan con «No sirve», y no se guardan hasta aceptarlas. Los criterios se cambian en la decisión. Un futuro se descarta desde su fila o descartando una etapa (siempre con motivo; se puede reabrir), y se elige desde su fila: la decisión guarda cuál, cuándo, por qué y qué estaba descartado. Cada fila dice si está abierta, elegida o descartada. «Reabrir la decisión» pregunta por qué y pasa la elección a su historial, que el detalle muestra con cuántas veces se decidió. Una decisión que otra reemplaza (relación «Reemplaza a») se ve atenuada en Futuros y su mapa lleva a la nueva (G-15). Eliminar la decisión se lleva sus opciones y consecuencias.
- **Temas:** crear, renombrar, unir uno con otro y eliminar; «Eliminar este tema» está en la cabecera de su lista.
- **Recargar datos:** vuelve a leer la carpeta cuando los archivos cambiaron por fuera.

## Lo que falta de la primera versión

El detalle está en el [backlog](backlog.md). **Los bloques A, B, C, D y E están terminados. No queda nada por construir que no dependa de una definición del usuario.** El 2026-12-02 el usuario decidió:

1. **Sugerencias (E-G):** solo por reglas, con palabras en común y tema. Construidas ([ADR 0013](adr/0013-sugerencias-de-evidencia-por-reglas.md)).
2. **Telaraña (bloque F):** pospuesta. Quien la retome debe pedir primero qué pregunta responde el grafo que el árbol no resuelva. *Actualización:* la pregunta la dio G-18 (la trazabilidad) y se construyó como G-19 el mismo día.
3. **Plantillas de metacampos (D-04):** no se hacen; los metacampos siguen libres.

La única decisión abierta de la primera versión (D-05) se tomó el 2026-12-02: `datos/` queda fuera de git. De la versión 2 quedan abiertas D-07 a D-10, más confirmar el alcance de la D-04; ver «Versión 2».

Lo que no depende de decisiones y queda en manos del usuario:

- **Usarla a diario.** Todo se verificó con pruebas automáticas y con un navegador manejado por script, sobre copias; el uso real es donde aparece lo que ningún criterio previó.
- **Revisión de los datos: terminada el 2026-12-02.** Queda llenar el metacampo `estado` si le sirve, y mantener vacía la Bandeja con lo nuevo que entre.
- **Volver a evaluar la jerarquía** tras unas semanas de uso. Hoy son dos niveles, con subtemas solo donde había un grupo claro.
- **Decidir qué hacer con los 2 links que tienen otro link anidado** (ver «Los datos hoy»): dejarlos así o mover el anidado al tema de su padre.
- **Reiniciar los servidores abiertos** (el de `datos/` y el del vault en el 4174) para tomar los últimos cambios de `servidor.mjs` y `enriquecer.mjs`: el filtro por la IP resuelta de G-07, la API de tipos y vistas de G-20, y el diario de operaciones de G-05 y G-06. **Reiniciar y recargar con Ctrl+F5 van juntos:** desde G-06 la respuesta de anidar cambió de forma, y una página vieja con un servidor nuevo (o al revés) falla al anidar o mover.
- **Subir un PDF propio** (escaneado o de muchas páginas) y verlo incrustado y en otra pestaña: es lo único de los PDF que no se ha comprobado.
- **Recorrer el vault de ejemplo** desde «Empieza aquí» para ver la aplicación usada en un proyecto completo.

## Versión 2

Resumen: la primera versión organiza lo que ya existe; la segunda busca que el conocimiento crezca y envejezca dentro de la aplicación, empezando por el vault que la describe a ella misma.

Salió de una mesa de expertos que el 2026-12-02 evaluó la primera versión con los seis sombreros de De Bono: arquitectura de software, desarrollo senior, liderazgo técnico, innovación, UX, UI, arquitectura de información, QA, seguridad, producto y DevOps. Lo que la mesa encontró en los archivos:

- **El proyecto no está en git:** ni el código ni los ADR tienen historial.
- **El vault de ejemplo se regenera:** `--rehacer` borra lo que se edite a mano. Resuelto en G-12.
- **Hay dos versiones de la documentación:** `docs/` y el vault describen la aplicación por separado, con otra numeración de ADR (el 0004 del vault era el 0008 de `docs/adr/`). La numeración se unificó el 2026-12-02 (G-13, criterio 1); cargar en el vault los otros 8 ADR espera la D-07.
- **Faltan conexiones simples:** solo existen la incrustación `![[…]]`, la evidencia y el «lleva a»; no hay un link simple `[[…]]` ni relaciones con tipo entre recursos cualquiera.
- **No hay forma de capturar** desde que se desactivó Teams.

| Grupo | Qué resuelve | Historias | Prioridad A |
|---|---|---|---|
| G1 · Proteger lo construido | git, integración continua, respaldos, operaciones recuperables, «Deshacer» persistente, filtro por IP, pruebas faltantes | G-01 a G-11 | G-01, G-02 |
| G2 · Una sola fuente | El vault deja de regenerarse, una sola numeración de ADR, `docs/` y vault como una fuente, ADR reemplazado y reabierto | G-12 a G-15 | Las cuatro |
| G3 · Conectar | `[[…]]` y «Mencionado en», relaciones con tipo, trazabilidad y huecos, grafo (antes bloque F), metacampos con tipo | G-16 a G-21 | G-16, G-17, G-18 |
| G4 · Capturar y ordenar | Marcador del navegador, carpeta vigilada, cambios por fuera, tema sugerido, Bandeja de a uno, Ctrl+K | G-22 a G-28 | G-22 |
| G5 · Tiempo | Fecha de modificación, enlaces rotos, repaso y vista «Hoy» | G-29 a G-31 | — |
| G6 · Pulir | Restaurar con anidados, notas rechazadas, accesibilidad, diseño | G-32 a G-37 | — |
| G7 · Uso real y exploración | Material real, métricas, exportar, búsqueda por significado, celular | G-38 a G-42 | — |

El 2026-12-02 el usuario decidió dejar `datos/` fuera de git (D-05) y que el vault sea vivo (D-06), y se hizo G-01. El proyecto ya está en un repositorio git local, todavía sin remoto. También se hizo G-02, la prueba que genera el vault; en su primera corrida encontró una incrustación rota en el vault. Después se hizo G-12: `crear-ejemplo.mjs` ya no puede escribir sobre el vault vivo. De G-13 se hizo la parte que no depende de decisiones: los ADR del vault usan los números de `docs/adr/`. El resto de G-13 y G-14 esperan la D-07. Con G-08, las reglas de `clasificar.mjs` y las funciones de `unir.mjs` tienen pruebas propias, y en el vault vivo «Huecos» bajó a 1 caso real (la «Prueba de acceso a Graph», que fue manual). Después se hicieron G-09 (`verificar.js` espera el dato y no el aviso anterior: cinco corridas seguidas sin fallas), G-10 (el `README.md` de entrada), G-07 (el filtro de direcciones internas por la IP resuelta) G-20 (metacampos con tipo, filtros por metacampo en el buscador y vistas guardadas, [ADR 0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md)), y G-05 y G-06 (un diario de operaciones: lo que se corta a mitad se revierte al arrancar y «Deshacer» sobrevive al reinicio, [ADR 0018](adr/0018-diario-de-operaciones.md)).

### Para continuar en una nueva sesión

Estado al cierre de la sesión del 2026-12-02 y 03. El historial está en `git log --oneline`; el último commit es `63d67b4` (G-35 y G-37). El árbol de trabajo queda limpio, en `main`.

**Ya no quedan historias que se puedan hacer sin una decisión del usuario.** Lo que sigue depende de las decisiones abiertas (D-04, D-07 a D-10 y el modelo de G-41), así que una sesión nueva empieza preguntándolas.

**Para arrancar una sesión nueva**, basta con pedir:

> Lee la sección "Para continuar en una nueva sesión" de `docs/plan.md`. Pregúntame, en una sola ronda, las decisiones abiertas que destraban historias (empieza por la D-08, que destraba G-22), anota en el backlog y en un ADR lo que decida, y sigue con las historias que queden destrabadas, en el orden del backlog.

Si el usuario ya trae una decisión tomada, se salta la pregunta y se sigue con la historia que destraba. La sección tiene lo necesario; el detalle de cada historia está en el [backlog](backlog.md) y las decisiones, en [`adr/`](adr/README.md).

**Cifras:** 263 pruebas con `node --test`, todas pasan. 257 de 257 comprobaciones en Edge con `pruebas/interfaz/verificar.js`, en dos corridas sobre copias nuevas. En el vault vivo, «Huecos» muestra 1 caso real: la «Prueba de acceso a Graph», que fue un experimento manual. No se conecta a nada que no la verifique.

**Hechas en la versión 2:** G-01, G-02, G-04 a G-12, G-15 a G-20, G-23 a G-27, G-29 a G-37, G-39 y G-40. G-13 está a medias: falta su criterio 2, que espera la D-07.

**Hecho en la última sesión (2026-12-02, en la noche):**

| Historia | Qué agregó | ADR | Commit |
|---|---|---|---|
| G-20 | Tipos de metacampos (texto, número, fecha, lista), filtros `clave:valor`, `>` y `<` en el buscador, y vistas guardadas en el árbol | [0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md) | `8625343` |
| G-05 y G-06 | Diario de operaciones (`operaciones.mjs`, `_operaciones/`): lo que se corta a mitad se revierte al arrancar; «Deshacer» persistente con la vista «Historial», que se niega si algo cambió después | [0018](adr/0018-diario-de-operaciones.md) | `a70fd35` |
| G-29 | `modificado` en cada guardado; ordenar por «Modificado» y filtro «Sin tocar en más de» | [0004 ampliado](adr/0004-modelo-de-recurso-y-anidacion.md) | `34b7bac` |
| G-31 | Fecha de revisión, vista «Hoy» (Bandeja, revisiones, 5 recursos sin tocar en 90 días) y repaso con «Revisada», «Sigue vigente» y «Archivar» | [0019](adr/0019-repaso-y-vista-hoy.md) | `900ebe5` |
| G-24 | El servidor vigila `recursos/` (`fs.watch`) y la página pregunta cada 1,5 s: lo editado con otro editor se ve solo. Con las notas a medio editar, se avisa en vez de pisar | [0020](adr/0020-cambios-hechos-por-fuera.md) | `54a439f` |
| G-25 | En el detalle de un recurso de la Bandeja, hasta 3 temas sugeridos con el porqué y «Poner aquí». Por reglas: el nombre del tema y sus 5 recursos más parecidos. Acierta el primero en el 59 % de los casos y alguno de los 3 en el 78 % | [0021](adr/0021-temas-sugeridos-por-reglas.md) | `fcecf3a` |
| G-26 | «Ordenar de a uno» en la Bandeja y en «Hoy»: una tarjeta por recurso con vista previa, notas y temas sugeridos; «Poner aquí», otro tema, «Eliminar» o «Saltar» pasan al siguiente; al final, cuántos se ordenaron y cuántos se saltaron | — (usa la 0021) | `78555e3` |
| G-33 | Si el servidor rechaza las notas (o no responde), el cuadro sigue abierto con lo escrito, el aviso y un recuadro dicen por qué, y «Reintentar» vuelve a enviarlas | — | `c66daf6` |
| G-32 | Al eliminar o unir, lo que va a la papelera anota qué colgaba de él; al restaurarlo vuelve a colgar (lo movido mientras tanto conserva su tema nuevo). La papelera muestra «Contenía · N» | [0022](adr/0022-restaurar-con-lo-anidado.md) | `ccc8f74` |
| G-34 | Al eliminar una opción o consecuencia, se pregunta si las consecuencias a las que solo se llega por ella van a la papelera o quedan «sin conectar» | — | `65c7eee` (con G-39 y G-40) |
| G-39 | Recuadro «Métricas» en un tema o una vista: suma los metacampos numéricos y cuenta los de pocos valores («horas: 10,5 en total · estado: hecha 2 · pendiente 1») | — | `65c7eee` |
| G-40 | «Exportar en Markdown» en el detalle de una decisión: notas, futuros, elección y descartes, con las incrustaciones resueltas como texto | — | `65c7eee` |
| G-27 | Ctrl+K abre una paleta de acciones y recursos; `?` lista los atajos; atajos de una letra (`/ n b h t f o`, y `s` al ordenar) que no actúan dentro de un cuadro de texto | — | `ff60eeb` |
| G-23 | Lo que se suelta en `datos/entrada/` llega a la Bandeja (imágenes, PDF, `.md` y `.txt`); el original queda en `_entrada-procesada/`; lo rechazado se queda y la Bandeja y «Hoy» dicen por qué | [0023](adr/0023-carpeta-de-entrada.md) | `b1a0e2e` |
| G-30 | «Revisar enlaces» (en «Todos», la paleta o `node enlaces.mjs`) marca con fecha los links que no responden, sin borrarlos; «Guardar copia del texto» deja el texto de la página en el link, aparte de las notas; con las reglas de C-03 y G-07 | [0024](adr/0024-enlaces-rotos-y-copia-del-texto.md) | `bf2a72b` |
| G-36 | En el lienzo de diseño, las pantallas 4 a 10 se titulan «Archivado: no refleja la aplicación» | — | `7312a4e` |
| G-37 | Todos los colores, espacios, tamaños de letra, radios y fuentes salen de tokens en `:root`; modo oscuro que sigue al sistema; «Ver como: Tarjetas» con la imagen o la vista previa de cada recurso | [0025](adr/0025-sistema-de-diseno-y-modo-oscuro.md) | `63d67b4` |
| G-35 | Contraste WCAG AA medido en los dos temas (prueba de tokens y auditoría en el navegador en 9 pantallas), nombre en cada control, foco siempre visible (se corrigió el del campo de fecha) y el mapa de Futuros recorrido entero con el teclado | [0025](adr/0025-sistema-de-diseno-y-modo-oscuro.md) | ídem |

**Pendiente del usuario antes de seguir usando la aplicación:**

- **Reiniciar los servidores abiertos y recargar con Ctrl+F5, las dos cosas juntas:** el de `datos/` y el del vault en el 4174. Desde G-06 la respuesta de anidar cambió de forma: una página vieja con un servidor nuevo (o al revés) falla al anidar o mover. G-24 también lo pide: sin reiniciar, el servidor no vigila la carpeta y la página no se entera de nada.
- **Probar G-24 con un editor real:** abrir un `.md` de `datos/recursos/` en VS Code o el Bloc de notas, guardarlo y ver que la aplicación lo muestra sola. Se verificó con un script que escribe el archivo, no con un editor.
- **Revisar las decisiones que se tomaron sin preguntar** (están en cada ADR):
  - G-20: entre dos números, `:` es igualdad (`iteracion:3` no trae la 13); las vistas no tienen papelera.
  - G-29: lo importado de Teams cuenta desde su fecha de origen, no desde la fecha del archivo; los filtros son de 30, 90 y 180 días y 1 año.
  - G-31: la fecha de revisión vale para cualquier recurso; «Archivar» solo saca de «Hoy» (no oculta de las listas); la aplicación sigue abriendo en la Bandeja.
  - G-24: la página pregunta cada 1,5 s (no eventos del servidor); solo se vigila `recursos/` (no los JSON de tipos y vistas, ni la papelera); lo editado por fuera no cambia `modificado`.
  - G-25: un tema suma por su nombre y por sus 5 recursos más parecidos; el plural se quita desde 4 letras («APIs» es «api»), también en las sugerencias de evidencia; no hay «No sirve».
  - G-26: «Eliminar» pide confirmar con el diálogo de siempre; la ronda se pierde al recargar la página (vuelve a la Bandeja); el buscador de arriba no cambia la ronda.
  - G-32: también vale al restaurar el tema que se unió con otro; lo que «subió al padre del eliminado» pierde ese padre al volver; eliminar un tema cambia su `modificado`.
  - G-39: las métricas se ven en cualquier tema o vista y respetan los filtros de la lista.
  - G-27: cuáles son los atajos de una letra; Ctrl+K no hace nada con otro diálogo abierto.
  - G-23: la carpeta es `datos/entrada/` y los originales van a `datos/_entrada-procesada/`; una nota toma el nombre del archivo como título; lo traído no va al historial.
  - G-30: un 401, 403 o 429 no cuenta como roto; revisar no cambia `modificado`; la copia guarda hasta 100 000 caracteres en el mismo archivo.
  - G-37: el tema oscuro sigue al sistema, sin interruptor propio; las alturas y anchos de los componentes siguen en cada regla.
  - G-36: se archivaron las pantallas 4 a 10 en vez de redibujarlas; la 3 (Telaraña) todavía dice «pendiente».

**Siguiente:** ya no quedan historias sin decisiones pendientes que se puedan hacer solas. Lo que queda:

1. **G-03 · Integración continua:** necesita primero un repositorio remoto, que no existe. Crearlo y publicar el código es del usuario.
2. **G-38 · Probar con material real:** un PDF escaneado o pesado, y una decisión real con muchas ramas. Es del usuario; se anota lo que falle.
3. **G-41 · Búsqueda por significado:** su primer criterio es un ADR que elija el modelo local y cómo convive con el ADR 0007. Elegir el modelo (y aceptar descargarlo) es una decisión del usuario.
4. Las bloqueadas por decisiones, abajo.

**Decisiones abiertas que se le preguntan al usuario**, en este orden (opciones de la tabla «Decisiones que bloquean» del backlog):

1. **D-08 · Cómo autoriza el servidor al marcador del navegador.** Destraba G-22, la única de prioridad A pendiente. La carpeta de entrada (G-23) ya captura archivos, pero un link todavía se captura a mano. Opciones: un token que solo el marcador conoce · una ventana de la aplicación que pide confirmar · copiar al portapapeles y pegar en la aplicación, sin tocar el ADR 0008.
2. **D-07 · Hacia dónde va la fuente única entre `docs/` y el vault.** Destraba G-13 (criterio 2) y G-14. Opciones: el vault es la fuente y `docs/` se genera · `docs/` es la fuente y el vault la importa · la carpeta de datos del vault es `docs/`.
3. **D-09 · Si `texto` y `nota` se unifican.** Destraba G-21. Opciones: unificar con respaldo previo · renombrar solo en la interfaz · dejar como está.
4. **D-04 · Si «sin plantillas» incluye las plantillas de cuerpo.** Destraba G-28 (texto inicial de un ADR, una historia, una tarea o una retrospectiva).
5. **D-10 · Si la aplicación acepta recursos desde el celular.** Destraba G-42. Opciones: no (como hoy) · por la red local con autenticación · por un servicio intermedio, que deja de ser solo local.
6. **G-41 · Qué modelo local usar para buscar por significado**, y si se acepta descargarlo. Sin eso no se puede escribir el ADR que la historia pide primero.
7. **G-03 · Si se crea un repositorio remoto** (y dónde) para la integración continua.

**Reglas de trabajo que deben respetarse:**

- **D-05:** `datos/` queda fuera de git, igual que `respaldos/`, `.playwright-cli/` y cualquier `_operaciones/`, `entrada/` o `_entrada-procesada/` (también las del vault).
- **D-06:** el vault `ejemplos/proyecto-desde-cero` es vivo. Se edita con la API del servidor (puerto 4174) y nunca se regenera; `crear-ejemplo.mjs` solo hace demostraciones en otra carpeta. Si cambia el título de un recurso, se renombra su archivo con `git mv` y después se llama a `/api/recargar`.
- **Código con barras invertidas:** no se inserta con un script por heredoc de Git Bash (las regex llegaron sin sus barras invertidas); se usa la herramienta de edición, y después `node --check`.
- **Texto con tildes por la API:** con `fetch` de Node, no con `curl` de Git Bash, que lo envía sin UTF-8. Al terminar, se comprueba que ningún archivo tenga «�». Hay uno a propósito en `docs/backlog.md`, dentro de la cita del tropiezo con curl, y otro en esta misma regla.
- **Markdown desde la consola:** no se escribe texto con comillas invertidas dentro de un `node -e "…"` ni de un heredoc de Git Bash: el shell las toma como sustitución de comandos y borra lo que encierran (le pasó al backlog de G-31). Para editar documentos se usa la herramienta de edición, o se escribe el texto en un archivo y un script lo inserta.
- **Una prueba que ejecuta un script** le pasa el entorno con `{ env: { ...process.env, TELARANA_DATOS, TELARANA_RESPALDOS } }`, las dos en una carpeta temporal. En G-08, un `env` sin envolver hizo correr `clasificar.mjs --aplicar` sobre `datos/`. El respaldo automático lo permitió deshacer.
- **Escrituras en el servidor:**
  - toda escritura de un recurso pasa por `guardar()`, que pone `modificado` (G-29), se niega a pisar un cambio externo sin leer y deja la huella del archivo (G-24). Lo que escriba en `recursos/` por otro camino debe terminar con `cargar()`, como deshacer, o el vigilante lo tomará como cambio externo;
  - una operación nueva que toque más de un archivo, o que deba poder deshacerse, va dentro de `enOperacion(meta, pasos, hacer)` con sus pasos anotados (`{ escribir }` o `{ desde, hasta }`), como `retirar`, el `PATCH` o `repasar` (ADR 0018);
  - las peticiones que escriben ya van en cola; una que espere a internet se deja fuera, como «Traer datos de la página».
- **Pruebas que reinician el servidor:** `s.reiniciar(opciones, entre)` de `pruebas/ayuda.mjs`. `entre` corre con el servidor cerrado, por ejemplo para dejar una operación a medias. `fallarAlEscribir` en las opciones simula un error al escribir o mover un archivo.
- **Fechas en pantalla:** lo que el usuario ve como día y hora es local (`hora()` en `web/app.js`, `fechaLocal()` en `web/hoy.js`). `dia()` corta el texto ISO: sirve para mostrar las fechas de origen guardadas, no para comparar con «hoy».
- **Commits:** un commit por historia (G-05 y G-06 fueron uno, porque comparten el diario), con autor G3A y el correo vacío, configurado solo en el repositorio local (ya está así).
- **«Hecho»** según el backlog:
  - pruebas automáticas en `pruebas/`, sobre carpetas temporales;
  - lo que cambia en pantalla se verifica en Edge con `node pruebas/interfaz/preparar.mjs`, el servidor sobre la copia en el puerto 4188, `por-fuera.mjs` (desde G-24 queda abierto como «otro editor» y se cierra solo al detener el servidor) y playwright-cli, con una copia nueva en cada corrida completa y al menos dos corridas con el código final. Si playwright-cli se cuelga sin dar resultados (pasó una vez), se anota y se corre de nuevo sobre otra copia;
  - un paso nuevo de `verificar.js` espera con `aviso`, `detalleListo` o `hasta`, nunca con `waitForTimeout` (ver `pruebas/interfaz/LEEME.md`);
  - un ADR nuevo o ampliado si cambia una decisión de arquitectura;
  - al cerrar, se actualizan el plan, el backlog y `pruebas/interfaz/LEEME.md` con las cifras.

## Riesgos y dudas abiertas

- **La interfaz se verificó con script, no con uso real.** Los PDF se vieron bien en Edge el 2026-12-02, en el vault de ejemplo: uno de 3 páginas incrustado abre en la página pedida (`#page=2`) y «Abrir el PDF en otra pestaña» lo muestra en el visor («1 de 3»). Eran PDF generados con texto simple; falta uno escaneado o pesado, de los que el usuario sube de verdad. La vista de una entrada de la papelera (C-08) el usuario la confirmó en su servidor el 2026-12-02, después de reiniciarlo.
- **Un cambio en `servidor.mjs` exige reiniciar el servidor** (Ctrl+C y `node servidor.mjs`); un cambio en `web/` basta con recargar la página con Ctrl+F5. «Recargar datos» solo vuelve a leer `datos/`, no el código.
- **Cambios hechos por fuera (G-24):** se ven solos los de `recursos/`; los de `_metacampos.json`, `_vistas.json`, la papelera y los adjuntos siguen pidiendo «Recargar datos». `fs.watch` puede no avisar en una carpeta de red o sincronizada (OneDrive): para eso queda «Recargar datos». Falta probarlo con un editor real ([ADR 0020](adr/0020-cambios-hechos-por-fuera.md)).
- **Las notas ahora se interpretan como Markdown.** Las notas importadas de Teams no se escribieron pensando en eso: alguna puede verse distinta (por ejemplo, una línea que empieza por `- ` o `1. ` pasa a ser lista). El texto guardado no cambia; solo cómo se muestra.
- **El intérprete de Markdown es propio y parcial:** no hay tablas, y las imágenes de otros sitios se muestran como enlace.
- **«Deshacer» es estricto desde G-06:** sobrevive al reinicio y cubre editar, anidar, mover, eliminar, unir y restaurar, pero se niega si un archivo de la operación cambió después. Para deshacer algo viejo hay que deshacer antes lo posterior que tocó esos archivos. No cubre relaciones con tipo, evidencia, ni descartar, elegir o reabrir en Futuros. El historial guarda el texto completo de lo que toca: eliminar un tema enorme ocupa del orden de un megabyte, y se guardan 50 operaciones ([ADR 0018](adr/0018-diario-de-operaciones.md)).
- **El servidor ahora sale a internet** cuando se pulsa «Traer datos de la página». No consulta direcciones internas: desde G-07 valida también cada IP a la que resuelve el nombre y conecta a la IP validada ([ADR 0010](adr/0010-papelera-creacion-y-subidas-desde-la-interfaz.md)). La petición usa HTTP/1.1 sin compresión; si algún sitio deja de dar su vista previa por eso, se ve como un error en el formulario.
- **Sin sincronización:** lo nuevo que se envíe al chat de Teams no entra hasta registrar otra aplicación.
- **Cambios a medias, resuelto en G-05:** anidar, mover, eliminar, unir, restaurar desde la papelera y crear una consecuencia se anotan antes de escribir. Si fallan o el proceso se corta, se revierten, en el momento o al arrancar. Lo único sin probar es un corte de luz real.
- **La lista de un tema grande trae lo de todos sus subtemas** («Pruebas» muestra 225). Mitigado el 2026-12-02 con las fichas «En:» (lo directo y cada subtema con su cantidad) además del filtro por tipo; falta ver con el uso si con eso basta o si conviene agrupar la lista por subtema.
- **Futuros se probó con decisiones de ejemplo.** Falta ver con el uso si los criterios por defecto de cada tipo sirven y si el mapa se lee bien con muchas ramas: crece hacia la derecha y se desplaza dentro de su recuadro.
- **Sin framework puede no alcanzar para lo que viene:** el árbol de Futuros y el grafo se hicieron a mano ([ADR 0002](adr/0002-sin-framework-ni-dependencias.md), [ADR 0016](adr/0016-telarana-grafo-a-mano.md)). La disposición radial del grafo no evita todos los cruces: si con el uso se lee mal un vecindario grande, se reabre la D-03.
- **El buscador tiene sintaxis desde G-20.** `nombre:valor` filtra solo si el nombre es un metacampo que existe; si no, se busca como texto. Un nombre con espacios no se puede filtrar. Las vistas guardadas no tienen papelera ni «Deshacer»: eliminar una pide confirmación y no toca los recursos ([ADR 0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md)).
- **Las sugerencias comparan palabras, no significados:** no encuentran sinónimos ni traducciones, y una etapa o un recurso con un título genérico traen sugerencias flojas. Los temas sugeridos (G-25) aciertan el primero en el 59 % de los casos medidos; cuando la única palabra en común es «pruebas», las 3 sugerencias pueden ser temas de pruebas parecidos ([ADR 0021](adr/0021-temas-sugeridos-por-reglas.md)). Lo ocultado con «No sirve» vuelve al recargar la página.
- **Decisiones pendientes del usuario:** si usará la aplicación en más de un computador, y las de la versión 2 (D-07 a D-10).
- **`datos/` está fuera de git (D-05):** sus únicas copias son las de `respaldos/`. Desde G-04, los scripts que escriben las hacen solos; lo que se cambia desde la interfaz no se respalda, solo va a la papelera al eliminar.
