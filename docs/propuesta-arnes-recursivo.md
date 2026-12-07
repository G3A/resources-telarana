# Propuesta · Un arnés homoicónico que se mejora por contraste (basado en Harness²)

Fecha: 2026-12-04. Estado: **aceptada** por el usuario el 2026-12-04 (opción 1): es el
[ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md), que enmienda la D-07 del
[ADR 0026](adr/0026-decisiones-abiertas-de-la-version-2.md). El trabajo está en el backlog como G-46 a G-50.

Fuente: Xu, Chen, CuiZhu y otros (Google Cloud AI Research), *Harness²: Recursive Agent Harnessing for an Open World*,
arXiv:2610.14224, octubre de 2026. Las cifras de ablación vienen de un resumen del paper y conviene confirmarlas contra el
texto antes de citarlas en el ADR.

## 1. En una frase

El arnés del agente que construye Telaraña se guarda **como recursos de Telaraña**, en el vault de ejemplo: los
componentes, las variantes que se prueban, las corridas, la decisión de qué combinar y las lecciones son apuntes,
opciones, consecuencias, evidencia y decisiones de Futuros. La aplicación lee, busca, dibuja, revisa y versiona su propio
proceso de mejora con las mismas operaciones con que maneja cualquier otro dato.

## 2. Qué dice el paper (lo que importa aquí)

- **Arnés** = todo lo que rodea a un modelo congelado: prompt de sistema, guardas, memoria, skills, guía de herramientas,
  scripts, subagentes y middleware (hooks).
- **Paso contrastivo por tarea (Φ)**: *proponer* (correr el arnés actual como referencia y proponer un candidato
  **invariante**, contra vicios generales del agente, y uno **de dominio**), *sondear* (correr cada candidato en la misma
  tarea y comparar con la referencia: arregló, no cambió o empeoró) y *componer* (combinar solo lo respaldado por el
  contraste y anotar por qué).
- **Recursión del mejorador**: una lección entra a la biblioteca **solo si un contraste de ejecución la respalda**. Cada
  entrada lleva cuándo aplica, la lección y la evidencia. La tarea siguiente arranca del arnés base y toma de la biblioteca
  solo lo que aplica.
- **Resultados**: con un paso, hasta +11,5 puntos (WorkBuddy-Bench) y +11,8 (LAB). Lo que más pesa son las skills y los
  scripts; el texto siempre cargado, poco. Sin biblioteca se pierden ~3 puntos.
- **Límites**: varias corridas por tarea, varianza, sesgo compartido del modelo, sin garantía de corrección.

## 3. La homoiconicidad como requisito

En Lisp, el programa y los datos tienen la misma forma, y por eso el programa puede leerse y reescribirse a sí mismo. Aquí
la propiedad es: **el arnés que mejora a Telaraña tiene la forma de los datos de Telaraña**. De eso se siguen tres cosas
que la versión anterior de esta propuesta (una carpeta `.arnes/` aparte) no tenía:

1. **Una sola representación.** No hay un formato nuevo para `EXPERIENCE.md`, ni un índice escrito a mano, ni un registro
   en JSON. Todo es un recurso Markdown con frontmatter ([ADR 0001](adr/0001-almacenamiento-en-archivos-markdown.md)).
2. **Las operaciones ya existen.** Anidar, mover, relacionar, buscar por palabras y por significado, ver la telaraña,
   repasar, eliminar a la papelera, deshacer y revisar la salud sirven igual para el arnés que para un proyecto.
3. **El paso contrastivo del paper ya es una decisión de Futuros.** Opciones con criterios, consecuencias encadenadas,
   evidencia a favor o en contra, camino elegido con su motivo y caminos descartados con el suyo: es el *componer* del
   paper, con el registro que pide, sin construir nada nuevo.

Ya pasa de manera informal: la «Retrospectiva · iteración 4» del vault dice «Qué probamos en la siguiente: correr
`node salud.mjs` antes de cerrar cada iteración». Eso es una lección de arnés de dominio, sin la corrida que la respalde.

## 4. El modelo: cada pieza del paper, como recurso del vault

Todo cuelga de un tema nuevo, **«08 · Arnés»**, con dos subtemas: «Arnés base» y «Biblioteca».

