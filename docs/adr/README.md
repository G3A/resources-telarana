# Registro de decisiones de arquitectura

| # | Decisión | Estado |
|---|---|---|
| [0001](0001-almacenamiento-en-archivos-markdown.md) | Almacenamiento en archivos Markdown | Aceptada |
| [0002](0002-sin-framework-ni-dependencias.md) | Interfaz sin framework y servidor sin dependencias | Aceptada; confirmada para Futuros en el ADR 0012; a revisar con el árbol de nodos compartidos, el grafo o el editor de funciones |
| [0003](0003-origen-chat-propio-de-teams.md) | Origen de datos: el chat propio de Teams por Microsoft Graph | Aceptada; sincronización desactivada desde el 2026-12-01 |
| [0004](0004-modelo-de-recurso-y-anidacion.md) | Modelo de recurso, identidad y anidación; fecha de última modificación (ampliado el 2026-12-02) | Aceptada |
| [0005](0005-vista-previa-desde-la-pagina.md) | La vista previa de los links se obtiene de cada página | Aceptada |
| [0006](0006-unir-sin-borrar.md) | Unir duplicados y citas sin borrar archivos | Aceptada |
| [0007](0007-clasificacion-por-reglas.md) | Clasificación inicial por reglas, sin modelo de lenguaje | Aceptada |
| [0008](0008-seguridad-del-servidor-local.md) | Protecciones del servidor local | Aceptada |
| [0009](0009-alcance-de-la-primera-version.md) | Alcance de la primera versión | Aceptada |
| [0010](0010-papelera-creacion-y-subidas-desde-la-interfaz.md) | Eliminar, crear y subir archivos desde la interfaz; filtro de direcciones por la IP resuelta (ampliado el 2026-12-02) | Aceptada |
| [0011](0011-incrustaciones-y-markdown-propio.md) | Incrustaciones por id con alias y Markdown interpretado a mano; links simples `[[...]]` (ampliado el 2026-12-02) | Aceptada |
| [0012](0012-relaciones-con-tipo-y-futuros.md) | Relaciones con tipo y modelo de Futuros | Aceptada |
| [0013](0013-sugerencias-de-evidencia-por-reglas.md) | Sugerencias de evidencia por reglas, calculadas y sin guardar | Aceptada |
| [0014](0014-relaciones-con-tipo-entre-recursos.md) | Relaciones con tipo entre recursos cualquiera | Aceptada |
| [0015](0015-trazabilidad-por-reglas.md) | Trazabilidad y huecos por reglas, calculados y sin guardar | Aceptada |
| [0016](0016-telarana-grafo-a-mano.md) | La telaraña: el vecindario de un recurso, dibujado a mano en SVG | Aceptada |
| [0017](0017-metacampos-con-tipo-y-vistas-guardadas.md) | Metacampos con tipo y vistas guardadas, como configuración de la carpeta de datos | Aceptada |
| [0018](0018-diario-de-operaciones.md) | Diario de operaciones: recuperar lo que se corta y «Deshacer» que sobrevive al reinicio | Aceptada |
| [0019](0019-repaso-y-vista-hoy.md) | Repaso periódico y vista «Hoy» | Aceptada |
| [0020](0020-cambios-hechos-por-fuera.md) | Ver los cambios hechos por fuera sin «Recargar datos»: vigilar la carpeta y que la página pregunte | Aceptada |
| [0021](0021-temas-sugeridos-por-reglas.md) | Temas sugeridos para lo nuevo, por reglas y sin guardar | Aceptada |
| [0022](0022-restaurar-con-lo-anidado.md) | Restaurar un tema con lo que tenía anidado: anotarlo al eliminar | Aceptada |
| [0023](0023-carpeta-de-entrada.md) | Carpeta de entrada vigilada: lo que se suelta en ella llega a la Bandeja | Aceptada |
| [0024](0024-enlaces-rotos-y-copia-del-texto.md) | Enlaces rotos y copia del texto de la página, con las reglas de seguridad de C-03 y G-07 | Aceptada |
| [0025](0025-sistema-de-diseno-y-modo-oscuro.md) | Sistema de diseño en tokens, modo oscuro que sigue al sistema y contraste medido | Aceptada |
| [0026](0026-decisiones-abiertas-de-la-version-2.md) | Decisiones abiertas de la versión 2: marcador con ventana que confirma, `docs/` aparte del vault, renombrar en la interfaz, plantillas de cuerpo, sin celular | Aceptada |
| [0027](0027-busqueda-por-significado-con-ollama.md) | Búsqueda por significado como experimento: `embeddinggemma` en Ollama (antes `qwen3-embedding:0.6b`; cinco modelos comparados), local y apagada por defecto | Aceptada (experimento) |
| [0028](0028-imagenes-descritas-por-un-modelo-de-vision.md) | Buscar imágenes por lo que se ve en ellas: `qwen3-vl:4b-instruct` las describe en el mismo Ollama local, y la descripción entra a la búsqueda por significado | Aceptada |
| [0029](0029-despliegue-con-docker-compose.md) | Desplegar con docker compose: tu vault en el 4173 y el de ejemplo en el 4174, publicados solo en 127.0.0.1, con sondeo para ver lo editado desde Windows y un cerrojo por carpeta | Aceptada |
| [0030](0030-arnes-homoiconico-en-el-vault.md) | El arnés del agente vive en el vault de ejemplo, con la forma de cualquier otro dato (homoiconicidad), y se mejora por contraste como en *Harness²*; enmienda la D-07 | Aceptada |
| [0031](0031-respaldo-automatico-de-la-interfaz.md) | Respaldo automático de lo que se cambia desde la interfaz: una copia al día, si algo cambió, con las últimas 14 | Aceptada |
| [0032](0032-datos-en-un-repositorio-privado-aparte.md) | Tus datos en un repositorio git privado aparte, guardado a mano con `guardar-datos.mjs`; amplía la D-05 | Aceptada |
| [0033](0033-integracion-continua-con-github-actions.md) | Integración continua con GitHub Actions: `node --test` en Linux y Windows con cada push, sin instalar nada, y un reportero propio que marca el commit con el nombre de la prueba que falla | Aceptada |
| [0034](0034-los-vaults-como-segundo-cerebro.md) | Los vaults son el segundo cerebro y Claude Code, su bibliotecario: RAW y WIKI ya existen, las reglas viven en un tema «Bibliotecario» de cada vault, las respuestas en «Salidas», y nada se guarda sin fuente | Aceptada |
