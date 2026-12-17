---
id: "local-1796241533805-693111"
tipo: "nota"
titulo: "Registro de riesgos"
padres: ["local-1796241533024-8bd81c"]
metacampos: {"estado":"vigente","semana":10}
creado: "2026-12-02T19:58:53.805Z"
modificado: "2026-12-17T22:34:02.127Z"
---

- **Sin transacciones entre archivos.** Mitigación: validar todo antes de escribir; revertir lo que se pueda. *Impacto medio, probabilidad baja.*
- **El filtro de direcciones internas mira el nombre, no la IP.** Mitigación: solo se consulta con una acción explícita. *Impacto medio, probabilidad baja.*
- **Las notas importadas no se escribieron como Markdown.** Una línea que empieza con «- » se ve como lista. *Impacto bajo.*
- ~~**Sin tablas en el intérprete de Markdown.**~~ Cerrado: G-57 agregó las tablas ([[local-1796654288604-f03cad|Arnés para G-57 · ¿Qué cambiar?]]).
- ~~**Futuros solo probado con ejemplos.**~~ Cerrado el 2026-12-17 con [[local-1797544277820-41452e|una decisión real de muchas ramas]]. Dejó un riesgo nuevo: **el futuro elegido no cabe en el mapa** a 1366 px. *Impacto medio.*
- **La búsqueda por significado no se probó con el modelo real**, solo con uno de prueba que entiende unos pocos sinónimos. Mitigación: está apagada por defecto. *Impacto bajo.*

Revisado el 2026-12-17, a partir de [[local-1797546091075-0f5de0|la revisión de salud]].

Regla que no se negocia: ![[local-1796241533798-9bebc3#^regla-datos|Estrategia de pruebas]]
