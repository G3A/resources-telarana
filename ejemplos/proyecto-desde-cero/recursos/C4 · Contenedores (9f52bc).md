---
id: "local-1796241533243-9f52bc"
tipo: "nota"
titulo: "C4 · Contenedores"
padres: ["local-1796241532999-072107"]
metacampos: {"estado":"vigente","nivel":"N2"}
creado: "2026-12-02T19:58:53.243Z"
modificado: "2026-12-03T17:28:24.290Z"
---

Basado en ![[local-1796241533055-f64261|Modelo C4]]

## Contenedores
- **Interfaz web:** HTML, CSS y JS nativos, sin compilar. Habla con el servidor por REST/JSON con la cabecera `X-Telarana`.
- **Servidor local:** Node sin dependencias, escucha solo en 127.0.0.1. Lee y escribe la carpeta de datos.
- **Scripts:** extraer, enriquecer, unir y clasificar. Se corren a mano y son repetibles.
- **Carpeta de datos:** un archivo `.md` por recurso, más imágenes y PDF.

## Externos
- **Microsoft Graph:** solo para importar, con token delegado.
- **Sitios de los links:** solo al pedir la vista previa.
- **Ollama (opcional):** en el mismo computador, solo si se enciende la búsqueda por significado ([[local-1796318903928-8f0197|ADR 0027]]).
- **Marcador del navegador:** abre la ventana `/capturar` de la interfaz; guardar sale de la propia aplicación ([[local-1796318903625-a81b20|ADR 0026]]).

## Frontera de seguridad
Todo corre en el computador del usuario. Ver ![[local-1796241533134-d9ea18|SSRF · OWASP]] para el único punto donde el servidor sale a internet.
