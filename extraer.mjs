// Extractor: lee todo tu chat contigo mismo de Teams y lo guarda como recursos Markdown en datos/.
// Uso: node extraer.mjs
// Es incremental: los mensajes ya importados se saltan y nunca se sobrescribe un archivo existente.

import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// El tenant y la aplicación de Entra ID vienen del entorno, para no guardarlos en el repositorio:
//   $env:TELARANA_TENANT="<id del tenant>"; $env:TELARANA_CLIENT_ID="<id de la aplicación>"; node extraer.mjs
// El registro que se usó para importar se eliminó (ADR 0003): para volver a sincronizar hay que registrar otra.
const TENANT = process.env.TELARANA_TENANT ?? '';
const CLIENT_ID = process.env.TELARANA_CLIENT_ID ?? '';
const SCOPE = 'https://graph.microsoft.com/Chat.Read https://graph.microsoft.com/User.Read';
const LOGIN = `https://login.microsoftonline.com/${TENANT}/oauth2/v2.0`;
const GRAPH = 'https://graph.microsoft.com/';
const CHAT = '48:notes';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const DATOS = path.join(RAIZ, 'datos');
const DIR_RECURSOS = path.join(DATOS, 'recursos');
const DIR_IMAGENES = path.join(DATOS, 'imagenes');
const ARCHIVO_ESTADO = path.join(DATOS, '_sincronizacion.json');

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Análisis de un mensaje (funciones puras) ----------

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodificar(s) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (todo, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : todo;
    }
    return ENTIDADES[e.toLowerCase()] ?? todo;
  });
}

export function aTexto(html) {
  return decodificar(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const sinBarraFinal = (u) => u.trim().replace(/\/+$/, '');

export function analizarMensaje(m) {
  const html = m.body?.content ?? '';
  const esHtml = (m.body?.contentType ?? 'html') === 'html';
  const links = [];
  const imagenes = [];
  let resto = html;

  if (esHtml) {
    for (const img of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)) {
      const src = decodificar(img[1]);
      if (src.startsWith(GRAPH) && /\/hostedContents\//i.test(src)) imagenes.push(src);
    }
    resto = html.replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, interior) => {
      const url = decodificar(href).trim();
      const texto = aTexto(interior);
      if (!/^https?:\/\//i.test(url)) return interior;
      const esUrlPegada = !texto || sinBarraFinal(texto) === sinBarraFinal(url);
      links.push({ url, texto: esUrlPegada ? '' : texto });
      return esUrlPegada ? '' : interior;
    });
  }

  const texto = esHtml ? aTexto(resto) : html.trim();
  const adjuntos = (m.attachments ?? [])
    .filter((a) => a.contentType === 'reference' && /^https?:\/\//i.test(a.contentUrl ?? ''))
    .map((a) => ({ nombre: a.name || 'Archivo adjunto', url: a.contentUrl }));

  return { texto, links, imagenes, adjuntos };
}

export function tituloDeUrl(url) {
  try {
    const u = new URL(url);
    const ruta = decodeURIComponent(u.pathname).replace(/\/+$/, '');
    return (u.hostname.replace(/^www\./, '') + ruta).slice(0, 80);
  } catch {
    return url.slice(0, 80);
  }
}

export function mensajeARecursos(m) {
  const { texto, links, imagenes, adjuntos } = analizarMensaje(m);
  const fecha = m.createdDateTime ?? '';
  const dia = fecha.slice(0, 10);
  const recursos = [];
  const base = (extra) => ({ cuerpo: texto, origen: { mensaje_id: String(m.id), fecha }, ...extra });

  for (const l of links) recursos.push(base({ tipo: 'link', titulo: l.texto || tituloDeUrl(l.url), url: l.url }));
  for (const a of adjuntos) recursos.push(base({ tipo: 'link', titulo: a.nombre, url: a.url, adjunto: true }));
  imagenes.forEach((src, i) =>
    recursos.push(base({ tipo: 'imagen', titulo: `Imagen del ${dia}${imagenes.length > 1 ? ` (${i + 1})` : ''}`, imagenUrl: src })),
  );
  if (recursos.length === 0 && texto) {
    recursos.push(base({ tipo: 'texto', titulo: texto.split('\n')[0].slice(0, 80) }));
  }

  recursos.forEach((r, i) => {
    r.id = `teams-${m.id}-${i + 1}`;
    r.companeros = recursos.length - 1;
  });
  return recursos;
}

// ---------- Escritura en Markdown ----------

export function nombreSeguro(titulo) {
  const limpio = titulo
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/[\[\]#^]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 60)
    .trim();
  return limpio || 'Sin título';
}

const y = (v) => JSON.stringify(v); // una cadena JSON es una cadena YAML válida

export function aMarkdown(r) {
  const lineas = ['---', `id: ${y(r.id)}`, `tipo: ${r.tipo}`, `titulo: ${y(r.titulo)}`];
  if (r.url) lineas.push(`url: ${y(r.url)}`);
  if (r.adjunto) lineas.push('adjunto: true');
  if (r.archivo) lineas.push(`archivo: ${y(r.archivo)}`);
  if (r.hash) lineas.push(`hash: ${y(r.hash)}`);
  lineas.push('padres: []', 'metacampos: {}', 'origen:', '  fuente: teams');
  lineas.push(`  mensaje_id: ${y(r.origen.mensaje_id)}`, `  fecha: ${y(r.origen.fecha)}`);
  if (r.companeros > 0) lineas.push(`  recursos_del_mismo_mensaje: ${r.companeros}`);
  lineas.push('---', '');
  if (r.archivo) lineas.push(`![[${path.posix.basename(r.archivo)}]]`, '');
  if (r.cuerpo) lineas.push(r.cuerpo, '');
  return lineas.join('\n');
}

async function existe(ruta) {
  try { await access(ruta); return true; } catch { return false; }
}

async function guardarRecurso(r) {
  const corto = `${r.origen.mensaje_id.slice(-6)}-${r.id.split('-').pop()}`;
  const nombre = `${nombreSeguro(r.titulo)} (${corto}).md`;
  const ruta = path.join(DIR_RECURSOS, nombre);
  if (await existe(ruta)) return { nombre, creado: false };
  await writeFile(ruta, aMarkdown(r), 'utf8');
  return { nombre, creado: true };
}

// ---------- Microsoft Graph ----------

async function postForm(url, datos) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(datos),
  });
  return { ok: r.ok, cuerpo: await r.json() };
}

