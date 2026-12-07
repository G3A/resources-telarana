# ADR 0031 · Respaldo automático de lo que se cambia desde la interfaz: una copia al día, si algo cambió, con las últimas 14

- **Estado:** Aceptada
- **Fecha:** 2026-12-04
- **Amplía:** el respaldo de los scripts (G-04) y la D-05 (`datos/` fuera de git)

## Contexto

`datos/` está fuera de git (D-05) y sus únicas copias eran las de `respaldos/`, que solo hacen los scripts antes de escribir (G-04, `respaldo.mjs`). Lo que se edita, mueve, une o sube desde la pantalla no se respaldaba. El diario de operaciones ([ADR 0018](0018-diario-de-operaciones.md)) deshace las últimas 50 operaciones y la papelera guarda lo eliminado, pero ninguno de los dos sirve si se daña o se borra la carpeta, o si el error se nota semanas después.

G-55 pide una copia diaria hecha por el servidor, con un tope de copias, que avise si falla sin detener la aplicación y que se pueda revisar sin pisar los datos.

## Decisión

- **El servidor respalda al arrancar y revisa cada hora** (`respaldarInterfaz()` en `respaldo.mjs`). Copia `recursos/`, `imagenes/` y `archivos/` a `respaldos/interfaz-<fecha>/` cuando se cumplen las dos condiciones:
  - el último respaldo de la interfaz **de esa carpeta de datos** tiene más de un día;
  - algo cambió desde él.
- **Al arrancar, la copia va antes de aceptar escrituras:** después de recuperar las operaciones a medias (G-05), para copiar un estado coherente, y antes de abrir el puerto.
- **Mientras el servidor sigue abierto, la revisión de cada hora entra a la cola de escrituras**, así la copia no se cruza con una operación a mitad. Revisar cada hora, y no a una hora fija del día, cubre un computador que se suspende o un servidor que se abre a ratos.
- **«Algo cambió» se sabe por una huella**, sin leer ningún archivo: la ruta, el tamaño y la fecha de cada archivo de las tres carpetas, resumidos en SHA-256. Se guarda en la ficha del respaldo. Si la huella es igual a la del último, no se copia nada.
  - La misma regla vale al arrancar: reiniciar el servidor sin haber cambiado nada no deja una copia repetida, que además empujaría fuera del tope a una copia distinta.
  - Una carpeta de datos nueva y vacía no deja un respaldo vacío.
- **La copia se comprueba como la de los scripts:** cada subcarpeta debe quedar con la misma cantidad de archivos y de bytes.
- **Cada respaldo lleva su ficha**, `_respaldo.json`, con `hecho_por: "interfaz"`, la carpeta de datos, la fecha, la huella y la cantidad de archivos. Se escribe al final:
  - una copia cortada a mitad no tiene ficha, así que no cuenta como el último respaldo ni reemplaza al anterior;
  - si la copia falla, se borra lo que alcanzó a copiar.
- **Se guardan los últimos 14 respaldos de la interfaz de cada carpeta de datos** (`TELARANA_RESPALDOS_INTERFAZ` cambia la cantidad, y con `0` no se respalda; un valor que no sea un entero de 0 en adelante se avisa y se usan 14). Los más viejos se borran solo después de hacer uno nuevo y bueno.
  - Solo cuentan y solo se borran carpetas con el nombre exacto `interfaz-AAAAMMDD-HHMMSS`, con ficha de `hecho_por: "interfaz"` y de la misma carpeta de datos. El vault de ejemplo y tus datos pueden compartir `respaldos/` sin pisarse.
  - Los respaldos de los scripts (`unir-…`, `clasificar-…`, `enriquecer-…`) siguen sin borrarse nunca (G-04.3), y una carpeta `interfaz-…` hecha a mano, sin ficha, tampoco se toca.
