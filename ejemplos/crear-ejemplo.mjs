// Crea un vault de DEMOSTRACIÓN: cómo se usaría Telaraña para construir este mismo proyecto desde cero,
// como un proyecto de software serio (visión, requisitos, arquitectura, decisiones, iteraciones, calidad).
//
// El vault de la aplicación, ejemplos/proyecto-desde-cero/, nació de este script pero ahora es VIVO (D-06):
// se edita con la aplicación y se versiona en git. Este script nunca escribe sobre él ni sobre datos/ (G-12).
//
// Uso:  node ejemplos/crear-ejemplo.mjs                    crea la demostración en una carpeta temporal nueva
//       node ejemplos/crear-ejemplo.mjs <carpeta>          en esa carpeta, si no existe o está vacía
//       node ejemplos/crear-ejemplo.mjs <carpeta> --rehacer  la borra y la vuelve a crear, solo si es una demostración
//                                                          creada por este script (lleva el archivo .demo-telarana)
//
// No escribe archivos a mano: levanta el servidor sobre la carpeta y usa su API, igual que la interfaz.
// Así el formato es exactamente el que la aplicación espera.

import path from 'node:path';
import os from 'node:os';
import { rm, readdir, mkdtemp, mkdir, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { iniciar } from '../servidor.mjs';
import { futurosDe } from '../web/futuros.js';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MARCA = '.demo-telarana';
const PROTEGIDAS = [
  [path.join(RAIZ, 'ejemplos', 'proyecto-desde-cero'), 'es el vault vivo de la aplicación (D-06): se edita con la aplicación, no se regenera'],
  [path.join(RAIZ, 'datos'), 'es la carpeta de tus datos reales'],
  [RAIZ, 'es la raíz del proyecto'],
];
const args = process.argv.slice(2);
const rehacer = args.includes('--rehacer');
const pedida = args.find((a) => !a.startsWith('--'));
const mismaRuta = (a, b) => path.relative(a, b) === '';
const dentroDe = (padre, hijo) => { const r = path.relative(padre, hijo); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const negar = (motivo) => { console.error(`No se crea la demostración: ${motivo}.`); process.exit(1); };

let destino;
if (!pedida) {
  if (rehacer) negar('--rehacer necesita la carpeta de una demostración anterior');
  destino = await mkdtemp(path.join(os.tmpdir(), 'telarana-demo-'));
} else {
  destino = path.resolve(pedida);
  for (const [protegida, porque] of PROTEGIDAS) {
    if (protegida === RAIZ ? mismaRuta(protegida, destino) : dentroDe(protegida, destino)) negar(`${destino} ${porque}`);
  }
  const contenido = await readdir(destino).catch(() => null); // null: no existe
  if (contenido?.length) {
    if (!rehacer) negar(`${destino} ya tiene archivos. Usa --rehacer si es una demostración anterior`);
    const esDemo = await access(path.join(destino, MARCA)).then(() => true, () => false);
    if (!esDemo) negar(`${destino} no es una demostración creada por este script (le falta ${MARCA}); no se borra`);
    await rm(destino, { recursive: true, force: true });
  }
}
await mkdir(destino, { recursive: true });
await writeFile(path.join(destino, MARCA), 'Vault de demostración creado por ejemplos/crear-ejemplo.mjs. Se puede rehacer con --rehacer.\n', 'utf8');

const srv = await iniciar({ datos: destino, puerto: 0, vistaPrevia: async () => { throw new Error('sin red en el ejemplo'); } });

async function api(ruta, cuerpo, metodo = 'POST', crudo = null) {
  const r = await fetch(srv.url + ruta, {
    method: metodo,
    headers: { 'x-telarana': '1', ...(crudo ? {} : { 'content-type': 'application/json' }) },
    body: crudo ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`${metodo} ${ruta}: ${j.error ?? r.status}`);
  return j;
}
const crear = (datos) => api('/api/recursos', datos);
const cambiar = (id, cambios) => api(`/api/recursos/${id}`, cambios, 'PATCH');
const tema = async (titulo, padre, cuerpo = '') => (await crear({ tipo: 'tema', titulo, cuerpo, padres: padre ? [padre] : [] })).id;
// El título ya se ve arriba del detalle: un «# Título» al inicio del cuerpo solo lo repetiría (y ensucia el extracto de la lista).
const nota = async (titulo, padres, cuerpo, metacampos) => {
  const r = await crear({ tipo: 'nota', titulo, cuerpo: cuerpo.replace(/^# [^\n]*\n+/, ''), padres });
  if (metacampos) await cambiar(r.id, { metacampos });
  return r.id;
};
const link = async (titulo, url, padres, { sitio, descripcion, nota: cuerpo = '', meta = {} } = {}) => {
  const r = await crear({ tipo: 'link', titulo, url, padres, cuerpo, vistaPrevia: { titulo, descripcion, sitio } });
  await cambiar(r.id, { metacampos: meta });
  return r.id;
};
const ref = (id, titulo, parte = '') => `![[${id}${parte}|${titulo}]]`;

// ---------- PDF mínimo, para mostrar una incrustación de PDF ----------
// Recibe las líneas de una página, o una lista de páginas (cada una, una lista de líneas). Texto en latin1, sin tildes.
function pdfDeTexto(paginas) {
  if (typeof paginas[0] === 'string') paginas = [paginas];
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  // Objetos: 1 catálogo, 2 páginas, 3 fuente; luego, por cada página, su objeto Page y su contenido.
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  const kids = [];
  paginas.forEach((lineas, i) => {
    const texto = ['BT', '/F1 12 Tf', '14 TL', '60 780 Td', ...lineas.map((l) => `(${esc(l)}) '`), 'ET', 'BT', '/F1 9 Tf', '280 40 Td', `(Pagina ${i + 1} de ${paginas.length}) Tj`, 'ET'].join('\n');
    const pagina = objetos.length + 1;
    kids.push(`${pagina} 0 R`);
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${pagina + 1} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    objetos.push(`<< /Length ${Buffer.byteLength(texto, 'latin1')} >>\nstream\n${texto}\nendstream`);
  });
  objetos[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${paginas.length} >>`;
  let salida = '%PDF-1.4\n';
  const posiciones = objetos.map((o, i) => { const p = Buffer.byteLength(salida, 'latin1'); salida += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = Buffer.byteLength(salida, 'latin1');
  salida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  salida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(salida, 'latin1');
}

// =====================================================================
// 1 · Temas: la estructura de un proyecto de software
// =====================================================================

const T = {};
T.proyecto = await tema('00 · Proyecto', null, 'Por qué existe el proyecto, para quién y qué entra en la primera versión.');
T.descubrimiento = await tema('01 · Descubrimiento', null, 'Lo que se aprendió antes de escribir código: el problema, las entrevistas y lo que ya existe.');
T.investigacion = await tema('Investigación de herramientas', T.descubrimiento);
T.requisitos = await tema('02 · Requisitos', null, 'Historias de usuario con criterios de aceptación. Metacampos: `prioridad` (MoSCoW), `estado`, `puntos`, `iteracion`.');
T.epicaRecursos = await tema('Épica · Organizar recursos', T.requisitos);
T.epicaImportar = await tema('Épica · Importar desde Teams', T.requisitos);
T.epicaFuturos = await tema('Épica · Futuros', T.requisitos);
T.arquitectura = await tema('03 · Arquitectura', null, 'Modelo C4, modelo de datos y las decisiones de arquitectura (ADR).');
T.adr = await tema('ADR · Decisiones de arquitectura', T.arquitectura, 'Cada ADR es una decisión de Futuros: sus notas registran Contexto, Decisión y Consecuencias, y su mapa muestra las opciones que se compararon. Está abierta o elegida. Los números son los de `docs/adr/`: los que faltan aún no se cargaron como decisiones (G-13).');
T.construccion = await tema('04 · Construcción', null, 'El trabajo por iteraciones. Cada iteración tiene objetivo, tareas y cierre.');
T.it1 = await tema('Iteración 1 · Importar y ver', T.construccion);
T.it2 = await tema('Iteración 2 · Organizar', T.construccion);
T.it3 = await tema('Iteración 3 · Futuros', T.construccion);
T.calidad = await tema('05 · Calidad', null, 'Estrategia de pruebas, riesgos y la evidencia de que algo funciona.');
T.entrega = await tema('06 · Entrega y operación', null, 'Cómo se instala, se respalda y se recupera.');
T.seguimiento = await tema('07 · Seguimiento', null, 'Bitácora, retrospectivas y métricas.');
T.referencias = await tema('Referencias', null, 'Documentación externa. Cada link lleva `formato` y, si aplica, `autor`.');

// =====================================================================
// 2 · Referencias externas (links con vista previa y metacampos)
// =====================================================================

const L = {};
L.graphChats = await link('Listar mensajes de un chat · Microsoft Graph', 'https://learn.microsoft.com/en-us/graph/api/chat-list-messages', [T.referencias, T.investigacion],
  { sitio: 'Microsoft Learn', descripcion: 'Obtiene la lista de mensajes de un chat. Requiere Chat.Read delegado.', meta: { formato: 'documentación', autor: 'Microsoft' },
    nota: 'Clave para la épica de importación: el chat con uno mismo aparece como `48:notes`. ^graph1' });
L.deviceCode = await link('Flujo de código de dispositivo · Microsoft identity platform', 'https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code', [T.referencias, T.investigacion],
  { sitio: 'Microsoft Learn', descripcion: 'Inicio de sesión para aplicaciones sin navegador propio.', meta: { formato: 'documentación', autor: 'Microsoft' } });
L.c4 = await link('El modelo C4 para diagramas de arquitectura', 'https://c4model.com/', [T.referencias, T.arquitectura],
  { sitio: 'c4model.com', descripcion: 'Contexto, contenedores, componentes y código.', meta: { formato: 'documentación', autor: 'Simon Brown' } });
L.adr = await link('Architecture Decision Records', 'https://adr.github.io/', [T.referencias, T.adr],
  { sitio: 'adr.github.io', descripcion: 'Plantillas y herramientas para registrar decisiones de arquitectura.', meta: { formato: 'documentación' } });
L.nygard = await link('Documenting Architecture Decisions', 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions', [T.referencias, T.adr],
  { sitio: 'Cognitect', descripcion: 'El artículo original que propone los ADR.', meta: { formato: 'artículo', autor: 'Michael Nygard' } });
L.obsidianEmbeds = await link('Incrustar archivos · Obsidian Help', 'https://help.obsidian.md/Linking+notes+and+files/Embed+files', [T.referencias, T.investigacion],
  { sitio: 'Obsidian Help', descripcion: 'Sintaxis ![[...]] para notas, encabezados, bloques, imágenes y PDF.', meta: { formato: 'documentación', autor: 'Obsidian' },
    nota: 'Referencia para la sintaxis de incrustaciones: se copia la de Obsidian para que el usuario no aprenda otra.' });
L.nodeTest = await link('Test runner · Node.js', 'https://nodejs.org/api/test.html', [T.referencias, T.calidad],
  { sitio: 'nodejs.org', descripcion: 'El ejecutor de pruebas que trae Node, sin dependencias.', meta: { formato: 'documentación', autor: 'Node.js' } });
L.nodeHttp = await link('HTTP · Node.js', 'https://nodejs.org/api/http.html', [T.referencias, T.arquitectura],
  { sitio: 'nodejs.org', descripcion: 'Módulo http para el servidor local.', meta: { formato: 'documentación', autor: 'Node.js' } });
L.playwright = await link('Playwright', 'https://playwright.dev/', [T.referencias, T.calidad],
  { sitio: 'playwright.dev', descripcion: 'Automatización de navegadores para pruebas de interfaz.', meta: { formato: 'documentación', autor: 'Microsoft' } });
L.sqlite = await link('Appropriate Uses For SQLite', 'https://www.sqlite.org/whentouse.html', [T.referencias, T.investigacion],
  { sitio: 'sqlite.org', descripcion: 'Cuándo SQLite es buena idea y cuándo no.', meta: { formato: 'documentación' } });
L.plainText = await link('File over app', 'https://stephango.com/file-over-app', [T.referencias, T.descubrimiento],
  { sitio: 'stephango.com', descripcion: 'Si quieres que tus datos duren, guárdalos en archivos que controlas, en formatos que se pueden leer.', meta: { formato: 'artículo', autor: 'Steph Ango' } });
L.zettel = await link('Introduction to the Zettelkasten Method', 'https://zettelkasten.de/introduction/', [T.referencias, T.descubrimiento],
  { sitio: 'zettelkasten.de', descripcion: 'Notas pequeñas, enlazadas, que crecen con el tiempo.', meta: { formato: 'artículo' } });
L.moscow = await link('MoSCoW method', 'https://en.wikipedia.org/wiki/MoSCoW_method', [T.referencias, T.requisitos],
  { sitio: 'Wikipedia', descripcion: 'Must, Should, Could, Won\'t: priorizar requisitos.', meta: { formato: 'artículo' } });
L.owaspSsrf = await link('Server Side Request Forgery · OWASP', 'https://owasp.org/www-community/attacks/Server_Side_Request_Forgery', [T.referencias, T.calidad],
  { sitio: 'OWASP', descripcion: 'Cuando el servidor pide direcciones que le pasa el usuario.', meta: { formato: 'documentación', autor: 'OWASP' } });
L.react = await link('React', 'https://react.dev/', [T.investigacion],
  { sitio: 'react.dev', descripcion: 'Biblioteca para interfaces de usuario.', meta: { formato: 'documentación' } });

// =====================================================================
// 3 · Proyecto: visión, alcance, glosario
// =====================================================================

const glosario = await nota('Glosario', [T.proyecto], `# Glosario

## Recurso
Cualquier cosa guardada: link, nota, imagen, PDF, tema, decisión, opción o consecuencia. Es un archivo Markdown con metadatos arriba.

## Tema
Un recurso que agrupa a otros. Un recurso puede estar en varios temas a la vez (anidación sin límite de niveles).

## Bandeja
Lo que todavía no está en ningún tema. La meta es que quede vacía.

## Metacampo
Un dato libre clave → valor que enriquece un recurso: \`prioridad\`, \`estado\`, \`autor\`…

## Incrustación
Mostrar dentro de una nota otro recurso, o una sección o un bloque de él, con \`![[...]]\`. Se lee del original cada vez.

## Futuro
Un camino posible de una decisión: una opción y las consecuencias que la siguen.

## ADR
Registro de una decisión de arquitectura. Aquí es una decisión de Futuros con título «ADR NNNN · pregunta»: el registro va en sus notas y lo elegido, en su mapa.
`);

const vision = await nota('Visión del producto', [T.proyecto], `# Visión del producto

## Problema
Llevo años enviándome links, textos e imágenes por el chat de Teams conmigo mismo. Son cientos, sin orden, y cuando busco algo no lo encuentro. Lo que guardé para aprender o para decidir se pierde. ^problema

## Para quién
Una sola persona: quien se envía los mensajes. Trabaja en su computador; no necesita compartir ni sincronizar entre equipos (por ahora).

## Propuesta
Una aplicación local que importa el chat, lo convierte en archivos Markdown que se leen sin la aplicación, y permite organizarlos en temas anidados, enriquecerlos con metacampos, conectarlos entre sí y usarlos como evidencia al tomar decisiones.

## Qué no es
- No es un gestor de tareas ni un Obsidian completo.
- No es multiusuario ni está en la nube.
- No usa IA para clasificar en la primera versión: reglas que se puedan explicar.

## Cómo sabremos que funciona
- La Bandeja queda vacía y se mantiene así con lo nuevo que entra.
- Encontrar un recurso toma menos de 10 segundos con el buscador.
- Al menos una decisión real se toma con la vista de Futuros.

Términos: ${ref(glosario, 'Glosario', '#Recurso')}
`, { estado: 'aprobada', version: '1.0' });

const alcance = await nota('Alcance de la primera versión', [T.proyecto], `# Alcance de la primera versión

Prioridades con MoSCoW (ver ${ref(L.moscow, 'MoSCoW method')}).

## Must
- Importar el historial del chat a archivos Markdown e imágenes.
- Árbol de temas con anidación, lista con filtros, detalle editable.
- Metacampos libres. Selección en lote.

## Should
- Vista previa de los links (título y descripción).
- Clasificación inicial por palabras clave.
- Notas en Markdown con incrustaciones al estilo Obsidian.
- Futuros: decisiones, opciones, consecuencias y evidencia.

## Could
- Sugerencias de evidencia.
- Papelera con vista de cada entrada.

## Won't (esta versión)
- Vista de grafo («la telaraña»): se decide con el uso.
- Sincronización continua con Teams.
- Varios usuarios o varios computadores.
`, { estado: 'aprobado' });

await nota('Interesados y roles', [T.proyecto], `# Interesados y roles

## Dueño del producto y usuario
La persona que se envía los mensajes. Espera encontrar y usar lo que guardó.

## Desarrollo
Un desarrollador con un asistente de IA. Espera decisiones explícitas y pruebas que corran sin instalar nada.

## Administrador de Entra ID
TI de la organización. Espera que el permiso sea delegado y mínimo (\`Chat.Read\`).
`);

const kickoffPdf = await api(`/api/subir?nombre=acta-inicio.pdf&titulo=${encodeURIComponent('Acta de inicio del proyecto (PDF)')}&padre=${T.proyecto}`, undefined, 'POST',
  pdfDeTexto([
    'Telarana de recursos - Acta de inicio', '',
    'Fecha: lunes de la semana 1', 'Participantes: duenio del producto, desarrollo', '',
    'Objetivo: organizar los recursos enviados al chat propio de Teams.',
    'Restricciones: local, sin dependencias, datos legibles sin la aplicacion.',
    'Primer hito: importar el historial completo (iteracion 1).', '',
    'Acuerdo: cada decision de arquitectura se registra como ADR.',
  ]));

// =====================================================================
// 4 · Descubrimiento
// =====================================================================

const entrevista = await nota('Entrevista 1 · Cómo guardo hoy', [T.descubrimiento], `# Entrevista 1 · Cómo guardo hoy

Conversación de 30 minutos con el usuario, semana 1.

## Lo que hace
Comparte desde el celular al chat «Tú» de Teams porque es lo que tiene abierto todo el día. A veces agrega una línea de contexto, casi siempre no.

## Lo que le duele
Cuando quiere retomar un tema (por ejemplo, pruebas de contrato) sabe que guardó tres o cuatro cosas buenas, pero no sabe cuándo ni con qué palabras. Termina buscando de nuevo en Google. ^dolor-buscar

Guarda cosas para decidir («¿java o nodejs?»), pero la decisión queda en la cabeza y la evidencia en el chat. ^dolor-decidir

## Citas
> «No quiero otra aplicación donde tenga que copiar todo a mano.»

> «Si mañana dejo de usarla, quiero que mis cosas sigan ahí, legibles.»
`, { tipo_fuente: 'entrevista', fecha: 'semana 1' });

await nota('Hallazgos del descubrimiento', [T.descubrimiento], `# Hallazgos del descubrimiento

1. **El chat es el buzón de entrada, y debe seguir siéndolo.** La aplicación importa; no reemplaza la costumbre.
2. **El valor está en volver a encontrar.** Prioridad alta al buscador y a la clasificación.
3. **Los archivos deben sobrevivir a la aplicación.** Lleva directo a Markdown con metadatos (ver el ADR 0001 en Futuros).
4. **Decidir es un uso real**, no un extra:

${ref(entrevista, 'Entrevista 1', '#^dolor-decidir')}

Lectura de fondo: ${ref(L.plainText, 'File over app')}
`, { estado: 'cerrado' });

await nota('Comparación con lo que ya existe', [T.investigacion], `# Comparación con lo que ya existe

- **Obsidian:** excelente con Markdown e incrustaciones, pero no importa Teams y los metacampos de propiedades son por nota, sin vista de lista por tema con filtros. Se copia su sintaxis de incrustación.
- **Notion / OneNote:** los datos quedan en la nube y en formato propio. Contra el hallazgo 3.
- **Raindrop / Pocket:** buenos para links, no para notas, imágenes ni decisiones.

Conclusión: construir, pero pequeño y con archivos abiertos.
`);

// =====================================================================
// 5 · Requisitos: historias con criterios de aceptación
// =====================================================================

const historia = (titulo, padres, como, quiero, para, criterios, meta) => nota(titulo, padres, `# ${titulo}

**Como** ${como}, **quiero** ${quiero}, **para** ${para}.

## Criterios de aceptación
${criterios.map((c, i) => `${i + 1}. ${c}`).join('\n')}
`, meta);

const H = {};
H.importar = await historia('HU-01 · Importar el historial del chat', [T.epicaImportar],
  'usuario', 'traer todo mi chat de Teams a archivos', 'dejar de depender de buscar en Teams',
  ['*Dado* que inicié sesión con mi cuenta, *cuando* corro la importación, *entonces* cada mensaje queda como un archivo Markdown.',
   '*Dado* un mensaje con varios links, *cuando* se importa, *entonces* cada link es un recurso aparte con el texto del mensaje como nota.',
   '*Dado* que corro la importación dos veces, *cuando* termina, *entonces* no hay duplicados.'],
  { prioridad: 'Must', estado: 'hecha', puntos: 8, iteracion: 1 });
H.vistaPrevia = await historia('HU-02 · Ver de qué trata cada link', [T.epicaImportar],
  'usuario', 'ver el título y la descripción de cada link', 'saber qué es sin abrirlo',
  ['*Dado* un link público, *cuando* se enriquece, *entonces* guarda título, descripción y sitio.',
   '*Dado* un link que exige sesión, *cuando* se enriquece, *entonces* no se consulta y queda marcado.'],
  { prioridad: 'Should', estado: 'hecha', puntos: 3, iteracion: 1 });
H.arbol = await historia('HU-03 · Organizar en temas anidados', [T.epicaRecursos],
  'usuario', 'agrupar recursos en temas y subtemas', 'encontrar todo lo de un asunto junto',
  ['*Dado* un recurso, *cuando* lo agrego a dos temas, *entonces* aparece en ambos sin copiarse.',
   '*Dado* un tema con subtemas, *cuando* veo su número, *entonces* cuenta una vez cada recurso suyo y de sus subtemas.',
   '*Dado* que intento anidar un tema dentro de su propio subtema, *cuando* guardo, *entonces* se rechaza por ciclo.'],
  { prioridad: 'Must', estado: 'hecha', puntos: 5, iteracion: 2 });
H.buscar = await historia('HU-04 · Buscar en todo', [T.epicaRecursos],
  'usuario', 'escribir trozos de palabras y encontrar el recurso', 'no tener que recordar dónde lo puse',
  ['*Dado* «contr prueb», *cuando* busco, *entonces* encuentro «Pruebas de contrato» sin importar el orden ni las tildes.',
   '*Dado* que estoy en un tema, *cuando* busco, *entonces* veo resultados de todos los temas, con opción de acotar al actual.'],
  { prioridad: 'Must', estado: 'hecha', puntos: 3, iteracion: 2 });
H.incrustar = await historia('HU-05 · Incrustar recursos en una nota', [T.epicaRecursos],
  'usuario', 'mostrar dentro de una nota otro recurso o una parte de él', 'armar resúmenes sin copiar y pegar',
  ['*Dado* `![[id#Encabezado]]`, *cuando* veo la nota, *entonces* aparece solo esa sección del original.',
   '*Dado* que el original cambia, *cuando* vuelvo a abrir la nota, *entonces* veo el cambio.',
   '*Dado* una incrustación circular, *cuando* veo la nota, *entonces* aparece un aviso y el resto de la nota se ve igual.'],
  { prioridad: 'Should', estado: 'hecha', puntos: 8, iteracion: 2 });
H.decidir = await historia('HU-06 · Comparar futuros de una decisión', [T.epicaFuturos],
  'usuario', 'escribir una decisión con sus opciones y lo que pasaría después', 'elegir con la evidencia a la vista',
  ['*Dado* una decisión con opciones y consecuencias, *cuando* abro «Filas», *entonces* cada camino posible es una fila.',
   '*Dado* un futuro, *cuando* lo elijo, *entonces* la decisión guarda cuál, cuándo, por qué y qué estaba descartado.',
   '*Dado* un futuro, *cuando* lo descarto, *entonces* me pide el motivo.'],
  { prioridad: 'Should', estado: 'hecha', puntos: 13, iteracion: 3 });
H.grafo = await historia('HU-07 · Ver la telaraña como grafo', [T.epicaRecursos],
  'usuario', 'ver los recursos y sus conexiones como un grafo', 'descubrir relaciones que el árbol no muestra',
  ['Pendiente de definir: ¿qué pregunta responde el grafo que el árbol no resuelve?'],
  { prioridad: 'Won\'t', estado: 'pospuesta', puntos: '?' });

// =====================================================================
// 6 · Arquitectura
// =====================================================================

const c4 = await nota('C4 · Contenedores', [T.arquitectura], `# C4 · Contenedores

Basado en ${ref(L.c4, 'Modelo C4')}

## Contenedores
- **Interfaz web:** HTML, CSS y JS nativos, sin compilar. Habla con el servidor por REST/JSON con la cabecera \`X-Telarana\`.
- **Servidor local:** Node sin dependencias, escucha solo en 127.0.0.1. Lee y escribe la carpeta de datos.
- **Scripts:** extraer, enriquecer, unir y clasificar. Se corren a mano y son repetibles.
- **Carpeta de datos:** un archivo \`.md\` por recurso, más imágenes y PDF.

## Externos
- **Microsoft Graph:** solo para importar, con token delegado.
- **Sitios de los links:** solo al pedir la vista previa.

## Frontera de seguridad
Todo corre en el computador del usuario. Ver ${ref(L.owaspSsrf, 'SSRF · OWASP')} para el único punto donde el servidor sale a internet.
`, { estado: 'vigente', nivel: 'N2' });

const modelo = await nota('Modelo de datos: el recurso', [T.arquitectura], `# Modelo de datos: el recurso

## Archivo
\`\`\`markdown
---
id: "local-1764600000000-a1b2c3"
tipo: "link"
titulo: "Guía del modelo C4"
url: "https://c4model.com/"
padres: ["<id de un tema>"]
metacampos: {"prioridad":"alta"}
---

La nota, en Markdown.
\`\`\`

## Reglas
- Un valor por línea, en JSON: se lee con un intérprete de 15 líneas, sin una biblioteca de YAML.
- \`padres\` es una lista: un recurso puede estar en varios temas. No se permiten ciclos.
- El nombre del archivo es el título más el final del id: legible y sin choques. ^nombres

## Futuros
Las opciones y consecuencias guardan \`relaciones\`: \`lleva_a\` (con condición), \`evidencia\` (a favor o en contra) y \`abre\` (otra decisión). Los futuros no se guardan: se calculan recorriendo \`lleva_a\`.
`, { estado: 'vigente' });

// =====================================================================
// 7 · Futuros: las decisiones del proyecto, con sus caminos.
//     Un ADR es una decisión de Futuros: sus notas son el registro (Contexto, Decisión, Consecuencias)
//     y sus opciones muestran lo que se comparó. Su estado es el de la decisión: abierta o elegida.
// =====================================================================

async function decision(titulo, clase, cuerpo, padres) {
  const d = await crear({ tipo: 'decision', titulo, clase, padres });
  if (cuerpo) await cambiar(d.id, { cuerpo });
  return d.id;
}
const adr = (n, pregunta, padres, contexto, decidido, consecuencias) => decision(`ADR ${String(n).padStart(4, '0')} · ${pregunta}`, 'tecnica',
  `## Contexto\n${contexto}\n\n## Decisión\n${decidido}\n\n## Consecuencias\n${consecuencias}\n`, padres);
const opcion = async (decisionId, titulo, valores, cuerpo = '') => {
  const r = await crear({ tipo: 'opcion', titulo, decision: decisionId, cuerpo });
  if (valores) await cambiar(r.id, { metacampos: valores });
  return r.id;
};
const despues = async (desde, titulo, condicion, cuerpo = '') => (await crear({ tipo: 'consecuencia', titulo, desde, condicion, cuerpo })).id;
const evidencia = (de, a, sentido) => api('/api/relaciones', { de, tipo: 'evidencia', a, sentido });
const descartar = (etapa, motivo) => api('/api/futuros/descartar', { etapa, motivo });
async function elegirHasta(decisionId, ultimaEtapa, motivo) {
  const todos = await api('/api/recursos', undefined, 'GET');
  const f = futurosDe(decisionId, todos).futuros.find((x) => x.etapas.at(-1).id === ultimaEtapa);
  if (!f) throw new Error(`No hay un futuro que termine en ${ultimaEtapa}`);
  return api('/api/futuros/elegir', { decision: decisionId, camino: f.etapas.map((e) => e.id), motivo });
}

// Primero los cinco ADR, para que uno pueda servir de evidencia en otro.
const A = {};
A[1] = await adr(1, '¿Dónde guardar los datos?', [T.adr],
  `El usuario quiere que sus datos sobrevivan a la aplicación y se lean con cualquier editor. Son menos de mil recursos. Se decide en la semana 1, antes de importar nada.\n\n${ref(entrevista, 'Entrevista 1 · Citas', '#Citas')}`,
  'Un archivo `.md` por recurso, con metadatos arriba y la nota abajo. Sin base de datos. Cómo escribir los metadatos se decidió aparte, en la subdecisión que abre la opción elegida.',
  '- (+) Se lee, se respalda y se versiona sin la aplicación.\n- (+) Sin servidor de base de datos que mantener.\n- (−) Buscar es leer todo a memoria: aceptable hasta unos miles de archivos.\n- (−) Sin transacciones: las operaciones de varios archivos se validan antes de escribir.');
A[2] = await adr(2, '¿Usar un framework y dependencias?', [T.adr],
  'Un solo desarrollador, una aplicación local y pequeña. Cada dependencia es mantenimiento y riesgo de cadena de suministro. Se decide al empezar la iteración 1.',
  'Node sin paquetes en el servidor; HTML, CSS y JS nativos en la interfaz; `node --test` para las pruebas.',
  '- (+) `git clone` y `node servidor.mjs`: nada más.\n- (−) Más código propio (intérprete de Markdown, componentes).\n- (?) Si llega el grafo, puede hacer falta una biblioteca: se revisa entonces.');
A[3] = await adr(3, '¿Cómo traer los mensajes de Teams?', [T.adr, T.epicaImportar],
  'Los mensajes están en el chat consigo mismo de Teams. No hay exportación oficial de ese chat.',
  `Registrar una aplicación en Entra ID con \`Chat.Read\` delegado e inicio por código de dispositivo. Borrar el registro tras importar.\n\n${ref(L.graphChats, 'Graph · mensajes de un chat', '#^graph1')}`,
  '- (+) Permiso mínimo, sin secretos de aplicación.\n- (−) Volver a sincronizar exige registrar otra aplicación.');
A[8] = await adr(8, '¿Cómo proteger el servidor local?', [T.adr],
  'El servidor escribe archivos y puede salir a internet. Cualquier página abierta en el navegador puede intentar llamarlo.',
  'Escuchar solo en 127.0.0.1; validar `Host` y `Origin`; exigir la cabecera `X-Telarana` en lo que escribe; no consultar direcciones internas en la vista previa.',
  '- (+) Una página ajena no puede escribir datos.\n- (−) El filtro de direcciones mira el nombre, no la IP resuelta: riesgo aceptado y anotado.');
A[12] = await adr(12, '¿Cómo guardar los caminos de una decisión?', [T.adr],
  `Hay que representar decisiones con caminos que se ramifican y comparten etapas, sin base de datos.\n\n${ref(H.decidir, 'HU-06')}`,
  'Cada etapa guarda sus relaciones salientes (`lleva_a`, `evidencia`, `abre`). Los futuros se calculan, no se guardan.',
  '- (+) Un solo lugar de verdad por relación.\n- (−) Hay que recorrer todos los recursos para saber qué llega a una etapa.');

// ADR 0001 · Dónde guardar los datos (elegida, con subdecisión)
const d1md = await opcion(A[1], 'Archivos Markdown con metadatos', { Esfuerzo: 'Medio', Riesgo: 'Bajo', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d1sql = await opcion(A[1], 'SQLite en un archivo', { Esfuerzo: 'Medio', Riesgo: 'Bajo', Reversibilidad: 'Medio', Mantenimiento: 'Medio' });
const d1pg = await opcion(A[1], 'PostgreSQL local', { Esfuerzo: 'Alto', Riesgo: 'Medio', Reversibilidad: 'Bajo', Mantenimiento: 'Alto' });
const d1md1 = await despues(d1md, 'Los datos se leen con cualquier editor y se respaldan copiando una carpeta', '');
const d1md2 = await despues(d1md1, 'Buscar exige leer todo a memoria', 'si pasan de unos miles de recursos');
const d1md3 = await despues(d1md2, 'Agregar un índice en memoria al arrancar', '');
const d1sql1 = await despues(d1sql, 'Consultas rápidas y transacciones', '');
const d1sql2 = await despues(d1sql1, 'Los datos solo se leen con la aplicación o con una herramienta de SQLite', '');
const d1pg1 = await despues(d1pg, 'Hay que instalar y mantener un servidor de base de datos', '');
await evidencia(d1md, L.plainText, 'a_favor');
await evidencia(d1md, entrevista, 'a_favor');
await evidencia(d1sql1, L.sqlite, 'a_favor');
await evidencia(d1sql2, L.plainText, 'en_contra');
await descartar(d1pg1, 'Un servidor de base de datos para una sola persona y menos de mil recursos es desproporcionado.');
await descartar(d1sql2, 'Los datos dejarían de leerse sin la aplicación: contradice el hallazgo 3.');
// Subdecisión que abre la opción elegida: queda en el mismo tema que el ADR 0001
const D1b = (await crear({ tipo: 'decision', titulo: '¿Cómo escribir los metadatos del archivo?', desde: d1md })).id;
const d1bJson = await opcion(D1b, 'Una clave por línea con el valor en JSON', { Esfuerzo: 'Bajo', Riesgo: 'Bajo', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d1bYaml = await opcion(D1b, 'YAML completo con una biblioteca', { Esfuerzo: 'Bajo', Riesgo: 'Medio', Reversibilidad: 'Alto', Mantenimiento: 'Medio' });
const d1bJson1 = await despues(d1bJson, 'Intérprete propio de 15 líneas, sin dependencias', '');
const d1bYaml1 = await despues(d1bYaml, 'Primera dependencia del proyecto', '');
await evidencia(d1bJson, A[2], 'a_favor');
await descartar(d1bYaml1, 'Contradice el ADR 0002: sin dependencias.');
await elegirHasta(D1b, d1bJson1, 'Sigue siendo legible como YAML y no agrega dependencias.');
await elegirHasta(A[1], d1md3, 'Los datos tienen que sobrevivir a la aplicación (hallazgo 3). El índice en memoria resuelve la velocidad.');

// ADR 0002 · Framework y dependencias (elegida)
const d2nativo = await opcion(A[2], 'Sin framework ni dependencias', { Esfuerzo: 'Medio', Riesgo: 'Bajo', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d2react = await opcion(A[2], 'React con un empaquetador', { Esfuerzo: 'Medio', Riesgo: 'Medio', Reversibilidad: 'Medio', Mantenimiento: 'Alto' });
const d2n1 = await despues(d2nativo, 'Sin paso de compilación: se edita y se recarga', '');
const d2n2 = await despues(d2n1, 'Revisar si alcanza', 'si llega la vista de grafo');
const d2r1 = await despues(d2react, 'Cientos de paquetes en node_modules', '');
await evidencia(d2react, L.react, 'a_favor');
await descartar(d2r1, 'Para una aplicación de una persona, el costo de mantener la cadena de herramientas supera lo que ahorra.');
await elegirHasta(A[2], d2n2, 'Una persona, una aplicación local: cada dependencia es mantenimiento. El riesgo del grafo queda anotado.');

// ADR 0003 · Cómo traer los mensajes (elegida)
const d3graph = await opcion(A[3], 'Microsoft Graph con permiso delegado', { Esfuerzo: 'Medio', Riesgo: 'Medio', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d3manual = await opcion(A[3], 'Copiar y pegar a mano', { Esfuerzo: 'Alto', Riesgo: 'Bajo', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d3flow = await opcion(A[3], 'Un flujo de Power Automate', { Esfuerzo: 'Medio', Riesgo: 'Alto', Reversibilidad: 'Medio', Mantenimiento: 'Medio' });
const d3g1 = await despues(d3graph, 'TI aprueba el registro de la aplicación', 'si el permiso es delegado y mínimo');
const d3g2 = await despues(d3g1, 'Se importa todo el historial en minutos', '');
await despues(d3graph, 'TI rechaza el registro', 'si piden permisos de aplicación');
const d3m1 = await despues(d3manual, 'Semanas copiando 656 mensajes', '');
await evidencia(d3graph, L.graphChats, 'a_favor');
await evidencia(d3graph, L.deviceCode, 'a_favor');
await descartar(d3m1, 'No escala: es justamente el trabajo que la aplicación debe ahorrar.');
await descartar(d3flow, 'No hay disparador para el chat con uno mismo; además deja otro flujo que mantener.');
await elegirHasta(A[3], d3g2, 'Se pidió solo Chat.Read delegado; TI lo aprobó en un día.');

// ADR 0008 · Seguridad del servidor local (elegida)
const d8local = await opcion(A[8], 'Solo 127.0.0.1, con Host, Origin y cabecera propia', { Esfuerzo: 'Bajo', Riesgo: 'Bajo', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d8clave = await opcion(A[8], 'Usuario y contraseña para entrar', { Esfuerzo: 'Medio', Riesgo: 'Medio', Reversibilidad: 'Alto', Mantenimiento: 'Medio' });
const d8l1 = await despues(d8local, 'Una página ajena no puede escribir datos', '');
const d8l2 = await despues(d8l1, 'El filtro de direcciones mira el nombre, no la IP resuelta', 'si se pide la vista previa de un link');
const d8c1 = await despues(d8clave, 'Hay que guardar una credencial y pedirla en cada arranque', '');
await evidencia(d8local, L.owaspSsrf, 'a_favor');
await descartar(d8c1, 'Una sola persona en su propio computador: la contraseña estorba cada día y no frena a una página ajena que use la sesión abierta.');
await elegirHasta(A[8], d8l2, 'Cierra el riesgo real (otra página llamando al servidor) sin pedirle nada al usuario. El filtro por nombre queda como riesgo aceptado.');

// ADR 0012 · Cómo guardar los caminos de una decisión (elegida)
const d12salientes = await opcion(A[12], 'Cada etapa guarda sus relaciones salientes', { Esfuerzo: 'Medio', Riesgo: 'Bajo', Reversibilidad: 'Alto', Mantenimiento: 'Bajo' });
const d12futuros = await opcion(A[12], 'La decisión guarda cada futuro completo', { Esfuerzo: 'Bajo', Riesgo: 'Medio', Reversibilidad: 'Medio', Mantenimiento: 'Alto' });
const d12s1 = await despues(d12salientes, 'Los futuros se calculan, no se guardan', '');
const d12s2 = await despues(d12s1, 'Hay que recorrer todos los recursos para saber qué llega a una etapa', '');
const d12f1 = await despues(d12futuros, 'Una etapa compartida se copia en cada futuro', '');
await evidencia(d12salientes, modelo, 'a_favor');
await descartar(d12f1, 'Dos copias de la misma etapa terminan diciendo cosas distintas.');
await elegirHasta(A[12], d12s2, 'Un solo lugar de verdad por relación; recorrer menos de mil recursos es instantáneo.');

// Vista de grafo: de negocio, no de arquitectura, y abierta: así se ve una decisión que todavía no se toma
const D4 = await decision('¿Construir ya la vista de grafo?', 'negocio', `Pendiente. Antes hay que responder: ¿qué pregunta responde el grafo que el árbol no resuelve?\n\n${ref(H.grafo, 'HU-07')}`, [T.construccion]);
const d4ya = await opcion(D4, 'Construirla en la iteración 4', { Costo: 'Alto', 'Ingreso esperado': 'Bajo', Riesgo: 'Medio', Plazo: 'Medio' });
const d4esperar = await opcion(D4, 'Esperar unas semanas de uso', { Costo: 'Bajo', 'Ingreso esperado': 'Medio', Riesgo: 'Bajo', Plazo: 'Alto' });
const d4y1 = await despues(d4ya, 'Probablemente hace falta una biblioteca de grafos', '');
await despues(d4y1, 'Reabrir el ADR 0002', '');
const d4e1 = await despues(d4esperar, 'Aparece una pregunta concreta', 'si el árbol no alcanza');
await despues(d4e1, 'Se diseña el grafo para esa pregunta', '');
await despues(d4esperar, 'Se descarta la vista de grafo', 'si en dos meses nadie la echa de menos');
await evidencia(d4ya, A[2], 'en_contra');

// =====================================================================
// 8 · Construcción: iteraciones
// =====================================================================

const tarea = (titulo, padres, cuerpo, estado, extra = {}) => nota(titulo, padres, cuerpo, { estado, ...extra });

// Un PDF de varias páginas, para mostrar una incrustación que abre en una página dada.
const especificacion = await api(`/api/subir?nombre=especificacion-requisitos.pdf&titulo=${encodeURIComponent('Especificación de requisitos v1 (PDF, 3 páginas)')}&padre=${T.requisitos}`, undefined, 'POST',
  pdfDeTexto([
    ['Especificacion de requisitos - Telarana v1', '', '1. Proposito',
      'Organizar los recursos enviados al chat propio de Teams.', '', '2. Alcance',
      'Importar, organizar en temas, enriquecer, incrustar y decidir.', 'Fuera: grafo, sincronizacion continua, multiusuario.'],
    ['3. Requisitos de importacion', '',
      'RI-1 Importar todo el historial del chat 48:notes.', 'RI-2 Un recurso por link; el texto del mensaje como nota.',
      'RI-3 Imagenes descargadas, nombradas por su hash.', 'RI-4 Importar dos veces no duplica.', '',
      'Criterio: 656 mensajes importados en menos de 5 minutos.'],
    ['4. Requisitos no funcionales', '',
      'RNF-1 Sin dependencias: node servidor.mjs y nada mas.', 'RNF-2 Solo escucha en 127.0.0.1.',
      'RNF-3 Los datos se leen sin la aplicacion (Markdown).', 'RNF-4 Eliminar nunca borra: mueve a la papelera.'],
  ]));

const plan1 = await nota('Iteración 1 · Plan', [T.it1], `# Iteración 1 · Plan

**Objetivo:** tener todo el historial como archivos y poder verlo.

Requisitos de importación, en la página 2 de la especificación:

${ref(especificacion.id, 'Especificación de requisitos', '#page=2&height=420')}

## Historias
${ref(H.importar, 'HU-01')}

${ref(H.vistaPrevia, 'HU-02')}

## Definición de terminado
- Pruebas automáticas en verde con \`node --test\`.
- La importación corre dos veces sin duplicar.
- Respaldo de la carpeta de datos antes de cualquier script que escriba.
`, { estado: 'cerrada', semanas: '1-2' });
await tarea('Prueba de acceso a Graph con código de dispositivo', [T.it1], `Script mínimo que lista 10 mensajes del chat \`48:notes\`.\n\nResultado: funciona con \`Chat.Read\` delegado. ${ref(L.deviceCode, 'Código de dispositivo')}`, 'hecha', { historia: 'HU-01', horas: 3 });
await tarea('extraer.mjs: mensajes a Markdown e imágenes', [T.it1], 'Un recurso por link; el texto del mensaje queda como nota. Las imágenes se descargan con su hash como nombre.', 'hecha', { historia: 'HU-01', horas: 8 });
await tarea('enriquecer.mjs: vista previa de cada link', [T.it1], 'Lee `<title>` y las etiquetas `og:`. No consulta direcciones internas ni las que exigen sesión.', 'hecha', { historia: 'HU-02', horas: 5 });
await tarea('unir.mjs: duplicados y mensajes citados', [T.it1], 'Las copias van a `_papelera`, nunca se borran. Ver «Unir sin borrar».', 'hecha', { historia: 'HU-01', horas: 4 });

await nota('Iteración 2 · Plan', [T.it2], `# Iteración 2 · Plan

**Objetivo:** organizar lo importado hasta vaciar la Bandeja.

${ref(H.arbol, 'HU-03')}

${ref(H.buscar, 'HU-04')}

${ref(H.incrustar, 'HU-05')}
`, { estado: 'cerrada', semanas: '3-5' });
await tarea('Árbol de temas con conteo sin duplicar', [T.it2], 'El número de un tema cuenta una vez cada recurso suyo y de sus subtemas, aunque esté en dos.', 'hecha', { historia: 'HU-03', horas: 6 });
await tarea('Buscador por trozos sin tildes', [T.it2], 'Normaliza con NFD y quita diacríticos; cada trozo debe aparecer en algún campo.', 'hecha', { historia: 'HU-04', horas: 3 });
await tarea('Intérprete de Markdown e incrustaciones', [T.it2], `Propio y parcial: títulos, listas, citas, código, énfasis y links. Sin tablas.\n\nSintaxis tomada de ${ref(L.obsidianEmbeds, 'Obsidian')}`, 'hecha', { historia: 'HU-05', horas: 16 });
await tarea('clasificar.mjs: temas por palabras clave', [T.it2], 'Reglas explicables; lo que no encaja queda «por cercanía» para revisión manual.', 'hecha', { historia: 'HU-03', horas: 6 });

await nota('Iteración 3 · Plan', [T.it3], `# Iteración 3 · Plan

**Objetivo:** tomar una decisión real con la vista de Futuros.

${ref(H.decidir, 'HU-06')}

Modelo: ${ref(modelo, 'Modelo de datos', '#Futuros')}
`, { estado: 'en curso', semanas: '6-8' });
await tarea('Mapa de opciones y consecuencias', [T.it3], 'Opciones a la izquierda, consecuencias hacia la derecha; ramas plegables.', 'hecha', { historia: 'HU-06', horas: 12 });
await tarea('Vista de filas: un futuro por fila', [T.it3], 'Se corta en 200 futuros para no colgar la vista.', 'hecha', { historia: 'HU-06', horas: 6 });
await tarea('Sugerencias de evidencia por palabras', [T.it3], 'Hasta 5 recursos por palabras en común con el título de la etapa y por estar en el tema de la decisión.', 'en curso', { historia: 'HU-06', horas: 5 });
await tarea('Probar Futuros con una decisión real de muchas ramas', [T.it3], 'Falta: solo se probó con decisiones de ejemplo.', 'pendiente', { historia: 'HU-06' });

// =====================================================================
// 9 · Calidad
// =====================================================================

const estrategia = await nota('Estrategia de pruebas', [T.calidad], `# Estrategia de pruebas

## Niveles
- **Unidad y servidor:** \`node --test\`, sin instalar nada, sobre carpetas temporales.
- **Interfaz:** un script de Playwright verifica la aplicación en Edge sobre una copia de los datos.
- **Aceptación:** los criterios de cada historia (*Dado / cuando / entonces*) son la lista de comprobaciones.

Ninguna prueba toca los datos reales: todas trabajan sobre una carpeta temporal o una copia. ^regla-datos

## Reglas
1. Cada criterio de aceptación tiene al menos una prueba automática o una comprobación de interfaz.
2. Lo que escribe varios archivos se prueba también fallando a mitad.

Herramientas: ${ref(L.nodeTest, 'node:test')} · ${ref(L.playwright, 'Playwright')}
`, { estado: 'vigente' });

await nota('Registro de riesgos', [T.calidad], `# Registro de riesgos

- **Sin transacciones entre archivos.** Mitigación: validar todo antes de escribir; revertir lo que se pueda. *Impacto medio, probabilidad baja.*
- **El filtro de direcciones internas mira el nombre, no la IP.** Mitigación: solo se consulta con una acción explícita. *Impacto medio, probabilidad baja.*
- **Las notas importadas no se escribieron como Markdown.** Una línea que empieza con «- » se ve como lista. *Impacto bajo.*
- **Sin tablas en el intérprete de Markdown.** Las notas usan listas y encabezados. *Impacto bajo.*
- **Futuros solo probado con ejemplos.** Ver la tarea pendiente de la iteración 3. *Impacto medio.*

Regla que no se negocia: ${ref(estrategia, 'Estrategia de pruebas', '#^regla-datos')}
`, { estado: 'vigente', revisado: 'semana 6' });

// =====================================================================
// 10 · Entrega y operación
// =====================================================================

await nota('Cómo instalar y arrancar', [T.entrega], `# Cómo instalar y arrancar

1. Instalar Node 20 o superior.
2. \`git clone\` del repositorio.
3. \`node servidor.mjs\` y abrir http://127.0.0.1:4173

Para abrir otro vault (como este ejemplo), antes de arrancar:

\`\`\`powershell
$env:TELARANA_DATOS = "ejemplos/proyecto-desde-cero"; $env:TELARANA_PUERTO = "4174"; node servidor.mjs
\`\`\`

Un cambio en \`servidor.mjs\` exige reiniciar; un cambio en \`web/\` basta con Ctrl+F5.
`, { estado: 'vigente' });
await nota('Respaldos y recuperación', [T.entrega], `# Respaldos y recuperación

- \`unir.mjs\`, \`clasificar.mjs\` y \`enriquecer.mjs\` copian solos \`recursos/\` e \`imagenes/\` a \`respaldos/<script>-<fecha>/\` antes de escribir; si la copia falla, no escriben nada. Con más de 10 respaldos de un script avisan cuánto ocupan, sin borrar ninguno.
- Eliminar nunca borra: mueve a \`_papelera\`. Solo la vista «Papelera» borra del disco.
- Recuperar un respaldo: detener el servidor, copiar la carpeta de vuelta, arrancar.

Decisión abierta: ¿la carpeta de datos entra al repositorio git? Hasta decidir, los respaldos son la red de seguridad.
`, { estado: 'vigente' });

// =====================================================================
// 11 · Seguimiento
// =====================================================================

await nota('Bitácora · semana 1', [T.seguimiento], `# Bitácora · semana 1

- Lunes: acta de inicio. ${ref(kickoffPdf.id, 'Acta de inicio', '#page=1&height=360')}
- Martes: entrevista 1 y hallazgos.
- Miércoles: ADR 0001, dónde guardar los datos (en Futuros).
- Jueves: prueba de acceso a Graph. TI aprobó el registro.
- Viernes: primera importación completa: 656 mensajes.
`);
await nota('Retrospectiva · iteración 1', [T.seguimiento, T.it1], `# Retrospectiva · iteración 1

## Qué funcionó
- Decidir antes de importar: la estructura de archivos no cambió después.
- Los scripts repetibles: se corrieron cinco veces sin miedo.

## Qué no
- Subestimamos los mensajes citados: aparecían como duplicados con otro texto.

## Qué probamos en la siguiente
- Un respaldo automático antes de cada script que escribe.
`, { iteracion: 1 });
await nota('Retrospectiva · iteración 2', [T.seguimiento, T.it2], `# Retrospectiva · iteración 2

## Qué funcionó
- La revisión de la clasificación con el usuario: en una tarde, la Bandeja quedó vacía.

## Qué no
- Las incrustaciones tomaron el doble de lo estimado (16 h contra 8).

## Qué probamos en la siguiente
- Partir las historias de más de 8 puntos.
`, { iteracion: 2 });

// =====================================================================
// 12 · Bandeja y papelera: así se ve lo que llega sin ordenar
// =====================================================================

await link('Mermaid · diagramas como texto', 'https://mermaid.js.org/', [],
  { sitio: 'mermaid.js.org', descripcion: 'Diagramas de flujo y secuencia escritos en texto.', nota: 'Para los diagramas de la documentación. ¿Va en Referencias o en Arquitectura?' });
await nota('Idea: exportar una decisión a PDF', [], 'Llegó por el chat. Todavía no sé si es una historia o solo una idea. Va a la Bandeja hasta la próxima revisión.');
const electron = await link('Electron', 'https://www.electronjs.org/', [T.investigacion],
  { sitio: 'electronjs.org', descripcion: 'Aplicaciones de escritorio con tecnologías web.', nota: 'Se pensó para empaquetar; se descartó porque el navegador alcanza.' });
await api('/api/eliminar', { ids: [electron] });

// =====================================================================
// 13 · La nota de entrada
// =====================================================================

await nota('Empieza aquí · cómo leer este vault', [T.proyecto], `# Empieza aquí

Este vault es un **ejemplo**: muestra cómo se usaría Telaraña para llevar desde cero un proyecto de software serio, usando como caso la misma Telaraña.

## Recorrido sugerido
1. **00 · Proyecto:** la visión y el alcance. Abre «Visión del producto»: incrusta una sección del Glosario.
2. **01 · Descubrimiento:** la entrevista tiene bloques con id (\`^dolor-decidir\`) que otras notas incrustan.
3. **02 · Requisitos:** historias con criterios de aceptación y metacampos \`prioridad\`, \`estado\`, \`puntos\`. Busca «Must» o «pospuesta».
4. **03 · Arquitectura:** C4, modelo de datos y, en «ADR · Decisiones de arquitectura», los cinco ADR. Cada ADR es una decisión: sus notas tienen Contexto, Decisión y Consecuencias, y «Ver sus futuros» muestra las opciones que se compararon.
5. **Futuros** (en el árbol): todas las decisiones del proyecto. Los cinco ADR ya están elegidos, con caminos descartados y su motivo; el ADR 0001 abre una subdecisión. «¿Construir ya la vista de grafo?» es de negocio y sigue abierta.
6. **04 · Construcción:** una iteración por tema; el plan incrusta sus historias y las tareas llevan \`estado\` y \`horas\`.
7. **05 · Calidad**, **06 · Entrega** y **07 · Seguimiento**: estrategia, riesgos, operación, bitácora y retrospectivas.
8. **Bandeja:** dos recursos sin ordenar, como llegan del día a día. **Papelera:** un link descartado.

## Convenciones de este vault
- Los temas de primer nivel llevan número para que el árbol siga el ciclo de vida del proyecto.
- Un recurso puede estar en dos temas: los links viven en «Referencias» y también donde se usan.
- Una decisión de arquitectura es un ADR: se toma en Futuros, con la evidencia conectada a cada opción, y sus notas son el registro.

## Lo esencial, sin salir de aquí
${ref(vision, 'Visión del producto', '#Problema')}

${ref(alcance, 'Alcance', '#Must')}
`);

const total = (await api('/api/recursos', undefined, 'GET')).length;
await srv.cerrar();
console.log(`Listo: ${total} recursos en ${destino}`);
console.log('Para abrirlo (desde la raíz del proyecto):');
console.log(`  $env:TELARANA_DATOS="${dentroDe(RAIZ, destino) ? path.relative(RAIZ, destino) : destino}"; $env:TELARANA_PUERTO="4175"; node servidor.mjs`);
console.log('  y luego http://127.0.0.1:4175');
