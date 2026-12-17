# Plan de Telaraña de recursos

Actualizado el 2026-12-04. Las decisiones detrás de este plan están en [`adr/`](adr/README.md) y los mockups en el [lienzo de diseño](https://claude.ai/artifact/PacN52LzqT4ZNxDMSmQw3J).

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
| **V2** · Que el conocimiento evolucione | Proteger lo construido, links y relaciones con tipo, captura, tiempo y repaso, pulir y explorar | 45 historias en el bloque G del [backlog](backlog.md), definidas el 2026-12-02 (G-43 y G-44 se sumaron el 2026-12-03, y G-45, el despliegue con docker compose, el 2026-12-04). Las decisiones abiertas se tomaron el 2026-12-03 ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)). Hechas 57 (G-51 a G-61, G-63, el piloto G-48 y G-03, la integración continua, incluidos); G-14, G-42, G-49 y G-50 descartadas; G-38 (uso con material real) avanzó el 2026-12-17 y le falta un PDF escaneado o largo. De G-38 salió G12, el segundo cerebro (G-59 a G-61 y G-63, hechas, y G-62, el piloto, [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md)). El 2026-12-04 se sumó G8, el arnés del agente en el vault de ejemplo (G-46 a G-50, [ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md)), y G9: los cuatro ajustes que pidió el usuario al revisar las decisiones tomadas sin preguntar (G-51 a G-54, hechos). El piloto del arnés (G-48, con G-55 a G-57) cerró el 2026-12-07 sin cumplir su criterio, y G-49 y G-50 se descartaron. Cómo seguir: «Para continuar en una nueva sesión» |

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

Desde G-45 ([ADR 0029](adr/0029-despliegue-con-docker-compose.md)), el servidor y Ollama corren en `docker compose`: la misma imagen dos veces, `telarana-mio` sobre `datos/` en el 4173 y `telarana-ejemplo` sobre el vault de ejemplo en el 4174, con los puertos publicados solo en `127.0.0.1` y las carpetas montadas desde el disco. Sin Docker, el servidor arranca igual con `node servidor.mjs`.

