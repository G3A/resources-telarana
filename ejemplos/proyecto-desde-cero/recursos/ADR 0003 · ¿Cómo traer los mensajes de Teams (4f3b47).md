---
id: "local-1796241533271-4f3b47"
tipo: "decision"
titulo: "ADR 0003 · ¿Cómo traer los mensajes de Teams?"
padres: ["local-1796241533003-4c6530","local-1796241532990-4a4fc1"]
metacampos: {}
creado: "2026-12-02T19:58:53.271Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
elegido: {"camino":["local-1796241533478-96b4d1","local-1796241533498-21d52c","local-1796241533503-59e9ff"],"texto":"Microsoft Graph con permiso delegado → TI aprueba el registro de la aplicación → Se importa todo el historial en minutos","fecha":"2026-12-02T19:58:53.543Z","motivo":"Se pidió solo Chat.Read delegado; TI lo aprobó en un día.","descartados":[{"camino":["local-1796241533485-cc9415","local-1796241533514-f52d42"],"texto":"Copiar y pegar a mano → Semanas copiando 656 mensajes","motivo":"No escala: es justamente el trabajo que la aplicación debe ahorrar."},{"camino":["local-1796241533491-fc2440"],"texto":"Un flujo de Power Automate","motivo":"No hay disparador para el chat con uno mismo; además deja otro flujo que mantener."}]}
---

## Contexto
Los mensajes están en el chat consigo mismo de Teams. No hay exportación oficial de ese chat.

## Decisión
Registrar una aplicación en Entra ID con `Chat.Read` delegado e inicio por código de dispositivo. Borrar el registro tras importar.

![[local-1796241533039-4b2f44#^graph1|Graph · mensajes de un chat]]

## Consecuencias
- (+) Permiso mínimo, sin secretos de aplicación.
- (−) Volver a sincronizar exige registrar otra aplicación.
