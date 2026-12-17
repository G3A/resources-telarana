// G-59 · El bibliotecario de un vault (ADR 0034). Un vault es el «segundo cerebro» y un agente (Claude Code) hace de
// bibliotecario sobre él. Este script le entrega lo que necesita para empezar, sin el servidor y sin escribir nada:
//
//   node bibliotecario.mjs [carpeta]              las reglas y el índice del vault: cada tema en una línea, con su
//                                                 descripción y su cantidad, la Bandeja y las últimas salidas.
//   node bibliotecario.mjs tema [carpeta] <tema>  lo que hay en un tema (por título o por id): tipo, título, dirección
//                                                 y archivo de cada recurso.
//   node bibliotecario.mjs guardar [carpeta] --titulo "…" --archivo respuesta.md
//                                                 G-60: guarda una respuesta como apunte del tema «Salidas», con la
//                                                 fecha del día. Es lo único que escribe, y lo hace por la API del
//                                                 servidor que tiene abierta esa carpeta: nunca toca un archivo.
//
// La carpeta es la del argumento, la de TELARANA_DATOS o datos/.
//
// El tema «Bibliotecario» es el interruptor: un vault sin ese tema no tiene bibliotecario, y el script no entrega nada
// de su contenido ni guarda nada en él. Las reglas propias del vault son los apuntes de ese tema que no estén archivados.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { leerCarpeta } from './salud.mjs';
import { ARCHIVO as CERROJO } from './cerrojo.mjs';
import { incrustacionesDe, mencionesDe, crearResolutor } from './web/markdown.js';
import { esTemaBibliotecario, esTemaSalidas, salidasSinFuente } from './web/salidas.js';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const esApunte = (r) => r.tipo === 'nota' || r.tipo === 'texto';
const esEtapa = (r) => r.tipo === 'opcion' || r.tipo === 'consecuencia';
const padresDe = (r) => (Array.isArray(r.padres) ? r.padres : []);
const porTitulo = (a, b) => String(a.titulo).localeCompare(String(b.titulo), 'es');
// «Bibliotecario» o «09 · Bibliotecario»: el nombre puede llevar un número delante (web/salidas.js).
export { esTemaBibliotecario, esTemaSalidas };

// Lo que el script dice siempre, antes de las reglas propias del vault.
export const REGLAS_BASE = [
  'Eres el bibliotecario de este vault de Telaraña (ADR 0034). El vault es el segundo cerebro del usuario: lo que sabe está en sus recursos.',
  '',
  '1. **Busca antes de responder.** Cada recurso es un archivo Markdown de la carpeta `recursos/`. Parte del índice de abajo, lista un tema con `node bibliotecario.mjs tema` y lee los archivos que hagan falta. Responde con lo que dice el vault, no con generalidades, y di cuándo el vault no lo cubre.',
  '2. **Cita tus fuentes.** Nombra cada recurso en que te apoyas con un link `[[id|Título]]`.',
  '3. **Guarda lo que vale la pena.** Una respuesta que el usuario quiera conservar va al tema «Salidas». Escribe el texto, con sus links, en un archivo fuera del vault y corre `node bibliotecario.mjs guardar <carpeta> --titulo "…" --archivo <archivo>`. Sin fuentes no se guarda, y hace falta que el servidor del vault esté abierto.',
  '4. **No edites los archivos del vault.** Ese comando es lo único que escribe. No muevas, no renombres y no borres recursos: reorganizar es cosa del usuario, en la aplicación.',
  '5. **Propón, no promuevas.** Si ves una regla nueva o un patrón del usuario, guárdalo como salida. Las reglas de este vault las cambia el usuario: mueve la propuesta al tema «Bibliotecario» si le sirve.',
  '6. **Señala los huecos.** Al terminar, di cuáles de los huecos de abajo tocan la pregunta y qué habría que agregar al vault para cerrarlos: tres como mucho. Una contradicción que encuentres entre dos recursos, dila con los dos links; el usuario la anota con la relación «Contradice a».',
].join('\n');

