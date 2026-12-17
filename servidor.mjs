// Servidor local de Telaraña: sirve la interfaz y lee/escribe los recursos Markdown de datos/.
// Uso: node servidor.mjs   → http://127.0.0.1:4173
// Solo escucha en este computador y rechaza peticiones que no vengan de su propia página.
// En Docker (G-45, ADR 0029) escucha en TELARANA_ESCUCHAR dentro del contenedor, publicado solo en 127.0.0.1.

import http from 'node:http';
import { watch } from 'node:fs';
import { readdir, readFile, writeFile, rename, mkdir, access, unlink, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, createHash } from 'node:crypto';
import { nombreSeguro, tituloDeUrl } from './extraer.mjs';
import { obtenerVistaPrevia, esDireccionPublica, exigeSesion } from './enriquecer.mjs';
import { incrustacionesDe, mencionesDe, marcarBloque, textoPlano } from './web/markdown.js';
import { CLASES, SENTIDOS, VINCULOS, esEtapa, relacionesValidas, alcanza, futurosDe, descarteDe, eleccionDe, historialDe, mismoCamino } from './web/futuros.js';
import { limpiarDefinicion, plano, comoFecha } from './web/metacampos.js';
import { crearDiario } from './operaciones.mjs';
import { exportarDecision } from './web/exportar.js';
import { comprobarEnlace, copiaDeLaPagina, revisarTodos, marcaDeRevision, MAX_TEXTO } from './enlaces.mjs';
import { crearSemantica, textoDe, MODELO } from './semantica.mjs';
import { tomarCerrojo } from './cerrojo.mjs';
import { nombreTipo } from './web/tipos.js';
import { respaldarInterfaz, respaldosDeInterfaz, carpetaDeRespaldos, maximoDelEntorno } from './respaldo.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(RAIZ, 'web');
const CREABLES = new Set(['link', 'nota', 'tema', 'decision', 'opcion', 'consecuencia']); // imagen y pdf se crean subiendo el archivo
const MAX_SUBIDA = 20 * 1024 * 1024;

// Se fijan en iniciar(): así las pruebas arrancan el servidor sobre una carpeta temporal y un puerto libre.
let DATOS, DIR_RECURSOS, DIR_IMAGENES, DIR_ARCHIVOS, DIR_PAPELERA, DIR_ENTRADA, DIR_PROCESADA, ARCH_TIPOS, ARCH_VISTAS, ARCH_AJUSTES, PUERTO;
let obtenerVista = obtenerVistaPrevia;
let comprobar = comprobarEnlace, traerCopia = copiaDeLaPagina; // G-30; las pruebas los reemplazan para no salir a internet
let encolar = (tarea) => tarea(); // la cola de escrituras de iniciar(), para las rutas que esperan a internet fuera de ella
let diario; // operaciones de varios archivos: recuperación al arrancar y «Deshacer» persistente (G-05, G-06, ADR 0018)
let recuperadas = []; // lo que el último arranque encontró a medias y qué hizo con ello
// G-55 (ADR 0031): el último respaldo automático de esta carpeta, cuándo se revisó por última vez y, si la última copia
// falló, por qué. La interfaz lo lee en /api/operaciones y, con la página abierta, en cada /api/cambios.
let respaldoAuto = { ultimo: null, revisado: null, error: null, apagado: false, noBorrados: [] };
let fallaSimulada = null; // solo pruebas: (nombre de archivo) → true para simular un error al escribirlo o moverlo

function configurar(datos) {
  DATOS = path.resolve(datos);
  diario = crearDiario(DATOS);
  DIR_RECURSOS = path.join(DATOS, 'recursos');
  DIR_IMAGENES = path.join(DATOS, 'imagenes');
  DIR_ARCHIVOS = path.join(DATOS, 'archivos');
  DIR_PAPELERA = path.join(DATOS, '_papelera');
  DIR_ENTRADA = path.join(DATOS, 'entrada'); // G-23: lo que se suelta aquí llega a la Bandeja
  DIR_PROCESADA = path.join(DATOS, '_entrada-procesada'); // y su original queda aquí
  ARCH_TIPOS = path.join(DATOS, '_metacampos.json');
  ARCH_VISTAS = path.join(DATOS, '_vistas.json');
  ARCH_AJUSTES = path.join(DATOS, '_ajustes.json'); // G-51: lo que se elige en «Ajustes» y vale para esta carpeta
}

async function existe(ruta) {
  try { await access(ruta); return true; } catch { return false; }
}

// ---------- Archivos Markdown ----------

export function leerRecurso(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { campos: {}, bloques: {}, sueltas: [], cuerpo: texto };
  const campos = {}, bloques = {}, sueltas = [];
  const lineas = m[1].split(/\r?\n/);
  for (let i = 0; i < lineas.length; i++) {
    const kv = lineas[i].match(/^([A-Za-z_]\w*):(?: (.*))?$/);
    if (!kv) { sueltas.push(lineas[i]); continue; }
    const [, clave, valor] = kv;
    if (valor === undefined || valor === '') {
      const bloque = [];
      while (i + 1 < lineas.length && /^\s+\S/.test(lineas[i + 1])) bloque.push(lineas[++i]);
      bloques[clave] = bloque;
    } else {
      try { campos[clave] = JSON.parse(valor); } catch { campos[clave] = valor; }
    }
  }
  return { campos, bloques, sueltas, cuerpo: m[2].replace(/^\r?\n/, '') };
}

const ORDEN = ['id', 'tipo', 'titulo', 'url', 'adjunto', 'archivo', 'hash', 'padres', 'relaciones', 'metacampos'];

export function escribirRecurso({ campos, bloques, sueltas, cuerpo }) {
  const claves = [...ORDEN.filter((k) => k in campos), ...Object.keys(campos).filter((k) => !ORDEN.includes(k))];
  const lineas = ['---', ...claves.map((k) => `${k}: ${JSON.stringify(campos[k])}`)];
  for (const [k, bloque] of Object.entries(bloques)) lineas.push(`${k}:`, ...bloque);
  lineas.push(...sueltas, '---', '', cuerpo.replace(/\s+$/, ''), '');
  return lineas.join('\n');
}

const indice = new Map(); // id → { archivoMd, campos, bloques, sueltas, cuerpo }

function fechaDe(r) {
  const linea = (r.bloques.origen ?? []).find((l) => /^\s*fecha:/.test(l));
  if (linea) { try { return JSON.parse(linea.replace(/^\s*fecha:\s*/, '')); } catch { /* sigue */ } }
  return r.campos.creado ?? '';
}

function resumen(r) {
  const c = r.campos;
  const nota = textoPlano(r.cuerpo, (destino) => indice.get(destino)?.campos.titulo);
  const vista = c.vista_previa && typeof c.vista_previa === 'object' ? c.vista_previa : {};
  return {
    extracto: (nota || [vista.sitio, vista.descripcion].filter(Boolean).join(' · ')).slice(0, 200),
    vistaPrevia: vista.error ? null : { titulo: vista.titulo ?? '', descripcion: vista.descripcion ?? '', sitio: vista.sitio ?? '' },
    id: c.id, tipo: c.tipo, titulo: c.titulo ?? '', url: c.url ?? null, adjunto: Boolean(c.adjunto),
    archivo: c.archivo ?? null, padres: Array.isArray(c.padres) ? c.padres : [],
    metacampos: c.metacampos && typeof c.metacampos === 'object' ? c.metacampos : {},
    fecha: fechaDe(r), tieneNota: nota.length > 0,
    // Última vez que la aplicación lo guardó (G-29). Lo importado o editado por fuera no la tiene: cuenta su fecha.
    modificado: typeof c.modificado === 'string' && c.modificado ? c.modificado : null,
    // Repaso (G-31): cuándo revisarlo, si está archivado y lo que se hizo al repasarlo.
    revisar: typeof c.revisar === 'string' && comoFecha(c.revisar) === c.revisar ? c.revisar : null,
    archivado: typeof c.archivado === 'string' && c.archivado ? c.archivado : null,
    repasos: repasosDe(c),
    clasificadoPor: typeof c.clasificado_por === 'string' ? c.clasificado_por : null,
    enlace: enlaceRevisadoDe(c), // G-30: la última revisión del link, si la hubo
    // Destinos de sus ![[...]] tal como están escritos; la interfaz decide a qué recurso apunta cada uno.
    incrusta: [...new Set(incrustacionesDe(r.cuerpo).map((ref) => ref.destino))],
    menciona: [...new Set(mencionesDe(r.cuerpo).map((ref) => ref.destino))], // links simples [[...]] (G-16)
    // Futuros (ADR 0012). Una relación hacia algo que ya no existe se ignora; si el destino vuelve, vuelve la relación.
    relaciones: relacionesValidas(c.relaciones).filter((x) => indice.has(x.a)),
    clase: c.tipo === 'decision' && Object.hasOwn(CLASES, c.clase) ? c.clase : null,
    criterios: c.tipo === 'decision' && Array.isArray(c.criterios) ? c.criterios.filter((x) => typeof x === 'string') : null,
    descartada: descarteDe(c), elegido: eleccionDe(c), historial: historialDe(c),
  };
}

async function cargar() {
  await mkdir(DIR_RECURSOS, { recursive: true });
  const nuevo = new Map(); // se arma aparte y se cambia de una vez, para no servir un índice a medias
  const vistas = new Map();
  let omitidos = 0;
  for (const f of await readdir(DIR_RECURSOS)) {
    if (!f.endsWith('.md')) continue;
    const leido = await leerConHuella(f, null);
    if (!leido) continue; // se borró mientras se leía la carpeta
    vistas.set(f, huellaDe(leido));
    const r = leerRecurso(leido.texto);
    if (typeof r.campos.id !== 'string' || nuevo.has(r.campos.id)) { omitidos++; continue; }
    nuevo.set(r.campos.id, { ...r, archivoMd: f });
  }
  indice.clear();
  for (const [id, r] of nuevo) indice.set(id, r);
  huellas.clear();
  for (const [f, h] of vistas) huellas.set(f, h);
  await cargarEsquema();
  return omitidos;
}

// ---------- Cambios hechos por fuera (G-24, ADR 0020) ----------

// Lo último que la aplicación leyó o escribió de cada archivo de recursos/. Un archivo cuyo texto ya no es ese lo
// cambió otro programa: así las escrituras propias (incluidas las del diario de operaciones) no cuentan como externas.
const huellas = new Map(); // archivoMd → { mtimeMs, size, texto }
const huellaDe = ({ mtimeMs, size, texto }) => ({ mtimeMs, size, texto });
// Cada cambio externo sube «version» y queda en «registro», que la página consulta con /api/cambios?desde=…
// La versión parte de la hora de arranque: una página abierta antes de reiniciar el servidor pide «todo».
let version = 0, olvidadoHasta = 0, vigila = false;
let registro = []; // [{ version, id }]
const porFuera = new Map(); // id → versión de su último cambio externo
const MAX_REGISTRO = 1000;
// G-45: con sondeo, una página que vuelve pide /api/cambios?revisar=1 y se barre la carpeta antes de responderle.
// «alConsultarCambios» lo fija iniciar(); sin sondeo no hace nada (fs.watch ya avisa).
let alConsultarCambios = () => null;

// Lee un archivo de recursos/ con su fecha y tamaño. Si coinciden con la huella previa, no lo vuelve a leer.
// Devuelve null si el archivo no existe.
async function leerConHuella(nombre, previa = huellas.get(nombre)) {
  const ruta = path.join(DIR_RECURSOS, nombre);
  try {
    const st = await stat(ruta);
    if (previa && previa.mtimeMs === st.mtimeMs && previa.size === st.size) return { ...previa, igual: true };
    return { mtimeMs: st.mtimeMs, size: st.size, texto: await readFile(ruta, 'utf8') };
  } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}

function anotarPorFuera(ids) {
  if (!ids.size) return;
  version = Math.max(version + 1, Date.now());
  for (const id of ids) { porFuera.set(id, version); registro.push({ version, id }); }
  if (registro.length > MAX_REGISTRO) olvidadoHasta = registro.splice(0, registro.length - MAX_REGISTRO).at(-1).version;
}

// Pone el índice al día con lo que otro programa cambió en recursos/: solo los archivos nombrados o, sin nombres, toda
// la carpeta. Corre en la cola de escrituras, así que nunca se intercala con una operación de la aplicación.
// Un id repetido se omite, como al cargar: gana el archivo que ya estaba. Devuelve los ids que cambiaron.
async function sincronizar(nombres = null) {
  const lista = nombres
    ? [...new Set(nombres)].filter((n) => n.endsWith('.md') && !/[\\/]/.test(n))
    : [...new Set([...(await readdir(DIR_RECURSOS).catch(() => [])).filter((f) => f.endsWith('.md')), ...huellas.keys()])];
  const idDeArchivo = new Map([...indice].map(([id, r]) => [r.archivoMd, id]));
  const tocados = new Set(), leidos = [];
  // G-45: en una carpeta montada en Docker cada stat cuesta unos 2 ms; de a 32 a la vez, revisar 680 archivos baja
  // de 1,5 s a 0,3 s. Solo se lee en paralelo: lo que cambia el índice sigue de a uno, en el orden de la lista.
  const lecturas = new Map();
  for (let i = 0; i < lista.length; i += 32) {
    const grupo = lista.slice(i, i + 32);
    (await Promise.all(grupo.map((n) => leerConHuella(n)))).forEach((leido, j) => lecturas.set(grupo[j], leido));
  }
  for (const nombre of lista) {
    const leido = lecturas.get(nombre);
    if (leido?.igual) continue;
    if (!leido) { // se borró o se renombró por fuera
      huellas.delete(nombre);
      const id = idDeArchivo.get(nombre);
      if (id) { indice.delete(id); tocados.add(id); }
      continue;
    }
    if (huellas.get(nombre)?.texto === leido.texto) { huellas.set(nombre, huellaDe(leido)); continue; } // solo cambió la fecha
    leidos.push({ nombre, leido });
  }
  for (const { nombre, leido } of leidos) {
    const r = { ...leerRecurso(leido.texto), archivoMd: nombre };
    const id = typeof r.campos.id === 'string' ? r.campos.id : null;
    const antes = idDeArchivo.get(nombre);
    if (antes && antes !== id && indice.get(antes)?.archivoMd === nombre) { indice.delete(antes); tocados.add(antes); } // le cambiaron el id
    const actual = id ? indice.get(id) : null;
    if (!id || (actual && actual.archivoMd !== nombre && await existe(path.join(DIR_RECURSOS, actual.archivoMd)))) continue; // sin id o repetido: no entra
    huellas.set(nombre, huellaDe(leido));
    if (actual && actual.archivoMd === nombre && escribirRecurso(actual) === escribirRecurso(r)) continue; // es lo que ya tenía la aplicación
    indice.set(id, r);
    tocados.add(id);
  }
  anotarPorFuera(tocados);
  return tocados;
}

// Antes de escribir un recurso: si otro programa lo cambió y el índice todavía no lo sabe, no se escribe encima.
async function exigirSinCambiosPorFuera(r) {
  const previa = huellas.get(r.archivoMd);
  if (!previa) return; // archivo nuevo
  const leido = await leerConHuella(r.archivoMd, previa);
  if (leido && (leido.igual || leido.texto === previa.texto)) return;
  throw new Rechazo(`${titulado(r)} cambió por fuera de la aplicación hace un momento: no se escribió nada encima. Espera a que la pantalla se actualice y vuelve a intentarlo.`, 409, { conflicto: 'por_fuera' });
}

