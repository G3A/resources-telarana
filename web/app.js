// Interfaz de Telaraña, sin framework. Todo el contenido se inserta como texto (nunca como HTML),
// porque los títulos y notas vienen de mensajes y no son de confianza.

import { bloquesDe, enLinea, extraerParte, candidatosDe, crearResolutor, escribirIncrustacion, escribirMencion } from './markdown.js';
import { CLASES, NIVELES, SENTIDOS, VINCULOS, esEtapa, futurosDe, sugerenciasDe, quedanSinConectar } from './futuros.js';
import { trazabilidad, REGLAS, codigoDeHistoria } from './trazabilidad.js';
import { TIPOS_ARISTA, LETRA, CON_ETIQUETA, aristasDe, vecindario, disposicion } from './grafo.js';
import { TIPOS as TIPOS_META, calza, definicionDe, noCalzan, interpretarConsulta, cumpleConsulta } from './metacampos.js';
import { ACCIONES, DIAS_SIN_TOCAR, revisionesVencidas, seleccionSinTocar, fechaLocal } from './hoy.js';
import { temasSugeridos } from './sugerir-tema.js';
import { metricasDe } from './metricas.js';
import { ATAJOS, accionDeTecla, opcionesDePaleta } from './atajos.js';
import { nombreTipo } from './tipos.js';
import { claveDeDireccion, marcadorDe } from './captura.js';
import { TEMA_DE_PLANTILLAS, PLANTILLAS_DE_EJEMPLO, esTemaDePlantillas, plantillasDe, contenidoConPlantilla } from './plantillas.js';
import { iniciarOrden, actualDeOrden, saltarEnOrden, terminarOrden, cuentasDeOrden, resumenDeOrden, textoDeOrden, ordenDeTexto } from './ordenar.js';

const $ = (id) => document.getElementById(id);

function h(etiqueta, atributos = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const hijo of hijos.flat()) if (hijo !== null && hijo !== undefined && hijo !== false) e.append(hijo);
  return e;
}

// Lo mismo para SVG (la telaraña, G-19): los atributos van siempre como atributos y el texto, como texto.
function s(etiqueta, atributos = {}, ...hijos) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const hijo of hijos.flat()) if (hijo !== null && hijo !== undefined && hijo !== false) e.append(hijo);
  return e;
}

// replaceChildren convierte null en el texto «null»: aquí se descartan los hijos vacíos, igual que en h().
function poner(elemento, ...hijos) {
  elemento.replaceChildren(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false));
}

async function api(ruta, metodo = 'GET', cuerpo) {
  const r = await fetch(ruta, {
    method: metodo,
    headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Telarana': '1' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(datos.error ?? `Error ${r.status}`), { datos }); // «datos» lleva, por ejemplo, el conflicto de G-24
  return datos;
}

let temporizador;
// «accion» agrega un botón al aviso (por ejemplo «Deshacer») y lo deja más tiempo a la vista.
function avisar(texto, esError = false, accion = null) {
  const a = $('aviso');
  poner(a, h('span', {}, texto), accion ? h('button', { type: 'button', onclick: () => { a.hidden = true; accion.hacer(); } }, accion.texto) : null);
  a.className = esError ? 'error' : '';
  a.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { a.hidden = true; }, accion ? 12000 : esError ? 6000 : 2500);
}
const intentar = (fn) => async (...args) => { try { await fn(...args); } catch (e) { avisar(e.message, true); } };

// ---------- Estado ----------

let recursos = [];
let porId = new Map();
let hijosDe = new Map();
let papelera = []; // entradas eliminadas: { archivo, tipo, titulo, url, conAdjunto }
const TAMANOS = [10, 25];
const MAX_SUBIDA = 20 * 1024 * 1024;
const METODOS = { palabras: 'palabras clave', cercania: 'cercanía con un mensaje vecino' };
// Orden de la lista (G-29): por la fecha del recurso (cuándo llegó o se creó) o por la última modificación. Se recuerda.
const ORDENES = { fecha: 'Fecha', modificado: 'Modificado' };
// Cómo se ve la lista (G-37): filas o tarjetas con la imagen o la vista previa. Se recuerda.
const COMO_VER = { lista: 'Lista', tarjetas: 'Tarjetas' };
function comoVerGuardado() {
  try { const v = localStorage.getItem('telarana.comoVer'); return Object.hasOwn(COMO_VER, v) ? v : 'lista'; } catch { return 'lista'; }
}
function ordenGuardado() {
  try { const o = localStorage.getItem('telarana.orden'); return Object.hasOwn(ORDENES, o) ? o : 'fecha'; } catch { return 'fecha'; }
}
// «Sin tocar en más de N días» (G-29): lo que la aplicación no guardó en ese tiempo. Lo que nunca se guardó desde la
// aplicación (lo importado de Teams) cuenta desde su fecha.
const SIN_TOCAR = [30, 90, 180, 365];
const tocadoDe = (r) => r.modificado || r.fecha || '';
const sinTocarDesde = (dias) => new Date(Date.now() - dias * 86400000).toISOString();
function tamanoGuardado() {
  try { const n = Number(localStorage.getItem('telarana.porPagina')); return TAMANOS.includes(n) ? n : 25; } catch { return 25; }
}
let resolver = () => null; // a qué apunta el destino de un ![[...]]
let incrustaA = new Map(); // id → ids de los recursos que incrusta
let incrustadoEn = new Map(); // id → ids de los recursos que lo incrustan
let mencionaA = new Map(); // id → ids de los recursos a los que enlaza con [[...]] (G-16)
let mencionadoEn = new Map(); // id → ids de los recursos que lo enlazan con [[...]]
let vieneDe = new Map(); // id de una consecuencia → ids de las etapas que llevan a ella
let evidenciaEn = new Map(); // id de un recurso → [{ etapa, sentido }] donde sirve de evidencia
let abiertaPor = new Map(); // id de una decisión → ids de las etapas que la abren (es subdecisión de ellas)
let vinculadoPor = new Map(); // id → [{ de, tipo }]: relaciones con tipo (G-17) que llegan a este recurso
let esquema = { tipos: {}, vistas: [], errores: {} }; // tipos de metacampos y vistas guardadas (G-20, ADR 0017)
let conocidas = new Set(); // nombres de metacampo (en forma plana) que el buscador toma como filtro
const consultas = new Map(); // texto plano de una búsqueda → su interpretación; se vacía al cambiar los nombres conocidos
const sugerenciasOcultas = new Map(); // id de una etapa → ids que el usuario marcó «No sirve»; dura hasta recargar la página
const estado = { nodo: 'bandeja', detalle: null, enPapelera: null, editando: null, texto: '', tipo: '', soloCercania: false, soloRotos: false, plataforma: '', enTodo: true, modoLote: 'agregar', comoLista: false, vistaFuturos: 'mapa', pagina: 1, porPagina: tamanoGuardado(), orden: ordenGuardado(), sinTocar: 0, comoVer: comoVerGuardado() };
const marcados = new Set();
// G-41 · Búsqueda por significado (ADR 0027): solo si el servidor la tiene encendida; apagada, la página no cambia.
let semantica = { activa: false };
const significado = { q: null, pendiente: null, resultados: [], error: null };
let esperaSignificado = null;
function pedirSignificado(texto) {
  if (significado.pendiente === texto) return;
  significado.pendiente = texto;
  clearTimeout(esperaSignificado);
  esperaSignificado = setTimeout(async () => {
    let r;
    try { r = await api(`/api/semantica/buscar?q=${encodeURIComponent(texto)}`); } catch (e) { r = { resultados: [], error: e.message }; }
    if (significado.pendiente !== texto) return; // ya se escribió otra cosa
    Object.assign(significado, { q: texto, resultados: r.resultados ?? [], error: r.error ?? null });
    for (const k of ['indexados', 'total', 'calculando', 'minimo', 'imagenes']) if (k in r) semantica[k] = r[k];
    pintarLista();
  }, 300);
}
const marcadosPapelera = new Set(); // nombres de archivo dentro de la papelera
const abiertos = new Set();

function reindexar() {
  porId = new Map(recursos.map((r) => [r.id, r]));
  hijosDe = new Map();
  for (const r of recursos) for (const p of r.padres) {
    if (!hijosDe.has(p)) hijosDe.set(p, []);
    hijosDe.get(p).push(r);
  }
  resolver = crearResolutor(recursos);
  conocidas = new Set([...recursos.flatMap((r) => Object.keys(r.metacampos)), ...Object.keys(esquema.tipos)].map(plano));
  consultas.clear();
  incrustaA = new Map();
  incrustadoEn = new Map();
  const anotar = (mapa, de, a) => { if (!mapa.has(de)) mapa.set(de, new Set()); mapa.get(de).add(a); };
  mencionaA = new Map();
  mencionadoEn = new Map();
  const cruzar = (campo, ida, vuelta) => {
    for (const r of recursos) for (const destino of r[campo] ?? []) {
      const id = resolver(destino)?.id;
      if (!id || id === r.id) continue;
      anotar(ida, r.id, id);
      anotar(vuelta, id, r.id);
    }
  };
  cruzar('incrusta', incrustaA, incrustadoEn);
  cruzar('menciona', mencionaA, mencionadoEn);
  vieneDe = new Map();
  evidenciaEn = new Map();
  abiertaPor = new Map();
  vinculadoPor = new Map();
  for (const r of recursos) for (const x of r.relaciones ?? []) {
    if (x.tipo === 'lleva_a') anotar(vieneDe, x.a, r.id);
    else if (x.tipo === 'abre') anotar(abiertaPor, x.a, r.id);
    else if (x.tipo === 'evidencia') { if (!evidenciaEn.has(x.a)) evidenciaEn.set(x.a, []); evidenciaEn.get(x.a).push({ etapa: r.id, sentido: x.sentido }); }
    else if (Object.hasOwn(VINCULOS, x.tipo)) { if (!vinculadoPor.has(x.a)) vinculadoPor.set(x.a, []); vinculadoPor.get(x.a).push({ de: r.id, tipo: x.tipo }); }
  }
}
function actualizar(...nuevos) {
  for (const n of nuevos) {
    const i = recursos.findIndex((r) => r.id === n.id);
    if (i >= 0) recursos[i] = { ...recursos[i], ...n }; else recursos.push(n);
  }
  reindexar();
}

const esContenedor = (r) => r.tipo === 'tema' || hijosDe.has(r.id);
// Una decisión sin tema no es algo por ubicar: tiene su lugar en «Futuros».
const enBandeja = (r) => r.padres.length === 0 && r.tipo !== 'tema' && r.tipo !== 'decision';
const dominio = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const dia = (fecha) => (fecha || '').slice(0, 10);
// Para buscar sin distinguir mayúsculas ni tildes: «guia» encuentra «Guía».
const plano = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// De qué plataforma es un link: las conocidas por su nombre y el resto como «Otras webs». Lo que no es link no tiene.
const PLATAFORMAS = [
  ['YouTube', /(^|\.)(youtube\.com|youtu\.be)$/], ['GitHub', /(^|\.)(github\.com|github\.io)$/], ['LinkedIn', /(^|\.)linkedin\.com$/],
  ['Medium', /(^|\.)medium\.com$/], ['X (Twitter)', /^(twitter|x)\.com$/], ['SharePoint', /(^|\.)sharepoint\.com$/], ['Reddit', /(^|\.)reddit\.com$/],
  ['Stack Overflow', /(^|\.)stackoverflow\.com$/], ['Wikipedia', /(^|\.)wikipedia\.org$/], ['SlideShare', /(^|\.)slideshare\.net$/], ['Substack', /(^|\.)substack\.com$/],
];
const plataformaDe = (r) => {
  const d = r.url ? dominio(r.url) : '';
  if (!d) return '';
  return (PLATAFORMAS.find(([, patron]) => patron.test(d)) ?? ['Otras webs'])[0];
};
// Cada palabra escrita debe aparecer en algún dato del recurso, en cualquier orden y aunque sea solo un trozo: «you tdd» encuentra los videos de TDD.
// «estado:pendiente» u «horas>4» filtran por ese metacampo si existe (G-20); lo demás se busca como texto.
const consultaDe = (q) => {
  if (!consultas.has(q)) consultas.set(q, interpretarConsulta(q, conocidas));
  return consultas.get(q);
};
const coincide = (r, q) => {
  if (!q) return true;
  const donde = plano([r.titulo, r.url ?? '', r.extracto ?? '', r.tipo, nombreTipo(r.tipo), plataformaDe(r), ...Object.entries(r.metacampos).flat()].join(' '));
  return cumpleConsulta(r, consultaDe(q), esquema.tipos, donde);
};
// Vistas guardadas: una búsqueda con nombre que se recalcula al abrirla, en todo o dentro de un tema.
const vistaDe = (nodo) => (String(nodo).startsWith('vista:') ? esquema.vistas.find((v) => `vista:${v.id}` === nodo) ?? null : null);
const resultadosDe = (v) => {
  const q = plano(v.consulta.trim());
  return (v.tema && porId.has(v.tema) ? contenidoDe(v.tema) : recursos).filter((r) => coincide(r, q));
};
// Dos direcciones son la misma aunque cambien las mayúsculas del dominio o la barra final.

function recursosDelNodo() {
  if (estado.nodo === 'bandeja') return recursos.filter(enBandeja);
  if (estado.nodo === 'todos') return recursos;
  if (estado.nodo === 'futuros') return recursos.filter((r) => r.tipo === 'decision');
  if (['papelera', 'huecos', 'telarana', 'historial', 'hoy', 'ordenar'].includes(estado.nodo)) return [];
  if (vistaDe(estado.nodo)) return resultadosDe(vistaDe(estado.nodo));
  if (porId.get(estado.nodo)?.tipo === 'decision') return hijosDe.get(estado.nodo) ?? []; // «Ver como lista»: sus opciones y consecuencias
  return contenidoDe(estado.nodo);
}
// Lo que hay en un tema: sus recursos y los de sus subtemas, una vez cada uno. Es lo que cuenta el árbol y lo que muestra
// la lista. Los subtemas no son filas (están en el árbol), y de una decisión entra la decisión, no sus opciones ni sus
// consecuencias: viven dentro de ella.
function contenidoDe(id) {
  const vistos = new Set([id]), lista = [], pila = [id];
  while (pila.length) {
    for (const hijo of hijosDe.get(pila.pop()) ?? []) {
      if (vistos.has(hijo.id)) continue;
      vistos.add(hijo.id);
      if (hijo.tipo !== 'tema') lista.push(hijo);
      if (hijo.tipo !== 'decision') pila.push(hijo.id);
    }
  }
  return lista;
}

function tituloDelNodo() {
  if (estado.nodo === 'bandeja') return 'Bandeja';
  if (estado.nodo === 'todos') return 'Todos los recursos';
  if (estado.nodo === 'futuros') return 'Futuros';
  if (estado.nodo === 'huecos') return 'Huecos';
  if (estado.nodo === 'telarana') return 'Telaraña';
  if (estado.nodo === 'historial') return 'Historial';
  if (estado.nodo === 'hoy') return 'Hoy';
  if (vistaDe(estado.nodo)) return vistaDe(estado.nodo).nombre;
  return porId.get(estado.nodo)?.titulo ?? '';
}
function irANodo(id) {
  if (id !== 'ordenar') olvidarOrden(); // G-53: salir de la ronda la deja atrás, también al recargar
  estado.nodo = id;
  estado.pagina = 1;
  estado.soloCercania = false;
  estado.soloRotos = false;
  estado.sinTocar = 0;
  estado.plataforma = '';
  estado.tipo = '';
  estado.enSubtema = ''; // '' todo el tema · 'directos' lo que cuelga del tema mismo · el id de un subtema
  estado.modoLote = 'agregar';
  estado.comoLista = false;
  marcados.clear();
  marcadosPapelera.clear();
  estado.enPapelera = null;
  pintar();
  if (id === 'historial') intentar(refrescarHistorial)(); // lo que se puede deshacer cambia con cada edición
}
function descendientes(id) {
  const vistos = new Set();
  const pila = [id];
  while (pila.length) for (const hijo of hijosDe.get(pila.pop()) ?? []) if (!vistos.has(hijo.id)) { vistos.add(hijo.id); pila.push(hijo.id); }
  return vistos;
}

// ---------- Diálogo ----------

// Un solo <dialog> para confirmar y para los formularios. «alCerrar» limpia lo que el contenido haya dejado escuchando.
let alCerrarDialogo = null;
function abrirDialogo(titulo, ...contenido) {
  const d = $('dialogo');
  poner(d, h('h2', { id: 'dialogo-titulo' }, titulo), ...contenido);
  if (!d.open) d.showModal();
}
function cerrarDialogo() { $('dialogo').close(); }
$('dialogo').addEventListener('close', () => { alCerrarDialogo?.(); alCerrarDialogo = null; $('dialogo').replaceChildren(); });

// ---------- Buscador de recursos (para anidar, mover y unir) ----------

// «solo» limita los candidatos (por ejemplo, a las consecuencias de una decisión); «vacio» es lo que se dice si no hay ninguno.
function buscadorDeRecurso({ etiqueta, excluir = new Set(), alElegir, soloTemas = false, crear = true, solo = null, vacio = 'Ningún tema coincide.' }) {
  const opciones = h('div', { class: 'opciones', hidden: true });
  const entrada = h('input', { type: 'text', placeholder: etiqueta, 'aria-label': etiqueta });
  entrada.addEventListener('input', () => {
    const q = plano(entrada.value.trim());
    opciones.replaceChildren();
    opciones.hidden = !q;
    if (!q) return;
    const candidatos = recursos
      .filter((r) => !excluir.has(r.id) && (!soloTemas || esContenedor(r)) && (!solo || solo(r)) && plano(r.titulo).includes(q))
      .sort((a, b) => Number(esContenedor(b)) - Number(esContenedor(a)) || a.titulo.localeCompare(b.titulo, 'es'))
      .slice(0, 8);
    for (const c of candidatos) {
      opciones.append(h('button', { type: 'button', onclick: () => alElegir(c.id) }, h('span', {}, c.titulo), h('span', { class: 'tenue' }, nombreTipo(c.tipo))));
    }
    const nombre = entrada.value.trim();
    if (crear) opciones.append(h('button', { type: 'button', onclick: intentar(async () => {
      const tema = await api('/api/recursos', 'POST', { tipo: 'tema', titulo: nombre });
      actualizar(tema);
      await alElegir(tema.id);
    }) }, h('span', {}, `Crear el tema «${nombre}»`)));
    else if (!candidatos.length) opciones.append(h('div', { class: 'vacio' }, vacio));
  });
  return h('div', { class: 'buscador' }, entrada, opciones);
}

// ---------- Markdown e incrustaciones (ADR 0011) ----------

const MAX_NIVELES = 4; // un recurso incrustado puede incrustar a otro, hasta aquí
const acotar = (n, minimo, maximo) => Math.min(Math.max(n, minimo), maximo);

// Imagen o PDF de datos/, con la medida, la página y el alto que pida la referencia.
function adjuntoIncrustado(archivo, ref) {
  const m = typeof archivo === 'string' ? archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/) : null;
  if (!m) return null;
  const ruta = `/${m[1]}/${encodeURIComponent(m[2])}`;
  if (m[1] === 'imagenes') {
    const medida = ref.ancho ? `width:${acotar(ref.ancho, 16, 2000)}px;height:${ref.alto ? `${acotar(ref.alto, 16, 2000)}px` : 'auto'};max-height:none` : null;
    return h('img', { class: 'vista', src: ruta, alt: ref.alias ?? '', loading: 'lazy', style: medida });
  }
  const conPagina = `${ruta}${ref.pagina ? `#page=${ref.pagina}` : ''}`;
  return h('div', { class: 'pdf' },
    h('iframe', { class: 'pdf-marco', src: conPagina, title: ref.alias ? `PDF: ${ref.alias}` : 'PDF incrustado', loading: 'lazy', style: `height:${acotar(ref.altoPdf ?? 400, 120, 1600)}px` }),
    h('a', { href: conPagina, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir el PDF en otra pestaña'));
}

// Lo que se ve de un recurso incrustado: una sección, un bloque o todo (dirección, imagen o PDF y notas).
function contenidoIncrustado(r, ref, ctx) {
  if (ref.seccion || ref.bloque) {
    const parte = extraerParte(r.cuerpo, ref);
    if (parte === null) return [h('div', { class: 'rota', role: 'note' }, ref.seccion ? `El original ya no tiene la sección «${ref.seccion}».` : `El original ya no tiene el bloque ^${ref.bloque}.`)];
    return pintarMarkdown(parte, ctx);
  }
  const urlSegura = r.url && /^https?:\/\//i.test(r.url) ? r.url : null;
  const partes = [
    urlSegura ? h('a', { class: 'rompe', href: urlSegura, target: '_blank', rel: 'noopener noreferrer' }, urlSegura) : (r.url ? h('span', { class: 'rompe' }, r.url) : null),
    adjuntoIncrustado(r.archivo, ref),
    ...pintarMarkdown(r.cuerpo, ctx),
  ].filter(Boolean);
  return partes.length ? partes : [h('span', { class: 'tenue' }, 'El original no tiene contenido.')];
}

// Una incrustación en su lugar: de solo lectura, con enlace al original. Si está rota o es circular, un aviso.
function incrustar(ref, crudo, ctx) {
  const rota = (mensaje) => h('div', { class: 'incrustacion rota', role: 'note' }, h('span', {}, mensaje), h('code', {}, crudo));
  const hallado = resolver(ref.destino);
  if (!hallado) return rota('Incrustación rota: no existe lo que se quiso incrustar.');
  if (hallado.ambiguo) return rota(`Incrustación ambigua: ${hallado.ambiguo} recursos tienen ese título. Elígela con el autocompletado.`);
  if (hallado.archivo) {
    if (hallado.archivo === ctx.propio) return null; // el archivo del propio recurso ya se muestra arriba
    return h('div', { class: 'incrustacion' }, adjuntoIncrustado(hallado.archivo, ref));
  }
  const id = hallado.id;
  if (ctx.camino.includes(id)) return rota('Incrustación circular: este recurso ya se está mostrando.');
  if (ctx.camino.length > MAX_NIVELES) return rota('Demasiadas incrustaciones una dentro de otra: esta no se muestra.');
  const parte = ref.seccion ? ` › ${ref.seccion}` : ref.bloque ? ' › un bloque' : '';
  const cuerpo = h('div', { class: 'incrustacion-cuerpo md' }, h('span', { class: 'tenue' }, 'Cargando…'));
  ctx.traer(id)
    .then((r) => poner(cuerpo, ...contenidoIncrustado(r, ref, { ...ctx, camino: [...ctx.camino, id], propio: r.archivo })))
    .catch((e) => poner(cuerpo, h('span', { class: 'rota' }, `No se pudo cargar el original: ${e.message}`)));
  return h('div', { class: 'incrustacion', 'data-recurso': id },
    h('div', { class: 'incrustacion-cabeza' },
      h('strong', {}, `${porId.get(id)?.titulo || '(sin título)'}${parte}`),
      h('button', { class: 'enlace', type: 'button', onclick: () => abrirDetalle(id) }, 'Abrir el original')),
    cuerpo);
}

// Un link simple [[...]] (G-16): el título actual del destino, que abre su detalle. Si no existe o es ambiguo, un aviso en línea.
function mencionar(ref, crudo) {
  const hallado = resolver(ref.destino);
  const rota = (motivo) => h('span', { class: 'mencion rota', title: motivo }, crudo);
  if (!hallado) return rota('Link roto: no existe ese recurso.');
  if (hallado.ambiguo) return rota(`Link ambiguo: ${hallado.ambiguo} recursos tienen ese título. Elígelo con el autocompletado.`);
  if (hallado.archivo) {
    const m = hallado.archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/);
    return m ? h('a', { class: 'mencion', href: `/${m[1]}/${encodeURIComponent(m[2])}`, target: '_blank', rel: 'noopener noreferrer' }, ref.alias || m[2]) : rota('Link roto.');
  }
  const titulo = porId.get(hallado.id)?.titulo || ref.alias || '(sin título)';
  return h('button', { class: 'enlace mencion', type: 'button', title: 'Abrir este recurso', onclick: () => abrirDetalle(hallado.id) }, `${titulo}${ref.seccion ? ` › ${ref.seccion}` : ''}`);
}

function pintarEnLinea(piezas, ctx) {
  return piezas.map((p) => {
    if (p.t === 'texto') return p.v;
    if (p.t === 'codigo') return h('code', {}, p.v);
    if (p.t === 'negrita') return h('strong', {}, ...pintarEnLinea(p.hijos, ctx));
    if (p.t === 'cursiva') return h('em', {}, ...pintarEnLinea(p.hijos, ctx));
    if (p.t === 'link') return h('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, ...pintarEnLinea(p.hijos, ctx));
    if (p.t === 'mencion') return mencionar(p.ref, p.crudo);
    return incrustar(p.ref, p.crudo, ctx);
  });
}

// Una tabla (G-57): se desplaza dentro de su recuadro, no la página. El recuadro recibe el foco para poder desplazarlo con
// el teclado, y su nombre dice el tamaño a los lectores de pantalla. Cada celda entra como texto en línea.
function pintarTabla(b, ctx) {
  const celda = (etiqueta, texto, k) => h(etiqueta, { class: b.alineacion[k] ? `alinear-${b.alineacion[k]}` : null, scope: etiqueta === 'th' ? 'col' : null }, ...pintarEnLinea(enLinea(texto), ctx));
  const filas = b.filas.length === 1 ? '1 fila' : `${b.filas.length} filas`;
  return h('div', { class: 'tabla', tabindex: '0', role: 'region', 'aria-label': `Tabla de ${b.titulos.length} columnas y ${filas}` },
    h('table', {},
      h('thead', {}, h('tr', {}, ...b.titulos.map((t, k) => celda('th', t, k)))),
      b.filas.length ? h('tbody', {}, ...b.filas.map((fila) => h('tr', {}, ...fila.map((t, k) => celda('td', t, k))))) : null));
}

// Convierte Markdown en elementos. ctx = { camino: ids que ya se están mostrando, propio: archivo del recurso, traer: id → recurso }.
function pintarMarkdown(texto, ctx) {
  const uno = (b) => {
    if (b.tipo === 'codigo') return h('pre', {}, h('code', {}, b.texto));
    if (b.tipo === 'regla') return h('hr');
    if (b.tipo === 'cita') return h('blockquote', {}, ...b.bloques.map(uno));
    if (b.tipo === 'titulo') return h(`h${Math.min(6, b.nivel + 2)}`, {}, ...pintarEnLinea(enLinea(b.texto), ctx));
    if (b.tipo === 'lista') return h(b.ordenada ? 'ol' : 'ul', {}, ...b.items.map((it) => h('li', { style: it.nivel ? `margin-left:${it.nivel * 18}px` : null }, ...pintarEnLinea(enLinea(it.texto), ctx))));
    if (b.tipo === 'tabla') return pintarTabla(b, ctx);
    const piezas = enLinea(b.texto);
    // Una incrustación es una caja: el párrafo que la contiene no puede ser un <p>.
    const e = h(piezas.some((p) => p.t === 'incrustacion') ? 'div' : 'p', { class: 'parrafo' }, ...pintarEnLinea(piezas, ctx));
    return e.childNodes.length ? e : null;
  };
  return bloquesDe(texto).map(uno).filter(Boolean);
}

const contextoDe = (r) => {
  const pedidos = new Map();
  return { camino: [r.id], propio: r.archivo, traer: (id) => { if (!pedidos.has(id)) pedidos.set(id, api(`/api/recursos/${encodeURIComponent(id)}`)); return pedidos.get(id); } };
};

// Al escribir «![[» en un cuadro de texto se listan los recursos; al elegir uno, sus secciones y bloques.
// Con «[[» (sin «!») se inserta un link simple al recurso elegido (G-16).
// Solo se inserta algo que existe. Devuelve la lista de opciones, que quien llama pone debajo del cuadro.
function autocompletarIncrustaciones(area, propio = null) {
  const opciones = h('div', { class: 'opciones incrustables', hidden: true });
  let inicio = -1;
  const cerrar = () => { opciones.hidden = true; opciones.replaceChildren(); inicio = -1; };
  const insertar = (texto) => {
    if (inicio < 0) return;
    area.value = area.value.slice(0, inicio) + texto + area.value.slice(area.selectionStart);
    const cursor = inicio + texto.length;
    cerrar();
    area.focus();
    area.setSelectionRange(cursor, cursor);
  };
  const boton = (texto, dato, alPulsar) => h('button', { type: 'button', onclick: intentar(alPulsar) }, h('span', {}, texto), dato ? h('span', { class: 'tenue' }, dato) : null);
  const elegir = async (c) => {
    const { cuerpo } = await api(`/api/recursos/${encodeURIComponent(c.id)}`);
    const { secciones, bloques } = candidatosDe(cuerpo);
    const todo = () => insertar(escribirIncrustacion({ id: c.id, titulo: c.titulo }));
    if (!secciones.length && bloques.length < 2) return todo();
    poner(opciones,
      boton('Todo el recurso', c.titulo, todo),
      ...secciones.map((s) => boton(`Sección: ${s}`, null, () => insertar(escribirIncrustacion({ id: c.id, titulo: c.titulo, seccion: s })))),
      ...bloques.slice(0, 12).map((b) => boton(`Bloque: ${b.texto.slice(0, 70)}`, null, async () => {
        const { bloque } = await api(`/api/recursos/${encodeURIComponent(c.id)}/bloque`, 'POST', { texto: b.crudo });
        insertar(escribirIncrustacion({ id: c.id, titulo: c.titulo, bloque }));
      })));
  };
  area.addEventListener('input', () => {
    const antes = area.value.slice(0, area.selectionStart);
    const m = antes.match(/(!?)\[\[([^[\]\n|#]*)$/);
    if (!m) { cerrar(); return; }
    inicio = antes.length - m[0].length;
    const esLink = !m[1];
    const q = plano(m[2].trim());
    const candidatos = recursos.filter((r) => r.id !== propio && (!q || plano(r.titulo).includes(q)))
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, 8);
    const alElegir = (c) => (esLink ? () => insertar(escribirMencion({ id: c.id, titulo: c.titulo })) : () => elegir(c));
    poner(opciones, ...candidatos.map((c) => boton(c.titulo || '(sin título)', c.tipo, alElegir(c))),
      candidatos.length ? null : h('div', { class: 'vacio' }, `Ningún recurso coincide: solo se puede ${esLink ? 'enlazar' : 'incrustar'} algo que existe.`));
    opciones.hidden = false;
  });
  area.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !opciones.hidden) { e.preventDefault(); e.stopPropagation(); cerrar(); } });
  return opciones;
}

// ---------- «Deshacer» (G-06) ----------

// Cada operación que escribe queda en el historial del servidor, con su id: el aviso ofrece deshacerla, y la vista
// «Historial» también, aunque el servidor se haya reiniciado. Si algo cambió después, el servidor se niega y lo dice.
const deshacer = (id, mensaje) => (id ? { texto: 'Deshacer', hacer: intentar(async () => {
  await api('/api/deshacer', 'POST', { id });
  await cargarTodo();
  avisar(mensaje);
}) } : null);
// G-56: relacionar, la evidencia y lo de Futuros devuelven el recurso que cambió y el id de su operación.
function avisarConDeshacer({ operacion, ...recurso }, mensaje, alDeshacer) {
  actualizar(recurso);
  avisar(mensaje, false, deshacer(operacion, alDeshacer));
  if (operacion) refrescarHistorial().catch(() => {});
}

// ---------- Historial de operaciones (G-05 y G-06) ----------

let historial = { operaciones: [], recuperadas: [], respaldo: null };
let avisoDeRecuperadas = false;
let avisoDeRespaldo = null; // la fecha del último respaldo fallido ya avisado (G-55.4): cada falla se avisa una vez
// Un servidor sin G-05 y G-06 (sin reiniciar) no tiene /api/operaciones: el historial queda vacío. Uno sin G-55 no
// manda «respaldo».
const pedirHistorial = () => api('/api/operaciones').then((x) => ({ respaldo: null, ...x })).catch(() => ({ operaciones: [], recuperadas: [], respaldo: null }));
async function refrescarHistorial() {
  historial = await pedirHistorial();
  pintarArbol();
  if (estado.nodo === 'historial' && !estado.texto.trim()) pintarLista();
}
// Fecha y hora locales: el día también, para que cerca de la medianoche no se mezcle el día UTC con la hora local.
const hora = (fecha) => {
  const d = new Date(fecha);
  if (!fecha || Number.isNaN(d.getTime())) return '';
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
};

function pintarHistorial() {
  const filas = historial.operaciones.map((o) => h('div', { class: 'fila operacion' },
    h('span', { class: 'dato' }, hora(o.fecha)),
    h('span', { class: 'descripcion' }, o.descripcion,
      !o.deshecha && !o.sePuede && o.motivo ? h('span', { class: 'nota' }, o.motivo) : null),
    o.deshecha ? h('span', { class: 'dato' }, 'Deshecha')
      : o.sePuede ? h('button', { type: 'button', 'aria-label': `Deshacer: ${o.descripcion}`, onclick: intentar(async () => {
        await api('/api/deshacer', 'POST', { id: o.id });
        await cargarTodo();
        avisar(`Se deshizo: ${o.descripcion}.`);
      }) }, 'Deshacer')
      : h('span', { class: 'dato' }, 'No se puede')));
  poner($('lista'),
    h('div', { class: 'cabecera' }, h('h1', {}, 'Historial'), h('span', { class: 'tenue' }, `${historial.operaciones.length} operaciones`)),
    h('p', { class: 'tenue' }, 'Lo último que se cambió desde la aplicación, lo más reciente primero. Se puede deshacer aunque el servidor se haya reiniciado, siempre que nada haya cambiado después en esos archivos: así no se pisa un cambio nuevo.'),
    historial.recuperadas.length ? h('div', { class: 'recuperadas' },
      h('strong', {}, 'Al arrancar, el servidor encontró operaciones a medias:'),
      ...historial.recuperadas.map((x) => h('div', {}, `${x.fecha ? `${hora(x.fecha)} · ` : ''}${x.mensaje}`))) : null,
    lineaDeRespaldo(historial.respaldo),
    ...(filas.length ? filas : [h('div', { class: 'vacio' }, 'Todavía no hay operaciones guardadas.')]));
}

// El texto de una falla del respaldo que todavía no se avisó, o null; cada falla se avisa una sola vez (G-55.4).
function falloNuevoDeRespaldo(respaldo) {
  const fallo = respaldo?.error;
  if (!fallo || fallo.fecha === avisoDeRespaldo) return null;
  avisoDeRespaldo = fallo.fecha;
  return `${fallo.mensaje}. La aplicación sigue funcionando.`;
}

// El respaldo automático de lo que se cambia aquí (G-55, ADR 0031): si el último falló, a la vista y en ámbar; si no,
// cuándo fue el último y dónde quedó.
function lineaDeRespaldo(respaldo) {
  if (!respaldo || respaldo.apagado) return null;
  const sinBorrar = respaldo.noBorrados?.length ? h('div', { class: 'respaldo-fallido', role: 'status', 'data-respaldo-sin-borrar': '' },
    h('strong', {}, respaldo.noBorrados.length === 1 ? 'No se pudo borrar un respaldo viejo:' : `No se pudieron borrar ${respaldo.noBorrados.length} respaldos viejos:`),
    ...respaldo.noBorrados.map((x) => h('div', {}, `${x.carpeta} · ${x.mensaje}`)),
    h('div', {}, 'El respaldo nuevo sí se hizo; esos siguen ocupando espacio hasta que se borren a mano.')) : null;
  const linea = lineaDeRespaldoSinAvisos(respaldo);
  return sinBorrar ? h('div', {}, linea, sinBorrar) : linea;
}
function lineaDeRespaldoSinAvisos(respaldo) {
  const ultimo = respaldo.ultimo ? `El último bueno es del ${hora(respaldo.ultimo.fecha)}, en ${respaldo.ultimo.carpeta}.` : 'Todavía no hay ningún respaldo automático de esta carpeta.';
  if (respaldo.error) return h('div', { class: 'respaldo-fallido', role: 'status' },
    h('strong', {}, 'El respaldo automático falló:'),
    h('div', {}, `${hora(respaldo.error.fecha)} · ${respaldo.error.mensaje}`),
    h('div', {}, `${ultimo} La aplicación sigue funcionando; el servidor lo vuelve a intentar cada hora.`));
  return respaldo.ultimo ? h('p', { class: 'tenue respaldo' }, `Respaldo automático: una copia al día de recursos, imágenes y archivos, si algo cambió. ${ultimo}`) : null;
}

// ---------- Hoy (G-31) ----------

// Lo que pide atención hoy: la Bandeja, las revisiones que vencen y una selección de lo que lleva 90 días sin tocar.
// G-23: lo que quedó en la carpeta de entrada sin traer, con el motivo; sin rechazos, solo dónde está la carpeta.
function avisoDeEntrada({ pista = true } = {}) {
  const { carpeta, rechazados } = entrada;
  if (!rechazados.length) return pista && carpeta ? h('p', { class: 'tenue pista-entrada' }, `También llega aquí lo que sueltes en la carpeta ${carpeta}: imágenes, PDF y apuntes .md o .txt.`) : null;
  return h('div', { class: 'entrada-rechazados', role: 'status' },
    h('strong', {}, rechazados.length === 1 ? 'En la carpeta de entrada hay 1 archivo que no se trajo' : `En la carpeta de entrada hay ${rechazados.length} archivos que no se trajeron`),
    h('ul', {}, ...rechazados.map((x) => h('li', {}, `«${x.nombre}»: ${x.motivo}.`))),
    h('span', {}, `Se quedan en ${carpeta ?? 'la carpeta de entrada'}. Se traen las imágenes, los PDF y los apuntes .md o .txt de hasta 20 MB: quítalos o cámbialos y se vuelven a mirar.`));
}

function paraHoy() {
  const hoy = fechaLocal();
  const bandeja = recursos.filter(enBandeja);
  const vencidas = revisionesVencidas(recursos, hoy);
  const sinTocar = seleccionSinTocar(recursos, hoy);
  return { hoy, bandeja, vencidas, sinTocar, total: bandeja.length + vencidas.length + sinTocar.elegidos.length };
}

const MENSAJES_REPASO = { revisado: 'Revisión hecha: ya no vence.', vigente: 'Sigue vigente: no vuelve a «sin tocar» hasta dentro de 90 días.', archivado: 'Archivado: ya no aparece en «Hoy».', desarchivado: 'Desarchivado.' };
const repasar = (id, accion) => intentar(async () => {
  const nuevo = await api('/api/repaso', 'POST', { id, accion });
  actualizar(nuevo);
  avisar(MENSAJES_REPASO[accion], false, deshacer(nuevo.operacion, 'El recurso volvió a como estaba.'));
  pintar();
  refrescarHistorial().catch(() => {});
});

function pintarHoy() {
  const { hoy, bandeja, vencidas, sinTocar } = paraHoy();
  const abrir = (r) => h('button', { class: 'abrir', type: 'button', onclick: () => abrirDetalle(r.id) },
    h('span', { class: 'titulo' }, r.titulo || '(sin título)'),
    r.extracto && r.extracto !== r.titulo ? h('span', { class: 'nota' }, r.extracto) : null);
  const fila = (r, ...acciones) => h('div', { class: 'fila hoy', 'aria-current': String(estado.detalle === r.id) },
    h('span', { class: 'tipo', title: nombreTipo(r.tipo) }, nombreTipo(r.tipo)), abrir(r), ...acciones);
  const grupo = (titulo, explicacion, filas, vacio) => h('section', { class: 'grupo-hoy' },
    h('h2', {}, titulo), h('p', { class: 'tenue' }, explicacion), ...(filas.length ? filas : [h('div', { class: 'vacio' }, vacio)]));
  poner($('lista'),
    h('div', { class: 'cabecera' }, h('h1', {}, 'Hoy'), h('span', { class: 'tenue' }, hoy)),
    avisoDeEntrada({ pista: false }),
    grupo(`En la Bandeja · ${bandeja.length}`, 'Lo que entró y aún no tiene tema.',
      [...bandeja.slice(0, 5).map((r) => fila(r, h('span', { class: 'dato' }, dia(r.fecha)))),
        bandeja.length ? h('div', { class: 'linea' },
          h('button', { type: 'button', onclick: () => empezarOrden() }, 'Ordenar de a uno'),
          bandeja.length > 5 ? h('button', { type: 'button', class: 'enlace', onclick: () => irANodo('bandeja') }, `Ver las ${bandeja.length} en la Bandeja`) : null) : null].filter(Boolean),
      'La Bandeja está vacía.'),
    grupo(`Revisiones que vencen · ${vencidas.length}`, 'Recursos con fecha de revisión de hoy o anterior. La fecha se pone en el detalle, en «Repaso».',
      vencidas.map((r) => fila(r, h('span', { class: 'dato' }, r.revisar < hoy ? `vencía el ${r.revisar}` : 'vence hoy'),
        h('button', { type: 'button', 'aria-label': `Revisada: ${r.titulo}`, onclick: repasar(r.id, 'revisado') }, 'Revisada'))),
      'Nada vence hoy.'),
    grupo(`Sin tocar en ${DIAS_SIN_TOCAR} días · ${sinTocar.elegidos.length} de ${sinTocar.total}`, `Una selección del día entre lo que no se guarda desde hace más de ${DIAS_SIN_TOCAR} días. «Sigue vigente» lo da por repasado; «Archivar» lo saca de aquí. Las dos quedan registradas y se pueden deshacer.`,
      sinTocar.elegidos.map((r) => fila(r, h('span', { class: 'dato' }, dia(r.modificado || r.fecha)),
        h('button', { type: 'button', 'aria-label': `Sigue vigente: ${r.titulo}`, onclick: repasar(r.id, 'vigente') }, 'Sigue vigente'),
        h('button', { type: 'button', 'aria-label': `Archivar: ${r.titulo}`, onclick: repasar(r.id, 'archivado') }, 'Archivar'))),
      'No hay nada sin tocar hace tanto.'));
}

// ---------- Eliminar y unir ----------

function pedirEliminar(pedidos) {
  // Las opciones y consecuencias no significan nada sin su decisión: se van a la papelera con ella.
  const etapas = pedidos.flatMap((id) => (porId.get(id)?.tipo === 'decision' ? (hijosDe.get(id) ?? []).filter(esEtapa).map((x) => x.id) : []));
  const ids = [...new Set([...pedidos, ...etapas])];
  // G-34: las consecuencias a las que solo se llega por lo que se elimina. Se pregunta si van también a la papelera.
  const sinConectar = quedanSinConectar(ids, porId);
  const fuera = new Set(ids);
  const conHijos = ids.filter((id) => (hijosDe.get(id) ?? []).some((hijo) => !fuera.has(hijo.id)));
  const uno = ids.length === 1 ? porId.get(ids[0]) : null;
  const opcion = (valor, texto, marcada) => h('label', { class: 'opcion' }, h('input', { type: 'radio', name: 'hijos', value: valor, checked: marcada }), h('span', {}, texto));
  const formulario = h('form', { method: 'dialog', class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    const hijos = conHijos.length ? new FormData(formulario).get('hijos') : undefined;
    const conSiguientes = sinConectar.length && new FormData(formulario).get('siguientes') === 'papelera';
    const r = await api('/api/eliminar', 'POST', { ids: conSiguientes ? [...ids, ...sinConectar] : ids, hijos });
    cerrarDialogo();
    marcados.clear();
    await cargarTodo();
    const cuantos = r.eliminados.length === 1 ? '1 recurso enviado' : `${r.eliminados.length} recursos enviados`;
    avisar(`${cuantos} a la papelera.`, false, deshacer(r.lote, r.eliminados.length === 1 ? 'El recurso volvió a su lugar.' : 'Los recursos volvieron a su lugar.'));
  }) },
    h('p', {}, uno ? `«${uno.titulo}» irá a la papelera.` : `${ids.length} recursos irán a la papelera.`,
      ids.length > pedidos.length ? ` Se incluyen las ${ids.length - pedidos.length} opciones y consecuencias de la decisión.` : '',
      conHijos.length ? ` ${conHijos.length === 1 ? (uno ? 'Tiene' : '1 tiene') : `${conHijos.length} tienen`} recursos anidados, que no se eliminan.` : ''),
    conHijos.length ? h('fieldset', {}, h('legend', {}, '¿Qué pasa con los recursos anidados?'),
      opcion('subir', 'Suben al padre del eliminado', true),
      opcion('bandeja', 'Dejan de colgar de él (van a la Bandeja si no tienen otro padre)', false)) : null,
    sinConectar.length ? h('fieldset', {}, h('legend', {}, sinConectar.length === 1 ? 'Sale de aquí 1 consecuencia a la que no llega nada más. ¿Qué pasa con ella?' : `Salen de aquí ${sinConectar.length} consecuencias a las que no llega nada más. ¿Qué pasa con ellas?`),
      h('div', { class: 'tenue rompe' }, sinConectar.map((id) => `«${porId.get(id)?.titulo || '(sin título)'}»`).join(', ')),
      h('label', { class: 'opcion' }, h('input', { type: 'radio', name: 'siguientes', value: 'sueltas', checked: true }), h('span', {}, 'Quedan «sin conectar» en la decisión')),
      h('label', { class: 'opcion' }, h('input', { type: 'radio', name: 'siguientes', value: 'papelera' }), h('span', {}, 'También van a la papelera'))) : null,
    h('p', { class: 'tenue' }, 'Se pueden restaurar o borrar definitivamente desde «Papelera».'),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'submit', class: 'peligro' }, ids.length === 1 ? 'Eliminar' : `Eliminar ${ids.length}`)));
  abrirDialogo(pedidos.length === 1 ? 'Eliminar recurso' : 'Eliminar seleccionados', formulario);
}

