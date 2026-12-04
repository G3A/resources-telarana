---
id: "local-1796421098831-634afb"
tipo: "nota"
titulo: "Cómo se prueba"
padres: ["local-1796421098776-5a5dd4"]
metacampos: {"componente":"guía","estado":"vigente"}
creado: "2026-12-04T21:51:38.831Z"
modificado: "2026-12-04T21:51:38.839Z"
---

- `node --test` en la raíz: el servidor, los scripts y las reglas de la interfaz, sin instalar nada.
- `node pruebas/interfaz/preparar.mjs`: copia los datos y da los pasos para recorrer la aplicación en Edge con playwright-cli.
- `pruebas/interfaz/significado.js`: la búsqueda por significado encendida, con un Ollama de prueba.
- `node salud.mjs ejemplos/proyecto-desde-cero`: el vault de ejemplo debe salir sano.
