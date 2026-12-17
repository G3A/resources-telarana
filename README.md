# Telaraña de recursos

Aplicación local para tener en un solo lugar links, notas, imágenes y PDF, organizados en temas anidados, con metacampos, incrustaciones al estilo Obsidian (`![[…]]`) y «Futuros»: decisiones con sus caminos posibles. Cada recurso es un archivo Markdown; no hay base de datos ni dependencias.

El estado, la arquitectura y lo que falta están en el [plan](docs/plan.md). Este archivo solo dice cómo empezar.

## Arrancar con Docker (recomendado)

`docker-compose.yml` define tres servicios ([ADR 0029](docs/adr/0029-despliegue-con-docker-compose.md)). Cada vault es un servicio aparte, con su propio puerto:

| Servicio | Vault (carpeta que abre) | Dirección | Respaldos automáticos |
|---|---|---|---|
| `telarana-mio` | tu vault, `datos/` | <http://127.0.0.1:4173> | sí, en `respaldos/` |
| `telarana-ejemplo` | el vault de ejemplo, `ejemplos/proyecto-desde-cero/` | <http://127.0.0.1:4174> | no (ya está en git) |
| `ollama` | (ninguno: es el modelo de la búsqueda por significado) | `127.0.0.1:11436` | — |

Todos los comandos se corren en una consola abierta en la raíz del repositorio, con Docker Desktop andando.

### La primera vez

1. Crea la carpeta de tu vault si no existe: `mkdir datos`. El compose no la crea solo: si falta, `telarana-mio` no arranca, para no abrir un vault vacío por error.
2. Crea el volumen de los modelos de Ollama: `docker volume create telarana-ollama`.
3. Levanta Ollama y descarga sus dos modelos:

   ```
   docker compose up -d ollama
   docker compose exec ollama ollama pull embeddinggemma
   docker compose exec ollama ollama pull qwen3-vl:4b-instruct
   ```

   Sin GPU, quita antes el bloque `deploy` del servicio `ollama` en `docker-compose.yml`.

### Los dos vaults a la vez

Doble clic en `scripts\levantar.cmd`. Abre Docker Desktop si hace falta, levanta todo, espera a que los dos servidores respondan y te da las dos direcciones. Es lo mismo que:

```
docker compose up -d --build
```

### Un solo vault

Nombra el servicio del vault y, si quieres la búsqueda por significado, también `ollama`:

```
docker compose up -d --build telarana-mio ollama
docker compose up -d --build telarana-ejemplo ollama
```

Sin `ollama`, el vault funciona igual, pero no busca por significado. `--build` reconstruye la imagen: así siempre corre el código que tienes en la carpeta.

### Ver, detener y volver a levantar

| Para | Comando |
|---|---|
| Ver qué está andando | `docker compose ps` |
| Ver lo que dice un vault | `docker compose logs -f telarana-mio` (o `telarana-ejemplo`) |
| Detener un solo vault | `docker compose stop telarana-ejemplo` |
| Volver a levantarlo | `docker compose start telarana-ejemplo` |
| Detener todo | `scripts\levantar.cmd -Detener` o `docker compose down` |
| Tomar un cambio del código | otra vez `levantar.cmd` (o `docker compose up -d --build …`) y Ctrl+F5 en la página |

Detener o bajar los contenedores no borra los vaults, los respaldos ni los modelos de Ollama: todo vive en carpetas del equipo y en el volumen `telarana-ollama`.

### Qué tener en cuenta

- **Los datos no entran a la imagen:** cada vault se monta desde su carpeta. Puedes seguir editando los `.md` desde Windows (VS Code, el Bloc de notas). Lo guardado desde Windows aparece cuando vuelves a la página (al darle el foco a Edge o recargar).
- **Un solo servidor por carpeta:** si `telarana-mio` está andando, un `node servidor.mjs` sobre `datos/` se niega a arrancar y dice quién la tiene. Lo mismo con el vault de ejemplo y el 4174. Detén el contenedor antes de usar la consola, o al revés.
- **Solo desde este computador:** los puertos se publican en `127.0.0.1`, así que nadie de la red llega a los vaults.

