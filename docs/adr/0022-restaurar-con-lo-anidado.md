# ADR 0022 · Restaurar un tema con lo que tenía anidado

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-32 pide dos cosas:

1. al restaurar un tema desde la papelera, lo que colgaba de él al eliminarlo y sigue existiendo vuelve a colgar de él;
2. si un recurso se movió a otro tema mientras tanto, se le agrega el tema restaurado sin quitarle el nuevo.

Hasta ahora, eliminar un tema con anidados les cambiaba los padres («suben al padre del eliminado» o «dejan de colgar de él»), y el dato de quién colgaba se perdía. El archivo del tema en la papelera solo guardaba sus propios padres. El historial (ADR 0018) tiene el texto de antes, pero solo sirve para «Deshacer» la eliminación entera, no para restaurar después.

## Decisión

- **Anotar al eliminar.** Lo que va a la papelera y tiene anidados que se quedan guarda en su propio archivo, antes de moverlo, el campo `contenia`: una lista de `{ id, antes, despues }` con los padres de cada anidado antes y después de la eliminación. Se escribe en la misma operación anotada que la eliminación (ADR 0018): si se corta, se revierte todo, y «Deshacer» la eliminación devuelve el archivo sin el campo. Pasa igual al unir temas: el tema que se une con otro también va a la papelera con su anotación.
- **Restaurar con la anotación.** Para cada anidado que sigue existiendo, o que vuelve en la misma restauración:
  - si sus padres son los mismos que dejó la eliminación (`despues`), vuelven a ser los de antes (`antes`), sin los que ya no existen. Así, lo que «subió al padre del eliminado» deja ese padre que le puso la eliminación;
  - si cambiaron después, se conservan y se agrega el restaurado (criterio 2);
  - si agregar el restaurado formaría un ciclo (el anidado pasó a estar encima del tema), no se agrega.
- **Todo en una operación:** mover de la papelera, quitar `contenia` del archivo restaurado y reescribir los anidados van en la misma operación anotada. Si se corta, se revierte; «Deshacer» la restauración devuelve los anidados como estaban y el tema a la papelera con su anotación.
- **A la vista:** la entrada de la papelera muestra «Contenía · N» con los que siguen existiendo; el aviso al restaurar dice cuántos volvieron a colgar.

## Consecuencias

- La papelera sabe más que antes, sin ningún archivo nuevo: la anotación va en el frontmatter del recurso eliminado y desaparece al restaurarlo.
- Eliminar un tema actualiza su fecha de `modificado` (G-29), porque se reescribe antes de moverlo.
- Lo eliminado antes de G-32 no tiene anotación: al restaurarlo, se comporta como antes (solo vuelve él).
- Un anidado que se eliminó después y se restaura junto con el tema también vuelve a colgar de él; si se restaura solo, sin el tema, vuelve con los padres de su archivo.
- Comparar los padres con `despues` decide si «se movió mientras tanto». Si alguien lo movió y después lo devolvió exactamente a como estaba, cuenta como no movido. Es el resultado que se espera.
