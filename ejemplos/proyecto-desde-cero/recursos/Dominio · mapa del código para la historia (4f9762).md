---
id: "local-1796422858154-4f9762"
tipo: "opcion"
titulo: "Dominio · mapa del código para la historia"
padres: ["local-1796422858118-9c6f50"]
relaciones: [{"tipo":"evidencia","a":"local-1796423767443-91ed09","sentido":"a_favor"},{"tipo":"lleva_a","a":"local-1796424019620-93400f"}]
metacampos: {"alcance":"dominio"}
creado: "2026-12-04T22:20:58.154Z"
modificado: "2026-12-04T22:40:19.627Z"
---

Al arnés base se suma un mapa de dónde está lo que la historia toca, para no tener que leer `servidor.mjs` entero:

- `respaldo.mjs`: `respaldar(datos, script)` copia `recursos/` e `imagenes/` a `respaldos/<script>-<sello>/`, comprueba la copia y lanza un error si falla; `carpetaDeRespaldos()` respeta `TELARANA_RESPALDOS`. Sus pruebas, en `pruebas/respaldo.test.mjs`.
- `servidor.mjs`: `iniciar()` toma el cerrojo y llama a `arrancarServidor()`, que primero recupera las operaciones a medias (`diario.recuperar`) y después carga; ahí va el respaldo del arranque, antes de aceptar escrituras. Las escrituras van en cola (`enCola`).
- Avisos a la interfaz: el servidor ya informa lo que pasó al arrancar en `GET /api/historial` (`recuperadas`), y `web/app.js` lo avisa una vez por página en `cargarTodo()`. Un aviso de respaldo fallido puede ir por el mismo camino.
- Pruebas que arrancan el servidor: `arrancar()` y `s.reiniciar(opciones, entre)` de `pruebas/ayuda.mjs`; `fallarAlEscribir` simula errores de escritura.
- Reglas: `datos/` nunca; `TELARANA_DATOS` y `TELARANA_RESPALDOS` en carpetas temporales con `{ env: { ...process.env, … } }`.
