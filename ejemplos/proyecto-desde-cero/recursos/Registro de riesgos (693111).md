---
id: "local-1796241533805-693111"
tipo: "nota"
titulo: "Registro de riesgos"
padres: ["local-1796241533024-8bd81c"]
metacampos: {"estado":"vigente","semana":10}
creado: "2026-12-02T19:58:53.805Z"
modificado: "2026-12-03T17:28:24.271Z"
---

- **Sin transacciones entre archivos.** Mitigación: validar todo antes de escribir; revertir lo que se pueda. *Impacto medio, probabilidad baja.*
- **El filtro de direcciones internas mira el nombre, no la IP.** Mitigación: solo se consulta con una acción explícita. *Impacto medio, probabilidad baja.*
- **Las notas importadas no se escribieron como Markdown.** Una línea que empieza con «- » se ve como lista. *Impacto bajo.*
- **Sin tablas en el intérprete de Markdown.** Las notas usan listas y encabezados. *Impacto bajo.*
- **Futuros solo probado con ejemplos.** Ver [[local-1796241533791-142497|la tarea pendiente]]. *Impacto medio.*
- **La búsqueda por significado no se probó con el modelo real**, solo con uno de prueba que entiende unos pocos sinónimos. Mitigación: está apagada por defecto. *Impacto bajo.*

Revisado en la semana 10.

Regla que no se negocia: ![[local-1796241533798-9bebc3#^regla-datos|Estrategia de pruebas]]
