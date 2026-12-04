# ADR 0029 · Desplegar con docker compose: dos vaults en dos puertos, sin perder lo editado por fuera

- **Estado:** Aceptada
- **Fecha:** 2026-12-04

## Contexto

Hasta ahora, cada vault se abría con un `node servidor.mjs` en su propia consola: `datos/` en el 4173 y el vault de ejemplo en el 4174. Cada cambio en `servidor.mjs` pedía cerrar las consolas, volver a arrancar y recargar con Ctrl+F5, y Ollama era un contenedor suelto en el 11436. El usuario pidió la infraestructura como código: todo en un `docker-compose.yml`, con su vault en un puerto y el de ejemplo en otro. Puso una condición: **que no se pierda la edición de los archivos desde Windows ni desde dentro del contenedor (G-24)**.

Lo que se midió antes de decidir, en Docker Desktop 28.1 con WSL 2 y una carpeta de `D:` montada:

- **Un cambio guardado desde Windows no llega a `fs.watch` dentro del contenedor:** 0 avisos al crear y modificar un archivo. Lo que se edita dentro del contenedor sí avisa. Sin hacer nada, G-24 se perdería justo en el caso más común.
- **Revisar la carpeta es caro a través del montaje:** cada `stat` cuesta unos 2 ms. Recorrer los 678 archivos de `datos/` de a uno tarda 1,5 s, y de a 32 en paralelo, 0,33 s. Cada barrido gasta unos 0,2 s de CPU.
- **El servidor escucha solo en `127.0.0.1`**, que dentro de un contenedor no se alcanza desde afuera.
- **El control de anfitrión del [ADR 0008](0008-seguridad-del-servidor-local.md)** acepta solo `127.0.0.1:<puerto>` y `localhost:<puerto>`, con el puerto en que escucha.
- **El [ADR 0027](0027-busqueda-por-significado-con-ollama.md)** acepta Ollama solo en `127.0.0.1`, `localhost` o `[::1]`. En el compose, Ollama se llama `ollama`.
- **La carpeta del repositorio se llama `resources-telaraña`.** Compose no acepta la «ñ» en el nombre de un proyecto.

## Decisión

- **Una imagen y tres servicios.** La imagen `telarana:local` (`node:24-alpine`, solo el código, sin dependencias, como pide el [ADR 0002](0002-sin-framework-ni-dependencias.md)) corre dos veces: `telarana-mio` con `./datos` en el 4173 y `telarana-ejemplo` con `./ejemplos/proyecto-desde-cero` en el 4174. El tercer servicio es `ollama`, con el volumen `telarana-ollama` de antes declarado como externo. El proyecto se llama `telarana`.
- **Los datos se montan desde el disco (bind mount), no van en un volumen.** Siguen en su carpeta, fuera de git (D-05), editables desde Windows, y `respaldo.mjs` y los demás scripts siguen funcionando igual. El montaje lleva `create_host_path: false`, y el servidor, `TELARANA_EXIGIR_DATOS=1`: con una ruta mal escrita, el servidor no arranca en lugar de abrir un vault vacío.
- **Se mantiene la seguridad del ADR 0008.** Dentro del contenedor, el servidor escucha en `TELARANA_ESCUCHAR=0.0.0.0`, pero el compose publica cada puerto solo como `127.0.0.1:N:N`. El puerto es el mismo afuera, adentro y en `TELARANA_PUERTO`, así que el control de anfitrión no cambia y el marcador de G-22 sigue apuntando al mismo lugar. Sin la variable, el servidor escucha en `127.0.0.1`, como siempre.
- **Lo editado desde Windows se ve cuando vuelves a la página** (decisión del usuario, 2026-12-04, al revisar G-45). El servidor barre `recursos/` y `entrada/` por el mismo camino de G-24: lo que no cambió de fecha ni de tamaño no se lee, y lo que escribió la propia aplicación no cuenta. Barre en tres momentos:
  - **cuando la página vuelve**, es decir, cuando la ventana recupera el foco (por ejemplo, al volver desde VS Code, aunque estén lado a lado), cuando la pestaña se vuelve a ver o cuando la página se recarga. La página pide `/api/cambios?revisar=1`, y el servidor barre antes de responder, así que lo cambiado llega en esa misma respuesta. Foco y visibilidad suelen llegar juntos: el segundo aviso, si llega antes de 0,5 s, no vuelve a barrer;
  - **una vez por minuto** (`TELARANA_SONDEO=60000`), para lo que no pasa por la página, como el aviso de dirección repetida del marcador (G-22);
  - **mientras miras la página, no barre.** Con la primera versión de G-45 barría cada segundo: veía los cambios en 1 s, pero gastaba entre 17 % y 24 % de un núcleo. El usuario prefirió no gastar eso.

  `fs.watch` sigue encendido: lo editado dentro del contenedor se ve mientras miras, como siempre. Cada barrido lee los archivos de a 32 en paralelo (0,33 s en lugar de 1,5 s para 678 archivos).