function pedirUnir(origen, destino) {
  const a = porId.get(origen), b = porId.get(destino);
  const cuantos = (hijosDe.get(origen) ?? []).length;
  abrirDialogo('Unir temas',
    h('p', {}, `Lo que cuelga de «${a.titulo}» (${cuantos} ${cuantos === 1 ? 'recurso' : 'recursos'}) pasará a «${b.titulo}», y «${a.titulo}» irá a la papelera.`),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'button', class: 'principal', onclick: intentar(async () => {
        const r = await api('/api/unir', 'POST', { origen, destino });
        cerrarDialogo();
        estado.detalle = destino;
        if (estado.nodo === origen) estado.nodo = destino;
        await cargarTodo();
        avisar(`«${a.titulo}» se unió a «${b.titulo}».`, false, deshacer(r.lote, 'Los temas volvieron a estar separados.'));
      }) }, 'Unir')));
}

// ---------- Nuevo recurso ----------

// «inicial» elige la pestaña al abrir (la paleta de G-27 abre directo «Nota» o «Imagen o PDF»).
function abrirNuevoRecurso(inicial = 'link') {
  const padre = porId.has(estado.nodo) ? estado.nodo : null;
  const destino = padre ? `Se guardará en «${porId.get(padre).titulo}».` : 'Se guardará en la Bandeja, sin tema.';
  let tipo = 'link';
  let vista = null; // vista previa traída de la página, si se pidió
  let archivo = null;

  const alCrear = (nuevo, mensaje) => {
    actualizar(nuevo);
    cerrarDialogo();
    estado.detalle = nuevo.id;
    if (padre) abiertos.add(padre);
    pintar();
    avisar(mensaje);
  };
  const campo = (etiqueta, control) => h('label', { class: 'campo' }, h('span', {}, etiqueta), control);
  const pie = (texto) => h('div', { class: 'acciones' },
    h('span', { class: 'tenue', style: 'flex:1' }, destino),
    h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
    h('button', { type: 'submit', class: 'principal' }, texto));

  // --- Link ---
  const url = h('input', { type: 'url', placeholder: 'https://…', required: true, autocomplete: 'off' });
  const tituloLink = h('input', { type: 'text', placeholder: 'Si lo dejas vacío, se usa la dirección' });
  const notaLink = h('textarea', { rows: 3 });
  const repetido = h('div', { class: 'nota-form', hidden: true });
  const estadoVista = h('span', { class: 'tenue', role: 'status' });
  url.addEventListener('input', () => {
    vista = null;
    estadoVista.textContent = '';
    const clave = claveDeDireccion(url.value);
    const otro = clave && recursos.find((r) => r.url && claveDeDireccion(r.url) === clave);
    repetido.hidden = !otro;
    if (otro) repetido.replaceChildren(h('span', {}, `Esta dirección ya está guardada como «${otro.titulo}». Puedes guardarla otra vez de todos modos.`),
      h('button', { type: 'button', class: 'enlace', onclick: () => { cerrarDialogo(); abrirDetalle(otro.id); } }, 'Abrir el que ya existe'));
  });
  const traer = h('button', { type: 'button', onclick: intentar(async () => {
    if (!/^https?:\/\/\S/i.test(url.value.trim())) { estadoVista.textContent = 'Escribe primero una dirección que empiece por http:// o https://'; return; }
    traer.disabled = true;
    estadoVista.textContent = 'Consultando la página…';
    try {
      const r = await api('/api/vista-previa', 'POST', { url: url.value.trim() });
      if (!r.consultada) estadoVista.textContent = r.motivo;
      else if (r.error) estadoVista.textContent = `No se pudo leer la página (${r.error}). Puedes guardar sin vista previa.`;
      else {
        vista = r.vista;
        if (!tituloLink.value.trim() && vista.titulo) tituloLink.value = vista.titulo; // un título ya escrito no se pisa
        estadoVista.textContent = vista.descripcion ? `Listo: «${vista.descripcion.slice(0, 120)}»` : 'Listo: se trajo el título.';
      }
    } catch (e) { estadoVista.textContent = `No se pudo consultar: ${e.message}`; } finally { traer.disabled = false; }
  }) }, 'Traer datos de la página');
  const formLink = h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    const nuevo = await api('/api/recursos', 'POST', { tipo: 'link', url: url.value, titulo: tituloLink.value, cuerpo: notaLink.value, padres: padre ? [padre] : [], vistaPrevia: vista ?? undefined });
    alCrear(nuevo, 'Link guardado.');
  }) },
    campo('Dirección', url), repetido,
    h('div', { class: 'linea' }, traer, estadoVista),
    campo('Título', tituloLink), campo('Notas (opcional)', notaLink), pie('Guardar link'));

  // --- Nota ---
  const tituloNota = h('input', { type: 'text', placeholder: 'Si lo dejas vacío, se usa la primera línea' });
  const contenido = h('textarea', { rows: 8 });
  // G-28 · Plantillas de cuerpo: un apunte dentro del tema «Plantillas» (ver web/plantillas.js).
  const plantilla = h('select', { 'aria-label': 'Plantilla' });
  const sinPlantillas = h('div', { class: 'tenue' });
  let textoDePlantilla = '';
  const pintarPlantillas = () => {
    const hay = plantillasDe(recursos);
    poner(plantilla, h('option', { value: '' }, 'Ninguna'), ...hay.map((p) => h('option', { value: p.id }, p.titulo)));
    plantilla.disabled = !hay.length;
    poner(sinPlantillas, ...(hay.length ? [`Se editan como cualquier apunte, en el tema «${TEMA_DE_PLANTILLAS}».`]
      : [`No hay plantillas todavía: un apunte dentro del tema «${TEMA_DE_PLANTILLAS}» es una plantilla. `,
        h('button', { type: 'button', class: 'enlace', onclick: intentar(crearPlantillasDeEjemplo) }, 'Crear las de ejemplo (ADR, historia, tarea y retrospectiva)')]));
  };
  const crearPlantillasDeEjemplo = async () => {
    let tema = recursos.find(esTemaDePlantillas);
    if (!tema) { tema = await api('/api/recursos', 'POST', { tipo: 'tema', titulo: TEMA_DE_PLANTILLAS, padres: [] }); actualizar(tema); }
    for (const p of PLANTILLAS_DE_EJEMPLO) actualizar(await api('/api/recursos', 'POST', { tipo: 'nota', titulo: p.titulo, cuerpo: p.cuerpo, padres: [tema.id] }));
    pintarPlantillas();
    pintarArbol();
    avisar(`Plantillas creadas en el tema «${TEMA_DE_PLANTILLAS}».`);
    plantilla.focus();
  };
  plantilla.addEventListener('change', intentar(async () => {
    if (!plantilla.value) return;
    const { cuerpo } = await api(`/api/recursos/${encodeURIComponent(plantilla.value)}`);
    contenido.value = contenidoConPlantilla(contenido.value, cuerpo, textoDePlantilla);
    textoDePlantilla = contenido.value === cuerpo ? cuerpo : '';
    contenido.dispatchEvent(new Event('input'));
  }));
  pintarPlantillas();
  const formNota = h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    if (!tituloNota.value.trim() && !contenido.value.trim()) { avisar('Escribe un título o un contenido.', true); return; }
    const nuevo = await api('/api/recursos', 'POST', { tipo: 'nota', titulo: tituloNota.value, cuerpo: contenido.value, padres: padre ? [padre] : [] });
    alCrear(nuevo, 'Apunte guardado.');
  }) }, campo('Título', tituloNota), campo('Plantilla', plantilla), sinPlantillas, campo('Contenido', contenido), autocompletarIncrustaciones(contenido),
    h('span', { class: 'tenue' }, 'Admite Markdown. Escribe ![[ para incrustar otro recurso o [[ para enlazarlo.'), pie('Guardar apunte'));

  // --- Imagen o PDF ---
  const tituloArchivo = h('input', { type: 'text', placeholder: 'Si lo dejas vacío, se usa el nombre del archivo' });
  const elegido = h('div', { class: 'tenue', role: 'status' }, 'Ningún archivo elegido.');
  const selector = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,image/bmp,application/pdf', class: 'oculto', 'aria-label': 'Elegir archivo' });
  const tomar = (f) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|gif|webp|bmp)$/.test(f.type) && f.type !== 'application/pdf') { archivo = null; elegido.textContent = `«${f.name}» no es una imagen ni un PDF.`; return; }
    if (f.size > MAX_SUBIDA) { archivo = null; elegido.textContent = `«${f.name}» pesa más de 20 MB.`; return; }
    archivo = f;
    elegido.textContent = `${f.name} · ${(f.size / 1024).toFixed(0)} KB`;
  };
  selector.addEventListener('change', () => tomar(selector.files[0]));
  const zona = h('div', { class: 'zona', ondragover: (e) => { e.preventDefault(); zona.classList.add('encima'); }, ondragleave: () => zona.classList.remove('encima'),
    ondrop: (e) => { e.preventDefault(); zona.classList.remove('encima'); tomar(e.dataTransfer.files[0]); } },
    h('div', {}, 'Arrastra aquí una imagen o un PDF, o pega una imagen con Ctrl+V.'),
    h('button', { type: 'button', onclick: () => selector.click() }, 'Elegir archivo…'), selector, elegido);
  const formArchivo = h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    if (!archivo) { avisar('Elige, arrastra o pega un archivo.', true); return; }
    const consulta = new URLSearchParams({ nombre: archivo.name, titulo: tituloArchivo.value.trim() });
    if (padre) consulta.set('padre', padre);
    const r = await fetch(`/api/subir?${consulta}`, { method: 'POST', headers: { 'X-Telarana': '1', 'Content-Type': 'application/octet-stream' }, body: archivo });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(datos.error ?? `Error ${r.status}`);
    alCrear(datos, datos.tipo === 'pdf' ? 'PDF guardado.' : 'Imagen guardada.');
  }) }, zona, campo('Título', tituloArchivo), pie('Guardar archivo'));

  // --- Decisión ---
  const tituloDecision = h('input', { type: 'text', required: true, placeholder: 'La pregunta que hay que decidir' });
  const clase = h('select', {}, ...Object.entries(CLASES).map(([k, c]) => h('option', { value: k }, c.nombre)));
  const criteriosDeClase = h('span', { class: 'tenue', role: 'status' });
  const mostrarCriterios = () => {
    const c = CLASES[clase.value].criterios;
    criteriosDeClase.textContent = c.length ? `Criterios para comparar: ${c.join(' · ')}. Se pueden cambiar después.` : 'Sin criterios por defecto: los agregas tú en la decisión.';
  };
  clase.addEventListener('change', mostrarCriterios);
  mostrarCriterios();
  const formDecision = h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    const nueva = await api('/api/recursos', 'POST', { tipo: 'decision', titulo: tituloDecision.value, clase: clase.value, padres: padre ? [padre] : [] });
    actualizar(nueva);
    cerrarDialogo();
    if (padre) abiertos.add(padre);
    estado.detalle = nueva.id;
    enfocarCuadro = '';
    estado.vistaFuturos = 'mapa';
    irANodo(nueva.id); // se abre en su mapa, con el cursor listo para escribir la primera opción
    avisar('Decisión creada. Agrega sus opciones.');
  }) }, campo('Decisión', tituloDecision), campo('Tipo de decisión', clase), criteriosDeClase, pie('Crear decisión'));

  const formularios = { link: formLink, nota: formNota, archivo: formArchivo, decision: formDecision };
  const nombres = { link: 'Link', nota: 'Apunte', archivo: 'Imagen o PDF', decision: 'Decisión' };
  const cuerpo = h('div', {});
  const pestanas = h('div', { class: 'filtros', role: 'group', 'aria-label': 'Tipo de recurso' });
  const elegir = (t) => {
    tipo = t;
    pestanas.replaceChildren(...Object.keys(formularios).map((k) => h('button', { class: 'ficha', type: 'button', 'aria-pressed': String(k === tipo), onclick: () => elegir(k) }, nombres[k])));
    cuerpo.replaceChildren(formularios[tipo]);
    formularios[tipo].querySelector('input:not([type="file"]), textarea')?.focus();
  };
  // Pegar una imagen en cualquier parte del formulario la toma como archivo.
  const alPegar = (e) => {
    const imagen = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/') || f.type === 'application/pdf');
    if (!imagen) return;
    e.preventDefault();
    elegir('archivo');
    tomar(imagen);
  };
  $('dialogo').addEventListener('paste', alPegar);
  alCerrarDialogo = () => $('dialogo').removeEventListener('paste', alPegar);
  abrirDialogo('Nuevo recurso', pestanas, cuerpo);
  elegir(Object.hasOwn(formularios, inicial) ? inicial : 'link');
}

