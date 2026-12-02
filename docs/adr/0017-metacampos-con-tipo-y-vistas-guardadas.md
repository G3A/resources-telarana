# ADR 0017 · Metacampos con tipo y vistas guardadas, como configuración de la carpeta de datos

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

Los metacampos son libres desde la primera versión: cualquier nombre y cualquier valor de texto, número o sí/no ([ADR 0004](0004-modelo-de-recurso-y-anidacion.md)). La D-04 decidió no hacer plantillas, así que siguen libres. G-20 pide tres cosas:

1. asignar un tipo a un metacampo (texto, número, fecha o lista) y marcar, sin borrarlos, los valores que no calzan;
2. filtrar desde el buscador por metacampo (`estado:pendiente iteracion:3`), con `horas>4` comparado como número;
3. guardar una búsqueda con un nombre, que aparezca en el árbol y se recalcule cada vez que se abre.

Hubo que decidir dónde guardar los tipos y las vistas, y qué significa `clave:valor` en el buscador. El usuario eligió los dos puntos el 2026-12-02.

## Decisión

- **El tipo es de un nombre de metacampo, no de un recurso.** Se guarda en `_metacampos.json`, en la carpeta de datos: `{"puntos":{"tipo":"numero"},"estado":{"tipo":"lista","valores":["pendiente","hecha"]}}`.
  - Un metacampo sin tipo sigue libre, como hasta ahora, así que no contradice la D-04.
  - Los nombres se comparan sin mayúsculas ni tildes: «Estado» y «estado» comparten tipo.
  - **Los archivos de los recursos no se reescriben.** Un valor que no calza (`puntos: "?"`) se marca en el detalle (el campo y una línea con el motivo) y se lista en el diálogo «Tipos de metacampos», con un link al recurso. Se guarda igual.
  - Un número acepta coma o punto (`4,5`). Una fecha es `aaaa-mm-dd` y debe existir. Una lista guarda hasta 50 valores. Al elegir «lista», se proponen los valores que ya se usan.
- **Las vistas guardadas son configuración, no recursos.** Se guardan en `_vistas.json`, en la carpeta de datos: `[{"id","nombre","consulta","tema"}]`.
  - No cuentan en «Todos», no caen en la Bandeja y no aparecen en la telaraña ni en «Huecos».
  - Se versionan con el vault (D-06), porque están en su carpeta.
  - Eliminar una vista pide confirmación, sin papelera: es solo la búsqueda y los recursos no se tocan.
  - `tema` acota la vista a un tema y sus subtemas. Si el tema deja de existir, la vista busca en todo y lo dice.
  - Se descartó guardarlas como recursos de tipo «vista». Habrían ganado papelera, «Deshacer» y links `[[…]]`, pero cada conteo y cada vista que recorre recursos habría tenido que excluirlas.
- **Los dos JSON se escriben de forma atómica** (temporal y `rename`), con sangría para que un diff de git se lea. Si uno no se puede leer, se usa vacío, se avisa en la interfaz y el servidor no escribe encima (409): se corrige a mano.
- **El buscador separa los filtros del texto libre** (`web/metacampos.js`, sin DOM y probado con `node --test`):
  - un trozo `clave:valor`, `clave>valor`, `<`, `>=` o `<=` es un filtro **solo si `clave` es un metacampo que existe**. Así, pegar `https://…` sigue buscando como texto;
  - `:` significa **contiene**, sin mayúsculas ni tildes, igual que el resto del buscador (lo eligió el usuario). La excepción son dos números: ahí es igualdad, para que `iteracion:3` no traiga la 13. En un campo de tipo fecha, `fecha:2026-12` toma el mes. `estado:` sin valor deja lo que tiene ese metacampo;
  - las comparaciones usan fechas si el campo es de tipo fecha (o si los dos valores lo parecen) y números en otro caso. Un valor que no se puede comparar no cumple;
  - un valor con espacios va entre comillas: `estado:"en curso"`;
  - el resto de las palabras se busca como antes.
- **API:** `GET /api/esquema`, `POST /api/metacampos/tipo` (tipo vacío lo quita), `POST /api/vistas`, `PATCH /api/vistas/:id` y `POST /api/vistas/eliminar`. Todo lo que escribe exige la cabecera propia ([ADR 0008](0008-seguridad-del-servidor-local.md)).

## Consecuencias

- Los metacampos siguen siendo libres, y el tipo se agrega cuando sirve. G-39 (métricas desde los metacampos) ya puede comparar números y fechas con las mismas reglas.
- Lo que un tipo no admite se ve, pero no se corrige solo: la limpieza la hace el usuario, recurso por recurso.
- El buscador ahora tiene una sintaxis. Un nombre de metacampo con espacios no se puede filtrar: se busca su valor como texto.
- Las vistas no tienen papelera ni «Deshacer». Si con el uso hace falta, o hace falta enlazarlas desde una nota, se reabre este ADR.
- Hay dos archivos nuevos en la carpeta de datos. En `datos/` quedan fuera de git (D-05), como todo lo demás; los respalda quien respalda la carpeta.
