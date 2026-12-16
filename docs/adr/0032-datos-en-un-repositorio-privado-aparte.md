# ADR 0032 · Tus datos en un repositorio git privado aparte, guardado a mano con `guardar-datos.mjs`

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Amplía:** la D-05 (`datos/` fuera de git) y el [ADR 0031](0031-respaldo-automatico-de-la-interfaz.md) (respaldo automático)

## Contexto

La D-05 dejó `datos/` fuera del repositorio del código, y el ADR 0031 dejó abierta la pregunta de si los datos entran a git. El 2026-12-16 el código se publicó en GitHub como repositorio **público** (`G3A/resources-telarana`). Los respaldos de `respaldos/` quedan en el mismo computador: no protegen de perder el disco, y no guardan la historia de cada recurso más allá de 14 días.

El usuario pidió versionar su vault en GitHub. Para elegir cómo había que resolver dos cosas: cómo hacerlo sin que tus datos lleguen nunca al repositorio público, y quién lo dispara. El servidor corre en Docker, en una imagen `node:24-alpine` sin git y sin credenciales ([ADR 0029](0029-despliegue-con-docker-compose.md)).

## Decisión

- **`datos/` tiene su propio repositorio git, privado** (`G3A/telarana-datos`). Queda anidado dentro de la carpeta del código, y el repositorio del código lo sigue ignorando (D-05 no cambia para el código).
  - Su `.gitignore` deja fuera lo mismo que el del código: `_operaciones/`, `entrada/`, `_entrada-procesada/`, `_semantica.json`, `_servidor.lock` y `_ajustes.json`, con sus `.tmp`.
  - Sus commits llevan autor G3A con el correo vacío, en la config local de ese repositorio.
- **Se guarda a mano** con `node guardar-datos.mjs` o con doble clic en `scripts\guardar-datos.cmd`. El usuario lo eligió frente a una tarea programada y frente a hacerlo dentro del servidor. El script hace `git add -A`, un commit si algo cambió y `git push`.
  - `--mensaje "…"` pone el mensaje del commit; sin él, «Guardar el vault: N archivos (fecha)».
  - La carpeta es la del argumento, la de `TELARANA_DATOS` o `datos/`.
- **Guardas para que los datos no vayan al repositorio equivocado.** El script se niega, sin escribir nada, si:
  - la carpeta no tiene repositorio git, y explica cómo prepararlo;
  - la carpeta está dentro de otro repositorio en vez de tener uno propio (el vault de ejemplo, dentro del del código, es el caso típico);
  - la carpeta es la del código, o su remoto `origin` es el mismo que el del código.
- **El estado local nunca entra, aunque falte el `.gitignore`.** Después de `git add -A`, lo local que haya entrado sale del índice. También sale si ya estaba en el repositorio, y en el computador no se borra.
- **Si la subida falla** (sin conexión, sin permiso), el commit queda en el computador, el script sale con código 1 y lo dice. La corrida siguiente sube lo pendiente aunque no haya cambios nuevos. Sin remoto, guarda el commit y avisa que no hay a dónde subirlo.

## Opciones descartadas

- **Seguir solo con los respaldos (la D-05 tal cual).** Se queda en el mismo disco y sin historia larga.
- **Meter `datos/` en el repositorio del código.** Ese repositorio es público.
- **Que el servidor empuje después de cada respaldo automático.** Habría que instalar git en la imagen y montar un token de GitHub en el contenedor. Eso contradice la imagen «solo con el código» del ADR 0029.
- **Una tarea programada de Windows que corra el script cada día.** El usuario prefirió decidir cuándo guardar.

## Consecuencias

- Tu vault tiene una copia fuera del computador y la historia completa de cada recurso. Los respaldos de `respaldos/` siguen igual: cubren lo de los últimos días sin depender de la red.
- Lo que no se guarda a mano no sube. El respaldo automático del ADR 0031 sigue cubriendo ese hueco en el computador.
- Si el servidor escribe mientras corre el script, un commit puede llevar un archivo a medio cambio. El siguiente lo corrige, y los respaldos siguen ahí.
- Un clon del vault en otro computador funciona: el servidor crea lo local al usarlo.
- Pruebas: `pruebas/guardar-datos.test.mjs`, con repositorios y remotos `bare` en carpetas temporales. Ninguna toca `datos/` ni el repositorio del proyecto; la guarda del código se prueba con un repositorio falso (`TELARANA_CODIGO`).
