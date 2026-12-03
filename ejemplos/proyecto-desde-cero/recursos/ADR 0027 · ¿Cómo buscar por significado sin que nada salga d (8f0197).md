---
id: "local-1796318903928-8f0197"
tipo: "decision"
titulo: "ADR 0027 · ¿Cómo buscar por significado sin que nada salga del computador?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-03T17:28:23.928Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-03T17:28:24.176Z"
elegido: {"camino":["local-1796318903941-6f174f","local-1796318904041-41e04a","local-1796318904061-adca87"],"texto":"qwen3-embedding:0.6b en Ollama, en este computador → Nada sale del computador → Hay que instalar Ollama y unos 640 MB","fecha":"2026-12-03T17:28:24.176Z","motivo":"Se prueba sin riesgo: apagada por defecto, local y sin escribir en los recursos. Si no sirve, se apaga.","descartados":[{"camino":["local-1796318903974-e36a31","local-1796318904086-a2bf85"],"texto":"Un servicio de embeddings en la nube → El texto de los recursos sale del computador","motivo":"Contradice la Visión: nada sale del computador del usuario."}]}
---

## Contexto
El buscador compara palabras: no encuentra sinónimos. La Visión dejó la clasificación en reglas, sin IA, para que nada saliera del computador.

![[local-1796318903019-f2229c|HU-10]]

## Decisión
Un experimento apagado por defecto: el modelo `qwen3-embedding:0.6b` en Ollama, en el mismo computador. Solo busca: no clasifica, no mueve y no escribe en ningún recurso.

## Consecuencias
- (+) Encuentra por significado sin que nada salga del computador.
- (−) Hay que instalar Ollama y descargar unos 640 MB.
- (−) La primera vez calcula todos los recursos; después, solo lo que cambia.
