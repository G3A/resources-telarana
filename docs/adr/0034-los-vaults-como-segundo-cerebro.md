# ADR 0034 · Los vaults son el segundo cerebro y Claude Code, su bibliotecario

- **Estado:** Aceptada
- **Fecha:** 2026-12-17
- **Sigue a:** el [ADR 0030](0030-arnes-homoiconico-en-el-vault.md) (lo del agente vive en el vault, con la forma de cualquier otro dato). **Respeta:** el [ADR 0002](0002-sin-framework-ni-dependencias.md) y el [ADR 0027](0027-busqueda-por-significado-con-ollama.md)

## Contexto

Para G-38 (probar con material real) el usuario trajo la plantilla «Segundo cerebro con Claude Code», de Claudio Conde: un PDF de 2 páginas. Propone una carpeta con tres subcarpetas y un archivo de reglas, y un agente que hace de «bibliotecario», para que la IA no arranque de cero en cada sesión:

- **RAW:** todo lo que entra, sin organizar.
- **WIKI:** un índice, un archivo por tema y links entre los temas. La mantiene el agente.
- **OUTPUTS:** las respuestas que vale la pena guardar, con fecha.
- **CLAUDE.md:** las reglas del bibliotecario: leer, organizar, responder buscando primero, guardar y proponer los tres huecos más grandes.
- **Ocho prompts:** configurar, volcar la memoria de otra IA, agregar a RAW, construir la wiki, sintetizar, analizar patrones cada 30 días, ampliar las propias reglas y revisar la salud cada mes.

Telaraña ya tiene dos vaults con 971 recursos organizados: `datos/` (678) y el de ejemplo (293). El usuario pidió partir de ellos y no de una carpeta vacía.

La decisión está tomada también en el vault de ejemplo, en Futuros, como «ADR 0034 · ¿Cómo convertir los vaults en un segundo cerebro?»: 4 opciones, 6 futuros y 4 subdecisiones. Es además la «decisión real con muchas ramas» que pedía G-38.

## Decisión

**Los vaults son el segundo cerebro. Claude Code hace de bibliotecario sobre ellos, por fuera del servidor.** No se crea ninguna carpeta ni se copia ningún recurso.

Cada pieza de la plantilla tiene su lugar en lo que ya existe o en una de tres historias nuevas:

- **RAW:** la Bandeja, la carpeta `entrada/` (G-23) y el marcador (G-22). No se construye nada.
- **WIKI:** los temas, los apuntes, los links `[[…]]` (G-16), las incrustaciones y la telaraña. No se construye nada.
- **Índice:** el árbol de temas con la descripción de cada uno. Lo entrega `bibliotecario.mjs` (G-59).
- **Registro de cambios:** el Historial y el `git log` de cada vault ([ADR 0032](0032-datos-en-un-repositorio-privado-aparte.md)). No se construye nada.
- **Reglas (el CLAUDE.md):** apuntes de un tema «Bibliotecario» dentro de cada vault (G-59).
- **OUTPUTS:** un tema «Salidas», con un apunte por respuesta, su fecha y links a sus fuentes (G-60).
- **Revisión de salud:** reglas nuevas en `salud.mjs` y una lista de huecos para el bibliotecario (G-61).

Reglas:

- **El tema «Bibliotecario» es el interruptor.** Un vault tiene bibliotecario solo si tiene ese tema. Sin él, `bibliotecario.mjs` no entrega nada del contenido ni guarda nada, y dice cómo activarlo. Crear el tema es decisión de quien usa el vault.
- **El bibliotecario lee archivos y escribe por la API.** Lee `recursos/` sin el servidor. Para guardar usa el servidor que tenga abierta esa carpeta; si no hay uno, se niega. Nunca edita un archivo a mano.
  - Para encontrarlo, el servidor anota su puerto en el cerrojo de la carpeta (`_servidor.lock`, [ADR 0029](0029-despliegue-con-docker-compose.md)). Así `guardar` le habla al servidor de esa carpeta y no a otro que esté en un puerto conocido.
  - Lo único que escribe es `node bibliotecario.mjs guardar`: un apunte en «Salidas», y el tema «Salidas» si falta.
- **Sin fuente, no entra.** Una salida enlaza con `[[…]]` los recursos en que se apoya. `guardar` se niega si no hay ninguno o si un link no lleva a ningún recurso, y una salida sin fuente es un hallazgo de `salud.mjs`.
  - Qué es una salida y cuándo le falta la fuente está en un solo lugar, `web/salidas.js`. Lo usan `salud.mjs`, `bibliotecario.mjs` y la vista «Huecos» de la interfaz.
- **Los huecos se calculan por reglas; las contradicciones, no.** `bibliotecario.mjs` entrega, de mayor a menor: temas sin descripción, temas con material y sin ningún apunte propio, lo que espera en la Bandeja, salidas sin fuente y los pares ya anotados con «Contradice a». Encontrar una contradicción nueva es trabajo del bibliotecario al leer: la dice con los dos links y el usuario la anota.
- **El bibliotecario propone y el usuario promueve.** No cambia sus propias reglas: deja la propuesta en «Salidas», y el usuario la mueve al tema «Bibliotecario» si le sirve.
- **No mueve ni borra.** Reorganizar los recursos sigue siendo cosa del usuario, en la interfaz.

