# ADR 0019 · Repaso periódico y vista «Hoy»

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-31 pide que el conocimiento envejezca a la vista:

1. una decisión con fecha de revisión aparece en «Hoy» cuando llega esa fecha;
2. «Hoy» muestra la Bandeja, las revisiones que vencen y una selección de recursos sin tocar en 90 días;
3. «Sigue vigente» o «Archivar» sacan un recurso de esa selección, y la acción queda registrada.

G-29 ya registra la fecha de última modificación ([ADR 0004 ampliado](0004-modelo-de-recurso-y-anidacion.md)).

## Decisión

- **Fecha de revisión:** el campo `revisar` (`aaaa-mm-dd`) se pone desde el detalle, en la sección «Repaso». Vale para cualquier recurso, no solo para las decisiones: cuesta lo mismo y un link o una nota también se pueden querer revisar. Es una edición más: queda en el historial y se deshace (ADR 0018).
- **Las acciones de repaso** van por `POST /api/repaso { id, accion }`, anotadas en el historial (se deshacen). Cada una agrega `{ fecha, accion }` a `repasos` en el recurso, que es el registro que pide el criterio 3:
  - «Revisada» (`revisado`) quita `revisar` y anota cuál era;
  - «Sigue vigente» (`vigente`) guarda el recurso, así que actualiza `modificado` y lo saca de «sin tocar» por 90 días;
  - «Archivar» (`archivado`) pone `archivado` con la fecha; «Desarchivar», desde el detalle, lo quita.
- **«Archivar» solo marca:** saca el recurso de «Hoy» y el detalle lo muestra archivado, pero sigue en sus temas, en las listas y en el buscador. Ocultarlo de todas partes sería otra decisión, con sus propios problemas: dónde se ve, cómo se encuentra después.
- **La vista «Hoy»** es la primera entrada del árbol, con un número igual a lo que muestra (Bandeja, revisiones vencidas y selección). Las reglas están en `web/hoy.js`, sin DOM y probadas con un día fijo:
  - **Bandeja:** las primeras 5, con el link a todas.
  - **Revisiones:** las de hoy o anteriores, la más atrasada primero, con «Revisada».
  - **Sin tocar:** lo que no se guarda desde hace más de 90 días, sin temas, opciones, consecuencias ni archivados. Muestra una selección de 5 y el total. La selección mezcla el id con la fecha de hoy: cambia de un día a otro, pero no al recargar.
  - **El día es el local**, no el UTC, para que una revisión «de hoy» no aparezca un día antes o después.

## Consecuencias

- El repaso no necesita nada nuevo fuera de los archivos: `revisar`, `archivado` y `repasos` van en el frontmatter, y el historial cubre el «Deshacer».
- La aplicación sigue abriendo en la Bandeja, no en «Hoy». Abrir en «Hoy» es un cambio de una línea si con el uso conviene.
- Lo importado de Teams que nunca se tocó desde la aplicación cuenta desde su fecha de origen: al principio, casi todo está «sin tocar», y la selección de 5 por día lo reparte.
- «Sigue vigente» cambia `modificado`, así que el recurso sube en el orden «Modificado». Es coherente: alguien lo miró y decidió que sigue sirviendo.
