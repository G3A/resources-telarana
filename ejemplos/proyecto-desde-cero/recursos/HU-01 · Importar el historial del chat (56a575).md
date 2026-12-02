---
id: "local-1796241533193-56a575"
tipo: "nota"
titulo: "HU-01 · Importar el historial del chat"
padres: ["local-1796241532990-4a4fc1"]
metacampos: {"prioridad":"Must","estado":"hecha","puntos":8,"iteracion":1}
creado: "2026-12-02T19:58:53.193Z"
---

**Como** usuario, **quiero** traer todo mi chat de Teams a archivos, **para** dejar de depender de buscar en Teams.

## Criterios de aceptación
1. *Dado* que inicié sesión con mi cuenta, *cuando* corro la importación, *entonces* cada mensaje queda como un archivo Markdown.
2. *Dado* un mensaje con varios links, *cuando* se importa, *entonces* cada link es un recurso aparte con el texto del mensaje como nota.
3. *Dado* que corro la importación dos veces, *cuando* termina, *entonces* no hay duplicados.
