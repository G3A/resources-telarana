// Intérprete mínimo de Markdown, de las incrustaciones ![[...]] (ADR 0011) y de los links simples [[...]] (G-16).
// No toca el DOM ni devuelve HTML: produce datos que la interfaz convierte en elementos con texto.
// Lo usan la interfaz, el servidor (relaciones e ids de bloque) y las pruebas.

const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// ---------- Referencia de una incrustación ----------

const RE_MEDIDA = /^(\d{1,4})(?:x(\d{1,4}))?$/;

// «dentro» es lo que va entre ![[ y ]]: destino#fragmento|alias|medida
// El destino es el id del recurso; el alias es su título, solo para que el archivo se pueda leer.
export function leerIncrustacion(dentro) {
  const [primero, ...resto] = String(dentro).split('|').map((s) => s.trim());
  const corte = primero.indexOf('#');
  const ref = { destino: (corte < 0 ? primero : primero.slice(0, corte)).trim(), seccion: null, bloque: null, pagina: null, altoPdf: null, ancho: null, alto: null, alias: null };
  const fragmento = corte < 0 ? '' : primero.slice(corte + 1).trim();
  if (fragmento.startsWith('^')) ref.bloque = fragmento.slice(1).trim() || null;
  else if (/(^|&)(page|height)=\d+/.test(fragmento)) {
    ref.pagina = Number(fragmento.match(/(?:^|&)page=(\d{1,5})/)?.[1]) || null;
    ref.altoPdf = Number(fragmento.match(/(?:^|&)height=(\d{1,4})/)?.[1]) || null;
  } else if (fragmento) ref.seccion = fragmento;
  for (const parte of resto) {
    const m = parte.match(RE_MEDIDA);
    if (m) { ref.ancho = Number(m[1]) || null; ref.alto = m[2] ? Number(m[2]) || null : null; } else if (parte && ref.alias === null) ref.alias = parte;
  }
  return ref;
}