// ---------- Árbol ----------

function pintarArbol() {
  const nav = $('arbol');
  const abierta = porId.get(estado.nodo);
  const decisionSuelta = abierta?.tipo === 'decision' && abierta.padres.length === 0; // está en «Futuros», no en un tema
  const boton = (id, nombre, cuenta, nivel = 0, conFlecha = false) => {
    const fila = h('div', { style: `display:flex;align-items:center;padding-left:${nivel * 14}px` });
    fila.append(conFlecha
      ? h('button', { class: 'flecha', type: 'button', 'aria-label': `${abiertos.has(id) ? 'Plegar' : 'Desplegar'} ${nombre}`, 'aria-expanded': String(abiertos.has(id)), onclick: () => { abiertos.has(id) ? abiertos.delete(id) : abiertos.add(id); pintarArbol(); } }, abiertos.has(id) ? '▾' : '▸')
      : h('span', { class: 'flecha' }));
    fila.append(h('button', { class: 'nodo', type: 'button', 'aria-current': String(estado.nodo === id || (id === 'futuros' && decisionSuelta) || (id === 'bandeja' && estado.nodo === 'ordenar')), onclick: () => irANodo(id) },
      h('span', { class: 'nombre' }, nombre), h('span', { class: 'cuenta' }, String(cuenta))));
    return fila;
  };
  const rama = (r, nivel, camino) => {
    if (camino.has(r.id)) return [];
    const sub = (hijosDe.get(r.id) ?? []).filter(esContenedor).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    // El mismo número que la lista al abrir el tema (ver contenidoDe).
    const total = r.tipo === 'decision' ? (hijosDe.get(r.id) ?? []).length : contenidoDe(r.id).length;
    const filas = [boton(r.id, r.titulo, total, nivel, sub.length > 0)];
    if (abiertos.has(r.id)) for (const s of sub) filas.push(...rama(s, nivel + 1, new Set([...camino, r.id])));
    return filas;
  };
  const raices = recursos.filter((r) => esContenedor(r) && r.padres.length === 0 && r.tipo !== 'decision').sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
  poner(nav,
    boton('hoy', 'Hoy', paraHoy().total),
    boton('bandeja', 'Bandeja', recursos.filter(enBandeja).length),
    boton('todos', 'Todos', recursos.length),
    boton('futuros', 'Futuros', recursos.filter((r) => r.tipo === 'decision').length),
    boton('huecos', 'Huecos', trazabilidad(recursos).total),
    boton('papelera', 'Papelera', papelera.length),
    boton('historial', 'Historial', historial.operaciones.filter((o) => o.sePuede).length),
    ...(esquema.vistas.length || esquema.errores.vistas ? [h('div', { class: 'separador' }, 'Vistas'),
      ...[...esquema.vistas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((v) => boton(`vista:${v.id}`, v.nombre, resultadosDe(v).length)),
      esquema.errores.vistas ? h('div', { class: 'vacio' }, esquema.errores.vistas) : null] : []),
    h('div', { class: 'separador' }, 'Temas'),
    ...(raices.length ? raices.flatMap((r) => rama(r, 0, new Set())) : [h('div', { class: 'vacio' }, 'Aún no hay temas. Crea uno y anida recursos en él.')]),
  );
}

// ---------- Papelera ----------

function pedirBorrarDefinitivo(archivos) {
  const uno = archivos.length === 1 ? papelera.find((e) => e.archivo === archivos[0]) : null;
  abrirDialogo('Borrar definitivamente',
    h('p', {}, uno ? `«${uno.titulo}» se borrará del disco.` : `${archivos.length} entradas se borrarán del disco, con sus imágenes o PDF.`),
    h('p', {}, h('strong', {}, 'Esto no se puede deshacer.')),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'button', class: 'peligro', onclick: intentar(async () => {
        const r = await api('/api/papelera/borrar', 'POST', { archivos });
        cerrarDialogo();
        marcadosPapelera.clear();
        await cargarTodo();
        avisar(r.borrados === 1 ? '1 entrada borrada definitivamente.' : `${r.borrados} entradas borradas definitivamente.`);
      }) }, archivos.length === 1 ? 'Borrar definitivamente' : `Borrar ${archivos.length} definitivamente`)));
}

// Detalle de solo lectura de una entrada de la papelera (C-08): se ve, se restaura o se borra; no se edita.
async function abrirDePapelera(archivo) {
  estado.enPapelera = archivo;
  pintarLista();
  await intentar(pintarDetalle)();
}

async function pintarDetalleDePapelera(caja) {
  const pedido = estado.enPapelera;
  if (!pedido || !papelera.some((e) => e.archivo === pedido)) { estado.enPapelera = null; caja.replaceChildren(); return; }
  const r = await api(`/api/papelera/${encodeURIComponent(pedido)}`);
  if (estado.enPapelera !== pedido || estado.nodo !== 'papelera') return;
  const seccion = (titulo, ...contenido) => h('section', { class: 'seccion' }, titulo ? h('h2', {}, titulo) : null, ...contenido);
  const urlSegura = r.url && /^https?:\/\//i.test(r.url) ? r.url : null;
  const esImagen = r.rutaAdjunto && /^\/(papelera\/)?imagenes\//.test(r.rutaAdjunto);
  const metas = Object.entries(r.metacampos);
  const cerrar = () => { estado.enPapelera = null; caja.replaceChildren(); pintarLista(); };
  poner(caja,
    seccion(null,
      h('div', { class: 'aviso-papelera' }, 'En la papelera · solo lectura'),
      h('div', { class: 'tenue' }, `${nombreTipo(r.tipo)}${r.fecha ? ` · ${dia(r.fecha)}` : ''}`),
      h('h2', { class: 'titulo-solo' }, r.titulo || '(sin título)'),
      urlSegura ? h('a', { class: 'rompe', href: urlSegura, target: '_blank', rel: 'noopener noreferrer' }, urlSegura) : (r.url ? h('span', { class: 'rompe' }, r.url) : null),
      esImagen ? h('img', { class: 'vista', src: r.rutaAdjunto, alt: r.titulo }) : null,
      r.rutaAdjunto && !esImagen ? h('a', { href: r.rutaAdjunto, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir el PDF en otra pestaña') : null,
      r.archivo && !r.rutaAdjunto ? h('span', { class: 'tenue' }, 'Su imagen o PDF ya no está en el disco.') : null),
    seccion('Estaba en', r.padres.length
      ? h('div', { class: 'chips' }, ...r.padres.map((p) => h('span', { class: 'chip' }, porId.get(p)?.titulo ?? '(tema que ya no existe)')))
      : h('span', { class: 'tenue' }, 'La Bandeja.'),
      h('span', { class: 'tenue' }, 'Al restaurar vuelve a los que aún existen.')),
    // G-32: lo que colgaba de él al eliminarlo y sigue existiendo vuelve a colgar de él al restaurarlo.
    r.contenia?.length ? seccion(`Contenía · ${r.contenia.length}`,
      h('div', { class: 'relaciones' }, ...r.contenia.map((id) => h('span', {}, porId.get(id)?.titulo || '(sin título)'))),
      h('span', { class: 'tenue' }, 'Al restaurarlo vuelven a colgar de él. Si alguno se movió a otro tema mientras tanto, conserva ese tema.')) : null,
    r.vistaPrevia && (r.vistaPrevia.descripcion || r.vistaPrevia.titulo) ? seccion(`Vista previa${r.vistaPrevia.sitio ? ` · ${r.vistaPrevia.sitio}` : ''}`,
      r.vistaPrevia.titulo && r.vistaPrevia.titulo !== r.titulo ? h('strong', {}, r.vistaPrevia.titulo) : null,
      r.vistaPrevia.descripcion ? h('div', {}, r.vistaPrevia.descripcion) : null) : null,
    metas.length ? seccion('Metacampos', ...metas.map(([k, v]) => h('div', {}, h('strong', {}, `${k}: `), String(v)))) : null,
    seccion('Notas', r.cuerpo.trim() ? h('div', { class: 'md' }, ...pintarMarkdown(r.cuerpo, contextoDe(r))) : h('span', { class: 'tenue' }, 'Sin notas.')),
    seccion(null, h('div', { class: 'ruta' }, `datos/_papelera/${r.archivoMd}`),
      h('div', { class: 'linea' },
        h('button', { class: 'enlace', type: 'button', onclick: cerrar }, 'Cerrar'),
        h('span', { style: 'flex:1' }),
        h('button', { type: 'button', onclick: intentar(async () => {
          const hecho = await api('/api/papelera/restaurar', 'POST', { archivos: [r.archivoMd] });
          marcadosPapelera.delete(r.archivoMd);
          estado.enPapelera = null;
          await cargarTodo();
          avisar(`1 recurso restaurado.${textoDeReanidados(hecho.reanidados)}`);
        }) }, 'Restaurar'),
        h('button', { class: 'peligro', type: 'button', onclick: () => pedirBorrarDefinitivo([r.archivoMd]) }, 'Borrar definitivamente'))),
  );
}

// G-32: cuántos recursos volvieron a colgar de lo restaurado. Un servidor sin G-32 no lo dice: no se agrega nada.
const textoDeReanidados = (n) => (n ? ` ${n === 1 ? '1 recurso volvió' : `${n} recursos volvieron`} a colgar de lo restaurado.` : '');

function pintarPapelera() {
  const q = plano(estado.texto.trim());
  const tipoDe = (e) => e.tipo || 'sin tipo';
  const tipos = [...new Set(papelera.map(tipoDe))].sort();
  if (!tipos.includes(estado.tipo)) estado.tipo = '';
  const visibles = papelera.filter((e) => (!estado.tipo || tipoDe(e) === estado.tipo) && (!q || [e.titulo, e.url ?? '', e.archivo].some((t) => plano(t).includes(q))));
  const ficha = (texto, activo, alPulsar) => h('button', { class: 'ficha', type: 'button', 'aria-pressed': String(activo), onclick: alPulsar }, texto);
  const filtros = tipos.length > 1 ? h('div', { class: 'filtros' },
    ficha('Todos', !estado.tipo, () => { estado.tipo = ''; estado.pagina = 1; pintarLista(); }),
    ...tipos.map((t) => ficha(`${t} · ${papelera.filter((e) => tipoDe(e) === t).length}`, estado.tipo === t, () => { estado.tipo = t; estado.pagina = 1; pintarLista(); }))) : null;
  const paginas = Math.max(1, Math.ceil(visibles.length / estado.porPagina));
  estado.pagina = Math.min(Math.max(1, estado.pagina), paginas);
  const desde = (estado.pagina - 1) * estado.porPagina;
  const mostrados = visibles.slice(desde, desde + estado.porPagina);
  const restaurar = intentar(async () => {
    const r = await api('/api/papelera/restaurar', 'POST', { archivos: [...marcadosPapelera] });
    marcadosPapelera.clear();
    await cargarTodo();
    avisar(`${r.restaurados.length === 1 ? '1 recurso restaurado.' : `${r.restaurados.length} recursos restaurados.`}${textoDeReanidados(r.reanidados)}`);
  });
  const lote = marcadosPapelera.size ? h('div', { class: 'lote' },
    h('strong', {}, `${marcadosPapelera.size} ${marcadosPapelera.size === 1 ? 'seleccionada' : 'seleccionadas'}`),
    h('span', { style: 'flex:1' }),
    h('button', { type: 'button', onclick: restaurar }, 'Restaurar'),
    h('button', { type: 'button', class: 'peligro', onclick: () => pedirBorrarDefinitivo([...marcadosPapelera]) }, 'Borrar definitivamente'),
    h('button', { type: 'button', onclick: () => { marcadosPapelera.clear(); pintarLista(); } }, 'Quitar selección'),
  ) : null;
  const irA = (p) => { estado.pagina = p; pintarLista(); $('lista').scrollIntoView({ block: 'nearest' }); };
  const paginador = paginas > 1 ? h('div', { class: 'paginador' },
    h('span', { class: 'tenue' }, `${desde + 1}–${desde + mostrados.length} de ${visibles.length}`),
    h('span', { style: 'flex:1' }),
    h('button', { type: 'button', disabled: estado.pagina <= 1, onclick: () => irA(estado.pagina - 1) }, 'Anterior'),
    h('span', {}, `Página ${estado.pagina} de ${paginas}`),
    h('button', { type: 'button', disabled: estado.pagina >= paginas, onclick: () => irA(estado.pagina + 1) }, 'Siguiente'),
  ) : null;
  const filas = mostrados.map((e) => h('div', { class: 'fila', 'aria-current': String(estado.enPapelera === e.archivo) },
    h('input', { type: 'checkbox', checked: marcadosPapelera.has(e.archivo), 'aria-label': `Seleccionar ${e.titulo}`, onchange: (ev) => { ev.target.checked ? marcadosPapelera.add(e.archivo) : marcadosPapelera.delete(e.archivo); pintarLista(); } }),
    h('span', { class: 'tipo' }, e.tipo || '—'),
    h('button', { class: 'abrir', type: 'button', onclick: () => abrirDePapelera(e.archivo) }, h('span', { class: 'titulo' }, e.titulo), h('span', { class: 'nota' }, e.archivo)),
    h('span', { class: 'dato' }, e.url ? dominio(e.url) : ''),
    h('span', { class: 'dato' }, e.conAdjunto ? 'con archivo' : ''),
  ));
  poner($('lista'),
    h('div', { class: 'cabecera' },
      h('h1', {}, 'Papelera'),
      h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
        h('span', { class: 'tenue' }, `${visibles.length} de ${papelera.length}`),
        visibles.length ? h('button', { type: 'button', onclick: () => { for (const e of visibles) marcadosPapelera.add(e.archivo); pintarLista(); } }, visibles.length === papelera.length ? 'Seleccionar todo' : `Seleccionar los ${visibles.length} que coinciden`) : null)),
    h('p', { class: 'tenue' }, 'Lo eliminado queda aquí hasta que lo restaures o lo borres definitivamente. Al restaurar un tema, lo que tenía anidado no vuelve a colgar de él.'),
    filtros, lote,
    ...(filas.length ? filas : [h('div', { class: 'vacio' }, papelera.length ? 'Ninguna entrada coincide con el filtro.' : 'La papelera está vacía.')]),
    paginador,
  );
}

// ---------- Futuros (ADR 0012) ----------

const decisionDe = (r) => r.padres.map((p) => porId.get(p)).find((p) => p?.tipo === 'decision') ?? null;
const evidenciaDe = (r) => (r.relaciones ?? []).filter((x) => x.tipo === 'evidencia');
// Subdecisiones: las decisiones que abre una etapa, y en una línea cómo va cada una.
const subdecisionesDe = (r) => (r.relaciones ?? []).filter((x) => x.tipo === 'abre').map((x) => porId.get(x.a)).filter(Boolean);
function resumenDeDecision(d) {
  const { futuros } = futurosDe(d.id, porId);
  const elegido = futuros.find((f) => f.estado === 'elegido');
  if (elegido) return `Elegido: ${elegido.etapas.map((e) => porId.get(e.id)?.titulo).join(' → ')}`;
  return futuros.length ? `${futuros.length} ${futuros.length === 1 ? 'futuro' : 'futuros'}, sin elegir` : 'Sin opciones todavía';
}
const fichaDeSubdecision = (d) => h('button', { class: 'subdecision', type: 'button', title: 'Abrir el mapa de esta decisión', onclick: () => irANodo(d.id) },
  h('span', { class: 'dato' }, '↳ Abre la decisión'), h('span', { class: 'texto' }, d.titulo), h('span', { class: 'dato' }, resumenDeDecision(d)));

function pedirSubdecision(etapa) {
  const madre = decisionDe(etapa);
  const titulo = h('input', { type: 'text', required: true, maxLength: 200, placeholder: 'La pregunta que se abre aquí' });
  const clase = h('select', {}, ...Object.entries(CLASES).map(([k, c]) => h('option', { value: k, selected: k === (madre?.clase ?? 'libre') }, c.nombre)));
  abrirDialogo('Abrir otra decisión', h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    const { origen, ...nueva } = await api('/api/recursos', 'POST', { tipo: 'decision', titulo: titulo.value, clase: clase.value, desde: etapa.id });
    actualizar(nueva, origen);
    cerrarDialogo();
    pintar();
    avisar('Decisión abierta. Entra a ella desde la tarjeta para agregar sus opciones.');
  }) },
    h('p', { class: 'tenue' }, `«${etapa.titulo}» abre una decisión nueva, con su propio mapa.`),
    h('label', { class: 'campo' }, h('span', {}, 'Decisión'), titulo),
    h('label', { class: 'campo' }, h('span', {}, 'Tipo de decisión'), clase),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'submit', class: 'principal' }, 'Abrir decisión'))));
  titulo.focus();
}
function textoDeEvidencia(r) {
  const e = evidenciaDe(r);
  const favor = e.filter((x) => x.sentido === 'a_favor').length, contra = e.length - favor;
  return [favor ? `${favor} a favor` : '', contra ? `${contra} en contra` : ''].filter(Boolean).join(' · ') || 'Sin evidencia';
}

// Formulario para una opción (dentro de una decisión) o una consecuencia (a partir de una etapa).
function pedirEtapa({ decision = null, desde = null }) {
  const titulo = h('input', { type: 'text', required: true, placeholder: desde ? 'Qué pasa después' : 'Un camino posible' });
  const condicion = h('input', { type: 'text', placeholder: 'Por ejemplo: solo si hay varios usuarios' });
  const formulario = h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    const { origen, ...nueva } = await api('/api/recursos', 'POST', desde
      ? { tipo: 'consecuencia', titulo: titulo.value, desde: desde.id, condicion: condicion.value }
      : { tipo: 'opcion', titulo: titulo.value, decision: decision.id });
    actualizar(...[nueva, origen].filter(Boolean));
    cerrarDialogo();
    estado.detalle = nueva.id;
    pintar();
    avisar(desde ? 'Consecuencia agregada.' : 'Opción agregada.');
  }) },
    h('p', { class: 'tenue' }, desde ? `«${desde.titulo}» lleva a…` : `Opción de «${decision.titulo}».`),
    h('label', { class: 'campo' }, h('span', {}, desde ? 'Consecuencia' : 'Opción'), titulo),
    desde ? h('label', { class: 'campo' }, h('span', {}, 'Condición (opcional)'), condicion) : null,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'submit', class: 'principal' }, desde ? 'Agregar consecuencia' : 'Agregar opción')));
  abrirDialogo(desde ? 'Nueva consecuencia' : 'Nueva opción', formulario);
  titulo.focus();
}

// Descartar y elegir (E-F). Lo que devuelve el servidor es el recurso que cambió: la etapa o la decisión.
const ESTADOS = { abierto: 'Abierto', elegido: 'Elegido', descartado: 'Descartado' };
const accionDeFuturo = (ruta, mensaje, alDeshacer) => intentar(async (datos) => { avisarConDeshacer(await api(`/api/futuros/${ruta}`, 'POST', datos), mensaje, alDeshacer); pintar(); });
const reabrirEtapa = accionDeFuturo('reabrir', 'Reabierta: sus futuros vuelven a estar abiertos.', 'La etapa volvió a quedar descartada.');
const tituloDeCamino = (ids) => ids.map((id) => porId.get(id)?.titulo || '(sin título)').join(' → ');

function pedirMotivo({ titulo, explicacion, obligatorio, boton, alGuardar }) {
  const motivo = h('textarea', { rows: 3, required: obligatorio, maxLength: 500 });
  abrirDialogo(titulo, h('form', { class: 'formulario', onsubmit: intentar(async (e) => {
    e.preventDefault();
    await alGuardar(motivo.value);
    cerrarDialogo();
    pintar();
  }) },
    ...explicacion.map((t) => h('p', {}, t)),
    h('label', { class: 'campo' }, h('span', {}, obligatorio ? 'Por qué' : 'Por qué (opcional)'), motivo),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'submit', class: 'principal' }, boton))));
  motivo.focus();
}

function pedirDescarte(etapa) {
  const decision = decisionDe(etapa);
  const pasan = decision ? futurosDe(decision.id, porId).futuros.filter((f) => f.etapas.some((e) => e.id === etapa.id)).length : 0;
  pedirMotivo({
    titulo: 'Descartar', obligatorio: true, boton: 'Descartar',
    explicacion: [`«${etapa.titulo}» quedará descartada${pasan > 1 ? `, y con ella los ${pasan} futuros que pasan por esta etapa.` : pasan === 1 ? ', y con ella el futuro que pasa por esta etapa.' : '.'} Se puede reabrir después.`],
    alGuardar: async (motivo) => avisarConDeshacer(await api('/api/futuros/descartar', 'POST', { etapa: etapa.id, motivo }), 'Descartada.', 'La etapa volvió a estar abierta.'),
  });
}