// Un rechazo esperado: el script lo dice y sale con 1, sin traza.
export class Negado extends Error {}

// El vault, tal como lo lee el servidor. «recursos» ya trae el cuerpo de cada uno.
export function bibliotecaDe(recursos) {
  const lista = [...recursos];
  const temas = lista.filter(esTemaBibliotecario);
  const ids = new Set(temas.map((t) => t.id));
  const reglas = lista.filter((r) => esApunte(r) && !r.archivado && padresDe(r).some((p) => ids.has(p))).sort(porTitulo)
    .map((r) => ({ id: r.id, titulo: r.titulo, cuerpo: String(r.cuerpo ?? '').trim() }));
  return { activo: temas.length > 0, temas, reglas };
}

// Lo que cuelga de cada recurso, por «padres».
function hijosPorPadre(lista) {
  const hijos = new Map();
  for (const r of lista) for (const p of padresDe(r)) (hijos.get(p) ?? hijos.set(p, []).get(p)).push(r);
  return hijos;
}

// Lo que muestra la lista de un tema en la aplicación: lo suyo y lo de sus subtemas, cada recurso una vez, sin los
// subtemas mismos y sin entrar en las decisiones (sus opciones y consecuencias viven dentro de ellas).
function contenidoDe(id, hijos) {
  const vistos = new Set([id]), lista = [], pila = [id];
  while (pila.length) {
    for (const hijo of hijos.get(pila.pop()) ?? []) {
      if (vistos.has(hijo.id)) continue;
      vistos.add(hijo.id);
      if (hijo.tipo !== 'tema') lista.push(hijo);
      if (hijo.tipo !== 'decision') pila.push(hijo.id);
    }
  }
  return lista;
}

// ---------- G-63 · Qué puede leer el bibliotecario ----------

// El alcance lo fija el tema «Bibliotecario» (ADR 0034, elección del usuario del 2026-12-17):
// - con el metacampo «lee: todo», el vault entero;
// - si no, los temas que su descripción enlaza con [[…]] o ![[…]], con todo lo que cuelga de ellos.
// Siempre entran el propio tema «Bibliotecario» con sus reglas y el tema «Salidas» con lo que guardó.
// Sin «lee: todo» y sin temas enlazados, no lee nada más: el valor por defecto es el que menos deja salir.
export function alcanceDe(recursos) {
  const lista = [...recursos];
  const biblios = lista.filter(esTemaBibliotecario);
  const todo = biblios.some((t) => plano(t.metacampos?.lee) === 'todo');
  if (todo) return { todo: true, elegidos: [], visibles: new Set(lista.map((r) => r.id)) };
  const resolver = crearResolutor(lista);
  const porId = new Map(lista.map((r) => [r.id, r]));
  const elegidos = [];
  for (const b of biblios) {
    const cuerpo = String(b.cuerpo ?? '');
    for (const ref of [...mencionesDe(cuerpo), ...incrustacionesDe(cuerpo)]) {
      const t = porId.get(resolver(ref.destino)?.id);
      if (t?.tipo === 'tema' && !esTemaBibliotecario(t) && !elegidos.includes(t)) elegidos.push(t);
    }
  }
  // Lo que cuelga de cada raíz, a cualquier profundidad, también dentro de las decisiones (sus etapas).
  const hijos = hijosPorPadre(lista);
  const visibles = new Set();
  const pila = [...biblios, ...lista.filter(esTemaSalidas), ...elegidos].map((r) => r.id);
  while (pila.length) {
    const id = pila.pop();
    if (visibles.has(id)) continue;
    visibles.add(id);
    for (const h of hijos.get(id) ?? []) pila.push(h.id);
  }
  return { todo: false, elegidos: elegidos.sort(porTitulo), visibles };
}

const dentroDe = (recursos, alcance) => [...recursos].filter((r) => alcance.visibles.has(r.id));