| Paper | En el vault | Tipo y campos |
|---|---|---|
| Componente del arnés base (H0) | Un apunte por componente en «Arnés base» | `nota`; `componente` (prompt, guarda, skill, guía, script, subagente, hook), `estado: vigente` |
| Paso contrastivo de una historia | Una decisión en Futuros: «Arnés para HU-13 · ¿Qué cambiar?» | `decision`, `clase: tecnica`; `criterios`: Pruebas verdes, Fallas, Vueltas, Minutos, Tokens |
| Referencia y candidatos | Tres opciones de esa decisión | `opcion`; `alcance` (referencia, invariante, dominio); cuerpo = el cambio propuesto |
| Contraste observado | Consecuencias encadenadas con `lleva_a` | `consecuencia`: «Deja de leer `servidor.mjs` entero», «Sin cambio», «Rompe la prueba X» |
| Corrida (el sondeo) | Un apunte por corrida, en el tema de la iteración | `nota`; `pruebas_verdes`, `fallas`, `vueltas`, `minutos`, `tokens` (número), `sesion` (id de la captura) |
| Evidencia del contraste | Relación de la opción a su corrida | `evidencia`, `sentido: a_favor` o `en_contra` |
| Componer | `elegido` de la decisión | `camino`, `motivo`, `descartados` con su motivo (ya existe) |
| Entrada de la biblioteca (`EXPERIENCE.md`) | Apunte «Lección · …» en «Biblioteca» | `nota`; `alcance`, `estado` (vigente o pospuesta), `revisar`; secciones «Cuándo aplica» y «Lección»; `evidencia` a las corridas |
| Índice de la biblioteca | El tema «Biblioteca» y `GET /api/semantica/buscar?q=<texto de la HU>` | — (ya existe) |
| Registro completo D_t | La decisión con sus corridas y la retrospectiva; la telaraña lo dibuja | — (ya existe) |
| Poda | `revisar` y la vista «Hoy»; pasar a `pospuesta` o a la papelera, que se puede restaurar | — (ya existe) |
| Promover al arnés base | Una decisión «¿Promover la lección X?» y, si se elige, «Mover a…» «Arnés base» | Queda en el diario de operaciones y se puede deshacer |

Las plantillas de cuerpo ([G-28](backlog.md)) dan el texto inicial de una corrida, una lección y una decisión de arnés:
son apuntes en el tema «Plantillas», sin código nuevo.

### Lo que la salud del vault exige (la regla del paper, como prueba)

`salud.mjs` suma dos reglas, y `pruebas/salud.test.mjs` falla si el vault de ejemplo no sale sano:

- **`leccionSinEvidencia`**: una lección `vigente` sin una relación `evidencia` `a_favor` hacia una corrida. Es la regla
  del paper («sin contraste, no entra»), verificada por la aplicación sobre sus propios datos.
- **`decisionDeArnesSinCorridas`**: una decisión de arnés con camino elegido y alguna opción sin corrida.

## 5. Cómo lo usa el agente

```mermaid
flowchart TD
    A([HU-xx lista para empezar]) --> P0["1 · arnes.mjs (SessionStart): lee «Arnés base»<br/>y las lecciones vigentes que aplican, con la búsqueda por significado"]
    P0 --> B{¿Grande o de<br/>prioridad A?}
    B -- No --> R0[2 · Construir con el arnés base + lecciones]
    B -- Sí --> D["2 · Crear la decisión «Arnés para HU-xx»<br/>con 3 opciones: referencia · invariante · dominio<br/>(API del 4174)"]
    D --> S[3 · Sondear: 3 worktrees, mismo modelo<br/>node --test · verificar.js · captura]
    S --> C["4 · Una corrida por opción, con evidencia a favor<br/>o en contra; consecuencias con lleva_a"]
    C --> E["5 · Componer = elegir camino en Futuros<br/>con motivo y descartados"]
    R0 --> RC[Corrida de la historia]
    E --> L{6 · ¿El contraste<br/>respalda una lección?}
    RC --> L
    L -- sí --> LB["Lección vigente en «Biblioteca»<br/>con evidencia y revisar"]
    L -- no --> X[Solo queda la corrida]
    LB --> H["7 · node salud.mjs ejemplos/proyecto-desde-cero<br/>y commit del vault"]
    X --> H
    LB -. cada 5 historias .-> PR["¿Promover? decisión en Futuros<br/>→ Mover a «Arnés base»"]
```

1. **Cargar.** Claude Code no lee el vault solo. Un hook `SessionStart` corre `arnes.mjs`, que usa `leerRecurso` de
   `servidor.mjs` (como `salud.mjs`) y entrega como contexto adicional los componentes `vigente` de «Arnés base» más los
   títulos y «Cuándo aplica» de las lecciones vigentes. Los componentes de tipo `skill` se proyectan a
   `.claude/skills/<slug>/SKILL.md`, que quedan fuera de git y llevan la cabecera «generado desde el vault: no editar
   aquí». La fuente es una sola: el vault.
