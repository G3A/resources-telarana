# ADR 0033 · Integración continua con GitHub Actions: `node --test` en Linux y Windows, sin instalar nada

- **Estado:** Aceptada
- **Fecha:** 2026-12-17
- **Cierra:** G-03. **Respeta:** el [ADR 0002](0002-sin-framework-ni-dependencias.md) (sin dependencias) y la D-05 (`datos/` fuera del repositorio)

## Contexto

G-03 esperaba un repositorio remoto. El usuario decidió no crearlo el 2026-12-03 ([ADR 0026](0026-decisiones-abiertas-de-la-version-2.md)), y el 2026-12-16 el código se publicó en GitHub (`G3A/resources-telarana`). Hasta ahora las pruebas solo corrían en el computador del usuario, con Windows. La imagen de Docker corre en Linux ([ADR 0029](0029-despliegue-con-docker-compose.md)) y nada probaba el código ahí.

## Decisión

- **Un workflow de GitHub Actions**, `.github/workflows/pruebas.yml`. Corre con cada push, con cada pull request y a mano (`workflow_dispatch`).
  - Corre `node --test` con Node 24, la misma versión de la imagen de Docker, en `ubuntu-latest` y en `windows-latest`. Si uno falla, el otro sigue (`fail-fast: false`).
  - Solo usa `actions/checkout@v7` y `actions/setup-node@v7`. No instala nada más: ni `npm ci` ni caché de dependencias, porque no hay dependencias.
  - Tiene permisos de solo lectura (`contents: read`) y un tope de 15 minutos. Un push nuevo a la misma rama cancela la corrida anterior.
- **Un reportero propio para GitHub**, `scripts/reportero-github.mjs`, sin dependencias. Corre junto al reportero `spec` de Node.
  - Cada prueba que falla sale como una línea `::error` con el archivo, la línea y la columna, el nombre de la prueba como título y el mensaje del error. Así GitHub marca el commit en rojo y muestra el nombre de la prueba en el resumen y junto al código.
  - Las suites no se anotan aparte: se anota cada prueba que falló dentro de ellas.
  - Al final suma un `::notice` con cuántas pruebas fallaron.
- **La barra invertida se rechaza en cualquier sistema.** Al servir `web/`, `/imagenes/` y `/archivos/` se responde 403 a una ruta con `\`. En Windows `..\` ya daba 403. En Linux, `\` no separa carpetas, así que esa misma ruta daba 404: nunca salía de la carpeta, pero la respuesta cambiaba según el sistema. La primera corrida en Linux lo encontró.

## Opciones descartadas

- **Solo Linux.** Es donde corre Docker, pero el usuario trabaja y corre los scripts en Windows. Las dos corridas no comparten fallas (la de la barra invertida solo aparecía en Linux).
- **Un reportero de terceros** (JUnit con una acción que publique el informe, o un paquete de npm para GitHub). Contradice el ADR 0002, y una anotación por prueba ya cumple el criterio.
- **Las pruebas en Edge (`pruebas/interfaz/verificar.js`).** Usan `playwright-cli` instalado en el computador y no forman parte de `node --test`. Siguen siendo una verificación manual de cada historia.

## Consecuencias

- Cada commit enviado queda en verde o en rojo, y una falla muestra el nombre de la prueba sin abrir el registro.
- Las pruebas que dependen del sistema (rutas, finales de línea, permisos) se comprueban en Linux, el sistema donde corre la imagen de Docker.
- Las pruebas no tocan `datos/` ni lo necesitan: en un clon limpio esa carpeta no existe, y las pruebas usan carpetas temporales.
- Si GitHub publica otra versión mayor de `checkout` o `setup-node`, hay que subir la versión a mano. No se configuró Dependabot.
