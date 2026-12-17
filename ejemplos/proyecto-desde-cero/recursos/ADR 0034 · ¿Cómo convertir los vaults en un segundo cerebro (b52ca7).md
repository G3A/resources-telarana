---
id: "local-1797544160193-b52ca7"
tipo: "decision"
titulo: "ADR 0034 · ¿Cómo convertir los vaults en un segundo cerebro?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-17T21:49:20.194Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
modificado: "2026-12-17T21:49:22.181Z"
elegido: {"camino":["local-1797544160210-a75b02","local-1797544160225-9b8dbe","local-1797544160286-825a4d","local-1797544160333-915ae3"],"texto":"Los vaults son el segundo cerebro y Claude Code es el bibliotecario → Lo que ya está organizado sirve desde el primer día → Faltan tres piezas: reglas, salidas y salud de la wiki → El bibliotecario pregunta antes de tocar tus datos","fecha":"2026-12-17T21:49:22.168Z","motivo":"El usuario aprobó el plan el 2026-12-17: aprovecha los 971 recursos ya organizados y no agrega dependencias.","descartados":[{"camino":["local-1797544160389-e21ed9","local-1797544160402-e3b28f","local-1797544160440-753b52"],"texto":"Copiar la plantilla: carpetas RAW, WIKI y OUTPUTS con un CLAUDE.md → Los 971 recursos quedan fuera o duplicados → La aplicación no lee, no busca ni revisa esas carpetas","motivo":"Duplica lo que ya está organizado y deja las carpetas nuevas fuera de la aplicación."},{"camino":["local-1797544160389-e21ed9","local-1797544160476-bcb63b"],"texto":"Copiar la plantilla: carpetas RAW, WIKI y OUTPUTS con un CLAUDE.md → El agente edita archivos a mano, sin Historial ni Deshacer","motivo":"Duplica lo que ya está organizado y deja las carpetas nuevas fuera de la aplicación."},{"camino":["local-1797544160520-e21de9","local-1797544160531-8346e5","local-1797544160565-ab831f"],"texto":"Un modelo local dentro del servidor hace de bibliotecario → Nada sale del computador → El servidor pasa a depender de un modelo","motivo":"Contradice el ADR 0002, y un modelo de 4 GB no alcanza para sintetizar y contrastar."},{"camino":["local-1797544160520-e21de9","local-1797544160615-9d7a50"],"texto":"Un modelo local dentro del servidor hace de bibliotecario → Un modelo pequeño resume y contrasta peor","motivo":"Contradice el ADR 0002, y un modelo de 4 GB no alcanza para sintetizar y contrastar."},{"camino":["local-1797544160646-25a5fa","local-1797544160657-5a3b1e","local-1797544160695-c7e810"],"texto":"Seguir como hoy: organizar a mano y preguntar sin guardar → Sin costo ni riesgo nuevo → Cada sesión arranca de cero y las respuestas se pierden","motivo":"No resuelve lo pedido: que el agente no arranque de cero en cada sesión."}]}
---

## Contexto
El usuario trajo la plantilla «Segundo cerebro con Claude Code» ([[local-1797544160175-a8f7cc|el método]]): tres carpetas (RAW, WIKI y OUTPUTS), un archivo de reglas y un agente que hace de bibliotecario, para que la IA no arranque de cero en cada sesión.

Telaraña ya tiene dos vaults con 971 recursos organizados: `datos/` (678) y este vault de ejemplo (293). La pregunta es cómo llegar a lo mismo sin empezar de nuevo.

## Decisión
Los vaults son el segundo cerebro y Claude Code hace de bibliotecario sobre ellos, por fuera del servidor. Lo que ya existe hace de RAW (la Bandeja y la carpeta de entrada) y de WIKI (los temas, los apuntes y los links).

Se construyen tres piezas: las reglas del bibliotecario (G-59), las salidas (G-60) y la salud de la wiki (G-61).

## Consecuencias
- No se crean carpetas nuevas ni se copia ningún recurso.
- El servidor sigue sin modelo de lenguaje (ADR 0002).
- Quedan dos preguntas abiertas, que solo responde el usuario: si el bibliotecario escribe en `datos/` real y si ese contenido puede salir del computador. Están como subdecisiones de esta.

Detalle: `docs/adr/0034-los-vaults-como-segundo-cerebro.md` e historias G-38 y G-59 a G-61.
