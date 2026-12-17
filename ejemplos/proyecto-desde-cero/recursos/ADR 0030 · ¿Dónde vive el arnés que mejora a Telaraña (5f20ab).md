---
id: "local-1796405538242-5f20ab"
tipo: "decision"
titulo: "ADR 0030 · ¿Dónde vive el arnés que mejora a Telaraña?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-04T17:32:18.242Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento","Homoiconicidad"]
modificado: "2026-12-17T22:34:02.174Z"
elegido: {"camino":["local-1796405538276-01f457","local-1796405538305-c7c2da","local-1796405538323-4e82ca","local-1796405538341-c51a8e"],"texto":"El vault de ejemplo como biblioteca del arnés → El paso contrastivo se toma en Futuros, con las mismas operaciones → salud.mjs exige evidencia a cada lección vigente → Hay que enmendar la D-07: el vault deja de ser solo demostración","fecha":"2026-12-04T17:36:30.664Z","motivo":"El paso contrastivo del paper ya tiene la forma de una decisión de Futuros, y el vault ya busca, dibuja, revisa y deshace. Se elige la homoiconicidad: el arnés tiene la forma de los datos de Telaraña. Decidido por el usuario el 2026-12-04.","descartados":[{"camino":["local-1796405538379-777168","local-1796405538404-e1e256"],"texto":"Una carpeta .arnes/ aparte, con EXPERIENCE.md e índice → Un formato más, que la aplicación no lee, no busca ni revisa","motivo":"Rompe la homoiconicidad: el arnés tendría una forma distinta de los datos de Telaraña, y habría que construir aparte el índice, la búsqueda, la revisión y el registro de decisiones que el vault ya tiene."}]}
---

## Contexto
El agente que construye Telaraña tiene un arnés (reglas, memoria, skills, hooks) que no estaba escrito en el repositorio. El paper [[local-1796405538234-27056a|Harness²]] propone mejorarlo por contraste en cada historia: correr la referencia, un candidato invariante y uno de dominio, combinar solo lo que la ejecución respalda y guardar las lecciones en una biblioteca, siempre con su evidencia.

## Decisión
El arnés vive en este vault, con la forma de cualquier otro dato de Telaraña (homoiconicidad):
- Los componentes, en «08 · Arnés / Arnés base»; las lecciones, en «08 · Arnés / Biblioteca».
- El paso contrastivo de una historia es una decisión de Futuros: referencia, invariante y dominio son sus opciones; cada corrida es un apunte con números; la evidencia, una relación a favor o en contra; componer es elegir un camino.
- Una lección vigente sin evidencia a favor es un hallazgo de `salud.mjs`. **No se construyó:** era la G-49, descartada al cerrar el piloto ([[local-1796657024245-2549d1|¿Seguir con G-49 y G-50 después del piloto del arnés?]]). Ninguna lección está vigente, así que hoy no hay nada que revisar.
- Enmienda la D-07 solo en esto: el vault de ejemplo es también la fuente del arnés. `docs/` sigue siendo la documentación del proyecto.

## Consecuencias
- (+) No hay un formato nuevo: índice, búsqueda, grafo, repaso, papelera y deshacer sirven para el arnés.
- (+) La regla del paper («sin contraste no entra») la verifican las pruebas.
- (−) El vault deja de ser solo una demostración.
- (−) Hacen falta `arnes.mjs` para cargarlo en cada sesión y un hook que mida cada corrida.
