---
id: "local-1796241533250-c8986d"
tipo: "nota"
titulo: "Modelo de datos: el recurso"
padres: ["local-1796241532999-072107"]
metacampos: {"estado":"vigente"}
creado: "2026-12-02T19:58:53.250Z"
---

## Archivo
```markdown
---
id: "local-1764600000000-a1b2c3"
tipo: "link"
titulo: "Guía del modelo C4"
url: "https://c4model.com/"
padres: ["<id de un tema>"]
metacampos: {"prioridad":"alta"}
---

La nota, en Markdown.
```

## Reglas
- Un valor por línea, en JSON: se lee con un intérprete de 15 líneas, sin una biblioteca de YAML.
- `padres` es una lista: un recurso puede estar en varios temas. No se permiten ciclos.
- El nombre del archivo es el título más el final del id: legible y sin choques. ^nombres

## Futuros
Las opciones y consecuencias guardan `relaciones`: `lleva_a` (con condición), `evidencia` (a favor o en contra) y `abre` (otra decisión). Los futuros no se guardan: se calculan recorriendo `lleva_a`.
