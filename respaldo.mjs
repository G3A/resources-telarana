// Respaldos de la carpeta de datos (ADR 0031).
//
// 1. Antes de que un script escriba (G-04): respaldar() copia recursos/ e imagenes/ a respaldos/<script>-<fecha>/ y
//    comprueba que la copia tenga los mismos archivos. Si algo falla, lanza un error: el script se detiene antes de
//    escribir. Nunca borra respaldos de los scripts: si hay más de LIMITE de uno, solo avisa cuánto ocupan.
// 2. Lo que se cambia desde la interfaz (G-55): el servidor llama a respaldarInterfaz() al arrancar y una vez por hora.
//    Copia recursos/, imagenes/ y archivos/ a respaldos/interfaz-<fecha>/ si el último respaldo de esa carpeta de datos
//    tiene más de un día y algo cambió desde él. Guarda los últimos MAXIMO_INTERFAZ (TELARANA_RESPALDOS_INTERFAZ) y
//    borra los más viejos; nunca toca los de los scripts ni los de otra carpeta de datos.
// 3. Para revisar un respaldo sin pisar datos/:
//      node respaldo.mjs --restaurar <carpeta> --en <destino>
//    <carpeta> es la ruta del respaldo o su nombre dentro de respaldos/; <destino>, una carpeta nueva o vacía.
//
// Dónde: respaldos/ en la raíz del proyecto (fuera de git), o la carpeta de TELARANA_RESPALDOS.

import { cp, mkdir, readdir, readFile, rm, stat, writeFile, access, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
export const LIMITE = 10;
const CARPETAS = ['recursos', 'imagenes'];
export const CARPETAS_INTERFAZ = ['recursos', 'imagenes', 'archivos'];
export const MAXIMO_INTERFAZ = 14;
export const UN_DIA = 24 * 60 * 60 * 1000;
const FICHA = '_respaldo.json'; // en cada respaldo de la interfaz: quién lo hizo, de qué carpeta, cuándo y con qué huella
// Solo cuenta (y solo se borra) una carpeta con este nombre exacto y una ficha con hecho_por: 'interfaz'.
const NOMBRE_INTERFAZ = /^interfaz-\d{8}-\d{6}(-\d+)?$/;

export const carpetaDeRespaldos = () => (process.env.TELARANA_RESPALDOS ? path.resolve(process.env.TELARANA_RESPALDOS) : path.join(RAIZ, 'respaldos'));

const sello = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

const existe = (ruta) => access(ruta).then(() => true, () => false);

async function contar(dir) {
  let archivos = 0, bytes = 0;
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) { const x = await contar(ruta); archivos += x.archivos; bytes += x.bytes; }
    else { archivos += 1; bytes += (await stat(ruta)).size; }
  }
  return { archivos, bytes };
}

const megas = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Una carpeta nueva en «base» con ese prefijo y la fecha; si ya existe una con el mismo segundo, le suma -2, -3…
async function carpetaNueva(base, prefijo, fecha) {
  let destino = path.join(base, `${prefijo}-${sello(fecha)}`);
  for (let n = 2; await existe(destino); n++) destino = path.join(base, `${prefijo}-${sello(fecha)}-${n}`);
  return destino;
}

// Copia las subcarpetas que existan de «origen» a «destino» y comprueba que cada copia tenga los mismos archivos y bytes.
async function copiarComprobando(origen, destino, carpetas) {
  let archivos = 0;
  for (const sub of carpetas) {
    const de = path.join(origen, sub);
    if (!(await existe(de))) continue;
    await cp(de, path.join(destino, sub), { recursive: true, errorOnExist: true, force: false });
    const [a, b] = [await contar(de), await contar(path.join(destino, sub))];
    if (a.archivos !== b.archivos || a.bytes !== b.bytes) throw new Error(`la copia de ${sub}/ quedó incompleta (${b.archivos} de ${a.archivos} archivos)`);
    archivos += a.archivos;
  }
  return archivos;
}

// ---------- Antes de un script (G-04) ----------