const enUnaLinea = (texto, max = 200) => {
  const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};
const fechaDe = (r) => String(r.creado ?? r.origen?.fecha ?? '').slice(0, 10);

// El índice: los temas como árbol (con el mismo número que muestra la aplicación), la Bandeja y las últimas salidas.
export function indiceDe(recursos) {
  const lista = [...recursos];
  const porId = new Map(lista.map((r) => [r.id, r]));
  const hijos = hijosPorPadre(lista);
  const temas = [];
  const andar = (tema, nivel, camino) => {
    if (camino.has(tema.id)) return; // un ciclo escrito a mano no cuelga el índice
    temas.push({ id: tema.id, titulo: tema.titulo, nivel, descripcion: enUnaLinea(tema.cuerpo), total: contenidoDe(tema.id, hijos).length });
    const sub = (hijos.get(tema.id) ?? []).filter((r) => r.tipo === 'tema').sort(porTitulo);
    for (const s of sub) andar(s, nivel + 1, new Set([...camino, tema.id]));
  };
  // Raíces: los temas sin padre, o cuyo padre ya no existe.
  for (const t of lista.filter((r) => r.tipo === 'tema' && !padresDe(r).some((p) => porId.has(p))).sort(porTitulo)) andar(t, 0, new Set());
  const bandeja = lista.filter((r) => padresDe(r).length === 0 && r.tipo !== 'tema' && r.tipo !== 'decision' && !esEtapa(r)).sort(porTitulo);
  const idsSalidas = new Set(lista.filter(esTemaSalidas).map((t) => t.id));
  const salidas = lista.filter((r) => esApunte(r) && padresDe(r).some((p) => idsSalidas.has(p)))
    .sort((a, b) => fechaDe(b).localeCompare(fechaDe(a)) || porTitulo(a, b));
  return { temas, bandeja, salidas, total: lista.length };
}

// ---------- G-61 · Los huecos del vault, por reglas ----------

const CRUDOS = new Set(['link', 'texto', 'imagen', 'pdf']); // lo que entra tal cual; un apunte («nota») ya es algo escrito
const sinSintesisPropia = (t) => esTemaBibliotecario(t) || esTemaSalidas(t) || plano(t.titulo) === 'plantillas';

// Lo que le falta al vault para responder mejor, de mayor a menor. Nada se guarda: se calcula cada vez. Las
// contradicciones no se detectan por reglas: aquí salen las que alguien ya anotó con la relación «Contradice a».
export function huecosDe(recursos) {
  const lista = [...recursos];
  const porId = new Map(lista.map((r) => [r.id, r]));
  const hijos = hijosPorPadre(lista);
  const temas = lista.filter((r) => r.tipo === 'tema').sort(porTitulo);
  const directos = (t) => (hijos.get(t.id) ?? []).filter((r) => r.tipo !== 'tema');
  const contradicciones = [];
  for (const r of lista) for (const x of Array.isArray(r.relaciones) ? r.relaciones : []) {
    if (x?.tipo === 'contradice' && porId.has(x.a)) contradicciones.push({ id: r.id, titulo: `${r.titulo} ↔ ${porId.get(x.a).titulo}` });
  }
  return [
    { clave: 'temasSinDescripcion', nombre: 'Temas sin descripción', ayuda: 'el índice no dice qué va ahí',
      lista: temas.filter((t) => !String(t.cuerpo ?? '').trim()) },
    { clave: 'temasSinApunte', nombre: 'Temas con material y sin ningún apunte propio', ayuda: 'tienen links, mensajes o archivos, pero nada escrito que los resuma',
      lista: temas.filter((t) => !sinSintesisPropia(t) && directos(t).some((r) => CRUDOS.has(r.tipo)) && !directos(t).some((r) => r.tipo === 'nota')) },
    { clave: 'bandeja', nombre: 'En la Bandeja, sin ubicar', ayuda: 'entraron y nadie los puso en un tema', lista: indiceDe(lista).bandeja },
    { clave: 'salidasSinFuente', nombre: 'Salidas sin fuente', ayuda: 'respuestas guardadas que no dicen en qué se apoyan', lista: salidasSinFuente(lista).sort(porTitulo) },
    { clave: 'contradicciones', nombre: 'Contradicciones anotadas', ayuda: 'pares con la relación «Contradice a»: falta decidir cuál vale', lista: contradicciones },
  ].sort((a, b) => b.lista.length - a.lista.length);
}

