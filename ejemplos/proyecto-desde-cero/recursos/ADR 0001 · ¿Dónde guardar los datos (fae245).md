---
id: "local-1796241533258-fae245"
tipo: "decision"
titulo: "ADR 0001 · ¿Dónde guardar los datos?"
padres: ["local-1796241533003-4c6530"]
metacampos: {}
creado: "2026-12-02T19:58:53.258Z"
clase: "tecnica"
criterios: ["Esfuerzo","Riesgo","Reversibilidad","Mantenimiento"]
elegido: {"camino":["local-1796241533291-ae33f4","local-1796241533308-759703","local-1796241533314-f39117","local-1796241533319-1a0ccd"],"texto":"Archivos Markdown con metadatos → Los datos se leen con cualquier editor y se respaldan copiando una carpeta → Buscar exige leer todo a memoria → Agregar un índice en memoria al arrancar","fecha":"2026-12-02T19:58:53.426Z","motivo":"Los datos tienen que sobrevivir a la aplicación (hallazgo 3). El índice en memoria resuelve la velocidad.","descartados":[{"camino":["local-1796241533296-7c2e5d","local-1796241533324-5f2a71","local-1796241533330-c5803b"],"texto":"SQLite en un archivo → Consultas rápidas y transacciones → Los datos solo se leen con la aplicación o con una herramienta de SQLite","motivo":"Los datos dejarían de leerse sin la aplicación: contradice el hallazgo 3."},{"camino":["local-1796241533302-f7898b","local-1796241533335-b6739c"],"texto":"PostgreSQL local → Hay que instalar y mantener un servidor de base de datos","motivo":"Un servidor de base de datos para una sola persona y menos de mil recursos es desproporcionado."}]}
---

## Contexto
El usuario quiere que sus datos sobrevivan a la aplicación y se lean con cualquier editor. Son menos de mil recursos. Se decide en la semana 1, antes de importar nada.

![[local-1796241533177-d83b14#Citas|Entrevista 1 · Citas]]

## Decisión
Un archivo `.md` por recurso, con metadatos arriba y la nota abajo. Sin base de datos. Cómo escribir los metadatos se decidió aparte, en la subdecisión que abre la opción elegida.

## Consecuencias
- (+) Se lee, se respalda y se versiona sin la aplicación.
- (+) Sin servidor de base de datos que mantener.
- (−) Buscar es leer todo a memoria: aceptable hasta unos miles de archivos.
- (−) Sin transacciones: las operaciones de varios archivos se validan antes de escribir.
