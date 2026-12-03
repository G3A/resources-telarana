---
id: "local-1796241533798-9bebc3"
tipo: "nota"
titulo: "Estrategia de pruebas"
padres: ["local-1796241533024-8bd81c"]
metacampos: {"estado":"vigente"}
creado: "2026-12-02T19:58:53.798Z"
modificado: "2026-12-03T17:28:23.611Z"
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

## Archivos de prueba registrados
- [[local-1796246845118-c5d0d2|pruebas/clasificar.test.mjs]]
- [[local-1796246287499-31d4b4|pruebas/futuros.test.mjs]]
- [[local-1796246287504-bd085e|pruebas/interfaz/verificar.js]]
- [[local-1796246287491-2a6cd7|pruebas/markdown.test.mjs]]
- [[local-1796246287478-27172b|pruebas/scripts.test.mjs]]
- [[local-1796246845128-bf43c6|pruebas/unir.test.mjs]]

Cada uno está conectado con «Verifica a» a las tareas que comprueba; lo que falta se ve en «Huecos».

## Archivos de prueba de la iteración 4
- [[local-1796318903331-a1c4e4|pruebas/captura.test.mjs]]
- [[local-1796318903377-5e6b52|pruebas/plantillas.test.mjs]]
- [[local-1796318903418-2b0877|pruebas/semantica.test.mjs]] y [[local-1796318903456-e886ee|pruebas/interfaz/significado.js]]
- [[local-1796318903497-6a3f78|pruebas/tipos.test.mjs]]
- [[local-1796318903540-97de93|pruebas/salud.test.mjs]]

## Salud del vault
`node salud.mjs ejemplos/proyecto-desde-cero` revisa este vault sin cambiar nada: links e incrustaciones rotos, relaciones a recursos que no existen, valores de metacampos casi iguales o fuera de su tipo, temas sin descripción y lo abierto sin fecha de revisión. Se corre antes de cerrar cada iteración.