```mermaid
flowchart LR
    U["Usuario"]:::persona
    subgraph local["Telaraña · computador del usuario"]
        WEB["Interfaz web<br/>HTML, CSS y JS nativos"]:::spa
        subgraph dc["docker compose · proyecto telarana"]
            SRV["Servidor local<br/>Node, sin dependencias · telarana-mio 127.0.0.1:4173<br/>(telarana-ejemplo, el mismo en el 4174)"]:::cont
            OL["Ollama · servicio ollama<br/>embeddinggemma y qwen3-vl"]:::ext
        end
        SCR["Scripts de línea de comandos<br/>extraer, enriquecer, unir, clasificar"]:::cont
        MD[("Carpeta datos/<br/>Markdown + YAML, imágenes<br/>montada en /datos")]:::cont
        ED["Otro editor<br/>VS Code, Bloc de notas"]:::ext
    end
    G["Microsoft Graph<br/>(sincronización desactivada)"]:::ext
    P["Sitios web de los links"]:::ext

    U -->|navegador| WEB
    P -.->|"marcador del navegador · abre /capturar"| WEB
    U -->|ejecuta| SCR
    WEB -->|"REST / JSON + cabecera propia"| SRV
    SRV -->|"lee y escribe archivos · fs.watch + sondeo (G-45)"| MD
    ED -->|edita .md desde Windows| MD
    SRV -.->|"POST /api/embed · solo con TELARANA_SEMANTICA=1"| OL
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
| `web/` | Interfaz: `index.html`, `app.js`, `estilos.css`, `markdown.js` (intérprete de Markdown e incrustaciones), `futuros.js` (reglas de decisiones, relaciones, caminos y sugerencias) y `metacampos.js` (tipos de metacampos y consultas del buscador, G-20). Esos tres no usan DOM y también los usa el servidor. Además, `trazabilidad.js` y `grafo.js` (reglas de «Huecos» y de la telaraña), `tipos.js` (el nombre en pantalla de cada tipo, G-21), `plantillas.js` (G-28), `captura.js` (el marcador del navegador, G-22) y `capturar.html` con `capturar.js`, la ventana que abre ese marcador |
| `extraer.mjs` | Importa el chat de Teams (`--crudo` guarda los mensajes originales). Lee el tenant y la aplicación de Entra ID de `TELARANA_TENANT` y `TELARANA_CLIENT_ID` |
| `enriquecer.mjs` | Trae la vista previa de los links (`--reintentar`, `--prueba <url>`) |
| `unir.mjs` | Une duplicados y mensajes citados (`--aplicar`) |
| `clasificar.mjs` | Clasifica la Bandeja por temas (`--aplicar`, `--muestra`) |
| `semantica.mjs` | La búsqueda por significado, apagada por defecto (G-41): pide los vectores a un Ollama local, los guarda en `_semantica.json` y busca por parecido ([ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md)). Desde G-44, un modelo de visión del mismo Ollama describe las imágenes y la descripción entra a la búsqueda ([ADR 0028](adr/0028-imagenes-descritas-por-un-modelo-de-vision.md)) |
| `arnes.mjs` | El arnés del agente (G-47, [ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md)): el hook `SessionStart` carga «08 · Arnés» del vault de ejemplo como contexto y proyecta sus skills; con `--stop`, el hook `Stop` anota en `.ia/captura` cuántas pruebas pasan. Los hooks están en `.claude/settings.local.json`, fuera de git |
| `.github/workflows/pruebas.yml` y `scripts/reportero-github.mjs` | La integración continua: `node --test` en GitHub Actions con cada push, en Linux y Windows, y un reportero que marca el commit con el nombre de cada prueba que falla (G-03) |
| `scripts/metricas-arnes.mjs` | Los números de una sesión del agente (fallas, permisos, vueltas, minutos, tokens, pruebas verdes), desde la captura y el transcript; `--crear` los guarda como corrida en el vault (G-47) |
| `bibliotecario.mjs` | El bibliotecario de un vault (G-59, [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md)): entrega a un agente las reglas del vault (los apuntes del tema «Bibliotecario») y su índice, con cada tema en una línea; `tema` lista lo que hay en uno. Los dos solo leen, sin el servidor. `guardar` (G-60) deja una respuesta como apunte del tema «Salidas», por la API del servidor que tiene abierta la carpeta, y se niega si el texto no enlaza ningún recurso. Desde G-61 el contexto termina con los huecos del vault, de mayor a menor. Sin el tema «Bibliotecario» no entrega nada del contenido ni guarda |
| `salud.mjs` | La salud de una carpeta de datos (G-43): referencias rotas, valores de metacampos casi iguales o fuera de su tipo, temas sin descripción, lo abierto sin fecha de revisión y, desde G-61, las salidas del bibliotecario sin fuente. Solo lee; `node salud.mjs [carpeta]` sale con 1 si encuentra algo |
| `web/tema.js` | Pone el tema elegido en «Ajustes» (G-54) antes de pintar; lo cargan `index.html` y `capturar.html` |
| `Dockerfile`, `.dockerignore`, `docker-compose.yml` | El despliegue (G-45, [ADR 0029](adr/0029-despliegue-con-docker-compose.md)): la imagen `telarana:local` con solo el código, y tres servicios: `telarana-mio` (4173), `telarana-ejemplo` (4174) y `ollama`. `pruebas/docker.test.mjs` revisa que los puertos queden en `127.0.0.1`, que el de afuera sea el de adentro y que los montajes no creen la carpeta |
| `cerrojo.mjs` | Un solo servidor por carpeta de datos (G-45): `_servidor.lock` con un contador de latidos. Sirve también entre Windows y un contenedor. Desde G-60 lleva el puerto del servidor, para que `bibliotecario.mjs guardar` lo encuentre |
| `scripts/` | `levantar.cmd` levanta el compose con doble clic (`-Detener` lo baja). `compactar-docker.cmd` devuelve a la unidad el espacio libre del disco de Docker Desktop |
| `operaciones.mjs` | El diario de operaciones del servidor (G-05, G-06): anota antes de escribir lo que hará una operación de varios archivos, la revierte al arrancar si quedó a medias y guarda el historial con el que funciona «Deshacer» ([ADR 0018](adr/0018-diario-de-operaciones.md)) |
| `respaldo.mjs` | Desde G-55 ([ADR 0031](adr/0031-respaldo-automatico-de-la-interfaz.md)), también el servidor: una copia al día de lo que se cambia desde la interfaz, si algo cambió, con las últimas 14 en `respaldos/interfaz-<fecha>/`; `node respaldo.mjs --restaurar <respaldo> --en <carpeta nueva>` la copia aparte para revisarla. Lo usan `unir`, `clasificar` y `enriquecer`: copia `recursos/` e `imagenes/` a `respaldos/<script>-<fecha>/` antes de escribir y se detiene si la copia falla (G-04). `TELARANA_RESPALDOS` cambia la carpeta |
| `package.json` | Sin dependencias: declara que los `.js` son módulos ES y los comandos `npm start` y `npm test` |
| `.gitignore`, `.gitattributes` | Lo que no entra al repositorio (`datos/`, `respaldos/`, `.playwright-cli/` y cualquier `_operaciones/`, `entrada/`, `_entrada-procesada/` o `_semantica.json`, también los del vault) y finales de línea LF, con PDF e imágenes como binarios |
| `datos/` | `recursos/`, `imagenes/`, `archivos/` (PDF subidos), `_crudo/`, `_papelera/`, `_sincronizacion.json`, desde G-20 `_metacampos.json` (tipos) y `_vistas.json` (vistas guardadas), desde G-05 `_operaciones/` (anotaciones en curso e historial de las últimas 50 operaciones), desde G-23 `entrada/` y `_entrada-procesada/`, desde G-41 `_semantica.json` (caché de vectores, solo con la búsqueda por significado encendida) y desde G-51 `_ajustes.json` (si la búsqueda por significado está encendida). Se crean al usarlos |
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

- **Servidor, scripts, intérprete de Markdown y reglas de Futuros:** `node --test` en la raíz del proyecto. Son 400 pruebas, no instalan nada y usan carpetas temporales, nunca `datos/`; solo `pruebas/salud.test.mjs` lee el vault de ejemplo, sin escribirlo, y exige que salga sano (G-43). `pruebas/ejemplo.test.mjs` genera un vault de demostración completo con la API y revisa que cada ADR sea una decisión elegida y que ninguna incrustación quede rota (G-02). También comprueba que el script no puede escribir sobre el vault vivo (G-12).
- **En GitHub (G-03):** `.github/workflows/pruebas.yml` corre las mismas pruebas con cada push, en Linux y Windows, sin instalar nada. `scripts/reportero-github.mjs` marca el commit en rojo con el nombre de cada prueba que falla ([ADR 0033](adr/0033-integracion-continua-con-github-actions.md)).
- **Interfaz:** `node pruebas/interfaz/preparar.mjs` copia los datos y da los pasos para correr 310 comprobaciones en Edge con playwright-cli ([detalle](../pruebas/interfaz/LEEME.md)). Última corrida: 2026-12-17, dos corridas sobre copias nuevas, 310 de 310 en las dos. La búsqueda por significado encendida (G-41 y G-51) se verifica aparte con `significado.js` y un Ollama de prueba: 20 de 20 en dos corridas. Con G-05 y G-06, una corrida se colgó dentro de playwright-cli sin dar resultados, sin causa identificada. Desde G-09 ninguna comprobación espera un tiempo fijo. La copia lleva datos de prueba agregados (relleno en la Bandeja, un tema con recursos «por cercanía», una imagen en la papelera y una operación a medias que el servidor debe revertir al arrancar), así no depende de cómo estén los datos reales.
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
- **Nuevo recurso:** link (avisa si la dirección ya existe y puede traer el título y la descripción de la página), apunte, e imagen o PDF eligiendo, arrastrando o pegando el archivo. Se guarda en el tema abierto o en la Bandeja. Un apunte puede partir de una plantilla: las plantillas son apuntes del tema «Plantillas», y si no hay se ofrecen las de ejemplo (ADR, historia, tarea y retrospectiva) (G-28). En pantalla el tipo `nota` se llama «apunte» y el tipo `texto` (lo de Teams), «mensaje»; «Notas» es siempre el cuerpo (G-21).
- **Marcador del navegador:** desde la Bandeja (o Ctrl+K) se arrastra «Guardar en Telaraña» a la barra de favoritos. En cualquier página abre una ventana de la aplicación con el título y la dirección; nada se guarda hasta pulsar «Guardar», y va a la Bandeja. Si la dirección ya existe lo dice y lleva al recurso (G-22, [ADR 0008](adr/0008-seguridad-del-servidor-local.md) ampliado).
- **Búsqueda por significado (experimento):** apagada por defecto. Encendida (`TELARANA_SEMANTICA=1`, con Ollama y `embeddinggemma` en el mismo computador; otro modelo con `TELARANA_MODELO`), al buscar aparece «Por significado», que trae lo más parecido aunque no comparta palabras (G-41, [ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md)).
- **Detalle:** título editable, link, imagen o PDF, vista previa de la página, padres, cómo lo clasificó el programa, metacampos libres y notas. Al pie, la ruta del archivo en la carpeta de datos abierta (`datos/` o la del vault de ejemplo). Queda fijo al desplazar la lista.
- **Notas en Markdown:** se ven interpretadas (títulos, listas, citas, código, negrita, cursiva y links); «Editar notas» abre el cuadro de texto.
- **Incrustaciones:** al escribir `![[` se elige un recurso y, si se quiere, una sección o un bloque; lo incrustado se ve en su lugar, de solo lectura, con «Abrir el original». Imágenes con medida y PDF con página y alto. Si el destino no existe o es circular, se ve un aviso. El detalle lista «Incrusta a» e «Incrustado en».
- **Links entre recursos:** al escribir `[[` (sin `!`) se elige un recurso y queda un link en línea con su título actual, que abre su detalle sin incrustarlo. Si el destino no existe, el link se ve como aviso. El detalle lista «Menciona a» y «Mencionado en» (G-16).
- **Relaciones con tipo:** desde el detalle de cualquier recurso se lo relaciona con otro como «Implementa a», «Depende de», «Reemplaza a», «Contradice a» o «Relacionado con». El otro recurso la muestra en sentido contrario («Implementado por», «Necesario para»…), y se quita desde cualquiera de los dos (G-17, [ADR 0014](adr/0014-relaciones-con-tipo-entre-recursos.md)).
- **Huecos y trazabilidad:** la entrada «Huecos» del árbol lista, por reglas que la vista explica, las historias sin tareas, los ADR sin evidencia, las tareas hechas sin prueba y, desde G-61, las salidas del bibliotecario sin fuente. El detalle de una historia muestra sus tareas, las pruebas que la cubren y los ADR de los que depende. Para conectar una prueba está la relación «Verifica a». Nada se guarda: al conectar lo que faltaba, el caso desaparece (G-18, [ADR 0015](adr/0015-trazabilidad-por-reglas.md)).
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

La única decisión abierta de la primera versión (D-05) se tomó el 2026-12-02: `datos/` queda fuera de git. Las de la versión 2 (D-04, D-07 a D-10, el modelo de G-41 y el remoto de G-03) se tomaron el 2026-12-03 ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)); ver «Versión 2».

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
| G7 · Uso real y exploración | Material real, métricas, exportar, búsqueda por significado, celular, salud del vault, imágenes por su contenido | G-38 a G-44 | — |

El 2026-12-02 el usuario decidió dejar `datos/` fuera de git (D-05) y que el vault sea vivo (D-06), y se hizo G-01. El proyecto ya está en un repositorio git local, todavía sin remoto. También se hizo G-02, la prueba que genera el vault; en su primera corrida encontró una incrustación rota en el vault. Después se hizo G-12: `crear-ejemplo.mjs` ya no puede escribir sobre el vault vivo. De G-13 se hizo la parte que no depende de decisiones: los ADR del vault usan los números de `docs/adr/`. El resto de G-13 y G-14 esperan la D-07. Con G-08, las reglas de `clasificar.mjs` y las funciones de `unir.mjs` tienen pruebas propias, y en el vault vivo «Huecos» bajó a 1 caso real (la «Prueba de acceso a Graph», que fue manual). Después se hicieron G-09 (`verificar.js` espera el dato y no el aviso anterior: cinco corridas seguidas sin fallas), G-10 (el `README.md` de entrada), G-07 (el filtro de direcciones internas por la IP resuelta) G-20 (metacampos con tipo, filtros por metacampo en el buscador y vistas guardadas, [ADR 0017](adr/0017-metacampos-con-tipo-y-vistas-guardadas.md)), y G-05 y G-06 (un diario de operaciones: lo que se corta a mitad se revierte al arrancar y «Deshacer» sobrevive al reinicio, [ADR 0018](adr/0018-diario-de-operaciones.md)).

### Para continuar en una nueva sesión

Estado al 2026-12-17. El historial está en `git log --oneline`; el último commit es el de G-63, que también pone al día este plan. **Cada push corre las pruebas en GitHub Actions**, en Linux y Windows (G-03, [ADR 0033](adr/0033-integracion-continua-con-github-actions.md)). **El código está en GitHub**, público (`G3A/resources-telarana`), y **`datos/` tiene su propio repositorio privado** (`G3A/telarana-datos`): se guarda a mano con `scripts\guardar-datos.cmd` (G-58, [ADR 0032](adr/0032-datos-en-un-repositorio-privado-aparte.md)). Los worktrees de G-55, G-56 y G-57 se borraron. El árbol de trabajo queda limpio, en `main`. **Los servidores ya no se abren en consolas:** corren en Docker (`scripts\levantar.cmd`), `telarana-mio` en el 4173 y `telarana-ejemplo` en el 4174. Docker todavía no lo ha probado el usuario.

**El piloto G-48 terminó y no cumplió su criterio de éxito: cero de tres** ([ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md), ampliación del 2026-12-07). G-49 y G-50 se descartaron con la decisión «¿Seguir con G-49 y G-50 después del piloto del arnés?» en Futuros del vault de ejemplo. Después se leyó el código de `google-research/harness2`: el piloto no reprodujo el método (los candidatos no salieron de la trayectoria de la referencia y no se compuso ni se corrió un arnés nuevo), así que el «cero de tres» evalúa la adaptación, no Harness². Por eso se repitió con el método real (27 subagentes, unos 3,3 millones de tokens). Tampoco cumplió: la compuesta ganó en una de tres historias y en G-56 pasó menos pruebas ocultas que la base. Lo único que se repitió en las tres fue la regla de no editar con heredoc. El juez (las pruebas ocultas premian los nombres y los textos de la integración real) es lo que habría que cambiar para medirlo mejor. El detalle está en el ADR 0030. Los números de cada historia están en el backlog. Del arnés no queda nada por construir. G-03 se hizo el 2026-12-17.

**G-38 avanzó el 2026-12-17 con material real del usuario** (la plantilla «Segundo cerebro con Claude Code», un PDF en `material/`, fuera de git). La decisión real con muchas ramas es el [ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md), que está en Futuros del vault de ejemplo: los vaults son el segundo cerebro y Claude Code hace de bibliotecario sobre ellos. Dos fallas quedaron en la deuda del backlog: el futuro elegido no cabe en el mapa y un PDF incrustado no se lee en el panel de detalle. A G-38 le falta un PDF escaneado o de muchas páginas. **Sigue el bloque G12.** G-59 está hecha: `node bibliotecario.mjs <carpeta>` entrega las reglas y el índice de un vault, y el de ejemplo ya tiene su tema «09 · Bibliotecario». G-60 también: `node bibliotecario.mjs guardar` deja una respuesta en «Salidas» por la API, y se niega sin fuentes o sin servidor. **Los servidores abiertos antes de G-60 hay que reiniciarlos** (`scripts\levantar.cmd`): el puerto se anota en `_servidor.lock` al arrancar. G-61 también: una salida sin fuente es un hallazgo de `salud.mjs` y un caso de «Huecos», y el bibliotecario recibe los huecos del vault. **El piloto (G-62) se hizo en el vault de ejemplo:** tres salidas guardadas en «10 · Salidas» (una síntesis, los patrones de trabajo y una revisión de salud) y el apunte «Cómo usar el bibliotecario». La revisión de salud encontró tres contradicciones que `salud.mjs` no ve; están en el backlog, en G-62, sin corregir. Faltan los criterios 2 y 3 de G-62: repetirlo sobre `datos/`. **Las dos subdecisiones las eligió el usuario el 2026-12-17:** el bibliotecario escribe en `datos/` solo por la API, y lee solo los temas que el usuario elija (G-63, hecha: se enlazan en la descripción del tema «Bibliotecario»). Falta que el usuario cree ese tema en `datos/` con sus temas. Las dos subdecisiones de Futuros («¿El bibliotecario escribe en datos/ real?» y «¿Puede salir de tu computador el contenido de datos/?») quedaron elegidas el 2026-12-17.

**Cómo se corre una historia con el paso contrastivo**, si se quiere usar a mano en una historia grande (los scripts de cada historia eran de un solo uso y no quedaron):
1. Arrancar el servidor del vault **con el respaldo apagado**: `$env:TELARANA_DATOS="ejemplos\proyecto-desde-cero"; $env:TELARANA_PUERTO="4174"; $env:TELARANA_RESPALDOS_INTERFAZ="0"; node servidor.mjs` (si Docker está arriba, ya lo está en el 4174).
2. En Futuros, por la API: la decisión «Arnés para G-xx · ¿Qué cambiar?» (clase `tecnica`, criterios Pruebas verdes, Fallas, Vueltas, Minutos y Tokens, en «08 · Arnés») y tres opciones con su `alcance`: referencia (el arnés base), invariante (las tres reglas de G-55: pruebas primero en rojo, nada de heredoc con barras, `fetch` y no `curl`) y dominio (un mapa del código que toca la historia, con funciones y líneas aproximadas, como el de G-57).
3. Tres subagentes con el mismo modelo, cada uno en su worktree (`isolation: "worktree"`), con el mismo pedido: el texto de `node arnes.mjs` más lo de su opción, la historia del backlog y las condiciones (sin navegador, sin tocar `datos/`, `ejemplos/`, `docs/plan.md`, `docs/backlog.md` ni `LEEME.md`, sin los puertos 4173, 4174 y 4188, un commit, y el tope de 1,5 millones de tokens).
4. Medir cada uno con `scripts/metricas-arnes.mjs agent-<id>` y `TELARANA_TRANSCRIPTS` apuntando a `~/.claude/projects/<proyecto>/<sesión>/subagents` (cuenta las corridas de `node --test` por Bash y por PowerShell). Correr `node --test` en cada worktree, y crear una corrida por variante en «08 · Arnés / Corridas», con solo números y el id.
5. Un revisor que no sepa qué variante es cada una compara los tres diffs, con nombres A, B y C mezclados, contra la historia y la definición de «hecho».
6. En Futuros: la evidencia de cada opción a su corrida (a favor la elegida), una consecuencia por opción, el descarte de las otras dos con su motivo y la elección. Commit del vault.
7. Integrar la elegida con `git merge --squash`, aplicar lo que pidió el revisor y tomar lo bueno de las otras. Después, `node --test`, dos corridas de `verificar.js` y la documentación, y un commit de la historia. Los pasos de `verificar.js` que vienen de una variante nunca se corrieron: hay que correrlos antes de darlos por buenos (en G-56, uno buscaba un botón con otro nombre; en G-57, uno abría otro recurso que salía primero en la búsqueda, y la tabla ancha ensanchaba la página a 420 px).

**Para arrancar una sesión nueva**, basta con pedir:

> Lee la sección "Para continuar en una nueva sesión" de `docs/plan.md`. Pregúntame cómo me fue con lo pendiente del usuario (Docker con `scripts\levantar.cmd`, el respaldo automático de G-55 en `respaldos/`, «Deshacer» en Futuros de G-56, las tablas de G-57, el marcador y los ajustes), anota en el backlog lo que falló y arréglalo. Mira si la última corrida de «Pruebas» en GitHub Actions quedó en verde. Pregúntame si ya creé el tema «Bibliotecario» en `datos/` y con qué temas, y sigue con el piloto de G-62 sobre `datos/`.

El detalle de cada historia está en el [backlog](backlog.md) y las decisiones, en [`adr/`](adr/README.md).

**Cifras:** 400 pruebas con `node --test`, todas pasan, en Windows y en Linux. Pruebas que fallaron alguna vez sin repetirse: en G-56, una que no se alcanzó a identificar; en G-57, la de G-23 «lo que ya estaba en la entrada se trae al arrancar» (`pruebas/entrada.test.mjs`, 1 de 4 seguidas, en un worktree), que la integración continua nombró y se corrigió en G-03 (era una carrera de la prueba). Si vuelve a fallar alguna, la anotación de GitHub dice cuál es. `node salud.mjs ejemplos/proyecto-desde-cero` no encuentra nada (349 recursos). 310 de 310 comprobaciones en Edge con `pruebas/interfaz/verificar.js` (última corrida: 2026-12-17, con G-61; la anterior, del 2026-12-07 con G-57, dio 307 de 307; C-06.7 falló en una corrida intermedia, la segunda vez después de G-56) y 20 de 20 con `significado.js`, cada una en dos corridas sobre copias nuevas. En el vault vivo, «Huecos» muestra 1 caso real: la «Prueba de acceso a Graph», que fue un experimento manual.

**Hechas en la versión 2:** G-01, G-02, G-04 a G-13, G-15 a G-37, G-39 a G-41, G-43 a G-48, G-51 a G-61 y G-63, y G-03 (G-48, sin cumplir su criterio). Descartadas: G-14, G-42, G-49 y G-50. Pendientes: G-38 (falta un PDF escaneado o largo) y G-62 (hecho el piloto en el vault de ejemplo; en `datos/` espera que el usuario cree el tema «Bibliotecario»).

**Hecho en las sesiones del 2026-12-04 (tarde) y del 2026-12-07:** el usuario revisó una por una las 18 decisiones tomadas sin preguntar (G-20 a G-43). Confirmó 14 y pidió cambiar 4, que se hicieron:

| Historia | Qué cambió | ADR |
|---|---|---|
| G-51 | La búsqueda por significado se enciende y se apaga en «Ajustes» (botón nuevo de la barra) o en la paleta, sin reiniciar; la elección queda en `<datos>/_ajustes.json` | [0027 ampliado](adr/0027-busqueda-por-significado-con-ollama.md) |
| G-52 | La página pregunta por los cambios hechos por fuera cada 10 s (antes, 1,5 s), y además al volver a ella | [0020](adr/0020-cambios-hechos-por-fuera.md) |
| G-53 | La ronda «Ordenar de a uno» sobrevive a recargar la página | — |
| G-54 | «Ajustes» elige el tema: «Como el sistema», «Claro» u «Oscuro» | [0025](adr/0025-sistema-de-diseno-y-modo-oscuro.md) |

Después se hizo **G-47**: `arnes.mjs` carga el arnés al empezar cada sesión y anota las pruebas al terminar cada turno, con los hooks en `.claude/settings.local.json` (decisión del usuario); `scripts/metricas-arnes.mjs` dejó las 7 sesiones anteriores como corridas de línea base. Antes, **G-46**: el tema «08 · Arnés» del vault, con su arnés base, la biblioteca (tres lecciones pospuestas) y las plantillas, sin código nuevo. También se marcó como archivada la pantalla 3 (Telaraña) del lienzo de diseño. Docker y el marcador quedaron sin probar por el usuario.

**Piloto del arnés (G-48), primera historia: G-55.** Tres subagentes con el mismo modelo construyeron el respaldo automático, cada uno con un arnés distinto. Un revisor que no sabía cuál era cuál eligió el del arnés de dominio (el mapa del código). Ese se integró, con lo mejor de los otros dos y los arreglos del revisor ([ADR 0031](adr/0031-respaldo-automatico-de-la-interfaz.md)). Dominio mejoró fallas, minutos y, por poco, tokens, pero dejó 2 pruebas verdes menos: al pie de la letra no cumple el criterio de éxito del piloto. Los números están en el backlog y la decisión, en Futuros del vault.

**Piloto, segunda historia: G-56.** «Deshacer» ahora cubre relaciones, evidencia, descartar, reabrir y elegir en Futuros ([ADR 0018](adr/0018-diario-de-operaciones.md)). Ganó en la revisión ciega la variante **invariante**, la única que no deja Futuros incoherente al deshacer, aunque fue la peor en fallas, vueltas y minutos. Tampoco cumple el criterio de éxito. Van dos de tres sin cumplirlo, y cada vez ganó un arnés distinto (dominio en G-55 e invariante en G-56).

**Piloto, tercera historia: G-57, y cierre.** Las notas muestran tablas con barras ([ADR 0011 ampliado](adr/0011-incrustaciones-y-markdown-propio.md)): con texto en línea en las celdas, alineación, `\|`, la tabla mal formada como texto, incrustable como bloque o en una sección, y a 420 px desplazándose dentro de su recuadro. Ganó de nuevo **dominio**, la única que cumplía los ocho criterios. Mejoró fallas, minutos y tokens, y empeoró pruebas verdes y vueltas, así que tampoco cumple. **G-48 cerró con cero de tres**, y G-49 y G-50 se descartaron con una decisión en Futuros ([ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md), ampliación del 2026-12-07). En la misma sesión, `metricas-arnes.mjs` aprendió a contar las corridas de `node --test` hechas por PowerShell.

**Hecho en la sesión anterior (2026-12-04, en la mañana):**

| Historia | Qué agregó | ADR | Commit |
|---|---|---|---|
| G-45 | `Dockerfile` y `docker-compose.yml`: tu vault en el 4173 y el de ejemplo en el 4174, publicados solo en `127.0.0.1`, con Ollama compartido. Sondeo para ver lo editado desde Windows, cerrojo por carpeta, carpeta exigida, Ollama del compose aceptado como local y `scripts\levantar.cmd` | [0029](adr/0029-despliegue-con-docker-compose.md) | el de G-45 |
| G8 (decisión) | Propuesta basada en el paper *Harness²* (arXiv:2610.14224) y la decisión, tomada en Futuros del vault de ejemplo: el arnés del agente vive en el vault con la forma de cualquier otro dato (homoiconicidad). Enmienda la D-07. Historias G-46 a G-50 en el backlog; sin código todavía | [0030](adr/0030-arnes-homoiconico-en-el-vault.md) | `c13d306` |

**Hecho en la sesión del 2026-12-03:**

| Historia | Qué agregó | ADR | Commit |
|---|---|---|---|
| — | Las decisiones D-04, D-07 a D-10, el modelo de G-41 y el remoto de G-03, preguntadas en una ronda. G-13 se cerró con su criterio 1; G-14 y G-42 se descartaron | [0026](adr/0026-decisiones-abiertas-de-la-version-2.md) | `2b82479` |
| G-21 | El tipo `nota` se llama «apunte» y `texto`, «mensaje»; «Notas» queda para el cuerpo. Los archivos no cambian | [0026](adr/0026-decisiones-abiertas-de-la-version-2.md), [0010](adr/0010-papelera-creacion-y-subidas-desde-la-interfaz.md) | `02eb4e3` |
| G-22 | Marcador «Guardar en Telaraña»: abre la ventana `/capturar`, que guarda en la Bandeja solo al pulsar «Guardar»; avisa si la dirección existe y lleva a ella (`/?abrir=<id>`) | [0008 ampliado](adr/0008-seguridad-del-servidor-local.md) | `d8712e6` |
| G-28 | Plantillas de cuerpo: apuntes del tema «Plantillas»; «Plantilla» en «Nuevo apunte»; las cuatro de ejemplo a un clic | [0026](adr/0026-decisiones-abiertas-de-la-version-2.md) | `91de765` |
| G-41 | Búsqueda por significado con `qwen3-embedding:0.6b` en un Ollama local, apagada por defecto; ficha «Por significado» en el buscador | [0027](adr/0027-busqueda-por-significado-con-ollama.md) | `3b71214` |
| G-43 | `salud.mjs` y su prueba; el vault de ejemplo, al día y sano: iteración 3 cerrada, iteración 4 con HU-08 a HU-12 y los ADR 0026 y 0027, «Estado y próximos pasos», tareas con «Implementa a», tipos de metacampo y referencias corregidas | — | el de G-43 |

**Pendiente del usuario antes de seguir usando la aplicación:**

- **Ver el respaldo automático de G-55 con tus datos:** al levantar con `scripts\levantar.cmd`, `respaldos/` debe recibir una carpeta `interfaz-<fecha>` (la consola del contenedor dice cuántos archivos copió). Falta medir cuánto tarda con los unos 680 recursos de `datos/`. Para revisar uno sin tocar nada: `node respaldo.mjs --restaurar interfaz-<fecha> --en <carpeta nueva>`.
- **Probar «Deshacer» de G-56:** elegir un camino en una decisión de Futuros y pulsar «Deshacer» en el aviso, o deshacerlo desde «Historial».
- **Probar las tablas de G-57:** pegar una tabla de Markdown en un apunte (por ejemplo, una copiada de GitHub o de un `.md`) y verla en el detalle, en la lista y en un celular o una ventana angosta. En el vault de ejemplo, la decisión «¿Seguir con G-49 y G-50 después del piloto del arnés?» ya tiene una.
- **Al 2026-12-07 (segunda sesión), nada de esta lista se había probado:** Docker, el respaldo de G-55, el marcador y los ajustes siguen pendientes. Los contenedores `telarana-*` estaban detenidos y `respaldos/` no tenía ningún respaldo `interfaz-` de `datos/`.

- **Usar Docker en lugar de las consolas (G-45):** doble clic en `scripts\levantar.cmd` cada vez que cambie el código, y Ctrl+F5 en las páginas abiertas. Hace falta ahora para tomar G-51 a G-54; al 2026-12-04 en la tarde seguía sin probarse. El servidor de consola del 4174 se detuvo el 2026-12-04 para que lo reemplazara el contenedor, y el contenedor suelto `telarana-ollama` se borró: su volumen, con los dos modelos, lo usa ahora el servicio `ollama`. Si abres un `node servidor.mjs` sobre `datos/` con los contenedores andando, se niega a arrancar. Es a propósito.
- **Decisiones de G-45, revisadas con el usuario el 2026-12-04:** lo guardado desde Windows se ve al volver a la página (foco, pestaña o recarga), no mientras se mira; Ollama siempre encendido; búsqueda por significado en los dos vaults; arranque automático con Docker Desktop. Quedan como están, sin preguntar: `node:24-alpine`, `init: true`, el cerrojo de 15 s entre equipos y `TELARANA_OLLAMA_LOCALES`.
- **Probar el marcador de verdad (G-22):** Bandeja → «el marcador «Guardar en Telaraña»» → arrastrarlo a la barra de favoritos de Edge (Ctrl+Mayús+B la muestra) y pulsarlo en una página cualquiera. Se verificó corriendo su código en la página, porque el navegador manejado por script no tiene barra de favoritos. Si el navegador bloquea la ventana emergente, hay que permitirla para esa página.
- **Usar la búsqueda por significado sobre `datos/` (G-41), si se quiere:** el modelo por defecto es `embeddinggemma` y ya está en Docker (`docker start telarana-ollama`, puerto 11436). Se arranca con `$env:TELARANA_SEMANTICA="1"; $env:TELARANA_OLLAMA="http://127.0.0.1:11436"; node servidor.mjs`. Con el vault de ejemplo, de 10 consultas sin palabras en común, el resultado esperado salió entre los 3 primeros en 9 (en el primer puesto, en 8). Indexó 114 recursos en unos 30 a 50 s; con unos 680 recursos, unos 5 minutos la primera vez. Solo se muestra lo que tiene un parecido de 0,22 o más (`TELARANA_MINIMO` lo cambia); si nada alcanza, la lista lo dice. Para comparar otro modelo: `ollama pull` en el contenedor y `TELARANA_MODELO` (tabla en G-41).
- **Leer el vault de ejemplo al día (G-43):** reiniciar el servidor del 4174 no hace falta; basta recargar. Empieza por «Empieza aquí» y «Estado y próximos pasos». Si quieres, corre `node salud.mjs` sobre `datos/` (41 hallazgos, casi todos temas sin descripción).
- **Probar G-24 con un editor real:** abrir un `.md` de `datos/recursos/` en VS Code o el Bloc de notas, guardarlo y ver que la aplicación lo muestra sola. Se verificó con un script que escribe el archivo, no con un editor. Desde G-45 se comprobó también contra el contenedor: escribiendo desde Windows y con `sed -i` dentro del contenedor.
- **Probar los ajustes nuevos (G-51 a G-54):** «Ajustes» en la barra (tema y búsqueda por significado), y recargar en medio de «Ordenar de a uno».
- **Decisiones que se tomaron sin preguntar: revisadas con el usuario el 2026-12-04.** Todas quedan como estaban, salvo G-24, G-26, G-37 y G-41, que cambiaron en G-51 a G-54. Las de G-51 a G-54 también se tomaron sin preguntar: «Ajustes» como botón de la barra, el tema recordado por navegador y la búsqueda por carpeta de datos, la ronda guardada en el navegador y borrada al ir a otro nodo. Lo que se revisó:
  - G-21: las palabras «apunte» y «mensaje»; la telaraña usa A y M.
  - G-22: la ventana se cierra sola 2,5 s después de guardar; el link va siempre a la Bandeja; la descripción sale de la página (`meta description` u `og:description`), sin que el servidor la consulte.
  - G-28: una plantilla es un apunte que cuelga directo de un tema llamado «Plantillas»; con algo escrito, la plantilla va debajo; lo creado no hereda tema ni metacampos.
  - G-41: apagada por defecto y encendida por variable de entorno, no desde la interfaz; hasta 30 resultados; una búsqueda por significado no se guarda como vista; la caché va en `_semantica.json`.
  - G-43: los valores de `estado` del vault de ejemplo (pendiente, en curso, hecha, cerrada, pospuesta, vigente, aprobada); «abierto» es «en curso» o «pendiente»; la revisión de 14 días para lo abierto; el contenido de la iteración 4, las retrospectivas 3 y 4 y la bitácora de las semanas 2 a 10, escritos a partir de lo que ya decía el vault y de esta sesión; en el vault, el ADR 0026 lleva solo la decisión del marcador.
  - De la sesión anterior siguen sin revisar: G-20 (`:` es igualdad entre números; las vistas no tienen papelera), G-29 (lo de Teams cuenta desde su fecha; filtros de 30, 90 y 180 días y 1 año), G-31 («Archivar» solo saca de «Hoy»), G-24 (pregunta cada 1,5 s; solo se vigila `recursos/`), G-25 (sin «No sirve»), G-26 (la ronda se pierde al recargar), G-32, G-39, G-27 (cuáles son los atajos), G-23 (`datos/entrada/`), G-30 (401, 403 y 429 no cuentan como roto), G-37 (sin interruptor de tema oscuro) y G-36 (la pantalla 3 del lienzo dice «pendiente»).

**Siguiente:** que el usuario cree el tema «Bibliotecario» en `datos/` con los temas que elija, y el piloto de G-62 sobre `datos/`.

1. **G12 · El segundo cerebro (ADR 0034):** el piloto de G-62 sobre `datos/`, cuando el usuario cree ahí el tema «Bibliotecario» y enlace en su descripción los temas que el bibliotecario puede leer. G-59, G-60, G-61 y G-63 están hechas, y el piloto en el vault de ejemplo también.
2. **Lo que encontró la revisión de salud del vault de ejemplo** (G-62): corregir «Registro de riesgos» e «Intérprete de Markdown e incrustaciones», y anotar en el ADR 0030 del vault que la G-49 no se construyó.
3. **G-38 · Probar con material real:** falta un PDF escaneado o de muchas páginas, el marcador y, si se quiere, la búsqueda por significado. Se anota lo que falle.
4. **Si la búsqueda por significado sirve:** decidir si se usa también para los temas sugeridos o la evidencia, lo que revisaría el ADR 0007 (otra decisión).

**Reglas de trabajo que deben respetarse:**

- **D-05:** `datos/` queda fuera de git, igual que `respaldos/`, `.playwright-cli/` y cualquier `_operaciones/`, `entrada/`, `_entrada-procesada/` o `_semantica.json` (también los del vault).
- **D-06:** el vault `ejemplos/proyecto-desde-cero` es vivo. Se edita con la API del servidor (puerto 4174) y nunca se regenera; `crear-ejemplo.mjs` solo hace demostraciones en otra carpeta. Si cambia el título de un recurso, se renombra su archivo con `git mv` y después se llama a `/api/recargar`.
- **Código con barras invertidas:** no se inserta con un script por heredoc de Git Bash (las regex llegaron sin sus barras invertidas; volvió a pasar el 2026-12-03, aun con el heredoc entre comillas); se usa la herramienta de edición, o un script escrito con ella en un archivo, y después `node --check`.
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
- **Un cambio en `servidor.mjs` exige reiniciar el servidor:** con Docker, `scripts\levantar.cmd`; sin Docker, Ctrl+C y `node servidor.mjs`. Un cambio en `web/` también entra a la imagen, así que con Docker también pide `levantar.cmd`; sin Docker, basta con recargar la página con Ctrl+F5. «Recargar datos» solo vuelve a leer `datos/`, no el código.
- **En Docker, lo guardado desde Windows se ve al volver a la página, no mientras se mira (G-45):** Docker Desktop no avisa esos cambios y revisar la carpeta cada segundo costaba ~20 % de un núcleo. Con Edge en primer plano, un cambio hecho desde otro programa aparece al volver a la ventana o en el barrido de cada minuto. Si molesta, se vuelve al barrido continuo ([ADR 0029](adr/0029-despliegue-con-docker-compose.md)).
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
- **Decisiones pendientes del usuario:** si usará la aplicación en más de un computador. Las de la versión 2 se tomaron el 2026-12-03 ([ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md)).
- **El marcador depende del navegador:** necesita el servidor abierto y que la ventana emergente no se bloquee. Lo guarda la ventana de la aplicación, así que una página no puede crear recursos por su cuenta; si el servidor cambia de puerto, hay que volver a arrastrar el marcador (G-22).
- **La búsqueda por significado ayuda a medias:** con el modelo real, sobre el vault de ejemplo, encontró 7 de 10 consultas sin palabras en común, después de sumar al texto el tipo y los temas y de llevar las etapas de Futuros dentro de su decisión. Falla en las consultas abstractas. Indexar tarda cerca de 1,2 s por recurso en una GPU de 4 GB. Si no ayuda con los datos reales, se apaga y nada cambia ([ADR 0027](adr/0027-busqueda-por-significado-con-ollama.md)).
- **Usar el bibliotecario envía a Anthropic lo que el agente lee** ([ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md)). Por eso solo trabaja en un vault que tenga el tema «Bibliotecario», y ese tema dice qué temas puede leer (G-63); `datos/` todavía no lo tiene. Es una guarda del script, no del agente: un agente al que se le pida leer `datos/recursos/` directamente puede hacerlo. La regla del arnés «nunca contra `datos/`» sigue valiendo.
- **`datos/` está fuera de git (D-05):** sus únicas copias son las de `respaldos/`. Desde G-04, los scripts que escriben las hacen solos, y desde G-55 el servidor hace una al día de lo que se cambia desde la interfaz (las últimas 14). Falta medir cuánto tarda con `datos/` real.
