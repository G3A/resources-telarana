// Trae el título y la descripción de la página de cada link (lo que Teams muestra como tarjeta bajo el link).
// Uso: node enriquecer.mjs            → procesa los links que aún no tienen vista previa
//      node enriquecer.mjs --reintentar → vuelve a intentar los que fallaron
//      node enriquecer.mjs --prueba <url> → muestra lo que obtendría de una dirección, sin tocar archivos
// No envía datos tuyos: solo pide la página, como lo haría un navegador sin sesión.

import { readdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodificar, tituloDeUrl } from './extraer.mjs';
import { leerRecurso, escribirRecurso } from './servidor.mjs';
import { respaldar } from './respaldo.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const DIR_RECURSOS = path.join(process.env.TELARANA_DATOS ? path.resolve(process.env.TELARANA_DATOS) : path.join(RAIZ, 'datos'), 'recursos');
const AGENTE = 'Mozilla/5.0 (compatible; lector-de-enlaces/1.0)';
const MAX_BYTES = 2_000_000; // hay sitios (YouTube) cuya cabecera aparece casi a 1 MB del inicio
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Sitios que exigen tu sesión de trabajo: pedirlos sin sesión solo devuelve la página de inicio de sesión.
const CON_SESION = /(^|\.)(sharepoint\.com|onedrive\.com|live\.com|office\.com|teams\.microsoft\.com|microsoftonline\.com)$/i;

export function exigeSesion(url) {
  try { return CON_SESION.test(new URL(url).hostname); } catch { return false; }
}

export function esDireccionPublica(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.') || h.includes(':')) return false; // sin IPv6 ni nombres de red interna
  const ip = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ip) {
    const [a, b] = [Number(ip[1]), Number(ip[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || a >= 224) return false;
  }
  return true;
}

const limpiar = (s) => decodificar(s).replace(/\s+/g, ' ').trim();

export function extraerVistaPrevia(html) {
  const metas = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const clave = (m[0].match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i) ?? [])[1];
    const valor = (m[0].match(/\bcontent\s*=\s*"([^"]*)"/i) ?? m[0].match(/\bcontent\s*=\s*'([^']*)'/i) ?? [])[1];
    if (clave && valor !== undefined && !(clave.toLowerCase() in metas)) metas[clave.toLowerCase()] = limpiar(valor);
  }
  const etiquetaTitulo = (html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) ?? [])[1];
  const titulo = metas['og:title'] || metas['twitter:title'] || (etiquetaTitulo ? limpiar(etiquetaTitulo.replace(/<[^>]+>/g, '')) : '');
  const descripcion = metas['og:description'] || metas['twitter:description'] || metas.description || '';
  const vista = {};
  if (titulo) vista.titulo = titulo.slice(0, 300);
  if (descripcion) vista.descripcion = descripcion.slice(0, 600);
  if (metas['og:site_name']) vista.sitio = metas['og:site_name'].slice(0, 100);
  return vista;
}

// Cuando la página no se puede leer, muchas direcciones traen el título en su último tramo:
// «…/patrones-de-diseno-en-java-3f2a9c1b77aa» → «Patrones de diseno en java».
export function tituloDeducido(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const tramos = u.pathname.split('/').filter(Boolean);
  if (/(^|\.)youtube\.com$/i.test(u.hostname) && tramos[0]?.startsWith('@')) return `Canal de YouTube ${tramos[0]}`;
  let ultimo = tramos.at(-1) ?? '';
  try { ultimo = decodeURIComponent(ultimo); } catch { /* se usa tal cual */ }
  const palabras = ultimo
    .replace(/\.(html?|php|aspx?|pdf|md)$/i, '')
    .replace(/-[0-9a-f]{8,}$/i, '')
    .split(/[-_+\s]+/)
    .filter((p) => p && !/^\d+$/.test(p));
  if (palabras.length < 2 || !/\p{L}{3}/u.test(palabras.join(''))) return null;
  const texto = palabras.join(' ');
  return (texto[0].toUpperCase() + texto.slice(1)).slice(0, 200);
}