// El texto que se guarda al elegir algo en el autocompletado: ![[id#parte|Título]]
const aliasDe = (titulo) => String(titulo).replace(/[|[\]#^\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
export function escribirIncrustacion({ id, titulo = '', seccion = null, bloque = null }) {
  const alias = aliasDe(titulo);
  const parte = bloque ? `#^${bloque}` : seccion ? `#${seccion}` : '';
  return `![[${id}${parte}${alias && !RE_MEDIDA.test(alias) ? `|${alias}` : ''}]]`;
}

// Un link simple a otro recurso (G-16): [[id|Título]]. Se lee con leerIncrustacion, sin el «!»: lleva al recurso, no lo muestra.
export function escribirMencion({ id, titulo = '' }) {
  const alias = aliasDe(titulo);
  return `[[${id}${alias ? `|${alias}` : ''}]]`;
}

// ---------- Texto en línea ----------

const RE_EN_LINEA = new RegExp([
  '!\\[\\[(?<inc>[^\\[\\]\\n]+)\\]\\]',
  '(?<!!)\\[\\[(?<men>[^\\[\\]\\n]+)\\]\\]',
  '`(?<cod>[^`\\n]+)`',
  '!\\[(?<alt>[^\\]\\n]*)\\]\\((?<img>[^)\\s]+)\\)',
  '\\[(?<txt>[^\\]\\n]+)\\]\\((?<url>[^)\\s]+)\\)',
  '\\*\\*(?<neg>\\S(?:[^\\n]*?\\S)?)\\*\\*',
  '(?<![\\w*])\\*(?<cur>[^\\s*](?:[^*\\n]*?[^\\s*])?)\\*(?![\\w*])',
  '(?<![\\w_])_(?<cur2>[^\\s_](?:[^_\\n]*?[^\\s_])?)_(?![\\w_])',
  '(?<auto>https?:\\/\\/[^\\s<>\\[\\]"]+)',
].join('|'), 'g');

const esWeb = (url) => /^https?:\/\/\S/i.test(url);

// Devuelve piezas: texto, codigo, negrita, cursiva, link, incrustacion y mencion. Lo que no se reconoce queda como texto.
export function enLinea(texto) {
  const piezas = [];
  const suelta = (v) => { if (!v) return; const ultima = piezas.at(-1); if (ultima?.t === 'texto') ultima.v += v; else piezas.push({ t: 'texto', v }); };
  let desde = 0;
  for (const m of String(texto).matchAll(RE_EN_LINEA)) {
    suelta(texto.slice(desde, m.index));
    desde = m.index + m[0].length;
    const g = m.groups;
    if (g.inc !== undefined) piezas.push({ t: 'incrustacion', ref: leerIncrustacion(g.inc), crudo: m[0] });
    else if (g.men !== undefined) piezas.push({ t: 'mencion', ref: leerIncrustacion(g.men), crudo: m[0] });
    else if (g.cod !== undefined) piezas.push({ t: 'codigo', v: g.cod });
    else if (g.img !== undefined) { if (esWeb(g.img)) piezas.push({ t: 'link', url: g.img, hijos: [{ t: 'texto', v: g.alt || g.img }] }); else suelta(m[0]); }
    else if (g.url !== undefined) { if (esWeb(g.url)) piezas.push({ t: 'link', url: g.url, hijos: enLinea(g.txt) }); else suelta(m[0]); }
    else if (g.neg !== undefined) piezas.push({ t: 'negrita', hijos: enLinea(g.neg) });
    else if (g.cur !== undefined || g.cur2 !== undefined) piezas.push({ t: 'cursiva', hijos: enLinea(g.cur ?? g.cur2) });
    else {
      // La puntuación que cierra la frase no es parte de la dirección.
      let url = g.auto.replace(/[.,;:!?'"»]+$/, '');
      if (url.endsWith(')') && !url.includes('(')) url = url.replace(/\)+$/, '');
      piezas.push({ t: 'link', url, hijos: [{ t: 'texto', v: url }] });
      suelta(g.auto.slice(url.length));
    }
  }
  suelta(String(texto).slice(desde));
  return piezas;
}

// ---------- Bloques ----------

const RE_TITULO = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const RE_REGLA = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const RE_VALLA = /^ {0,3}(```|~~~)/;
const RE_CITA = /^ {0,3}>[ \t]?/;
const RE_ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const RE_ID_FINAL = /(?:^|[ \t])\^([A-Za-z0-9-]+)[ \t]*$/;
const RE_SOLO_ID = /^\^([A-Za-z0-9-]+)$/;

const empiezaOtro = (l) => RE_VALLA.test(l) || RE_TITULO.test(l) || RE_REGLA.test(l) || RE_CITA.test(l) || RE_ITEM.test(l);

// Separa el id de bloque (« ^abc» al final) del texto que se muestra.
function sinId(texto) {
  const m = texto.match(RE_ID_FINAL);
  return m ? { texto: texto.slice(0, m.index).replace(/[ \t]+$/, ''), id: m[1] } : { texto, id: null };
}

// ---------- Tablas (G-57) ----------

// Corta una fila de tabla en celdas. «\|» es una barra del texto; una barra dentro de `código` o de [[…]] tampoco separa.
// Las barras del borde son opcionales. Devuelve null si la línea no tiene ninguna barra que separe.
function celdasDe(linea) {
  const s = linea.trim();
  const celdas = [];
  let actual = '', separa = false;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '\\' && s[k + 1] === '|') { actual += '|'; k++; }
    else if (c === '`') {
      let n = 1;
      while (s[k + n] === '`') n++;
      const marca = '`'.repeat(n);
      const cierre = s.indexOf(marca, k + n);
      if (cierre < 0) { actual += marca; k += n - 1; continue; }
      actual += s.slice(k, cierre + n).replace(/\\\|/g, '|');
      k = cierre + n - 1;
    } else if (c === '[' && s[k + 1] === '[' && /^\[\[[^[\]]+\]\]/.test(s.slice(k))) { // el alias de [[id|Título]] tampoco separa
      const cierre = s.indexOf(']]', k) + 2;
      actual += s.slice(k, cierre).replace(/\\\|/g, '|');
      k = cierre - 1;
    } else if (c === '|') { celdas.push(actual); actual = ''; separa = true; }
    else actual += c;
  }
  celdas.push(actual);
  if (!separa) return null;
  if (s.startsWith('|')) celdas.shift();
  if (/(^|[^\\])\|$/.test(s) && celdas.length > 1 && celdas.at(-1).trim() === '') celdas.pop();
  return celdas.map((x) => x.trim());
}

const RE_GUIONES = /^:?-+:?$/;

// La fila de guiones: una alineación por columna ('izquierda', 'centro', 'derecha' o null), o null si no lo es.
function alineacionesDe(linea) {
  const celdas = celdasDe(linea);
  if (!celdas || !celdas.length || !celdas.every((c) => RE_GUIONES.test(c))) return null;
  return celdas.map((c) => (c.startsWith(':') && c.endsWith(':') ? 'centro' : c.endsWith(':') ? 'derecha' : c.startsWith(':') ? 'izquierda' : null));
}

// Si en la línea i empieza una tabla bien formada, la devuelve con la línea donde termina; si no, null.
// Bien formada: fila de títulos, fila de guiones y filas de datos, todas con la misma cantidad de columnas.
// Si algo no calza, la tabla entera se queda como texto.
function tablaEn(lineas, i) {
  if (i + 1 >= lineas.length || empiezaOtro(lineas[i])) return null;
  const titulos = celdasDe(lineas[i]);
  // Una tabla con solo títulos lleva su id al final de la fila de guiones: ahí lo pone marcarBloque.
  const guiones = sinId(lineas[i + 1]);
  const alineacion = titulos && alineacionesDe(guiones.texto);
  if (!alineacion || alineacion.length !== titulos.length) return null;
  if (guiones.id) return { tabla: { tipo: 'tabla', titulos, alineacion, filas: [], id: guiones.id }, hasta: i + 2 };
  const filas = [];
  let j = i + 2, id = null;
  while (j < lineas.length && lineas[j].trim() && !empiezaOtro(lineas[j])) {
    const { texto, id: idFila } = sinId(lineas[j]);
    const celdas = celdasDe(texto);
    if (!celdas) break; // una línea sin barras ya no es parte de la tabla
    if (celdas.length !== titulos.length) return null;
    filas.push(celdas);
    id = idFila;
    j++;
    if (id) break; // el id de bloque cierra la tabla
  }
  return { tabla: { tipo: 'tabla', titulos, alineacion, filas, id }, hasta: j };
}

// Las celdas de una tabla, de arriba abajo y de izquierda a derecha.
const celdasDeTabla = (b) => [...b.titulos, ...b.filas.flat()];

// Bloques de primer nivel: titulo, parrafo, lista, cita, codigo, regla y tabla.
// «desde» y «hasta» son líneas del texto (hasta sin incluir) y «crudo» es el bloque tal como está escrito.
export function bloquesDe(texto) {
  const lineas = String(texto ?? '').split(/\r?\n/);
  const bloques = [];
  const agregar = (b, desde, hasta) => bloques.push({ ...b, desde, hasta, crudo: lineas.slice(desde, hasta).join('\n') });
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i];
    if (!l.trim()) { i++; continue; }
    const desde = i;
    let m;
    if ((m = l.match(RE_VALLA))) {
      const dentro = [];
      i++;
      while (i < lineas.length && !lineas[i].trimStart().startsWith(m[1])) dentro.push(lineas[i++]);
      i = Math.min(i + 1, lineas.length);
      agregar({ tipo: 'codigo', texto: dentro.join('\n') }, desde, i);
    } else if ((m = l.match(RE_TITULO))) {
      i++;
      agregar({ tipo: 'titulo', nivel: m[1].length, texto: m[2].trim() }, desde, i);
    } else if (RE_REGLA.test(l)) {
      i++;
      agregar({ tipo: 'regla' }, desde, i);
    } else if (RE_CITA.test(l)) {
      const dentro = [];
      while (i < lineas.length && RE_CITA.test(lineas[i])) dentro.push(lineas[i++].replace(RE_CITA, ''));
      agregar({ tipo: 'cita', bloques: bloquesDe(dentro.join('\n')) }, desde, i);
    } else if ((m = l.match(RE_ITEM))) {
      const items = [];
      const ordenada = /\d/.test(m[2]);
      while (i < lineas.length) {
        const it = lineas[i].match(RE_ITEM);
        if (it && !RE_REGLA.test(lineas[i])) items.push({ nivel: Math.floor(it[1].replace(/\t/g, '  ').length / 2), texto: it[3] });
        else if (lineas[i].trim() && /^[ \t]+/.test(lineas[i])) items.at(-1).texto += `\n${lineas[i].trim()}`;
        else break;
        i++;
      }
      const ultimo = sinId(items.at(-1).texto);
      items.at(-1).texto = ultimo.texto;
      agregar({ tipo: 'lista', ordenada, items, id: ultimo.id }, desde, i);
    } else if ((m = tablaEn(lineas, i))) {
      i = m.hasta;
      agregar(m.tabla, desde, i);
    } else {
      const parrafo = [];
      while (i < lineas.length && lineas[i].trim() && !(parrafo.length && (empiezaOtro(lineas[i]) || tablaEn(lineas, i)))) parrafo.push(lineas[i++]);
      const junto = parrafo.join('\n');
      const soloId = junto.trim().match(RE_SOLO_ID);
      const previo = bloques.at(-1);
      if (soloId && previo && !previo.id && previo.tipo !== 'titulo') { // un «^id» en su propia línea nombra el bloque de arriba
        previo.id = soloId[1];
        previo.hasta = i;
        previo.crudo = lineas.slice(previo.desde, i).join('\n');
      } else agregar({ tipo: 'parrafo', ...sinId(junto) }, desde, i);
    }
  }
  return bloques;
}