// Lo que hay en un tema, buscado por id o por título (sin mayúsculas ni tildes). Devuelve null si no existe, o
// { ambiguo } si varios temas se llaman igual.
export function recursosDeTema(recursos, buscado) {
  const lista = [...recursos];
  const temas = lista.filter((r) => r.tipo === 'tema');
  const candidatos = temas.filter((t) => t.id === buscado);
  const porNombre = candidatos.length ? candidatos : temas.filter((t) => plano(t.titulo) === plano(buscado));
  if (!porNombre.length) return null;
  if (porNombre.length > 1) return { ambiguo: porNombre.map((t) => ({ id: t.id, titulo: t.titulo })) };
  const tema = porNombre[0];
  const dentro = contenidoDe(tema.id, hijosPorPadre(lista)).sort((a, b) => String(a.tipo).localeCompare(String(b.tipo)) || porTitulo(a, b));
  return { tema, recursos: dentro };
}

const nombreDe = (carpeta) => path.basename(path.resolve(carpeta)) || carpeta;

// El texto que recibe el agente al empezar.
export function contextoDe({ carpeta, recursos: todos, servidor = null }) {
  const biblioteca = bibliotecaDe(todos);
  if (!biblioteca.activo) return sinBibliotecario(carpeta);
  // G-63: todo lo que sigue se calcula sobre lo que el bibliotecario puede leer.
  const alcance = alcanceDe(todos);
  const recursos = dentroDe(todos, alcance);
  const indice = indiceDe(recursos);
  const partes = [
    `# Bibliotecario de «${nombreDe(carpeta)}»`,
    '',
    `Carpeta: \`${path.resolve(carpeta)}\` · cada archivo de \`recursos/\` se llama «Título (últimos 6 caracteres del id).md».`,
    servidor ? `Servidor de este vault: ${servidor} (abierto: se puede guardar).` : 'Servidor de este vault: ninguno abierto. Se puede leer; para guardar una salida hay que levantarlo.',
    '',
    alcance.todo
      ? `**Alcance: todo el vault** (${todos.length} recursos), porque el tema «Bibliotecario» tiene \`lee: todo\`.`
      : alcance.elegidos.length
        ? `**Alcance: solo ${alcance.elegidos.length === 1 ? 'el tema elegido' : `los ${alcance.elegidos.length} temas elegidos`}** (${alcance.elegidos.map((t) => `«${t.titulo}»`).join(', ')}), con lo que cuelga de ellos: ${indice.total} de ${todos.length} recursos. No abras ningún otro archivo de \`recursos/\`: lee solo lo que sale en el índice o con \`node bibliotecario.mjs tema\`. Si la pregunta necesita otra cosa, dilo y pide que se agregue el tema.`
        : `**Alcance: ningún tema elegido todavía.** Solo puedes leer las reglas y las salidas. No abras ningún archivo de \`recursos/\`. Para elegir temas, el usuario los enlaza con [[…]] en la descripción del tema «Bibliotecario».`,
    '',
    '## Cómo trabajas',
    '',
    REGLAS_BASE,
    '',
    '## Reglas de este vault',
  ];
  if (!biblioteca.reglas.length) partes.push('', 'Este vault no tiene reglas propias todavía: el tema «Bibliotecario» está vacío.');
  for (const r of biblioteca.reglas) partes.push('', `### ${r.titulo}`, '', r.cuerpo);
  partes.push('', '## Índice de temas', '', 'Cada línea: el tema, cuántos recursos tiene con sus subtemas, su descripción y su id.', '');
  for (const t of indice.temas) partes.push(`${'  '.repeat(t.nivel)}- **${t.titulo}** (${t.total}): ${t.descripcion || '(sin descripción)'} \`${t.id}\``);
  partes.push('', `## Bandeja: ${indice.bandeja.length} sin ubicar`);
  if (indice.bandeja.length) {
    partes.push('');
    for (const r of indice.bandeja.slice(0, 15)) partes.push(`- ${r.tipo} · ${r.titulo}`);
    if (indice.bandeja.length > 15) partes.push(`- … y ${indice.bandeja.length - 15} más.`);
  }
  partes.push('', `## Últimas salidas: ${indice.salidas.length} en total`);
  if (indice.salidas.length) {
    partes.push('');
    // «guardar» ya pone la fecha al final del título: no se repite delante.
    for (const r of indice.salidas.slice(0, 5)) partes.push(`- ${String(r.titulo).endsWith(fechaDe(r)) ? '' : `${fechaDe(r)} · `}${r.titulo} \`${r.id}\``);
  }
  partes.push('', '## Huecos', '', 'Lo que le falta al vault, por reglas y de mayor a menor. Las contradicciones entre recursos no se detectan solas: búscalas al leer.', '');
  const huecos = huecosDe(recursos);
  for (const hueco of huecos.filter((x) => x.lista.length)) {
    const nombres = hueco.lista.slice(0, 8).map((r) => `«${r.titulo}»`).join(', ');
    partes.push(`- **${hueco.nombre}: ${hueco.lista.length}** (${hueco.ayuda}). ${nombres}${hueco.lista.length > 8 ? `, y ${hueco.lista.length - 8} más` : ''}.`);
  }
  const sinCasos = huecos.filter((x) => !x.lista.length).map((x) => x.nombre.toLowerCase());
  if (sinCasos.length) partes.push(`- Sin casos: ${sinCasos.join('; ')}.`);
  return partes.join('\n');
}

