// Enlaces rotos y copia del texto de la página (G-30, ADR 0024). Lo usan el servidor («Revisar enlaces» y «Guardar
// copia del texto») y este mismo archivo como script:
//   node enlaces.mjs          → revisa los links de la carpeta de datos y marca los que no responden
//   node enlaces.mjs --prueba <url> → muestra qué diría de una dirección, sin tocar archivos
// Toda consulta pasa por pedir() de enriquecer.mjs: solo direcciones públicas, validando cada IP (C-03, G-07), y nunca
// los sitios que piden tu sesión.

import { readdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pedir, esDireccionPublica, exigeSesion } from './enriquecer.mjs';
import { decodificar } from './extraer.mjs';
import { leerRecurso, escribirRecurso } from './servidor.mjs';
import { respaldar } from './respaldo.mjs';

export const MAX_TEXTO = 100_000; // caracteres de la copia del texto
const MAX_BYTES = 3_000_000;

// Un estado HTTP que significa que el enlace ya no sirve. 401, 403 y 429 responden: piden permiso o que se espere.
export const esEstadoRoto = (estado) => estado === 404 || estado === 410 || estado >= 500 || (estado >= 400 && ![401, 403, 405, 429].includes(estado));

// Si el enlace responde. Devuelve { omitido: motivo } si no se debe consultar, { roto: false, estado } o
// { roto: true, motivo }. «opciones» llega a pedir() (para probar sin red).
export async function comprobarEnlace(url, opciones = {}) {
  if (!esDireccionPublica(url)) return { omitido: 'la dirección es interna o no es http(s)' };
  if (exigeSesion(url)) return { omitido: 'exige iniciar sesión' };
  let r;
  try { r = await pedir(url, 'text/html,application/xhtml+xml,*/*;q=0.8', opciones); } catch (e) {
    if (e.code === 'NO_PUBLICA') return { omitido: 'apunta a una red interna' };
    return { roto: true, motivo: e.name === 'TimeoutError' ? 'no respondió a tiempo' : String(e.message).slice(0, 120) };
  }
  await r.body?.cancel?.();
  return esEstadoRoto(r.status) ? { roto: true, motivo: `respondió ${r.status}` } : { roto: false, estado: r.status };
}

// Entidades con nombre frecuentes en páginas en español e inglés. decodificar() de extraer.mjs cubre las numéricas y las
// básicas (&amp; &lt; &gt; &quot; &nbsp;); estas distinguen mayúsculas (&Aacute; no es &aacute;).
const ENTIDADES = {
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', iexcl: '¡', iquest: '¿', laquo: '«', raquo: '»', ordf: 'ª', ordm: 'º', deg: '°',
  hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', copy: '©', reg: '®', trade: '™', euro: '€',
};
const entidades = (s) => s.replace(/&([A-Za-z]+);/g, (todo, e) => ENTIDADES[e] ?? todo);

// El texto legible de una página HTML: sin scripts, estilos, menús ni pies; con un salto por cada bloque.
// Si hay <article> o <main>, se toma solo eso.
export function textoLegible(html) {
  let h = String(html ?? '');
  // El título de la página encabeza la copia, salvo que el texto ya empiece por él (lo normal cuando hay un <h1>).
  const titulo = decodificar(entidades((h.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] ?? '').replace(/<[^>]+>/g, ''))).replace(/\s+/g, ' ').trim();
  h = h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template|iframe|head|nav|footer|aside|form)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const principal = h.match(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/i)?.[1] ?? h.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1];
  if (principal && principal.replace(/<[^>]+>/g, '').trim().length > 200) h = principal;
  h = h.replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/li\s*>/gi, '')
    .replace(/<\/?(p|div|section|header|h[1-6]|ul|ol|tr|table|blockquote|pre|dd|dt|figure|figcaption)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const cuerpo = decodificar(entidades(h)).replace(/ /g, ' ').split('\n').map((l) => l.replace(/[ \t\f\v]+/g, ' ').trim())
    .filter((l, i, todas) => l || (i > 0 && todas[i - 1])).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const texto = titulo && cuerpo.split('\n')[0] !== titulo ? `${titulo}\n\n${cuerpo}`.trim() : cuerpo;
  return texto.length > MAX_TEXTO ? `${texto.slice(0, MAX_TEXTO)}\n\n[… se cortó: la copia guarda hasta ${MAX_TEXTO.toLocaleString('es')} caracteres]` : texto;
}

async function leerTodo(r) {
  const partes = [];
  let total = 0;
  for await (const p of r.body) { partes.push(p); total += p.length; if (total >= MAX_BYTES) break; }
  r.body?.destroy?.();
  const bytes = Buffer.concat(partes);
  const declarado = (r.headers.get('content-type') ?? '').match(/charset=([\w-]+)/i)?.[1] ?? bytes.subarray(0, 2000).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(declarado).decode(bytes); } catch { return bytes.toString('utf8'); }
}

