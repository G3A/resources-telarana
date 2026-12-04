---
id: "local-1796421098800-002080"
tipo: "nota"
titulo: "Nunca contra datos/"
padres: ["local-1796421098776-5a5dd4"]
metacampos: {"componente":"guarda","estado":"vigente"}
creado: "2026-12-04T21:51:38.800Z"
modificado: "2026-12-04T21:51:38.807Z"
---

Ninguna prueba, script o verificación escribe en `datos/`: esa carpeta tiene los recursos reales del usuario y está fuera de git (D-05).

- Una prueba que ejecuta un script le pasa `TELARANA_DATOS` y `TELARANA_RESPALDOS` en una carpeta temporal, con `{ env: { ...process.env, … } }`.
- La verificación en Edge corre sobre la copia que hace `preparar.mjs`, en el puerto 4188.
- El vault de ejemplo se escribe por la API del servidor del 4174, no a mano.