// G-41: TELARANA_MINIMO cambia el parecido mínimo de un resultado (por defecto, el del modelo; ver minimoDe). Un valor
// que no sea un número entre 0 y 1 se ignora con un aviso.
function minimoDelEntorno() {
  const texto = process.env.TELARANA_MINIMO;
  if (texto === undefined || texto === '') return {};
  const n = Number(texto.replace(',', '.'));
  if (Number.isFinite(n) && n >= 0 && n <= 1) return { minimo: n };
  console.error(`TELARANA_MINIMO=«${texto}» no es un número entre 0 y 1: se usa el mínimo del modelo.`);
  return {};
}

// G-41: la búsqueda por significado (ADR 0027). null mientras esté apagada, que es lo normal.
let semantica = null;
// G-51: se enciende y se apaga desde la interfaz. «comoEncender» es con qué (Ollama, modelo, mínimo, visión: del entorno
// o de las pruebas); «encenderSemantica» la crea o la cierra y guarda la elección en _ajustes.json, que manda al arrancar
// sobre TELARANA_SEMANTICA. Apagarla no borra la caché: encenderla otra vez no recalcula lo que no cambió.
let comoEncender = null;
let crearLaSemantica = null;
let cerrandoSemantica = Promise.resolve();
async function leerAjustes() {
  try { const j = JSON.parse(await readFile(ARCH_AJUSTES, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; }
}
async function encenderSemantica(activa, { guardar = true } = {}) {
  if (typeof activa !== 'boolean') throw new Rechazo('«activa» debe ser true o false.');
  if (activa && !semantica) {
    await cerrandoSemantica; // la anterior termina de guardar su caché antes de que la nueva la lea
    semantica = crearLaSemantica();
    await semantica.iniciar();
  } else if (!activa && semantica) {
    // Apagar responde enseguida: el cálculo en curso se corta al terminar su tanda y guarda lo hecho.
    cerrandoSemantica = semantica.cerrar().catch(() => {});
    semantica = null;
  }
  if (guardar) {
    const temporal = `${ARCH_AJUSTES}.${randomBytes(4).toString('hex')}.tmp`;
    await writeFile(temporal, `${JSON.stringify({ ...(await leerAjustes()), semantica: activa }, null, 2)}\n`, 'utf8');
    await rename(temporal, ARCH_AJUSTES);
  }
  return semantica ? semantica.informe() : { activa: false };
}
// Las opciones y consecuencias no tienen vector propio: su título va en el texto de su decisión (ver textoDe).
const textosParaSemantica = () => {
  const lista = [...indice.values()];
  const etapasDe = new Map();
  for (const r of lista) {
    if (!esEtapa(r.campos)) continue;
    const d = decisionDe(r);
    if (d) (etapasDe.get(d) ?? etapasDe.set(d, []).get(d)).push(r.campos.titulo);
  }
  return lista.map((r) => ({ id: r.campos.id, texto: esEtapa(r.campos) ? '' : textoDe({
    titulo: r.campos.titulo,
    tipo: nombreTipo(r.campos.tipo),
    temas: (r.campos.padres ?? []).map((p) => indice.get(p)?.campos).filter((c) => c && ['tema', 'decision'].includes(c.tipo)).map((c) => c.titulo),
    vistaPrevia: r.campos.vista_previa,
    notas: textoPlano(r.cuerpo, (destino) => indice.get(destino)?.campos.titulo).slice(0, 1500),
    etapas: etapasDe.get(r.campos.id),
  }),
  // G-44: una imagen lleva su archivo, para que el modelo de visión la describa (ADR 0028).
  ...(r.campos.tipo === 'imagen' && typeof r.campos.archivo === 'string' ? { imagen: { ruta: path.join(DATOS, r.campos.archivo), hash: r.campos.hash ?? r.campos.archivo } } : {}) }));
};

function cambiosDesde(texto) {
  const desde = Number(texto);
  const entrada = estadoEntrada().rechazados; // G-23: lo que quedó en la carpeta de entrada sin traer
  if (texto === null || texto === '' || !Number.isFinite(desde)) return { version, vigila, entrada };
  if (desde < olvidadoHasta) return { version, vigila, entrada, todo: true };
  const ids = [...new Set(registro.filter((x) => x.version > desde).map((x) => x.id))];
  return { version, vigila, entrada, cambiados: ids.filter((id) => indice.has(id)), eliminados: ids.filter((id) => !indice.has(id)) };
}

// ---------- Tipos de metacampos y vistas guardadas (G-20, ADR 0017) ----------

// Son configuración de la carpeta de datos, no recursos: dos JSON legibles que el vault versiona en git.
// Si uno no se puede leer, se usa vacío y se avisa, pero no se escribe encima: se corrige a mano.
const esquema = { tipos: {}, vistas: [], errores: {} };

function tiposValidos(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('no es un objeto');
  const limpio = {};
  for (const [k, def] of Object.entries(v)) {
    const r = limpiarDefinicion(def);
    if (r.error || !k.trim()) throw new Error(r.error ?? 'nombre vacío');
    limpio[k] = r.def;
  }
  return limpio;
}
function vistasValidas(v) {
  if (!Array.isArray(v)) throw new Error('no es una lista');
  return v.map((x) => {
    if (!x || typeof x.id !== 'string' || typeof x.nombre !== 'string' || typeof x.consulta !== 'string') throw new Error('vista mal formada');
    return { id: x.id, nombre: x.nombre, consulta: x.consulta, tema: typeof x.tema === 'string' ? x.tema : null };
  });
}

async function leerDeDatos(ruta, validar, vacio) {
  let texto;
  try { texto = await readFile(ruta, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { valor: vacio }; throw e; }
  try { return { valor: validar(JSON.parse(texto)) }; }
  catch (e) { return { valor: vacio, error: `${path.basename(ruta)} no se pudo leer (${e.message}): corrígelo a mano o bórralo.` }; }
}

async function cargarEsquema() {
  const tipos = await leerDeDatos(ARCH_TIPOS, tiposValidos, {});
  const vistas = await leerDeDatos(ARCH_VISTAS, vistasValidas, []);
  esquema.tipos = tipos.valor;
  esquema.vistas = vistas.valor;
  esquema.errores = Object.fromEntries([['tipos', tipos.error], ['vistas', vistas.error]].filter(([, e]) => e));
}

async function escribirDeDatos(cual, ruta, valor) {
  if (esquema.errores[cual]) throw new Rechazo(esquema.errores[cual], 409);
  const temporal = `${ruta}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(temporal, `${JSON.stringify(valor, null, 2)}\n`, 'utf8');
  await rename(temporal, ruta);
}

// Asigna, cambia o quita (tipo vacío) el tipo de un metacampo. Un nombre que solo cambia en mayúsculas o tildes
// es el mismo: se reemplaza su definición con la forma nueva del nombre.
async function fijarTipo({ clave, tipo, valores }) {
  const nombre = textoCorto(clave, 60);
  if (!nombre) throw new Rechazo('Falta el nombre del metacampo.');
  const tipos = Object.fromEntries(Object.entries(esquema.tipos).filter(([k]) => plano(k) !== plano(nombre)));
  if (tipo !== '' && tipo !== null && tipo !== undefined) {
    const r = limpiarDefinicion({ tipo, valores });
    if (r.error) throw new Rechazo(r.error);
    tipos[nombre] = r.def;
  }
  await escribirDeDatos('tipos', ARCH_TIPOS, tipos);
  esquema.tipos = tipos;
  return esquema.tipos;
}

function datosDeVista({ nombre, consulta, tema }, id) {
  const n = textoCorto(nombre, 80), q = textoCorto(consulta, 500);
  if (!n) throw new Rechazo('La vista necesita un nombre.');
  if (!q) throw new Rechazo('La vista necesita una búsqueda.');
  if (esquema.vistas.some((v) => v.id !== id && plano(v.nombre) === plano(n))) throw new Rechazo(`Ya hay una vista llamada «${n}».`);
  if (tema !== undefined && tema !== null && (typeof tema !== 'string' || indice.get(tema)?.campos.tipo !== 'tema')) throw new Rechazo('El tema de la vista no existe.');
  return { nombre: n, consulta: q, ...(tema !== undefined ? { tema: tema ?? null } : {}) };
}

async function crearVista(datos) {
  const vista = { id: `vista-${Date.now()}-${randomBytes(2).toString('hex')}`, tema: null, ...datosDeVista(datos, null) };
  const vistas = [...esquema.vistas, vista];
  await escribirDeDatos('vistas', ARCH_VISTAS, vistas);
  esquema.vistas = vistas;
  return vista;
}

async function cambiarVista(id, cambios) {
  const actual = esquema.vistas.find((v) => v.id === id);
  if (!actual) throw new Rechazo('Esa vista no existe.', 404);
  const vista = { ...actual, ...datosDeVista({ nombre: actual.nombre, consulta: actual.consulta, ...cambios }, id) };
  const vistas = esquema.vistas.map((v) => (v.id === id ? vista : v));
  await escribirDeDatos('vistas', ARCH_VISTAS, vistas);
  esquema.vistas = vistas;
  return vista;
}

async function eliminarVista(id) {
  if (!esquema.vistas.some((v) => v.id === id)) throw new Rechazo('Esa vista no existe.', 404);
  const vistas = esquema.vistas.filter((v) => v.id !== id);
  await escribirDeDatos('vistas', ARCH_VISTAS, vistas);
  esquema.vistas = vistas;
}

// Dónde está el archivo, para mostrarlo en el detalle: relativa al proyecto si la carpeta de datos está dentro de él
// (datos/ o un vault de ejemplo), absoluta si está fuera (TELARANA_DATOS apuntando a otro lugar).
function rutaVisible(absoluta) {
  const relativa = path.relative(RAIZ, absoluta);
  return (relativa.startsWith('..') || path.isAbsolute(relativa) ? absoluta : relativa).split(path.sep).join('/');
}
const rutaMd = (r) => rutaVisible(path.join(DIR_RECURSOS, r.archivoMd));

// Toda escritura de un recurso desde la aplicación pasa por aquí y registra cuándo (G-29). «Deshacer» no pasa por aquí:
// devuelve el archivo exacto, con la fecha de modificación que tenía.
// «tocar: false» conserva la fecha de modificación: lo usa la revisión de enlaces (G-30), que no es un cambio del usuario.
async function guardar(r, dir = DIR_RECURSOS, { tocar = true } = {}) {
  if (fallaSimulada?.(r.archivoMd)) throw new Error(`Falla simulada al escribir ${r.archivoMd}`);
  const enRecursos = dir === DIR_RECURSOS;
  if (enRecursos) await exigirSinCambiosPorFuera(r); // G-24.2: no pisar lo que otro programa acaba de guardar
  if (tocar) r.campos.modificado = new Date().toISOString();
  const destino = path.join(dir, r.archivoMd);
  const temporal = `${destino}.${randomBytes(4).toString('hex')}.tmp`;
  const texto = escribirRecurso(r);
  await writeFile(temporal, texto, 'utf8');
  await rename(temporal, destino); // reemplazo atómico: nunca queda un archivo a medias
  if (enRecursos) { const st = await stat(destino); huellas.set(r.archivoMd, { mtimeMs: st.mtimeMs, size: st.size, texto }); }
}

async function mover(desde, hasta) {
  if (fallaSimulada?.(path.basename(desde))) throw new Error(`Falla simulada al mover ${path.basename(desde)}`);
  await mkdir(path.dirname(hasta), { recursive: true });
  await rename(desde, hasta);
}

// ---------- Operaciones de varios archivos (G-05 y G-06, ADR 0018) ----------

// Anota lo que se va a hacer, lo hace y lo pasa al historial. Si algo falla a mitad, revierte con la anotación y vuelve a
// leer los recursos del disco, para que el índice no quede con lo que se alcanzó a cambiar. Devuelve el id de la operación.
async function enOperacion(meta, pasos, hacer, opciones) {
  const op = await diario.iniciar(meta, pasos);
  try { await hacer(); } catch (e) {
    try { await op.revertir(); } catch (e2) { console.error('No se pudo revertir una operación a medias; se reintentará al arrancar:', e2.message); }
    await cargar();
    throw e;
  }
  await op.terminar(opciones);
  return op.id;
}

const enRecursos = (r) => path.join(DIR_RECURSOS, r.archivoMd);
const titulado = (r) => `«${r.campos.titulo || '(sin título)'}»`;
const enumerar = (partes) => (partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`);

// Cómo nombrar un archivo en un mensaje: por el título del recurso si es uno de ellos.
function nombreDeArchivo(relativa) {
  const nombre = relativa.split('/').pop();
  const r = relativa.startsWith('recursos/') ? [...indice.values()].find((x) => x.archivoMd === nombre) : null;
  return r ? titulado(r) : `«${nombre}»`;
}

// «Deshacer» desde el historial: solo si cada archivo sigue como lo dejó la operación (G-06.3). Deshacer también se
// anota, así que si se corta a mitad, al arrancar se revierte y todo queda como antes de pulsar «Deshacer».
// Primero, que cada archivo siga como lo dejó la operación; después, las reglas propias de Futuros (G-56.3).
const problemaAlDeshacer = async (registro) => (await diario.comprobar(registro, nombreDeArchivo)) ?? incoherenciaAlDeshacer(registro);

async function deshacerOperacion(id) {
  const registro = await diario.leer(id);
  if (!registro) throw new Rechazo('Esa operación ya no se puede deshacer.', 404);
  const problema = await problemaAlDeshacer(registro);
  if (problema) throw new Rechazo(problema.mensaje, problema.estado);
  const pasos = [...registro.pasos].reverse().map((p) => ('archivo' in p ? { escribir: p.archivo } : { desde: p.hasta, hasta: p.desde }));
  await enOperacion({ tipo: 'deshacer', descripcion: `Deshacer: ${registro.descripcion}` }, pasos, () => diario.deshacerPasos(registro.pasos), { historial: false });
  await diario.marcarDeshecha(id);
  await cargar();
  // Lo que volvió no queda colgando de un padre que ya no existe.
  const vueltos = new Set(registro.pasos.filter((p) => !('archivo' in p) && p.desde.startsWith('recursos/')).map((p) => p.desde.slice('recursos/'.length)));
  for (const [rid, r] of indice) {
    if (!vueltos.has(r.archivoMd)) continue;
    const padres = (r.campos.padres ?? []).filter((p) => indice.has(p));
    if (padres.length === (r.campos.padres ?? []).length) continue;
    const c = copiaDe(r);
    c.campos.padres = padres;
    await guardar(c);
    indice.set(rid, c);
  }
  return { restaurados: vueltos.size };
}

async function listarOperaciones() {
  const operaciones = [];
  for (const r of await diario.historial()) {
    const problema = await problemaAlDeshacer(r);
    operaciones.push({ id: r.id, fecha: r.fecha, tipo: r.tipo, descripcion: r.descripcion, deshecha: Boolean(r.deshecha), sePuede: !problema, motivo: problema?.mensaje ?? null });
  }
  return { operaciones, recuperadas, respaldo: respaldoAuto };
}

// ---------- Reglas ----------

// «extra» va en la respuesta junto al mensaje; por ejemplo, { conflicto: 'por_fuera' } para que la página no pise las notas.
class Rechazo extends Error {
  constructor(mensaje, estado = 400, extra = null) { super(mensaje); this.estado = estado; this.extra = extra; }
}

function validarPadres(id, padres) {
  if (!Array.isArray(padres) || padres.some((p) => typeof p !== 'string')) throw new Rechazo('«padres» debe ser una lista de ids.');
  const unicos = [...new Set(padres)];
  for (const p of unicos) {
    if (!indice.has(p)) throw new Rechazo(`El padre ${p} no existe.`);
    const vistos = new Set();
    const pila = [p];
    while (pila.length) {
      const actual = pila.pop();
      if (actual === id) throw new Rechazo('No se puede anidar: se formaría un ciclo.');
      if (vistos.has(actual)) continue;
      vistos.add(actual);
      pila.push(...(indice.get(actual)?.campos.padres ?? []));
    }
  }
  return unicos;
}

function validarMetacampos(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Rechazo('«metacampos» debe ser un objeto.');
  const limpio = {};
  for (const [k, v] of Object.entries(m)) {
    const clave = k.trim();
    if (!clave) continue;
    if (!['string', 'number', 'boolean'].includes(typeof v)) throw new Rechazo(`El metacampo «${clave}» debe ser texto, número o sí/no.`);
    limpio[clave] = v;
  }
  return limpio;
}

function validarCriterios(lista) {
  if (!Array.isArray(lista) || lista.some((x) => typeof x !== 'string')) throw new Rechazo('«criterios» debe ser una lista de nombres.');
  const limpios = [];
  for (const x of lista) {
    const nombre = textoCorto(x, 40);
    if (nombre && !limpios.some((y) => y.toLowerCase() === nombre.toLowerCase())) limpios.push(nombre);
  }
  if (limpios.length > 12) throw new Rechazo('Una decisión admite hasta 12 criterios.');
  return limpios;
}

// ---------- Futuros: relaciones con tipo (ADR 0012) ----------

const decisionDe = (r) => (r.campos.padres ?? []).find((p) => indice.get(p)?.campos.tipo === 'decision') ?? null;
const llevaA = (id) => relacionesValidas(indice.get(id)?.campos.relaciones).filter((x) => x.tipo === 'lleva_a').map((x) => x.a);
const reemplazos = (id) => relacionesValidas(indice.get(id)?.campos.relaciones).filter((x) => x.tipo === 'reemplaza').map((x) => x.a);

// Devuelve la relación tal como se guarda, o rechaza. No escribe nada.
function validarRelacion({ de, tipo, a, condicion, sentido }) {
  if (typeof de !== 'string' || typeof a !== 'string') throw new Rechazo('Se esperaba { de, tipo, a }.');
  const origen = indice.get(de), destino = indice.get(a);
  if (!origen || !destino) throw new Rechazo('Uno de los dos recursos no existe.', 404);
  if (de === a) throw new Rechazo('Un recurso no se puede relacionar consigo mismo.');
  if (typeof tipo === 'string' && Object.hasOwn(VINCULOS, tipo)) {
    // Entre recursos cualquiera (G-17, ADR 0014): un reemplazo no puede volver sobre sí mismo y «relacionado» no se duplica al revés.
    if (tipo === 'reemplaza' && alcanza(a, de, reemplazos)) throw new Rechazo('No se puede: se formaría un ciclo de reemplazos.');
    if (tipo === 'relacionado' && relacionesValidas(destino.campos.relaciones).some((x) => x.tipo === 'relacionado' && x.a === de)) throw new Rechazo('Esos dos recursos ya están relacionados.');
    return { tipo, a };
  }
  if (!esEtapa(origen.campos)) throw new Rechazo('Solo una opción o una consecuencia puede llevar a otra o tener evidencia.');
  if (tipo === 'lleva_a') {
    if (destino.campos.tipo !== 'consecuencia') throw new Rechazo('«Lleva a» solo puede apuntar a una consecuencia.');
    if (!decisionDe(origen) || decisionDe(origen) !== decisionDe(destino)) throw new Rechazo('Las dos etapas deben ser de la misma decisión.');
    if (alcanza(a, de, llevaA)) throw new Rechazo('No se puede conectar: se formaría un ciclo.');
    if (condicion !== undefined && typeof condicion !== 'string') throw new Rechazo('«condicion» debe ser texto.');
    const texto = textoCorto(condicion, 300);
    return { tipo, a, ...(texto ? { condicion: texto } : {}) };
  }
  if (tipo === 'abre') {
    // Una etapa abre otra decisión. Una decisión no puede terminar abriéndose a sí misma por medio de sus etapas.
    if (destino.campos.tipo !== 'decision') throw new Rechazo('Una etapa solo puede abrir una decisión.');
    const propia = decisionDe(origen);
    if (!propia) throw new Rechazo('Esa etapa no es de ninguna decisión.');
    const queAbre = (d) => [...indice.values()].filter((r) => esEtapa(r.campos) && (r.campos.padres ?? []).includes(d))
      .flatMap((r) => relacionesValidas(r.campos.relaciones).filter((x) => x.tipo === 'abre').map((x) => x.a));
    if (alcanza(a, propia, queAbre)) throw new Rechazo('No se puede abrir esa decisión: es la misma de la etapa o lleva de vuelta a ella.');
    return { tipo, a };
  }
  if (tipo === 'evidencia') {
    if (!Object.hasOwn(SENTIDOS, sentido)) throw new Rechazo('La evidencia debe ser «a_favor» o «en_contra».');
    if (esEtapa(destino.campos)) throw new Rechazo('La evidencia debe ser un recurso, no otra etapa de una decisión.');
    return { tipo, a, sentido };
  }
  throw new Rechazo('Tipo de relación desconocido.');
}

const relacionesCrudas = (r) => (Array.isArray(r.campos.relaciones) ? r.campos.relaciones : []);

// G-56: relacionar, la evidencia y lo de Futuros escriben un solo archivo, pero van anotados como las demás operaciones
// (ADR 0018): si el proceso se corta, se revierten al arrancar, y quedan en el historial para poder deshacerlos.
async function guardarConDeshacer(c, tipo, descripcion) {
  const id = c.campos.id;
  const operacion = await enOperacion({ tipo, descripcion }, [{ escribir: enRecursos(c) }], async () => { await guardar(c); indice.set(id, c); });
  return { ...resumen(indice.get(id)), operacion };
}

// Cómo se lee la relación en el historial: «Conectar «X» como evidencia a favor de «Y»», «Quitar la conexión de…».
function describirRelacion(de, { tipo, a, sentido }, { quitar = false, existia = false } = {}) {
  const x = titulado(indice.get(de)), y = indice.has(a) ? titulado(indice.get(a)) : `«${a}»`;
  if (Object.hasOwn(VINCULOS, tipo)) return `${quitar ? 'Quitar la relación' : 'Relacionar'}: ${x} ${VINCULOS[tipo].ida.toLowerCase()} ${y}`;
  if (tipo === 'lleva_a') return quitar ? `Quitar la conexión de ${x} con ${y}` : existia ? `Cambiar la conexión de ${x} con ${y}` : `Conectar ${x} con ${y}`;
  if (tipo === 'abre') return quitar ? `Quitar el enlace de ${x} con la decisión ${y}` : `Enlazar ${x} con la decisión ${y}`;
  if (tipo === 'evidencia') {
    if (quitar) return `Quitar la evidencia ${y} de ${x}`;
    const lado = (SENTIDOS[sentido] ?? '').toLowerCase();
    return existia ? `Cambiar la evidencia ${y} de ${x} a ${lado}` : `Conectar ${y} como evidencia ${lado} de ${x}`;
  }
  return `Quitar la relación de ${x} con ${y}`;
}

// Agrega la relación o, si ya existía una del mismo tipo hacia el mismo destino, cambia sus atributos. No escribe:
// devuelve la copia del origen con la relación y cómo describirla.
function conRelacion(datos) {
  const relacion = validarRelacion(datos);
  const c = copiaDe(indice.get(datos.de));
  const antes = relacionesCrudas(c);
  const i = antes.findIndex((x) => x && x.tipo === relacion.tipo && x.a === relacion.a);
  c.campos.relaciones = i >= 0 ? antes.map((x, j) => (j === i ? relacion : x)) : [...antes, relacion];
  return { c, descripcion: describirRelacion(datos.de, relacion, { existia: i >= 0 }) };
}

// Dos relaciones son la misma si tienen los mismos campos con los mismos valores, en cualquier orden.
const mismaRelacion = (x, y) => Boolean(x && y) && JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort());

async function relacionar(datos) {
  const { c, descripcion } = conRelacion(datos);
  // Si la relación ya estaba igual, no se escribe ni se anota nada, como al editar sin cambios.
  const buscar = (lista) => lista.find((x) => x && x.tipo === datos.tipo && x.a === datos.a);
  const origen = indice.get(datos.de);
  if (mismaRelacion(buscar(relacionesCrudas(origen)), buscar(relacionesCrudas(c)))) return { ...resumen(origen), operacion: null };
  return guardarConDeshacer(c, 'relacionar', descripcion);
}

async function quitarRelacion({ de, tipo, a }) {
  const r = typeof de === 'string' ? indice.get(de) : null;
  if (!r) throw new Rechazo('Ese recurso no existe.', 404);
  const quedan = relacionesCrudas(r).filter((x) => !(x && x.tipo === tipo && x.a === a));
  if (quedan.length === relacionesCrudas(r).length) throw new Rechazo('Esa relación no existe.', 404);
  const c = copiaDe(r);
  c.campos.relaciones = quedan;
  return guardarConDeshacer(c, 'quitar-relacion', describirRelacion(de, { tipo, a }, { quitar: true }));
}

// ---------- Futuros: descartar y elegir (ADR 0012) ----------

async function cambiarCampos(id, cambiar, tipo, descripcion) {
  const c = copiaDe(indice.get(id));
  cambiar(c.campos);
  return guardarConDeshacer(c, tipo, descripcion);
}

// G-56.3: además de exigir que el archivo siga igual (ADR 0018), deshacer una de estas operaciones no puede dejar
// Futuros como no lo dejarían las reglas de cada acción: una etapa descartada dentro del futuro elegido, una elección
// que pasa por una etapa descartada o una relación que hoy se rechazaría (un ciclo, un «relacionado» repetido).
// Devuelve null o { estado, mensaje }.
const DE_FUTUROS = new Set(['relacionar', 'quitar-relacion', 'descartar', 'reabrir-etapa', 'elegir', 'quitar-eleccion']);
function incoherenciaAlDeshacer(registro) {
  if (!DE_FUTUROS.has(registro.tipo)) return null;
  const paso = registro.pasos.find((p) => 'archivo' in p && typeof p.antes === 'string');
  if (!paso) return null;
  let vuelve;
  try { vuelve = leerRecurso(paso.antes).campos; } catch { return null; }
  const actual = indice.get(vuelve.id);
  if (!actual) return null;
  const no = (mensaje) => ({ estado: 409, mensaje: `No se deshizo: ${mensaje}` });
  if (descarteDe(vuelve) && !descarteDe(actual.campos)) {
    const d = decisionDe(actual);
    if (d && eleccionDe(indice.get(d).campos)?.camino.includes(vuelve.id)) return no(`${titulado(actual)} es parte del futuro elegido de ${titulado(indice.get(d))}; quita primero la elección.`);
  }
  const eleccion = eleccionDe(vuelve);
  if (eleccion && JSON.stringify(vuelve.elegido) !== JSON.stringify(actual.campos.elegido)) {
    const descartada = eleccion.camino.map((id) => indice.get(id)).find((e) => e && descarteDe(e.campos));
    if (descartada) return no(`el futuro que estaba elegido pasa por ${titulado(descartada)}, que ahora está descartada; reábrela antes.`);
  }
  const ahora = relacionesCrudas(actual);
  for (const rel of relacionesValidas(vuelve.relaciones)) {
    if (ahora.some((x) => x && x.tipo === rel.tipo && x.a === rel.a)) continue; // ya está: a lo sumo cambian sus atributos
    // Una relación hacia un recurso que ya no está (en la papelera) se tolera en toda la aplicación: volver a ella no se niega.
    if (!indice.has(rel.a)) continue;
    try { validarRelacion({ de: vuelve.id, ...rel }); } catch (e) {
      if (!(e instanceof Rechazo)) throw e;
      const motivo = e.message.replace(/^No se puede[^:]*: /, '');
      return no(motivo.charAt(0).toLowerCase() + motivo.slice(1));
    }
  }
  return null;
}

function etapaPedida(id) {
  const r = typeof id === 'string' ? indice.get(id) : null;
  if (!r || !esEtapa(r.campos)) throw new Rechazo('Esa opción o consecuencia no existe.', 404);
  return r;
}
function decisionPedida(id) {
  const r = typeof id === 'string' ? indice.get(id) : null;
  if (r?.campos.tipo !== 'decision') throw new Rechazo('Esa decisión no existe.', 404);
  return r;
}

// Descartar una etapa descarta todos los futuros que pasan por ella. El motivo es obligatorio.
async function descartar({ etapa, motivo }) {
  const r = etapaPedida(etapa);
  const porQue = textoCorto(motivo, 500);
  if (!porQue) throw new Rechazo('Para descartar hay que escribir el motivo.');
  const decision = decisionDe(r);
  if (decision && eleccionDe(indice.get(decision).campos)?.camino.includes(etapa)) throw new Rechazo('Esa etapa es parte del futuro elegido: quita primero la elección.', 409);
  return cambiarCampos(etapa, (c) => { c.descartada = { motivo: porQue, fecha: new Date().toISOString() }; }, 'descartar', `Descartar ${titulado(r)}`);
}

async function reabrir({ etapa }) {
  const r = etapaPedida(etapa);
  if (!descarteDe(r.campos)) throw new Rechazo('Esa etapa no está descartada.', 404);
  return cambiarCampos(etapa, (c) => { delete c.descartada; }, 'reabrir-etapa', `Reabrir ${titulado(r)}`);
}

// Elegir guarda en la decisión cuál camino, cuándo, por qué y qué futuros estaban descartados en ese momento.
async function elegir({ decision, camino, motivo }) {
  decisionPedida(decision);
  if (!Array.isArray(camino) || camino.some((x) => typeof x !== 'string')) throw new Rechazo('Se esperaba { decision, camino } con los ids del futuro.');
  const { futuros } = futurosDe(decision, [...indice.values()].map(resumen));
  const ids = (f) => f.etapas.map((e) => e.id);
  const elegidoAhora = futuros.find((f) => mismoCamino(ids(f), camino));
  if (!elegidoAhora) throw new Rechazo('Ese camino ya no es un futuro de la decisión: recarga los datos y vuelve a elegir.', 409);
  if (elegidoAhora.estado === 'descartado') throw new Rechazo('Ese futuro está descartado: reábrelo antes de elegirlo.', 409);
  const enTexto = (f) => ids(f).map((id) => indice.get(id).campos.titulo ?? '').join(' → ');
  const porQue = textoCorto(motivo, 500);
  const eleccion = {
    camino, texto: enTexto(elegidoAhora), fecha: new Date().toISOString(), ...(porQue ? { motivo: porQue } : {}),
    descartados: futuros.filter((f) => f.estado === 'descartado').map((f) => ({ camino: ids(f), texto: enTexto(f), motivo: f.motivo })),
  };
  return cambiarCampos(decision, (c) => { c.elegido = eleccion; }, 'elegir', `Elegir «${eleccion.texto}» en ${titulado(indice.get(decision))}`);
}

// Reabrir una decisión (G-15): la elección no se borra, pasa al historial con la fecha y, si se da, por qué cambió.
async function quitarEleccion({ decision, motivo }) {
  const r = decisionPedida(decision);
  if (!r.campos.elegido) throw new Rechazo('Esa decisión no tiene un futuro elegido.', 404);
  if (motivo !== undefined && typeof motivo !== 'string') throw new Rechazo('«motivo» debe ser texto.');
  const porQue = textoCorto(motivo, 500);
  return cambiarCampos(decision, (c) => {
    const previo = Array.isArray(c.historial) ? c.historial : [];
    c.historial = [...previo, { ...c.elegido, reabierta: new Date().toISOString(), ...(porQue ? { motivo_reapertura: porQue } : {}) }];
    delete c.elegido;
  }, 'quitar-eleccion', `Reabrir la decisión ${titulado(r)}`);
}

function aplicarCambios(r, cambios) {
  if ('titulo' in cambios) {
    if (typeof cambios.titulo !== 'string' || !cambios.titulo.trim()) throw new Rechazo('El título no puede quedar vacío.');
    r.campos.titulo = cambios.titulo.trim();
  }
  if ('padres' in cambios) fijarPadres(r, validarPadres(r.campos.id, cambios.padres));
  if ('metacampos' in cambios) r.campos.metacampos = validarMetacampos(cambios.metacampos);
  if ('criterios' in cambios) {
    if (r.campos.tipo !== 'decision') throw new Rechazo('Solo una decisión tiene criterios.');
    r.campos.criterios = validarCriterios(cambios.criterios);
  }
  if ('cuerpo' in cambios) {
    if (typeof cambios.cuerpo !== 'string') throw new Rechazo('«cuerpo» debe ser texto.');
    r.cuerpo = cambios.cuerpo;
  }
  // Fecha de revisión (G-31): «aaaa-mm-dd», o vacía para quitarla.
  if ('revisar' in cambios) {
    if (cambios.revisar === null || cambios.revisar === '') delete r.campos.revisar;
    else if (typeof cambios.revisar === 'string' && comoFecha(cambios.revisar) === cambios.revisar.trim()) r.campos.revisar = cambios.revisar.trim();
    else throw new Rechazo('La fecha de revisión debe ser una fecha aaaa-mm-dd que exista.');
  }
}

// ---------- Repaso (G-31, ADR 0019) ----------

const REPASOS = { revisado: 'Marcar como revisada', vigente: 'Marcar como vigente', archivado: 'Archivar', desarchivado: 'Desarchivar' };
const repasosDe = (c) => (Array.isArray(c.repasos) ? c.repasos.filter((x) => x && typeof x.fecha === 'string' && Object.hasOwn(REPASOS, x.accion)) : []);

// Cada acción queda registrada en el recurso («repasos») y en el historial, así que se puede deshacer (G-06).
// «Revisada» quita la fecha de revisión; «Sigue vigente» lo guarda, y con eso deja de estar «sin tocar» (G-29);
// «Archivar» lo marca y lo saca de «Hoy».
async function repasar({ id, accion }) {
  const r = typeof id === 'string' ? indice.get(id) : null;
  if (!r) throw new Rechazo('Ese recurso no existe.', 404);
  if (!Object.hasOwn(REPASOS, accion)) throw new Rechazo(`La acción debe ser una de: ${Object.keys(REPASOS).join(', ')}.`);
  if (accion === 'revisado' && !r.campos.revisar) throw new Rechazo('Ese recurso no tiene una fecha de revisión.', 409);
  if (accion === 'archivado' && r.campos.archivado) throw new Rechazo('Ese recurso ya está archivado.', 409);
  if (accion === 'desarchivado' && !r.campos.archivado) throw new Rechazo('Ese recurso no está archivado.', 409);
  const fecha = new Date().toISOString();
  const c = copiaDe(r);
  c.campos.repasos = [...repasosDe(r.campos), { fecha, accion, ...(accion === 'revisado' ? { revisar: r.campos.revisar } : {}) }];
  if (accion === 'revisado') delete c.campos.revisar;
  if (accion === 'archivado') c.campos.archivado = fecha;
  if (accion === 'desarchivado') delete c.campos.archivado;
  const operacion = await enOperacion({ tipo: 'repaso', descripcion: `${REPASOS[accion]} ${titulado(r)}` }, [{ escribir: enRecursos(r) }], async () => { await guardar(c); indice.set(id, c); });
  return { ...resumen(indice.get(id)), operacion };
}

// Un cambio de padres hecho a mano deja de contar como clasificación del programa.
function fijarPadres(r, padres) {
  const antes = r.campos.padres ?? [];
  if (antes.length !== padres.length || antes.some((p, i) => p !== padres[i])) delete r.campos.clasificado_por;
  r.campos.padres = padres;
}

const copiaDe = (r) => ({ ...r, campos: structuredClone(r.campos) });
const idNuevo = () => `local-${Date.now()}-${randomBytes(3).toString('hex')}`;
const textoCorto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

async function crear(datos) {
  if (!CREABLES.has(datos.tipo)) throw new Rechazo('Tipo de recurso desconocido.');
  const id = idNuevo();
  const campos = { id, tipo: datos.tipo, titulo: '', padres: [], metacampos: {}, creado: new Date().toISOString() };
  const cuerpo = typeof datos.cuerpo === 'string' ? datos.cuerpo : '';
  let titulo = typeof datos.titulo === 'string' ? datos.titulo.trim() : '';
  if (datos.tipo === 'link') {
    if (typeof datos.url !== 'string' || !/^https?:\/\/\S/i.test(datos.url.trim())) throw new Rechazo('La dirección debe empezar por http:// o https://');
    campos.url = datos.url.trim();
    titulo ||= tituloDeUrl(campos.url);
    if (datos.vistaPrevia && typeof datos.vistaPrevia === 'object') {
      const vista = { titulo: textoCorto(datos.vistaPrevia.titulo, 300), descripcion: textoCorto(datos.vistaPrevia.descripcion, 600), sitio: textoCorto(datos.vistaPrevia.sitio, 100) };
      for (const k of Object.keys(vista)) if (!vista[k]) delete vista[k];
      if (Object.keys(vista).length) campos.vista_previa = { ...vista, consultado: new Date().toISOString().slice(0, 10) };
    }
  }
  if (datos.tipo === 'nota') titulo ||= (cuerpo.split(/\r?\n/).find((l) => l.trim()) ?? '').trim().slice(0, 80);
  if (!titulo) throw new Rechazo(datos.tipo === 'nota' ? 'Escribe un título o un contenido.' : 'Falta el título.');
  campos.titulo = titulo;
  if (datos.padres) campos.padres = validarPadres(id, datos.padres);
  // Una opción cuelga de su decisión; una consecuencia, de la decisión de la etapa que lleva a ella.
  // Una decisión también puede nacer de una etapa (subdecisión): queda en el mismo tema que la decisión de esa etapa.
  let desde = null;
  if (datos.tipo === 'decision' && datos.desde !== undefined) {
    desde = typeof datos.desde === 'string' ? indice.get(datos.desde) : null;
    if (!desde || !esEtapa(desde.campos) || !decisionDe(desde)) throw new Rechazo('Una subdecisión se abre desde una opción o una consecuencia de una decisión.');
    const madre = indice.get(decisionDe(desde)).campos;
    if (!datos.padres) campos.padres = [...(madre.padres ?? [])];
    datos = { ...datos, clase: datos.clase ?? madre.clase };
  }
  if (datos.tipo === 'decision') {
    const clase = datos.clase ?? 'libre';
    if (typeof clase !== 'string' || !Object.hasOwn(CLASES, clase)) throw new Rechazo('Clase de decisión desconocida.');
    campos.clase = clase;
    campos.criterios = 'criterios' in datos ? validarCriterios(datos.criterios) : [...CLASES[clase].criterios];
  }
  if (datos.tipo === 'opcion') {
    if (typeof datos.decision !== 'string' || indice.get(datos.decision)?.campos.tipo !== 'decision') throw new Rechazo('Una opción se crea dentro de una decisión que exista.');
    campos.padres = [datos.decision];
  }
  if (datos.tipo === 'consecuencia') {
    desde = typeof datos.desde === 'string' ? indice.get(datos.desde) : null;
    if (!desde || !esEtapa(desde.campos) || !decisionDe(desde)) throw new Rechazo('Una consecuencia se crea a partir de una opción o de otra consecuencia de una decisión.');
    if (datos.condicion !== undefined && typeof datos.condicion !== 'string') throw new Rechazo('«condicion» debe ser texto.');
    campos.padres = [decisionDe(desde)];
  }
  const r = { campos, bloques: {}, sueltas: [], cuerpo, archivoMd: `${nombreSeguro(titulo)} (${id.slice(-6)}).md` };
  if (!desde) {
    await guardar(r);
    indice.set(id, r);
    return r;
  }
  // Con etapa de origen son dos archivos: el nuevo y la etapa con su enlace. Sin el enlace quedaría suelto, así que va
  // anotado (G-05): si falla o se corta a mitad, no queda ninguno de los dos cambios.
  const enlace = datos.tipo === 'decision' ? { tipo: 'abre' } : { tipo: 'lleva_a', condicion: datos.condicion };
  await enOperacion({ tipo: 'crear', descripcion: `Crear ${titulado(r)} desde ${titulado(desde)}` }, [{ escribir: enRecursos(r) }, { escribir: enRecursos(desde) }], async () => {
    await guardar(r);
    indice.set(id, r);
    const { c } = conRelacion({ de: desde.campos.id, a: id, ...enlace });
    await guardar(c);
    indice.set(c.campos.id, c);
  }, { historial: false });
  return indice.get(id);
}

// ---------- Subir imágenes y PDF ----------

// El tipo se decide por los primeros bytes del archivo, no por su nombre ni por lo que diga el navegador.
export function tipoReal(b) {
  const inicia = (...bytes) => bytes.every((v, i) => b[i] === v);
  const ascii = (desde, hasta) => b.subarray(desde, hasta).toString('latin1');
  if (inicia(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { tipo: 'imagen', ext: 'png' };
  if (inicia(0xff, 0xd8, 0xff)) return { tipo: 'imagen', ext: 'jpg' };
  if (['GIF87a', 'GIF89a'].includes(ascii(0, 6))) return { tipo: 'imagen', ext: 'gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { tipo: 'imagen', ext: 'webp' };
  if (ascii(0, 2) === 'BM' && b.length >= 26 && b.readUInt32LE(2) === b.length) return { tipo: 'imagen', ext: 'bmp' };
  if (ascii(0, 5) === '%PDF-') return { tipo: 'pdf', ext: 'pdf' };
  return null;
}

async function subir(bytes, opciones) {
  const r = await prepararSubida(bytes, opciones);
  await guardar(r);
  indice.set(r.campos.id, r);
  return r;
}

// Arma el recurso de una imagen o un PDF y deja el archivo en su carpeta, sin guardar todavía el .md. Lo usan «Subir»
// y la carpeta de entrada (G-23), que guarda dentro de una operación anotada.
async function prepararSubida(bytes, { nombre, titulo, padre }) {
  const real = tipoReal(bytes);
  if (!real) throw new Rechazo('Solo se aceptan imágenes (PNG, JPG, GIF, WebP, BMP) y PDF.', 415);
  const id = idNuevo();
  const padres = padre ? validarPadres(id, [padre]) : [];
  const hash = createHash('sha256').update(bytes).digest('hex');
  const archivo = `${hash.slice(0, 16)}.${real.ext}`;
  const dir = real.tipo === 'pdf' ? DIR_ARCHIVOS : DIR_IMAGENES;
  await mkdir(dir, { recursive: true });
  if (!(await existe(path.join(dir, archivo)))) await writeFile(path.join(dir, archivo), bytes); // un archivo idéntico no se duplica
  const sinExtension = textoCorto(nombre, 200).replace(/\.[a-z0-9]{2,5}$/i, '');
  const generico = !sinExtension || /^(image|imagen|captura|screenshot)$/i.test(sinExtension);
  const creado = new Date().toISOString();
  const campos = {
    id, tipo: real.tipo,
    titulo: textoCorto(titulo, 200) || (generico ? `${real.tipo === 'pdf' ? 'PDF' : 'Imagen'} del ${creado.slice(0, 10)}` : sinExtension),
    archivo: `${real.tipo === 'pdf' ? 'archivos' : 'imagenes'}/${archivo}`, hash, padres, metacampos: {}, creado,
  };
  return { campos, bloques: {}, sueltas: [], cuerpo: `![[${archivo}]]`, archivoMd: `${nombreSeguro(campos.titulo)} (${id.slice(-6)}).md` };
}

// ---------- Enlaces rotos y copia del texto (G-30, ADR 0024) ----------

// La revisión guardada en el link, tal como se entiende: { fecha, roto, motivo } o null (el archivo se puede editar a mano).
function enlaceRevisadoDe(c) {
  const e = c.enlace_revisado;
  if (!e || typeof e !== 'object' || typeof e.fecha !== 'string' || typeof e.roto !== 'boolean') return null;
  return { fecha: e.fecha, roto: e.roto, motivo: e.roto && typeof e.motivo === 'string' ? e.motivo : null };
}
function copiaPaginaDe(c) {
  const x = c.copia_pagina;
  return x && typeof x === 'object' && typeof x.texto === 'string' && typeof x.fecha === 'string' ? { fecha: x.fecha, url: typeof x.url === 'string' ? x.url : null, texto: x.texto } : null;
}

const revision = { enCurso: false, hechos: 0, total: 0, rotos: null, revisados: null, omitidos: null, terminada: null, error: null };

// Revisa todos los links en segundo plano, fuera de la cola (espera a internet), y al final escribe las marcas en una
// operación anotada, sin tocar la fecha de modificación. Lo marcado se anota como cambio para que la página lo vea.
function iniciarRevision() {
  if (revision.enCurso) throw new Rechazo('Ya hay una revisión de enlaces en curso.', 409);
  const links = [...indice.values()].filter((r) => r.campos.tipo === 'link' && typeof r.campos.url === 'string' && !r.campos.adjunto)
    .map((r) => ({ id: r.campos.id, url: r.campos.url }));
  Object.assign(revision, { enCurso: true, hechos: 0, total: links.length, rotos: null, revisados: null, omitidos: null, error: null });
  (async () => {
    const resultados = await revisarTodos(links, { comprobar, porSitio: links.length > 20 ? 300 : 0, alAvanzar: (n) => { revision.hechos = n; } });
    const fecha = new Date().toISOString().slice(0, 10);
    await encolar(async () => {
      const planes = [];
      let rotos = 0, omitidos = 0;
      for (const { id, url } of links) {
        const marca = marcaDeRevision(resultados.get(id), fecha);
        if (!marca) { omitidos++; continue; }
        if (marca.roto) rotos++;
        const r = indice.get(id);
        if (!r || r.campos.url !== url) continue; // se eliminó o cambió de dirección mientras se revisaba
        const c = copiaDe(r);
        c.campos.enlace_revisado = marca;
        planes.push(c);
      }
      if (planes.length) {
        await enOperacion({ tipo: 'enlaces', descripcion: `Revisar ${planes.length} enlaces` }, planes.map((c) => ({ escribir: enRecursos(c) })), async () => {
          for (const c of planes) { await guardar(c, DIR_RECURSOS, { tocar: false }); indice.set(c.campos.id, c); }
        }, { historial: false });
        anotarPorFuera(new Set(planes.map((c) => c.campos.id)));
      }
      Object.assign(revision, { rotos, revisados: links.length - omitidos, omitidos, terminada: new Date().toISOString() });
    });
  })().catch((e) => { revision.error = String(e.message).slice(0, 200); console.error('La revisión de enlaces falló:', e); })
    .finally(() => { revision.enCurso = false; });
  return { total: links.length };
}

// «Guardar copia del texto»: se pide la página fuera de la cola y se guarda dentro, en una operación que se deshace.
async function guardarCopia(id) {
  const r = indice.get(id);
  if (!r) throw new Rechazo('Ese recurso no existe.', 404);
  if (r.campos.tipo !== 'link' || typeof r.campos.url !== 'string') throw new Rechazo('Solo un link tiene una página de la que guardar el texto.');
  const url = r.campos.url;
  let texto;
  try { ({ texto } = await traerCopia(url)); } catch (e) { throw new Rechazo(`No se guardó la copia: ${e.message}.`, 502); }
  return encolar(async () => {
    const actual = indice.get(id);
    if (!actual) throw new Rechazo('Ese recurso se eliminó mientras se traía la página.', 409);
    const c = copiaDe(actual);
    c.campos.copia_pagina = { fecha: new Date().toISOString(), url, texto: String(texto).slice(0, MAX_TEXTO + 200) };
    const operacion = await enOperacion({ tipo: 'editar', descripcion: `Guardar la copia del texto de ${titulado(actual)}` }, [{ escribir: enRecursos(c) }], async () => {
      await guardar(c);
      indice.set(id, c);
    });
    return { id, operacion };
  });
}

// ---------- Carpeta de entrada (G-23, ADR 0023) ----------

// Lo que se suelta en <datos>/entrada/ llega a la Bandeja: imágenes y PDF como al subirlos, .md y .txt como notas.
// El original pasa a <datos>/_entrada-procesada/: sale de la entrada y no se pierde. Lo que no se admite se queda, con
// su motivo, que la página muestra.
const ENTRADA_TEXTO = new Set(['.md', '.txt']);
const rechazadosEntrada = new Map(); // nombre del archivo en la entrada → motivo
const seIgnora = (nombre) => /^[.~]|\.(tmp|part|crdownload|download)$/i.test(nombre) || nombre === 'desktop.ini' || nombre === 'Thumbs.db';

// Un nombre libre en _entrada-procesada: «nombre», o «nombre (2)» si ya hay uno.
async function destinoProcesado(nombre) {
  await mkdir(DIR_PROCESADA, { recursive: true });
  const ext = path.extname(nombre);
  let hasta = path.join(DIR_PROCESADA, nombre);
  for (let n = 2; await existe(hasta); n++) hasta = path.join(DIR_PROCESADA, `${path.basename(nombre, ext)} (${n})${ext}`);
  return hasta;
}

// Trae un archivo de la entrada. Devuelve 'traido', 'rechazado', 'esperar' (se está copiando o está bloqueado) o null
// (ya no está, es una carpeta o se ignora). Corre en la cola de escrituras.
async function traerDeEntrada(nombre) {
  const desde = path.join(DIR_ENTRADA, nombre);
  if (seIgnora(nombre)) return null;
  let st;
  try { st = await stat(desde); } catch { rechazadosEntrada.delete(nombre); return null; }
  if (!st.isFile()) return null;
  const rechazar = (motivo) => { rechazadosEntrada.set(nombre, motivo); return 'rechazado'; };
  if (st.size > MAX_SUBIDA) return rechazar('pesa más de 20 MB');
  if (st.size === 0) return 'esperar'; // recién creado: todavía se está copiando
  // Un archivo que todavía crece (se está copiando) se deja para la próxima pasada.
  await new Promise((r) => setTimeout(r, 300));
  const st2 = await stat(desde).catch(() => null);
  if (!st2) return null;
  if (st2.size !== st.size || st2.mtimeMs !== st.mtimeMs) return 'esperar';
  let bytes;
  try { bytes = await readFile(desde); } catch (e) { if (['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) return 'esperar'; throw e; }
  const ext = path.extname(nombre).toLowerCase();
  let r;
  if (ENTRADA_TEXTO.has(ext)) {
    const texto = bytes.toString('utf8');
    if (texto.includes('�')) return rechazar('no es texto en UTF-8');
    const id = idNuevo();
    const titulo = textoCorto(path.basename(nombre, path.extname(nombre)), 200) || 'Nota de la carpeta de entrada';
    r = { campos: { id, tipo: 'nota', titulo, padres: [], metacampos: {}, creado: new Date().toISOString() }, bloques: {}, sueltas: [],
      cuerpo: texto.replace(/^﻿/, ''), archivoMd: `${nombreSeguro(titulo)} (${id.slice(-6)}).md` };
  } else {
    if (!tipoReal(bytes)) return rechazar('no es una imagen (PNG, JPG, GIF, WebP, BMP), un PDF ni un apunte .md o .txt');
    r = await prepararSubida(bytes, { nombre });
  }
  const hasta = await destinoProcesado(nombre);
  await enOperacion({ tipo: 'entrada', descripcion: `Traer «${nombre}» de la carpeta de entrada` }, [{ escribir: enRecursos(r) }, { desde, hasta }], async () => {
    await guardar(r);
    indice.set(r.campos.id, r);
    await mover(desde, hasta);
  }, { historial: false }); // deshacerlo lo devolvería a la entrada, y se traería otra vez: se elimina como cualquier recurso
  rechazadosEntrada.delete(nombre);
  anotarPorFuera(new Set([r.campos.id])); // la página lo ve sin recargar (G-24)
  return 'traido';
}

// Revisa la entrada completa o los nombres dados. Lo que se está copiando se vuelve a intentar.
async function revisarEntrada(nombres = null) {
  await mkdir(DIR_ENTRADA, { recursive: true });
  const enCarpeta = await readdir(DIR_ENTRADA).catch(() => []);
  for (const n of [...rechazadosEntrada.keys()]) if (!enCarpeta.includes(n)) rechazadosEntrada.delete(n);
  const pendientes = [];
  for (const nombre of nombres ?? enCarpeta) {
    if (await traerDeEntrada(nombre).catch((e) => { console.error(`No se pudo traer «${nombre}» de la carpeta de entrada:`, e.message); rechazadosEntrada.set(nombre, `no se pudo leer (${e.message})`); return 'rechazado'; }) === 'esperar') pendientes.push(nombre);
  }
  return pendientes;
}

const estadoEntrada = () => ({ carpeta: rutaVisible(DIR_ENTRADA), procesada: rutaVisible(DIR_PROCESADA),
  rechazados: [...rechazadosEntrada].map(([nombre, motivo]) => ({ nombre, motivo })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) });

// ---------- Papelera ----------

// Dónde queda un archivo en la papelera: su nombre, o «nombre (2)» si ya hay uno igual o si otro de la misma operación
// lo tomó. Se elige antes de mover nada, para anotar la operación completa (G-05).
async function destinoEnPapelera(nombre, sub, reservados) {
  const dir = path.join(DIR_PAPELERA, sub);
  const ext = path.extname(nombre);
  let hasta = path.join(dir, nombre);
  for (let n = 2; reservados.has(hasta) || await existe(hasta); n++) hasta = path.join(dir, `${path.basename(nombre, ext)} (${n})${ext}`);
  reservados.add(hasta);
  return hasta;
}

// Solo imágenes y archivos dentro de sus carpetas: el campo «archivo» puede venir editado a mano.
function rutaDeAdjunto(archivo) {
  const m = typeof archivo === 'string' && archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/);
  return m && m[2] !== '.' && m[2] !== '..' ? { dir: path.join(DATOS, m[1]), nombre: m[2], sub: m[1] } : null;
}

// Reescribe los recursos de «planes» y manda a la papelera los de «fuera», con sus imágenes o archivos sin otro uso.
// Todo queda anotado antes de empezar: si falla o se corta a mitad, se revierte (G-05), y después se deshace desde el
// historial aunque el servidor se haya reiniciado (G-06). Devuelve el id de la operación.
async function retirar(fuera, planes, meta) {
  const enUso = new Set([...indice.values()].filter((r) => !fuera.has(r.campos.id)).map((r) => r.campos.archivo));
  const reservados = new Set();
  const movimientos = [];
  for (const id of fuera) {
    const r = indice.get(id);
    movimientos.push({ desde: enRecursos(r), hasta: await destinoEnPapelera(r.archivoMd, '', reservados) });
    const adjunto = rutaDeAdjunto(r.campos.archivo);
    if (!adjunto || enUso.has(r.campos.archivo)) continue;
    enUso.add(r.campos.archivo); // dos eliminados que comparten archivo: se mueve una sola vez
    const original = path.join(adjunto.dir, adjunto.nombre);
    if (await existe(original)) movimientos.push({ desde: original, hasta: await destinoEnPapelera(adjunto.nombre, adjunto.sub, reservados) });
  }
  return enOperacion(meta, [...planes.map((c) => ({ escribir: enRecursos(c) })), ...movimientos], async () => {
    for (const c of planes) { await guardar(c); indice.set(c.campos.id, c); }
    for (const m of movimientos) await mover(m.desde, m.hasta);
    for (const id of fuera) indice.delete(id);
  });
}

// G-32 (ADR 0022): lo que se va a la papelera anota en su propio archivo, antes de moverlo, qué colgaba de él y cómo
// quedaron los padres de cada uno («antes» y «despues»). Al restaurarlo, con eso vuelven a colgar de él.
// Devuelve las copias que hay que escribir antes de moverlas, junto a los demás planes.
function anotarAnidados(fuera, planes) {
  const anotados = [];
  for (const id of fuera) {
    const contenia = planes.filter((c) => (indice.get(c.campos.id)?.campos.padres ?? []).includes(id))
      .map((c) => ({ id: c.campos.id, antes: [...(indice.get(c.campos.id).campos.padres ?? [])], despues: [...c.campos.padres] }));
    if (!contenia.length) continue;
    const r = copiaDe(indice.get(id));
    r.campos.contenia = contenia;
    anotados.push(r);
  }
  return anotados;
}

// Lo anotado por anotarAnidados, sin lo que vino mal formado (el archivo se puede editar a mano).
const anidadosDe = (campos) => (Array.isArray(campos.contenia) ? campos.contenia : []).filter((x) => x && typeof x.id === 'string'
  && Array.isArray(x.antes) && Array.isArray(x.despues) && [...x.antes, ...x.despues].every((p) => typeof p === 'string'));

async function eliminar(ids, hijos) {
  if (!Array.isArray(ids) || !ids.length || ids.some((x) => typeof x !== 'string')) throw new Rechazo('Se esperaba { ids } con al menos un recurso.');
  const fuera = new Set(ids);
  for (const id of fuera) if (!indice.has(id)) throw new Rechazo(`No se eliminó nada: el recurso ${id} no existe.`, 404);
  const afectados = [...indice.values()].filter((r) => !fuera.has(r.campos.id) && (r.campos.padres ?? []).some((p) => fuera.has(p)));
  if (afectados.length && hijos !== 'subir' && hijos !== 'bandeja') {
    throw new Rechazo('No se eliminó nada: hay recursos anidados en lo que se va a eliminar. Indica si suben al padre del eliminado o quedan sin ese padre.', 409);
  }
  // Padres del eliminado que siguen existiendo; si un padre también se elimina, se sigue subiendo.
  const queQuedan = (id, vistos) => (indice.get(id)?.campos.padres ?? []).flatMap((p) => {
    if (!fuera.has(p)) return [p];
    if (vistos.has(p)) return [];
    vistos.add(p);
    return queQuedan(p, vistos);
  });
  const planes = afectados.map((r) => {
    const c = copiaDe(r);
    const padres = r.campos.padres.flatMap((p) => (!fuera.has(p) ? [p] : hijos === 'subir' ? queQuedan(p, new Set([p])) : []));
    fijarPadres(c, [...new Set(padres)].filter((p) => p !== r.campos.id));
    return c;
  });
  const descripcion = fuera.size === 1 ? `Eliminar ${titulado(indice.get(ids[0]))}` : `Eliminar ${fuera.size} recursos`;
  const lote = await retirar(fuera, [...planes, ...anotarAnidados(fuera, planes)], { tipo: 'eliminar', descripcion });
  return { lote, eliminados: [...fuera], reubicados: planes.length };
}

async function unirTemas(origen, destino) {
  if (typeof origen !== 'string' || typeof destino !== 'string') throw new Rechazo('Se esperaba { origen, destino }.');
  if (!indice.has(origen) || !indice.has(destino)) throw new Rechazo('Uno de los dos temas no existe.', 404);
  if (origen === destino) throw new Rechazo('No se puede unir un tema consigo mismo.');
  validarPadres(origen, [destino]); // si el destino cuelga del origen, unirlos formaría un ciclo
  const planes = [...indice.values()].filter((r) => r.campos.id !== destino && (r.campos.padres ?? []).includes(origen)).map((r) => {
    const c = copiaDe(r);
    fijarPadres(c, [...new Set(r.campos.padres.map((p) => (p === origen ? destino : p)))]);
    return c;
  });
  const lote = await retirar(new Set([origen]), [...planes, ...anotarAnidados(new Set([origen]), planes)], { tipo: 'unir', descripcion: `Unir ${titulado(indice.get(origen))} con ${titulado(indice.get(destino))}` });
  return { lote, movidos: planes.length };
}

// ---------- Pantalla de la papelera ----------

async function leerPapelera() {
  let nombres;
  try { nombres = await readdir(DIR_PAPELERA); } catch { return []; }
  const entradas = [];
  for (const archivo of nombres.filter((f) => f.endsWith('.md')).sort((a, b) => a.localeCompare(b, 'es'))) {
    const r = leerRecurso(await readFile(path.join(DIR_PAPELERA, archivo), 'utf8'));
    entradas.push({ archivo, recurso: r });
  }
  return entradas;
}

// Valida la lista completa antes de tocar nada: nombres simples de .md que estén en la papelera.
async function elegidosDePapelera(archivos) {
  if (!Array.isArray(archivos) || !archivos.length || archivos.some((a) => typeof a !== 'string')) throw new Rechazo('Se esperaba { archivos } con al menos una entrada de la papelera.');
  const todas = await leerPapelera();
  const porNombre = new Map(todas.map((e) => [e.archivo, e]));
  const elegidos = [...new Set(archivos)].map((a) => {
    if (!porNombre.has(a)) throw new Rechazo(`No se hizo nada: «${a}» no está en la papelera.`, 404);
    return porNombre.get(a);
  });
  return { elegidos, todas };
}

// Una entrada completa, para verla antes de restaurarla o borrarla (C-08). El adjunto se sirve desde la papelera
// si se fue con el recurso, o desde su carpeta si otro recurso vivo lo sigue usando.
async function entradaDePapelera(archivo) {
  const { elegidos: [{ recurso }] } = await elegidosDePapelera([archivo]);
  const adjunto = rutaDeAdjunto(recurso.campos.archivo);
  let rutaAdjunto = null;
  if (adjunto && await existe(path.join(DIR_PAPELERA, adjunto.sub, adjunto.nombre))) rutaAdjunto = `/papelera/${adjunto.sub}/${encodeURIComponent(adjunto.nombre)}`;
  else if (adjunto && await existe(path.join(adjunto.dir, adjunto.nombre))) rutaAdjunto = `/${adjunto.sub}/${encodeURIComponent(adjunto.nombre)}`;
  // G-32: lo que colgaba de él al eliminarlo y sigue existiendo, que vuelve a colgar al restaurarlo.
  const contenia = anidadosDe(recurso.campos).map((x) => x.id).filter((id) => indice.has(id));
  return { ...resumen(recurso), cuerpo: recurso.cuerpo, archivoMd: archivo, rutaAdjunto, contenia };
}

// El adjunto de una entrada, si también está en la papelera.
async function adjuntoEnPapelera(recurso) {
  const adjunto = rutaDeAdjunto(recurso.campos.archivo);
  if (!adjunto) return null;
  const enPapelera = path.join(DIR_PAPELERA, adjunto.sub, adjunto.nombre);
  return (await existe(enPapelera)) ? { ...adjunto, enPapelera } : null;
}

async function restaurarDePapelera(archivos) {
  const { elegidos } = await elegidosDePapelera(archivos);
  const ids = new Set();
  for (const { archivo, recurso } of elegidos) {
    const id = recurso.campos.id;
    if (typeof id !== 'string') throw new Rechazo(`No se restauró nada: «${archivo}» no tiene id.`, 409);
    if (indice.has(id) || ids.has(id)) throw new Rechazo(`No se restauró nada: ya existe un recurso con el id de «${archivo}».`, 409);
    if (await existe(path.join(DIR_RECURSOS, archivo))) throw new Rechazo(`No se restauró nada: ya existe datos/recursos/${archivo}.`, 409);
    ids.add(id);
  }
  // Se planea todo antes de mover (G-05). Los padres que ya no existen no vuelven como referencia colgando: se quitan en
  // la papelera, antes de mover el archivo, para que la anotación pueda devolverlo tal como estaba.
  const pasos = [], acciones = [], vueltos = [], adjuntosQueVuelven = new Set();
  const anotados = new Map(); // id del restaurado → lo que colgaba de él al eliminarlo (G-32)
  for (const { archivo, recurso } of elegidos) {
    const r = { ...recurso, campos: structuredClone(recurso.campos), archivoMd: archivo };
    const antes = Array.isArray(r.campos.padres) ? r.campos.padres : [];
    const padres = antes.filter((p) => typeof p === 'string' && (indice.has(p) || ids.has(p)) && p !== r.campos.id);
    if ('contenia' in r.campos) { anotados.set(r.campos.id, anidadosDe(r.campos)); delete r.campos.contenia; } // ya cumplió: no vuelve con él
    r.campos.padres = padres;
    vueltos.push({ r, archivo, recurso, antes });
  }
  // G-32: lo que colgaba de los restaurados vuelve a colgar de ellos; a lo que vuelve en esta misma tanda se le cambian
  // los padres en su copia, antes de armar los pasos.
  const reanidados = planReanidar(anotados, new Map(vueltos.map(({ r }) => [r.campos.id, r])));
  for (const { r, archivo, recurso, antes } of vueltos) {
    const mismos = antes.length === r.campos.padres.length && antes.every((p, i) => p === r.campos.padres[i]);
    if (!mismos || 'contenia' in recurso.campos) {
      pasos.push({ escribir: path.join(DIR_PAPELERA, archivo) });
      acciones.push(() => guardar(r, DIR_PAPELERA));
    }
    const adjunto = await adjuntoEnPapelera(recurso);
    const destinoAdjunto = adjunto ? path.join(adjunto.dir, adjunto.nombre) : null;
    if (adjunto && !adjuntosQueVuelven.has(destinoAdjunto) && !(await existe(destinoAdjunto))) {
      adjuntosQueVuelven.add(destinoAdjunto);
      pasos.push({ desde: adjunto.enPapelera, hasta: destinoAdjunto });
      acciones.push(() => mover(adjunto.enPapelera, destinoAdjunto));
    }
    pasos.push({ desde: path.join(DIR_PAPELERA, archivo), hasta: path.join(DIR_RECURSOS, archivo) });
    acciones.push(() => mover(path.join(DIR_PAPELERA, archivo), path.join(DIR_RECURSOS, archivo)));
  }
  for (const c of reanidados.cambios) {
    pasos.push({ escribir: enRecursos(c) });
    acciones.push(async () => { await guardar(c); indice.set(c.campos.id, c); });
  }
  const descripcion = vueltos.length === 1 ? `Restaurar ${titulado(vueltos[0].r)} de la papelera` : `Restaurar ${vueltos.length} recursos de la papelera`;
  await enOperacion({ tipo: 'restaurar', descripcion }, pasos, async () => {
    for (const hacer of acciones) await hacer();
    for (const { r } of vueltos) indice.set(r.campos.id, r);
  });
  return { restaurados: vueltos.map(({ r }) => r.campos.id), reanidados: reanidados.cuantos };
}

// G-32: cómo quedan los padres de lo que colgaba de los restaurados: los que siguen existiendo y los que vuelven en la
// misma restauración (a estos se les cambia la copia que se va a mover, en «vuelven»).
// - Si sus padres siguen como los dejó la eliminación, vuelven a ser los de antes (sin los que ya no existen).
// - Si cambiaron después (se movió a otro tema), se conservan y se agrega el restaurado.
// Un restaurado que quedaría como descendiente de su propio anidado no se agrega: formaría un ciclo.
// Devuelve { cambios: copias de los que existen, para escribir; cuantos: cuántos recursos vuelven a colgar }.
function planReanidar(anotados, vuelven) {
  const existe = (id) => indice.has(id) || vuelven.has(id);
  const actualDe = (id) => vuelven.get(id) ?? indice.get(id);
  const porHijo = new Map(); // id del anidado → { base, suyos: ids de los restaurados que lo contenían }
  for (const [padre, lista] of anotados) {
    for (const x of lista) {
      const hijo = actualDe(x.id);
      if (!hijo) continue;
      const actuales = hijo.campos.padres ?? [];
      const igual = actuales.length === x.despues.length && actuales.every((p) => x.despues.includes(p));
      if (!porHijo.has(x.id)) porHijo.set(x.id, { base: igual ? x.antes : actuales, suyos: [] });
      porHijo.get(x.id).suyos.push(padre);
    }
  }
  // Padres de un id con lo que ya se decidió: lo que vuelve trae los suyos; lo que se reanida, los planeados.
  const planeados = new Map();
  const padresDe = (id) => planeados.get(id) ?? vuelven.get(id)?.campos.padres ?? indice.get(id)?.campos.padres ?? [];
  const desciendeDe = (desde, meta) => { // ¿«meta» es ancestro de «desde»?
    const vistos = new Set(), pila = [desde];
    while (pila.length) { const a = pila.pop(); if (a === meta) return true; if (vistos.has(a)) continue; vistos.add(a); pila.push(...padresDe(a)); }
    return false;
  };
  const cambios = [];
  let cuantos = 0;
  for (const [id, { base, suyos }] of porHijo) {
    const padres = [...new Set([...base, ...suyos])].filter((p) => p !== id && existe(p) && !(suyos.includes(p) && desciendeDe(p, id)));
    const actuales = actualDe(id).campos.padres ?? [];
    if (padres.length === actuales.length && padres.every((p, i) => p === actuales[i])) continue;
    cuantos++;
    planeados.set(id, padres);
    if (vuelven.has(id)) { vuelven.get(id).campos.padres = padres; continue; }
    const c = copiaDe(indice.get(id));
    c.campos.padres = padres;
    cambios.push(c);
  }
  return { cambios, cuantos };
}

// Único borrado definitivo de la aplicación: solo sobre lo que ya está en la papelera.
async function borrarDePapelera(archivos) {
  const { elegidos, todas } = await elegidosDePapelera(archivos);
  const fuera = new Set(elegidos.map((e) => e.archivo));
  const adjuntosQueQuedan = new Set(todas.filter((e) => !fuera.has(e.archivo)).map((e) => e.recurso.campos.archivo));
  const borrados = new Set();
  for (const { archivo, recurso } of elegidos) {
    const adjunto = adjuntosQueQuedan.has(recurso.campos.archivo) ? null : await adjuntoEnPapelera(recurso);
    await unlink(path.join(DIR_PAPELERA, archivo));
    borrados.add(path.join(DIR_PAPELERA, archivo));
    if (adjunto && !borrados.has(adjunto.enPapelera)) { await unlink(adjunto.enPapelera); borrados.add(adjunto.enPapelera); }
  }
  // Una eliminación cuyo archivo ya no está en la papelera deja de poder deshacerse: el historial lo comprueba al pedirlo.
  // Mientras estaba en la papelera, una relación hacia lo eliminado solo se ocultaba (puede volver al restaurar).
  // Borrado del disco ya no vuelve: se quita de los recursos que lo nombraban, para no dejar ids sin destino (G-17).
  const ids = new Set(elegidos.map((e) => e.recurso.campos.id).filter((id) => typeof id === 'string' && !indice.has(id)));
  if (ids.size) {
    for (const [id, r] of indice) {
      const crudas = relacionesCrudas(r);
      if (!crudas.some((x) => x && ids.has(x.a))) continue;
      const c = copiaDe(r);
      c.campos.relaciones = crudas.filter((x) => !(x && ids.has(x.a)));
      await guardar(c);
      indice.set(id, c);
    }
  }
  return { borrados: fuera.size };
}

// ---------- HTTP ----------

const MIME = { '.pdf': 'application/pdf', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.svg': 'image/svg+xml' };

function json(res, estado, cuerpo) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(cuerpo));
}

async function leerCuerpo(req, maximo, mensaje) {
  let total = 0;
  const partes = [];
  // Si se pasa del límite se sigue leyendo sin guardar: cortar a mitad de envío impide que el navegador vea la respuesta.
  for await (const p of req) { total += p.length; if (total <= maximo) partes.push(p); }
  if (total > maximo) throw new Rechazo(mensaje, 413);
  return Buffer.concat(partes);
}

async function leerJson(req) {
  const cuerpo = await leerCuerpo(req, 2_000_000, 'La petición es demasiado grande: el límite es de 2 MB (unos dos millones de caracteres).');
  let datos;
  try { datos = JSON.parse(cuerpo.toString('utf8') || '{}'); } catch { throw new Rechazo('El cuerpo no es JSON válido.'); }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Rechazo('Se esperaba un objeto JSON.');
  return datos;
}

async function estatico(res, base, relativo) {
  // La barra invertida se rechaza en cualquier sistema: en Windows separa carpetas y en Linux (el contenedor, la CI) no,
  // y la misma dirección no debe dar 403 en uno y 404 en otro (G-03).
  if (relativo.includes('\\')) throw new Rechazo('Ruta no permitida.', 403);
  const ruta = path.resolve(base, relativo);
  if (ruta !== base && !ruta.startsWith(base + path.sep)) throw new Rechazo('Ruta no permitida.', 403);
  let contenido;
  try { contenido = await readFile(ruta); } catch { throw new Rechazo('No encontrado.', 404); }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(ruta).toLowerCase()] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    // frame-ancestors 'self': la propia página puede mostrar un PDF incrustado; una página ajena no puede enmarcar nada.
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'",
  });
  res.end(contenido);
}

async function atender(req, res) {
  const anfitriones = new Set([`127.0.0.1:${PUERTO}`, `localhost:${PUERTO}`]);
  if (!anfitriones.has(req.headers.host ?? '')) throw new Rechazo('Anfitrión no permitido.', 403);
  const url = new URL(req.url, `http://${req.headers.host}`);
  let ruta;
  try { ruta = decodeURIComponent(url.pathname); } catch { throw new Rechazo('Ruta mal formada.'); }

  if (req.method !== 'GET') {
    // Una página ajena no puede enviar esta cabecera sin permiso del servidor, y no se lo damos.
    if (req.headers['x-telarana'] !== '1') throw new Rechazo('Petición no permitida.', 403);
    const origen = req.headers.origin;
    if (origen && !anfitriones.has(origen.replace(/^https?:\/\//, ''))) throw new Rechazo('Origen no permitido.', 403);
  }

  if (ruta === '/api/recursos' && req.method === 'GET') return json(res, 200, [...indice.values()].map(resumen));
  if (ruta === '/api/recursos' && req.method === 'POST') {
    const datos = await leerJson(req);
    const r = await crear(datos);
    // Crear una consecuencia o una subdecisión también cambia la etapa de la que sale: se devuelve para que la interfaz no tenga que recargar.
    const origen = typeof datos.desde === 'string' && ['consecuencia', 'decision'].includes(r.campos.tipo) ? { origen: resumen(indice.get(datos.desde)) } : {};
    return json(res, 201, { ...resumen(r), cuerpo: r.cuerpo, ...origen });
  }
  if (ruta === '/api/esquema' && req.method === 'GET') return json(res, 200, esquema);
  if (ruta === '/api/metacampos/tipo' && req.method === 'POST') return json(res, 200, { tipos: await fijarTipo(await leerJson(req)) });
  if (ruta === '/api/vistas' && req.method === 'POST') return json(res, 201, await crearVista(await leerJson(req)));
  if (ruta === '/api/vistas/eliminar' && req.method === 'POST') {
    const { id } = await leerJson(req);
    await eliminarVista(id);
    return json(res, 200, { eliminada: id });
  }
  const deVista = ruta.match(/^\/api\/vistas\/([^/]+)$/);
  if (deVista && req.method === 'PATCH') return json(res, 200, await cambiarVista(deVista[1], await leerJson(req)));
  if (ruta === '/api/relaciones' && req.method === 'POST') return json(res, 200, await relacionar(await leerJson(req)));
  const deFuturos = { '/api/futuros/descartar': descartar, '/api/futuros/reabrir': reabrir, '/api/futuros/elegir': elegir, '/api/futuros/quitar-eleccion': quitarEleccion };
  if (Object.hasOwn(deFuturos, ruta) && req.method === 'POST') return json(res, 200, await deFuturos[ruta](await leerJson(req)));
  if (ruta === '/api/relaciones/quitar' && req.method === 'POST') return json(res, 200, await quitarRelacion(await leerJson(req)));
  if (ruta === '/api/cambios' && req.method === 'GET') {
    if (url.searchParams.get('revisar') === '1') await alConsultarCambios(); // G-45: la página volvió, se barre antes de responder
    // G-55.4: el estado del respaldo viaja con cada consulta, así una falla de la revisión de cada hora se avisa con la
    // página abierta.
    return json(res, 200, { ...cambiosDesde(url.searchParams.get('desde')), respaldo: respaldoAuto });
  }
  if (ruta === '/api/entrada' && req.method === 'GET') return json(res, 200, estadoEntrada());
  if (ruta === '/api/semantica' && req.method === 'GET') return json(res, 200, semantica ? semantica.informe() : { activa: false, modelo: comoEncender?.modelo ?? MODELO });
  if (ruta === '/api/semantica' && req.method === 'POST') return json(res, 200, await encenderSemantica((await leerJson(req)).activa));
  if (ruta === '/api/semantica/buscar' && req.method === 'GET') {
    if (!semantica) throw new Rechazo('La búsqueda por significado está apagada: enciéndela en «Ajustes».', 404);
    return json(res, 200, await semantica.buscar(url.searchParams.get('q')));
  }
  if (ruta === '/api/enlaces/revisar' && req.method === 'POST') return json(res, 202, iniciarRevision());
  if (ruta === '/api/enlaces/revision' && req.method === 'GET') return json(res, 200, revision);
  const deCopia = ruta.match(/^\/api\/recursos\/([^/]+)\/copia$/);
  if (deCopia && req.method === 'POST') {
    const { operacion } = await guardarCopia(deCopia[1]);
    const actual = indice.get(deCopia[1]);
    return json(res, 200, { ...resumen(actual), cuerpo: actual.cuerpo, archivoMd: actual.archivoMd, ruta: rutaMd(actual), porFuera: porFuera.get(deCopia[1]) ?? 0, copiaPagina: copiaPaginaDe(actual.campos), operacion });
  }
  if (ruta === '/api/recargar' && req.method === 'POST') {
    // Para cuando la vigilancia falla (G-24.3): lo que encuentre cambiado se anota, así otras pestañas también se enteran.
    await sincronizar();
    const omitidos = await cargar(); // vuelve a leer datos/recursos, por si los archivos cambiaron por fuera de la aplicación
    return json(res, 200, { recursos: indice.size, omitidos });
  }
  if (ruta === '/api/anidar' && req.method === 'POST') {
    // Con «quitar» es un movimiento: se deja de colgar de ese tema y se pasa a colgar de «padre». «quitar» puede ser una
    // lista: la lista de un tema muestra también lo de sus subtemas, y moverlo es sacarlo del tema y de esos subtemas.
    const { ids, padre, quitar } = await leerJson(req);
    const listaDeIds = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
    if (!Array.isArray(ids) || typeof padre !== 'string' || (quitar !== undefined && typeof quitar !== 'string' && !listaDeIds(quitar))) throw new Rechazo('Se esperaba { ids, padre }.');
    const sacar = new Set([quitar ?? []].flat());
    const planes = [...new Set(ids)].map((id) => {
      const r = indice.get(id);
      if (!r) throw new Rechazo(`El recurso ${id} no existe.`, 404);
      const c = copiaDe(r);
      fijarPadres(c, validarPadres(id, [...(r.campos.padres ?? []).filter((p) => !sacar.has(p)), padre]));
      return c;
    });
    // Se valida todo antes de escribir, y se anota (G-05): si se corta a mitad, al arrancar se revierte.
    const quien = planes.length === 1 ? titulado(planes[0]) : `${planes.length} recursos`;
    const operacion = await enOperacion({ tipo: sacar.size ? 'mover' : 'anidar', descripcion: `${sacar.size ? 'Mover' : 'Agregar'} ${quien} a ${titulado(indice.get(padre))}` },
      planes.map((c) => ({ escribir: enRecursos(c) })), async () => { for (const c of planes) { await guardar(c); indice.set(c.campos.id, c); } });
    return json(res, 200, { recursos: planes.map(resumen), operacion });
  }
  if (ruta === '/api/eliminar' && req.method === 'POST') {
    const { ids, hijos } = await leerJson(req);
    return json(res, 200, await eliminar(ids, hijos));
  }
  // «Deshacer» (G-06): «lote» es el id de la operación en el historial; /api/restaurar es el nombre de antes.
  if ((ruta === '/api/restaurar' || ruta === '/api/deshacer') && req.method === 'POST') {
    const { lote, id } = await leerJson(req);
    return json(res, 200, await deshacerOperacion(lote ?? id));
  }
  if (ruta === '/api/operaciones' && req.method === 'GET') return json(res, 200, await listarOperaciones());
  if (ruta === '/api/repaso' && req.method === 'POST') return json(res, 200, await repasar(await leerJson(req)));
  if (ruta === '/api/papelera' && req.method === 'GET') {
    return json(res, 200, (await leerPapelera()).map(({ archivo, recurso: { campos: c } }) => ({
      archivo, tipo: typeof c.tipo === 'string' ? c.tipo : '', titulo: typeof c.titulo === 'string' && c.titulo ? c.titulo : archivo.replace(/\.md$/, ''),
      url: typeof c.url === 'string' ? c.url : null, conAdjunto: Boolean(rutaDeAdjunto(c.archivo)),
    })));
  }
  const deLaPapelera = ruta.match(/^\/api\/papelera\/([^/\\]+\.md)$/);
  if (deLaPapelera && req.method === 'GET') return json(res, 200, await entradaDePapelera(deLaPapelera[1]));
  if (ruta === '/api/papelera/restaurar' && req.method === 'POST') {
    const { archivos } = await leerJson(req);
    return json(res, 200, await restaurarDePapelera(archivos));
  }
  if (ruta === '/api/papelera/borrar' && req.method === 'POST') {
    const { archivos } = await leerJson(req);
    return json(res, 200, await borrarDePapelera(archivos));
  }
  if (ruta === '/api/unir' && req.method === 'POST') {
    const { origen, destino } = await leerJson(req);
    return json(res, 200, await unirTemas(origen, destino));
  }
  if (ruta === '/api/subir' && req.method === 'POST') {
    const bytes = await leerCuerpo(req, MAX_SUBIDA, 'El archivo pesa más de 20 MB.');
    const r = await subir(bytes, { nombre: url.searchParams.get('nombre'), titulo: url.searchParams.get('titulo'), padre: url.searchParams.get('padre') });
    return json(res, 201, { ...resumen(r), cuerpo: r.cuerpo });
  }
  if (ruta === '/api/vista-previa' && req.method === 'POST') {
    // Única petición del servidor hacia internet: solo por una acción explícita en el formulario.
    const { url: direccion } = await leerJson(req);
    if (typeof direccion !== 'string' || !/^https?:\/\//i.test(direccion)) throw new Rechazo('La dirección debe empezar por http:// o https://');
    if (!esDireccionPublica(direccion) || exigeSesion(direccion)) return json(res, 200, { consultada: false, motivo: 'La dirección es interna o exige iniciar sesión: no se consultó.' });
    try { return json(res, 200, { consultada: true, vista: await obtenerVista(direccion) }); }
    catch (e) {
      // El nombre parecía público pero resolvió a una red interna (G-07): no se llegó a conectar.
      if (e.code === 'NO_PUBLICA') return json(res, 200, { consultada: false, motivo: 'La dirección apunta a una red interna: no se consultó.' });
      return json(res, 200, { consultada: true, error: e.name === 'TimeoutError' ? 'la página no respondió a tiempo' : String(e.message).slice(0, 120) }); }
  }
  // G-40: una decisión como Markdown, para descargar. Solo lee.
  const aExportar = ruta.match(/^\/api\/exportar\/([^/]+)$/);
  if (aExportar && req.method === 'GET') {
    const todos = new Map([...indice.values()].map((r) => [r.campos.id, { ...resumen(r), cuerpo: r.cuerpo }]));
    const texto = exportarDecision(aExportar[1], todos);
    if (texto === null) throw new Rechazo('Solo se puede exportar una decisión que exista.', 404);
    const nombre = `${nombreSeguro(todos.get(aExportar[1]).titulo || 'decision')}.md`;
    res.writeHead(200, {
      'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="${nombre.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
    });
    return res.end(texto);
  }
  const deBloque = ruta.match(/^\/api\/recursos\/([^/]+)\/bloque$/);
  if (deBloque && req.method === 'POST') {
    // Para incrustar un bloque hace falta que tenga id: se le agrega « ^id» en el recurso de origen, si no lo tenía.
    const r = indice.get(deBloque[1]);
    if (!r) throw new Rechazo('Ese recurso no existe.', 404);
    const { texto } = await leerJson(req);
    if (typeof texto !== 'string' || !texto.trim()) throw new Rechazo('Se esperaba { texto } con el bloque tal como está escrito.');
    const marcado = marcarBloque(r.cuerpo, texto, randomBytes(3).toString('hex'));
    if (!marcado) throw new Rechazo('Ese bloque ya no está en el recurso: vuelve a elegirlo.', 409);
    if (marcado.texto !== r.cuerpo) {
      const copia = { ...r, cuerpo: marcado.texto };
      await guardar(copia);
      indice.set(deBloque[1], copia);
    }
    return json(res, 200, { bloque: marcado.id });
  }
  const uno = ruta.match(/^\/api\/recursos\/([^/]+)$/);
  if (uno) {
    let r = indice.get(uno[1]);
    if (!r) throw new Rechazo('Ese recurso no existe.', 404);
    const completo = (x) => ({ ...resumen(x), cuerpo: x.cuerpo, archivoMd: x.archivoMd, ruta: rutaMd(x), porFuera: porFuera.get(x.campos.id) ?? 0, copiaPagina: copiaPaginaDe(x.campos) });
    if (req.method === 'GET') return json(res, 200, completo(r));
    if (req.method === 'PATCH') {
      const cambios = await leerJson(req);
      // G-24.2: primero se lee lo que otro programa haya guardado. Quien edita las notas manda «porFuera», la versión que
      // tenía al abrirlas: si el archivo cambió por fuera después, se rechaza con el texto nuevo en vez de pisarlo.
      await sincronizar([r.archivoMd]);
      r = indice.get(uno[1]);
      if (!r) throw new Rechazo('Ese recurso se eliminó por fuera de la aplicación.', 409, { conflicto: 'por_fuera', eliminado: true });
      if (typeof cambios.porFuera === 'number' && (porFuera.get(uno[1]) ?? 0) > cambios.porFuera) {
        throw new Rechazo(`${titulado(r)} cambió por fuera de la aplicación mientras lo editabas: no se guardó nada.`, 409,
          { conflicto: 'por_fuera', porFuera: porFuera.get(uno[1]), cuerpo: r.cuerpo });
      }
      const copia = { ...r, campos: structuredClone(r.campos), cuerpo: r.cuerpo };
      aplicarCambios(copia, cambios);
      // Cada edición queda en el historial para poder deshacerla (G-06). Si no cambió nada, no se escribe.
      let operacion = null;
      if (escribirRecurso(copia) !== escribirRecurso(r)) {
        const QUE = { titulo: 'el título', padres: 'los temas', metacampos: 'los metacampos', criterios: 'los criterios', cuerpo: 'las notas', revisar: 'la fecha de revisión' };
        const partes = Object.keys(QUE).filter((k) => k in cambios).map((k) => QUE[k]);
        operacion = await enOperacion({ tipo: 'editar', descripcion: `Cambiar ${enumerar(partes) || 'el recurso'} de ${titulado(r)}` },
          [{ escribir: enRecursos(r) }], async () => { await guardar(copia); indice.set(uno[1], copia); });
      }
      const actual = indice.get(uno[1]);
      return json(res, 200, { ...completo(actual), operacion });
    }
  }
  if (req.method !== 'GET') throw new Rechazo('No encontrado.', 404);
  if (ruta.startsWith('/imagenes/')) return estatico(res, DIR_IMAGENES, ruta.slice('/imagenes/'.length));
  if (ruta.startsWith('/archivos/')) return estatico(res, DIR_ARCHIVOS, ruta.slice('/archivos/'.length));
  // Solo las imágenes y los PDF de la papelera; sus .md se leen por la API.
  const adjuntoBorrado = ruta.match(/^\/papelera\/(imagenes|archivos)\/(.+)$/);
  if (adjuntoBorrado) return estatico(res, path.join(DIR_PAPELERA, adjuntoBorrado[1]), adjuntoBorrado[2]);
  // La ventana del marcador del navegador (G-22): solo muestra; guardar es un POST desde ella, como cualquier otro.
  if (ruta === '/capturar') return estatico(res, WEB, 'capturar.html');
  return estatico(res, WEB, ruta === '/' ? 'index.html' : ruta.slice(1));
}

// Arranca el servidor. Las pruebas pasan una carpeta temporal y puerto 0 (uno libre cualquiera).
// «fallarAlEscribir» es solo para las pruebas: simula un error al escribir o mover ese archivo (G-05.3).
// «enlaces» es solo para las pruebas: { comprobar, copia } reemplazan las consultas a internet de G-30.
// «semantica» enciende la búsqueda por significado (G-41) con { url, modelo, pedir, cada }; sin ella, manda TELARANA_SEMANTICA=1.
// G-45 (ADR 0029), las tres apagadas por defecto, para Docker: «escuchar» (TELARANA_ESCUCHAR) es la dirección donde se
// escucha; «sondeo» (TELARANA_SONDEO, en ms) revisa recursos/ y entrada/ cada tanto además de fs.watch, porque lo que
// se guarda desde Windows en una carpeta montada no avisa dentro del contenedor; «exigirDatos» (TELARANA_EXIGIR_DATOS=1)
// no arranca si la carpeta no tiene recursos/, para no abrir un vault vacío por una ruta mal escrita.
// «latido» y «sinAvisos» son solo para las pruebas: cada cuánto se renueva el cerrojo de la carpeta (cerrojo.mjs), y
// un fs.watch mudo, como el de una carpeta montada desde Windows.
// «respaldo» (G-55, ADR 0031) cambia el respaldo automático: { base, maximo, ahora, cada }. Sin él, la carpeta es la de
// TELARANA_RESPALDOS (o respaldos/), se guardan TELARANA_RESPALDOS_INTERFAZ (o 14), con el reloj real, y se revisa cada
// hora. Las pruebas pasan una carpeta temporal, un reloj propio y una revisión más seguida.
export async function iniciar({ datos, puerto, vistaPrevia, fallarAlEscribir, enlaces, semantica: conSemantica, escuchar, sondeo, exigirDatos, latido, sinAvisos, respaldo } = {}) {
  configurar(datos ?? process.env.TELARANA_DATOS ?? path.join(RAIZ, 'datos'));
  const cadaSondeo = sondeo ?? sondeoDelEntorno();
  if ((exigirDatos ?? process.env.TELARANA_EXIGIR_DATOS === '1') && !await existe(DIR_RECURSOS)) {
    throw Object.assign(new Error(`La carpeta de datos ${DATOS} no tiene recursos/: revisa la ruta montada. No se arranca sobre una carpeta vacía.`), { code: 'ESINDATOS' });
  }
  // Un solo servidor por carpeta (G-45): se toma antes de recuperar operaciones a medias, que ya escribe.
  const cerrojo = await tomarCerrojo(DATOS, latido ? { latido } : {});
  try {
    return await arrancarServidor({ puerto, vistaPrevia, fallarAlEscribir, enlaces, conSemantica, escuchar, cadaSondeo, cerrojo, sinAvisos, respaldo });
  } catch (e) {
    await cerrojo.soltar();
    throw e;
  }
}

function sondeoDelEntorno() {
  const texto = process.env.TELARANA_SONDEO;
  if (texto === undefined || texto === '' || texto === '0') return 0;
  const n = Number(texto);
  if (Number.isInteger(n) && n >= 200) return n;
  console.error(`TELARANA_SONDEO=«${texto}» no es un número de milisegundos (200 o más): no se sondea.`);
  return 0;
}

async function arrancarServidor({ puerto, vistaPrevia, fallarAlEscribir, enlaces, conSemantica, escuchar, cadaSondeo, cerrojo, sinAvisos, respaldo }) {
  const vigilar = sinAvisos ? () => ({ on() {}, close() {} }) : watch;
  obtenerVista = vistaPrevia ?? obtenerVistaPrevia;
  comprobar = enlaces?.comprobar ?? comprobarEnlace;
  traerCopia = enlaces?.copia ?? copiaDeLaPagina;
  Object.assign(revision, { enCurso: false, hechos: 0, total: 0, rotos: null, revisados: null, omitidos: null, terminada: null, error: null });
  fallaSimulada = fallarAlEscribir ?? null;
  // Antes de leer nada: lo que quedó a medias si el servidor se cortó en mitad de una operación (G-05).
  recuperadas = await diario.recuperar([DIR_RECURSOS, DIR_PAPELERA, DATOS]);
  // G-55: con lo recuperado ya en su lugar y antes de aceptar escrituras, el respaldo del día, si toca. Si falla, se
  // dice en la consola y en la interfaz, y el servidor arranca igual.
  const comoRespaldar = { base: respaldo?.base ?? carpetaDeRespaldos(), maximo: respaldo?.maximo ?? maximoDelEntorno() };
  const reloj = respaldo?.ahora ?? (() => new Date());
  respaldoAuto = { ultimo: null, revisado: null, error: null, apagado: false, noBorrados: [] };
  // Devuelve el texto para la consola si hizo una copia; el del arranque lo escribe quien llama a iniciar().
  const respaldarSiToca = async () => {
    const ahora = reloj();
    try {
      const r = await respaldarInterfaz(DATOS, { ...comoRespaldar, ahora });
      respaldoAuto = { ultimo: r.ultimo ? { carpeta: r.ultimo.carpeta, fecha: r.ultimo.fecha } : null, revisado: ahora.toISOString(), error: null,
        apagado: r.motivo === 'apagado', noBorrados: r.noBorrados ?? [] };
      if (!r.hecho) return null;
      const borrados = r.borrados.length === 1 ? ' (se borró el más viejo de la interfaz)' : r.borrados.length ? ` (se borraron los ${r.borrados.length} más viejos de la interfaz)` : '';
      return `Respaldo automático: ${r.archivos} archivos en ${r.carpeta}${borrados}.`;
    } catch (e) {
      // El último respaldo bueno sigue siendo útil saberlo aunque esta copia falle (por ejemplo, la del arranque).
      const bueno = respaldoAuto.ultimo ?? (await respaldosDeInterfaz(comoRespaldar.base, DATOS).catch(() => [])).at(-1) ?? null;
      respaldoAuto = { ...respaldoAuto, ultimo: bueno ? { carpeta: bueno.carpeta, fecha: bueno.fecha } : null, revisado: ahora.toISOString(), error: { fecha: ahora.toISOString(), mensaje: e.message } };
      console.error(`${e.message}. El servidor sigue funcionando; se vuelve a intentar en la próxima revisión.`);
      return null;
    }
  };
  const respaldoDelArranque = await respaldarSiToca();
  rechazadosEntrada.clear();
  const omitidos = await cargar();
  version = olvidadoHasta = Date.now();
  registro = [];
  porFuera.clear();
  // Las escrituras van de a una: dos operaciones no se intercalan sobre los mismos archivos ni sobre su anotación.
  // «Traer datos de la página» espera a internet y no escribe, así que no hace esperar a las demás.
  let cola = Promise.resolve();
  const enCola = (tarea) => { const p = cola.then(tarea, tarea); cola = p.catch(() => {}); return p; };
  encolar = enCola;
  // G-55.2: mientras el servidor sigue abierto, se revisa cada hora si toca el respaldo del día. Va en la cola, así la
  // copia no se cruza con una escritura a mitad.
  let respaldando = null, cerradoRespaldo = false;
  const revisarRespaldo = setInterval(() => { if (!cerradoRespaldo && !respaldando) respaldando = enCola(async () => { if (cerradoRespaldo) return; const texto = await respaldarSiToca(); if (texto) console.log(texto); }).finally(() => { respaldando = null; }); }, respaldo?.cada ?? 60 * 60 * 1000);
  revisarRespaldo.unref();
  const pararRespaldo = async () => { cerradoRespaldo = true; clearInterval(revisarRespaldo); await respaldando; };
  // G-24: vigila recursos/ y, poco después del primer aviso del sistema, lee lo que cambió. Los temporales de las
  // escrituras atómicas (.tmp) se ignoran; sin nombre de archivo, se revisa la carpeta completa.
  let pendientes = new Set(), revisarTodo = false, espera = null, vigilante = null;
  const revisar = () => {
    espera = null;
    const nombres = revisarTodo ? null : [...pendientes];
    pendientes = new Set();
    revisarTodo = false;
    enCola(() => sincronizar(nombres)).catch((e) => console.error('No se pudieron leer los cambios hechos por fuera:', e.message));
  };
  try {
    vigilante = vigilar(DIR_RECURSOS, (_tipo, nombre) => {
      if (!nombre) revisarTodo = true;
      else if (String(nombre).endsWith('.md')) pendientes.add(String(nombre));
      else return;
      espera ??= setTimeout(revisar, 150);
    });
    vigilante.on('error', (e) => { vigila = false; console.error('Se dejó de vigilar la carpeta de recursos; usa «Recargar datos»:', e.message); });
    vigila = true;
  } catch (e) {
    vigila = false;
    console.error('No se pudo vigilar la carpeta de recursos; los cambios hechos por fuera se ven con «Recargar datos»:', e.message);
  }
  // G-23: la carpeta de entrada. Al arrancar se trae lo que haya; después, lo que avise el sistema. Lo que se está
  // copiando se vuelve a mirar al segundo.
  await mkdir(DIR_ENTRADA, { recursive: true });
  let enEntrada = new Set(), entradaCompleta = true, esperaEntrada = null, vigilanteEntrada = null, cerrado = false;
  const programarEntrada = (nombre, ms = 400) => {
    if (cerrado) return;
    if (nombre === null) entradaCompleta = true; else enEntrada.add(nombre);
    esperaEntrada ??= setTimeout(() => {
      esperaEntrada = null;
      const nombres = entradaCompleta ? null : [...enEntrada];
      enEntrada = new Set();
      entradaCompleta = false;
      enCola(() => revisarEntrada(nombres))
        .then((pendientes) => { for (const n of pendientes) programarEntrada(n, 1000); })
        .catch((e) => console.error('No se pudo revisar la carpeta de entrada:', e.message));
    }, ms);
  };
  try {
    vigilanteEntrada = vigilar(DIR_ENTRADA, (_tipo, nombre) => programarEntrada(nombre ? String(nombre) : null));
    vigilanteEntrada.on('error', (e) => console.error('Se dejó de vigilar la carpeta de entrada:', e.message));
  } catch (e) {
    console.error('No se pudo vigilar la carpeta de entrada:', e.message);
  }
  // G-45: el sondeo no reemplaza a fs.watch, lo acompaña. Dentro del contenedor, fs.watch ve lo que se edita ahí; el
  // sondeo ve lo que se guarda desde Windows. Revisar todo cuesta un stat por archivo: lo que no cambió de fecha ni
  // de tamaño no se lee (leerConHuella), y lo escrito por la propia aplicación no cuenta (huellas).
  // Un barrido de 680 archivos montados cuesta unos 0,2 s de CPU. Decisión del usuario (2026-12-04): no barrer mientras
  // se mira la página, sino cuando la página vuelve (recupera el foco, se vuelve a ver o se recarga): pide
  // /api/cambios?revisar=1, que espera el barrido y responde con lo cambiado. Además, uno cada «cadaSondeo» ms (en
  // Docker, uno por minuto), para lo que no pasa por la página. El marcador (G-22) avisa si la dirección ya existe:
  // ve lo guardado desde Windows hasta un minuto después.
  let ultimoBarrido = 0;
  const barrer = () => {
    ultimoBarrido = Date.now();
    programarEntrada(null, 0);
    return enCola(() => sincronizar(null));
  };
  const sondear = cadaSondeo ? setInterval(() => { if (Date.now() - ultimoBarrido >= cadaSondeo * 0.9) barrer().catch((e) => console.error('No se pudieron leer los cambios hechos por fuera:', e.message)); }, cadaSondeo) : null;
  sondear?.unref();
  // Una página que vuelve dispara dos avisos seguidos (foco y visibilidad): el segundo no barre otra vez.
  alConsultarCambios = sondear ? () => (Date.now() - ultimoBarrido < 500 ? null : barrer()) : () => null;
  if (sondear) vigila = true;
  programarEntrada(null, 0);
  // TELARANA_MODELO cambia el modelo de Ollama (por defecto embeddinggemma, ADR 0027); con otro, la caché se recalcula.
  // G-51: sin nada guardado en _ajustes.json, manda TELARANA_SEMANTICA (o las pruebas, al pasar «semantica»).
  comoEncender = conSemantica ?? { url: process.env.TELARANA_OLLAMA || undefined, modelo: process.env.TELARANA_MODELO || undefined, ...minimoDelEntorno(),
    ...(process.env.TELARANA_VISION !== undefined ? { vision: process.env.TELARANA_VISION } : {}) };
  const elegida = (await leerAjustes()).semantica;
  const encendida = typeof elegida === 'boolean' ? elegida : Boolean(conSemantica) || process.env.TELARANA_SEMANTICA === '1';
  // Lo que se guarda desde la aplicación pone «modificado» (G-29), lo que se elimina cambia la cantidad, y lo hecho por
  // fuera cambia «version» (G-24): con las tres se sabe si hay algo que recalcular, sin leer ningún texto.
  const huellaDeDatos = () => { let ultimo = ''; for (const r of indice.values()) if ((r.campos.modificado ?? '') > ultimo) ultimo = r.campos.modificado; return `${indice.size}|${ultimo}|${version}`; };
  crearLaSemantica = () => crearSemantica({ datos: DATOS, recursos: textosParaSemantica, version: huellaDeDatos, ...comoEncender });
  semantica = null;
  await encenderSemantica(encendida, { guardar: false });
  const servidor = http.createServer((req, res) => {
    // Lo que espera a internet no hace esperar a las demás: «Traer datos de la página», «Revisar enlaces» y «Guardar copia
    // del texto» (G-30) escriben, si lo hacen, con su propio turno en la cola.
    const escribe = req.method !== 'GET' && !req.url.startsWith('/api/vista-previa') && !req.url.startsWith('/api/enlaces/revisar') && !/^\/api\/recursos\/[^/?]+\/copia(\?|$)/.test(req.url);
    (escribe ? enCola(() => atender(req, res)) : atender(req, res)).catch((e) => {
      if (!(e instanceof Rechazo)) console.error(e);
      if (!res.headersSent) json(res, e.estado ?? 500, e instanceof Rechazo ? { error: e.message, ...e.extra } : { error: 'Error interno.' });
      else res.end();
    });
  });
  await new Promise((resolver, rechazar) => {
    servidor.once('error', rechazar);
    servidor.listen(puerto ?? (Number(process.env.TELARANA_PUERTO) || 4173), escuchar ?? (process.env.TELARANA_ESCUCHAR || '127.0.0.1'), resolver);
  }).catch(async (e) => {
    await pararRespaldo();
    cerrado = true; clearTimeout(espera); clearTimeout(esperaEntrada); clearInterval(sondear); vigilante?.close(); vigilanteEntrada?.close();
    await semantica?.cerrar(); await cerrandoSemantica;
    throw e;
  });
  PUERTO = servidor.address().port;
  // G-60: el puerto queda en el cerrojo de la carpeta, para que `bibliotecario.mjs guardar` encuentre a este servidor.
  // Si no se puede anotar, el servidor atiende igual: solo ese comando dirá que no hay servidor.
  await cerrojo.anotar({ puerto: PUERTO }).catch((e) => console.error(`No se pudo anotar el puerto en el cerrojo: ${e.message}`));
  return { servidor, puerto: PUERTO, url: `http://127.0.0.1:${PUERTO}`, recursos: indice.size, omitidos, recuperadas, respaldoHecho: respaldoDelArranque, semantica: semantica?.informe() ?? { activa: false },
    soltarYa: cerrojo.soltarYa, // para Ctrl+C y «docker stop»: suelta el cerrojo sin esperar a nada
    cerrar: async () => { alConsultarCambios = () => null; await semantica?.cerrar(); await cerrandoSemantica; await new Promise((r) => { cerrado = true; clearTimeout(espera); clearTimeout(esperaEntrada); clearInterval(sondear); vigilante?.close(); vigilanteEntrada?.close(); servidor.closeAllConnections(); servidor.close(r); }); await pararRespaldo(); await cerrojo.soltar(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { recursos, omitidos, url, recuperadas: halladas, respaldoHecho, semantica: sem, soltarYa, cerrar } = await iniciar();
    // Ctrl+C en la consola y «docker stop» (SIGTERM; en un contenedor, Node es el proceso 1 y no tiene manejador por
    // defecto): se suelta el cerrojo para poder arrancar de nuevo enseguida.
    const salir = () => { soltarYa(); cerrar().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2000).unref(); };
    process.once('SIGINT', salir);
    process.once('SIGTERM', salir);
    const local = (f) => { const d = new Date(f); const dos = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}`; };
    for (const r of halladas) console.log(`Operación a medias${r.fecha ? ` del ${local(r.fecha)}` : ''}: ${r.mensaje}`);
    if (respaldoHecho) console.log(respaldoHecho);
    console.log(`Telaraña: ${recursos} recursos cargados${omitidos ? ` (${omitidos} archivos omitidos por id faltante o repetido)` : ''}.`);
    if (sem.activa) console.log(`Búsqueda por significado encendida: ${sem.modelo} en ${sem.ollama} (G-41)${sem.imagenes ? `; imágenes descritas con ${sem.imagenes.vision} (G-44)` : ""}.`);
    else if (sem.error) console.log(`Búsqueda por significado apagada: ${sem.error}`);
    console.log(`Abre ${url}  ·  Ctrl+C para detener`);
  } catch (e) {
    if (e.code === 'ELOCKED' || e.code === 'ESINDATOS') { console.error(e.message); process.exit(1); }
    if (e.code !== 'EADDRINUSE') throw e;
    console.error('El puerto ya está en uso: probablemente Telaraña sigue abierta en otra ventana.');
    console.error('Detén ese servidor (Ctrl+C en su ventana) y vuelve a iniciar este.');
    process.exitCode = 1;
  }
}