// La copia del texto de una página: { texto } o un error con el motivo. Mismas reglas que comprobarEnlace.
export async function copiaDeLaPagina(url, opciones = {}) {
  if (!esDireccionPublica(url)) throw new Error('la dirección es interna o no es http(s): no se consultó');
  if (exigeSesion(url)) throw new Error('el sitio exige iniciar sesión: no se consultó');
  let r;
  try { r = await pedir(url, 'text/html,application/xhtml+xml', opciones); } catch (e) {
    if (e.code === 'NO_PUBLICA') throw new Error('la dirección apunta a una red interna: no se consultó');
    throw new Error(e.name === 'TimeoutError' ? 'la página no respondió a tiempo' : String(e.message).slice(0, 120));
  }
  if (r.status < 200 || r.status >= 300) { await r.body?.cancel?.(); throw new Error(`la página respondió ${r.status}`); }
  const tipo = (r.headers.get('content-type') ?? '').toLowerCase();
  if (!tipo.includes('html') && !tipo.startsWith('text/plain')) { await r.body?.cancel?.(); throw new Error(`no es una página (${tipo.split(';')[0] || 'tipo desconocido'})`); }
  const crudo = await leerTodo(r);
  const texto = tipo.includes('html') ? textoLegible(crudo) : crudo.slice(0, MAX_TEXTO).trim();
  if (!texto) throw new Error('la página no tiene texto legible');
  return { texto };
}

// Revisa una lista de { id, url }: un sitio a la vez (para no saturarlo) y varios sitios en paralelo. Una misma
// dirección se consulta una vez. Devuelve Map id → resultado de comprobar.
export async function revisarTodos(links, { comprobar = comprobarEnlace, porSitio = 300, sitios = 6, alAvanzar = () => {} } = {}) {
  const porAnfitrion = new Map();
  for (const l of links) {
    let anfitrion;
    try { anfitrion = new URL(l.url).hostname.toLowerCase(); } catch { anfitrion = ''; }
    if (!porAnfitrion.has(anfitrion)) porAnfitrion.set(anfitrion, []);
    porAnfitrion.get(anfitrion).push(l);
  }
  const resultados = new Map(), memoria = new Map();
  const colas = [...porAnfitrion.values()];
  let hechos = 0;
  const trabajador = async () => {
    for (let lista = colas.pop(); lista; lista = colas.pop()) {
      for (const l of lista) {
        if (!memoria.has(l.url)) {
          memoria.set(l.url, comprobar(l.url).catch((e) => ({ roto: true, motivo: String(e.message).slice(0, 120) })));
          if (porSitio) await new Promise((r) => setTimeout(r, porSitio));
        }
        resultados.set(l.id, await memoria.get(l.url));
        alAvanzar(++hechos, links.length);
      }
    }
  };
  await Promise.all(Array.from({ length: sitios }, trabajador));
  return resultados;
}

// El campo que queda en el recurso: la fecha de la revisión y, si no responde, por qué. El link no se borra.
export const marcaDeRevision = (resultado, fecha) => (resultado.omitido ? null
  : resultado.roto ? { fecha, roto: true, motivo: resultado.motivo } : { fecha, roto: false });

// ---------- Script ----------

async function principal() {
  const prueba = process.argv.indexOf('--prueba');
  if (prueba >= 0) { console.log(await comprobarEnlace(process.argv[prueba + 1])); return; }
  const RAIZ = path.dirname(fileURLToPath(import.meta.url));
  const datos = process.env.TELARANA_DATOS ? path.resolve(process.env.TELARANA_DATOS) : path.join(RAIZ, 'datos');
  const dir = path.join(datos, 'recursos');
  const links = [];
  for (const archivo of await readdir(dir)) {
    if (!archivo.endsWith('.md')) continue;
    const r = leerRecurso(await readFile(path.join(dir, archivo), 'utf8'));
    if (r.campos.tipo === 'link' && typeof r.campos.url === 'string') links.push({ id: archivo, url: r.campos.url });
  }
  console.log(`Links por revisar: ${links.length}`);
  const resultados = await revisarTodos(links, { alAvanzar: (n, total) => { if (n % 25 === 0) console.log(`  ${n} de ${total}`); } });
  console.log(`Respaldo: ${(await respaldar(datos, 'enlaces')).carpeta}`);
  const fecha = new Date().toISOString().slice(0, 10);
  let rotos = 0, omitidos = 0;
  for (const [archivo, res] of resultados) {
    const marca = marcaDeRevision(res, fecha);
    if (!marca) { omitidos++; continue; }
    if (marca.roto) rotos++;
    // Se vuelve a leer justo antes de escribir, por si cambió mientras se revisaba. La fecha de modificación no se toca.
    const ruta = path.join(dir, archivo);
    const r = leerRecurso(await readFile(ruta, 'utf8'));
    r.campos.enlace_revisado = marca;
    await writeFile(`${ruta}.tmp`, escribirRecurso(r), 'utf8');
    await rename(`${ruta}.tmp`, ruta);
  }
  console.log(`Revisados: ${resultados.size - omitidos} · no responden: ${rotos} · omitidos (internos o con sesión): ${omitidos}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((e) => { console.error('\nError:', e.message); process.exitCode = 1; });
}