// Todas las incrustaciones (o las menciones) de un texto, sin contar las que están dentro de código.
export const incrustacionesDe = (texto) => referenciasDe(texto, 'incrustacion');
export const mencionesDe = (texto) => referenciasDe(texto, 'mencion');

function referenciasDe(texto, tipo) {
  if (!String(texto ?? '').includes('[[')) return [];
  const refs = [];
  const dePiezas = (piezas) => { for (const p of piezas) { if (p.t === tipo) refs.push(p.ref); else if (p.hijos) dePiezas(p.hijos); } };
  const deBloques = (bloques) => {
    for (const b of bloques) {
      if (b.tipo === 'titulo' || b.tipo === 'parrafo') dePiezas(enLinea(b.texto));
      else if (b.tipo === 'lista') for (const it of b.items) dePiezas(enLinea(it.texto));
      else if (b.tipo === 'tabla') for (const celda of celdasDeTabla(b)) dePiezas(enLinea(celda));
      else if (b.tipo === 'cita') deBloques(b.bloques);
    }
  };
  deBloques(bloquesDe(texto));
  return refs;
}

// El texto sin marcas de Markdown, para el extracto de la lista y el buscador: sin «#», «**», viñetas, «>» ni ids de bloque;
// de un link queda su texto y del código, su contenido. Una incrustación queda como su nombre entre comillas, «Título» o
// «Título › Sección», sin su contenido (es de otro recurso): «nombrar» da el título actual de un destino y, si no lo
// conoce, se usa el alias escrito en la referencia; sin ninguno de los dos, la incrustación no deja texto.
export function textoPlano(texto, nombrar = () => null) {
  const partes = [];
  const deIncrustacion = (ref) => {
    const nombre = nombrar(ref.destino) || ref.alias;
    if (nombre) partes.push(`«${nombre}${ref.seccion ? ` › ${ref.seccion}` : ''}»`);
  };
  const dePiezas = (piezas) => {
    for (const p of piezas) {
      if (p.t === 'texto' || p.t === 'codigo') partes.push(p.v);
      else if (p.t === 'incrustacion') deIncrustacion(p.ref);
      else if (p.t === 'mencion') { const nombre = nombrar(p.ref.destino) || p.ref.alias; if (nombre) partes.push(nombre); } // un link: solo su texto
      else if (p.hijos) dePiezas(p.hijos);
    }
  };
  const deBloques = (bloques) => {
    for (const b of bloques) {
      if (b.tipo === 'titulo' || b.tipo === 'parrafo') dePiezas(enLinea(b.texto));
      else if (b.tipo === 'lista') for (const it of b.items) { dePiezas(enLinea(it.texto)); partes.push(' '); }
      else if (b.tipo === 'tabla') for (const celda of celdasDeTabla(b)) { dePiezas(enLinea(celda)); partes.push(' '); } // sin las barras
      else if (b.tipo === 'cita') deBloques(b.bloques);
      else if (b.tipo === 'codigo') partes.push(b.texto);
      partes.push(' ');
    }
  };
  deBloques(bloquesDe(texto));
  return partes.join('').replace(/\s+/g, ' ').trim();
}

