// G-47 · Los números de una sesión de trabajo del agente, para guardarla como corrida en el vault (ADR 0030).
//
//   node scripts/metricas-arnes.mjs <sesión> [<sesión>…]     muestra los números de esas sesiones
//   node scripts/metricas-arnes.mjs --todas                  las sesiones cerradas de .ia/captura (con SessionEnd)
//   … --crear [--linea-base] [--servidor http://127.0.0.1:4174]
//                                                            además crea cada corrida en «08 · Arnés / Corridas»
//
// Lee dos cosas que quedan en este computador: la captura (.ia/captura/<sesión>.jsonl, del plugin sdlc-ia y de los
// hooks de arnes.mjs) y el transcript de Claude Code (~/.claude/projects/<proyecto>/<sesión>.jsonl). A la corrida solo
// llegan números y el id de la sesión: ni prompts, ni textos de recursos, ni rutas (criterio 5 de G-47).
//
// Los números:
// - fallas: herramientas que fallaron (PostToolUseFailure de la captura; sin captura, los resultados con error).
// - permisos: diálogos de permiso que la persona tuvo delante (PermissionRequest).
// - vueltas: ediciones a un archivo ya editado en la sesión, cuando entre las dos hubo una falla.
// - minutos: desde que empezó la sesión hasta la primera corrida de node --test sin fallas.
// - tokens: lo que el modelo procesó de nuevo: entrada, escritura en caché y salida (sin las lecturas de caché),
//   contando cada mensaje una sola vez.
// - pruebas_verdes: las pruebas que pasaban en la última corrida de node --test de la sesión.
import { readFile, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDICIONES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const CONSOLAS = new Set(['Bash', 'PowerShell']);
const NUMEROS = ['pruebas_verdes', 'fallas', 'permisos', 'vueltas', 'minutos', 'tokens'];

const lineasJson = (texto) => String(texto ?? '').split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const textoDe = (contenido) => (typeof contenido === 'string' ? contenido : Array.isArray(contenido) ? contenido.map((c) => c?.text ?? '').join('\n') : '');
// Un resultado de node --test: el reporter tap («# pass 3») o el de consola («ℹ pass 3»).
function pruebasEn(texto) {
  const n = (k) => { const m = texto.match(new RegExp(`^(?:#|ℹ) ${k} (\\d+)`, 'm')); return m ? Number(m[1]) : null; };
  const pasan = n('pass'), fallan = n('fail');
  return pasan === null || fallan === null ? null : { pasan, fallan };
}

export function metricasDe({ captura = [], transcript = [] }) {
  const tiempo = (x) => Date.parse(x) || null;
  const inicio = Math.min(...[...captura.filter((e) => e.evento === 'SessionStart').map((e) => tiempo(e.momento)),
    ...transcript.map((e) => tiempo(e.timestamp))].filter(Boolean));

  // Recorre el transcript en orden: herramientas, resultados, ediciones y corridas de las pruebas.
  const usos = new Map(); // tool_use id → { name, input }
  const mensajes = new Map(); // id del mensaje → tokens
  const editado = new Map(); // archivo → número de paso de su última edición
  let paso = 0, ultimaFalla = -1, vueltas = 0, erroresTranscript = 0;
  const corridas = []; // { momento, pasan, fallan }
  for (const e of transcript) {
    const contenido = Array.isArray(e.message?.content) ? e.message.content : [];
    if (e.type === 'assistant') {
      const u = e.message?.usage;
      if (u && e.message.id) mensajes.set(e.message.id, (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0));
      for (const c of contenido) if (c.type === 'tool_use') usos.set(c.id, { name: c.name, input: c.input ?? {} });
    }
    if (e.type === 'user') for (const c of contenido) {
      if (c.type !== 'tool_result') continue;
      paso++;
      const uso = usos.get(c.tool_use_id);
      if (c.is_error) { erroresTranscript++; ultimaFalla = paso; }
      if (uso && EDICIONES.has(uso.name) && !c.is_error) {
        const archivo = uso.input.file_path ?? uso.input.notebook_path;
        if (archivo) {
          const antes = editado.get(archivo);
          if (antes !== undefined && ultimaFalla > antes) vueltas++;
          editado.set(archivo, paso);
        }
      }
      // En Windows el agente corre la suite por Bash o por PowerShell: las dos cuentan.
      if (CONSOLAS.has(uso?.name) && /node(\.exe)? --test\b/.test(uso.input.command ?? '')) {
        const r = pruebasEn(textoDe(c.content));
        if (r) corridas.push({ momento: tiempo(e.timestamp), ...r });
      }
    }
  }
  // Las corridas que anotó el hook Stop (arnes.mjs --stop) valen más: miden el árbol al terminar cada turno.
  for (const e of captura) if (e.evento === 'Stop' && Number.isInteger(e.pruebas?.pasan) && Number.isInteger(e.pruebas?.fallan)) corridas.push({ momento: tiempo(e.momento), pasan: e.pruebas.pasan, fallan: e.pruebas.fallan });
  corridas.sort((a, b) => (a.momento ?? 0) - (b.momento ?? 0));

  const hayCaptura = captura.some((e) => /^(Pre|Post)ToolUse/.test(e.evento ?? ''));
  const verde = corridas.find((c) => c.fallan === 0 && c.pasan > 0);
  const resultado = {
    fallas: hayCaptura ? captura.filter((e) => e.evento === 'PostToolUseFailure').length : erroresTranscript,
    permisos: captura.filter((e) => e.evento === 'PermissionRequest').length,
    vueltas,
    tokens: [...mensajes.values()].reduce((a, b) => a + b, 0),
  };
  if (verde && Number.isFinite(inicio) && verde.momento) resultado.minutos = Math.round((verde.momento - inicio) / 6000) / 10;
  if (corridas.length) resultado.pruebas_verdes = corridas.at(-1).pasan;
  return resultado;
}

// El nombre de la carpeta de un proyecto en ~/.claude/projects: la ruta con cada carácter que no es letra o número
// cambiado por un guion.
export const carpetaDeProyecto = (raiz) => raiz.replace(/[^A-Za-z0-9]/g, '-');

async function leerSesion(sesion) {
  const leer = (ruta) => readFile(ruta, 'utf8').catch(() => '');
  const transcripts = process.env.TELARANA_TRANSCRIPTS || path.join(os.homedir(), '.claude', 'projects', carpetaDeProyecto(RAIZ));
  const captura = lineasJson(await leer(path.join(process.env.TELARANA_ARNES_CAPTURA || path.join(RAIZ, '.ia', 'captura'), `${sesion}.jsonl`)));
  const transcript = lineasJson(await leer(path.join(transcripts, `${sesion}.jsonl`)));
  const inicio = captura.find((e) => e.evento === 'SessionStart')?.momento ?? transcript.find((e) => e.timestamp)?.timestamp ?? null;
  return { sesion, inicio, captura, transcript };
}

async function sesionesCerradas() {
  const carpeta = process.env.TELARANA_ARNES_CAPTURA || path.join(RAIZ, '.ia', 'captura');
  const cerradas = [];
  for (const nombre of (await readdir(carpeta).catch(() => [])).filter((n) => n.endsWith('.jsonl'))) {
    if (lineasJson(await readFile(path.join(carpeta, nombre), 'utf8')).some((e) => e.evento === 'SessionEnd')) cerradas.push(nombre.slice(0, -6));
  }
  return cerradas;
}

// Crea la corrida en el vault por la API (D-06): en «08 · Arnés / Corridas», que se crea si falta. Una sesión que ya
// tiene corrida no se repite.
async function crearCorrida(servidor, { sesion, inicio }, numeros, lineaBase) {
  const pedir = async (ruta, metodo = 'GET', cuerpo) => {
    const r = await fetch(servidor + ruta, { method: metodo, headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    const j = await r.json();
    if (!r.ok) throw new Error(`${metodo} ${ruta}: ${j.error ?? r.status}`);
    return j;
  };
  const todos = await pedir('/api/recursos');
  if (todos.some((r) => r.metacampos?.sesion === sesion)) return { sesion, omitida: 'ya tiene corrida' };
  const arnes = todos.find((r) => r.tipo === 'tema' && /(^|·\s*)arn[eé]s$/i.test(r.titulo.trim()));
  if (!arnes) throw new Error('El vault no tiene el tema «08 · Arnés» (G-46).');
  let tema = todos.find((r) => r.tipo === 'tema' && r.titulo === 'Corridas' && r.padres.includes(arnes.id));
  if (!tema) {
    tema = await pedir('/api/recursos', 'POST', { tipo: 'tema', titulo: 'Corridas', padres: [arnes.id], cuerpo: 'Una corrida por sesión de trabajo del agente: solo números y el id de la sesión, calculados por scripts/metricas-arnes.mjs. Las lecciones y las decisiones de arnés las citan como evidencia.' });
    await pedir('/api/metacampos/tipo', 'POST', { clave: 'permisos', tipo: 'numero' });
  }
  const dia = inicio ? new Date(inicio).toLocaleDateString('sv-SE') : 'sin fecha';
  const corrida = await pedir('/api/recursos', 'POST', { tipo: 'nota', titulo: `Corrida · ${dia} · sesión ${sesion.slice(0, 8)}`, padres: [tema.id], cuerpo: lineaBase
    ? 'Corrida de línea base: una sesión de trabajo con el arnés de antes de G-47, sin paso contrastivo. Los números salen de la captura y del transcript, que quedan en este computador.'
    : 'Corrida medida con el arnés cargado desde el vault. Los números salen de la captura y del transcript, que quedan en este computador.' });
  await pedir(`/api/recursos/${corrida.id}`, 'PATCH', { metacampos: { ...numeros, sesion } });
  return { sesion, creada: corrida.id };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const valor = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const servidor = valor('--servidor') ?? 'http://127.0.0.1:4174';
  const pedidas = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--servidor');
  const sesiones = args.includes('--todas') ? await sesionesCerradas() : pedidas;
  if (!sesiones.length) { console.error('Uso: node scripts/metricas-arnes.mjs <sesión>… | --todas [--crear] [--linea-base] [--servidor URL]'); process.exit(1); }
  const filas = [];
  for (const s of sesiones) {
    const datos = await leerSesion(s);
    if (!datos.captura.length && !datos.transcript.length) { console.error(`${s}: sin captura ni transcript.`); continue; }
    const numeros = metricasDe(datos);
    filas.push({ sesion: s, inicio: datos.inicio?.slice(0, 10) ?? '', ...Object.fromEntries(NUMEROS.map((k) => [k, numeros[k] ?? ''])) });
    if (args.includes('--crear')) console.log(JSON.stringify(await crearCorrida(servidor, datos, numeros, args.includes('--linea-base'))));
  }
  console.table(filas);
}
