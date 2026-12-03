# ADR 0027 · Búsqueda por significado como experimento: `qwen3-embedding:0.6b` en Ollama, apagada por defecto

- **Estado:** Aceptada (experimento)
- **Fecha:** 2026-12-03

## Contexto

El buscador y las sugerencias (G-25, ADR 0013 y 0021) comparan palabras: no encuentran sinónimos ni traducciones, y con un título genérico traen sugerencias flojas. G-41 pide probar una búsqueda por significado con un modelo local, que se pueda apagar y que no saque nada del computador. Antes de construirla, este ADR elige el modelo y fija cómo convive con el [ADR 0007](0007-clasificacion-por-reglas.md), que dejó la clasificación en reglas, sin modelo, para que nada saliera del computador.

El usuario eligió el modelo el 2026-12-03 ([ADR 0026](0026-decisiones-abiertas-de-la-version-2.md)) después de preguntar cuál rinde mejor en español. No hay un ranking solo de español. En el promedio multilingüe MMTEB, que incluye español, `qwen3-embedding:0.6b` tiene 64,33 y es el mejor de menos de 1 GB. También se consideraron `bge-m3` (unos 1,2 GB, muy estable en varios idiomas) y `embeddinggemma` (unos 620 MB). `nomic-embed-text` se descartó porque rinde poco fuera del inglés.

## Decisión

- **Quién calcula:** Ollama, en el mismo computador, por `POST /api/embed` (`model` e `input` en lista; devuelve vectores de largo 1). El servidor no agrega dependencias (ADR 0002): es una petición HTTP local.
- **Nada sale del computador:** la dirección de Ollama (`TELARANA_OLLAMA`, por defecto `http://127.0.0.1:11434`) solo se acepta si es `127.0.0.1`, `localhost` o `[::1]`. Con otra dirección, la búsqueda queda apagada y el servidor dice por qué.
- **Apagada por defecto:** se enciende arrancando el servidor con `TELARANA_SEMANTICA=1`. Apagada, el servidor no llama a Ollama, no escribe nada nuevo y la interfaz no muestra nada nuevo: `GET /api/semantica` responde `{ activa: false }` y la página sigue igual que antes.
- **Qué se calcula:** un vector por recurso, con su título, el sitio y la descripción de la vista previa, y el comienzo de sus notas en texto plano (hasta 2000 caracteres). Las consultas llevan la instrucción que pide Qwen3 (`Instruct: …` y `Query: …`, en inglés, como recomienda el modelo); los recursos van sin instrucción.
- **Ampliado el 2026-12-03, después de medir con el modelo real:**
  - El texto lleva, debajo del título, el tipo con su nombre en pantalla y los temas o la decisión de los que cuelga (`Tipo: apunte · Temas: 07 · Seguimiento`).
  - Las opciones y consecuencias de Futuros ya no tienen vector propio. Sus títulos van al final del texto de su decisión (`Opciones y consecuencias: …`), así que buscar lleva a la decisión.
  - Motivo: solas eran una línea que se parecía a cualquier consulta y quedaban arriba, y un título corto sin contexto no se encontraba.
  - Con las mismas 10 consultas sobre el vault de ejemplo:
    - entre los 3 primeros, de 6 a 7;
    - en el primer puesto, de 1 a 3;
    - recursos indexados, de 170 a 114;
    - tiempo de indexar, de 203 s a 142 s.
- **Modelo elegible (2026-12-03):** `TELARANA_MODELO` cambia el modelo de Ollama; por defecto sigue `qwen3-embedding:0.6b`. La instrucción `Instruct: … Query:` se agrega solo con Qwen3-Embedding; otros modelos reciben la consulta tal cual. La caché guarda el modelo: si cambia, se recalcula todo.
  - Comparado con `bge-m3` (1,2 GB) con las mismas 10 consultas: entre los 3 primeros, 6 de 10 con `bge-m3` y 7 de 10 con Qwen3; en el primer puesto, 5 contra 3.
  - `bge-m3` acierta las abstractas que Qwen3 no: «qué falta por hacer» → «Estado y próximos pasos», «vocabulario del proyecto» → Glosario, «lecciones aprendidas» → una retrospectiva. Falla en las concretas que Qwen3 acierta: el grafo, la base de datos relacional y la IA.
  - Con `bge-m3`, indexar tardó 295 s contra 142 s. Las consultas tardaron entre 0,1 y 10 s, sin una causa confirmada; con Qwen3, unos 340 ms.
  - Ninguno es claramente mejor: el valor por defecto no cambia hasta probar con `datos/`.
- **Dónde se guarda:** en `<datos>/_semantica.json`, como caché: el modelo y, por recurso, la huella del texto (SHA-1) y el vector en Float32 codificado en base64. Si el texto o el modelo cambian, se recalcula; lo que ya no existe se borra de la caché. Está fuera de git y se puede borrar sin perder nada. No es un recurso: no pasa por `guardar()` ni por el diario de operaciones.
- **Cuándo se calcula:** al arrancar (encendida) y cuando cambian recursos, en segundo plano y por tandas de 16. Buscar usa lo que ya está calculado y dice cuántos faltan.
- **Cómo convive con el ADR 0007:** no lo reemplaza. La clasificación de `clasificar.mjs`, los temas sugeridos (G-25) y las sugerencias de evidencia (E-G) siguen por reglas. La búsqueda por significado es solo otra forma de buscar, que el usuario elige; no clasifica, no mueve y no escribe en ningún recurso.

## Consecuencias

- Hay que instalar Ollama y descargar el modelo (`ollama pull qwen3-embedding:0.6b`, unos 640 MB). Sin eso, encendida, la interfaz dice que Ollama no responde y el buscador normal sigue funcionando.
- La primera vez se calculan todos los recursos: con unos 700, de uno a varios minutos según el computador. Después solo lo que cambia.
- La caché ocupa unos 4 KB por recurso (1024 números): unos 3 MB con 700 recursos.
- Si el experimento sirve, se puede probar después para los temas sugeridos o las sugerencias de evidencia; eso sería otra decisión, que revisaría el ADR 0007.
