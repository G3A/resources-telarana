// Servidor local de Telaraña: sirve la interfaz y lee/escribe los recursos Markdown de datos/.
// Uso: node servidor.mjs   → http://127.0.0.1:4173
// Solo escucha en este computador y rechaza peticiones que no vengan de su propia página.

import http from 'node:http';
import { readdir, readFile, writeFile, rename, mkdir, access, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, createHash } from 'node:crypto';
import { nombreSeguro, tituloDeUrl } from './extraer.mjs';
import { obtenerVistaPrevia, esDireccionPublica, exigeSesion } from './enriquecer.mjs';
import { incrustacionesDe, mencionesDe, marcarBloque, textoPlano } from './web/markdown.js';
import { CLASES, SENTIDOS, VINCULOS, esEtapa, relacionesValidas, alcanza, futurosDe, descarteDe, eleccionDe, historialDe, mismoCamino } from './web/futuros.js';
import { limpiarDefinicion, plano } from './web/metacampos.js';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(RAIZ, 'web');
const CREABLES = new Set(['link', 'nota', 'tema', 'decision', 'opcion', 'consecuencia']); // imagen y pdf se crean subiendo el archivo
const MAX_SUBIDA = 20 * 1024 * 1024;

// Se fijan en iniciar(): así las pruebas arrancan el servidor sobre una carpeta temporal y un puerto libre.
let DATOS, DIR_RECURSOS, DIR_IMAGENES, DIR_ARCHIVOS, DIR_PAPELERA, ARCH_TIPOS, ARCH_VISTAS, PUERTO;
let obtenerVista = obtenerVistaPrevia;

