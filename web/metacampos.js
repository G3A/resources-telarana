// Metacampos con tipo y consultas por metacampo (G-20, ADR 0017). Sin DOM: lo usan la interfaz y el servidor,
// y se prueba con node --test. Un tipo se asigna a un nombre de metacampo, no a un recurso; los valores que no calzan
// se marcan, nunca se reescriben ni se borran.

export const TIPOS = { texto: 'texto', numero: 'número', fecha: 'fecha', lista: 'lista' };
export const MAX_VALORES = 50;

// Sin mayúsculas ni tildes, igual que el buscador: «Iteración» y «iteracion» son el mismo nombre.
export const plano = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// «4», «-2», «4.5» y «4,5» son números; «4 h», «?» y «» no. Un número guardado como número también vale.
export function comoNumero(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/^([-+]?\d+),(\d+)$/, '$1.$2');
  return /^[-+]?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

// Una fecha es «aaaa-mm-dd» (o una fecha y hora ISO, de la que se toma el día) y debe existir: «2026-02-30» no.
export function comoFecha(v) {
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/);
  if (!m) return null;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, mes - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === mes - 1 && f.getUTCDate() === d ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

// Si un valor calza con la definición de su metacampo. Sin definición (o de tipo texto) todo calza.
export function calza(valor, def) {
  if (!def || def.tipo === 'texto') return { ok: true };
  if (def.tipo === 'numero') return comoNumero(valor) === null ? { ok: false, motivo: 'no es un número' } : { ok: true };
  if (def.tipo === 'fecha') return comoFecha(valor) === null ? { ok: false, motivo: 'no es una fecha aaaa-mm-dd' } : { ok: true };
  if (def.tipo === 'lista') {
    const v = plano(String(valor).trim());
    return def.valores.some((x) => plano(x) === v) ? { ok: true } : { ok: false, motivo: `no está en la lista (${def.valores.join(', ')})` };
  }
  return { ok: true };
}

// Valida lo que llega para un metacampo y lo deja como se guarda. Devuelve { def } o { error }.
export function limpiarDefinicion(entrada) {
  if (!entrada || typeof entrada !== 'object' || !Object.hasOwn(TIPOS, entrada.tipo)) return { error: `El tipo debe ser uno de: ${Object.keys(TIPOS).join(', ')}.` };
  if (entrada.tipo !== 'lista') return { def: { tipo: entrada.tipo } };
  if (!Array.isArray(entrada.valores) || entrada.valores.some((x) => typeof x !== 'string')) return { error: 'Una lista necesita sus valores, como una lista de textos.' };
  const valores = [];
  for (const x of entrada.valores) {
    const v = x.trim().slice(0, 60);
    if (v && !valores.some((y) => plano(y) === plano(v))) valores.push(v);
  }
  if (!valores.length) return { error: 'Una lista necesita al menos un valor.' };
  if (valores.length > MAX_VALORES) return { error: `Una lista admite hasta ${MAX_VALORES} valores.` };
  return { def: { tipo: 'lista', valores } };
}

// Las definiciones se buscan por nombre plano: un recurso con «Estado» y otro con «estado» comparten tipo.
export function definicionDe(tipos, clave) {
  const p = plano(clave);
  for (const [k, def] of Object.entries(tipos ?? {})) if (plano(k) === p) return def;
  return null;
}

// Por cada metacampo con tipo, los recursos cuyo valor no calza: { clave → [{ id, titulo, valor, motivo }] }.
export function noCalzan(recursos, tipos) {
  const fuera = {};
  for (const r of recursos) for (const [k, v] of Object.entries(r.metacampos ?? {})) {
    const def = definicionDe(tipos, k);
    const c = calza(v, def);
    if (c.ok) continue;
    const clave = Object.keys(tipos).find((x) => plano(x) === plano(k));
    (fuera[clave] ??= []).push({ id: r.id, titulo: r.titulo, valor: v, motivo: c.motivo });
  }
  return fuera;
}

// ---------- Consultas ----------

// Un trozo es «clave<op>valor» (el valor puede ir entre comillas), una frase entre comillas o una palabra suelta.
const TROZO = /([^\s:<>="]+)(>=|<=|:|>|<)(?:"([^"]*)"|([^\s"]*))|"([^"]*)"|(\S+)/g;

// Separa los filtros por metacampo del texto libre. Solo es filtro un nombre de metacampo que exista
// («conocidas», en forma plana): así «https://algo» o «c++:» siguen buscándose como texto.
export function interpretarConsulta(texto, conocidas = new Set()) {
  const palabras = [], filtros = [];
  for (const m of String(texto ?? '').matchAll(TROZO)) {
    const [entero, clave, op, entreComillas, suelto, frase, palabra] = m;
    if (clave !== undefined) {
      const valor = entreComillas ?? suelto ?? '';
      if (conocidas.has(plano(clave)) && (valor !== '' || op === ':')) { filtros.push({ clave: plano(clave), op, valor: valor.trim() }); continue; }
      palabras.push(...plano(entero).split(/\s+/).filter(Boolean));
    } else if (frase !== undefined) {
      if (frase.trim()) palabras.push(plano(frase.trim()));
    } else palabras.push(plano(palabra));
  }
  return { palabras, filtros };
}

// Compara un valor guardado con lo pedido. «:» contiene (sin mayúsculas ni tildes); entre números es igualdad, y en una
// fecha, «fecha:2026-12» toma el mes. «> < >= <=» comparan como fecha si el campo es de fecha (o los dos lo parecen) y si
// no como número; un valor que no se puede comparar no cumple.
export function cumpleFiltro(valorGuardado, { op, valor }, def = null) {
  if (valorGuardado === undefined || valorGuardado === null) return false;
  const texto = String(valorGuardado);
  const tipo = def?.tipo ?? null;
  if (op === ':') {
    if (valor === '') return texto.trim() !== '';
    if (tipo === 'fecha') return (comoFecha(valorGuardado) ?? '').startsWith(valor);
    if (tipo !== 'texto' && tipo !== 'lista') {
      const a = comoNumero(valorGuardado), b = comoNumero(valor);
      if (a !== null && b !== null) return a === b;
    }
    return plano(texto).includes(plano(valor));
  }
  const fechas = [comoFecha(valorGuardado), comoFecha(valor)];
  const usarFecha = tipo === 'fecha' || (tipo === null && fechas.every((f) => f !== null));
  const [a, b] = usarFecha ? fechas : [comoNumero(valorGuardado), comoNumero(valor)];
  if (a === null || b === null) return false;
  if (op === '>') return a > b;
  if (op === '<') return a < b;
  if (op === '>=') return a >= b;
  return a <= b;
}

// Un recurso cumple la consulta si cumple cada filtro y cada palabra aparece en «donde» (el texto plano en que busca el
// buscador: título, dirección, nota, tipo, plataforma y metacampos).
export function cumpleConsulta(r, { palabras, filtros }, tipos, donde) {
  for (const f of filtros) {
    const k = Object.keys(r.metacampos ?? {}).find((x) => plano(x) === f.clave);
    if (k === undefined || !cumpleFiltro(r.metacampos[k], f, definicionDe(tipos, k))) return false;
  }
  return !palabras.length || palabras.every((p) => donde.includes(p));
}
