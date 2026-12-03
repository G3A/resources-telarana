---
id: "local-1796318903087-e33906"
tipo: "nota"
titulo: "HU-12 · Saber si el vault está sano"
padres: ["local-1796241532985-d377bf"]
metacampos: {"prioridad":"Should","estado":"hecha","puntos":3,"iteracion":4}
creado: "2026-12-03T17:28:23.087Z"
modificado: "2026-12-03T17:28:23.106Z"
---

**Como** usuario, **quiero** que algo me diga qué referencias se rompieron y qué quedó a medias, **para** que el vault se pueda seguir leyendo y mejorando.

## Criterios de aceptación
1. *Dado* un link, una incrustación, un tema o una relación que apunta a algo que no existe, *cuando* reviso, *entonces* aparece con lo que hay que corregir.
2. *Dado* un metacampo con valores casi iguales o fuera de su tipo, *cuando* reviso, *entonces* aparece.
3. *Dado* un tema sin descripción, o algo «en curso» o «pendiente» sin fecha de revisión, *cuando* reviso, *entonces* aparece.
4. *Dado* este vault de ejemplo, *cuando* corren las pruebas, *entonces* sale sano.