function configurar(datos) {
  DATOS = path.resolve(datos);
  DIR_RECURSOS = path.join(DATOS, 'recursos');
  DIR_IMAGENES = path.join(DATOS, 'imagenes');
  DIR_ARCHIVOS = path.join(DATOS, 'archivos');
  DIR_PAPELERA = path.join(DATOS, '_papelera');
  ARCH_TIPOS = path.join(DATOS, '_metacampos.json');
  ARCH_VISTAS = path.join(DATOS, '_vistas.json');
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
    clasificadoPor: typeof c.clasificado_por === 'string' ? c.clasificado_por : null,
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
  let omitidos = 0;
  for (const f of await readdir(DIR_RECURSOS)) {
    if (!f.endsWith('.md')) continue;
    const r = leerRecurso(await readFile(path.join(DIR_RECURSOS, f), 'utf8'));
    if (typeof r.campos.id !== 'string' || nuevo.has(r.campos.id)) { omitidos++; continue; }
    nuevo.set(r.campos.id, { ...r, archivoMd: f });
  }
  indice.clear();
  for (const [id, r] of nuevo) indice.set(id, r);
  await cargarEsquema();
  return omitidos;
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
function rutaMd(r) {
  const absoluta = path.join(DIR_RECURSOS, r.archivoMd);
  const relativa = path.relative(RAIZ, absoluta);
  return (relativa.startsWith('..') || path.isAbsolute(relativa) ? absoluta : relativa).split(path.sep).join('/');
}

async function guardar(r) {
  const destino = path.join(DIR_RECURSOS, r.archivoMd);
  const temporal = `${destino}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(temporal, escribirRecurso(r), 'utf8');
  await rename(temporal, destino); // reemplazo atómico: nunca queda un archivo a medias
}

// ---------- Reglas ----------

class Rechazo extends Error {
  constructor(mensaje, estado = 400) { super(mensaje); this.estado = estado; }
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

// Agrega la relación o, si ya existía una del mismo tipo hacia el mismo destino, cambia sus atributos.
async function relacionar(datos) {
  const relacion = validarRelacion(datos);
  const c = copiaDe(indice.get(datos.de));
  const antes = relacionesCrudas(c);
  const i = antes.findIndex((x) => x && x.tipo === relacion.tipo && x.a === relacion.a);
  c.campos.relaciones = i >= 0 ? antes.map((x, j) => (j === i ? relacion : x)) : [...antes, relacion];
  await guardar(c);
  indice.set(datos.de, c);
  return c;
}

async function quitarRelacion({ de, tipo, a }) {
  const r = typeof de === 'string' ? indice.get(de) : null;
  if (!r) throw new Rechazo('Ese recurso no existe.', 404);
  const quedan = relacionesCrudas(r).filter((x) => !(x && x.tipo === tipo && x.a === a));
  if (quedan.length === relacionesCrudas(r).length) throw new Rechazo('Esa relación no existe.', 404);
  const c = copiaDe(r);
  c.campos.relaciones = quedan;
  await guardar(c);
  indice.set(de, c);
  return c;
}

// ---------- Futuros: descartar y elegir (ADR 0012) ----------

async function cambiarCampos(id, cambiar) {
  const c = copiaDe(indice.get(id));
  cambiar(c.campos);
  await guardar(c);
  indice.set(id, c);
  return c;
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
  return cambiarCampos(etapa, (c) => { c.descartada = { motivo: porQue, fecha: new Date().toISOString() }; });
}

async function reabrir({ etapa }) {
  const r = etapaPedida(etapa);
  if (!descarteDe(r.campos)) throw new Rechazo('Esa etapa no está descartada.', 404);
  return cambiarCampos(etapa, (c) => { delete c.descartada; });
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
  return cambiarCampos(decision, (c) => { c.elegido = eleccion; });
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
  });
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
  await guardar(r);
  indice.set(id, r);
  if (desde) {
    const enlace = datos.tipo === 'decision' ? { tipo: 'abre' } : { tipo: 'lleva_a', condicion: datos.condicion };
    try { await relacionar({ de: desde.campos.id, a: id, ...enlace }); } catch (e) {
      indice.delete(id); // sin su enlace con la etapa de origen quedaría suelta: no se deja a medias
      await unlink(path.join(DIR_RECURSOS, r.archivoMd)).catch(() => {});
      throw e;
    }
  }
  return r;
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

async function subir(bytes, { nombre, titulo, padre }) {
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
  const r = { campos, bloques: {}, sueltas: [], cuerpo: `![[${archivo}]]`, archivoMd: `${nombreSeguro(campos.titulo)} (${id.slice(-6)}).md` };
  await guardar(r);
  indice.set(id, r);
  return r;
}

// ---------- Papelera ----------

const lotes = new Map(); // token → lo necesario para deshacer una eliminación o una unión de temas

async function aPapelera(dirOrigen, nombre, sub = '') {
  const dir = path.join(DIR_PAPELERA, sub);
  await mkdir(dir, { recursive: true });
  const ext = path.extname(nombre);
  let hasta = path.join(dir, nombre);
  for (let n = 2; await existe(hasta); n++) hasta = path.join(dir, `${path.basename(nombre, ext)} (${n})${ext}`);
  const desde = path.join(dirOrigen, nombre);
  await rename(desde, hasta);
  return { desde, hasta };
}

// Solo imágenes y archivos dentro de sus carpetas: el campo «archivo» puede venir editado a mano.
function rutaDeAdjunto(archivo) {
  const m = typeof archivo === 'string' && archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/);
  return m && m[2] !== '.' && m[2] !== '..' ? { dir: path.join(DATOS, m[1]), nombre: m[2], sub: m[1] } : null;
}

async function revertir(lote) {
  for (const { desde, hasta } of [...lote.archivos].reverse()) {
    if (await existe(desde)) throw new Rechazo(`No se pudo deshacer: ya existe ${path.basename(desde)}.`, 409);
    await rename(hasta, desde);
  }
  const vueltos = [];
  for (const { desde } of lote.archivos) {
    if (path.dirname(desde) !== DIR_RECURSOS) continue;
    const r = { ...leerRecurso(await readFile(desde, 'utf8')), archivoMd: path.basename(desde) };
    if (typeof r.campos.id !== 'string' || indice.has(r.campos.id)) continue;
    indice.set(r.campos.id, r);
    vueltos.push(r);
  }
  for (const previo of lote.previos) {
    const r = indice.get(previo.id);
    if (!r) continue;
    const c = copiaDe(r);
    c.campos.padres = previo.padres.filter((p) => indice.has(p));
    if (previo.clasificadoPor === undefined) delete c.campos.clasificado_por; else c.campos.clasificado_por = previo.clasificadoPor;
    await guardar(c);
    indice.set(previo.id, c);
  }
  for (const r of vueltos) { // si un padre ya no existe, no se deja la referencia colgando
    const padres = (r.campos.padres ?? []).filter((p) => indice.has(p));
    if (padres.length !== (r.campos.padres ?? []).length) { r.campos.padres = padres; await guardar(r); }
  }
  return vueltos.length;
}

// Reescribe los recursos de «planes» y manda a la papelera los de «fuera», con sus imágenes o archivos sin otro uso.
async function retirar(fuera, planes) {
  const lote = {
    archivos: [],
    previos: planes.map((c) => { const r = indice.get(c.campos.id); return { id: c.campos.id, padres: [...(r.campos.padres ?? [])], clasificadoPor: r.campos.clasificado_por }; }),
  };
  try {
    for (const c of planes) { await guardar(c); indice.set(c.campos.id, c); }
    const enUso = new Set([...indice.values()].filter((r) => !fuera.has(r.campos.id)).map((r) => r.campos.archivo));
    for (const id of fuera) {
      const r = indice.get(id);
      lote.archivos.push(await aPapelera(DIR_RECURSOS, r.archivoMd));
      indice.delete(id);
      const adjunto = rutaDeAdjunto(r.campos.archivo);
      if (!adjunto || enUso.has(r.campos.archivo)) continue;
      enUso.add(r.campos.archivo); // dos eliminados que comparten archivo: se mueve una sola vez
      if (await existe(path.join(adjunto.dir, adjunto.nombre))) lote.archivos.push(await aPapelera(adjunto.dir, adjunto.nombre, adjunto.sub));
    }
  } catch (e) {
    await revertir(lote).catch((e2) => console.error('No se pudo revertir una operación a medias:', e2));
    throw e;
  }
  const token = randomBytes(8).toString('hex');
  lotes.set(token, lote);
  if (lotes.size > 20) lotes.delete(lotes.keys().next().value);
  return token;
}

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
  const lote = await retirar(fuera, planes);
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
  const lote = await retirar(new Set([origen]), planes);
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
  return { ...resumen(recurso), cuerpo: recurso.cuerpo, archivoMd: archivo, rutaAdjunto };
}

// El adjunto de una entrada, si también está en la papelera.
async function adjuntoEnPapelera(recurso) {
  const adjunto = rutaDeAdjunto(recurso.campos.archivo);
  if (!adjunto) return null;
  const enPapelera = path.join(DIR_PAPELERA, adjunto.sub, adjunto.nombre);
  return (await existe(enPapelera)) ? { ...adjunto, enPapelera } : null;
}

// Un «Deshacer» pendiente que dependa de un archivo que ya no está en la papelera deja de servir.
function olvidarLotes(rutas) {
  for (const [token, lote] of lotes) if (lote.archivos.some((a) => rutas.has(a.hasta))) lotes.delete(token);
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
  const movidos = new Set();
  const vueltos = [];
  for (const { archivo, recurso } of elegidos) {
    const adjunto = await adjuntoEnPapelera(recurso);
    if (adjunto && !(await existe(path.join(adjunto.dir, adjunto.nombre)))) {
      await mkdir(adjunto.dir, { recursive: true });
      await rename(adjunto.enPapelera, path.join(adjunto.dir, adjunto.nombre));
      movidos.add(adjunto.enPapelera);
    }
    await rename(path.join(DIR_PAPELERA, archivo), path.join(DIR_RECURSOS, archivo));
    movidos.add(path.join(DIR_PAPELERA, archivo));
    const r = { ...recurso, archivoMd: archivo };
    indice.set(r.campos.id, r);
    vueltos.push(r);
  }
  for (const r of vueltos) { // los padres que ya no existen no se dejan como referencia colgando
    const antes = Array.isArray(r.campos.padres) ? r.campos.padres : [];
    const padres = antes.filter((p) => typeof p === 'string' && indice.has(p) && p !== r.campos.id);
    if (padres.length !== antes.length) { r.campos.padres = padres; await guardar(r); }
  }
  olvidarLotes(movidos);
  return { restaurados: vueltos.map((r) => r.campos.id) };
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
  olvidarLotes(borrados);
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
  const cuerpo = await leerCuerpo(req, 2_000_000, 'La petición es demasiado grande.');
  let datos;
  try { datos = JSON.parse(cuerpo.toString('utf8') || '{}'); } catch { throw new Rechazo('El cuerpo no es JSON válido.'); }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Rechazo('Se esperaba un objeto JSON.');
  return datos;
}

async function estatico(res, base, relativo) {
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
  if (ruta === '/api/relaciones' && req.method === 'POST') return json(res, 200, resumen(await relacionar(await leerJson(req))));
  const deFuturos = { '/api/futuros/descartar': descartar, '/api/futuros/reabrir': reabrir, '/api/futuros/elegir': elegir, '/api/futuros/quitar-eleccion': quitarEleccion };
  if (Object.hasOwn(deFuturos, ruta) && req.method === 'POST') return json(res, 200, resumen(await deFuturos[ruta](await leerJson(req))));
  if (ruta === '/api/relaciones/quitar' && req.method === 'POST') return json(res, 200, resumen(await quitarRelacion(await leerJson(req))));
  if (ruta === '/api/recargar' && req.method === 'POST') {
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
    for (const c of planes) { await guardar(c); indice.set(c.campos.id, c); } // se valida todo antes de escribir
    return json(res, 200, planes.map(resumen));
  }
  if (ruta === '/api/eliminar' && req.method === 'POST') {
    const { ids, hijos } = await leerJson(req);
    return json(res, 200, await eliminar(ids, hijos));
  }
  if (ruta === '/api/restaurar' && req.method === 'POST') {
    const { lote } = await leerJson(req);
    const datos = typeof lote === 'string' ? lotes.get(lote) : null;
    if (!datos) throw new Rechazo('Esa operación ya no se puede deshacer.', 404);
    const restaurados = await revertir(datos);
    lotes.delete(lote);
    return json(res, 200, { restaurados });
  }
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
    const r = indice.get(uno[1]);
    if (!r) throw new Rechazo('Ese recurso no existe.', 404);
    if (req.method === 'GET') return json(res, 200, { ...resumen(r), cuerpo: r.cuerpo, archivoMd: r.archivoMd, ruta: rutaMd(r) });
    if (req.method === 'PATCH') {
      const copia = { ...r, campos: structuredClone(r.campos), cuerpo: r.cuerpo };
      aplicarCambios(copia, await leerJson(req));
      await guardar(copia);
      indice.set(uno[1], copia);
      return json(res, 200, { ...resumen(copia), cuerpo: copia.cuerpo, archivoMd: copia.archivoMd, ruta: rutaMd(copia) });
    }
  }
  if (req.method !== 'GET') throw new Rechazo('No encontrado.', 404);
  if (ruta.startsWith('/imagenes/')) return estatico(res, DIR_IMAGENES, ruta.slice('/imagenes/'.length));
  if (ruta.startsWith('/archivos/')) return estatico(res, DIR_ARCHIVOS, ruta.slice('/archivos/'.length));
  // Solo las imágenes y los PDF de la papelera; sus .md se leen por la API.
  const adjuntoBorrado = ruta.match(/^\/papelera\/(imagenes|archivos)\/(.+)$/);
  if (adjuntoBorrado) return estatico(res, path.join(DIR_PAPELERA, adjuntoBorrado[1]), adjuntoBorrado[2]);
  return estatico(res, WEB, ruta === '/' ? 'index.html' : ruta.slice(1));
}

// Arranca el servidor. Las pruebas pasan una carpeta temporal y puerto 0 (uno libre cualquiera).
export async function iniciar({ datos, puerto, vistaPrevia } = {}) {
  configurar(datos ?? process.env.TELARANA_DATOS ?? path.join(RAIZ, 'datos'));
  obtenerVista = vistaPrevia ?? obtenerVistaPrevia;
  lotes.clear();
  const omitidos = await cargar();
  const servidor = http.createServer((req, res) => {
    atender(req, res).catch((e) => {
      if (!(e instanceof Rechazo)) console.error(e);
      if (!res.headersSent) json(res, e.estado ?? 500, { error: e instanceof Rechazo ? e.message : 'Error interno.' });
      else res.end();
    });
  });
  await new Promise((resolver, rechazar) => {
    servidor.once('error', rechazar);
    servidor.listen(puerto ?? (Number(process.env.TELARANA_PUERTO) || 4173), '127.0.0.1', resolver);
  });
  PUERTO = servidor.address().port;
  return { servidor, puerto: PUERTO, url: `http://127.0.0.1:${PUERTO}`, recursos: indice.size, omitidos, cerrar: () => new Promise((r) => { servidor.closeAllConnections(); servidor.close(r); }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { recursos, omitidos, url } = await iniciar();
    console.log(`Telaraña: ${recursos} recursos cargados${omitidos ? ` (${omitidos} archivos omitidos por id faltante o repetido)` : ''}.`);
    console.log(`Abre ${url}  ·  Ctrl+C para detener`);
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    console.error('El puerto ya está en uso: probablemente Telaraña sigue abierta en otra ventana.');
    console.error('Detén ese servidor (Ctrl+C en su ventana) y vuelve a iniciar este.');
    process.exitCode = 1;
  }
}
