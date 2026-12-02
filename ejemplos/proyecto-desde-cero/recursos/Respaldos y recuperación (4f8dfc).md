---
id: "local-1796241533818-4f8dfc"
tipo: "nota"
titulo: "Respaldos y recuperación"
padres: ["local-1796241533028-e6caac"]
metacampos: {"estado":"vigente"}
creado: "2026-12-02T19:58:53.818Z"
---

- `unir.mjs`, `clasificar.mjs` y `enriquecer.mjs` copian solos `recursos/` e `imagenes/` a `respaldos/<script>-<fecha>/` antes de escribir; si la copia falla, no escriben nada. Con más de 10 respaldos de un script avisan cuánto ocupan, sin borrar ninguno.
- Eliminar nunca borra: mueve a `_papelera`. Solo la vista «Papelera» borra del disco.
- Recuperar un respaldo: detener el servidor, copiar la carpeta de vuelta, arrancar.

Decisión abierta: ¿la carpeta de datos entra al repositorio git? Hasta decidir, los respaldos son la red de seguridad.