// Reabrir (G-15): la elección pasa al historial de la decisión, con la fecha y el porqué del cambio.
function pedirReapertura(decision) {
  pedirMotivo({
    titulo: 'Reabrir la decisión', obligatorio: false, boton: 'Reabrir',
    explicacion: [`Elegido: ${decision.elegido?.texto || tituloDeCamino(decision.elegido?.camino ?? [])}`,
      'La elección pasa al historial de la decisión, con la fecha de hoy y el porqué, y la decisión queda abierta para volver a elegir.'],
    alGuardar: async (motivo) => avisarConDeshacer(await api('/api/futuros/quitar-eleccion', 'POST', { decision: decision.id, motivo }), 'Decisión reabierta: la elección anterior quedó en su historial.', 'La elección volvió, y su historial quedó como estaba.'),
  });
}
// Quién reemplaza a una decisión (G-15): las relaciones «reemplaza» que llegan a ella (G-17).
const reemplazadaPor = (id) => (vinculadoPor.get(id) ?? []).filter((x) => x.tipo === 'reemplaza').map((x) => x.de).filter((x) => porId.has(x));

function pedirEleccion(decision, camino) {
  const descartados = futurosDe(decision.id, porId).futuros.filter((f) => f.estado === 'descartado').length;
  pedirMotivo({
    titulo: 'Elegir este futuro', obligatorio: false, boton: 'Elegir',
    explicacion: [tituloDeCamino(camino),
      `Queda registrado con la fecha de hoy${descartados ? ` y con ${descartados === 1 ? 'el futuro descartado' : `los ${descartados} futuros descartados`} hasta ahora` : ''}.${decision.elegido ? ' Reemplaza la elección anterior.' : ''}`],
    alGuardar: async (motivo) => avisarConDeshacer(await api('/api/futuros/elegir', 'POST', { decision: decision.id, camino, motivo }), 'Futuro elegido.', 'La decisión quedó como estaba antes de elegir.'),
  });
}

// Lo que comparten el mapa y las filas: título, cambio de vista, cuentas por estado y avisos.
function marcoDeFuturos(decision, { futuros, sueltas, cortado, eleccionPerdida }, ...contenido) {
  const criterios = decision.criterios ?? [];
  const cuantos = (estadoDe) => futuros.filter((f) => f.estado === estadoDe).length;
  const cuenta = (estadoDe, uno, varios) => (cuantos(estadoDe) ? h('span', { class: `cuenta-futuros ${estadoDe}` }, h('strong', {}, String(cuantos(estadoDe))), ` ${cuantos(estadoDe) === 1 ? uno : varios}`) : null);
  const vista = (clave, nombre) => h('button', { class: 'ficha', type: 'button', 'aria-pressed': String(estado.vistaFuturos === clave), onclick: () => { estado.vistaFuturos = clave; pintarLista(); } }, nombre);
  poner($('lista'),
    h('div', { class: 'cabecera' },
      h('div', {}, h('button', { class: 'enlace', type: 'button', onclick: () => irANodo('futuros') }, '‹ Futuros'), h('h1', {}, decision.titulo),
        reemplazadaPor(decision.id).length ? h('div', { class: 'reemplazo-aviso' }, h('span', {}, 'Reemplazada por '),
          ...reemplazadaPor(decision.id).map((x) => h('button', { class: 'enlace', type: 'button', onclick: () => irANodo(x) }, porId.get(x).titulo))) : null,
        // Si es una subdecisión, de qué etapa sale y un camino de vuelta a la decisión madre.
        ...[...(abiertaPor.get(decision.id) ?? [])].map((id) => porId.get(id)).filter((e) => e && decisionDe(e)).map((e) => h('div', { class: 'sale-de' },
          h('span', { class: 'tenue' }, `Sale de «${e.titulo}» en `),
          h('button', { class: 'enlace', type: 'button', onclick: () => { estado.detalle = e.id; irANodo(decisionDe(e).id); } }, decisionDe(e).titulo)))),
      h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
        h('span', { class: 'vistas', role: 'group', 'aria-label': 'Cómo ver los futuros' }, vista('mapa', 'Mapa'), vista('filas', 'Filas')),
        estado.vistaFuturos === 'filas' ? h('button', { type: 'button', class: 'principal', onclick: () => pedirEtapa({ decision }) }, 'Agregar opción') : null,
        h('button', { type: 'button', onclick: () => abrirDetalle(decision.id) }, 'Ver la decisión'),
        h('button', { type: 'button', onclick: () => { estado.comoLista = true; pintarLista(); } }, 'Ver como lista'))),
    h('div', { class: 'filtros' },
      h('span', { class: 'cuenta-futuros' }, h('strong', {}, String(futuros.length)), futuros.length === 1 ? ' futuro' : ' futuros'),
      cuenta('elegido', 'elegido', 'elegidos'), cuenta('descartado', 'descartado', 'descartados'), cuantos('abierto') < futuros.length ? cuenta('abierto', 'abierto', 'abiertos') : null,
      h('span', { class: 'tenue' }, criterios.length ? `Criterios: ${criterios.join(' · ')}` : 'Sin criterios: se agregan en «Ver la decisión».')),
    eleccionPerdida ? h('div', { class: 'nota-form', style: 'margin:0 6px 10px' },
      h('span', {}, `La elección guardada («${decision.elegido.texto}») ya no coincide con ningún futuro: el camino cambió después de elegirlo.`),
      h('button', { type: 'button', onclick: () => pedirReapertura(decision) }, 'Reabrir la decisión')) : null,
    ...contenido,
    cortado ? h('p', { class: 'tenue' }, `Se muestran los primeros ${futuros.length} futuros: hay más combinaciones de las que caben aquí.`) : null,
    sueltas.length ? h('section', { class: 'futuro' },
      h('div', { class: 'futuro-cabeza' }, h('span', { class: 'futuro-nombre' }, `Consecuencias sin conectar · ${sueltas.length}`)),
      h('span', { class: 'tenue' }, 'Ninguna opción lleva a ellas. Ábrelas para conectarlas desde otra etapa o eliminarlas.'),
      h('div', { class: 'camino' }, ...sueltas.map((id) => h('button', { class: 'etapa', type: 'button', 'aria-current': String(estado.detalle === id), onclick: () => abrirDetalle(id) },
        h('span', { class: 'texto' }, porId.get(id).titulo || '(sin título)'), h('span', { class: 'dato' }, textoDeEvidencia(porId.get(id))))))) : null,
  );
}

// ---------- Futuros: mapa (se crea escribiendo, sin diálogos) ----------

const plegadas = new Set(); // ramas plegadas: la clave es el camino de ids hasta la etapa
let agregando = null; // clave de la etapa a la que se le está escribiendo una consecuencia
let enfocarCuadro = null; // tras pintar, el cuadro de escritura que recibe el cursor ('' es el de opciones)
let claseNueva = 'tecnica'; // tipo marcado para la próxima decisión

// Las opciones a la izquierda y lo que sigue a cada una hacia la derecha. Cada punta es un futuro.
function pintarMapa(decision) {
  const v = futurosDe(decision.id, porId);
  const criterios = decision.criterios ?? [];
  // Los caminos que empiezan igual se juntan en una sola rama.
  const raiz = { hijos: [] };
  v.futuros.forEach((f, n) => {
    let nodo = raiz;
    f.etapas.forEach((e, i) => {
      let hijo = nodo.hijos.find((x) => x.id === e.id);
      if (!hijo) nodo.hijos.push(hijo = { id: e.id, condicion: e.condicion, clave: f.etapas.slice(0, i + 1).map((x) => x.id).join('>'), hijos: [] });
      nodo = hijo;
    });
    nodo.futuro = { ...f, n: n + 1 };
  });
  const claveElegida = decision.elegido && !v.eleccionPerdida ? decision.elegido.camino.join('>') : '';
  const puntas = (nodo) => (nodo.hijos.length ? nodo.hijos.reduce((suma, x) => suma + puntas(x), 0) : 1);

  // Cuadro para escribir una opción (desde = null) o lo que pasa después de una etapa. Enter guarda y deja listo el siguiente.
  const cuadro = (desde, clave) => {
    const titulo = h('input', { type: 'text', class: 'nueva-etapa', maxLength: 200, 'aria-label': desde ? `Qué pasa después de ${desde.titulo}` : 'Opción nueva',
      placeholder: desde ? '¿Qué pasa después?' : raiz.hijos.length ? 'Otra opción…' : 'Escribe la primera opción y pulsa Enter' });
    const condicion = desde ? h('input', { type: 'text', class: 'nueva-condicion', maxLength: 300, placeholder: 'Solo si… (opcional)', 'aria-label': 'Condición para que pase' }) : null;
    const cerrar = () => { agregando = null; pintarLista(); };
    return h('form', { class: 'rama cuadro', 'data-cuadro': clave,
      onkeydown: (e) => { if (e.key === 'Escape' && desde) { e.preventDefault(); cerrar(); } },
      onsubmit: intentar(async (e) => {
        e.preventDefault();
        if (!titulo.value.trim()) { titulo.focus(); return; }
        const { origen, ...nueva } = await api('/api/recursos', 'POST', desde
          ? { tipo: 'consecuencia', titulo: titulo.value, desde: desde.id, condicion: condicion.value }
          : { tipo: 'opcion', titulo: titulo.value, decision: decision.id });
        actualizar(...[nueva, origen].filter(Boolean));
        enfocarCuadro = clave;
        pintar();
      }) },
      titulo, condicion,
      h('button', { type: 'submit', class: 'principal' }, 'Agregar'),
      // Lo escrito no es una consecuencia sino otra pregunta por decidir: se abre como subdecisión de esta etapa.
      desde ? h('button', { type: 'button', title: 'Lo escrito es otra pregunta por decidir: se abre como una decisión propia, con su mapa', onclick: intentar(async () => {
        if (!titulo.value.trim()) { titulo.focus(); return; }
        const { origen, ...nueva } = await api('/api/recursos', 'POST', { tipo: 'decision', titulo: titulo.value, desde: desde.id });
        actualizar(nueva, origen);
        agregando = null;
        pintar();
        avisar('Decisión abierta. Entra a ella desde la tarjeta para agregar sus opciones.');
      }) }, 'Es otra decisión') : null,
      desde ? h('button', { type: 'button', 'aria-label': 'Cerrar', title: 'Cerrar (Esc)', onclick: cerrar }, '✕') : null);
  };

  // La punta de un camino: qué futuro es, su estado y qué se puede hacer con él.
  const fin = (f) => {
    const camino = f.etapas.map((e) => e.id);
    const acciones = f.estado === 'elegido' ? [h('button', { type: 'button', onclick: () => pedirReapertura(decision) }, 'Reabrir la decisión')]
      : f.estado === 'descartado' ? [h('button', { type: 'button', onclick: () => reabrirEtapa({ etapa: f.descartadaEn }) }, 'Reabrir')]
      : [h('button', { type: 'button', class: 'elegir', 'aria-label': `Elegir el futuro ${f.n}`, onclick: () => pedirEleccion(decision, camino) }, 'Elegir'),
        h('button', { type: 'button', 'aria-label': `Descartar el futuro ${f.n}`, onclick: () => pedirDescarte(porId.get(camino.at(-1))) }, 'Descartar')];
    return h('div', { class: `rama fin ${f.estado}`, role: 'group', 'aria-label': `Futuro ${f.n}` },
      h('span', { class: 'futuro-estado' }, `Futuro ${f.n} · ${ESTADOS[f.estado]}`), ...acciones,
      f.motivo ? h('span', { class: 'motivo' }, f.motivo) : null);
  };

  const rama = (nodo) => {
    const r = porId.get(nodo.id);
    const plegada = plegadas.has(nodo.clave);
    const e = evidenciaDe(r);
    const favor = e.filter((x) => x.sentido === 'a_favor').length, contra = e.length - favor;
    const marcas = [
      r.descartada ? 'Descartada' : '', favor ? `▲ ${favor} a favor` : '', contra ? `▼ ${contra} en contra` : '',
      ...criterios.filter((c) => r.metacampos[c]).map((c) => `${c}: ${r.metacampos[c]}`),
      (vieneDe.get(r.id)?.size ?? 0) > 1 ? '↔ compartida' : '',
    ].filter(Boolean);
    const enElegido = claveElegida === nodo.clave || claveElegida.startsWith(`${nodo.clave}>`);
    const hijos = plegada ? [] : nodo.hijos.map(rama);
    if (!plegada && agregando === nodo.clave) hijos.push(cuadro(r, nodo.clave));
    else if (!plegada && nodo.futuro) hijos.push(fin(nodo.futuro));
    return h('div', { class: `rama${r.descartada ? ' apagada' : ''}` },
      h('div', { class: 'carta-fila' },
        h('div', { class: 'carta-pila' },
          h('button', { class: `etapa carta${r.tipo === 'opcion' ? ' opcion' : ''}${r.descartada ? ' descartada' : ''}${enElegido ? ' en-elegido' : ''}`, type: 'button', title: 'Abrir: evidencia, criterios y notas',
            'aria-current': String(estado.detalle === r.id), onclick: () => abrirDetalle(r.id) },
            nodo.condicion ? h('span', { class: 'condicion' }, nodo.condicion) : null,
            h('span', { class: 'texto' }, r.titulo || '(sin título)'),
            marcas.length ? h('span', { class: 'dato' }, marcas.join(' · ')) : null),
          ...subdecisionesDe(r).map(fichaDeSubdecision)),
        h('button', { class: 'mas', type: 'button', 'aria-label': `Agregar qué pasa después de ${r.titulo}`, title: 'Agregar lo que pasa después',
          onclick: () => { agregando = nodo.clave; plegadas.delete(nodo.clave); enfocarCuadro = nodo.clave; pintarLista(); } }, '+'),
        nodo.hijos.length ? h('button', { class: 'plegar', type: 'button', 'aria-expanded': String(!plegada), 'aria-label': `${plegada ? 'Desplegar' : 'Plegar'} lo que sigue a ${r.titulo}`,
          title: plegada ? 'Desplegar' : 'Plegar', onclick: () => { plegada ? plegadas.delete(nodo.clave) : plegadas.add(nodo.clave); pintarLista(); } },
          plegada ? `▸ ${puntas(nodo)}` : '▾') : null),
      hijos.length ? h('div', { class: 'hijos' }, ...hijos) : null);
  };

  marcoDeFuturos(decision, v,
    h('p', { class: 'tenue ayuda-mapa' }, 'Escribe y pulsa Enter para agregar. El «+» de una tarjeta agrega lo que pasa después, o abre otra decisión si lo que sigue es una pregunta; pulsa la tarjeta para ver su evidencia y sus criterios.'),
    h('div', { class: 'mapa' }, h('div', { class: 'hijos' }, ...raiz.hijos.map(rama), cuadro(null, ''))));
  if (enfocarCuadro !== null) {
    $('lista').querySelector(`[data-cuadro="${CSS.escape(enfocarCuadro)}"] input`)?.focus();
    enfocarCuadro = null;
  }
}

// Portada de Futuros: una pregunta para empezar una decisión y, debajo, las que ya existen.
function pintarInicioFuturos() {
  const decisiones = recursos.filter((r) => r.tipo === 'decision').sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const pregunta = h('input', { type: 'text', class: 'pregunta', maxLength: 200, placeholder: '¿Qué necesitas decidir?', 'aria-label': 'Decisión nueva' });
  const criteriosDeClase = h('span', { class: 'tenue', role: 'status' });
  const tipos = Object.entries(CLASES).map(([k, c]) => h('button', { class: 'ficha', type: 'button', 'data-clase': k, onclick: () => { claseNueva = k; marcar(); pregunta.focus(); } }, c.nombre));
  const marcar = () => {
    for (const b of tipos) b.setAttribute('aria-pressed', String(b.dataset.clase === claseNueva));
    const c = CLASES[claseNueva].criterios;
    criteriosDeClase.textContent = c.length ? `Se compara por: ${c.join(' · ')}. Se pueden cambiar después.` : 'Sin criterios por defecto: los agregas tú después.';
  };
  marcar();
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const tarjeta = (d) => {
    const { futuros } = futurosDe(d.id, porId);
    const opciones = (hijosDe.get(d.id) ?? []).filter((x) => x.tipo === 'opcion').length;
    const elegido = futuros.find((f) => f.estado === 'elegido');
    const descartados = futuros.filter((f) => f.estado === 'descartado').length;
    const tema = d.padres.map((p) => porId.get(p)?.titulo).filter(Boolean).join(', ');
    const por = reemplazadaPor(d.id);
    const veces = (d.historial?.length ?? 0) + (d.elegido ? 1 : 0);
    return h('button', { class: `decision-carta${elegido ? ' elegida' : ''}${por.length ? ' reemplazada' : ''}`, type: 'button', onclick: () => irANodo(d.id) },
      h('span', { class: 'texto' }, d.titulo),
      por.length ? h('span', { class: 'dato reemplazo' }, `Reemplazada por ${por.map((x) => `«${porId.get(x).titulo}»`).join(', ')}`) : null,
      d.historial?.length ? h('span', { class: 'dato' }, `Decidida ${veces} ${veces === 1 ? 'vez' : 'veces'} · reabierta ${d.historial.length} ${d.historial.length === 1 ? 'vez' : 'veces'}`) : null,
      elegido ? h('span', { class: 'futuro-estado' }, `Elegido: ${tituloDeCamino(elegido.etapas.map((e) => e.id))}`) : null,
      h('span', { class: 'dato' }, opciones ? `${plural(opciones, 'opción', 'opciones')} · ${plural(futuros.length, 'futuro', 'futuros')}${descartados ? ` · ${plural(descartados, 'descartado', 'descartados')}` : ''}` : 'Sin opciones todavía'),
      ...[...(abiertaPor.get(d.id) ?? [])].map((id) => h('span', { class: 'dato' }, `↳ Sale de «${porId.get(id)?.titulo ?? ''}»`)),
      h('span', { class: 'dato' }, [tema ? `En ${tema}` : '', dia(d.fecha)].filter(Boolean).join(' · ')));
  };
  poner($('lista'),
    h('div', { class: 'cabecera' }, h('div', {}, h('h1', {}, 'Futuros'), h('div', { class: 'tenue' }, 'Una decisión, sus opciones y a dónde lleva cada una.'))),
    h('form', { class: 'nueva-decision', onsubmit: intentar(async (e) => {
      e.preventDefault();
      if (!pregunta.value.trim()) { pregunta.focus(); return; }
      const nueva = await api('/api/recursos', 'POST', { tipo: 'decision', titulo: pregunta.value, clase: claseNueva });
      actualizar(nueva);
      enfocarCuadro = '';
      estado.vistaFuturos = 'mapa';
      irANodo(nueva.id);
    }) },
      h('div', { class: 'linea' }, pregunta, h('button', { type: 'submit', class: 'principal' }, 'Empezar')),
      h('div', { class: 'filtros', role: 'group', 'aria-label': 'Tipo de decisión', style: 'padding:0' }, h('span', { class: 'tenue' }, 'Tipo:'), ...tipos),
      criteriosDeClase),
    decisiones.length ? h('div', { class: 'decisiones' }, ...decisiones.map(tarjeta)) : h('div', { class: 'vacio' }, 'Aún no hay decisiones. Escribe arriba la primera y pulsa Enter.'),
  );
}

// Huecos (G-18, ADR 0015): conexiones que faltan entre historias, tareas, pruebas y ADR. Se calculan por reglas; nada se guarda.
function pintarHuecos() {
  const t = trazabilidad(recursos);
  const item = (r, dato) => h('div', { class: 'relacion hueco' },
    h('button', { class: 'enlace', type: 'button', onclick: () => abrirDetalle(r.id) }, r.titulo || '(sin título)'),
    dato ? h('span', { class: 'tenue' }, dato) : null);
  const grupo = (titulo, regla, lista, dato) => h('section', { class: 'seccion huecos-grupo' },
    h('h2', {}, `${titulo} · ${lista.length}`),
    h('span', { class: 'tenue' }, regla),
    lista.length ? h('div', { class: 'relaciones' }, ...lista.map((r) => item(r, dato?.(r)))) : h('span', { class: 'tenue' }, 'Ninguno.'));
  const codigos = (r) => t.historiasDeTarea(r.id).map(codigoDeHistoria).filter(Boolean).join(', ');
  poner($('lista'),
    h('div', { class: 'cabecera' }, h('div', {},
      h('h1', {}, 'Huecos'),
      h('div', { class: 'tenue' }, `Conexiones que faltan entre historias, tareas, pruebas y ADR, y salidas del bibliotecario sin fuente. Hay${t.historias.length} historias, ${t.adrs.length} ADR y ${t.pruebas.length} pruebas.`))),
    grupo('Historias sin tareas', REGLAS.historiasSinTareas, t.huecos.historiasSinTareas, (r) => r.metacampos?.estado ? `estado: ${r.metacampos.estado}` : ''),
    grupo('ADR sin evidencia', REGLAS.adrSinEvidencia, t.huecos.adrSinEvidencia, (r) => (r.elegido ? 'elegido' : 'abierto')),
    grupo('Tareas hechas sin prueba', REGLAS.tareasSinPrueba, t.huecos.tareasSinPrueba, (r) => codigos(r)),
    // G-61: las respuestas del bibliotecario que no dicen en qué se apoyan (ADR 0034).
    grupo('Salidas sin fuente', REGLAS.salidasSinFuente, t.huecos.salidasSinFuente, (r) => dia(r.fecha)),
    h('details', { class: 'seccion' }, h('summary', {}, 'Cómo se reconoce cada cosa'),
      ...['historia', 'tarea', 'prueba', 'adr'].map((k) => h('div', { class: 'tenue' }, REGLAS[k])),
      h('div', { class: 'tenue' }, 'Una historia depende de un ADR con la relación «Depende de». Para cerrar un hueco, conecta lo que falta desde «Relaciones» o con el metacampo, y el caso sale de aquí.')),
  );
}

// Telaraña (G-19, ADR 0016): el vecindario de un recurso como grafo SVG, dibujado a mano. Pulsar un nodo lo selecciona,
// trae sus conexiones y abre su detalle; lo que no está conectado con el seleccionado se atenúa.
function abrirTelarana(id) {
  estado.grafo = { centro: id, expandidos: [], seleccionado: id };
  estado.texto = '';
  irANodo('telarana');
}