// ---------- Filtro por la IP resuelta (G-07) ----------
// El nombre puede parecer público y resolver a una dirección interna (o cambiar de respuesta entre la
// validación y la conexión). Por eso se valida cada IP a la que resuelve, y se conecta a la misma IP validada.

const ipv4 = (s) => { const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/); return m && m.slice(1).every((x) => Number(x) <= 255) ? m.slice(1).map(Number) : null; };

export function esIpPublica(ip) {
  const s = String(ip).toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const v4 = ipv4(s);
  if (v4) {
    const [a, b] = v4;
    return !(a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0 && v4[2] === 0) || a >= 224);
  }
  if (!s.includes(':')) return false;
  const mapeada = s.match(/^::ffff:(?:0:)?(\d+\.\d+\.\d+\.\d+)$/); // IPv4 dentro de IPv6
  if (mapeada) return esIpPublica(mapeada[1]);
  const primero = parseInt(s.split(':')[0] || '0', 16);
  if (primero === 0) return false; // ::, ::1, ::a.b.c.d y las demás reservadas que empiezan en 0000
  if ((primero & 0xfe00) === 0xfc00 || (primero & 0xffc0) === 0xfe80 || (primero & 0xff00) === 0xff00) return false; // única local, enlace local, multidifusión
  if (/^::ffff:[0-9a-f]+:[0-9a-f]+$/.test(s) || /^64:ff9b::/.test(s)) return false; // mapeadas en hexadecimal o traducidas: no se arriesga
  return true;
}

// Resuelve el nombre y devuelve la primera IP, solo si todas las que da son públicas.
// buscar: (nombre) => Promise<[{ address, family }]>, como dns.promises.lookup con { all: true }.
export const buscarDns = (nombre) => dns.lookup(nombre, { all: true, verbatim: true });
export async function resolverPublica(nombre, buscar = buscarDns) {
  const limpio = nombre.replace(/^\[|\]$/g, '');
  if (ipv4(limpio) || limpio.includes(':')) {
    if (!esIpPublica(limpio)) throw noPublica();
    return { address: limpio, family: limpio.includes(':') ? 6 : 4 };
  }
  let respuestas;
  try { respuestas = await buscar(limpio); } catch (e) { throw new Error(`sin conexión (${e.code ?? e.message})`); }
  if (!respuestas?.length) throw new Error('sin conexión (el nombre no resuelve)');
  if (respuestas.some((r) => !esIpPublica(r.address))) throw noPublica();
  return { address: respuestas[0].address, family: respuestas[0].family };
}
const noPublica = () => Object.assign(new Error('dirección no pública'), { code: 'NO_PUBLICA' });

// lookup para http/https que siempre entrega la IP ya validada, sin volver a resolver.
export const lookupFijo = ({ address, family }) => (_nombre, opciones, cb) => {
  if (typeof opciones === 'function') { cb = opciones; opciones = {}; }
  if (opciones?.all) cb(null, [{ address, family }]);
  else cb(null, address, family);
};

function pedirClasico(url, cabeceras, ip, modulos = { http, https }) {
  return new Promise((resolver, rechazar) => {
    const modulo = url.startsWith('https:') ? modulos.https : modulos.http;
    const req = modulo.get(url, { maxHeaderSize: 131_072, timeout: 12_000, headers: cabeceras, lookup: lookupFijo(ip) }, (res) => {
      res.cancel = async () => { res.destroy(); };
      resolver({
        status: res.statusCode,
        ok: res.statusCode >= 200 && res.statusCode < 300,
        headers: { get: (k) => { const v = res.headers[k.toLowerCase()]; return (Array.isArray(v) ? v[0] : v) ?? null; } },
        body: res,
        json: async () => { const p = []; for await (const c of res) p.push(c); return JSON.parse(Buffer.concat(p).toString('utf8')); },
      });
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('no respondió a tiempo'), { name: 'TimeoutError' })));
    req.on('error', rechazar);
  });
}

