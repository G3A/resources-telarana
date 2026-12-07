# ADR 0030 · El arnés del agente vive en el vault de ejemplo y se mejora por contraste

- **Estado:** Aceptada
- **Fecha:** 2026-12-04
- **Enmienda:** la D-07 del [ADR 0026](0026-decisiones-abiertas-de-la-version-2.md), solo en lo que dice del vault de ejemplo

## Contexto

El agente que construye Telaraña trabaja con un arnés: reglas, memoria, skills, hooks y scripts. Ese arnés no estaba escrito
en el repositorio. No había `CLAUDE.md`, las reglas vivían en archivos globales, la memoria tenía tres lecciones sin
evidencia y ninguna skill era de Telaraña. Las retrospectivas del vault ya anotaban lecciones de arnés («correr
`node salud.mjs` antes de cerrar cada iteración»), sin una corrida que las respaldara.

El paper *Harness²: Recursive Agent Harnessing for an Open World* (arXiv:2610.14224, Google Cloud AI Research, 2026-10)
propone mejorar el arnés con el modelo congelado y en dos niveles:

- **Por tarea**, se corren tres variantes y se comparan: la referencia, un candidato invariante (vicios generales del
  agente) y uno de dominio. Después se combina solo lo que la ejecución respalda y se anota por qué.
- **Por encima**, una lección entra a una biblioteca solo con evidencia de contraste. La tarea siguiente arranca del arnés
  base y consulta la biblioteca.

Con un paso, el paper informa hasta +11,5 puntos en WorkBuddy-Bench y +11,8 en LAB.

El paper trabaja sin verificador. Telaraña sí tiene uno: `node --test`, `verificar.js`, `salud.mjs` y la definición de
«hecho». El detalle está en [la propuesta](../propuesta-arnes-recursivo.md).

Se compararon dos lugares para la biblioteca. La decisión está tomada también en el vault de ejemplo, en Futuros, como
«ADR 0030 · ¿Dónde vive el arnés que mejora a Telaraña?», con sus opciones, consecuencias y evidencia.

## Decisión

**El arnés vive en el vault de ejemplo, con la forma de cualquier otro dato de Telaraña (homoiconicidad).** El arnés que
mejora a Telaraña está hecho de recursos de Telaraña. La aplicación lo lee, lo busca, lo dibuja, lo revisa y lo versiona
con las mismas operaciones que usa para todo lo demás.

| Paper | En el vault |
|---|---|
| Componente del arnés base | Apunte en «08 · Arnés / Arnés base», con `componente` y `estado: vigente` |
| Paso contrastivo de una historia | Decisión de Futuros «Arnés para HU-xx · ¿Qué cambiar?», con los criterios Pruebas verdes, Fallas, Vueltas, Minutos y Tokens |
| Referencia y candidatos | Opciones de esa decisión, con `alcance` (referencia, invariante o dominio) |
| Contraste observado | Consecuencias encadenadas con `lleva_a` |
| Corrida | Apunte con `pruebas_verdes`, `fallas`, `vueltas`, `minutos`, `tokens` y `sesion` |
| Evidencia | Relación `evidencia` `a_favor` o `en_contra` de la opción a la corrida |
| Componer | El camino elegido, con su motivo y los descartados |
| Entrada de la biblioteca | Apunte «Lección · …» en «08 · Arnés / Biblioteca», con «Cuándo aplica» y evidencia |
| Índice | El tema y la búsqueda por significado (`/api/semantica/buscar`) |
| Poda | `revisar`, la vista «Hoy», el estado `pospuesta` y la papelera |
| Promover al arnés base | Una decisión «¿Promover la lección X?» y «Mover a…» «Arnés base» |

Reglas:

- **Sin contraste, no entra.** Una lección `vigente` sin evidencia `a_favor` hacia una corrida es un hallazgo de
  `salud.mjs`, y `pruebas/salud.test.mjs` exige que el vault salga sano.
- **El arnés base solo cambia por una decisión elegida.** El agente no edita «Arnés base» por su cuenta.
- **Se escribe por la API del servidor del vault (4174)**, no a mano: queda en el diario de operaciones y se puede deshacer.
- **Al vault solo llegan números y el id de la sesión.** La captura cruda (`.ia/captura`) sigue fuera de git. Ni prompts
  ni textos de recursos.
- **El paso contrastivo se hace solo en historias grandes o de prioridad A**, con una iteración (k=1). Las demás corren con
  el arnés base y las lecciones que apliquen.

**Enmienda a la D-07.** `docs/` sigue siendo la documentación del proyecto y no se sincroniza con el vault. Lo que cambia es
el papel del vault de ejemplo: además de demostración de uso, es la fuente del arnés del agente.

Se descartó **una carpeta `.arnes/` aparte, con un `EXPERIENCE.md` por entrada y un índice a mano**, como en el paper.
Rompe la homoiconicidad: el arnés tendría otra forma que los datos de Telaraña, y habría que construir aparte el índice, la
búsqueda, la revisión y el registro de decisiones que el vault ya tiene.

## Consecuencias

- (+) No hay formato nuevo. Futuros ya guarda el registro que pide el paper: opciones, contraste, camino elegido y motivo
  de lo descartado.
- (+) La regla central del paper la verifican las pruebas, sobre los propios datos de la aplicación.
- (+) La telaraña dibuja de dónde salió cada lección.
- (−) El vault de ejemplo deja de ser solo una demostración. Crece con corridas y lecciones, y `salud.mjs` suma reglas.
- (−) Claude Code no lee el vault solo: hace falta `arnes.mjs` (hook `SessionStart`) para cargar el arnés base y las
  lecciones que aplican, y proyectar las skills a `.claude/skills/`, fuera de git.