function pintarTelarana() {
  const g = estado.grafo;
  const titulo = (id) => porId.get(id)?.titulo || '(sin título)';
  const v = vecindario(aristasDe(recursos), g.centro, g.expandidos, { orden: (a, b) => titulo(a).localeCompare(titulo(b), 'es') });
  const pos = disposicion(v);
  const xs = [...pos.values()].map((p) => p.x), ys = [...pos.values()].map((p) => p.y);
  const margen = 200; // espacio para los nombres, que salen hacia los lados
  const [x0, y0] = [Math.min(...xs) - margen, Math.min(...ys) - 50];
  const [ancho, alto] = [Math.max(...xs) - x0 + margen, Math.max(...ys) - y0 + 60];
  const sel = v.nodos.some((n) => n.id === g.seleccionado) ? g.seleccionado : g.centro;
  const tocan = (x) => x.de === sel || x.a === sel;
  const cercanos = new Set([sel, ...v.aristas.filter(tocan).flatMap((x) => [x.de, x.a])]);
  const radio = (id) => (id === g.centro ? 22 : 16);
  const elegir = (id) => {
    g.seleccionado = id;
    if (id !== g.centro && !g.expandidos.includes(id)) g.expandidos.push(id);
    abrirDetalle(id);
  };
  // Dos conexiones entre los mismos recursos se separan un poco para que no se tapen.
  const porPar = new Map();
  const aristas = v.aristas.map((x) => {
    const par = [x.de, x.a].sort().join('|');
    const k = porPar.get(par) ?? 0;
    porPar.set(par, k + 1);
    const [a, b] = [pos.get(x.de), pos.get(x.a)];
    const largo = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / largo, (b.y - a.y) / largo];
    const desvio = k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7 : 0;
    const [ox, oy] = [-uy * desvio, ux * desvio];
    const [x1, y1, x2, y2] = [a.x + ux * radio(x.de) + ox, a.y + uy * radio(x.de) + oy, b.x - ux * (radio(x.a) + 4) + ox, b.y - uy * (radio(x.a) + 4) + oy];
    const estilo = TIPOS_ARISTA[x.tipo];
    const activa = tocan(x);
    return s('g', { class: `arista tipo-${x.tipo}${activa ? ' activa' : ' atenuada'}`, 'data-tipo': x.tipo },
      s('title', {}, `${titulo(x.de)} — ${x.etiqueta} → ${titulo(x.a)}`),
      s('line', { x1, y1, x2, y2, 'stroke-width': estilo.ancho, 'stroke-dasharray': estilo.trazo, 'marker-end': 'url(#punta)' }),
      activa && CON_ETIQUETA.has(x.tipo) ? s('text', { class: 'etiqueta-arista', x: (x1 + x2) / 2 + ox, y: (y1 + y2) / 2 + oy - 4, 'text-anchor': 'middle' }, x.etiqueta) : null);
  });
  const nodos = v.nodos.map((n) => {
    const r = porId.get(n.id);
    const { x, y } = pos.get(n.id);
    const clases = ['nodo-grafo', n.id === g.centro ? 'centro' : '', g.expandidos.includes(n.id) ? 'expandido' : '', n.id === sel ? 'seleccionado' : '', cercanos.has(n.id) ? '' : 'atenuado'].filter(Boolean).join(' ');
    const corto = titulo(n.id).length > 30 ? `${titulo(n.id).slice(0, 29)}…` : titulo(n.id);
    return s('g', { class: clases, transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'data-id': n.id, 'aria-label': `${titulo(n.id)} (${nombreTipo(r?.tipo)})`,
      onclick: () => elegir(n.id), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(n.id); } } },
      s('title', {}, `${titulo(n.id)} · ${nombreTipo(r?.tipo)}`),
      g.expandidos.includes(n.id) ? s('circle', { class: 'anillo', r: radio(n.id) + 5 }) : null,
      s('circle', { r: radio(n.id) }),
      s('text', { class: 'letra', 'text-anchor': 'middle', dy: '0.35em' }, LETRA[r?.tipo] ?? '?'),
      // El nombre va hacia afuera del dibujo: a la derecha o a la izquierda según el lado; debajo si está casi en vertical.
      Math.abs(x) < 24 ? s('text', { class: 'nombre-nodo', 'text-anchor': 'middle', y: radio(n.id) + 14 }, corto)
        : s('text', { class: 'nombre-nodo', 'text-anchor': x > 0 ? 'start' : 'end', x: (x > 0 ? 1 : -1) * (radio(n.id) + 6), dy: '0.35em' }, corto));
  });
  const muestra = (estilo) => s('svg', { width: 44, height: 10, 'aria-hidden': 'true' }, s('line', { x1: 2, y1: 5, x2: 42, y2: 5, 'stroke-width': estilo.ancho, 'stroke-dasharray': estilo.trazo }));
  const recortes = [...v.recortes].map(([id, x]) => h('div', { class: 'tenue' }, `«${titulo(id)}» tiene ${x.total} conexiones nuevas: se muestran ${x.mostrados}. Ábrelo en su propia telaraña para verlas todas.`));
  poner($('lista'),
    h('div', { class: 'cabecera' },
      h('div', {}, h('h1', {}, `Telaraña de «${titulo(g.centro)}»`),
        h('div', { class: 'tenue' }, `${v.nodos.length} recursos y ${v.aristas.length} conexiones. Pulsa un recurso para traer sus conexiones; lo que no está conectado con él se atenúa.`)),
      h('div', { class: 'linea' },
        h('button', { type: 'button', onclick: () => { g.expandidos = []; g.seleccionado = g.centro; pintarLista(); } }, 'Volver a empezar'),
        sel !== g.centro ? h('button', { type: 'button', onclick: () => abrirTelarana(sel) }, 'Centrar aquí') : null)),
    ...recortes,
    h('div', { class: 'telarana-marco' },
      s('svg', { class: 'telarana', viewBox: `${x0} ${y0} ${ancho} ${alto}`, width: ancho, height: alto, role: 'group', 'aria-label': `Telaraña de ${titulo(g.centro)}` },
        s('defs', {}, s('marker', { id: 'punta', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0,0 L10,5 L0,10 z' }))),
        ...aristas, ...nodos)),
    h('div', { class: 'leyenda', role: 'list', 'aria-label': 'Tipos de conexión' },
      ...Object.entries(TIPOS_ARISTA).map(([k, e]) => h('span', { class: `leyenda-item tipo-${k}`, role: 'listitem' }, muestra(e), e.nombre)),
      h('span', { class: 'tenue' }, `La flecha va del origen al destino. Letras: ${Object.entries(LETRA).map(([k, l]) => `${l} ${nombreTipo(k)}`).join(' · ')}.`)),
  );
}

// Vista de filas: cada camino de una opción hasta una punta es un futuro. Pulsar una etapa abre su detalle.
function pintarFuturos(decision) {
  const v = futurosDe(decision.id, porId);
  const { futuros } = v;
  const criterios = decision.criterios ?? [];
  const etapa = (e, i) => {
    const r = porId.get(e.id);
    const valores = criterios.filter((c) => r.metacampos[c]).map((c) => `${c}: ${r.metacampos[c]}`).join(' · ');
    return [
      i ? h('span', { class: 'lleva', 'aria-hidden': 'true' }, '→') : null,
      h('button', { class: `etapa${i ? '' : ' opcion'}${r.descartada ? ' descartada' : ''}`, type: 'button', 'aria-current': String(estado.detalle === r.id), onclick: () => abrirDetalle(r.id) },
        e.condicion ? h('span', { class: 'condicion' }, e.condicion) : null,
        h('span', { class: 'texto' }, r.titulo || '(sin título)'),
        valores ? h('span', { class: 'dato' }, valores) : null,
        h('span', { class: 'dato' }, `${r.descartada ? 'Descartada · ' : ''}${textoDeEvidencia(r)}`),
        ...subdecisionesDe(r).map((d) => h('span', { class: 'dato' }, `↳ Abre: ${d.titulo}`))),
    ];
  };
  const acciones = (f) => {
    const punta = porId.get(f.etapas.at(-1).id);
    if (f.estado === 'elegido') return [h('button', { type: 'button', onclick: () => pedirReapertura(decision) }, 'Reabrir la decisión')];
    if (f.estado === 'descartado') return [h('button', { type: 'button', onclick: () => reabrirEtapa({ etapa: f.descartadaEn }) }, `Reabrir «${porId.get(f.descartadaEn).titulo}»`)];
    return [
      h('button', { type: 'button', onclick: () => pedirEtapa({ desde: punta }) }, 'Agregar consecuencia'),
      h('button', { type: 'button', onclick: () => pedirDescarte(punta) }, 'Descartar este futuro'),
      h('button', { type: 'button', class: 'elegir', onclick: () => pedirEleccion(decision, f.etapas.map((e) => e.id)) }, 'Elegir este futuro'),
    ];
  };
  const filas = futuros.map((f, n) => h('section', { class: `futuro ${f.estado}`, 'aria-label': `Futuro ${n + 1}` },
    h('div', { class: 'futuro-cabeza' }, h('span', { class: 'futuro-nombre' }, `Futuro ${n + 1}`), h('span', { class: 'futuro-estado' }, ESTADOS[f.estado])),
    h('div', { class: 'camino' }, ...f.etapas.flatMap(etapa)),
    f.motivo ? h('div', { class: 'motivo' }, h('strong', {}, 'Por qué: '), f.motivo) : null,
    h('div', { class: 'linea' }, ...acciones(f))));
  marcoDeFuturos(decision, v,
    ...(filas.length ? filas : [h('div', { class: 'vacio' }, 'Esta decisión todavía no tiene opciones. Agrega la primera con «Agregar opción».')]));
}

// ---------- Vistas guardadas (G-20) ----------

function pedirGuardarVista({ consulta, tema }) {
  const nombre = h('input', { type: 'text', maxLength: 80, 'aria-label': 'Nombre de la vista', placeholder: 'Por ejemplo: Pendientes de la iteración 3' });
  const guardarla = intentar(async () => {
    if (!nombre.value.trim()) { avisar('Escribe un nombre para la vista.', true); return; }
    const v = await api('/api/vistas', 'POST', { nombre: nombre.value, consulta, tema });
    esquema.vistas.push(v);
    cerrarDialogo();
    estado.texto = '';
    $('buscar').value = '';
    avisar(`Vista «${v.nombre}» guardada.`);
    irANodo(`vista:${v.id}`);
  });
  nombre.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); guardarla(); } });
  abrirDialogo('Guardar como vista',
    h('p', {}, 'Busca ', h('code', {}, consulta), tema ? ` dentro de «${porId.get(tema)?.titulo}» y sus subtemas.` : ' en todos los recursos.'),
    h('p', { class: 'tenue' }, 'Queda en el árbol, en «Vistas», y se recalcula cada vez que la abres.'),
    h('label', { class: 'campo' }, h('span', {}, 'Nombre'), nombre),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'button', class: 'principal', onclick: guardarla }, 'Guardar vista')));
  nombre.focus();
}

function pedirEditarVista(v) {
  const nombre = h('input', { type: 'text', maxLength: 80, value: v.nombre, 'aria-label': 'Nombre de la vista' });
  const consulta = h('input', { type: 'text', maxLength: 500, value: v.consulta, 'aria-label': 'Búsqueda de la vista' });
  const guardarla = intentar(async () => {
    const nueva = await api(`/api/vistas/${encodeURIComponent(v.id)}`, 'PATCH', { nombre: nombre.value, consulta: consulta.value });
    esquema.vistas = esquema.vistas.map((x) => (x.id === v.id ? nueva : x));
    cerrarDialogo();
    avisar('Vista guardada.');
    pintar();
  });
  for (const e of [nombre, consulta]) e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); guardarla(); } });
  abrirDialogo('Editar la vista',
    h('label', { class: 'campo' }, h('span', {}, 'Nombre'), nombre),
    h('label', { class: 'campo' }, h('span', {}, 'Búsqueda'), consulta),
    h('p', { class: 'tenue' }, 'Palabras sueltas y metacampos: estado:pendiente, iteracion:3, horas>4, fecha<2026-12-31, estado:"en curso".'),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'button', class: 'principal', onclick: guardarla }, 'Guardar')));
  nombre.focus();
}

function pedirEliminarVista(v) {
  abrirDialogo('Eliminar la vista',
    h('p', {}, `Se quita «${v.nombre}» del árbol. Es solo la búsqueda guardada: los recursos no se tocan.`),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', onclick: cerrarDialogo }, 'Cancelar'),
      h('button', { type: 'button', class: 'peligro', onclick: intentar(async () => {
        await api('/api/vistas/eliminar', 'POST', { id: v.id });
        esquema.vistas = esquema.vistas.filter((x) => x.id !== v.id);
        cerrarDialogo();
        avisar(`Vista «${v.nombre}» eliminada.`);
        irANodo('todos');
      }) }, 'Eliminar la vista')));
}

// ---------- Tipos de metacampos (G-20) ----------

// Un tipo por nombre de metacampo. Los valores que no calzan se listan para revisarlos: nunca se cambian ni se borran.
let listaPorDefinir = null; // nombre al que se le eligió «lista» y aún no tiene valores
function pintarTipos() {
  const nombres = new Map(); // nombre plano → { clave, usos, valores }
  for (const r of recursos) for (const [k, v] of Object.entries(r.metacampos)) {
    if (!nombres.has(plano(k))) nombres.set(plano(k), { clave: k, usos: 0, valores: new Set() });
    const n = nombres.get(plano(k));
    n.usos++;
    if (String(v).trim()) n.valores.add(String(v).trim());
  }
  for (const k of Object.keys(esquema.tipos)) if (!nombres.has(plano(k))) nombres.set(plano(k), { clave: k, usos: 0, valores: new Set() });
  const fuera = noCalzan(recursos, esquema.tipos);
  const fijar = intentar(async (clave, tipo, valores) => {
    const r = await api('/api/metacampos/tipo', 'POST', { clave, tipo, valores });
    esquema.tipos = r.tipos;
    listaPorDefinir = null;
    reindexar();
    avisar(tipo ? `«${clave}» es de tipo ${TIPOS_META[tipo]}.` : `«${clave}» quedó sin tipo.`);
    pintar();
    pintarTipos();
  });
  const separar = (texto) => texto.split(',').map((x) => x.trim()).filter(Boolean);
  const filas = [...nombres.values()].sort((a, b) => a.clave.localeCompare(b.clave, 'es')).map((n) => {
    const conTipo = Object.keys(esquema.tipos).find((k) => plano(k) === plano(n.clave));
    const clave = conTipo ?? n.clave;
    const def = conTipo ? esquema.tipos[conTipo] : null;
    const malos = (conTipo && fuera[conTipo]) || [];
    const definiendo = listaPorDefinir === plano(clave);
    const valores = def?.tipo === 'lista' || definiendo ? h('input', {
      type: 'text', value: def?.tipo === 'lista' ? def.valores.join(', ') : '', placeholder: 'Valores separados por coma: pendiente, en curso, hecha',
      'aria-label': `Valores de ${clave}`, onchange: (e) => { if (separar(e.target.value).length) fijar(clave, 'lista', separar(e.target.value)); },
    }) : null;
    return h('div', { class: 'tipo-meta' },
      h('div', { class: 'linea' },
        h('strong', {}, clave),
        h('span', { class: 'tenue' }, n.usos === 1 ? 'en 1 recurso' : `en ${n.usos} recursos`),
        h('select', { 'aria-label': `Tipo de ${clave}`, onchange: (e) => {
          const t = e.target.value;
          if (t === 'lista' && !n.valores.size) { listaPorDefinir = plano(clave); pintarTipos(); return; }
          fijar(clave, t, t === 'lista' ? [...n.valores].sort((a, b) => a.localeCompare(b, 'es')).slice(0, 50) : undefined);
        } },
        h('option', { value: '', selected: !def && !definiendo }, 'Sin tipo'),
        ...Object.entries(TIPOS_META).map(([t, nombre]) => h('option', { value: t, selected: definiendo ? t === 'lista' : def?.tipo === t }, nombre)))),
      valores,
      malos.length ? h('div', { class: 'no-calza' },
        h('span', {}, malos.length === 1 ? '1 valor no calza:' : `${malos.length} valores no calzan:`),
        ...malos.slice(0, 5).map((m) => h('div', {},
          h('button', { type: 'button', class: 'enlace', onclick: () => { cerrarDialogo(); abrirDetalle(m.id); } }, m.titulo || '(sin título)'),
          ` — «${m.valor}» ${m.motivo}`)),
        malos.length > 5 ? h('div', {}, `y ${malos.length - 5} más.`) : null) : null);
  });
  abrirDialogo('Tipos de metacampos',
    h('p', { class: 'tenue' }, 'El tipo es de cada nombre de metacampo, en todos los recursos. Un valor que no calza se marca y se guarda igual: nada se borra. Al elegir «lista» se toman los valores que ya se usan; se pueden cambiar.'),
    ...(filas.length ? filas : [h('p', {}, 'Aún no hay metacampos: agrégalos desde el detalle de un recurso.')]),
    h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: cerrarDialogo }, 'Cerrar')));
}

// ---------- Lista ----------

