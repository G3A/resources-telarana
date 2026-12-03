# ADR 0028 · Buscar imágenes por lo que se ve en ellas: un modelo de visión local las describe

- **Estado:** Aceptada
- **Fecha:** 2026-12-03

## Contexto

La búsqueda por significado ([ADR 0027](0027-busqueda-por-significado-con-ollama.md)) compara la pregunta con el *texto* de cada recurso. Una imagen solo aporta su título y sus notas. De las 48 imágenes de `datos/`, 42 no tienen notas propias, y lo que dicen por dentro (el texto de una diapositiva, un tuit, un diagrama) no se puede buscar. G-44 pide que se encuentren por su contenido.

Se compararon dos caminos con las mismas 6 imágenes (3 capturas del vault de ejemplo y 3 de `datos/`: un tuit, una diapositiva y un diagrama). Las 6 preguntas eran sobre algo que solo se ve dentro de la imagen («Mock server y pruebas de estrés», «Cucumber y documentación viva»…), y se midió en una GPU NVIDIA T600 de 4 GB.

| Camino | Imagen esperada en el 1.er puesto | Por imagen | 48 imágenes, la primera vez |
|---|---|---|---|
| Hoy: solo el título | 2 de 6 | — | — |
| **Describir con un modelo de visión** (`qwen3-vl:4b-instruct`) y buscar en esa descripción | **6 de 6** | unos 180 s | unas 2,4 h |
| Vector de la imagen misma con EmbeddingGemma 2 (`embeddinggemma-2`, multimodal) | 5 de 6 | unos 29 s | unos 25 min |

EmbeddingGemma 2 pone texto e imagen en el mismo espacio, pero obliga a usarlo también para el texto. Con las 10 consultas de texto del vault de ejemplo dio 6 de 10, contra 9 de 10 de `embeddinggemma` ([ADR 0027](0027-busqueda-por-significado-con-ollama.md)). Además, sus puntajes quedan juntos entre 0,55 y 0,79, así que no hay un mínimo que separe lo pertinente de lo ajeno. Mezclar los dos modelos no sirve: sus vectores están en espacios distintos y sus puntajes no se comparan.

Entre los modelos de visión se midieron `gemma3:4b`, `qwen3-vl:2b-instruct` y `qwen3-vl:4b-instruct`, con las mismas 6 imágenes y en español:
- **`qwen3-vl:4b-instruct`** fue el más preciso y el que mejor transcribió el texto: «Arquetipos», «@rauchg», «cucumber.io/docs/bdd».
- **`qwen3-vl:2b-instruct`**, un tercio más rápido, cometió errores sueltos: «Arquitectos», «@sears».
- **`gemma3:4b`** inventó cosas: vio el mapa de Futuros como «una herramienta de votación».

Las variantes de Qwen3-VL sin `-instruct` piensan antes de responder, ignoran `think: false` y devolvían la descripción vacía.

## Decisión

- **Un modelo de visión del mismo Ollama describe cada imagen:** por defecto `qwen3-vl:4b-instruct`. `TELARANA_VISION` elige otro, y `TELARANA_VISION=no` lo apaga. Se usan `POST /api/chat` con la imagen en base64, `temperature: 0`, hasta 300 tokens y una instrucción en español: qué es, de qué trata, y transcribir los títulos y frases importantes, en un máximo de 120 palabras.
- **La descripción entra al texto que se busca:** al final, como «Lo que muestra la imagen: …» (hasta 800 caracteres). El vector lo sigue calculando el modelo de texto (`embeddinggemma`), así que imágenes y texto se comparan en el mismo espacio y con el mismo puntaje mínimo.
- **Nada se escribe en los recursos:** las descripciones van en la caché `_semantica.json`, por el hash de la imagen y con el modelo de visión que las hizo. Una imagen idéntica no se describe dos veces. Si cambia el modelo de visión, se vuelve a describir. Si cambia el de texto, las descripciones se conservan.
- **Primero se busca, después se describe:** al arrancar se calculan los vectores de todo con el texto que hay. Luego, en segundo plano, se describen de a 5 las imágenes que falten, y se recalculan los vectores de cada tanda juntos. Mientras tanto, una imagen se encuentra por su título.
- **Si falla, no insiste:** sin el modelo de visión, o si una imagen no se puede describir, se avisa una vez («Se busca por su texto») y no se reintenta hasta reiniciar el servidor. El resto de la búsqueda sigue igual.
- **Se ve el avance:** la API devuelve `imagenes: { vision, total, descritas, describiendo, aviso }`, y la línea de «Por significado» dice cuántas imágenes están descritas.
- **Nada sale del computador:** el modelo de visión está en el mismo Ollama local que exige el [ADR 0027](0027-busqueda-por-significado-con-ollama.md).

## Consecuencias

- Las imágenes se encuentran por lo que dicen y muestran, no solo por su título.
- Hay que descargar el modelo (`ollama pull qwen3-vl:4b-instruct`, unos 3,3 GB). Sin él, todo funciona como antes y lo dice.
- **Es lento la primera vez:** con una GPU de 4 GB, unos 3 minutos por imagen, porque el modelo corre la mitad en la CPU. Tus 48 imágenes tomarían unas 2,4 horas, una sola vez y en segundo plano; cada imagen nueva, unos 3 minutos más.
- La descripción es un texto que se podría mostrar en el detalle o usar en la búsqueda por palabras. Por ahora solo se usa para buscar por significado.
- Se puede volver a evaluar EmbeddingGemma 2 si mejora en texto: el cambio estaría en `semantica.mjs` y en este ADR.
