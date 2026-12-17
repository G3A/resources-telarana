---
id: "local-1797544161698-04e4a6"
tipo: "decision"
titulo: "¿Puede salir de tu computador el contenido de datos/?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-17T21:49:21.698Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-17T22:28:26.835Z"
elegido: {"camino":["local-1797544161782-79c0b5","local-1797544161792-20256d"],"texto":"Solo los temas que elijas → Hay que marcar qué temas puede leer","fecha":"2026-12-17T22:28:26.829Z","motivo":"Lo eligió el usuario el 2026-12-17. Se construye en G-63: los temas que el bibliotecario puede leer se enlazan en la descripción del tema «Bibliotecario».","descartados":[{"camino":["local-1797544161737-4df8c9","local-1797544161749-733e7e"],"texto":"Sí: Claude Code lo lee y lo envía a Anthropic → El bibliotecario trabaja con todo tu contexto","motivo":"El usuario prefirió elegir qué temas salen del computador."},{"camino":["local-1797544161843-735d26","local-1797544161854-7d4ca2"],"texto":"No: el bibliotecario trabaja solo en el vault de ejemplo → Tu vault real se queda sin bibliotecario","motivo":"El usuario quiere usar el bibliotecario en su vault real."}]}
---

Abierta: la responde el usuario. Claude Code envía a Anthropic lo que lee. La búsqueda por significado se dejó en un Ollama local justo para que nada saliera (ADR 0027). Hasta que se elija un futuro, el bibliotecario no lee `datos/`.