**Dos preguntas las respondió el usuario el 2026-12-17.** Están en Futuros como subdecisiones elegidas:

- **¿El bibliotecario escribe en `datos/` real?** Sí, solo por la API: guarda salidas en «Salidas» y nunca mueve ni borra. La regla del arnés «nunca contra `datos/`» sigue valiendo para pruebas, scripts y verificaciones; esto es el uso del vault por su dueño.
- **¿Puede salir del computador el contenido de `datos/`?** Solo los temas que el usuario elija (G-63). Claude Code envía a Anthropic lo que lee, y el ADR 0027 dejó la búsqueda por significado en un Ollama local para que nada saliera.

**El alcance lo fija el mismo tema «Bibliotecario»** (G-63):

- Con el metacampo `lee: todo`, el vault entero. Lo tiene el vault de ejemplo, que es público.
- Sin ese metacampo, solo los temas que la descripción del tema enlaza con `[[…]]`, con todo lo que cuelga de ellos, también las etapas de sus decisiones. Siempre entran el tema «Bibliotecario» con sus reglas y el tema «Salidas».
- Sin `lee: todo` y sin temas enlazados, no lee nada más. El valor por defecto es el que menos deja salir.
- Lo de fuera no aparece en el índice, en los huecos ni en la Bandeja; `tema` responde como si no existiera, y `guardar` se niega a citarlo.
- **Es una guarda del script, no del agente.** El agente puede abrir cualquier archivo de `recursos/`. Por eso el contexto le pide no abrir otros, y por eso el alcance se elige en la aplicación y no en el pedido.

Las opciones descartadas fueron un metacampo en cada tema (habría que recorrer el árbol para saber qué sale y un tema nuevo quedaría fuera sin aviso, pero también dentro si se copia el metacampo) y una lista en un archivo aparte (otro formato, fuera del vault).

`datos/` todavía no tiene el tema «Bibliotecario»: lo crea el usuario, con los temas que elija.

## Opciones descartadas

- **Copiar la plantilla: carpetas RAW, WIKI y OUTPUTS con un CLAUDE.md.** Los 971 recursos quedarían fuera o duplicados, y la aplicación no lee, no busca ni revisa esas carpetas. Dentro de un vault, el agente editaría archivos a mano, sin Historial ni «Deshacer».
- **Un modelo local dentro del servidor.** Nada saldría del computador, pero el servidor pasaría a depender de un modelo (contra el ADR 0002) y el ciclo del agente habría que construirlo a mano. Con la GPU de 4 GB, un modelo pequeño resume y contrasta peor.
- **Seguir como hoy.** No cuesta nada, pero cada sesión arranca de cero y las respuestas se pierden.
- **Guardar las respuestas en archivos sueltos, o no guardarlas.** Quedan fuera del buscador y de la telaraña, o se pierden.
- **Las reglas en un CLAUDE.md, o en «08 · Arnés».** El primero queda fuera del formato y el agente lo puede reescribir sin registro. El segundo mezcla construir la aplicación con usar un vault.

De los ocho prompts no se adoptan dos. El 2 (volcar la memoria de otra IA) no aplica: el contexto ya está en los vaults. El 7 (que el agente reescriba sus reglas) se cambia por «propone y el usuario promueve».

## Consecuencias

- El bibliotecario sirve desde el primer día sobre lo ya organizado, y lo que produce se busca, se enlaza y se revisa como cualquier recurso.
- El servidor no cambia y sigue sin modelo de lenguaje.
- Crear un recurso por la API no queda en el Historial (ninguna creación queda). Una salida se quita eliminándola: va a la papelera como cualquier recurso.
- En `datos/`, casi ningún tema tiene descripción (41 hallazgos de `salud.mjs` al 2026-12-03): el índice de ese vault saldrá pobre hasta que se escriban.
- Usar el bibliotecario sobre un vault envía su contenido a Anthropic. Por eso el interruptor está en cada vault y no en el código.
- Falta medir cuánto cuesta en tokens leer los 678 recursos de `datos/`.

## Lo que mostró la prueba con material real (G-38)

En Edge, a 1366 × 900, sobre una copia del vault de ejemplo:

- **Futuros con muchas ramas:** el mapa se lee. Los 6 futuros están a la vista, los descartados se atenúan con su motivo y cada subdecisión cuelga de su tarjeta con su estado.
- **Falla:** el futuro elegido no cabe. Con tres consecuencias el mapa mide 1215 px y el recuadro muestra 1039: «Futuro 1 · Elegido» y su motivo quedan fuera, y la barra para desplazarse está al final del mapa, 1213 px más abajo.
- **El PDF real** (2 páginas, 188 KB): en otra pestaña abre en la página pedida y se lee bien; incrustado con `#page=2` muestra la página 2.
- **Falla:** en el panel de detalle el marco del PDF mide 282 px de ancho, también con la ventana a 1920 px. La página entra completa, pero el texto no se lee.
- **Sin cubrir:** un PDF escaneado o de muchas páginas.