export function sinBibliotecario(carpeta) {
  return [
    `El vault «${nombreDe(carpeta)}» no tiene bibliotecario: le falta el tema «Bibliotecario» (ADR 0034).`,
    '',
    'Ese tema es el interruptor. Sin él, este script no entrega nada del contenido del vault y no guarda nada en él.',
    'Para activarlo, abre el vault en la aplicación, crea un tema llamado «Bibliotecario» y, si quieres, escribe adentro',
    'las reglas propias del vault como apuntes. Usar el bibliotecario envía a Anthropic lo que el agente lee.',
  ].join('\n');
}

// La lista de un tema, una línea por recurso.
export function listaDeTema({ tema, recursos }) {
  const lineas = [`# ${tema.titulo}: ${recursos.length} recursos`, '', enUnaLinea(tema.cuerpo, 400) || '(sin descripción)', ''];
  for (const r of recursos) {
    lineas.push(`- ${r.tipo} · ${r.titulo}${r.url ? ` · ${r.url}` : ''} · ${fechaDe(r) || 'sin fecha'} · \`${r.id}\` · \`recursos/${r.archivoMd}\``);
  }
  return lineas.join('\n');
}

// ---------- G-60 · Salidas: guardar una respuesta con sus fuentes ----------

export const DESCRIPCION_DE_SALIDAS = 'Lo que respondió el bibliotecario y vale la pena conservar (ADR 0034). Cada salida lleva su fecha y enlaza los recursos en que se apoya.';

