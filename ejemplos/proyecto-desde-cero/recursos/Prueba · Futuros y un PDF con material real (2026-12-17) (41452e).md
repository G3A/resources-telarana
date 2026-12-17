---
id: "local-1797544277820-41452e"
tipo: "nota"
titulo: "Prueba · Futuros y un PDF con material real (2026-12-17)"
padres: ["local-1796241533024-8bd81c"]
relaciones: [{"tipo":"verifica","a":"local-1796241533791-142497"}]
metacampos: {"rol":"prueba","nivel":"manual"}
creado: "2026-12-17T21:51:17.820Z"
modificado: "2026-12-17T21:51:17.856Z"
---

Prueba manual de G-38, en Edge a 1366 × 900, sobre una copia del vault. La decisión es [[local-1797544160193-b52ca7|el ADR 0034]]: 4 opciones, 9 consecuencias, 6 futuros y 4 subdecisiones (dos abiertas). El PDF es la plantilla «Segundo cerebro»: 2 páginas, 188 KB, fondo oscuro.

## Futuros con muchas ramas

- El mapa se lee: los 6 futuros están a la vista, los descartados se atenúan con su motivo y cada subdecisión cuelga de su tarjeta con su estado.
- **Falla:** el futuro elegido no cabe. Con tres consecuencias, el mapa mide 1215 px y el recuadro muestra 1039: «Futuro 1 · Elegido» y su motivo quedan fuera. La barra para desplazarse está al final del mapa, 1213 px más abajo.
- **Molesta:** el motivo de un descarte se repite igual bajo cada futuro de la misma opción.
- **Molesta:** el motivo de la elección queda en una columna de unos 120 px y se parte en muchas líneas.

## El PDF real

- En otra pestaña abre en la página pedida («2 de 2») y se lee bien.
- Incrustado con `#page=2` muestra la página 2.
- **Falla:** en el panel de detalle el marco mide 282 px de ancho, también con la ventana a 1920 px. La página entra completa, pero el texto no se lee: hay que abrirla en otra pestaña.
- **Sin confirmar:** las primeras veces el marco quedó gris más de 10 segundos, también con el PDF de ejemplo de 3 páginas. Puede ser del navegador manejado por script.

## Lo que no cubre

Un PDF escaneado o de muchas páginas: este tiene 2 y trae texto.
