# ADR 0025 · Sistema de diseño en tokens y modo oscuro

- **Estado:** Aceptada
- **Fecha:** 2026-12-02

## Contexto

G-37 pide que los colores, espacios y tipografías de `web/estilos.css` salgan de variables definidas en un solo lugar, que la aplicación siga el modo oscuro del sistema sin perder contraste, y una vista de tarjetas. G-35 pide contraste WCAG AA y foco siempre visible. La hoja tenía unas pocas variables de color en `:root` y más de 60 colores, tamaños y espacios escritos en cada regla. No hay framework ni preprocesador (ADR 0002).

## Decisión

- **Tokens en `:root`**, con nombres en español y por función, no por color:
  - superficies y texto (`--fondo`, `--superficie`, `--tinta`, `--tenue`…);
  - acento y lo que va sobre él (`--sobre-acento`);
  - invertido (fichas marcadas, opciones de Futuros);
  - aviso flotante, advertencia (`--ambar-*`) y error (`--error-*`, `--peligro`);
  - estados de Futuros y un color por tipo de conexión de la telaraña.
- **Escalas** para lo demás: espacios `--e-px` a `--e-12` (1 a 28 px), letra `--t-xs` a `--t-5xl` (11 a 22 px), radios `--r-xs` a `--r-pill` y las dos fuentes. Las alturas y anchos de cada componente (por ejemplo, el mínimo de 36 px de un botón) siguen en la regla: no son espacios ni tipografía.
- **El mismo hex puede ser dos tokens.** El blanco del texto sobre el acento y el de una ficha marcada eran iguales en el tema claro, pero en el oscuro uno pasa a oscuro sobre un acento claro y el otro a oscuro sobre un fondo invertido. La conversión se hizo regla por regla, no reemplazando hex a ciegas.
- **El tema oscuro** sigue al sistema con `@media (prefers-color-scheme: dark)` y solo redefine los tokens de color; `color-scheme: light dark` hace que los controles nativos también cambien. No hay un interruptor propio: el criterio pide seguir al sistema.
- **El contraste se mide, no se supone:**
  - `pruebas/contraste.test.mjs` lee los dos temas de la hoja y exige 4,5:1 a cada par de texto y fondo, y 3:1 al foco, las líneas del grafo y los bordes de estado. También exige que la hoja no use colores fuera de los tokens.
  - En Edge, `pruebas/interfaz/accesibilidad.js` mide el contraste de cada texto visible contra su fondo real en 9 pantallas y los dos temas, que cada control tenga nombre y que el foco se vea al recorrer con Tab.
  - La medición encontró dos casos: la línea ámbar del tema claro (2,97:1, se oscureció a `#9E7409`) y el campo de fecha, que pasa el foco a su botón de calendario y perdía el contorno (ahora también con `:focus-within`).
- **Vista de tarjetas:** «Ver como: Lista / Tarjetas» en la fila de orden de cualquier lista. Cada tarjeta muestra la imagen, la vista previa del link o las notas, con la misma casilla de selección y el mismo botón que abre el detalle. La elección se recuerda en el navegador.

## Consecuencias

- Cambiar un color, un espacio o un tamaño es cambiar un token; un tema nuevo es otro bloque que redefine los de color.
- Una regla nueva debe usar tokens: la prueba falla si aparece un hex o un `rgba()` fuera de `:root`.
- El tema oscuro no tenía interruptor en la aplicación. Desde G-54 (2026-12-04, a pedido del usuario) «Ajustes» elige «Como el sistema», «Claro» u «Oscuro»: `data-tema` en `<html>`, puesto por `web/tema.js` antes de pintar y recordado en el navegador. El bloque `:root[data-tema="oscuro"]` repite los tokens del oscuro del sistema, y `pruebas/contraste.test.mjs` exige que sean iguales.
- Los tamaños de los componentes siguen en píxeles en cada regla; una escala de tamaños sería otra decisión.