// Los recursos del vault que un texto enlaza o incrusta: los que existen («buenas», por id) y lo escrito que no lleva a
// ninguno («rotas»). Un adjunto incrustado por su archivo no es un recurso: ni suma ni resta.
export function fuentesDe(texto, recursos) {
  const resolver = crearResolutor([...recursos]);
  const buenas = new Set(), rotas = [];
  for (const ref of [...mencionesDe(String(texto ?? '')), ...incrustacionesDe(String(texto ?? ''))]) {
    const destino = resolver(ref.destino);
    if (destino?.id) buenas.add(destino.id);
    else if (destino?.ambiguo) rotas.push(`${ref.destino} (hay ${destino.ambiguo} recursos con ese título)`);
    else if (!destino) rotas.push(ref.destino);
  }
  return { buenas: [...buenas], rotas };
}

// El servidor que tiene abierta la carpeta, según su cerrojo (el servidor anota ahí su puerto). null si no hay ninguno.
export async function servidorDe(carpeta) {
  let cerrojo;
  try { cerrojo = JSON.parse(await readFile(path.join(carpeta, CERROJO), 'utf8')); } catch { return null; }
  return Number.isInteger(cerrojo?.puerto) && cerrojo.puerto > 0 ? `http://127.0.0.1:${cerrojo.puerto}` : null;
}