// Pide la dirección siguiendo hasta 5 redirecciones. En cada salto valida el nombre, lo resuelve una vez,
// valida cada IP y conecta a la validada (G-07). opciones.buscar y opciones.modulos permiten probarlo sin red.
export async function pedir(url, acepta, { buscar = buscarDns, modulos } = {}) {
  let actual = url;
  for (let salto = 0; salto < 6; salto++) {
    if (!esDireccionPublica(actual)) throw noPublica();
    const ip = await resolverPublica(new URL(actual).hostname, buscar);
    const cabeceras = { 'User-Agent': AGENTE, Accept: acepta, 'Accept-Language': 'es,en;q=0.8' };
    let r;
    try {
      r = await pedirClasico(actual, cabeceras, ip, modulos);
    } catch (e) {
      if (e.name === 'TimeoutError') throw e;
      throw new Error(`sin conexión (${e.code ?? e.message})`);
    }
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      await r.body?.cancel();
      actual = new URL(r.headers.get('location'), actual).href;
      continue;
    }
    return r;
  }
  throw new Error('demasiadas redirecciones');
}

async function leerLimitado(r) {
  const partes = [];
  let total = 0;
  let cola = '', hayTitulo = false, hayDescripcion = false, extra = 0;
  for await (const p of r.body) {
    partes.push(p);
    total += p.length;
    const trozo = cola + Buffer.from(p).toString('latin1');
    hayTitulo ||= /og:title/i.test(trozo);
    hayDescripcion ||= /og:description/i.test(trozo);
    // Se deja de leer cuando ya aparecieron el título y la descripción (y un trozo más, para no cortar una etiqueta).
    if ((hayTitulo && hayDescripcion && extra++ >= 1) || total >= MAX_BYTES) break;
    cola = trozo.slice(-32);
  }
  const bytes = Buffer.concat(partes);
  const declarado = (r.headers.get('content-type') ?? '').match(/charset=([\w-]+)/i)?.[1] ?? bytes.subarray(0, 2000).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(declarado).decode(bytes); } catch { return bytes.toString('utf8'); }
}

export async function obtenerVistaPrevia(url, opciones = {}) {
  const u = new URL(url);
  const anfitrion = u.hostname.replace(/^www\./, '').toLowerCase();
  const esVideo = anfitrion === 'youtu.be' || (['youtube.com', 'm.youtube.com'].includes(anfitrion) && /^\/(watch|shorts|live|embed|playlist)\b/.test(u.pathname));
  if (esVideo) {
    // YouTube ofrece los datos de un video por un servicio público, más confiable que leer su página.
    const r = await pedir(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, 'application/json', opciones);
    if (r.ok) {
      const d = await r.json();
      return { titulo: String(d.title ?? '').slice(0, 300), descripcion: d.author_name ? `Canal: ${d.author_name}` : '', sitio: 'YouTube' };
    }
    await r.body?.cancel(); // un canal o un video restringido no está en ese servicio: se intenta con la página
  }
  const r = await pedir(url, 'text/html,application/xhtml+xml', opciones);
  if (!r.ok) { await r.body?.cancel(); throw new Error(`estado ${r.status}`); }
  const tipo = (r.headers.get('content-type') ?? '').toLowerCase();
  if (!tipo.includes('html')) { await r.body?.cancel(); throw new Error(`no es una página (${tipo.split(';')[0] || 'tipo desconocido'})`); }
  const vista = extraerVistaPrevia(await leerLimitado(r));
  if (!vista.titulo && !vista.descripcion) throw new Error('la página no trae título ni descripción');
  return vista;
}

async function guardar(archivo, recurso) {
  const destino = path.join(DIR_RECURSOS, archivo);
  await writeFile(`${destino}.tmp`, escribirRecurso(recurso), 'utf8');
  await rename(`${destino}.tmp`, destino);
}