function pintarLista() {
  if (estado.nodo === 'papelera') return pintarPapelera();
  if (estado.nodo === 'ordenar') return pintarOrdenar(); // G-26: el buscador no cambia la ronda
  const q = plano(estado.texto.trim());
  if (estado.nodo === 'historial' && !q) return pintarHistorial();
  if (estado.nodo === 'hoy' && !q) return pintarHoy();
  const decision = porId.get(estado.nodo)?.tipo === 'decision' ? porId.get(estado.nodo) : null;
  if (estado.nodo === 'futuros' && !q) return pintarInicioFuturos();
  if (estado.nodo === 'huecos' && !q) return pintarHuecos();
  if (estado.nodo === 'telarana' && !q) return pintarTelarana();
  if (decision && !estado.comoLista && !q) return estado.vistaFuturos === 'filas' ? pintarFuturos(decision) : pintarMapa(decision);
  // Con texto escrito se busca en todos los recursos, salvo que se pida buscar solo en el tema abierto.
  const acotable = Boolean(q) && !['todos'].includes(estado.nodo);
  // G-41: «Por significado» cambia qué cumple la búsqueda (lo que Ollama encuentra parecido) y el orden (lo más parecido primero).
  const textoBuscado = estado.texto.trim();
  const porSignificado = Boolean(semantica.activa && estado.porSignificado && q);
  if (porSignificado && significado.q !== textoBuscado) pedirSignificado(textoBuscado);
  const puntajes = porSignificado && significado.q === textoBuscado ? new Map(significado.resultados.map((x) => [x.id, x.puntaje])) : null;
  const cumpleQ = (r) => (porSignificado ? Boolean(puntajes?.has(r.id)) : coincide(r, q));
  const enTodo = acotable && estado.enTodo;
  const base = enTodo ? recursos : recursosDelNodo();
  // En un tema con subtemas la lista trae también lo de ellos; cada fila dice de qué subtema viene.
  const esTema = !enTodo && porId.has(estado.nodo) && porId.get(estado.nodo).tipo !== 'decision';
  const dentro = esTema ? descendientes(estado.nodo) : new Set();
  const subtemas = [...dentro].filter((x) => porId.get(x)?.tipo === 'tema');
  // Fichas «En:» para acotar un tema grande sin salir de él: lo directo y cada subtema de primer nivel (con lo de los suyos).
  // Un recurso que no es tema pero tiene anidados (un link dentro de otro) también tiene su ficha, para que nada quede fuera.
  const esDirecto = (r) => r.padres.includes(estado.nodo);
  const ramas = esTema ? (hijosDe.get(estado.nodo) ?? []).filter((x) => x.tipo !== 'decision' && hijosDe.has(x.id)).map((x) => ({ id: x.id, titulo: x.titulo, ids: new Set(contenidoDe(x.id).map((y) => y.id)) })).filter((x) => x.ids.size) : [];
  if (estado.enSubtema && estado.enSubtema !== 'directos' && !ramas.some((x) => x.id === estado.enSubtema)) estado.enSubtema = '';
  const rama = ramas.find((x) => x.id === estado.enSubtema);
  const enRama = (r) => !estado.enSubtema || (estado.enSubtema === 'directos' ? esDirecto(r) : rama.ids.has(r.id));
  const vieneDe = (r) => (esTema && !r.padres.includes(estado.nodo) ? r.padres.filter((p) => dentro.has(p)).map((p) => porId.get(p).titulo) : []);
  const porCercania = base.filter((r) => r.clasificadoPor === 'cercania').length;
  if (!porCercania) estado.soloCercania = false;
  const rotos = base.filter((r) => r.enlace?.roto).length; // G-30: links que no respondieron en la última revisión
  if (!rotos) estado.soloRotos = false;
  if (estado.plataforma && !base.some((r) => plataformaDe(r) === estado.plataforma && cumpleQ(r))) estado.plataforma = '';
  const visibles = base
    .filter((r) => (!estado.tipo || r.tipo === estado.tipo) && (!estado.plataforma || plataformaDe(r) === estado.plataforma) && (!estado.soloCercania || r.clasificadoPor === 'cercania') && (!estado.soloRotos || r.enlace?.roto) && enRama(r) && cumpleQ(r)
      && (!estado.sinTocar || tocadoDe(r) < sinTocarDesde(estado.sinTocar)))
    .sort(porSignificado ? (a, b) => puntajes.get(b.id) - puntajes.get(a.id)
      : estado.orden === 'modificado' ? (a, b) => tocadoDe(b).localeCompare(tocadoDe(a)) : (a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const tipos = [...new Set(base.map((r) => r.tipo))].sort();
  const cuentaPlataformas = new Map();
  for (const r of base) { const pl = plataformaDe(r); if (pl && cumpleQ(r)) cuentaPlataformas.set(pl, (cuentaPlataformas.get(pl) ?? 0) + 1); }
  const plataformas = [...cuentaPlataformas].sort((a, b) => Number(a[0] === 'Otras webs') - Number(b[0] === 'Otras webs') || b[1] - a[1]);

  const ficha = (texto, activo, alPulsar) => h('button', { class: 'ficha', type: 'button', 'aria-pressed': String(activo), onclick: alPulsar }, texto);
  const filtros = h('div', { class: 'filtros' },
    ficha('Todos', !estado.tipo, () => { estado.tipo = ''; estado.pagina = 1; pintarLista(); }),
    ...tipos.map((t) => ficha(nombreTipo(t), estado.tipo === t, () => { estado.tipo = t; estado.pagina = 1; pintarLista(); })),
    porCercania ? ficha(`Clasificados por cercanía · ${porCercania}`, estado.soloCercania, () => { estado.soloCercania = !estado.soloCercania; estado.pagina = 1; pintarLista(); }) : null,
    rotos ? ficha(`No responden · ${rotos}`, estado.soloRotos, () => { estado.soloRotos = !estado.soloRotos; estado.pagina = 1; pintarLista(); }) : null,
  );
  const estadoSignificado = !porSignificado ? `Encuentra también lo que dice lo mismo con otras palabras (${semantica.modelo}, en este computador).`
    : !puntajes ? 'Buscando por significado…'
    : significado.error
      ?? (!puntajes.size && semantica.minimo ? `Nada se parece lo suficiente (parecido mínimo ${String(semantica.minimo).replace('.', ',')}). Prueba con otras palabras o apaga «Por significado».`
        : `Ordenado por parecido · ${semantica.indexados} de ${semantica.total} recursos preparados${semantica.calculando ? ', calculando el resto' : ''}${semantica.imagenes?.total ? ` · ${semantica.imagenes.descritas} de ${semantica.imagenes.total} imágenes descritas${semantica.imagenes.describiendo ? ', describiendo el resto' : ''}` : ''}.`);
  const filtroSignificado = semantica.activa && q ? h('div', { class: 'filtros', 'data-significado': '' },
    ficha('Por significado', porSignificado, () => { estado.porSignificado = !estado.porSignificado; estado.pagina = 1; pintarLista(); }),
    h('span', { class: significado.error && porSignificado && puntajes ? 'rota' : 'tenue', role: 'status' }, estadoSignificado)) : null;
  const elegirRama = (id) => () => { estado.enSubtema = estado.enSubtema === id ? '' : id; estado.pagina = 1; pintarLista(); };
  const cuantosEn = (cumple) => base.filter((r) => cumple(r) && cumpleQ(r)).length;
  const filtroRama = ramas.length ? h('div', { class: 'filtros' },
    h('span', { class: 'tenue' }, 'En:'),
    ficha(`Directos · ${cuantosEn(esDirecto)}`, estado.enSubtema === 'directos', elegirRama('directos')),
    ...ramas.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')).map((x) => ficha(`${x.titulo} · ${cuantosEn((r) => x.ids.has(r.id))}`, estado.enSubtema === x.id, elegirRama(x.id))),
  ) : null;
  const filtroPlataforma = plataformas.length > 1 ? h('div', { class: 'filtros' },
    h('span', { class: 'tenue' }, 'Links de:'),
    ...plataformas.map(([pl, n]) => ficha(`${pl} · ${n}`, estado.plataforma === pl, () => { estado.plataforma = estado.plataforma === pl ? '' : pl; estado.pagina = 1; pintarLista(); })),
  ) : null;
  // G-29: ordenar por fecha o por última modificación, y quedarse con lo que no se toca hace tiempo.
  const ordenar = (o) => () => {
    estado.orden = o;
    estado.pagina = 1;
    try { localStorage.setItem('telarana.orden', o); } catch { /* sin almacenamiento: solo dura esta sesión */ }
    pintarLista();
  };
  const filtroTiempo = base.length ? h('div', { class: 'filtros' },
    h('span', { class: 'tenue' }, 'Ordenar por:'),
    ...Object.entries(ORDENES).map(([o, nombre]) => ficha(nombre, estado.orden === o, ordenar(o))),
    h('span', { class: 'tenue' }, 'Sin tocar en más de:'),
    ...SIN_TOCAR.map((d) => ficha(d === 365 ? '1 año' : `${d} días`, estado.sinTocar === d, () => { estado.sinTocar = estado.sinTocar === d ? 0 : d; estado.pagina = 1; pintarLista(); })),
    // G-37: cada recurso como fila o como tarjeta con su imagen o vista previa. Se recuerda.
    h('span', { class: 'tenue' }, 'Ver como:'),
    ...Object.entries(COMO_VER).map(([v, nombre]) => ficha(nombre, estado.comoVer === v, () => {
      estado.comoVer = v;
      try { localStorage.setItem('telarana.comoVer', v); } catch { /* sin almacenamiento: solo dura esta sesión */ }
      pintarLista();
    })),
  ) : null;
  const alcance = acotable && estado.nodo !== 'papelera' ? h('div', { class: 'filtros' },
    h('span', { class: 'tenue' }, 'Buscar en:'),
    ficha('Todos los recursos', estado.enTodo, () => { estado.enTodo = true; estado.pagina = 1; pintarLista(); }),
    ficha(`Solo «${tituloDelNodo()}»`, !estado.enTodo, () => { estado.enTodo = false; estado.pagina = 1; pintarLista(); }),
  ) : null;

  // En un tema se puede mover (cambiar este tema por otro) o agregar; en la Bandeja y en Todos no hay tema de origen.
  const enTema = !enTodo && porId.has(estado.nodo);
  const mover = enTema && estado.modoLote === 'mover';
  const lote = marcados.size ? h('div', { class: 'lote' },
    h('strong', {}, `${marcados.size} ${marcados.size === 1 ? 'seleccionado' : 'seleccionados'}`),
    enTema ? h('select', { 'aria-label': 'Qué hacer con la selección', onchange: (e) => { estado.modoLote = e.target.value; pintarLista(); } },
      h('option', { value: 'agregar', selected: !mover }, 'Agregar a…'),
      h('option', { value: 'mover', selected: mover }, 'Mover a…')) : null,
    h('div', { style: 'flex:1 1 220px' }, buscadorDeRecurso({
      etiqueta: mover ? 'Mover a… (escribe un tema)' : 'Agregar a… (escribe un tema)',
      excluir: new Set([...marcados, ...(mover ? [estado.nodo] : [])]),
      alElegir: intentar(async (padre) => {
        // Mover saca del tema abierto y de sus subtemas: la lista también mostraba lo de ellos.
        const { recursos: cambiados, operacion } = await api('/api/anidar', 'POST', { ids: [...marcados], padre, quitar: mover ? [estado.nodo, ...subtemas] : undefined });
        actualizar(...cambiados);
        const uno = cambiados.length === 1;
        const hecho = mover ? (uno ? '1 recurso movido a' : `${cambiados.length} recursos movidos a`) : (uno ? '1 recurso anidado en' : `${cambiados.length} recursos anidados en`);
        avisar(`${hecho} «${porId.get(padre).titulo}».`, false, deshacer(operacion, uno ? 'El recurso volvió a sus temas.' : 'Los recursos volvieron a sus temas.'));
        marcados.clear();
        estado.modoLote = 'agregar'; // mover se elige cada vez: así no se saca nada de un tema por descuido
        pintar();
        refrescarHistorial().catch(() => {});
      }) })),
    h('button', { type: 'button', class: 'peligro', onclick: () => pedirEliminar([...marcados]) }, 'Eliminar seleccionados'),
    h('button', { type: 'button', onclick: () => { marcados.clear(); pintarLista(); } }, 'Quitar selección'),
  ) : null;

  const paginas = Math.max(1, Math.ceil(visibles.length / estado.porPagina));
  estado.pagina = Math.min(Math.max(1, estado.pagina), paginas);
  const desde = (estado.pagina - 1) * estado.porPagina;
  const mostrados = visibles.slice(desde, desde + estado.porPagina);
  const irA = (p) => { estado.pagina = p; pintarLista(); $('lista').scrollIntoView({ block: 'nearest' }); };
  const paginador = visibles.length ? h('div', { class: 'paginador' },
    h('label', { for: 'por-pagina' }, 'Mostrar'),
    h('select', { id: 'por-pagina', onchange: (e) => {
      estado.porPagina = Number(e.target.value);
      estado.pagina = Math.floor(desde / estado.porPagina) + 1; // se queda donde estaba el primer recurso visible
      try { localStorage.setItem('telarana.porPagina', String(estado.porPagina)); } catch { /* sin almacenamiento: solo dura esta sesión */ }
      pintarLista();
    } }, ...TAMANOS.map((n) => h('option', { value: String(n), selected: n === estado.porPagina }, `${n} por página`))),
    h('span', { class: 'tenue' }, `${desde + 1}–${desde + mostrados.length} de ${visibles.length}`),
    h('span', { style: 'flex:1' }),
    h('button', { type: 'button', disabled: estado.pagina <= 1, onclick: () => irA(estado.pagina - 1) }, 'Anterior'),
    h('span', {}, `Página ${estado.pagina} de ${paginas}`),
    h('button', { type: 'button', disabled: estado.pagina >= paginas, onclick: () => irA(estado.pagina + 1) }, 'Siguiente'),
  ) : null;
  const marcar = (r) => h('input', { type: 'checkbox', checked: marcados.has(r.id), 'aria-label': `Seleccionar ${r.titulo}`, onchange: (e) => { e.target.checked ? marcados.add(r.id) : marcados.delete(r.id); pintarLista(); } });
  const tarjetas = estado.comoVer === 'tarjetas' && mostrados.length ? [h('div', { class: 'tarjetas' }, ...mostrados.map((r) => tarjetaDe(r, marcar(r), vieneDe(r))))] : null;
  const filas = tarjetas ?? mostrados.map((r) => h('div', { class: 'fila', 'aria-current': String(estado.detalle === r.id) },
    h('input', { type: 'checkbox', checked: marcados.has(r.id), 'aria-label': `Seleccionar ${r.titulo}`, onchange: (e) => { e.target.checked ? marcados.add(r.id) : marcados.delete(r.id); pintarLista(); } }),
    h('span', { class: 'tipo', title: nombreTipo(r.tipo) }, nombreTipo(r.tipo)),
    h('button', { class: 'abrir', type: 'button', onclick: () => abrirDetalle(r.id) }, h('span', { class: 'titulo' }, r.titulo || '(sin título)'),
      vieneDe(r).length ? h('span', { class: 'en-subtema' }, `› ${vieneDe(r).join(' · ')}`) : null,
      r.enlace?.roto ? h('span', { class: 'enlace-roto', title: `${r.enlace.motivo ?? 'No respondió'} · revisado el ${r.enlace.fecha}` }, 'No responde') : null,
      r.extracto && r.extracto !== r.titulo ? h('span', { class: 'nota' }, r.extracto) : null),
    h('span', { class: 'dato' }, r.url ? dominio(r.url) : ''),
    estado.orden === 'modificado'
      ? h('span', { class: 'dato', title: r.modificado ? `Modificado el ${hora(r.modificado)}` : 'Sin cambios desde la aplicación: su fecha' }, r.modificado ? hora(r.modificado).slice(0, 10) : dia(r.fecha))
      : h('span', { class: 'dato' }, dia(r.fecha)),
  ));

  // Una búsqueda se puede guardar como vista si su alcance se puede repetir: todo, un tema o una vista (G-20).
  const vista = enTodo ? null : vistaDe(estado.nodo);
  const texto = estado.texto.trim();
  const paraGuardar = !q || porSignificado ? null // una vista guarda texto, no un parecido
    : vista ? { consulta: `${vista.consulta} ${texto}`, tema: vista.tema }
    : enTodo || estado.nodo === 'todos' ? { consulta: texto, tema: null }
    : esTema ? { consulta: texto, tema: estado.nodo } : null;
  const temaDeVista = vista?.tema ? porId.get(vista.tema)?.titulo ?? null : null;
  // G-39: en un tema o una vista, lo que suman y cuentan los metacampos de lo que se ve (respeta los filtros).
  const met = (esTema || vista) && visibles.length ? metricasDe(visibles, esquema.tipos) : null;
  const numero = (n) => n.toLocaleString('es', { maximumFractionDigits: 2 });
  const metricas = met && (met.sumas.length || met.conteos.length) ? h('div', { class: 'metricas', 'data-metricas': '' },
    h('strong', {}, 'Métricas'),
    ...met.sumas.map((m) => h('span', { class: 'metrica' }, `${m.clave}: ${numero(m.total)} en total (${m.con} de ${visibles.length})${m.sinNumero ? ` · ${m.sinNumero} sin número` : ''}`)),
    ...met.conteos.map((m) => h('span', { class: 'metrica' }, `${m.clave}: ${m.valores.map(([v, n]) => `${v} ${n}`).join(' · ')}`))) : null;

  poner($('lista'),
    h('div', { class: 'cabecera' },
      h('h1', {}, enTodo ? `Resultados de «${texto}»` : tituloDelNodo()),
      h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
        h('span', { class: 'tenue' }, `${visibles.length} de ${base.length}`),
        paraGuardar ? h('button', { type: 'button', onclick: () => pedirGuardarVista(paraGuardar) }, 'Guardar como vista') : null,
        vista ? h('button', { type: 'button', onclick: () => pedirEditarVista(vista) }, 'Editar la vista') : null,
        vista ? h('button', { type: 'button', class: 'peligro', onclick: () => pedirEliminarVista(vista) }, 'Eliminar la vista') : null,
        estado.nodo === 'bandeja' && !enTodo && base.length ? h('button', { type: 'button', class: 'principal', onclick: () => empezarOrden() }, 'Ordenar de a uno') : null,
        estado.nodo === 'todos' && !q ? botonRevisarEnlaces() : null,
        mostrados.length ? h('button', { type: 'button', onclick: () => { for (const r of mostrados) marcados.add(r.id); pintarLista(); } }, 'Seleccionar esta página') : null,
        enTema && decision ? h('button', { type: 'button', onclick: () => { estado.comoLista = false; pintarLista(); } }, 'Ver futuros') : null,
        enTema ? h('button', { type: 'button', onclick: () => abrirDetalle(estado.nodo) }, decision ? 'Ver la decisión' : 'Ver este tema') : null,
        enTema ? h('button', { type: 'button', class: 'peligro', onclick: () => pedirEliminar([estado.nodo]) }, decision ? 'Eliminar esta decisión' : 'Eliminar este tema') : null)),
    vista ? h('div', { class: 'tenue', 'data-consulta': '' }, 'Vista guardada · busca ', h('code', {}, vista.consulta),
      vista.tema ? (temaDeVista ? ` dentro de «${temaDeVista}»` : ' en todos los recursos: su tema ya no existe') : ' en todos los recursos',
      '. Se recalcula al abrirla.') : null,
    estado.nodo === 'bandeja' && !q ? avisoDeEntrada() : null,
    estado.nodo === 'bandeja' && !q ? h('p', { class: 'tenue pista-marcador' }, 'Para guardar la página que tienes abierta en el navegador: ',
      h('button', { type: 'button', class: 'enlace', onclick: () => mostrarMarcador() }, 'el marcador «Guardar en Telaraña»'), '.') : null,
    metricas, alcance, filtroSignificado, filtros, filtroRama, filtroPlataforma, filtroTiempo, lote,
    ...(filas.length ? filas : [h('div', { class: 'vacio' }, base.length ? 'Ningún recurso coincide con el filtro.' : 'Aquí no hay recursos todavía.')]),
    paginador,
  );
}

// ---------- Enlaces rotos y copia del texto (G-30, ADR 0024) ----------

let revisionEnlaces = null; // { hechos, total } mientras dura una revisión pedida desde esta página

function botonRevisarEnlaces() {
  const r = revisionEnlaces;
  return h('button', { type: 'button', 'data-revisar-enlaces': '', disabled: Boolean(r), onclick: () => revisarEnlaces() },
    r ? `Revisando enlaces… ${r.hechos} de ${r.total}` : 'Revisar enlaces');
}

// Pide la revisión y pregunta cada segundo cómo va. Las marcas llegan solas a la lista (G-24); al final se avisa.
const revisarEnlaces = intentar(async () => {
  if (revisionEnlaces) return;
  const { total } = await api('/api/enlaces/revisar', 'POST', {});
  revisionEnlaces = { hechos: 0, total };
  avisar(`Revisando ${total} enlaces. Puede tardar unos minutos; se puede seguir usando la aplicación.`);
  pintarLista();
  try {
    for (;;) {
      await new Promise((r) => setTimeout(r, 1000));
      const estadoRevision = await api('/api/enlaces/revision');
      revisionEnlaces = { hechos: estadoRevision.hechos, total: estadoRevision.total };
      const boton = document.querySelector('[data-revisar-enlaces]');
      if (boton) boton.textContent = `Revisando enlaces… ${estadoRevision.hechos} de ${estadoRevision.total}`;
      if (estadoRevision.enCurso) continue;
      if (estadoRevision.error) throw new Error(`La revisión de enlaces falló: ${estadoRevision.error}`);
      const otros = estadoRevision.omitidos ? ` ${estadoRevision.omitidos} no se consultaron (internos o con sesión).` : '';
      avisar(`Revisión terminada: ${estadoRevision.revisados} ${estadoRevision.revisados === 1 ? 'enlace revisado' : 'enlaces revisados'}, ${estadoRevision.rotos} no ${estadoRevision.rotos === 1 ? 'responde' : 'responden'}.${otros}`);
      break;
    }
  } finally {
    revisionEnlaces = null;
    recursos = await api('/api/recursos');
    reindexar();
    pintar();
  }
});

// En el detalle de un link: cómo le fue en la última revisión y la copia de su texto (G-30).
function seccionDeEnlace(r, alCambiar) {
  if (r.tipo !== 'link' || !r.url || !/^https?:\/\//i.test(r.url)) return null;
  const guardarCopia = intentar(async (boton) => {
    boton.disabled = true;
    boton.textContent = 'Trayendo la página…';
    try {
      const nuevo = await api(`/api/recursos/${encodeURIComponent(r.id)}/copia`, 'POST', {});
      alCambiar(nuevo);
      avisar('Copia del texto guardada.', false, deshacer(nuevo.operacion, 'Se quitó la copia del texto.'));
    } finally { if (boton.isConnected) { boton.disabled = false; boton.textContent = r.copiaPagina ? 'Actualizar la copia' : 'Guardar copia del texto'; } }
  });
  const c = r.copiaPagina;
  return h('section', { class: 'seccion' }, h('h2', {}, 'La página'),
    r.enlace ? (r.enlace.roto
      ? h('div', { class: 'enlace-roto-detalle' }, `No responde: ${r.enlace.motivo ?? 'sin motivo'} · revisado el ${r.enlace.fecha}. El link se conserva.`)
      : h('span', { class: 'tenue' }, `Respondió en la revisión del ${r.enlace.fecha}.`)) : h('span', { class: 'tenue' }, 'Todavía no se revisó si responde: «Revisar enlaces» está en «Todos».'),
    c ? h('details', { class: 'copia-pagina' },
      h('summary', {}, `Copia del texto · ${hora(c.fecha)} · ${c.texto.length.toLocaleString('es')} caracteres`),
      h('pre', { class: 'copia-texto' }, c.texto)) : null,
    h('div', {}, h('button', { type: 'button', onclick: (e) => guardarCopia(e.currentTarget) }, c ? 'Actualizar la copia' : 'Guardar copia del texto')),
    h('span', { class: 'tenue' }, 'La copia queda en el recurso, aparte de tus notas. No se consultan direcciones internas ni sitios que piden iniciar sesión.'));
}

// ---------- Vista de tarjetas (G-37) ----------

// Un recurso como tarjeta: su imagen, su vista previa o sus notas, y debajo el tipo, el sitio y la fecha. La casilla
// de selección y el botón que abre el detalle son los mismos que en la fila.
function tarjetaDe(r, casilla, vieneDe = []) {
  const adjunto = typeof r.archivo === 'string' ? r.archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/) : null;
  const vista = r.vistaPrevia && (r.vistaPrevia.titulo || r.vistaPrevia.descripcion) ? r.vistaPrevia : null;
  const medio = adjunto?.[1] === 'imagenes'
    ? h('img', { class: 'tarjeta-imagen', src: `/imagenes/${encodeURIComponent(adjunto[2])}`, alt: '', loading: 'lazy' })
    : adjunto?.[1] === 'archivos' ? h('div', { class: 'tarjeta-marco tarjeta-pdf', 'aria-hidden': 'true' }, 'PDF')
    : vista ? h('div', { class: 'tarjeta-marco tarjeta-vista' },
      vista.sitio ? h('span', { class: 'tenue' }, vista.sitio) : null,
      vista.titulo && vista.titulo !== r.titulo ? h('strong', {}, vista.titulo) : null,
      vista.descripcion ? h('span', {}, vista.descripcion) : null)
    : r.extracto && r.extracto !== r.titulo ? h('div', { class: 'tarjeta-marco tarjeta-texto' }, r.extracto)
    : h('div', { class: 'tarjeta-marco tarjeta-vacia', 'aria-hidden': 'true' }, nombreTipo(r.tipo));
  return h('article', { class: 'tarjeta', 'aria-current': String(estado.detalle === r.id) },
    medio,
    h('div', { class: 'tarjeta-cuerpo' },
      h('div', { class: 'linea' }, casilla,
        h('button', { class: 'abrir enlace', type: 'button', onclick: () => abrirDetalle(r.id) }, r.titulo || '(sin título)')),
      vieneDe.length ? h('span', { class: 'en-subtema' }, `› ${vieneDe.join(' · ')}`) : null,
      r.enlace?.roto ? h('span', { class: 'enlace-roto', title: `${r.enlace.motivo ?? 'No respondió'} · revisado el ${r.enlace.fecha}` }, 'No responde') : null,
      h('span', { class: 'tenue' }, [nombreTipo(r.tipo), r.url ? dominio(r.url) : '', dia(r.fecha)].filter(Boolean).join(' · '))));
}

// ---------- Temas sugeridos (G-25, ADR 0021) ----------

// Dónde está un tema, para distinguir dos subtemas con nombres parecidos: «Pruebas › Dobles de prueba».
function rutaDeTema(id) {
  const partes = [];
  for (let actual = porId.get(id), vistos = new Set(); actual && !vistos.has(actual.id); actual = porId.get(actual.padres.find((p) => porId.get(p)?.tipo === 'tema'))) {
    vistos.add(actual.id);
    partes.unshift(actual.titulo || '(sin título)');
  }
  return partes.join(' › ');
}

// En el detalle de un recurso de la Bandeja: hasta 3 temas con el porqué. Se calculan al pintar y no se guardan;
// «Poner aquí» es el mismo cambio de padres que anidar a mano.
function seccionTemasSugeridos(r, guardar) {
  const sugeridos = temasSugeridos(r.id, porId);
  if (!sugeridos.length) return null;
  return h('div', { class: 'sugerencias temas-sugeridos' },
    h('strong', {}, `Temas sugeridos · ${sugeridos.length}`),
    h('span', { class: 'tenue' }, 'Por las palabras que comparte con cada tema y con lo que ya está en él. No se guarda nada hasta que elijas uno.'),
    ...sugeridos.map((s) => h('div', { class: 'relacion sugerencia' },
      h('span', { class: 'marca' }, 'Sugerido'),
      h('button', { class: 'enlace', type: 'button', onclick: () => irANodo(s.id) }, rutaDeTema(s.id)),
      h('button', { type: 'button', 'aria-label': `Poner en ${porId.get(s.id)?.titulo ?? 'ese tema'}`, onclick: () => guardar({ padres: [s.id] }, `Quedó en «${porId.get(s.id)?.titulo ?? ''}».`) }, 'Poner aquí'),
      h('span', { class: 'tenue motivo' }, `Por: ${s.palabras.join(', ')}${porId.get(s.parecidos[0]) ? ` · como «${porId.get(s.parecidos[0]).titulo}»` : ''}`))));
}

// ---------- Ordenar la Bandeja de a uno (G-26) ----------

// G-53: la ronda se guarda en el navegador (cada servidor tiene su puerto y con él su propio almacenamiento) mientras
// se está en ella; al recargar se sigue donde iba. Salir por cualquier camino la borra.
const CLAVE_RONDA = 'telarana.ronda';
function rondaGuardada() { try { return ordenDeTexto(localStorage.getItem(CLAVE_RONDA)); } catch { return null; } }
function recordarOrden() { try { localStorage.setItem(CLAVE_RONDA, textoDeOrden(orden)); } catch { /* sin almacenamiento: solo dura esta página */ } }
function olvidarOrden() { try { localStorage.removeItem(CLAVE_RONDA); } catch { /* nada que borrar */ } }
let orden = rondaGuardada(); // la ronda en curso (web/ordenar.js); null fuera del modo
if (orden) estado.nodo = 'ordenar';
let pintadasDeOrden = 0; // para descartar la respuesta de un recurso que ya no es el actual

const ordenDeLista = (a, b) => (estado.orden === 'modificado' ? tocadoDe(b).localeCompare(tocadoDe(a)) : (b.fecha || '').localeCompare(a.fecha || ''));
// Empieza con lo que hay en la Bandeja, en el mismo orden de su lista, o con los ids dados (los saltados de otra ronda).
function empezarOrden(ids = recursos.filter(enBandeja).sort(ordenDeLista).map((r) => r.id)) {
  orden = iniciarOrden(ids);
  estado.detalle = null;
  estado.texto = '';
  $('buscar').value = '';
  irANodo('ordenar');
}

function pintarOrdenar() {
  if (!orden) { estado.nodo = 'bandeja'; return pintarLista(); } // no hay ronda que seguir
  if (!datosCargados) return; // sin los recursos todavía, todo parecería eliminado
  const r = actualDeOrden(orden, porId, enBandeja);
  recordarOrden();
  const total = orden.cola.length;
  const cabecera = h('div', { class: 'cabecera' }, h('h1', {}, 'Ordenar la Bandeja'),
    h('span', { class: 'tenue', 'data-progreso': '' }, r ? `${orden.i + 1} de ${total}` : `${total} de ${total}`));
  const cuentas = h('p', { class: 'tenue cuentas-orden' }, `Ordenados: ${orden.ordenados.length} · A la papelera: ${orden.eliminados.length} · Saltados: ${orden.saltados.length}`);
  const volver = () => { orden = null; irANodo('bandeja'); };
  if (!r) {
    const c = cuentasDeOrden(orden, porId, enBandeja);
    poner($('lista'), cabecera,
      h('section', { class: 'fin-orden', role: 'status' },
        h('h2', { tabindex: '-1' }, orden.terminado ? 'Ronda terminada' : 'Se recorrió toda la Bandeja'),
        h('p', {}, resumenDeOrden(c)),
        h('div', { class: 'linea' },
          h('button', { type: 'button', class: 'principal', onclick: volver }, 'Volver a la Bandeja'),
          c.saltadosQueSiguen.length ? h('button', { type: 'button', onclick: () => empezarOrden(c.saltadosQueSiguen) }, c.saltadosQueSiguen.length === 1 ? 'Ordenar el saltado' : `Ordenar los ${c.saltadosQueSiguen.length} saltados`) : null)));
    if (orden.mostrado !== null) $('lista').querySelector('.fin-orden h2').focus({ preventScroll: true });
    orden.mostrado = null;
    return;
  }

  const ponerEn = intentar(async (tema) => {
    const nuevo = await api(`/api/recursos/${encodeURIComponent(r.id)}`, 'PATCH', { padres: [tema] });
    actualizar(nuevo);
    avisar(`«${r.titulo}» quedó en «${porId.get(tema)?.titulo ?? ''}».`, false, deshacer(nuevo.operacion, 'El recurso volvió a la Bandeja.'));
    pintar();
    refrescarHistorial().catch(() => {});
  });
  const urlSegura = r.url && /^https?:\/\//i.test(r.url) ? r.url : null;
  const adjunto = typeof r.archivo === 'string' ? r.archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/) : null;
  const rutaAdjunto = adjunto ? `/${adjunto[1]}/${encodeURIComponent(adjunto[2])}` : null;
  const notas = h('div', { class: 'md' }, h('span', { class: 'tenue' }, 'Cargando las notas…'));
  const tarjeta = h('article', { class: 'tarjeta-orden', 'aria-busy': 'true', 'aria-labelledby': 'orden-titulo' },
    h('div', { class: 'tenue' }, `${nombreTipo(r.tipo)}${r.fecha ? ` · ${dia(r.fecha)}` : ''}`),
    h('h2', { id: 'orden-titulo', tabindex: '-1' }, r.titulo || '(sin título)'),
    urlSegura ? h('a', { class: 'rompe', href: urlSegura, target: '_blank', rel: 'noopener noreferrer' }, urlSegura) : (r.url ? h('span', { class: 'rompe' }, r.url) : null),
    rutaAdjunto && adjunto[1] === 'imagenes' ? h('img', { class: 'vista', src: rutaAdjunto, alt: r.titulo }) : null,
    rutaAdjunto && adjunto[1] === 'archivos' ? h('a', { href: rutaAdjunto, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir el PDF en otra pestaña') : null,
    r.vistaPrevia && (r.vistaPrevia.titulo || r.vistaPrevia.descripcion) ? h('div', { class: 'vista-previa' },
      r.vistaPrevia.sitio ? h('span', { class: 'tenue' }, r.vistaPrevia.sitio) : null,
      r.vistaPrevia.titulo && r.vistaPrevia.titulo !== r.titulo ? h('strong', {}, r.vistaPrevia.titulo) : null,
      r.vistaPrevia.descripcion ? h('span', {}, r.vistaPrevia.descripcion) : null) : null,
    notas);
  poner($('lista'), cabecera, cuentas, tarjeta,
    h('section', { class: 'acciones-orden' },
      seccionTemasSugeridos(r, (cambios) => ponerEn(cambios.padres[0])) ?? h('p', { class: 'tenue' }, 'No hay temas sugeridos: no comparte palabras con ningún tema ni con lo que hay en ellos.'),
      buscadorDeRecurso({ etiqueta: 'Otro tema… (escribe su nombre)', soloTemas: true, excluir: new Set([r.id]), alElegir: ponerEn }),
      h('div', { class: 'linea' },
        h('button', { type: 'button', class: 'principal', onclick: () => { saltarEnOrden(orden); pintarLista(); } }, 'Saltar'),
        h('button', { type: 'button', class: 'peligro', onclick: () => pedirEliminar([r.id]) }, 'Eliminar'),
        h('span', { style: 'flex:1' }),
        h('button', { type: 'button', onclick: () => { terminarOrden(orden); pintarLista(); } }, 'Terminar'))));
  // Al pasar a otro recurso, el foco va a su título: con teclado o lector de pantalla se sabe que cambió.
  if (orden.mostrado !== r.id && !$('dialogo').open) tarjeta.querySelector('h2').focus({ preventScroll: true });
  orden.mostrado = r.id;
  const turno = ++pintadasDeOrden;
  api(`/api/recursos/${encodeURIComponent(r.id)}`)
    .then((d) => { if (turno === pintadasDeOrden) poner(notas, ...(d.cuerpo.trim() ? pintarMarkdown(d.cuerpo, contextoDe(d)) : [h('span', { class: 'tenue' }, 'Sin notas.')])); })
    .catch((e) => { if (turno === pintadasDeOrden) poner(notas, h('span', { class: 'rota' }, `No se pudieron cargar las notas: ${e.message}`)); })
    .finally(() => { if (turno === pintadasDeOrden) tarjeta.removeAttribute('aria-busy'); });
}

// ---------- Detalle ----------

async function abrirDetalle(id) {
  if (estado.detalle !== id) estado.editando = null;
  estado.detalle = id;
  pintarLista();
  await intentar(pintarDetalle)();
}

// Mientras el detalle se pide y se pinta, #detalle lleva aria-busy: lo anuncia a los lectores de pantalla y
// es el dato que esperan las pruebas de interfaz en lugar de un tiempo fijo (G-09).
let detallesEnCurso = 0;
async function pintarDetalle() {
  const caja = $('detalle');
  detallesEnCurso++;
  caja.setAttribute('aria-busy', 'true');
  try { await componerDetalle(caja); } finally { if (--detallesEnCurso === 0) caja.removeAttribute('aria-busy'); }
}

async function componerDetalle(caja) {
  if (estado.nodo === 'papelera') return pintarDetalleDePapelera(caja);
  if (!estado.detalle) { caja.replaceChildren(); return; }
  const pedido = estado.detalle;
  const r = await api(`/api/recursos/${encodeURIComponent(pedido)}`);
  if (estado.detalle !== pedido) return; // mientras llegaba la respuesta se abrió otro recurso
  // «alRechazo» (las notas, G-24.2 y G-33): si el servidor no guarda, aquí no se repinta, para no perder lo escrito;
  // quien llama decide cómo avisarlo.
  const guardar = async (cambios, mensaje = 'Guardado.', alRechazo = null) => {
    try {
      const nuevo = await api(`/api/recursos/${encodeURIComponent(r.id)}`, 'PATCH', cambios);
      if ('cuerpo' in cambios) estado.editando = null;
      actualizar(nuevo);
      avisar(mensaje, false, deshacer(nuevo.operacion, 'El recurso volvió a como estaba.'));
      pintar();
      if (nuevo.operacion) refrescarHistorial().catch(() => {});
    } catch (e) {
      if (alRechazo) { alRechazo(e); return; }
      avisar(e.message, true);
      intentar(pintarDetalle)(); // un cambio rechazado no se queda escrito en pantalla
    }
  };
  const seccion = (titulo, ...contenido) => h('section', { class: 'seccion' }, titulo ? h('h2', {}, titulo) : null, ...contenido);

  const titulo = h('input', { class: 'titulo-edit', type: 'text', value: r.titulo, 'aria-label': 'Título', onchange: (e) => guardar({ titulo: e.target.value }) });
  const urlSegura = r.url && /^https?:\/\//i.test(r.url) ? r.url : null;
  const adjunto = typeof r.archivo === 'string' ? r.archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/) : null;
  const rutaAdjunto = adjunto ? `/${adjunto[1]}/${encodeURIComponent(adjunto[2])}` : null;

  const padres = h('div', { class: 'chips' }, ...r.padres.map((p) => h('span', { class: 'chip' },
    porId.get(p)?.titulo ?? '(recurso eliminado)',
    h('button', { type: 'button', 'aria-label': `Quitar de ${porId.get(p)?.titulo ?? p}`, onclick: () => guardar({ padres: r.padres.filter((x) => x !== p) }, 'Se quitó el padre.') }, 'Quitar'))));

  const metas = Object.entries(r.metacampos);
  // Con tipo (G-20): una lista sugiere sus valores y un valor que no calza se marca, sin cambiarlo.
  const filasMeta = metas.flatMap(([clave, valor], i) => {
    const def = definicionDe(esquema.tipos, clave);
    const ajuste = calza(valor, def);
    const lista = def?.tipo === 'lista' ? `valores-meta-${i}` : null;
    return [h('div', { class: 'meta' },
      h('input', { type: 'text', value: clave, 'aria-label': 'Nombre del metacampo', onchange: (e) => {
        const nuevo = {};
        for (const [k, v] of metas) nuevo[k === clave ? e.target.value.trim() : k] = v;
        guardar({ metacampos: nuevo });
      } }),
      h('input', { type: 'text', value: String(valor), 'aria-label': `Valor de ${clave}`, 'aria-invalid': String(!ajuste.ok), list: lista,
        placeholder: def?.tipo === 'fecha' ? 'aaaa-mm-dd' : null, title: def ? `Tipo: ${TIPOS_META[def.tipo]}` : null,
        onchange: (e) => guardar({ metacampos: { ...r.metacampos, [clave]: e.target.value } }) }),
      h('button', { type: 'button', 'aria-label': `Eliminar ${clave}`, onclick: () => { const n = { ...r.metacampos }; delete n[clave]; guardar({ metacampos: n }, 'Metacampo eliminado.'); } }, 'Eliminar')),
    lista ? h('datalist', { id: lista }, ...def.valores.map((v) => h('option', { value: v }))) : null,
    ajuste.ok ? null : h('div', { class: 'no-calza' }, `«${clave}» es de tipo ${TIPOS_META[def.tipo]} y este valor ${ajuste.motivo}. Se guarda igual.`)];
  });
  const nuevaClave = h('input', { type: 'text', placeholder: 'Nombre', 'aria-label': 'Nombre del metacampo nuevo', list: 'claves-usadas' });
  const nuevoValor = h('input', { type: 'text', placeholder: 'Valor', 'aria-label': 'Valor del metacampo nuevo' });
  const clavesUsadas = [...new Set(recursos.flatMap((x) => Object.keys(x.metacampos)))].sort();
  const agregarMeta = () => {
    const k = nuevaClave.value.trim();
    if (!k) { avisar('Escribe el nombre del metacampo.', true); return; }
    guardar({ metacampos: { ...r.metacampos, [k]: nuevoValor.value } }, 'Metacampo agregado.');
  };

  // Las notas se ven interpretadas; el cuadro de texto aparece al pulsar «Editar notas» o si aún no hay nada escrito.
  const editando = estado.editando === r.id || !r.cuerpo.trim();
  const cuerpo = h('textarea', { rows: 8, value: r.cuerpo, 'aria-label': 'Notas' });
  // G-24.2: guardar manda la versión con que se abrieron las notas; si el archivo cambió por fuera, se avisa aquí.
  const avisoPorFuera = h('div', { class: 'por-fuera-aviso', role: 'alert', hidden: true });
  // G-33: cualquier otro rechazo (o el servidor detenido) deja el cuadro abierto con lo escrito y dice por qué.
  const avisoRechazo = h('div', { class: 'notas-rechazadas', role: 'alert', hidden: true });
  const guardarNotas = (base) => guardar({ cuerpo: cuerpo.value, porFuera: base }, 'Notas guardadas.', (e) => {
    estado.editando = r.id;
    if (e.datos?.conflicto === 'por_fuera') { avisoRechazo.hidden = true; mostrarConflicto(e.datos); } else mostrarRechazo(edicion, e);
  });
  const edicion = { id: r.id, cuadro: cuerpo, original: r.cuerpo, porFuera: r.porFuera ?? 0, aviso: avisoPorFuera, rechazo: avisoRechazo, guardarNotas };
  notasEnEdicion = editando ? edicion : null;
  const notas = editando
    ? [avisoPorFuera, avisoRechazo, cuerpo, autocompletarIncrustaciones(cuerpo, r.id),
      h('span', { class: 'tenue' }, 'Admite Markdown. Escribe ![[ para incrustar otro recurso o [[ para enlazarlo.'),
      h('div', { class: 'linea' },
        h('button', { class: 'principal', type: 'button', onclick: () => guardarNotas(edicion.porFuera) }, 'Guardar notas'),
        r.cuerpo.trim() ? h('button', { type: 'button', onclick: () => { estado.editando = null; intentar(pintarDetalle)(); } }, 'Cancelar') : null)]
    : [h('div', { class: 'md' }, ...pintarMarkdown(r.cuerpo, contextoDe(r))),
      h('div', {}, h('button', { type: 'button', onclick: () => { estado.editando = r.id; intentar(pintarDetalle)(); } }, 'Editar notas'))];
  const relacion = (titulo, ids) => (ids?.size ? seccion(`${titulo} · ${ids.size}`, h('div', { class: 'relaciones' },
    ...[...ids].map((id) => h('button', { class: 'enlace', type: 'button', onclick: () => abrirDetalle(id) }, porId.get(id)?.titulo || '(sin título)')))) : null);
  const anidados = hijosDe.get(r.id) ?? [];
  const clasificado = METODOS[r.clasificadoPor];

  // Futuros: una decisión muestra sus criterios; una etapa, a qué lleva, su evidencia y su valor en cada criterio.
  const cambiarRelacion = (ruta) => intentar(async (datos, mensaje) => { avisarConDeshacer(await api(ruta, 'POST', datos), mensaje, 'La relación quedó como estaba.'); pintar(); });
  const relacionar = cambiarRelacion('/api/relaciones'), desrelacionar = cambiarRelacion('/api/relaciones/quitar');
  const tituloDe = (id) => porId.get(id)?.titulo || '(sin título)';
  const abrir = (id) => h('button', { class: 'enlace', type: 'button', onclick: () => abrirDetalle(id) }, tituloDe(id));
  const decision = esEtapa(r) ? decisionDe(r) : null;
  let seccionesDeFuturos = [];
  if (r.tipo === 'decision') {
    const criterios = r.criterios ?? [];
    const nuevoCriterio = h('input', { type: 'text', placeholder: 'Nombre del criterio', 'aria-label': 'Criterio nuevo', maxLength: 40 });
    const agregarCriterio = () => {
      if (!nuevoCriterio.value.trim()) { avisar('Escribe el nombre del criterio.', true); return; }
      guardar({ criterios: [...criterios, nuevoCriterio.value] }, 'Criterio agregado.');
    };
    const origenes = [...(abiertaPor.get(r.id) ?? [])];
    seccionesDeFuturos = [
      origenes.length ? seccion(`Sale de · ${origenes.length}`, h('div', { class: 'relaciones' }, ...origenes.map((id) => h('div', { class: 'relacion' }, abrir(id),
        decisionDe(porId.get(id)) ? h('span', { class: 'tenue' }, `en «${decisionDe(porId.get(id)).titulo}»`) : null)))) : null,
      seccion('Criterios de comparación',
      h('span', { class: 'tenue' }, `Decisión ${(CLASES[r.clase]?.nombre ?? CLASES.libre.nombre).toLowerCase()}. Cada opción y consecuencia se valora en estos criterios.`),
      criterios.length ? h('div', { class: 'chips' }, ...criterios.map((c) => h('span', { class: 'chip' }, c,
        h('button', { type: 'button', 'aria-label': `Quitar el criterio ${c}`, onclick: () => guardar({ criterios: criterios.filter((x) => x !== c) }, 'Criterio quitado.') }, 'Quitar')))) : null,
      h('div', { class: 'linea' }, nuevoCriterio, h('button', { type: 'button', onclick: agregarCriterio }, 'Agregar criterio')),
      h('div', { class: 'linea' }, h('button', { type: 'button', onclick: () => irANodo(r.id) }, 'Ver sus futuros'),
        // G-40: se descarga un Markdown con las notas, los futuros, lo elegido y lo descartado.
        h('a', { href: `/api/exportar/${encodeURIComponent(r.id)}`, download: '', 'data-exportar': '' }, 'Exportar en Markdown'))),
    seccion('Elección',
      ...(reemplazadaPor(r.id).length ? [h('div', { class: 'reemplazo-aviso' }, h('span', {}, 'Reemplazada por '),
        ...reemplazadaPor(r.id).map((x) => abrir(x)))] : []),
      ...(r.elegido ? [
      h('strong', {}, r.elegido.texto || tituloDeCamino(r.elegido.camino)),
      h('span', { class: 'tenue' }, `Elegido el ${dia(r.elegido.fecha) || 'día que no quedó anotado'}.`),
      r.elegido.motivo ? h('div', {}, h('strong', {}, 'Por qué: '), r.elegido.motivo) : null,
      r.elegido.descartados.length ? h('div', { class: 'relaciones' }, h('span', { class: 'tenue' }, `Al elegir ya se había descartado · ${r.elegido.descartados.length}`),
        ...r.elegido.descartados.map((x) => h('div', {}, x.texto || tituloDeCamino(x.camino), x.motivo ? h('span', { class: 'tenue' }, ` — ${x.motivo}`) : null))) : h('span', { class: 'tenue' }, 'Al elegir no había ningún futuro descartado.'),
      h('div', {}, h('button', { type: 'button', onclick: () => pedirReapertura(r) }, 'Reabrir la decisión')),
    ] : [h('span', { class: 'tenue' }, 'Todavía no se eligió ningún futuro. Se elige desde su fila, en «Ver sus futuros».')])),
    // G-15: cada reapertura deja la elección anterior aquí, con cuándo se eligió, cuándo se reabrió y por qué.
    r.historial?.length ? (() => {
      const veces = r.historial.length + (r.elegido ? 1 : 0);
      return seccion(`Historial · ${r.historial.length}`,
        h('span', { class: 'tenue' }, `Se decidió ${veces} ${veces === 1 ? 'vez' : 'veces'} y se reabrió ${r.historial.length} ${r.historial.length === 1 ? 'vez' : 'veces'}.`),
        ...[...r.historial].reverse().map((x) => h('div', { class: 'relaciones historial' },
          h('strong', {}, x.texto || tituloDeCamino(x.camino)),
          h('span', { class: 'tenue' }, `Elegido el ${dia(x.fecha) || '?'} · reabierta el ${dia(x.reabierta) || '?'}`),
          x.motivo ? h('div', {}, h('strong', {}, 'Por qué se eligió: '), x.motivo) : null,
          x.motivoReapertura ? h('div', {}, h('strong', {}, 'Por qué cambió: '), x.motivoReapertura) : h('span', { class: 'tenue' }, 'No se anotó por qué cambió.'))));
    })() : null];
  } else if (esEtapa(r)) {
    const lleva = r.relaciones.filter((x) => x.tipo === 'lleva_a');
    const evidencia = evidenciaDe(r);
    const sentido = h('select', { 'aria-label': 'Sentido de la evidencia' }, ...Object.entries(SENTIDOS).map(([k, texto]) => h('option', { value: k }, texto)));
    const grupo = (clave) => {
      const suyas = evidencia.filter((x) => x.sentido === clave);
      return suyas.length ? h('div', { class: 'relaciones' }, h('strong', {}, SENTIDOS[clave]), ...suyas.map((x) => h('div', { class: 'relacion' }, abrir(x.a),
        h('button', { type: 'button', 'aria-label': `Quitar la evidencia ${tituloDe(x.a)}`, onclick: () => desrelacionar({ de: r.id, tipo: 'evidencia', a: x.a }, 'Evidencia quitada.') }, 'Quitar')))) : null;
    };
    const criterios = decision?.criterios ?? [];
    // Sugerencias (E-G): se calculan aquí por reglas y no se guardan; aceptar una la conecta como cualquier otra evidencia.
    const ocultas = sugerenciasOcultas.get(r.id) ?? new Set();
    const sugeridas = sugerenciasDe(r.id, porId, { excluir: ocultas });
    const aceptar = (id, clave) => relacionar({ de: r.id, tipo: 'evidencia', a: id, sentido: clave }, 'Evidencia conectada.');
    const sugerencias = sugeridas.length ? h('div', { class: 'sugerencias' },
      h('strong', {}, `Sugerencias · ${sugeridas.length}`),
      h('span', { class: 'tenue' }, 'Recursos que comparten palabras con el título de esta etapa. No se guardan hasta que aceptes una.'),
      ...sugeridas.map((x) => h('div', { class: 'relacion sugerencia' },
        h('span', { class: 'marca' }, 'Sugerido'), abrir(x.id),
        h('span', { class: 'tenue motivo' }, `Por: ${x.palabras.join(', ')}${x.mismoTema ? ' · mismo tema' : ''}`),
        ...Object.entries(SENTIDOS).map(([clave, texto]) => h('button', { type: 'button', 'aria-label': `Aceptar ${tituloDe(x.id)} como evidencia ${texto.toLowerCase()}`, onclick: () => aceptar(x.id, clave) }, texto)),
        h('button', { type: 'button', 'aria-label': `No sugerir ${tituloDe(x.id)}`, onclick: () => { sugerenciasOcultas.set(r.id, ocultas.add(x.id)); intentar(pintarDetalle)(); } }, 'No sirve')))) : null;
    seccionesDeFuturos = [
      decision ? seccion('Decisión', h('div', {}, h('button', { class: 'enlace', type: 'button', onclick: () => irANodo(decision.id) }, decision.titulo))) : null,
      seccion('Estado', ...(r.descartada ? [
        h('span', {}, `Descartada${dia(r.descartada.fecha) ? ` el ${dia(r.descartada.fecha)}` : ''}. Los futuros que pasan por aquí quedan descartados.`),
        h('div', {}, h('strong', {}, 'Por qué: '), r.descartada.motivo),
        h('div', {}, h('button', { type: 'button', onclick: () => reabrirEtapa({ etapa: r.id }) }, 'Reabrir')),
      ] : [h('div', {}, h('button', { type: 'button', onclick: () => pedirDescarte(r) }, 'Descartar esta etapa'))])),
      seccion(`Lleva a · ${lleva.length}`,
        ...lleva.map((x) => h('div', { class: 'relacion' }, abrir(x.a),
          h('input', { type: 'text', value: x.condicion ?? '', placeholder: 'Condición (opcional)', 'aria-label': `Condición para llegar a ${tituloDe(x.a)}`, onchange: (e) => relacionar({ de: r.id, tipo: 'lleva_a', a: x.a, condicion: e.target.value }, 'Condición guardada.') }),
          h('button', { type: 'button', 'aria-label': `Quitar la conexión con ${tituloDe(x.a)}`, onclick: () => desrelacionar({ de: r.id, tipo: 'lleva_a', a: x.a }, 'Conexión quitada: la consecuencia sigue en la decisión.') }, 'Quitar'))),
        decision ? h('div', {}, h('button', { type: 'button', onclick: () => pedirEtapa({ desde: r }) }, 'Agregar consecuencia')) : null,
        decision ? buscadorDeRecurso({ etiqueta: 'O conectar con una consecuencia que ya existe…', crear: false, vacio: 'Ninguna consecuencia de esta decisión coincide.',
          solo: (x) => x.tipo === 'consecuencia' && x.padres.includes(decision.id), excluir: new Set([r.id, ...lleva.map((x) => x.a)]),
          alElegir: (a) => relacionar({ de: r.id, tipo: 'lleva_a', a }, 'Conectada.') }) : null),
      decision ? seccion(`Abre decisiones · ${subdecisionesDe(r).length}`,
        ...subdecisionesDe(r).map((d) => h('div', { class: 'relacion' },
          h('button', { class: 'enlace', type: 'button', onclick: () => irANodo(d.id) }, d.titulo), h('span', { class: 'tenue' }, resumenDeDecision(d)),
          h('button', { type: 'button', 'aria-label': `Quitar el enlace con la decisión ${d.titulo}`, onclick: () => desrelacionar({ de: r.id, tipo: 'abre', a: d.id }, 'Enlace quitado: la decisión sigue en «Futuros».') }, 'Quitar'))),
        h('div', {}, h('button', { type: 'button', onclick: () => pedirSubdecision(r) }, 'Abrir otra decisión')),
        buscadorDeRecurso({ etiqueta: 'O enlazar una decisión que ya existe…', crear: false, vacio: 'Ninguna decisión coincide.',
          solo: (x) => x.tipo === 'decision' && x.id !== decision.id, excluir: new Set(subdecisionesDe(r).map((d) => d.id)),
          alElegir: (a) => relacionar({ de: r.id, tipo: 'abre', a }, 'Decisión enlazada.') })) : null,
      vieneDe.get(r.id)?.size ? seccion(`Viene de · ${vieneDe.get(r.id).size}`, h('div', { class: 'relaciones' }, ...[...vieneDe.get(r.id)].map(abrir))) : null,
      seccion(`Evidencia · ${evidencia.length}`, grupo('a_favor'), grupo('en_contra'),
        h('div', { class: 'linea' }, h('span', { class: 'tenue' }, 'Conectar un recurso como evidencia:'), sentido),
        buscadorDeRecurso({ etiqueta: 'Escribe el título del recurso…', crear: false, vacio: 'Ningún recurso coincide.',
          solo: (x) => !esEtapa(x), excluir: new Set([r.id, ...evidencia.map((x) => x.a)]),
          alElegir: (a) => relacionar({ de: r.id, tipo: 'evidencia', a, sentido: sentido.value }, 'Evidencia conectada.') }),
        sugerencias),
      criterios.length ? seccion('Criterios', h('div', { class: 'criterios' }, ...criterios.map((c) => {
        const actual = r.metacampos[c] === undefined ? '' : String(r.metacampos[c]);
        return h('label', { class: 'campo' }, h('span', {}, c),
          h('select', { onchange: (e) => { const n = { ...r.metacampos }; if (e.target.value) n[c] = e.target.value; else delete n[c]; guardar({ metacampos: n }, 'Criterio guardado.'); } },
            ...[...new Set(['', ...NIVELES, actual])].map((v) => h('option', { value: v, selected: v === actual }, v || 'Sin valorar'))));
      }))) : null,
    ];
  }
  const sirveDe = evidenciaEn.get(r.id) ?? [];

  // Relaciones con tipo (G-17): las que salen se leen con «ida» y las que llegan con «vuelta»; se quitan desde cualquiera de los dos lados.
  const salen = (r.relaciones ?? []).filter((x) => Object.hasOwn(VINCULOS, x.tipo));
  const llegan = vinculadoPor.get(r.id) ?? [];
  const filaVinculo = (etiqueta, otro, quitar) => h('div', { class: 'relacion vinculo' }, h('span', { class: 'tenue' }, etiqueta), abrir(otro),
    h('button', { type: 'button', 'aria-label': `Quitar la relación con ${tituloDe(otro)}`, onclick: quitar }, 'Quitar'));
  const tipoVinculo = h('select', { 'aria-label': 'Tipo de relación' }, ...Object.entries(VINCULOS).map(([k, v]) => h('option', { value: k }, v.ida)));
  // Trazabilidad (G-18): una historia muestra sus tareas, las pruebas que la cubren y los ADR de los que depende; una tarea, su historia.
  const traza = trazabilidad(recursos);
  const listaDe = (titulo, lista) => h('div', { class: 'relaciones' }, h('strong', {}, `${titulo} · ${lista.length}`),
    ...(lista.length ? lista.map((x) => abrir(x.id)) : [h('span', { class: 'tenue' }, 'Ninguno todavía.')]));
  const seccionTraza = traza.esHistoria(r.id) ? (() => {
    const d = traza.de(r.id);
    return seccion('Trazabilidad', listaDe('Tareas', d.tareas), listaDe('Pruebas que la cubren', d.pruebas), listaDe('ADR de los que depende', d.adrs),
      h('span', { class: 'tenue' }, 'Se calcula por reglas: ver «Huecos» en el árbol.'));
  })() : traza.historiasDeTarea(r.id).length ? seccion('Trazabilidad', listaDe('Historia', traza.historiasDeTarea(r.id))) : null;
  const seccionVinculos = seccion(`Relaciones · ${salen.length + llegan.length}`,
    ...salen.map((x) => filaVinculo(VINCULOS[x.tipo].ida, x.a, () => desrelacionar({ de: r.id, tipo: x.tipo, a: x.a }, 'Relación quitada.'))),
    ...llegan.map((x) => filaVinculo(VINCULOS[x.tipo].vuelta, x.de, () => desrelacionar({ de: x.de, tipo: x.tipo, a: r.id }, 'Relación quitada.'))),
    h('div', { class: 'linea' }, h('span', { class: 'tenue' }, 'Este recurso…'), tipoVinculo),
    buscadorDeRecurso({ etiqueta: 'Escribe el título del otro recurso…', crear: false, vacio: 'Ningún recurso coincide.', excluir: new Set([r.id]),
      alElegir: (a) => relacionar({ de: r.id, tipo: tipoVinculo.value, a }, 'Relación guardada.') }));

  poner(caja,
    seccion(null,
      h('div', { class: 'tenue' }, `${nombreTipo(r.tipo)}${r.adjunto ? ' · adjunto de Teams' : ''}${r.fecha ? ` · ${dia(r.fecha)}` : ''}`),
      titulo,
      urlSegura ? h('a', { class: 'rompe', href: urlSegura, target: '_blank', rel: 'noopener noreferrer' }, urlSegura) : (r.url ? h('span', { class: 'rompe' }, r.url) : null),
      rutaAdjunto && adjunto[1] === 'imagenes' ? h('img', { class: 'vista', src: rutaAdjunto, alt: r.titulo }) : null,
      rutaAdjunto && adjunto[1] === 'archivos' ? h('a', { href: rutaAdjunto, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir el PDF en otra pestaña') : null,
      estado.nodo === 'telarana' && estado.grafo?.centro === r.id ? null : h('div', {}, h('button', { type: 'button', onclick: () => abrirTelarana(r.id) }, 'Ver su telaraña'))),
    seccion('Cuelga de', r.padres.length ? padres : h('span', { class: 'tenue' }, 'Está en la Bandeja.'),
      r.padres.length ? null : seccionTemasSugeridos(r, guardar),
      clasificado ? h('span', { class: 'tenue' }, `Lo clasificó el programa por ${clasificado}. Si cambias sus padres, deja de contar como clasificado por el programa.`) : null,
      buscadorDeRecurso({ etiqueta: 'Anidar en… (escribe un tema o recurso)', excluir: new Set([r.id, ...r.padres]), alElegir: (p) => guardar({ padres: [...r.padres, p] }, 'Anidado.') })),
    r.vistaPrevia && (r.vistaPrevia.descripcion || r.vistaPrevia.titulo) ? seccion(`Vista previa${r.vistaPrevia.sitio ? ` · ${r.vistaPrevia.sitio}` : ''}`,
      r.vistaPrevia.titulo && r.vistaPrevia.titulo !== r.titulo ? h('strong', {}, r.vistaPrevia.titulo) : null,
      r.vistaPrevia.descripcion ? h('div', {}, r.vistaPrevia.descripcion) : null) : null,
    seccionDeEnlace(r, (nuevo) => { actualizar(nuevo); pintar(); refrescarHistorial().catch(() => {}); }),
    ...seccionesDeFuturos,
    sirveDe.length ? seccion(`Es evidencia de · ${sirveDe.length}`, h('div', { class: 'relaciones' },
      ...sirveDe.map((x) => h('div', { class: 'relacion' }, h('span', { class: 'tenue' }, SENTIDOS[x.sentido]), abrir(x.etapa))))) : null,
    anidados.length && r.tipo !== 'decision' ? seccion(`Contiene · ${anidados.length}`, h('button', { class: 'enlace', type: 'button', onclick: () => irANodo(r.id) }, 'Ver sus recursos en la lista')) : null,
    esContenedor(r) && r.tipo !== 'decision' ? seccion('Unir con otro tema',
      h('span', { class: 'tenue' }, 'Todo lo que cuelga de este pasa al tema que elijas, y este va a la papelera.'),
      buscadorDeRecurso({ etiqueta: 'Unir con… (escribe un tema)', soloTemas: true, crear: false, excluir: new Set([r.id, ...descendientes(r.id)]), alElegir: (destino) => pedirUnir(r.id, destino) })) : null,
    seccionTraza,
    seccionVinculos,
    seccion('Repaso',
      r.archivado ? h('div', { class: 'linea' }, h('span', { class: 'aviso-papelera' }, `Archivado el ${hora(r.archivado)}`),
        h('button', { type: 'button', onclick: repasar(r.id, 'desarchivado') }, 'Desarchivar')) : null,
      h('label', { class: 'campo' }, h('span', {}, 'Fecha de revisión'),
        h('div', { class: 'linea' },
          h('input', { type: 'date', value: r.revisar ?? '', 'aria-label': 'Fecha de revisión', onchange: (e) => guardar({ revisar: e.target.value }, e.target.value ? 'Fecha de revisión guardada.' : 'Fecha de revisión quitada.') }),
          r.revisar ? h('button', { type: 'button', onclick: () => guardar({ revisar: '' }, 'Fecha de revisión quitada.') }, 'Quitar') : null)),
      h('span', { class: 'tenue' }, 'Ese día aparece en «Hoy».'),
      r.repasos?.length ? h('div', { class: 'relaciones' }, h('span', { class: 'tenue' }, `Registro · ${r.repasos.length}`),
        ...[...r.repasos].reverse().map((x) => h('div', {}, `${hora(x.fecha)} · ${ACCIONES[x.accion]}${x.revisar ? ` (vencía el ${x.revisar})` : ''}`))) : null),
    seccion('Metacampos', ...filasMeta,
      h('div', { class: 'meta' }, nuevaClave, nuevoValor, h('button', { type: 'button', onclick: agregarMeta }, 'Agregar')),
      h('datalist', { id: 'claves-usadas' }, ...clavesUsadas.map((k) => h('option', { value: k }))),
      h('div', {}, h('button', { type: 'button', class: 'enlace', onclick: () => pintarTipos() }, 'Tipos de metacampos…'))),
    seccion('Notas', ...notas),
    relacion('Incrusta a', incrustaA.get(r.id)),
    relacion('Incrustado en', incrustadoEn.get(r.id)),
    relacion('Menciona a', mencionaA.get(r.id)),
    relacion('Mencionado en', mencionadoEn.get(r.id)),
    seccion(null, h('div', { class: 'ruta' }, r.ruta ?? `datos/recursos/${r.archivoMd}`),
      h('div', { class: 'tenue', 'data-modificado': '' }, r.modificado ? `Modificado el ${hora(r.modificado)}.` : `Sin cambios desde la aplicación${r.fecha ? `; su fecha es el ${dia(r.fecha)}` : ''}.`),
      h('div', { class: 'linea' },
        h('button', { class: 'enlace', type: 'button', onclick: () => { estado.detalle = null; pintar(); } }, 'Cerrar'),
        h('span', { style: 'flex:1' }),
        h('button', { class: 'peligro', type: 'button', onclick: () => pedirEliminar([r.id]) }, 'Eliminar'))),
  );
}

// ---------- Arranque ----------

function pintar() {
  $('contador').textContent = `${recursos.length} recursos`;
  pintarArbol();
  pintarLista();
  intentar(pintarDetalle)();
}

$('buscar').addEventListener('input', (e) => { estado.texto = e.target.value; estado.pagina = 1; pintarLista(); });
$('nuevo-recurso').addEventListener('click', () => abrirNuevoRecurso());
$('nuevo-tema').addEventListener('click', intentar(async () => {
  const nombre = prompt('Nombre del tema nuevo:');
  if (!nombre || !nombre.trim()) return;
  const padres = porId.has(estado.nodo) ? [estado.nodo] : [];
  const tema = await api('/api/recursos', 'POST', { tipo: 'tema', titulo: nombre, padres });
  actualizar(tema);
  for (const p of padres) abiertos.add(p);
  avisar(`Tema «${tema.titulo}» creado.`);
  pintar();
}));

// ---------- Cambios hechos por fuera (G-24, ADR 0020) ----------

// La página pregunta al servidor cada 10 s si otro programa cambió algún archivo (G-52), y además al volver a ella
// (G-45). Si cambió el recurso abierto y sus notas tienen algo sin guardar, no se repinta: se avisa y el usuario decide.
const CADA_CUANTO = 10000;
let datosCargados = false; // G-53: la ronda guardada no se mira antes de tener los recursos
let versionDatos = null; // la versión del servidor con que se cargaron los datos; null si el servidor no vigila
let entrada = { carpeta: null, rechazados: [] }; // G-23: la carpeta de entrada y lo que quedó en ella sin traer
let notasEnEdicion = null; // { id, cuadro, original, porFuera, aviso, guardarNotas } mientras el detalle muestra el cuadro de las notas
const notasSinGuardar = () => Boolean(notasEnEdicion && notasEnEdicion.id === estado.detalle && notasEnEdicion.cuadro.isConnected && notasEnEdicion.cuadro.value !== notasEnEdicion.original);

// «datos» viene del rechazo del servidor ({ porFuera, cuerpo }) o de leer el recurso de nuevo; sin cuerpo, se eliminó.
function mostrarConflicto(datos) {
  const n = notasEnEdicion;
  if (!n?.cuadro.isConnected) return;
  const eliminado = datos.eliminado || typeof datos.cuerpo !== 'string';
  poner(n.aviso,
    h('strong', {}, eliminado ? 'Este recurso se eliminó por fuera de la aplicación mientras editabas las notas.' : 'Las notas cambiaron por fuera de la aplicación mientras las editabas.'),
    h('span', {}, eliminado ? 'Lo que escribiste sigue en el cuadro, pero ya no se puede guardar aquí: cópialo antes de cerrar.' : 'Lo que escribiste sigue en el cuadro, sin guardar.'),
    eliminado ? null : h('details', {}, h('summary', {}, 'Ver cómo quedaron en el archivo'), h('pre', { class: 'por-fuera-texto' }, datos.cuerpo || '(vacías)')),
    eliminado ? null : h('div', { class: 'linea' },
      h('button', { type: 'button', onclick: () => n.guardarNotas(datos.porFuera) }, 'Guardar lo mío encima'),
      h('button', { type: 'button', onclick: () => { estado.editando = null; intentar(pintarDetalle)(); } }, 'Descartar lo mío y ver el archivo')));
  n.aviso.hidden = false;
}

// G-33: el servidor no guardó las notas por otra razón que un cambio externo. Sin respuesta del servidor (fetch falla
// antes de recibir nada) el error no trae «datos»: está detenido o se cortó la conexión.
function mostrarRechazo(edicion, e) {
  const motivo = e.datos ? e.message : 'no se pudo conectar con el servidor. Si lo detuviste, vuelve a iniciarlo y pulsa «Reintentar».';
  avisar(`No se guardaron las notas: ${motivo}`, true);
  poner(edicion.rechazo,
    h('strong', {}, 'No se guardaron las notas.'),
    h('span', { 'data-motivo': '' }, `Motivo: ${motivo}`),
    h('span', {}, 'Lo que escribiste sigue en el cuadro, sin guardar.'),
    h('div', { class: 'linea' }, h('button', { type: 'button', onclick: () => edicion.guardarNotas(edicion.porFuera) }, 'Reintentar')));
  edicion.rechazo.hidden = false;
  edicion.cuadro.focus();
}

// ---------- Paleta de comandos y atajos de teclado (G-27) ----------

// Hace algo después de que el diálogo terminó de cerrarse: el cierre vacía el diálogo, y una acción que abre otro
// (por ejemplo «Nuevo recurso») debe llegar después.
function trasCerrarDialogo(hacer) {
  const d = $('dialogo');
  if (!d.open) { hacer(); return; }
  d.addEventListener('close', () => setTimeout(hacer), { once: true });
  cerrarDialogo();
}

const ACCIONES_PALETA = [
  { id: 'nuevo', nombre: 'Nuevo recurso', clave: 'crear agregar', hacer: () => abrirNuevoRecurso() },
  { id: 'nuevo-link', nombre: 'Nuevo link', clave: 'crear agregar url', hacer: () => abrirNuevoRecurso('link') },
  { id: 'nueva-nota', nombre: 'Nuevo apunte', clave: 'crear agregar texto nota', hacer: () => abrirNuevoRecurso('nota') },
  { id: 'subir', nombre: 'Subir una imagen o un PDF', clave: 'crear agregar archivo', hacer: () => abrirNuevoRecurso('archivo') },
  { id: 'nueva-decision', nombre: 'Nueva decisión', clave: 'crear futuros', hacer: () => abrirNuevoRecurso('decision') },
  { id: 'nuevo-tema', nombre: 'Nuevo tema', clave: 'crear carpeta', hacer: () => $('nuevo-tema').click() },
  { id: 'ordenar', nombre: 'Ordenar la Bandeja de a uno', clave: 'clasificar', hacer: () => empezarOrden() },
  { id: 'ir-hoy', nombre: 'Ir a «Hoy»', clave: 'repaso revisar', hacer: () => irANodo('hoy') },
  { id: 'ir-bandeja', nombre: 'Ir a la Bandeja', hacer: () => irANodo('bandeja') },
  { id: 'ir-todos', nombre: 'Ir a «Todos»', clave: 'recursos', hacer: () => irANodo('todos') },
  { id: 'ir-futuros', nombre: 'Ir a Futuros', clave: 'decisiones', hacer: () => irANodo('futuros') },
  { id: 'ir-huecos', nombre: 'Ir a «Huecos»', clave: 'trazabilidad', hacer: () => irANodo('huecos') },
  { id: 'ir-historial', nombre: 'Ir a «Historial»', clave: 'deshacer operaciones', hacer: () => irANodo('historial') },
  { id: 'ir-papelera', nombre: 'Ir a la Papelera', clave: 'eliminados restaurar', hacer: () => irANodo('papelera') },
  { id: 'recargar', nombre: 'Recargar datos', clave: 'leer archivos', hacer: () => $('recargar').click() },
  { id: 'revisar-enlaces', nombre: 'Revisar enlaces', clave: 'rotos links comprobar', hacer: () => { irANodo('todos'); revisarEnlaces(); } },
  { id: 'marcador', nombre: 'Marcador para guardar páginas', clave: 'navegador favoritos capturar bookmarklet', hacer: () => mostrarMarcador() },
  { id: 'atajos', nombre: 'Ver los atajos de teclado', clave: 'ayuda teclas', hacer: () => mostrarAtajos() },
  { id: 'ajustes', nombre: 'Ajustes: tema y búsqueda por significado', clave: 'configuracion preferencias oscuro claro ollama', hacer: () => abrirAjustes() },
  { id: 'tema-claro', nombre: 'Tema claro', clave: 'ajustes colores', hacer: () => ponerTema('claro') },
  { id: 'tema-oscuro', nombre: 'Tema oscuro', clave: 'ajustes colores noche', hacer: () => ponerTema('oscuro') },
  { id: 'tema-sistema', nombre: 'Tema como el sistema', clave: 'ajustes colores', hacer: () => ponerTema('sistema') },
  { id: 'significado', nombre: 'Encender o apagar la búsqueda por significado', clave: 'ajustes ollama semantica', hacer: intentar(() => cambiarSignificado(!semantica.activa)) },
];

// Un tema o una decisión se abren en la lista; lo demás, en el detalle.
function irARecurso(id) {
  const r = porId.get(id);
  if (!r) return;
  if (r.tipo === 'tema' || r.tipo === 'decision') { irANodo(id); return; }
  abrirDetalle(id);
}

function abrirPaleta() {
  const entrada = h('input', { type: 'search', placeholder: 'Escribe una acción o el título de un recurso…', 'aria-label': 'Buscar acciones y recursos',
    role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'paleta-opciones', 'aria-autocomplete': 'list', autocomplete: 'off' });
  const lista = h('div', { id: 'paleta-opciones', class: 'paleta-opciones', role: 'listbox', 'aria-label': 'Resultados' });
  let opciones = [], elegida = 0;
  const ejecutar = (o) => trasCerrarDialogo(() => (o.clase === 'accion' ? ACCIONES_PALETA.find((a) => a.id === o.id).hacer() : irARecurso(o.id)));
  const pintarOpciones = () => {
    opciones = opcionesDePaleta(entrada.value, ACCIONES_PALETA, recursos);
    elegida = Math.min(elegida, Math.max(0, opciones.length - 1));
    poner(lista, ...(opciones.length ? opciones.map((o, i) => h('div', { id: `paleta-${i}`, class: 'paleta-opcion', role: 'option', 'aria-selected': String(i === elegida),
      onmousedown: (e) => e.preventDefault(), onclick: () => ejecutar(o) },
      h('span', {}, o.nombre), h('span', { class: 'tenue' }, o.clase === 'accion' ? 'acción' : nombreTipo(o.tipo))))
      : [h('div', { class: 'vacio' }, 'Nada coincide.')]));
    if (opciones.length) entrada.setAttribute('aria-activedescendant', `paleta-${elegida}`); else entrada.removeAttribute('aria-activedescendant');
    lista.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  entrada.addEventListener('input', () => { elegida = 0; pintarOpciones(); });
  entrada.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (opciones.length) elegida = (elegida + (e.key === 'ArrowDown' ? 1 : opciones.length - 1)) % opciones.length;
      pintarOpciones();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opciones[elegida]) ejecutar(opciones[elegida]);
    }
  });
  abrirDialogo('Ir a… o hacer…', entrada, lista, h('p', { class: 'tenue' }, 'Flechas para elegir, Enter para ir, Esc para cerrar. «?» lista los atajos.'));
  pintarOpciones();
  entrada.focus();
}