// ¿Responde? Un servidor que se cerró mal deja su cerrojo en la carpeta.
async function responde(base) {
  try { return (await fetch(`${base}/api/cambios`, { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; }
}

const fechaLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Guarda «texto» como apunte del tema «Salidas», con la fecha del día en el título. Todo lo que puede negarse se
// comprueba antes de escribir, y lo que se escribe va por la API: queda como cualquier recurso creado en la aplicación.
export async function guardarSalida({ carpeta, titulo, texto, hoy = new Date() }) {
  const nombre = String(titulo ?? '').replace(/\s+/g, ' ').trim();
  if (!nombre) throw new Negado('No se guardó: falta el título (--titulo "…").');
  if (!String(texto ?? '').trim()) throw new Negado('No se guardó: el archivo de la respuesta está vacío.');
  const { recursos } = await leerCarpeta(carpeta);
  if (!bibliotecaDe(recursos).activo) throw new Negado(sinBibliotecario(carpeta));
  const { buenas, rotas } = fuentesDe(texto, recursos);
  if (rotas.length) throw new Negado(`No se guardó: estos links no llevan a ningún recurso del vault: ${rotas.map((x) => `«${x}»`).join(', ')}. Usa el id de cada recurso: [[id|Título]].`);
  if (!buenas.length) throw new Negado('No se guardó: una salida lleva sus fuentes. Enlaza con [[id|Título]] cada recurso del vault en que se apoya la respuesta.');
  // G-63: una fuente fuera del alcance no se pudo haber leído; si se guardara, su título quedaría en la salida.
  const alcance = alcanceDe(recursos);
  const fuera = buenas.filter((id) => !alcance.visibles.has(id));
  if (fuera.length) {
    const titulo = (id) => recursos.find((r) => r.id === id)?.titulo ?? id;
    throw new Negado(`No se guardó: ${fuera.length === 1 ? 'esta fuente está' : 'estas fuentes están'} fuera de los temas que el bibliotecario puede leer: ${fuera.map((id) => `«${titulo(id)}»`).join(', ')}.`);
  }
  const base = await servidorDe(carpeta);
  if (!base) throw new Negado(`No se guardó: ningún servidor tiene abierta la carpeta ${carpeta}. Levántalo y vuelve a intentar; si ya está abierto, es de antes de G-60 y hay que reiniciarlo.`);
  const pedir = async (metodo, ruta, cuerpo) => {
    let r;
    try {
      r = await fetch(base + ruta, { method: metodo, headers: metodo === 'GET' ? {} : { 'X-Telarana': '1', 'Content-Type': 'application/json' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    } catch { throw new Negado(`No se guardó: el servidor de ${base} no responde. Si se cerró mal, vuelve a levantarlo.`); }
    const datos = await r.json().catch(() => null);
    if (!r.ok) throw new Negado(`No se guardó: el servidor respondió ${r.status}${datos?.error ? ` («${datos.error}»)` : ''}.`);
    return datos;
  };
  let tema = (await pedir('GET', '/api/recursos')).filter(esTemaSalidas).sort(porTitulo)[0];
  const temaCreado = !tema;
  if (!tema) tema = await pedir('POST', '/api/recursos', { tipo: 'tema', titulo: 'Salidas', cuerpo: DESCRIPCION_DE_SALIDAS });
  const fecha = fechaLocal(hoy);
  const creado = await pedir('POST', '/api/recursos', { tipo: 'nota', titulo: nombre.endsWith(fecha) ? nombre : `${nombre} · ${fecha}`, cuerpo: String(texto), padres: [tema.id] });
  return { id: creado.id, titulo: creado.titulo, tema: tema.titulo, temaCreado, fuentes: buenas.length, url: `${base}/?abrir=${creado.id}` };
}

function carpetaPedida(argumento) {
  return path.resolve(argumento ?? process.env.TELARANA_DATOS ?? path.join(RAIZ, 'datos'));
}

// «--clave valor» y lo demás, en orden.
function argumentos(args) {
  const o = { sueltos: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) { o[args[i].slice(2)] = args[i + 1]; i++; } else o.sueltos.push(args[i]);
  }
  return o;
}

async function principal(args) {
  if (args[0] === 'guardar') {
    const o = argumentos(args.slice(1));
    const carpeta = carpetaPedida(o.sueltos[0]);
    if (!o.archivo) throw new Negado('No se guardó: falta el archivo con la respuesta (--archivo respuesta.md).');
    let texto;
    try { texto = await readFile(o.archivo, 'utf8'); } catch (e) { throw new Negado(`No se guardó: no se pudo leer ${o.archivo} (${e.code ?? e.message}).`); }
    const r = await guardarSalida({ carpeta, titulo: o.titulo, texto });
    console.log(`Guardado en «${r.tema}»${r.temaCreado ? ' (el tema se creó ahora)' : ''}: «${r.titulo}», con ${r.fuentes} ${r.fuentes === 1 ? 'fuente' : 'fuentes'}.`);
    console.log(`id: ${r.id}`);
    console.log(`Para verlo: ${r.url}`);
    return 0;
  }
  if (args[0] === 'tema') {
    // «tema <carpeta> <tema>» o «tema <tema>» (con la carpeta por defecto).
    const [a, b] = args.slice(1);
    const carpeta = carpetaPedida(b === undefined ? undefined : a);
    const buscado = b === undefined ? a : b;
    if (!buscado) { console.error('Falta el tema: node bibliotecario.mjs tema [carpeta] <título o id>'); return 2; }
    const { recursos } = await leerCarpeta(carpeta);
    if (!bibliotecaDe(recursos).activo) { console.log(sinBibliotecario(carpeta)); return 1; }
    // G-63: un tema fuera del alcance responde igual que uno que no existe, para no confirmar su nombre.
    const r = recursosDeTema(dentroDe(recursos, alcanceDe(recursos)), buscado);
    if (!r) { console.error(`No hay un tema llamado «${buscado}» entre los que el bibliotecario puede leer.`); return 1; }
    if (r.ambiguo) { console.error(`Hay ${r.ambiguo.length} temas llamados así. Pide uno por su id: ${r.ambiguo.map((t) => t.id).join(', ')}`); return 1; }
    console.log(listaDeTema(r));
    return 0;
  }
  const carpeta = carpetaPedida(args[0]);
  const { recursos } = await leerCarpeta(carpeta);
  const base = bibliotecaDe(recursos).activo ? await servidorDe(carpeta) : null;
  console.log(contextoDe({ carpeta, recursos, servidor: base && await responde(base) ? base : null }));
  return bibliotecaDe(recursos).activo ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await principal(process.argv.slice(2)).catch((e) => {
    if (e instanceof Negado) { console.error(e.message); return 1; }
    console.error(`bibliotecario.mjs: ${e.message}`);
    return 2;
  });
}