// La parte del texto que pide la referencia: una sección (hasta el siguiente título de igual o mayor nivel) o un bloque.
// Devuelve null si esa parte no existe.
export function extraerParte(texto, { seccion = null, bloque = null } = {}) {
  const bloques = bloquesDe(texto);
  if (bloque) return bloques.find((b) => b.id === bloque)?.crudo ?? null;
  if (!seccion) return String(texto ?? '');
  const k = bloques.findIndex((b) => b.tipo === 'titulo' && plano(b.texto) === plano(seccion));
  if (k < 0) return null;
  const lineas = String(texto).split(/\r?\n/);
  const siguiente = bloques.slice(k + 1).find((b) => b.tipo === 'titulo' && b.nivel <= bloques[k].nivel);
  return lineas.slice(bloques[k].desde, siguiente ? siguiente.desde : lineas.length).join('\n').replace(/\s+$/, '');
}

const BLOQUES_MARCABLES = new Set(['parrafo', 'lista', 'tabla']);

// Lo que el autocompletado puede ofrecer de un recurso: sus secciones y sus bloques (párrafos, listas y tablas).
export function candidatosDe(texto) {
  const bloques = bloquesDe(texto);
  const secciones = [...new Set(bloques.filter((b) => b.tipo === 'titulo' && b.texto && !/[|[\]#^]/.test(b.texto)).map((b) => b.texto))];
  const visibles = bloques.filter((b) => BLOQUES_MARCABLES.has(b.tipo)).map((b) => ({
    texto: (b.tipo === 'lista' ? b.items.map((it) => it.texto).join(' · ') : b.tipo === 'tabla' ? `Tabla: ${b.titulos.join(' · ')}` : b.texto).replace(/\s+/g, ' ').trim(),
    id: b.id ?? null,
    crudo: b.crudo,
  }));
  return { secciones, bloques: visibles.filter((b) => b.texto) };
}

// Pone « ^id» al final del bloque cuyo texto escrito es «crudo». Si ya tenía id, lo devuelve sin cambiar nada.
// Devuelve null si ese bloque ya no está en el texto.
export function marcarBloque(texto, crudo, idNuevo) {
  const buscado = String(crudo ?? '').split(/\r?\n/).join('\n');
  const b = bloquesDe(texto).find((x) => BLOQUES_MARCABLES.has(x.tipo) && x.crudo === buscado);
  if (!b) return null;
  if (b.id) return { texto, id: b.id };
  const lineas = String(texto).split(/\r?\n/);
  lineas[b.hasta - 1] = `${lineas[b.hasta - 1].replace(/\s+$/, '')} ^${idNuevo}`;
  return { texto: lineas.join('\n'), id: idNuevo };
}

// ---------- A qué apunta un destino ----------

// Primero el id; después el nombre de un archivo de imagen o PDF (así escribió las imágenes la importación);
// por último el título exacto, para lo escrito a mano. Devuelve { id }, { archivo }, { ambiguo: n } o null.
export function crearResolutor(recursos) {
  const ids = new Set(), porArchivo = new Map(), porTitulo = new Map();
  for (const r of recursos) {
    ids.add(r.id);
    const m = typeof r.archivo === 'string' ? r.archivo.match(/^(imagenes|archivos)\/([^/\\]+)$/) : null;
    if (m && !porArchivo.has(m[2])) porArchivo.set(m[2], r.archivo);
    const clave = plano(r.titulo);
    if (!clave) continue;
    if (!porTitulo.has(clave)) porTitulo.set(clave, []);
    porTitulo.get(clave).push(r.id);
  }
  return (destino) => {
    if (ids.has(destino)) return { id: destino };
    if (porArchivo.has(destino)) return { archivo: porArchivo.get(destino) };
    const iguales = porTitulo.get(plano(destino)) ?? [];
    if (iguales.length === 1) return { id: iguales[0] };
    return iguales.length ? { ambiguo: iguales.length } : null;
  };
}
