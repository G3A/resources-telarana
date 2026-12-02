---
id: "local-1796241533277-c2337b"
tipo: "decision"
titulo: "ADR 0008 · ¿Cómo proteger el servidor local?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-02T19:58:53.277Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
elegido: {"camino":["local-1796241533547-c6e447","local-1796241533559-0671c3","local-1796241533564-4ae063"],"texto":"Solo 127.0.0.1, con Host, Origin y cabecera propia → Una página ajena no puede escribir datos → El filtro de direcciones mira el nombre, no la IP resuelta","fecha":"2026-12-02T19:58:53.596Z","motivo":"Cierra el riesgo real (otra página llamando al servidor) sin pedirle nada al usuario. El filtro por nombre queda como riesgo aceptado.","descartados":[{"camino":["local-1796241533554-5978d2","local-1796241533569-889e32"],"texto":"Usuario y contraseña para entrar → Hay que guardar una credencial y pedirla en cada arranque","motivo":"Una sola persona en su propio computador: la contraseña estorba cada día y no frena a una página ajena que use la sesión abierta."}]}
---

## Contexto
El servidor escribe archivos y puede salir a internet. Cualquier página abierta en el navegador puede intentar llamarlo.

## Decisión
Escuchar solo en 127.0.0.1; validar `Host` y `Origin`; exigir la cabecera `X-Telarana` en lo que escribe; no consultar direcciones internas en la vista previa.

## Consecuencias
- (+) Una página ajena no puede escribir datos.
- (−) El filtro de direcciones mira el nombre, no la IP resuelta: riesgo aceptado y anotado.