- **Si la copia falla** (disco lleno, carpeta sin permiso), el servidor:
  - lo dice en la consola;
  - lo informa en `GET /api/operaciones` y en cada `GET /api/cambios`, en `respaldo: { ultimo, revisado, error, apagado, noBorrados }`. `ultimo` es el último respaldo bueno, aunque la copia de ahora haya fallado;
  - sigue funcionando y lo vuelve a intentar en la revisión siguiente, sin esperar un día.

  La interfaz lo avisa una vez por falla: al cargar, en el mismo aviso que las operaciones recuperadas para que uno no tape al otro, y con la página abierta, en la consulta de cambios de cada 10 s. Un respaldo viejo que no se pudo borrar también queda a la vista en «Historial». En «Historial» queda a la vista, en ámbar, con la fecha del último respaldo bueno. Sin falla, «Historial» dice cuándo fue el último respaldo y dónde quedó.
- **Revisar un respaldo:** `node respaldo.mjs --restaurar <carpeta> --en <destino>` copia las tres carpetas de un respaldo, de la interfaz o de un script, a otra carpeta:
  - `<carpeta>` es la ruta del respaldo o su nombre dentro de `respaldos/`;
  - `<destino>` debe ser una carpeta nueva o vacía, fuera de `datos/` y de la de `TELARANA_DATOS`, comparando también las rutas reales: un enlace o un junction hacia los datos no pasa. Si no, se niega sin copiar nada.

  Volver al respaldo sigue siendo a mano (detener el servidor y copiar), como en G-04. Así, restaurar nunca pisa los datos por un error de tipeo.
- **Dónde quedan:** en `respaldos/` del proyecto (fuera de git) o en `TELARANA_RESPALDOS`.
  - En Docker, `telarana-mio` monta `./respaldos` del equipo en `/respaldos` (con `create_host_path: true`) y fija `TELARANA_RESPALDOS=/respaldos`: los respaldos quedan junto a los de los scripts, sobreviven al contenedor y quedan **fuera** de la carpeta de datos, así no se pierden con ella. `telarana-ejemplo` lleva `TELARANA_RESPALDOS_INTERFAZ=0`: el vault de ejemplo está en git.
  - Las pruebas pasan una carpeta temporal (`iniciar({ respaldo: { base, maximo, ahora, cada } })` y `arrancar()` de `pruebas/ayuda.mjs`). Ninguna escribe en `respaldos/` ni en `datos/`. La verificación en Edge arranca con `TELARANA_RESPALDOS` apuntando a un archivo, para ver el aviso de la falla.

## Consecuencias

- Lo hecho desde la pantalla tiene una red de seguridad de dos semanas, aparte de «Deshacer» y la papelera. La pregunta abierta de D-05 (¿los datos entran a git?) pierde urgencia, pero sigue abierta.
- El costo es una copia completa de las tres carpetas por día de uso. Con el vault actual son unos pocos MB por copia; con 14 copias, decenas. Si `imagenes/` o `archivos/` crecen mucho, habrá que pensar en copias incrementales o enlaces duros. Por ahora no.
- Arrancar tarda lo que tarda la copia, una vez al día. Revisar cada hora cuesta un `stat` por archivo, solo cuando ya pasó el día.
- Un vault en una carpeta montada desde Windows en Docker copia más lento (unos 2 ms por `stat`), pero es una vez al día.
- La fecha del nombre es la hora local, como en los respaldos de los scripts; la de la ficha, ISO en UTC. El orden y el «más de un día» salen de la ficha.

## Cómo se eligió esta implementación

G-55 fue la primera historia del piloto del paso contrastivo (G-48, [ADR 0030](0030-arnes-homoiconico-en-el-vault.md)). Tres variantes la construyeron por separado, con el mismo modelo y distinto arnés. Un revisor que no sabía cuál era cuál eligió la del arnés de dominio. Al integrarla se tomó lo mejor de las otras dos y se corrigió lo que encontró el revisor:

- Los respaldos en Docker van a un montaje aparte, no dentro de los datos, como proponían las otras dos.
- Un respaldo con fecha futura ya no bloquea los siguientes.
- La falla se avisa también con la página abierta, por `/api/cambios`.
- Si la copia falla, se sigue mostrando el último respaldo bueno. Un respaldo viejo que no se pudo borrar se avisa.
- Se suman `hecho_por` y el nombre exacto, de otra variante.
- `--restaurar` compara rutas reales.
- `0` apaga el respaldo.
