---
id: "local-1797546099593-e8d715"
tipo: "nota"
titulo: "Las tres decisiones de arquitectura que más pesaron · 2026-12-17"
padres: ["local-1797546085633-9c01ed"]
metacampos: {}
creado: "2026-12-17T22:21:39.593Z"
modificado: "2026-12-17T22:21:39.593Z"
---

**Pregunta:** con lo que hay en el vault, ¿cuáles son las tres decisiones de arquitectura que más pesaron, y por qué?

Elegí las tres de las que dependen más decisiones posteriores del propio vault.

## 1. Guardar los datos en archivos Markdown con metadatos

[[local-1796241533258-fae245|ADR 0001 · ¿Dónde guardar los datos?]]

- **Ventajas:** los datos se leen con cualquier editor y se respaldan copiando una carpeta. El motivo anotado es que tienen que sobrevivir a la aplicación.
- **Limitaciones:** buscar exige leer todo a memoria. Se resolvió con un índice en memoria al arrancar.
- **Dónde funciona mejor:** una persona, en su computador. El vault no dice hasta cuántos recursos alcanza el índice en memoria.
- **Por qué pesa:** [[local-1796241533829-28fb39|la retrospectiva 1]] dice que la estructura de archivos no cambió después de importar. Tres decisiones posteriores se apoyan en ella: el arnés como recursos del vault ([[local-1796405538242-5f20ab|ADR 0030]]), tus datos en un repositorio git aparte ([[local-1797456519869-e9ea83|ADR 0032]]) y los vaults como segundo cerebro ([[local-1797544160193-b52ca7|ADR 0034]]).

## 2. Sin framework ni dependencias

[[local-1796241533264-460c58|ADR 0002 · ¿Usar un framework y dependencias?]]

- **Ventajas:** no hay paso de compilación: se edita y se recarga. El motivo anotado es que, para una persona y una aplicación local, cada dependencia es mantenimiento.
- **Limitaciones:** lo que una librería daría hecho se construye a mano. El camino elegido termina en «Revisar si alcanza», y el riesgo del grafo quedó anotado.
- **Dónde funciona mejor:** en el caso que nombra el motivo: una persona y una aplicación local.
- **Por qué pesa:** sigue cerrando opciones. En el ADR 0034 es evidencia en contra de poner un modelo local dentro del servidor.

## 3. Cada etapa guarda sus relaciones y los futuros se calculan

[[local-1796241533283-a5eddd|ADR 0012 · ¿Cómo guardar los caminos de una decisión?]]

- **Ventajas:** hay un solo lugar de verdad por relación. [[local-1796318902842-fb50e7|La retrospectiva 3]] anota que una etapa compartida no se copió nunca.
- **Limitaciones:** para saber qué llega a una etapa hay que recorrer todos los recursos.
- **Dónde funciona mejor:** con menos de mil recursos, donde ese recorrido es instantáneo según el motivo anotado.
- **Por qué pesa:** todo Futuros se apoya en ella, y con Futuros se registran los ADR del proyecto, las decisiones del arnés y esta misma revisión.

## Lo que el vault no cubre

Ninguna de las tres tiene una medición de cuándo deja de alcanzar: ni el tiempo de arranque con el índice en memoria, ni el recorrido de Futuros con miles de recursos.