- **Un solo servidor por carpeta.** El servidor deja `_servidor.lock` en la carpeta de datos con su equipo, su proceso y un contador que sube cada 10 s (`cerrojo.mjs`). Otro servidor que lo encuentra decide si el dueño sigue vivo:
  - **en el mismo equipo**, pregunta al sistema si el proceso existe;
  - **en otro equipo** (el contenedor frente a Windows), mira si el contador sube durante 15 s. Se compara el contador y no la fecha del archivo, porque el reloj de Docker Desktop se desfasa del de Windows después de suspender el equipo.

  Ctrl+C y `docker stop` (SIGTERM) sueltan el cerrojo. El compose usa `init: true` y le da a cada contenedor un nombre de equipo (`telarana-mio`, `telarana-ejemplo`) para que el mensaje diga quién tiene la carpeta.
- **Se amplía el ADR 0027 sin abrirlo.** `TELARANA_OLLAMA_LOCALES` puede nombrar servicios del compose que cuentan como locales. Solo acepta nombres de una palabra, como `ollama`; nunca un dominio ni una IP. El compose nombra `ollama`, que vive en la red interna del mismo computador. Nada sale del computador.
- **Telaraña no depende de Ollama:** sin `depends_on`. Si Ollama no arranca o no hay GPU, la búsqueda por significado queda apagada y dice por qué, igual que antes.
- **Un doble clic para levantarla:** `scripts\levantar.cmd`. Abre Docker Desktop si hace falta, avisa si un `node servidor.mjs` ocupa los puertos, reconstruye la imagen, espera a que los dos servidores estén sanos y borra las imágenes viejas sin nombre. Con `-Detener`, baja todo.

## Consecuencias

- Un cambio en el código se toma con un doble clic en `levantar.cmd` y Ctrl+F5. Los servidores arrancan solos con Docker Desktop (`restart: unless-stopped`).
- **Comprobado contra los contenedores:**
  - en Edge, sobre el vault de ejemplo: un apunte creado desde Windows no aparece mientras se mira la página (3 s); al devolverle el foco aparece en 0,23 s, y al borrarlo desaparece en 0,26 s;
  - lo editado dentro del contenedor (`sed -i` por `docker compose exec`) se ve en menos de 1 s, y Windows lo lee con las tildes intactas;
  - con una página abierta y sin ella, cada servidor gasta cerca de 0 % de CPU;
  - con el contenedor andando, un `node servidor.mjs` en Windows sobre la misma carpeta se niega a arrancar a los 15 s y dice quién la tiene;
  - `docker compose stop` suelta el cerrojo.
- **En Docker, G-24 cambia para lo guardado desde Windows.** Con Edge en primer plano y sin tocarlo, lo que guardas desde Windows no aparece hasta que vuelves a la ventana o pasa el barrido del minuto. Es lo que eligió el usuario. Si molesta, se vuelve al barrido continuo de la primera versión.
- `_servidor.lock` aparece en la carpeta de datos mientras un servidor la tiene abierta. Está en `.gitignore`, también para el vault de ejemplo.
- Fuera de Docker no cambia nada: sin las variables nuevas, el servidor escucha en `127.0.0.1`, no sondea y no exige `recursos/`. Lo único nuevo para todos es el cerrojo.
- En Linux, con el mismo compose, `fs.watch` ve los cambios del equipo sin sondeo. Los barridos quedan como respaldo y no estorban. Puede hacer falta ajustar el usuario del contenedor (`node`, uid 1000) a quien sea dueño de la carpeta.
