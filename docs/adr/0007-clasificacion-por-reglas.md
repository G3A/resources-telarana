# ADR 0007 · Clasificación inicial por reglas, sin modelo de lenguaje

- **Estado:** Aceptada
- **Fecha:** 2026-12-01

## Contexto

Tras importar el historial había 715 recursos en la Bandeja; clasificarlos uno por uno no era viable. Se prefirió que nada saliera del computador.

## Decisión

`clasificar.mjs` asigna tema por palabras clave sobre el título (con más peso), la dirección, la nota y la vista previa. Lo que no coincide toma el tema del mensaje enviado con menos de 5 minutos de diferencia. Cada recurso registra el método en `clasificado_por`. Solo actúa sobre la Bandeja.

## Consecuencias

- Se clasificaron 636 recursos en 16 temas; 79 quedaron en la Bandeja.
- Es reproducible y gratuita, pero menos precisa que una lectura: los temas amplios («Pruebas», «Java y Spring Boot») reciben lo ambiguo y cada recurso queda en un solo tema.
- Los temas y sus palabras están escritos en el script; cambiarlos es editar código.
