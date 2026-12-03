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

## Ampliación del 2026-12-02 · Fecha de última modificación (G-29)

- **Decisión:** cada vez que la aplicación guarda un recurso, el servidor escribe `modificado` (fecha ISO) en su frontmatter. Vale para crear, editar, anidar, mover, relacionar o restaurar, porque todas pasan por la misma función de guardado.
  - «Deshacer» no pasa por ella: devuelve el archivo exacto, con la fecha de modificación que tenía ([ADR 0018](0018-diario-de-operaciones.md)).
  - Un guardado sin cambios no la toca.
- **Sin `modificado`:** lo importado de Teams y lo editado por fuera no la tienen. Para ordenar y filtrar cuenta su fecha: la del mensaje de origen o `creado`.
  - Se descartó la fecha del archivo en el disco: los scripts de reclasificación la dejaron en el 2026-12-02 para casi todo, y «sin tocar en más de 90 días» no habría mostrado nada.
  - Los scripts (`clasificar`, `unir`, `enriquecer`) no la marcan: el criterio habla de cambios hechos desde la aplicación.
- **Consecuencias:**
  - La lista se ordena por «Fecha» (cuándo llegó o se creó) o por «Modificado», y el orden se recuerda en el navegador.
  - El filtro «Sin tocar en más de» 30, 90 o 180 días o 1 año deja lo que no se guardó en ese tiempo. Es lo que G-31 necesita para su selección de 90 días.
  - Editar un archivo por fuera no cuenta como «tocado» hasta que la aplicación lo guarde.
