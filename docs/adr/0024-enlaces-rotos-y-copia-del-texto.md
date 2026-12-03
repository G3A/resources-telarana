# ADR 0024 · Enlaces rotos y copia del texto de la página

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-30 pide tres cosas:

1. «Revisar enlaces», en la interfaz o con un script, marca cada link que no responde con la fecha de la revisión, sin borrarlo;
2. «Guardar copia del texto» deja el texto legible de la página en el recurso, separado de las notas del usuario;
3. a las dos acciones se aplican las reglas de seguridad de C-03 y G-07: solo direcciones públicas, validando la IP resuelta.

El servidor ya sale a internet para «Traer datos de la página» con `pedir()` de `enriquecer.mjs` ([ADR 0010](0010-papelera-creacion-y-subidas-desde-la-interfaz.md), G-07). Esa petición queda fuera de la cola de escrituras, porque espera a internet.

## Decisión

- **Un módulo, dos entradas.** `enlaces.mjs` tiene la comprobación, la copia y la revisión de una lista. Lo usan el servidor y el propio archivo como script (`node enlaces.mjs`, con respaldo previo como los demás scripts que escriben). Toda consulta pasa por `pedir()`: nunca direcciones internas, ni nombres que resuelvan a una red interna, ni sitios que piden iniciar sesión (SharePoint, OneDrive y similares).
- **Qué es «no responde»:** sin conexión, sin respuesta a tiempo, 404, 410, cualquier 5xx y los demás 4xx. Un 401, 403 o 429 responde: el sitio existe y pide permiso o que se espere. Una dirección interna o con sesión no se consulta y no se marca.
- **La marca** es el campo `enlace_revisado: { fecha, roto, motivo }` en el link. Se guarda también para los que responden, así una revisión nueva borra un «roto» viejo. El link no se toca de ninguna otra forma.
- **La revisión del servidor** (`POST /api/enlaces/revisar`, avance en `GET /api/enlaces/revision`) corre en segundo plano y fuera de la cola de escrituras:
  - un sitio a la vez, con 300 ms entre consultas, y hasta 6 sitios en paralelo;
  - una misma dirección se consulta una vez;
  - al final escribe todas las marcas en una operación anotada (ADR 0018), sin historial, y las anota como cambio para que la página se entere (G-24);
  - **no toca `modificado`** (G-29): revisar no es modificar, y si no, todos los links quedarían «tocados hoy»;
  - una revisión a la vez.
- **La copia del texto** es el campo `copia_pagina: { fecha, url, texto }`, en el mismo archivo, aparte del cuerpo (las notas):
  - el texto sale del HTML sin scripts, estilos, menús, pies ni formularios; si hay `<article>` o `<main>`, solo eso;
  - el título de la página encabeza la copia si el texto no empieza por él;
  - se guardan hasta 100 000 caracteres.
  Se pide fuera de la cola y se guarda dentro, en una operación que se deshace. Esta sí actualiza `modificado`: es una acción del usuario sobre ese recurso.
- **A la vista:**
  - «Revisar enlaces» en «Todos» y en la paleta (G-27), con su avance;
  - la ficha «No responden · N» filtra la lista, y cada fila lleva la marca «No responde»;
  - el detalle de un link tiene la sección «La página», con la última revisión, la copia plegada y «Guardar copia del texto» o «Actualizar la copia».

## Consecuencias

- La copia queda en el frontmatter, como una línea JSON larga. Viaja con el recurso (papelera, deshacer, vigilancia de G-24) sin archivos aparte, pero hace pesado el archivo de un link con una página larga.
- El buscador no busca dentro de las copias. Podría hacerlo después; hoy busca en el título, la dirección, el extracto y los metacampos.
- La verificación en Edge no lanza la revisión real (consultaría cientos de links en internet): la marca la escribe el «otro editor», como lo haría el script. La copia sí se prueba contra `example.com`, como la vista previa de C-03.
- Un sitio que bloquea a los robots con 403 queda como «responde»: no es un enlace roto, aunque no se pueda leer.
