# ADR 0008 · Protecciones del servidor local

- **Estado:** Aceptada
- **Fecha:** 2026-12-01

## Contexto

El servidor escribe archivos del usuario y corre mientras el navegador visita otros sitios. Una página ajena podría intentar llamarlo.

## Decisión

Escucha solo en `127.0.0.1`. Rechaza peticiones cuyo anfitrión no sea el propio, exige una cabecera propia (`X-Telarana`) en todo lo que no sea lectura, valida el origen cuando viene, impide leer archivos fuera de sus carpetas y sirve la página con una política de contenido que bloquea scripts externos e insertados.

## Consecuencias

- Una página de otro sitio no puede modificar recursos ni leerlos desde su propio código.
- No hay usuarios ni contraseñas: cualquier programa que corra en el mismo computador puede usar el servicio.
- Si algún día el servidor ejecuta comandos o llama servicios (motor de funciones), estas protecciones no bastan y habrá que revisarlas.
- Desde el 2026-12-02 el servidor recibe archivos y hace una petición saliente por acción explícita; los límites que se agregaron están en el [ADR 0010](0010-papelera-creacion-y-subidas-desde-la-interfaz.md). Las cuatro protecciones de esta decisión tienen prueba automática en `pruebas/servidor.test.mjs`.
