# ADR 0005 · La vista previa de los links se obtiene de cada página

- **Estado:** Aceptada
- **Fecha:** 2026-12-01

## Contexto

El texto que Teams muestra bajo un link (título y descripción) no viene en la respuesta de Graph: lo arma el cliente de Teams. Sin él, 436 links quedaban titulados con su dirección.

## Decisión

Un paso aparte (`enriquecer.mjs`) visita cada link y guarda título, descripción y sitio en el campo `vista_previa`, separado de las notas del usuario. Solo reemplaza títulos que puso el programa. Para videos de YouTube usa su servicio público de datos. Si la página no responde, deduce un título del último tramo de la dirección.

## Consecuencias

- 485 de 618 links obtuvieron vista previa y 67 un título deducido.
- No se consultan direcciones internas ni sitios que exigen sesión (SharePoint, adjuntos).
- No se evade el bloqueo de sitios que rechazan lectores automáticos (57 casos, sobre todo Medium).
- La descripción es una foto del momento de la consulta; no se actualiza sola.
- La miniatura de la tarjeta no se descarga.