async function principal() {
  const prueba = process.argv.indexOf('--prueba');
  if (prueba >= 0) {
    console.log(await obtenerVistaPrevia(process.argv[prueba + 1]));
    return;
  }
  const reintentar = process.argv.includes('--reintentar');
  const hoy = new Date().toISOString().slice(0, 10);
  const pendientes = new Map(); // anfitrión → [{ archivo, recurso }]
  const cuenta = { links: 0, yaTenian: 0, conSesion: 0, noPublicos: 0, obtenidos: 0, titulosMejorados: 0, fallidos: 0, deducidos: 0 };
  const motivos = new Map();

  for (const archivo of await readdir(DIR_RECURSOS)) {
    if (!archivo.endsWith('.md')) continue;
    const recurso = leerRecurso(await readFile(path.join(DIR_RECURSOS, archivo), 'utf8'));
    const c = recurso.campos;
    if (c.tipo !== 'link' || typeof c.url !== 'string') continue;
    cuenta.links++;
    if (c.vista_previa && !(reintentar && c.vista_previa.error)) { cuenta.yaTenian++; continue; }
    let anfitrion;
    try { anfitrion = new URL(c.url).hostname.toLowerCase(); } catch { cuenta.noPublicos++; continue; }
    if (c.adjunto || CON_SESION.test(anfitrion)) { cuenta.conSesion++; continue; }
    if (!esDireccionPublica(c.url)) { cuenta.noPublicos++; continue; }
    if (!pendientes.has(anfitrion)) pendientes.set(anfitrion, []);
    pendientes.get(anfitrion).push({ archivo, recurso });
  }

  const total = [...pendientes.values()].reduce((a, l) => a + l.length, 0);
  console.log(`Links: ${cuenta.links} · por consultar: ${total} en ${pendientes.size} sitios`);
  if (total) console.log(`Respaldo: ${(await respaldar(path.dirname(DIR_RECURSOS), 'enriquecer')).carpeta}`); // si falla, principal() se detiene antes de escribir
  const memoria = new Map(); // una misma dirección repetida se consulta una sola vez
  let hechos = 0;

  const cola = [...pendientes.values()];
  const trabajador = async () => {
    for (let lista = cola.pop(); lista; lista = cola.pop()) {
      for (const { archivo, recurso } of lista) { // un sitio a la vez y con pausa, para no saturarlo
        const c = recurso.campos;
        if (!memoria.has(c.url)) {
          memoria.set(c.url, obtenerVistaPrevia(c.url).then((v) => ({ v }), (e) => ({ error: e.name === 'TimeoutError' ? 'no respondió a tiempo' : e.message })));
          await esperar(400);
        }
        const res = await memoria.get(c.url);
        // Solo se cambia un título que puso el programa (la dirección o uno deducido), nunca uno tuyo.
        const reemplazable = c.titulo === tituloDeUrl(c.url) || (c.vista_previa?.titulo_deducido && c.titulo === tituloDeducido(c.url));
        if (res.v) {
          c.vista_previa = { ...res.v, consultado: hoy };
          cuenta.obtenidos++;
          if (res.v.titulo && reemplazable) { c.titulo = res.v.titulo.slice(0, 200); cuenta.titulosMejorados++; }
        } else {
          c.vista_previa = { error: String(res.error).slice(0, 120), consultado: hoy };
          const deducido = reemplazable ? tituloDeducido(c.url) : null;
          if (deducido) { c.titulo = deducido; c.vista_previa.titulo_deducido = true; cuenta.deducidos++; }
          cuenta.fallidos++;
          motivos.set(res.error, (motivos.get(res.error) ?? 0) + 1);
        }
        await guardar(archivo, recurso);
        if (++hechos % 25 === 0) console.log(`  ${hechos} de ${total}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, trabajador));

  console.log('\nResumen');
  console.table({
    'Links en total': cuenta.links,
    'Ya tenían vista previa': cuenta.yaTenian,
    'Omitidos: piden tu sesión (SharePoint, adjuntos)': cuenta.conSesion,
    'Omitidos: dirección no pública': cuenta.noPublicos,
    'Vista previa obtenida': cuenta.obtenidos,
    'Títulos reemplazados por el de la página': cuenta.titulosMejorados,
    'No se pudo obtener': cuenta.fallidos,
    'De esos, titulados a partir de su dirección': cuenta.deducidos,
  });
  if (motivos.size) console.log('Motivos de fallo:', [...motivos].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m, n]) => `${m} (${n})`).join(' · '));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((e) => { console.error('\nError:', e.message); process.exitCode = 1; });
}
