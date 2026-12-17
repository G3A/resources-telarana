# Verificación de la interfaz

`verificar.js` recorre en un navegador real los criterios de aceptación de los bloques A, B, C, D y E, y de G-16 (links simples), G-17 (relaciones con tipo), G-18 (trazabilidad y huecos) G-15 (reabrir con historial y decisión reemplazada), G-19 (la telaraña), G-20 (metacampos con tipo, filtros por metacampo y vistas guardadas), G-05 y G-06 (recuperación al arrancar, historial y «Deshacer») G-29 (ordenar por «Modificado» y «sin tocar»), G-31 (repaso y vista «Hoy»), G-24 (cambios hechos por fuera), G-25 (temas sugeridos), G-26 (ordenar la Bandeja de a uno), G-33 (no perder las notas rechazadas), G-32 (restaurar un tema con lo anidado), G-34 (lo que salía de una opción eliminada), G-39 (métricas), G-40 (exportar una decisión), G-27 (paleta y atajos), G-23 (carpeta de entrada), G-30 (enlaces rotos y copia del texto), G-37 (modo oscuro y tarjetas), G-35 (accesibilidad), G-21 (el tipo se llama «apunte» o «mensaje», no «nota»), G-22 (el marcador del navegador y su ventana), G-28 (plantillas de cuerpo) G-41 apagada (la búsqueda por significado no se ve) G-57 (tablas en las notas) y G-61 (las salidas sin fuente en «Huecos»), del [backlog](../../docs/backlog.md): navegar, buscar, anidar, mover, editar, crear links, notas, imágenes y PDF, eliminar, deshacer, unir temas, incrustar recursos, secciones, bloques, imágenes y PDF, y Futuros (crear una decisión con opciones, encadenar consecuencias, conectar evidencia, valorar criterios, ver los futuros en filas, descartar, reabrir y elegir, y crear una decisión completa desde la portada «Futuros» y el mapa, solo escribiendo, abrir una subdecisión desde una etapa, y ver, ocultar y aceptar las sugerencias de evidencia). Además comprueba la búsqueda en todos los recursos, el filtro por plataforma, «Eliminar este tema» y la vista Papelera (filtrar, ver una entrada de solo lectura con su imagen, restaurar y borrar definitivamente). También comprueba una ventana de 420 px.

