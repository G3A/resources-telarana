---
id: "local-1796246287478-27172b"
tipo: "nota"
titulo: "pruebas/scripts.test.mjs"
padres: ["local-1796241533024-8bd81c"]
relaciones: [{"tipo":"verifica","a":"local-1796241533713-1bb478"},{"tipo":"verifica","a":"local-1796241533720-89b69e"}]
metacampos: {"rol":"prueba","nivel":"unidad","comando":"node --test"}
creado: "2026-12-02T21:18:07.478Z"
---

Las funciones puras de `extraer.mjs` (decodificar el HTML de Teams, un recurso por link, nombres seguros) y de `enriquecer.mjs` (direcciones públicas, vista previa, título deducido). Las pruebas de `unir.mjs` pasaron el 2026-12-02 a [[local-1796246845128-bf43c6|pruebas/unir.test.mjs]].

Se corre con `node --test`. El 2026-12-02 tenía 8 pruebas.