- (−) El paso contrastivo cuesta unas 3,5 veces una historia en tokens. Por eso se limita a las grandes, empieza con un
  piloto de tres historias y tiene criterio de éxito.
- El trabajo queda en el backlog como G-46 a G-50.

## Ampliación del 2026-12-07 · El piloto no cumplió su criterio (G-48)

- **Resultado:** en las tres historias del piloto (G-55, G-56 y G-57), el camino elegido mejoró unos criterios y empeoró otros. Ninguna cumplió «mejora tres sin empeorar ninguno»: cero de tres, cuando se pedían dos. Ganó dominio en G-55 y G-57, e invariante en G-56.
- **Decisión, tomada en Futuros del vault de ejemplo** («¿Seguir con G-49 y G-50 después del piloto del arnés?»): G-49 y G-50 se descartan. «Arnés base» queda como está, y las lecciones de la Biblioteca siguen pospuestas.
- **Lo que sigue en pie:** el arnés base en el vault, su carga con `arnes.mjs` y la medida de cada sesión (G-46 y G-47). El paso contrastivo se puede usar a mano en una historia grande, porque en las tres historias integrar lo mejor de tres variantes dio un resultado mejor que cualquiera de ellas.
- **Por qué no alcanzó:** con una sola corrida por variante, los números son ruidosos. «Pruebas verdes» cuenta las pruebas escritas, no la cobertura, y «minutos» castiga escribir las pruebas primero. Además, en G-56 los números y la revisión ciega no coincidieron.

## Ampliación del 2026-12-07 · Lo que corrió el piloto frente al código de Harness²

El piloto se armó con un resumen del paper, sin leer el código. Después se leyó el repositorio
[`google-research/harness2`](https://github.com/google-research/harness2) (Apache 2.0, commit `6868817` del
2026-11-02: `harness2/core/recursion.py`, `selection.py`, `library.py` y `prompts.py`). El piloto se parece en la forma
(referencia, invariante, dominio, k=1, revisión a ciegas, biblioteca con evidencia), pero no reprodujo el método en cuatro
puntos:

| | Harness² | Piloto G-48 |
|---|---|---|
| De dónde salen los candidatos | Primero corre el arnés base. Después, un editor por dimensión lee esas trayectorias y propone cambios a los archivos del arnés (instrucción de sistema, guardas, memoria, skills, scripts, subagentes, plugins). Puede responder «mantener la base» | Fijados antes de correr: invariante, las tres reglas de G-55; dominio, un mapa del código. Las tres variantes corrieron a la vez, sin ver la de referencia |
| Composición | Un compositor lee la base, los dos candidatos y sus trayectorias, y escribe un arnés nuevo (une, adopta uno o mantiene la base). Ese arnés compuesto se corre otra vez: 4 corridas con k=1 | No hubo arnés compuesto. Se integró a mano el código (lo entregado), no el arnés, y no se volvió a correr |
| Qué se elige | Solo entre los arneses compuestos, sin la referencia. Con k=1 hay uno solo | El revisor eligió entre las tres entregas, con la referencia incluida |
| Cómo se mide la mejora | Con el juez del benchmark, sobre muchas tareas (LAB tiene 1.143) y contra la base. Al mejorar el arnés no se usa ningún puntaje | Cinco números del proceso (pruebas, fallas, vueltas, minutos, tokens), de una sola corrida, en tres historias |

Además, la biblioteca de Harness² no anota el veredicto de la elección. Anota qué hizo cada cambio
(`helped`, `hurt`, `no observed effect` o `confounded`, y prefiere `confounded` cuando una sola corrida lo respalda) y
como mucho una lección con `cue`, `lesson` y `evidence`, o `NO_ENTRY`.

**Qué cambia:** el «cero de tres» evalúa la adaptación del piloto, no Harness². La decisión de descartar G-49 y G-50 se
mantiene, porque se tomó con el criterio acordado antes de empezar. Si algún día se quiere probar el método de verdad,
hay que correr primero la referencia, proponer los candidatos desde esa trayectoria, componer un arnés y correrlo, y medir
contra un verificador (`node --test` y `verificar.js`) en más historias que tres. Las cifras de cabecera del paper
(+11,5 en WorkBuddy-Bench, +4,5 en JobBench y +11,8 puntos en LAB) coinciden con las del README del repositorio. Las
ablaciones no están en el repositorio.

## Ampliación del 2026-12-04 · Cómo se carga y se mide (G-47)

- **Dónde van los hooks:** en `.claude/settings.local.json`, por decisión del usuario: dentro del repositorio, fuera de git y solo en este computador. Quien clone el repositorio no los ejecuta. Se suman a los del plugin `sdlc-ia`, que ya escribe la captura (`.ia/captura`).
- **`SessionStart` → `node arnes.mjs`:** entrega el arnés base y las lecciones vigentes como contexto, y proyecta las skills a `.claude/skills/` (fuera de git). Lee los archivos del vault, sin el servidor.
- **`Stop` → `node arnes.mjs --stop`, en segundo plano:** corre `node --test` (unos 8 s) solo si el código cambió desde la última vez y anota cuántas pasan y fallan.
- **`scripts/metricas-arnes.mjs`:** resume cada sesión en números y, con `--crear`, la guarda como corrida en «08 · Arnés / Corridas». Las 7 sesiones anteriores quedaron como línea base.
