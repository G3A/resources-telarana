---
id: "local-1796246845128-bf43c6"
tipo: "nota"
titulo: "pruebas/unir.test.mjs"
padres: ["local-1796241533024-8bd81c"]
relaciones: [{"tipo":"verifica","a":"local-1796241533726-6679d4"}]
metacampos: {"rol":"prueba","nivel":"unidad","comando":"node --test"}
creado: "2026-12-02T21:27:25.128Z"
---

Las funciones de `unir.mjs`, cada una por separado: leer el origen de un recurso, agregar una nota sin repetirla, pasar a nota el comentario que cita otro mensaje, juntar los links con la misma dirección, seguir la cadena de retirados y reapuntar los padres. Además ejecuta el script completo sobre una carpeta temporal: simulación, `--aplicar` y un comentario citado leído de `_crudo/`.

Se corre con `node --test`. El 2026-12-02 tenía 13 pruebas.
