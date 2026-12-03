# ADR 0010 · Eliminar, crear y subir archivos desde la interfaz

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

Hasta ahora la aplicación solo organizaba lo importado de Teams: no se podía borrar nada, ni crear un link, una nota, una imagen o un PDF sin pasar por el chat. Tampoco se podía mover un recurso de un tema a otro ni unir dos temas. Construir eso obligó a decidir cómo se borra, cómo se deshace y qué se acepta como archivo.

## Decisión

- **Eliminar es mover a `datos/_papelera/`**, igual que en `unir.mjs` ([ADR 0006](0006-unir-sin-borrar.md)). El único borrado definitivo está en la vista «Papelera» (ver más abajo). La imagen o el PDF de un recurso eliminado va a `_papelera/imagenes/` o `_papelera/archivos/` solo si ningún otro recurso lo usa.
- **Los hijos nunca se eliminan en cascada.** Si lo eliminado tiene recursos anidados, hay que elegir: suben al padre del eliminado, o dejan de colgar de él (y quedan en la Bandeja si no tenían otro padre). Sin esa elección el servidor rechaza la operación completa.
- **Todo o nada.** Eliminar, mover y unir temas se validan enteros antes de escribir el primer archivo; si algo falla a mitad de camino, el servidor devuelve a su lugar lo que alcanzó a mover.
- **«Deshacer» inmediato, no historial.** Cada eliminación o unión devuelve un identificador con el que se puede revertir. El servidor recuerda las últimas 20 operaciones en memoria: al reiniciarlo ya no se pueden deshacer desde la interfaz, aunque los archivos siguen en la papelera.
- **La vista «Papelera» restaura y borra definitivamente** (agregado el 2026-12-02, a pedido del usuario). Lista los `.md` de `datos/_papelera/`, también los de sesiones anteriores y los que dejó `unir.mjs`. Restaurar devuelve el recurso y su imagen o PDF, y descarta los padres que ya no existen; lo que tenía anidado no vuelve a colgar de él. Borrar definitivamente quita del disco lo seleccionado, pide confirmación, no tiene «Deshacer» y solo actúa sobre archivos que ya están en la papelera; el adjunto se borra si ninguna otra entrada de la papelera lo usa. Las dos operaciones validan la selección completa antes de tocar un archivo.
- **Unir temas** pasa todo lo que cuelga del primero al segundo y manda el primero a la papelera. Se rechaza unir un tema con uno de sus propios subtemas.
- **Un cambio manual de padres borra `clasificado_por`**: el recurso deja de contar como clasificado por el programa. Si los padres no cambian (por ejemplo, anidar en un tema donde ya estaba), el campo se conserva.
- **Las subidas se validan por contenido.** Se aceptan PNG, JPG, GIF, WebP, BMP y PDF, reconocidos por sus primeros bytes y no por el nombre; máximo 20 MB. SVG queda fuera porque puede llevar scripts. El archivo se guarda con el inicio de su SHA-256 como nombre, de modo que uno idéntico no se duplica. Los PDF van a `datos/archivos/`.
- **«texto» y «nota» siguen siendo dos tipos.** «texto» es lo que vino de Teams; «nota», lo creado a mano. Unificarlos obligaría a reescribir los archivos existentes sin ganar nada hoy. Desde el 2026-12-03 (G-21, [ADR 0026](0026-decisiones-abiertas-de-la-version-2.md)) en pantalla se llaman «mensaje» y «apunte», para no confundirse con «las notas», el cuerpo de cualquier recurso; los archivos no cambiaron.
- **El servidor consulta internet solo por una acción explícita**: el botón «Traer datos de la página» del formulario de link. Reutiliza las reglas de `enriquecer.mjs` ([ADR 0005](0005-vista-previa-desde-la-pagina.md)): no consulta direcciones internas ni sitios que exigen sesión.

## Consecuencias

- Lo único irreversible desde la interfaz es «Borrar definitivamente» en la Papelera; todo lo demás se puede recuperar, también lo eliminado en sesiones anteriores.
- La papelera crece con cada eliminación hasta que el usuario la vacía.
- La opción «quedan en la Bandeja» solo quita el padre eliminado; un hijo con otro padre sigue en ese otro tema.
- El servidor ahora recibe archivos y hace peticiones salientes: las protecciones del [ADR 0008](0008-seguridad-del-servidor-local.md) siguen aplicando (cabecera propia, anfitrión, origen) y se suman el límite de tamaño y la verificación del tipo real.
- ~~La comprobación de dirección pública se hace sobre el nombre, no sobre la IP a la que resuelve: un nombre público que apunte a una dirección interna pasaría el filtro. Es el mismo límite que ya tenía `enriquecer.mjs`.~~ Resuelto el 2026-12-02 (G-07); ver «Ampliación».

## Ampliación del 2026-12-02 · filtro por la IP resuelta (G-07)

**Contexto.** El filtro miraba solo el nombre. Un nombre público podía resolver a `127.0.0.1` o a la red interna, y `fetch` volvía a resolverlo al conectar: aunque se validara la IP antes, el DNS podía responder otra cosa en la conexión (*DNS rebinding*).

**Decisión.** En cada salto (la dirección pedida y cada redirección), `enriquecer.mjs`:

1. valida el nombre como antes;
2. lo resuelve una vez y rechaza si **alguna** de las IP es interna, reservada o de multidifusión, en IPv4 o IPv6, incluidas las IPv4 dentro de IPv6;
3. conecta a la primera IP validada con `http`/`https` de Node y una opción `lookup` que entrega esa IP sin volver a resolver. El TLS y la cabecera `Host` siguen usando el nombre.

Se dejó `fetch` porque no permite fijar la IP sin agregar el paquete `undici`, y el proyecto no tiene dependencias ([ADR 0002](0002-sin-framework-ni-dependencias.md)). Si el nombre resuelve a una red interna, «Traer datos de la página» responde «La dirección apunta a una red interna: no se consultó.», igual que con un nombre interno.

**Consecuencias.**

- Ni la interfaz ni `enriquecer.mjs` pueden llegar a una dirección interna por un nombre público, ni siquiera con un DNS que cambie de respuesta.
- La petición usa HTTP/1.1 sin compresión, como ya hacía la vía de respaldo para cabeceras grandes (YouTube). Se comprobó contra example.com, GitHub (con redirección) y YouTube.
- El tiempo límite pasa a ser de inactividad del socket (12 s), no del total de la petición.
- Un proxy del sistema no se usa: tampoco lo usaba `fetch`.
- Pruebas: `pruebas/direcciones.test.mjs`, con un resolvedor simulado y sin salir a internet.