async function iniciarSesion() {
  if (!TENANT || !CLIENT_ID) throw new Error('Faltan TELARANA_TENANT y TELARANA_CLIENT_ID: el id del tenant y el de la aplicación registrada en Entra ID.');
  const { ok, cuerpo: dc } = await postForm(`${LOGIN}/devicecode`, { client_id: CLIENT_ID, scope: SCOPE });
  if (!ok) throw new Error(`No se pudo pedir el código: ${dc.error} · ${dc.error_description}`);
  console.log('\nAbre', dc.verification_uri, 'e ingresa el código:', dc.user_code);
  console.log('Esperando a que inicies sesión…\n');
  let intervalo = (dc.interval ?? 5) * 1000;
  const limite = Date.now() + (dc.expires_in ?? 900) * 1000;
  while (Date.now() < limite) {
    await esperar(intervalo);
    const { cuerpo: t } = await postForm(`${LOGIN}/token`, {
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: CLIENT_ID,
      device_code: dc.device_code,
    });
    if (t.access_token) return t.access_token;
    if (t.error === 'authorization_pending') continue;
    if (t.error === 'slow_down') { intervalo += 5000; continue; }
    throw new Error(`Inicio de sesión rechazado: ${t.error} · ${t.error_description}`);
  }
  throw new Error('El código venció antes de que iniciaras sesión.');
}

// El token solo se envía a graph.microsoft.com, nunca a una dirección que venga dentro de un mensaje.
async function pedirGraph(token, url) {
  if (!url.startsWith(GRAPH)) throw new Error(`Dirección fuera de Microsoft Graph, no se consulta: ${url.slice(0, 60)}`);
  for (let intento = 1; ; intento++) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if ((r.status === 429 || r.status >= 500) && intento <= 5) {
      const pausa = Number(r.headers.get('retry-after')) || 2 ** intento;
      console.log(`  Graph respondió ${r.status}; reintento en ${pausa} s…`);
      await esperar(pausa * 1000);
      continue;
    }
    return r;
  }
}

const EXTENSIONES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp' };

