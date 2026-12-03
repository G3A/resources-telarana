---
id: "local-1796246287504-bd085e"
tipo: "nota"
titulo: "pruebas/interfaz/verificar.js"
padres: ["local-1796241533024-8bd81c"]
relaciones: [{"tipo":"verifica","a":"local-1796241533745-30cdbc"},{"tipo":"verifica","a":"local-1796241533739-647f1b"},{"tipo":"verifica","a":"local-1796241533752-b5dfcd"},{"tipo":"verifica","a":"local-1796241533770-2f2251"},{"tipo":"verifica","a":"local-1796241533776-11cc69"},{"tipo":"verifica","a":"local-1796318903119-67b8d1"},{"tipo":"verifica","a":"local-1796318903157-c147e6"},{"tipo":"verifica","a":"local-1796318903250-c6953f"}]
metacampos: {"rol":"prueba","nivel":"interfaz","comando":"preparar.mjs + playwright-cli"}
creado: "2026-12-02T21:18:07.504Z"
modificado: "2026-12-03T17:28:23.598Z"
---

Recorre la aplicación en Edge sobre una copia de los datos, con playwright-cli: el árbol y su conteo, el buscador, las incrustaciones, Futuros (mapa y filas), el marcador del navegador, las plantillas y los nombres de los tipos, entre otras. Cada comprobación lleva el código de la historia del backlog del repositorio (`docs/backlog.md`), no el de las historias de este vault.

Se corre con `node pruebas/interfaz/preparar.mjs` y los pasos que imprime. El 2026-12-03 dio 282 de 282 comprobaciones.
