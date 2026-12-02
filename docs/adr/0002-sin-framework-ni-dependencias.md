# ADR 0002 · Interfaz sin framework y servidor sin dependencias

- **Estado:** Aceptada; a revisar cuando se construyan Futuros o el editor de funciones
- **Fecha:** 2026-12-01

## Contexto

Se pidió una tecnología de interfaz que no obligue a actualizar cada año. El servidor solo necesita leer y escribir archivos y servir una página.

## Decisión

La interfaz es HTML, CSS y JavaScript nativos (módulos ES, sin paso de compilación). El servidor usa únicamente `node:http` y `node:fs`. Los scripts (extraer, enriquecer, unir, clasificar) tampoco tienen dependencias; el proyecto no tiene `package.json`.

## Consecuencias

- No hay versiones mayores que migrar ni cadena de suministro que vigilar.
- Lo que un framework da hecho (reactividad, componentes) se escribe a mano: la interfaz repinta listas completas en cada cambio.
- Todo el contenido se inserta como texto, nunca como HTML, porque los títulos y notas vienen de mensajes.
- Pantallas más complejas (árbol de futuros, editor por huecos, grafo) pueden justificar una librería puntual; se decidirá al construirlas.
- Para interpretar Markdown se decidió seguir sin librería ([ADR 0011](0011-incrustaciones-y-markdown-propio.md)).
