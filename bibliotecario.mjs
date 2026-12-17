// G-59 · El bibliotecario de un vault (ADR 0034). Un vault es el «segundo cerebro» y un agente (Claude Code) hace de
// bibliotecario sobre él. Este script le entrega lo que necesita para empezar, sin el servidor y sin escribir nada:
//
//   node bibliotecario.mjs [carpeta]              las reglas y el índice del vault: cada tema en una línea, con su
//                                                 descripción y su cantidad, la Bandeja y las últimas salidas.
//   node bibliotecario.mjs tema [carpeta] <tema>  lo que hay en un tema (por título o por id): tipo, título, dirección
//                                                 y archivo de cada recurso.
//
// La carpeta es la del argumento, la de TELARANA_DATOS o datos/.
//
// El tema «Bibliotecario» es el interruptor: un vault sin ese tema no tiene bibliotecario, y el script no entrega nada
// de su contenido. Las reglas propias del vault son los apuntes de ese tema que no estén archivados.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { leerCarpeta } from './salud.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const esApunte = (r) => r.tipo === 'nota' || r.tipo === 'texto';
const esEtapa = (r) => r.tipo === 'opcion' || r.tipo === 'consecuencia';
const padresDe = (r) => (Array.isArray(r.padres) ? r.padres : []);
const porTitulo = (a, b) => String(a.titulo).localeCompare(String(b.titulo), 'es');
// «Bibliotecario» o «09 · Bibliotecario»: el nombre puede llevar un número delante, como los demás temas del vault.
const esTemaLlamado = (nombre) => (r) => r.tipo === 'tema' && new RegExp(`(^|·\\s*)${nombre}$`).test(plano(r.titulo));
export const esTemaBibliotecario = esTemaLlamado('bibliotecario');
export const esTemaSalidas = esTemaLlamado('salidas');

// Lo que el script dice siempre, antes de las reglas propias del vault.
export const REGLAS_BASE = [
  'Eres el bibliotecario de este vault de Telaraña (ADR 0034). El vault es el segundo cerebro del usuario: lo que sabe está en sus recursos.',
  '',
  '1. **Busca antes de responder.** Cada recurso es un archivo Markdown de la carpeta `recursos/`. Parte del índice de abajo, lista un tema con `node bibliotecario.mjs tema` y lee los archivos que hagan falta. Responde con lo que dice el vault, no con generalidades, y di cuándo el vault no lo cubre.',
  '2. **Cita tus fuentes.** Nombra cada recurso en que te apoyas con un link `[[id|Título]]`.',
  '3. **No edites los archivos del vault.** No muevas, no renombres y no borres recursos: reorganizar es cosa del usuario, en la aplicación.',
  '4. **Propón, no promuevas.** Si ves una regla nueva o un patrón del usuario, dilo como propuesta. Las reglas de este vault las cambia el usuario, en el tema «Bibliotecario».',
].join('\n');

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
export function contextoDe({ carpeta, recursos }) {
  const biblioteca = bibliotecaDe(recursos);
  if (!biblioteca.activo) return sinBibliotecario(carpeta);
  const indice = indiceDe(recursos);
  const partes = [
    `# Bibliotecario de «${nombreDe(carpeta)}»`,
    '',
    `Carpeta: \`${path.resolve(carpeta)}\` · ${indice.total} recursos en \`recursos/\` · cada archivo se llama «Título (últimos 6 caracteres del id).md».`,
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
    for (const r of indice.salidas.slice(0, 5)) partes.push(`- ${fechaDe(r)} · ${r.titulo} \`${r.id}\``);
  }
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

function carpetaPedida(argumento) {
  return path.resolve(argumento ?? process.env.TELARANA_DATOS ?? path.join(RAIZ, 'datos'));
}

async function principal(args) {
  if (args[0] === 'tema') {
    // «tema <carpeta> <tema>» o «tema <tema>» (con la carpeta por defecto).
    const [a, b] = args.slice(1);
    const carpeta = carpetaPedida(b === undefined ? undefined : a);
    const buscado = b === undefined ? a : b;
    if (!buscado) { console.error('Falta el tema: node bibliotecario.mjs tema [carpeta] <título o id>'); return 2; }
    const { recursos } = await leerCarpeta(carpeta);
    if (!bibliotecaDe(recursos).activo) { console.log(sinBibliotecario(carpeta)); return 1; }
    const r = recursosDeTema(recursos, buscado);
    if (!r) { console.error(`No hay un tema llamado «${buscado}» en ese vault.`); return 1; }
    if (r.ambiguo) { console.error(`Hay ${r.ambiguo.length} temas llamados así. Pide uno por su id: ${r.ambiguo.map((t) => t.id).join(', ')}`); return 1; }
    console.log(listaDeTema(r));
    return 0;
  }
  const carpeta = carpetaPedida(args[0]);
  const { recursos } = await leerCarpeta(carpeta);
  console.log(contextoDe({ carpeta, recursos }));
  return bibliotecaDe(recursos).activo ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await principal(process.argv.slice(2)).catch((e) => { console.error(`bibliotecario.mjs: ${e.message}`); return 2; });
}
