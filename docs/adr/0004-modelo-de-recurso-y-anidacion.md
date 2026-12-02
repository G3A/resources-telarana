# ADR 0004 · Modelo de recurso, identidad y anidación

- **Estado:** Aceptada
- **Fecha:** 2026-12-01

## Contexto

Un mensaje puede traer un link, una imagen, un adjunto, texto o varios a la vez. Se necesita anidar cualquier recurso bajo cualquier otro, sin límite de niveles.

## Decisión

Cada link, imagen o adjunto es un recurso; el resto del texto del mensaje queda como su nota. Un mensaje de solo texto es un recurso de tipo texto. Los temas son recursos de tipo `tema`. La identidad es el campo `id`; el nombre del archivo es solo un título saneado para Windows más un sufijo. La anidación se guarda en el hijo, en `padres` (una lista de ids): un recurso puede tener varios padres y el servidor rechaza los ciclos.

## Consecuencias

- El árbol es en realidad un grafo dirigido sin ciclos; un recurso aparece bajo cada uno de sus padres.
- Renombrar un recurso no rompe referencias, porque nada apunta al nombre del archivo.
- La compatibilidad con Obsidian queda como extra: las incrustaciones `![[...]]` tendrán que resolverse por id o título, no por nombre de archivo.
- `padres` es la única relación sin tipo. Las relaciones con tipo y atributos («lleva a», «evidencia») van en el campo `relaciones` desde el [ADR 0012](0012-relaciones-con-tipo-y-futuros.md).
- Los metacampos son un objeto libre de clave y valor por recurso; todavía no hay plantillas ni herencia.