// Devuelve { carpeta, archivos, aviso }. «aviso» es null o el texto que el script debe mostrar.
export async function respaldar(datos, script, { aviso = console.warn } = {}) {
  const base = carpetaDeRespaldos();
  const destino = await carpetaNueva(base, script, new Date());
  try {
    await mkdir(destino, { recursive: true });
    const archivos = await copiarComprobando(datos, destino, CARPETAS);
    await writeFile(path.join(destino, 'LEEME.txt'), `Respaldo hecho por ${script} el ${new Date().toISOString()} antes de escribir en:\n${datos}\n\nPara volver a este estado: detener el servidor, copiar recursos/ e imagenes/ de aquí a esa carpeta y arrancar.\n`, 'utf8');

    const previos = (await readdir(base, { withFileTypes: true })).filter((e) => e.isDirectory() && e.name.startsWith(`${script}-`));
    let texto = null;
    if (previos.length > LIMITE) {
      let total = 0;
      for (const e of previos) total += (await contar(path.join(base, e.name))).bytes;
      texto = `Aviso: hay ${previos.length} respaldos de ${script} en ${base} (${megas(total)}). No se borra ninguno: revisa si puedes eliminar los más viejos.`;
      aviso(texto);
    }
    return { carpeta: destino, archivos, aviso: texto };
  } catch (e) {
    throw new Error(`No se pudo hacer el respaldo en ${destino}: ${e.message}. No se escribió nada.`);
  }
}

// ---------- Lo que se cambia desde la interfaz (G-55) ----------

// Cuántos respaldos de la interfaz se guardan: TELARANA_RESPALDOS_INTERFAZ (un entero de 0 en adelante) o 14. Con 0 no
// se hacen: así queda el vault de ejemplo en Docker, que está en git.
export function maximoDelEntorno(aviso = console.error) {
  const texto = process.env.TELARANA_RESPALDOS_INTERFAZ;
  if (texto === undefined || texto === '') return MAXIMO_INTERFAZ;
  const n = Number(texto);
  if (Number.isInteger(n) && n >= 0) return n;
  aviso(`TELARANA_RESPALDOS_INTERFAZ=«${texto}» no es un número entero de 0 en adelante: se guardan los últimos ${MAXIMO_INTERFAZ} respaldos de la interfaz.`);
  return MAXIMO_INTERFAZ;
}

// En Windows la misma carpeta puede escribirse con otras mayúsculas.
const mismaRuta = (a, b) => (process.platform === 'win32' ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() : path.resolve(a) === path.resolve(b));
const dentroDe = (hija, madre) => {
  const rel = path.relative(madre, hija);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

// Qué hay en las carpetas que se respaldan, sin leer ningún archivo: ruta, tamaño y fecha de cada uno. Si la huella no
// cambió desde el último respaldo, no hay nada nuevo que copiar.
export async function huellaDe(datos) {
  const lineas = [];
  const recorrer = async (dir, rel) => {
    const entradas = (await readdir(dir, { withFileTypes: true }).catch(() => [])).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entradas) {
      const ruta = path.join(dir, e.name), r = `${rel}/${e.name}`;
      if (e.isDirectory()) await recorrer(ruta, r);
      else { const s = await stat(ruta); lineas.push(`${r}|${s.size}|${Math.trunc(s.mtimeMs)}`); }
    }
  };
  for (const sub of CARPETAS_INTERFAZ) await recorrer(path.join(datos, sub), sub);
  return createHash('sha256').update(lineas.join('\n')).digest('hex');
}
const HUELLA_VACIA = createHash('sha256').update('').digest('hex');

