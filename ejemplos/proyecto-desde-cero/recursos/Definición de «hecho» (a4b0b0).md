---
id: "local-1796421098781-a4b0b0"
tipo: "nota"
titulo: "Definición de «hecho»"
padres: ["local-1796421098776-5a5dd4"]
metacampos: {"componente":"guía","estado":"vigente"}
creado: "2026-12-04T21:51:38.781Z"
modificado: "2026-12-04T21:51:38.790Z"
---

Una historia está hecha cuando cumple las seis:

1. Pruebas automáticas en `pruebas/`, sobre carpetas temporales.
2. Lo que cambia en pantalla, verificado en Edge con `verificar.js`: dos corridas sobre copias nuevas, con el código final.
3. Un paso nuevo de `verificar.js` espera un dato (`aviso`, `detalleListo`, `hasta`), nunca un tiempo fijo.
4. Un ADR nuevo o ampliado si cambia una decisión de arquitectura.
5. Al cerrar, el plan, el backlog y `pruebas/interfaz/LEEME.md` quedan al día con las cifras.
6. Un commit por historia, con autor G3A y el correo vacío.
