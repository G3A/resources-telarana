---
id: "local-1796318903200-607b2a"
tipo: "nota"
titulo: "semantica.mjs: vectores con Ollama y caché"
padres: ["local-1796318902926-26772b"]
relaciones: [{"tipo":"implementa","a":"local-1796318903019-f2229c"}]
metacampos: {"estado":"hecha"}
creado: "2026-12-03T17:28:23.200Z"
modificado: "2026-12-03T17:28:23.245Z"
---

Pide los vectores a Ollama, en `127.0.0.1`, por tandas de 16 y los guarda en `_semantica.json`; solo recalcula lo que cambió. Apagada por defecto.
