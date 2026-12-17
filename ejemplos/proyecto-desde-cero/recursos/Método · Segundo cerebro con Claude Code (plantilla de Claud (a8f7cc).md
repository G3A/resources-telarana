---
id: "local-1797544160175-a8f7cc"
tipo: "nota"
titulo: "Método · Segundo cerebro con Claude Code (plantilla de Claudio Conde)"
padres: ["local-1796241533036-e73730"]
metacampos: {}
creado: "2026-12-17T21:49:20.176Z"
modificado: "2026-12-17T21:49:20.177Z"
---

Plantilla de Claudio Conde, del video «Segundo Cerebro con Claude Code» (un PDF de 2 páginas). Parte de la idea de Andrej Karpathy de llevar el conocimiento en archivos de texto. Es el material real con el que se probó G-38.

## Qué propone

Una carpeta con tres subcarpetas y un archivo de reglas, y un agente que hace de «bibliotecario»:

- **RAW:** todo lo que entra, sin organizar.
- **WIKI:** un índice, un archivo por tema y links entre los temas. La mantiene el agente; la persona no la edita.
- **OUTPUTS:** las respuestas que vale la pena guardar, con fecha.
- **CLAUDE.md:** las reglas del bibliotecario: leer, organizar, responder buscando primero, guardar y proponer los tres huecos más grandes.
- **changelog.md:** cuándo se procesó por última vez y qué cambió.

## El ciclo

1. Configurar las reglas.
2. Volcar a RAW lo que otra IA ya sabe de ti.
3. Agregar cualquier cosa a RAW, sin organizarla.
4. Construir la wiki a partir de RAW.
5. Pedir síntesis («los 3 mejores X que investigué») y guardarlas en OUTPUTS.
6. Cada 30 días, un análisis de patrones: en qué se va el tiempo, qué se repite y qué investigar.
7. Que el agente amplíe sus propias reglas con lo que aprendió.
8. Cada mes, una revisión de salud: contradicciones, afirmaciones sin fuente y temas sin página.

## Dónde está el PDF

No está en este vault, que es público: queda en la carpeta `material/` del proyecto, fuera del repositorio.
