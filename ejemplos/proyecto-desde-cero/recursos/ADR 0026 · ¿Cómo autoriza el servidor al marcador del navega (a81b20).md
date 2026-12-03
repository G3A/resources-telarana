---
id: "local-1796318903625-a81b20"
tipo: "decision"
titulo: "ADR 0026 · ¿Cómo autoriza el servidor al marcador del navegador?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-03T17:28:23.625Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-03T17:28:23.889Z"
elegido: {"camino":["local-1796318903639-08d7cf","local-1796318903747-aac72b","local-1796318903770-a574d6"],"texto":"Una ventana de la aplicación que pide confirmar → El ADR 0008 no cambia → Guardar pide un clic más","fecha":"2026-12-03T17:28:23.889Z","motivo":"Resuelve la captura sin tocar las protecciones del servidor; el clic de más es también la confirmación.","descartados":[{"camino":["local-1796318903672-1c7075","local-1796318903796-7e2d2b"],"texto":"Una clave secreta dentro del marcador → El servidor acepta peticiones de otros orígenes","motivo":"Abre lo que el ADR 0008 cerró: cualquier página que conozca la clave puede escribir."},{"camino":["local-1796318903707-e6deee","local-1796318903820-23d26d"],"texto":"Copiar la dirección y pegarla en la aplicación → Dos pasos por cada página","motivo":"Es el trabajo de copiar y pegar que la entrevista pide quitar."}]}
---

## Contexto
El marcador corre dentro de la página que se está leyendo, que es de otro sitio. El ADR 0008 no deja que otro origen escriba en el servidor. En `docs/adr/`, el ADR 0026 reúne varias decisiones de la versión 2; aquí está la del marcador.

![[local-1796318902956-100f88|HU-08]]

## Decisión
El marcador abre una ventana de la aplicación (`/capturar`) con el título y la dirección en la consulta. La ventana muestra lo que se va a guardar y lo guarda solo cuando pulsas «Guardar», desde el mismo origen y con la cabecera `X-Telarana`.

## Consecuencias
- (+) Las protecciones del ADR 0008 no cambian: sin CORS ni clave.
- (−) Guardar pide un clic más.
- (−) El navegador tiene que permitir ventanas emergentes desde la página.
