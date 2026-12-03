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
- Desde el 2026-12-03 (G-22, D-08 en el [ADR 0026](0026-decisiones-abiertas-de-la-version-2.md)) un marcador del navegador captura la página abierta sin aflojar nada: abre la ventana `/capturar` de la aplicación, que solo muestra, y el link se crea cuando el usuario pulsa «Guardar» en ella, con un `POST` del mismo origen y la cabecera propia. Se descartó un token para el marcador porque obligaba a aceptar peticiones de otros orígenes. `frame-ancestors 'self'` impide que una página ajena enmarque la ventana para que el usuario pulse sin saberlo.