// G-22 · El marcador del navegador (D-08, ADR 0026): se arrastra a la barra de favoritos. Pulsado en otra página, abre
// la ventana /capturar de esta aplicación, donde se confirma. Aquí no se ejecuta: la política de contenido lo impide.
function mostrarMarcador() {
  const codigo = marcadorDe(location.origin);
  const enlace = h('a', { class: 'marcador', href: codigo, draggable: 'true',
    onclick: (e) => { e.preventDefault(); avisar('Arrástralo a la barra de favoritos; desde aquí no hace nada.'); } }, 'Guardar en Telaraña');
  const copiar = h('button', { type: 'button', onclick: intentar(async () => {
    await navigator.clipboard.writeText(codigo);
    avisar('Código del marcador copiado. Pégalo como dirección de un favorito nuevo.');
  }) }, 'Copiar el código');
  abrirDialogo('Marcador del navegador',
    h('p', {}, 'Arrastra este botón a la barra de favoritos del navegador (Ctrl+Mayús+B la muestra):'),
    h('p', {}, enlace),
    h('p', { class: 'tenue' }, 'En cualquier página, pulsa el favorito: se abre una ventana de Telaraña con el título y la dirección, y nada se guarda hasta que pulses «Guardar». Va a la Bandeja. Necesita el servidor abierto y que el navegador permita la ventana emergente.'),
    h('p', { class: 'tenue' }, `Si no se puede arrastrar, crea un favorito a mano y pega el código como dirección. Funciona mientras el servidor esté en ${location.origin}.`),
    h('div', { class: 'acciones' }, copiar, h('button', { type: 'button', class: 'principal', onclick: cerrarDialogo }, 'Cerrar')));
}