## Arrancar sin Docker

Necesitas Node 20 o más. No hay que instalar nada: el proyecto no tiene dependencias ([ADR 0002](docs/adr/0002-sin-framework-ni-dependencias.md)).

```
node servidor.mjs
```

Abre <http://127.0.0.1:4173>. Los recursos se guardan en `datos/`, que queda fuera del repositorio del código (D-05); puede tener su propio repositorio privado (ver [Guardar tus datos en git](#guardar-tus-datos-en-git)). En un clon nuevo no existe: el servidor la crea vacía y puedes empezar a crear links, notas, imágenes y PDF desde la interfaz.

Para usar otra carpeta u otro puerto, en PowerShell:

```
$env:TELARANA_DATOS="ruta\a\los\datos"; $env:TELARANA_PUERTO="4180"; node servidor.mjs
```

Lo que cambias desde la interfaz se respalda solo ([ADR 0031](docs/adr/0031-respaldo-automatico-de-la-interfaz.md)): al arrancar y una vez al día, si algo cambió, el servidor copia `recursos/`, `imagenes/` y `archivos/` a `respaldos/interfaz-<fecha>/` (otra carpeta con `TELARANA_RESPALDOS`) y guarda los últimos 14 (`TELARANA_RESPALDOS_INTERFAZ` cambia la cantidad). Para revisar uno sin tocar tus datos:

```
node respaldo.mjs --restaurar interfaz-20261204-090000 --en "ruta\a\una\carpeta\nueva"
```

El servidor solo escucha en `127.0.0.1`. Un cambio en `servidor.mjs` exige reiniciarlo; un cambio en `web/` basta con recargar la página con Ctrl+F5.

## Guardar tus datos en git

`datos/` no entra al repositorio del código, que es público. Puede tener su **propio repositorio privado** ([ADR 0032](docs/adr/0032-datos-en-un-repositorio-privado-aparte.md)). Para guardar y subir lo que cambió, da doble clic en `scripts\guardar-datos.cmd`, o en la consola:

```
node guardar-datos.mjs --mensaje "Ordené los temas de Java"
```

Sin `--mensaje`, el commit dice cuántos archivos cambiaron. Si no hay conexión, el commit queda en tu computador y la próxima vez se sube. El script se niega si la carpeta no tiene repositorio propio, si está dentro de otro (como el vault de ejemplo) o si su remoto es el del código. Tampoco guarda lo que es de cada computador (`_operaciones/`, `entrada/`, `_semantica.json`, `_ajustes.json`…).

Para prepararlo en un computador nuevo, una sola vez:

- **Si ya tienes el repositorio:** `git clone <url del repositorio privado> datos`
- **Si empiezas de cero:** crea en GitHub un repositorio **privado** vacío y corre:

  ```
  cd datos
  git init -b main
  git config user.name "<tu nombre>"
  git remote add origin <url>
  node ..\guardar-datos.mjs
  ```

  Copia también el `.gitignore` del repositorio de datos que ya tienes, o escribe uno con las carpetas y archivos locales de arriba.

## Búsqueda por significado (experimento)

