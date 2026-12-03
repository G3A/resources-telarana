# Telaraña de recursos

Aplicación local para tener en un solo lugar links, notas, imágenes y PDF, organizados en temas anidados, con metacampos, incrustaciones al estilo Obsidian (`![[…]]`) y «Futuros»: decisiones con sus caminos posibles. Cada recurso es un archivo Markdown; no hay base de datos ni dependencias.

El estado, la arquitectura y lo que falta están en el [plan](docs/plan.md). Este archivo solo dice cómo empezar.

## Arrancar

Necesitas Node 20 o más. No hay que instalar nada: el proyecto no tiene dependencias ([ADR 0002](docs/adr/0002-sin-framework-ni-dependencias.md)).

```
node servidor.mjs
```

Abre <http://127.0.0.1:4173>. Los recursos se guardan en `datos/`, que queda fuera de git (D-05). En un clon nuevo no existe: el servidor la crea vacía y puedes empezar a crear links, notas, imágenes y PDF desde la interfaz.

Para usar otra carpeta u otro puerto, en PowerShell:

```
$env:TELARANA_DATOS="ruta\a\los\datos"; $env:TELARANA_PUERTO="4180"; node servidor.mjs
```

El servidor solo escucha en `127.0.0.1`. Un cambio en `servidor.mjs` exige reiniciarlo; un cambio en `web/` basta con recargar la página con Ctrl+F5.

## Búsqueda por significado (experimento)

Apagada por defecto ([ADR 0027](docs/adr/0027-busqueda-por-significado-con-ollama.md)). Para probarla, instala [Ollama](https://ollama.com), descarga el modelo y arranca con la variable:

```
ollama pull embeddinggemma
$env:TELARANA_SEMANTICA="1"; node servidor.mjs
```

Al buscar aparece la ficha «Por significado». Todo queda en el computador: el servidor solo habla con un Ollama en `127.0.0.1` (otro puerto: `TELARANA_OLLAMA="http://127.0.0.1:11500"`). Con Docker en lugar de instalar Ollama:

```
docker run -d --name telarana-ollama --gpus all -v telarana-ollama:/root/.ollama -p 127.0.0.1:11436:11434 ollama/ollama
docker exec telarana-ollama ollama pull embeddinggemma
$env:TELARANA_SEMANTICA="1"; $env:TELARANA_OLLAMA="http://127.0.0.1:11436"; node servidor.mjs
```

Sin GPU, quita `--gpus all`. El modelo por defecto es `embeddinggemma` (621 MB): con el vault de ejemplo fue el que mejor encontró y el más rápido de cinco ([ADR 0027](docs/adr/0027-busqueda-por-significado-con-ollama.md)). Otro modelo de Ollama: `$env:TELARANA_MODELO="qwen3-embedding:0.6b"` (antes, `ollama pull` de ese modelo); al cambiarlo se recalcula todo. Las imágenes también se buscan por lo que se ve en ellas: `qwen3-vl:4b-instruct` las describe en segundo plano ([ADR 0028](docs/adr/0028-imagenes-descritas-por-un-modelo-de-vision.md)). Descárgalo con `ollama pull qwen3-vl:4b-instruct` (en Docker, `docker exec telarana-ollama ollama pull qwen3-vl:4b-instruct`). Sin él, una imagen se encuentra por su título, y con `$env:TELARANA_VISION="no"` no se describe nada. Solo se muestran los resultados con un parecido de 0,22 o más; con `$env:TELARANA_MINIMO="0.3"` se exige más, y con `"0"` vuelven todos. La primera vez calcula todos los recursos; después, solo lo que cambia.

## Ver el vault de ejemplo

`ejemplos/proyecto-desde-cero/` es esta misma aplicación llevada como proyecto de software: visión, historias, ADR como decisiones de Futuros, iteraciones, pruebas y trazabilidad. Es la mejor forma de ver la aplicación en uso.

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

## Probar

```
node --test
```

Prueba el servidor, los scripts y las reglas sobre carpetas temporales, nunca sobre `datos/`. La interfaz se verifica en Edge con playwright-cli: los pasos están en [`pruebas/interfaz/LEEME.md`](pruebas/interfaz/LEEME.md).

## Dónde está cada cosa

- [Plan](docs/plan.md): estado, arquitectura, archivos del proyecto, formato de un recurso, cómo se prueba y riesgos.
- [Backlog](docs/backlog.md): historias con sus criterios de aceptación, la «Definición de hecho» y las decisiones abiertas que bloquean trabajo.
- [ADR](docs/adr/README.md): las decisiones de arquitectura, una por archivo.
- Scripts de importación y limpieza (`extraer.mjs`, `enriquecer.mjs`, `unir.mjs`, `clasificar.mjs`): para qué sirve cada uno está en el plan, en «Archivos del proyecto». La sincronización con Teams está desactivada ([ADR 0003](docs/adr/0003-origen-chat-propio-de-teams.md)).
- [`scripts/compactar-docker.cmd`](scripts/compactar-docker.cmd): doble clic para devolverle a la unidad el espacio que quedó libre dentro del disco de Docker Desktop, por ejemplo después de borrar modelos de Ollama. No borra imágenes, contenedores ni volúmenes. Cierra Docker y WSL mientras compacta, y después vuelve a arrancar los contenedores que estaban corriendo. Con `-Simular` (en el `.ps1`) muestra qué haría.
