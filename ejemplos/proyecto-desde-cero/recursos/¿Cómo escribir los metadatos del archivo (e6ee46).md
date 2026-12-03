---
id: "local-1796241533361-e6ee46"
tipo: "decision"
titulo: "¿Cómo escribir los metadatos del archivo?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-02T19:58:53.361Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
elegido: {"camino":["local-1796241533367-745b95","local-1796241533380-d3f3e2"],"texto":"Una clave por línea con el valor en JSON → Intérprete propio de 15 líneas, sin dependencias","fecha":"2026-12-02T19:58:53.415Z","motivo":"Sigue siendo legible como YAML y no agrega dependencias.","descartados":[{"camino":["local-1796241533373-b3b9b1","local-1796241533385-8d49af"],"texto":"YAML completo con una biblioteca → Primera dependencia del proyecto","motivo":"Contradice el ADR 0002: sin dependencias."}]}
modificado: "2026-12-03T17:28:22.493Z"
---

Subdecisión del ADR 0001: la abre su opción elegida, «Archivos Markdown con metadatos». No tiene número propio: en `docs/adr/` es parte del ADR 0001.

## Contexto
Cada recurso lleva sus datos arriba del archivo. El ADR 0002 pide no agregar dependencias.

## Decisión
Una clave por línea, con el valor escrito en JSON de una línea. Se lee como YAML y lo interpreta un código propio de 15 líneas.

## Consecuencias
- (+) Sin dependencias, y los archivos se siguen leyendo con cualquier editor.
- (−) No admite todo YAML: un archivo editado a mano con YAML complejo puede no leerse.