Apagada por defecto ([ADR 0027](docs/adr/0027-busqueda-por-significado-con-ollama.md)). Para probarla, instala [Ollama](https://ollama.com), descarga el modelo y arranca con la variable:

```
ollama pull embeddinggemma
$env:TELARANA_SEMANTICA="1"; node servidor.mjs   # o enciéndela después en «Ajustes» (G-51)
```

Al buscar aparece la ficha «Por significado». Todo queda en el computador: el servidor solo habla con un Ollama en `127.0.0.1` (otro puerto: `TELARANA_OLLAMA="http://127.0.0.1:11500"`). Con el compose, esto ya viene configurado. Para usar Ollama en Docker sin el compose:

```
docker run -d --name telarana-ollama --gpus all -v telarana-ollama:/root/.ollama -p 127.0.0.1:11436:11434 ollama/ollama
docker exec telarana-ollama ollama pull embeddinggemma
$env:TELARANA_SEMANTICA="1"; $env:TELARANA_OLLAMA="http://127.0.0.1:11436"; node servidor.mjs
```

Sin GPU, quita `--gpus all`. El modelo por defecto es `embeddinggemma` (621 MB): con el vault de ejemplo fue el que mejor encontró y el más rápido de cinco ([ADR 0027](docs/adr/0027-busqueda-por-significado-con-ollama.md)). Otro modelo de Ollama: `$env:TELARANA_MODELO="qwen3-embedding:0.6b"` (antes, `ollama pull` de ese modelo); al cambiarlo se recalcula todo. Las imágenes también se buscan por lo que se ve en ellas: `qwen3-vl:4b-instruct` las describe en segundo plano ([ADR 0028](docs/adr/0028-imagenes-descritas-por-un-modelo-de-vision.md)). Descárgalo con `ollama pull qwen3-vl:4b-instruct` (en Docker, `docker exec telarana-ollama ollama pull qwen3-vl:4b-instruct`). Sin él, una imagen se encuentra por su título, y con `$env:TELARANA_VISION="no"` no se describe nada. Solo se muestran los resultados con un parecido de 0,22 o más; con `$env:TELARANA_MINIMO="0.3"` se exige más, y con `"0"` vuelven todos. La primera vez calcula todos los recursos; después, solo lo que cambia.

## Ver el vault de ejemplo

`ejemplos/proyecto-desde-cero/` es esta misma aplicación llevada como proyecto de software: visión, historias, ADR como decisiones de Futuros, iteraciones, pruebas y trazabilidad. Es la mejor forma de ver la aplicación en uso.

Con Docker: `docker compose up -d --build telarana-ejemplo ollama` (o los dos vaults con `levantar.cmd`; ver [Arrancar con Docker](#arrancar-con-docker-recomendado)). Sin Docker:

```
$env:TELARANA_DATOS="ejemplos\proyecto-desde-cero"; $env:TELARANA_PUERTO="4174"; node servidor.mjs
```

Abre <http://127.0.0.1:4174> y empieza por la nota «Empieza aquí · cómo leer este vault».

El vault es vivo (D-06): se edita con la aplicación y se versiona en git. No lo regeneres; `ejemplos/crear-ejemplo.mjs` solo crea demostraciones en otra carpeta.

Para saber si un vault está sano (referencias rotas, valores distintos para lo mismo, temas sin descripción, lo abierto sin fecha de revisión), sin cambiar nada:

```
node salud.mjs ejemplos/proyecto-desde-cero
```

Sin carpeta, revisa `datos/`. Sale con código 1 si encuentra algo.

## Un bibliotecario para un vault (segundo cerebro)

Un vault puede tener un «bibliotecario»: un agente, como Claude Code, que responde a partir de lo que hay en el vault ([ADR 0034](docs/adr/0034-los-vaults-como-segundo-cerebro.md)). El agente empieza por pedir las reglas y el índice:

```
node bibliotecario.mjs ejemplos/proyecto-desde-cero
node bibliotecario.mjs tema ejemplos/proyecto-desde-cero "03 · Arquitectura"
```

El primero entrega cómo trabaja el bibliotecario, las reglas propias del vault, cada tema en una línea con su descripción y su cantidad, lo que espera en la Bandeja y las últimas salidas. El segundo lista lo que hay en un tema. Los dos solo leen archivos.

Una respuesta que quieras conservar se guarda como apunte del tema «Salidas», con la fecha del día:

```
node bibliotecario.mjs guardar ejemplos/proyecto-desde-cero --titulo "Síntesis de arquitectura" --archivo respuesta.md
```

Es lo único que escribe, y lo hace por la API del servidor que tiene abierta esa carpeta: si no hay uno, se niega. También se niega si el texto no enlaza con `[[id|Título]]` al menos un recurso del vault: una salida lleva sus fuentes. Para quitar una salida, elimínala en la aplicación; va a la papelera.

El contexto termina con los **huecos** del vault, de mayor a menor: temas sin descripción, temas con material y sin ningún apunte propio, lo que espera en la Bandeja y salidas sin fuente. Una salida sin fuente es además un hallazgo de `node salud.mjs` y aparece en «Huecos», en la aplicación.

Para usarlo, abre Claude Code en la carpeta del proyecto y pide, por ejemplo:

> Haz de bibliotecario del vault de ejemplo: corre `node bibliotecario.mjs ejemplos/proyecto-desde-cero` y sigue lo que dice. Con lo que hay en el vault, dime las tres decisiones de arquitectura que más pesaron y por qué. Guarda la respuesta.

**El interruptor es un tema llamado «Bibliotecario».** Un vault sin ese tema no tiene bibliotecario: el script no entrega nada de su contenido. Para activarlo, crea el tema en la aplicación y escribe adentro, como apuntes, las reglas propias del vault. El vault de ejemplo ya lo tiene; `datos/` no, hasta que tú lo decidas. Ten en cuenta que el agente envía a su proveedor lo que lee.

**Ese mismo tema dice qué puede leer.** Con el metacampo `lee: todo`, el vault entero (así está el vault de ejemplo). Sin él, solo los temas que enlaces con `[[…]]` en la descripción del tema «Bibliotecario», con lo que cuelga de ellos. Sin ninguno de los dos, solo sus reglas y sus salidas. Lo de fuera no aparece en lo que recibe el agente y no se puede citar en una salida. Es una guarda del script: no le pidas al agente que abra otros archivos. Paso a paso para tu vault: [manual del bibliotecario](docs/manual-bibliotecario.md).

## Probar

```
node --test
```

Prueba el servidor, los scripts y las reglas sobre carpetas temporales, nunca sobre `datos/`. En GitHub corre solo con cada push, en Linux y Windows: el resultado se ve en la pestaña «Actions» y en cada commit, con el nombre de la prueba que falló ([ADR 0033](docs/adr/0033-integracion-continua-con-github-actions.md)). La interfaz se verifica en Edge con playwright-cli: los pasos están en [`pruebas/interfaz/LEEME.md`](pruebas/interfaz/LEEME.md).

## Dónde está cada cosa

- [Plan](docs/plan.md): estado, arquitectura, archivos del proyecto, formato de un recurso, cómo se prueba y riesgos.
- [Backlog](docs/backlog.md): historias con sus criterios de aceptación, la «Definición de hecho» y las decisiones abiertas que bloquean trabajo.
- [ADR](docs/adr/README.md): las decisiones de arquitectura, una por archivo.
- Scripts de importación y limpieza (`extraer.mjs`, `enriquecer.mjs`, `unir.mjs`, `clasificar.mjs`): para qué sirve cada uno está en el plan, en «Archivos del proyecto». La sincronización con Teams está desactivada ([ADR 0003](docs/adr/0003-origen-chat-propio-de-teams.md)).
- [`scripts/compactar-docker.cmd`](scripts/compactar-docker.cmd): doble clic para devolverle a la unidad el espacio que quedó libre dentro del disco de Docker Desktop, por ejemplo después de borrar modelos de Ollama. No borra imágenes, contenedores ni volúmenes. Cierra Docker y WSL mientras compacta, y después vuelve a arrancar los contenedores que estaban corriendo. Con `-Simular` (en el `.ps1`) muestra qué haría.