function mostrarAtajos() {
  abrirDialogo('Atajos de teclado',
    h('table', { class: 'atajos' }, h('tbody', {}, ...ATAJOS.map((a) => h('tr', {}, h('td', {}, h('kbd', {}, a.tecla)), h('td', {}, a.que))))),
    h('p', { class: 'tenue' }, 'Los atajos de una letra no actúan mientras escribes en un cuadro de texto ni con un diálogo abierto.'),
    h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: cerrarDialogo }, 'Cerrar')));
}

// ---------- Ajustes: tema (G-54) y búsqueda por significado (G-51) ----------

// El tema vive en el navegador (cada servidor, por su puerto, tiene el suyo); tema.js lo pone al cargar, antes de pintar.
const TEMAS = { sistema: 'Como el sistema', claro: 'Claro', oscuro: 'Oscuro' };
function temaElegido() { try { const t = localStorage.getItem('telarana.tema'); return Object.hasOwn(TEMAS, t) ? t : 'sistema'; } catch { return 'sistema'; } }
function ponerTema(t) {
  if (t === 'sistema') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t;
  try { if (t === 'sistema') localStorage.removeItem('telarana.tema'); else localStorage.setItem('telarana.tema', t); } catch { /* sin almacenamiento: solo esta página */ }
}

// La búsqueda por significado se guarda en el servidor (_ajustes.json de la carpeta de datos): vale para todo navegador.
function textoDeSignificado(s) {
  if (!s.activa) return s.error ?? `Apagada. Al encenderla usa ${s.modelo ?? 'el modelo de Ollama'} en un Ollama de este computador; nada sale de él.`;
  const preparados = typeof s.total === 'number' ? ` · ${s.indexados} de ${s.total} recursos preparados${s.calculando ? ', calculando el resto' : ''}` : '';
  return `Encendida · ${s.modelo}${preparados}.${s.error ? ` ${s.error}` : ''}`;
}
async function cambiarSignificado(activa) {
  semantica = await api('/api/semantica', 'POST', { activa });
  if (!semantica.activa) { estado.porSignificado = false; Object.assign(significado, { q: null, pendiente: null, resultados: [], error: null }); }
  avisar(semantica.activa ? 'Búsqueda por significado encendida.' : (semantica.error ? `No se encendió: ${semantica.error}` : 'Búsqueda por significado apagada.'), Boolean(semantica.error && !semantica.activa));
  pintarLista();
}

function abrirAjustes() {
  const fichaTema = (t) => h('button', { class: 'ficha', type: 'button', 'aria-pressed': String(temaElegido() === t), 'data-tema-opcion': t,
    onclick: () => { ponerTema(t); abrirAjustes(); $('dialogo').querySelector(`[data-tema-opcion="${t}"]`)?.focus(); } }, TEMAS[t]);
  const estadoSig = h('p', { class: semantica.error && !semantica.activa ? 'rota' : 'tenue', role: 'status', 'data-estado-significado': '' }, textoDeSignificado(semantica));
  const boton = h('button', { type: 'button', class: semantica.activa ? '' : 'principal', 'data-cambiar-significado': '',
    onclick: intentar(async () => { boton.disabled = true; try { await cambiarSignificado(!semantica.activa); } finally { if ($('dialogo').open) { abrirAjustes(); $('dialogo').querySelector('[data-cambiar-significado]')?.focus(); } } }) },
  semantica.activa ? 'Apagar la búsqueda por significado' : 'Encender la búsqueda por significado');
  abrirDialogo('Ajustes',
    h('section', { class: 'ajuste', 'aria-labelledby': 'ajuste-tema' },
      h('h3', { id: 'ajuste-tema' }, 'Tema'),
      h('div', { class: 'filtros', role: 'group', 'aria-labelledby': 'ajuste-tema' }, ...Object.keys(TEMAS).map(fichaTema)),
      h('p', { class: 'tenue' }, 'Se recuerda en este navegador.')),
    h('section', { class: 'ajuste', 'aria-labelledby': 'ajuste-significado' },
      h('h3', { id: 'ajuste-significado' }, 'Búsqueda por significado'),
      estadoSig,
      h('div', { class: 'linea' }, boton),
      h('p', { class: 'tenue' }, 'Se recuerda en el servidor, para esta carpeta de datos. Encendida, el buscador muestra la ficha «Por significado».')),
    h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: cerrarDialogo }, 'Cerrar')));
}
$('ajustes').addEventListener('click', () => abrirAjustes());

const HACER_CON_TECLA = {
  // Con otro diálogo abierto (un formulario a medio llenar) no hace nada; con la paleta abierta, la cierra.
  paleta: () => {
    if (!$('dialogo').open) abrirPaleta();
    else if ($('dialogo-titulo')?.textContent === 'Ir a… o hacer…') cerrarDialogo();
  },
  ayuda: mostrarAtajos,
  '/': () => $('buscar').focus(),
  n: () => abrirNuevoRecurso(),
  b: () => irANodo('bandeja'),
  h: () => irANodo('hoy'),
  t: () => irANodo('todos'),
  f: () => irANodo('futuros'),
  o: () => empezarOrden(),
  s: () => { saltarEnOrden(orden); pintarLista(); },
};
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.isComposing) return;
  const accion = accionDeTecla(e, { dialogoAbierto: $('dialogo').open, ordenando: estado.nodo === 'ordenar' && Boolean(orden) && !orden.terminado });
  if (!accion) return;
  e.preventDefault();
  HACER_CON_TECLA[accion]();
});

async function alCambiarPorFuera(c) {
  const abierto = estado.detalle;
  const sinGuardar = notasSinGuardar();
  recursos = await api('/api/recursos');
  versionDatos = c.version;
  reindexar();
  if (c.todo) { // el servidor se reinició: también pueden haber cambiado la papelera, los tipos o las vistas
    [papelera, esquema] = await Promise.all([api('/api/papelera'), api('/api/esquema')]);
    reindexar();
  }
  for (const id of [...marcados]) if (!porId.has(id)) marcados.delete(id);
  if (!['bandeja', 'todos', 'papelera', 'futuros', 'huecos', 'telarana', 'historial', 'hoy', 'ordenar'].includes(estado.nodo) && !porId.has(estado.nodo) && !vistaDe(estado.nodo)) estado.nodo = 'bandeja';
  if (estado.nodo === 'telarana' && !porId.has(estado.grafo?.centro)) estado.nodo = 'bandeja';
  $('contador').textContent = `${recursos.length} recursos`;
  pintarArbol();
  pintarLista();
  if (!abierto || estado.nodo === 'papelera' || !(c.todo || c.cambiados.includes(abierto) || c.eliminados.includes(abierto))) return;
  if (sinGuardar) {
    const n = notasEnEdicion;
    const actual = porId.has(abierto) ? await api(`/api/recursos/${encodeURIComponent(abierto)}`).catch(() => ({ eliminado: true })) : { eliminado: true };
    // Si por fuera cambió otra cosa y no las notas, lo escrito se puede guardar sin pisar nada: se sigue editando.
    if (!actual.eliminado && actual.cuerpo === n.original) { n.porFuera = actual.porFuera; return; }
    mostrarConflicto(actual);
    return;
  }
  if (!porId.has(abierto)) estado.detalle = null;
  await intentar(pintarDetalle)();
}

// Pregunta por los cambios y los aplica. Con «revisar» (G-45), el servidor en Docker revisa antes la carpeta: lo
// guardado desde Windows no le avisa solo. Dos consultas no se cruzan: la segunda espera a la primera.
let consulta = Promise.resolve();
function consultarCambios(revisar = false) {
  consulta = consulta.then(async () => {
    if (versionDatos === null) return;
    const c = await api(`/api/cambios?desde=${versionDatos}${revisar ? '&revisar=1' : ''}`);
    // G-55.4: una falla de la revisión de cada hora se avisa con la página abierta, sin esperar a recargar.
    if (c.respaldo) {
      const cambioRespaldo = JSON.stringify(c.respaldo) !== JSON.stringify(historial.respaldo);
      historial.respaldo = c.respaldo;
      const fallo = falloNuevoDeRespaldo(c.respaldo);
      if (fallo) avisar(`${fallo} Detalle en «Historial».`, true);
      if (cambioRespaldo && estado.nodo === 'historial') pintarLista();
    }
    const cambioEntrada = Array.isArray(c.entrada) && JSON.stringify(c.entrada) !== JSON.stringify(entrada.rechazados);
    if (cambioEntrada) entrada.rechazados = c.entrada;
    if (c.todo || c.cambiados?.length || c.eliminados?.length) await alCambiarPorFuera(c);
    else if (cambioEntrada && ['bandeja', 'hoy'].includes(estado.nodo)) pintarLista();
    else if (typeof c.version === 'number') versionDatos = Math.max(versionDatos, c.version);
  }).catch(() => { /* servidor detenido o reiniciándose: se vuelve a intentar */ });
  return consulta;
}

async function vigilarCambios() {
  if (!document.hidden) await consultarCambios();
  setTimeout(vigilarCambios, CADA_CUANTO);
}

// G-45: al volver a la página (vuelve el foco a la ventana, por ejemplo desde VS Code, o la pestaña se vuelve a ver),
// se pide revisar la carpeta. Foco y visibilidad suelen llegar juntos: el servidor barre una sola vez.
window.addEventListener('focus', () => consultarCambios(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) consultarCambios(true); });

async function cargarTodo() {
  // La versión se pide antes que los datos: un cambio que llegue entre medio se vuelve a ver en la próxima consulta.
  // Un servidor sin G-24 (sin reiniciar) no conoce /api/cambios: la página sigue sin vigilar, como antes.
  // «revisar=1» (G-45): en Docker, el servidor revisa la carpeta antes de responder, así lo guardado desde Windows entra.
  const cambios = await api('/api/cambios?revisar=1').catch(() => ({}));
  versionDatos = cambios.version ?? null;
  if (Array.isArray(cambios.entrada)) entrada = { carpeta: entrada.carpeta ?? (await api('/api/entrada').catch(() => ({}))).carpeta ?? null, rechazados: cambios.entrada };
  // Un servidor que aún no tiene G-20 (sin reiniciar) no conoce /api/esquema: se sigue sin tipos ni vistas.
  semantica = await api('/api/semantica').catch(() => ({ activa: false })); // un servidor sin G-41 no la conoce: apagada
  [recursos, papelera, esquema, historial] = await Promise.all([api('/api/recursos'), api('/api/papelera'),
    api('/api/esquema').catch(() => ({ tipos: {}, vistas: [], errores: { vistas: 'Reinicia el servidor para ver las vistas guardadas y los tipos de metacampos.' } })),
    pedirHistorial()]);
  reindexar();
  // Lo que el servidor revirtió al arrancar (G-05.2) se avisa una vez por página; queda a la vista en «Historial». Un
  // respaldo automático fallido (G-55.4), una vez por falla. Si llegan juntos, van en el mismo aviso: uno no tapa al otro.
  const alArrancar = [];
  if (historial.recuperadas.length && !avisoDeRecuperadas) {
    avisoDeRecuperadas = true;
    alArrancar.push(`Al arrancar, el servidor encontró ${historial.recuperadas.length === 1 ? 'una operación' : `${historial.recuperadas.length} operaciones`} a medias: ${historial.recuperadas.map((x) => x.mensaje).join(' ')}`);
  }
  const fallo = falloNuevoDeRespaldo(historial.respaldo);
  if (fallo) alArrancar.push(fallo);
  if (alArrancar.length) avisar(`${alArrancar.join(' ')} Detalle en «Historial».`, true);
  const enPapelera = new Set(papelera.map((e) => e.archivo));
  for (const a of [...marcadosPapelera]) if (!enPapelera.has(a)) marcadosPapelera.delete(a);
  if (estado.detalle && !porId.has(estado.detalle)) estado.detalle = null;
  if (estado.editando && estado.editando !== estado.detalle) estado.editando = null;
  if (!['bandeja', 'todos', 'papelera', 'futuros', 'huecos', 'telarana', 'historial', 'hoy', 'ordenar'].includes(estado.nodo) && !porId.has(estado.nodo) && !vistaDe(estado.nodo)) estado.nodo = 'bandeja';
  if (esquema.errores.tipos) avisar(esquema.errores.tipos, true);
  if (estado.nodo === 'telarana' && !porId.has(estado.grafo?.centro)) estado.nodo = 'bandeja';
  for (const id of [...marcados]) if (!porId.has(id)) marcados.delete(id);
  datosCargados = true;
  pintar();
}

$('recargar').addEventListener('click', intentar(async () => {
  const boton = $('recargar');
  boton.disabled = true;
  try {
    const r = await api('/api/recargar', 'POST', {});
    await cargarTodo();
    avisar(`Datos recargados: ${r.recursos} recursos${r.omitidos ? ` (${r.omitidos} archivos omitidos)` : ''}.`);
  } finally { boton.disabled = false; }
}));

// «/?abrir=<id>»: la ventana del marcador lleva aquí para abrir un recurso (G-22). Se quita de la dirección al usarlo.
const abrirAlCargar = new URLSearchParams(location.search).get('abrir');
if (abrirAlCargar) history.replaceState(null, '', location.pathname);
intentar(async () => { await cargarTodo(); if (abrirAlCargar && porId.has(abrirAlCargar)) irARecurso(abrirAlCargar); })();
setTimeout(vigilarCambios, CADA_CUANTO);
