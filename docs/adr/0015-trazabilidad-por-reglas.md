# ADR 0015 · Trazabilidad y huecos por reglas, calculados y sin guardar

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-18 pide responder una pregunta que el árbol no resuelve: «¿qué historias, tareas, pruebas y decisiones están conectadas, y dónde falta una conexión?». Es también la pregunta que el bloque F (el grafo) esperaba para dejar de estar pospuesto.

En los datos no hay tipos «historia», «tarea» ni «prueba»: son notas con convenciones. En el vault de la aplicación, las historias se titulan «HU-0n · …», las tareas llevan el metacampo `historia: "HU-0n"` y los ADR son decisiones tituladas «ADR NNNN · …». Además, una tarea puede llamarse «Prueba de acceso a Graph…» sin ser una prueba, así que el rol no se puede deducir de cualquier palabra del título.

## Decisión

- **Reglas fijas y explicables**, como las de clasificar ([ADR 0007](0007-clasificacion-por-reglas.md)) y las de sugerencias ([ADR 0013](0013-sugerencias-de-evidencia-por-reglas.md)). Están en `web/trazabilidad.js`, sin DOM, y la interfaz muestra su texto:
  - **Historia:** el título empieza con «HU-n», o tiene el metacampo `rol: historia`.
  - **Tarea:** tiene el metacampo `historia` con el código de una historia, o la relación «Implementa a» hacia una historia, o `rol: tarea`.
  - **Prueba:** tiene la relación «Verifica a» hacia algo, o `rol: prueba`.
  - **ADR:** una decisión cuyo título empieza con «ADR NNNN».
  - **Una historia depende de un ADR** con la relación «Depende de».
- **Se agrega un sexto tipo de relación, `verifica`** («Verifica a» y «Verificado por»), a los del [ADR 0014](0014-relaciones-con-tipo-entre-recursos.md). Ninguno de los cinco anteriores decía «esta prueba comprueba aquello».
- **Huecos:**
  - historias sin tareas, salvo las de estado «pospuesta», «descartada» o «cancelada»;
  - ADR sin evidencia en ninguna de sus opciones o consecuencias;
  - tareas en estado «hecha» sin una prueba que las verifique a ellas o a su historia. Una prueba de aceptación de la historia cubre sus tareas.
- **Nada se guarda:** todo se calcula al pintar, con los resúmenes que ya tiene la interfaz. Al conectar lo que faltaba, el caso sale de «Huecos» sin otro paso.
- **En la interfaz:**
  - el árbol tiene una entrada fija «Huecos», con el total;
  - la vista lista los tres grupos con su regla, y cada caso abre su detalle;
  - el detalle de una historia tiene la sección «Trazabilidad», con sus tareas, las pruebas que la cubren y los ADR de los que depende;
  - el detalle de una tarea muestra su historia.

## Consecuencias

- Quien use otras convenciones (por ejemplo, otro prefijo que «HU-») tiene `rol` como salida, sin tocar el código; cambiar las reglas sí es un cambio de código y de este ADR.
- Los huecos son una señal y no una obligación. En el vault de la aplicación, el 2026-12-02 marcaba 10 tareas hechas sin prueba: el proyecto sí tiene pruebas, pero no están registradas como recursos.
- El bloque F ya tiene su pregunta. El grafo (G-19) puede partir de estas mismas conexiones.
- Se recorren todos los recursos en cada pintada. Con menos de mil es instantáneo; con muchos más habría que calcularlo una vez por carga.