async function descargarImagen(token, url) {
  const r = await pedirGraph(token, url);
  if (!r.ok) throw new Error(`estado ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  const tipo = (r.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const hash = createHash('sha256').update(bytes).digest('hex');
  const nombre = `${hash.slice(0, 16)}.${EXTENSIONES[tipo] ?? 'bin'}`;
  const ruta = path.join(DIR_IMAGENES, nombre);
  if (!(await existe(ruta))) await writeFile(ruta, bytes);
  return { archivo: `imagenes/${nombre}`, hash };
}

// ---------- Programa principal ----------

async function leerEstado() {
  try { return JSON.parse(await readFile(ARCHIVO_ESTADO, 'utf8')); } catch { return { version: 1, mensajes: {} }; }
}

async function principal() {
  await mkdir(DIR_RECURSOS, { recursive: true });
  await mkdir(DIR_IMAGENES, { recursive: true });
  const estado = await leerEstado();
  const token = await iniciarSesion();
  console.log('Sesión iniciada. Leyendo el historial…');

  if (process.argv.includes('--crudo')) {
    // Guarda los mensajes tal como los entrega Graph, para revisar qué trae cada uno. No crea recursos.
    const dir = path.join(DATOS, '_crudo');
    await mkdir(dir, { recursive: true });
    let siguiente = `${GRAPH}v1.0/me/chats/${CHAT}/messages?$top=50`;
    let n = 0, total = 0;
    while (siguiente) {
      const r = await pedirGraph(token, siguiente);
      if (!r.ok) throw new Error(`Graph respondió ${r.status} en la página ${n + 1}.`);
      const datos = await r.json();
      n++;
      total += (datos.value ?? []).length;
      await writeFile(path.join(dir, `pagina-${String(n).padStart(3, '0')}.json`), JSON.stringify(datos.value ?? [], null, 1), 'utf8');
      siguiente = datos['@odata.nextLink'] ?? null;
    }
    console.log(`Guardé ${total} mensajes sin procesar en ${dir}`);
    return;
  }

  const cuenta = { leidos: 0, yaImportados: 0, sinContenido: 0, link: 0, imagen: 0, texto: 0, imagenesFallidas: 0 };
  let url = `${GRAPH}v1.0/me/chats/${CHAT}/messages?$top=50`;
  let pagina = 0;

  while (url) {
    const r = await pedirGraph(token, url);
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      throw new Error(`Graph respondió ${r.status} en la página ${pagina + 1}: ${e.error?.code} · ${e.error?.message}`);
    }
    const datos = await r.json();
    pagina++;

    for (const m of datos.value ?? []) {
      cuenta.leidos++;
      if (estado.mensajes[m.id]) { cuenta.yaImportados++; continue; }
      if (m.messageType !== 'message' || m.deletedDateTime) { cuenta.sinContenido++; continue; }

      const recursos = mensajeARecursos(m);
      if (recursos.length === 0) cuenta.sinContenido++;
      const archivos = [];
      for (const rec of recursos) {
        if (rec.imagenUrl) {
          try { Object.assign(rec, await descargarImagen(token, rec.imagenUrl)); }
          catch (e) { cuenta.imagenesFallidas++; rec.cuerpo = `${rec.cuerpo}\n\n(No se pudo descargar la imagen: ${e.message})`.trim(); }
        }
        const { nombre } = await guardarRecurso(rec);
        archivos.push(nombre);
        cuenta[rec.tipo]++;
      }
      estado.mensajes[m.id] = archivos;
    }

    estado.ultima_sincronizacion = new Date().toISOString();
    await writeFile(ARCHIVO_ESTADO, JSON.stringify(estado, null, 2), 'utf8'); // se guarda por página: una corrida cortada se retoma
    console.log(`  Página ${pagina}: ${cuenta.leidos} mensajes leídos`);
    url = datos['@odata.nextLink'] ?? null;
  }

  console.log('\nResumen');
  console.table({
    'Mensajes leídos': cuenta.leidos,
    'Ya importados antes': cuenta.yaImportados,
    'Sin contenido útil (eventos, borrados, vacíos)': cuenta.sinContenido,
    'Recursos tipo link': cuenta.link,
    'Recursos tipo imagen': cuenta.imagen,
    'Recursos tipo texto': cuenta.texto,
    'Imágenes que no se pudieron descargar': cuenta.imagenesFallidas,
  });
  console.log('Carpeta de datos:', DATOS);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((e) => { console.error('\nError:', e.message); process.exitCode = 1; });
}