// Los respaldos de la interfaz de esa carpeta de datos, del más viejo al más nuevo. Solo cuentan los que tienen su ficha:
// una copia cortada a mitad no la tiene, y una carpeta «interfaz-…» hecha a mano no se borra nunca.
export async function respaldosDeInterfaz(base, datos) {
  const lista = [];
  for (const e of await readdir(base, { withFileTypes: true }).catch(() => [])) {
    if (!e.isDirectory() || !NOMBRE_INTERFAZ.test(e.name)) continue;
    const carpeta = path.join(base, e.name);
    let ficha;
    try { ficha = JSON.parse(await readFile(path.join(carpeta, FICHA), 'utf8')); } catch { continue; }
    const fecha = Date.parse(ficha?.fecha);
    if (ficha?.hecho_por !== 'interfaz' || typeof ficha.datos !== 'string' || !mismaRuta(ficha.datos, datos) || Number.isNaN(fecha)) continue;
    lista.push({ nombre: e.name, carpeta, fecha: new Date(fecha).toISOString(), huella: ficha.huella ?? null, archivos: ficha.archivos ?? null });
  }
  return lista.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.nombre < b.nombre ? -1 : 1));
}

// Copia recursos/, imagenes/ y archivos/ si el último respaldo de esta carpeta tiene más de un día y algo cambió desde
// él. Devuelve { hecho, motivo, carpeta, archivos, borrados, ultimo }; si la copia falla, borra lo que alcanzó a copiar
// y lanza un error (el servidor lo avisa y sigue funcionando).
export async function respaldarInterfaz(datos, { base = carpetaDeRespaldos(), maximo = MAXIMO_INTERFAZ, ahora = new Date() } = {}) {
  datos = path.resolve(datos);
  if (maximo === 0) return { hecho: false, motivo: 'apagado', ultimo: null, borrados: [], noBorrados: [] };
  const previos = await respaldosDeInterfaz(base, datos);
  const ultimo = previos.at(-1) ?? null;
  // Un respaldo con fecha futura (el reloj se cambió) no cuenta como reciente: si contara, no se copiaría nunca más.
  const edad = ultimo ? ahora.getTime() - Date.parse(ultimo.fecha) : null;
  if (ultimo && edad >= 0 && edad < UN_DIA) return { hecho: false, motivo: 'reciente', ultimo, borrados: [], noBorrados: [] };
  const huella = await huellaDe(datos);
  if (ultimo && ultimo.huella === huella) return { hecho: false, motivo: 'sin cambios', ultimo, borrados: [], noBorrados: [] };
  // Una carpeta nueva, sin nada todavía: no hay qué respaldar.
  if (!ultimo && huella === HUELLA_VACIA) return { hecho: false, motivo: 'vacía', ultimo, borrados: [], noBorrados: [] };
  const destino = await carpetaNueva(base, 'interfaz', ahora);
  let archivos;
  try {
    await mkdir(destino, { recursive: true });
    archivos = await copiarComprobando(datos, destino, CARPETAS_INTERFAZ);
    await writeFile(path.join(destino, 'LEEME.txt'), `Respaldo automático de lo que se cambia desde la interfaz, hecho por el servidor el ${ahora.toISOString()}, de:\n${datos}\n\nPara revisarlo sin pisar nada: node respaldo.mjs --restaurar "${destino}" --en <carpeta nueva>\nPara volver a este estado: detener el servidor, copiar recursos/, imagenes/ y archivos/ de aquí a esa carpeta y arrancar.\n`, 'utf8');
    // La ficha va al final: sin ella el respaldo no cuenta, así que una copia cortada no reemplaza a la anterior.
    await writeFile(path.join(destino, FICHA), JSON.stringify({ hecho_por: 'interfaz', datos, fecha: ahora.toISOString(), huella, archivos }, null, 2), 'utf8');
  } catch (e) {
    await rm(destino, { recursive: true, force: true }).catch(() => {});
    throw new Error(`No se pudo hacer el respaldo automático en ${destino}: ${e.message}`);
  }
  const nuevo = { nombre: path.basename(destino), carpeta: destino, fecha: ahora.toISOString(), huella, archivos };
  const todos = [...previos, nuevo];
  const borrados = [], noBorrados = [];
  for (const viejo of todos.slice(0, Math.max(0, todos.length - maximo))) {
    // Borrar uno viejo que no se deja no impide nada: el respaldo nuevo ya está hecho. Se devuelve para avisarlo.
    try { await rm(viejo.carpeta, { recursive: true, force: true }); borrados.push(viejo.nombre); } catch (e) {
      console.error(`No se pudo borrar el respaldo viejo ${viejo.carpeta}: ${e.message}`);
      noBorrados.push({ carpeta: viejo.carpeta, mensaje: e.message });
    }
  }
  return { hecho: true, motivo: null, carpeta: destino, archivos, borrados, noBorrados, ultimo: nuevo };
}