2. **Escribir.** Las decisiones, corridas y lecciones se crean por la API del servidor del vault de ejemplo (puerto 4174),
   no editando archivos a mano. Así quedan en el diario de operaciones, se pueden deshacer y pasan por las mismas
   validaciones que cualquier recurso.
3. **Medir.** Un hook `Stop` agrega a `.ia/captura` el resultado de `node --test` (cuántas pasan y fallan) y
   `scripts/metricas-arnes.mjs` resume la sesión en los números de la corrida. La captura cruda sigue fuera de git; al
   vault solo llegan números y el id de la sesión.
4. **Cerrar.** `node salud.mjs ejemplos/proyecto-desde-cero` antes del commit (ya es la regla de la memoria del proyecto).

## 6. Arquitectura · N2 · Contenedores

```mermaid
flowchart LR
    U([Desarrollador]):::persona -->|pide la HU-xx| CC[Claude Code<br/>modelo congelado]:::sistema
    subgraph REPO [Repositorio resources-telaraña]
        AR[arnes.mjs<br/>proyecta el arnés]:::contenedor
        SRV[Servidor Telaraña<br/>vault de ejemplo · 4174]:::contenedor
        VAULT[(Vault de ejemplo<br/>08 · Arnés · Futuros · iteraciones)]:::bd
        SAL[salud.mjs<br/>+ leccionSinEvidencia]:::contenedor
        T[Verificadores<br/>node --test · verificar.js]:::contenedor
    end
    subgraph LOCAL [Solo en este computador]
        CAP[(Captura<br/>.ia/captura/*.jsonl)]:::bd
        WT[3 worktrees<br/>referencia · invariante · dominio]:::contenedor
        OLL[Ollama<br/>embeddinggemma]:::externo
    end
    CC -->|hook SessionStart| AR
    AR -->|leerRecurso| VAULT
    CC -->|REST / JSON + X-Telarana| SRV
    SRV -->|lee y escribe .md| VAULT
    SRV -->|/api/semantica/buscar| OLL
    CC -->|lanza subagentes| WT
    WT -->|corre| T
    WT -->|hooks PreToolUse, PostToolUse, Stop| CAP
    CAP -->|scripts/metricas-arnes.mjs → corridas| SRV
    SAL -->|revisa| VAULT
    classDef persona fill:#083F75,color:#fff,stroke:#083F75
    classDef sistema fill:#1061B0,color:#fff,stroke:#1061B0
    classDef contenedor fill:#23A2D9,color:#fff,stroke:#23A2D9
    classDef bd fill:#23A2D9,color:#fff,stroke:#23A2D9
    classDef externo fill:#8C8496,color:#fff,stroke:#8C8496
```

## 7. Fases

Cada una sirve sola; la 3 y la 4 se hacen solo si el piloto muestra ganancia.

**Fase 0 · El arnés base dentro del vault (1 a 2 días).**
- ADR 0030: el vault de ejemplo es, además de demostración, la fuente del arnés. Enmienda la D-07 solo en eso: `docs/`
  sigue siendo la documentación del proyecto.
- `_metacampos.json`: `componente` y `alcance` (lista); `pruebas_verdes`, `fallas`, `vueltas`, `minutos` y `tokens`
  (número).
- Tema «08 · Arnés» con «Arnés base» y «Biblioteca». En «Arnés base»: la definición de «hecho» en seis líneas, «nunca
  contra `datos/`», «Markdown propio, sin dependencias», y las tres lecciones de la memoria actual (vault vivo, curl sin
  UTF-8, heredoc que pierde barras) pasadas a apuntes. Esas tres entran como `pospuesta` hasta tener una corrida que las
  respalde, para cumplir desde el principio la regla de la evidencia.
- Plantillas «Corrida», «Lección» y «Decisión de arnés».
- Una pequeña reorganización: «Empieza aquí» y «Estado y próximos pasos» nombran el tema nuevo.

**Fase 1 · Cargar y medir (2 días).** `arnes.mjs` con su hook `SessionStart` y sus pruebas; hook `Stop` con el resultado
de `node --test`; `scripts/metricas-arnes.mjs`. Línea base: las 7 sesiones capturadas (3.523 eventos, 13 fallas de
herramienta, 7 pedidos de permiso), cargadas como corridas de la iteración en que ocurrieron.

