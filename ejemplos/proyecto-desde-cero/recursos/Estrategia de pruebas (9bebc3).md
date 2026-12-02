---
id: "local-1796241533798-9bebc3"
tipo: "nota"
titulo: "Estrategia de pruebas"
padres: ["local-1796241533024-8bd81c"]
metacampos: {"estado":"vigente"}
creado: "2026-12-02T19:58:53.798Z"
---

## Niveles
- **Unidad y servidor:** `node --test`, sin instalar nada, sobre carpetas temporales.
- **Interfaz:** un script de Playwright verifica la aplicación en Edge sobre una copia de los datos.
- **Aceptación:** los criterios de cada historia (*Dado / cuando / entonces*) son la lista de comprobaciones.

Ninguna prueba toca los datos reales: todas trabajan sobre una carpeta temporal o una copia. ^regla-datos

## Reglas
1. Cada criterio de aceptación tiene al menos una prueba automática o una comprobación de interfaz.
2. Lo que escribe varios archivos se prueba también fallando a mitad.

Herramientas: ![[local-1796241533084-623841|node:test]] · ![[local-1796241533098-bc65d1|Playwright]]