No corre con `node --test`, porque necesita un navegador. Usa [playwright-cli](https://github.com/microsoft/playwright-cli), que se instala aparte (`npm install -g @playwright/cli`) y no es una dependencia de la aplicación.

## Cómo correrla

```
node pruebas/interfaz/preparar.mjs
```

El comando copia `datos/` a una carpeta temporal e imprime los pasos que siguen. La verificación crea, mueve y elimina recursos: por eso trabaja siempre sobre la copia y en el puerto 4188, nunca sobre `datos/`. A la copia se le agregan 15 textos de relleno sin tema («Relleno de Bandeja NN»), porque la paginación y la selección en lote se prueban en la Bandeja y la real puede estar casi vacía. También se agrega el «Tema de cercanía UI» con dos links clasificados «por cercanía» y uno «por palabras» (para B-01), y una imagen en la papelera, «Imagen en la papelera UI» (para C-08.3): con el uso, los datos reales pueden no tener ninguno de los dos. Por último, deja una operación a medias en `_operaciones/` (mover «Relleno de Bandeja 01»), como si el servidor se hubiera cortado: al arrancar sobre la copia, el servidor debe revertirla y avisarlo (G-05).

`por-fuera.mjs`, que también crea `preparar.mjs`, escribe dos archivos «por fuera» con el servidor ya arriba (uno con dirección rara y otro con id repetido) y se queda abierto como «otro editor» para G-24 y G-23: el navegador no puede escribir archivos, así que `verificar.js` se lo pide con metacampos (`editar_por_fuera`, `soltar_en_entrada`, `quitar_de_entrada`, `poner_campo`) y [`otro-editor.mjs`](otro-editor.mjs) escribe en el disco directamente. Se cierra solo cuando se detiene el servidor.

## Búsqueda por significado encendida (G-41)

`verificar.js` corre con la búsqueda apagada y comprueba que no se vea. Encendida se verifica aparte, con [`significado.js`](significado.js), contra otro servidor y un Ollama de prueba ([`ollama-de-prueba.mjs`](ollama-de-prueba.mjs), que entiende unos pocos sinónimos y no necesita descargar nada). Sobre una copia del vault de ejemplo, en PowerShell:

```
node pruebas/interfaz/ollama-de-prueba.mjs 11435
$env:TELARANA_DATOS="<copia del vault>"; $env:TELARANA_PUERTO="4189"; $env:TELARANA_SEMANTICA="1"; $env:TELARANA_OLLAMA="http://127.0.0.1:11435"; node servidor.mjs
playwright-cli open --browser=msedge about:blank; playwright-cli --raw run-code --filename=pruebas/interfaz/significado.js; playwright-cli close
```

Última corrida: 2026-12-04 (con G-51: apagarla y encenderla desde «Ajustes», y que siga apagada al recargar), dos corridas sobre copias nuevas, 20 de 20. Crea dos apuntes («…carro G41» y «Guiso de lentejas G41») y los elimina al terminar.

## Accesibilidad (G-35)

[`accesibilidad.js`](accesibilidad.js) tiene tres auditorías que corren en el navegador: el contraste de cada texto visible contra su fondo (WCAG AA), el nombre de cada control y el foco visible al recorrer con Tab. `verificar.js` no puede importar módulos, así que `preparar.mjs` copia ese archivo dentro del guion, donde está la marca `/* AUDITORIA_DE_ACCESIBILIDAD */`. La sección G-35 las corre en 9 pantallas, con el tema claro y con el oscuro (`page.emulateMedia`).

## Qué no cubre

- Que el visor de PDF del navegador abra el archivo: solo comprueba que el enlace existe y que el servidor lo entrega como PDF. Del PDF incrustado comprueba la dirección y el alto del marco, no lo que el visor muestra.
- «Traer datos de la página», «Guardar copia del texto» (G-30) y el marcador del navegador (G-22) contra un sitio real dependen de que haya internet; usan `https://example.com/`.
- El marcador no se arrastra a la barra de favoritos, que el navegador manejado por script no tiene: G-22 corre su mismo código en la página de `example.com` y sigue la ventana emergente que abre.
- «Revisar enlaces» no se lanza: consultaría cientos de links en internet. La marca de un link roto la escribe el «otro editor», como el script `node enlaces.mjs`, y se comprueba cómo la muestra la interfaz.
- Pegar y arrastrar se simulan con eventos; no pasan por el portapapeles del sistema.

## Cómo espera

Ninguna comprobación espera un tiempo fijo (G-09):

- **Avisos:** la prueba numera cada aviso de la app y cada clic, tecla, pegado o arrastre marca un corte. `aviso(texto)` solo acepta un aviso posterior al último corte, así que nunca toma el del paso anterior aunque diga lo mismo.
- **Detalle:** `#detalle` lleva `aria-busy` mientras se pide y se pinta. `detalleListo()` espera a que se quite.
- **Datos:** `hasta(…)` pregunta por el dato (en el servidor o en la pantalla) cada 200 ms, hasta 5 s.

Un paso nuevo debe esperar así, no con `waitForTimeout`.

Última corrida completa: 2026-12-17 (con G-61), Edge, 1366 × 900, dos corridas sobre copias nuevas: 310 de 310 comprobaciones en las dos (G-61: una salida sin fuente aparece en «Huecos» con su regla y el árbol cuenta lo mismo que la vista, se abre desde ahí, y sale al enlazar una fuente; la corrida anterior, del 2026-12-07 con G-57, dio 307 de 307; G-57: la tabla con texto en línea en las celdas, la alineación, `\|`, la tabla mal formada como texto, el extracto, la sección incrustada y la tabla ancha a 420 px, que se desplaza por dentro; antes, en otra corrida, C-06.7 volvió a fallar una vez, como en G-56; G-56 deshace quitar evidencia, elegir y reabrir una etapa desde el aviso; antes, C-06.7 falló una vez sin repetirse; una corrida anterior se cortó porque playwright-cli cerró el navegador, y G-31.3 se corrigió para dos recursos con el mismo título; incluye G-55: `preparar.mjs` arranca el servidor con `TELARANA_RESPALDOS` en un archivo, así la copia del arranque falla y se ve el aviso, y la verificación nunca escribe en `respaldos/`; G-53, G-54, G-51 apagada, G-21, G-22, G-28, G-41 apagada, las de G-15 a G-20, G-05, G-06, G-23, G-27, G-30, G-35, G-37, G-29, G-31, G-24 a G-26 (G-24 espera hasta 14 s: la página pregunta cada 10 s desde G-52), G-32 a G-34, G-39 y G-40). G-33 simula un error del servidor y el servidor detenido con `page.route`; el error que deja en la consola la petición cortada a propósito se descuenta. Con G-05 y G-06, una corrida se colgó dentro de playwright-cli sin dar resultados; si pasa, se corre de nuevo sobre una copia nueva.