**Fase 2 · Piloto con k=1 en tres historias.** Una decisión de arnés por historia, tres corridas en paralelo en worktrees
sobre copias de prueba (nunca `datos/`), y un agente que **no ve las opciones** compara los tres diffs de código contra la
definición de «hecho». Cuesta unas 3,5 veces una historia en tokens, no en tiempo.

**Fase 3 · Reglas de salud y poda.** `leccionSinEvidencia` y `decisionDeArnesSinCorridas` en `salud.mjs`, con caso que
cumple y caso que no. Cada lección lleva `revisar`; si en dos historias seguidas no muestra efecto, pasa a `pospuesta`.

**Fase 4 · Promover.** Cada cinco historias, las lecciones con evidencia en tres o más se proponen como decisión «¿Promover
la lección X?». Si se elige, se mueve a «Arnés base».

## 8. Cómo sabremos si sirvió

Son los mismos criterios de la decisión de arnés, así que se leen en la vista de filas de Futuros:

| Criterio | Fuente | Mejor si |
|---|---|---|
| Pruebas verdes al primer `node --test` | Hook `Stop` | Sube |
| Fallas de herramienta (`PostToolUseFailure`) | Captura | Baja |
| Vueltas: ediciones al mismo archivo tras una falla | Captura | Baja |
| Minutos hasta el primer verde | Captura | Baja |
| Tokens | Uso de la sesión | No sube más de 1,5× fuera del piloto |
| Criterios del DoD cumplidos al cerrar | Corrida | Sube |

**Éxito del piloto**: en dos de tres historias, el camino elegido mejora tres criterios sin empeorar ninguno. Si no, quedan
la Fase 0 y la 1, y el resto se archiva con una decisión descartada que diga por qué (también en el vault).

## 9. Riesgos

- **Enmienda a la D-07.** El 2026-12-03 se decidió que el vault de ejemplo es una demostración y no una copia de `docs/`.
  Esto le da un segundo rol: fuente del arnés. Hay que decidirlo en el ADR 0030, no de hecho.
- **Repositorio público.** El vault está en git. Las corridas guardan números y el id de la sesión, nunca prompts, textos
  de recursos ni rutas personales. La captura cruda sigue fuera de git.
- **Un arnés que se edita a sí mismo.** El agente cambia el texto que lo guía. Protección: lo que está en «Arnés base» solo
  cambia por una decisión elegida en Futuros. Esa decisión se aprueba a mano y deja el commit visible.
- **Costo y varianza.** Unas 3,5 veces el costo en el piloto; tres corridas son poca muestra. Por eso la evidencia en dos
  historias y la regla de salida.
- **Sesgo compartido.** El mismo modelo propone, ejecuta y juzga. Se compensa con criterios medidos y un selector que no ve
  las opciones.
- **Dependencia del servidor del 4174.** Si no está andando, `arnes.mjs` igual lee los archivos (solo lectura); escribir
  espera al servidor.
- **Texto siempre cargado.** Lo que proyecta `arnes.mjs` en cada sesión se paga en cada llamada: componentes cortos, y lo
  largo como skill bajo demanda.

## 10. Decisiones que pide

1. ~~¿Se enmienda la D-07 para que el vault de ejemplo sea también la fuente del arnés (ADR 0030)?~~ Sí, 2026-12-04.
2. ¿Se hacen ya la Fase 0 y la 1? (Recomendado: sí.)
3. ¿Qué tres historias entran al piloto?
4. ¿Tope de tokens por historia del piloto?

## 11. Qué queda sin confirmar

- Las cifras de ablación del paper. El repositorio de código (`google-research/harness2`) se leyó el 2026-12-07, después
  del piloto. Las cifras de cabecera coinciden y el método difiere del piloto en cuatro puntos: los candidatos salen de
  la trayectoria de la referencia, se compone un arnés nuevo y se vuelve a correr, la referencia no entra a la elección y
  la mejora se mide con un juez sobre muchas tareas. El detalle está en el
  [ADR 0030](adr/0030-arnes-homoiconico-en-el-vault.md), ampliación «Lo que corrió el piloto frente al código de Harness²».
- Qué hook escribe hoy `.ia/captura`: no aparece en `~/.claude/settings.json` ni en los plugins revisados.
- Si el contexto adicional de `SessionStart` alcanza para el arnés base o conviene también un `CLAUDE.md` mínimo que solo
  diga «el arnés está en el vault».
