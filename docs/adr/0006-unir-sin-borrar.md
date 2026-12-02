# ADR 0006 · Unir duplicados y citas sin borrar archivos

- **Estado:** Aceptada
- **Fecha:** 2026-12-01

## Contexto

Había 23 direcciones guardadas más de una vez (29 copias) y 6 mensajes que citaban otro mensaje propio.

## Decisión

`unir.mjs` deja un recurso por dirección (el más antiguo) con las notas, fechas, padres y metacampos de las copias. Un comentario que cita otro mensaje pasa a las notas del recurso citado; si la respuesta trae su propio link o imagen, se anida bajo él. Los archivos retirados se mueven a `datos/_papelera/`. Por defecto solo simula; escribe con `--aplicar`.

## Consecuencias

- Ninguna operación de unión es irreversible: todo lo retirado se puede recuperar a mano.
- La papelera crece y nadie la vacía todavía.
- Solo se consideran duplicadas las direcciones idénticas; variantes con parámetros de seguimiento o barra final distinta no se unen.
