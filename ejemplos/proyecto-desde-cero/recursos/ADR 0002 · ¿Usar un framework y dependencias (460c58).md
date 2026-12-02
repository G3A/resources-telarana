---
id: "local-1796241533264-460c58"
tipo: "decision"
titulo: "ADR 0002 · ¿Usar un framework y dependencias?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-02T19:58:53.264Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
elegido: {"camino":["local-1796241533433-ad0118","local-1796241533446-0b6565","local-1796241533453-e6e028"],"texto":"Sin framework ni dependencias → Sin paso de compilación: se edita y se recarga → Revisar si alcanza","fecha":"2026-12-02T19:58:53.474Z","motivo":"Una persona, una aplicación local: cada dependencia es mantenimiento. El riesgo del grafo queda anotado.","descartados":[{"camino":["local-1796241533439-6dbe0e","local-1796241533458-a1179a"],"texto":"React con un empaquetador → Cientos de paquetes en node_modules","motivo":"Para una aplicación de una persona, el costo de mantener la cadena de herramientas supera lo que ahorra."}]}
---

## Contexto
Un solo desarrollador, una aplicación local y pequeña. Cada dependencia es mantenimiento y riesgo de cadena de suministro. Se decide al empezar la iteración 1.

## Decisión
Node sin paquetes en el servidor; HTML, CSS y JS nativos en la interfaz; `node --test` para las pruebas.

## Consecuencias
- (+) `git clone` y `node servidor.mjs`: nada más.
- (−) Más código propio (intérprete de Markdown, componentes).
- (?) Si llega el grafo, puede hacer falta una biblioteca: se revisa entonces.
