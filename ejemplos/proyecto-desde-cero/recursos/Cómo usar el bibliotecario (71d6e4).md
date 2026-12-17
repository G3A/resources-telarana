---
id: "local-1797546085642-71d6e4"
tipo: "nota"
titulo: "Cómo usar el bibliotecario"
padres: ["local-1796241533028-e6caac"]
metacampos: {}
creado: "2026-12-17T22:21:25.643Z"
modificado: "2026-12-17T22:30:53.151Z"
---

El bibliotecario es un agente, como Claude Code, que responde con lo que hay en un vault ([[local-1797544160193-b52ca7|ADR 0034]]). Sus reglas están en [[local-1797544650784-1071fa|09 · Bibliotecario]] y lo que guarda, en [[local-1797546085633-9c01ed|10 · Salidas]].

## Para empezar

Abre Claude Code en la carpeta del proyecto, con el servidor de este vault arriba, y empieza cada pedido así:

> Haz de bibliotecario del vault de ejemplo: corre `node bibliotecario.mjs ejemplos/proyecto-desde-cero` y sigue lo que dice.

Ese comando le entrega las reglas, el índice de temas y los huecos. Solo funciona en un vault que tenga el tema «Bibliotecario».

## Qué puede leer

Lo decide el tema «Bibliotecario» de cada vault:

- Con el metacampo `lee: todo`, el vault entero. Este vault lo tiene: es público.
- Sin ese metacampo, solo los temas que enlaces con `[[…]]` en la descripción del tema, con todo lo que cuelga de ellos. Así se usa en un vault privado: eliges qué temas pueden salir del computador.
- Sin ninguno de los dos, solo sus reglas y sus salidas.

Un tema de fuera no aparece en el índice, `tema` responde como si no existiera, y `guardar` se niega a citarlo. Es una guarda del script: pídele al agente que no abra otros archivos.

## Los pedidos del ciclo

Vienen de la plantilla «Segundo cerebro», adaptados a Telaraña. Se agregan después de la línea de arriba.

1. **Síntesis.** «Con lo que hay en el vault, dame los tres mejores X que investigué. Para cada uno: ventajas, limitaciones y en qué caso funciona mejor. Guarda la respuesta.»
2. **Patrones, cada 30 días.** «Con las retrospectivas y la bitácora, dime en qué se va el tiempo, qué problemas se repiten, cuál es el cuello de botella más frecuente y qué tres cosas habría que investigar más. Guárdalo como «Patrones de trabajo».»
3. **Revisión de salud, cada mes.** «Revisa el vault: contradicciones entre recursos, afirmaciones sin fuente, temas sin apunte propio y los tres apuntes que más falta hacen. Guárdalo como «Revisión de salud».»
4. **Reglas.** «Con lo que viste hoy, propón una regla nueva para este vault.» El bibliotecario la deja en una salida; si te sirve, la mueves tú al tema «Bibliotecario».
5. **Describir los temas.** «Propón una descripción de una línea para cada tema que no la tenga.» Las escribes tú en la aplicación: el bibliotecario no edita recursos.

## Lo que no hace

- No mueve, no renombra y no borra recursos.
- No guarda una respuesta que no enlace sus fuentes.
- No trabaja en un vault sin el tema «Bibliotecario».

Para quitar una salida, elimínala en la aplicación: va a la papelera.