// ---------- Revisar un respaldo (G-55.5) ----------

// Las carpetas de datos que nunca se pisan: datos/ del proyecto y la de TELARANA_DATOS.
// La ruta real de algo que puede no existir todavía: la de su antepasado más cercano que exista, más el resto.
async function rutaReal(ruta) {
  const resto = [];
  for (let actual = path.resolve(ruta); ; actual = path.dirname(actual)) {
    try { return path.join(await realpath(actual), ...resto.reverse()); } catch { /* no existe: se sube un nivel */ }
    if (path.dirname(actual) === actual) return path.resolve(ruta);
    resto.push(path.basename(actual));
  }
}
const protegidas = () => [path.join(RAIZ, 'datos'), ...(process.env.TELARANA_DATOS ? [path.resolve(process.env.TELARANA_DATOS)] : [])];

// Copia un respaldo (de un script o de la interfaz) a «destino», que debe ser una carpeta nueva o vacía y no estar
// dentro de una carpeta de datos. Devuelve { origen, destino, archivos }.
export async function restaurar(carpeta, destino) {
  if (!carpeta || !destino) throw new Error('Uso: node respaldo.mjs --restaurar <carpeta del respaldo> --en <carpeta nueva>');
  const origen = (await existe(path.resolve(carpeta))) ? path.resolve(carpeta) : path.join(carpetaDeRespaldos(), carpeta);
  const tiene = [];
  for (const sub of CARPETAS_INTERFAZ) if (await existe(path.join(origen, sub))) tiene.push(sub);
  if (!tiene.length) throw new Error(`${origen} no es un respaldo: no tiene recursos/, imagenes/ ni archivos/.`);
  destino = path.resolve(destino);
  // Se comparan las rutas reales: un enlace o un junction que lleve a datos/ no pasa el control.
  const [destinoReal, ...protegidasReales] = await Promise.all([rutaReal(destino), ...protegidas().map(rutaReal)]);
  const pisaria = protegidas().find((p, i) => [destino, destinoReal].some((d) => [p, protegidasReales[i]].some((q) => dentroDe(d, q) || dentroDe(q, d))));
  if (pisaria) throw new Error(`No se restaura en ${destino}: pisaría la carpeta de datos ${pisaria}. Elige una carpeta aparte para revisarlo.`);
  if (dentroDe(destino, origen) || dentroDe(origen, destino)) throw new Error(`No se restaura en ${destino}: queda dentro del respaldo o lo contiene.`);
  if ((await readdir(destino).catch(() => [])).length) throw new Error(`No se restaura en ${destino}: la carpeta ya tiene archivos y no se pisa nada. Elige una carpeta nueva o vacía.`);
  await mkdir(destino, { recursive: true });
  const archivos = await copiarComprobando(origen, destino, tiene);
  return { origen, destino, archivos };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const valor = (nombre) => { const i = args.indexOf(nombre); return i >= 0 ? args[i + 1] : undefined; };
  try {
    if (!args.includes('--restaurar')) throw new Error('Uso: node respaldo.mjs --restaurar <carpeta del respaldo> --en <carpeta nueva>');
    const { origen, destino, archivos } = await restaurar(valor('--restaurar'), valor('--en'));
    console.log(`Restaurado: ${archivos} archivos de ${origen} en ${destino}.`);
    console.log('Para revisarlo en la aplicación sin tocar tus datos, arranca otro servidor sobre esa carpeta, por ejemplo:');
    console.log(`   $env:TELARANA_DATOS="${destino}"; $env:TELARANA_PUERTO="4180"; $env:TELARANA_RESPALDOS="${path.join(destino, '_respaldos')}"; node servidor.mjs`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
