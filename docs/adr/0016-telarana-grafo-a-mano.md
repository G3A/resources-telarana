# ADR 0016 · La telaraña: el vecindario de un recurso, dibujado a mano en SVG

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

El bloque F (la vista de grafo) estaba pospuesto hasta que hubiera una pregunta que el árbol no respondiera. G-18 la dio: «¿qué historias, tareas, pruebas y decisiones están conectadas, y dónde falta una conexión?» ([ADR 0015](0015-trazabilidad-por-reglas.md)). G-19 pide ver esas conexiones alrededor de un recurso:

- F-A: partir del recurso elegido y mostrar sus conexiones directas;
- F-B: abrir nodos y atenuar lo que no está conectado;
- F-C: distinguir los tipos de conexión sin depender solo del color.

La D-03 ([ADR 0002](0002-sin-framework-ni-dependencias.md)) dejaba abierta la pregunta de si el grafo necesitaría una librería.

## Decisión

- **Sin librería, en SVG.** `web/grafo.js`, sin DOM y probado con `node --test`, hace tres cosas:
  - `aristasDe` arma todas las conexiones con su tipo y su sentido: contiene (padres), incrusta, menciona, evidencia, relaciones con tipo (G-17) y «lleva a» / «abre» de Futuros;
  - `vecindario` arma lo que se ve: el centro, sus vecinos directos y los vecinos de cada nodo que se abre, en orden;
  - `disposicion` calcula las posiciones.
- **Disposición radial y determinista:**
  - el centro va al medio y cada nivel en un anillo más afuera;
  - el primer anillo reparte sus nodos en el círculo, y los hijos de un nodo abierto se abren en abanico alrededor del ángulo de su padre;
  - el radio crece para dejar al menos 96 px entre nodos vecinos;
  - la misma entrada da siempre el mismo dibujo, así que se puede probar.
- **Vecindario, no grafo completo:** se parte de un recurso («Ver su telaraña» en su detalle) y se abre nodo a nodo. Un nodo con más de 24 conexiones nuevas muestra las primeras 24, en orden alfabético, y avisa cuántas hay; «Centrar aquí» abre la telaraña de ese nodo.
- **Nada depende solo del color:**
  - cada tipo de conexión tiene su trazo (continuo, rayado, punteado, raya y punto…) y un color, y la leyenda los nombra;
  - las conexiones del nodo seleccionado de tipo evidencia, relación con tipo o Futuros llevan su etiqueta («a favor», «implementa a», «lleva a»). Las demás se reconocen por el trazo;
  - cada nodo lleva la letra de su tipo (T tema, N nota, D decisión…);
  - cada nodo y cada arista tienen un `<title>` con su texto completo;
  - los nodos se recorren con el teclado (Tab y Enter).
- **Interacción:** pulsar un nodo (el círculo o su nombre) lo selecciona, trae sus vecinos y abre su detalle. Lo que no está conectado con él se atenúa. Si el dibujo es más grande que su recuadro, se desplaza por dentro: la página no se desplaza a lo ancho.

## Consecuencias

- La D-03 sigue resuelta sin librería también para el grafo: alcanzó con unas 90 líneas de reglas y unas 90 de dibujo.
- La disposición radial no evita todos los cruces: dos abanicos de padres cercanos se pueden tocar, y un centro con muchas conexiones agranda el anillo. Para vecindarios de decenas de nodos se lee bien (comprobado en Edge con el ADR 0001 del vault de ejemplo: 14 nodos y 22 conexiones). Si con el uso hace falta un acomodo por fuerzas o mover nodos a mano, se reabre este ADR.
- El grafo es una vista de lo que ya existe: no crea ni guarda nada. Para conectar se sigue usando el detalle (relaciones, incrustaciones, links).
