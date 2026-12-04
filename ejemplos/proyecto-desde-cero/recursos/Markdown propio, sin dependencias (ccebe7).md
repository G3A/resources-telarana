---
id: "local-1796421098815-ccebe7"
tipo: "nota"
titulo: "Markdown propio, sin dependencias"
padres: ["local-1796421098776-5a5dd4"]
metacampos: {"componente":"guarda","estado":"vigente"}
creado: "2026-12-04T21:51:38.815Z"
modificado: "2026-12-04T21:51:38.823Z"
---

La aplicación no instala nada: Node sin dependencias en el servidor y HTML, CSS y JavaScript nativos en la interfaz (ADR 0002).

- El intérprete de Markdown y las incrustaciones son propios (`web/markdown.js`, ADR 0011).
- Si algo parece pedir una librería, primero se intenta a mano; admitir una es otra decisión, en Futuros.
