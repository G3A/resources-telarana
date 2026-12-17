// G-03 · Reportero de node --test para GitHub Actions, sin dependencias (ADR 0002).
// Cada prueba que falla sale como un comando «::error», y GitHub la muestra en rojo en el commit y en el archivo,
// con el nombre de la prueba como título. Se usa junto al reportero «spec», que deja el detalle en el registro:
//   node --test --test-reporter=spec --test-reporter-destination=stdout \
//               --test-reporter=./scripts/reportero-github.mjs --test-reporter-destination=stdout
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Los comandos de GitHub piden escapar %, CR y LF en el mensaje; en las propiedades, además «:» y «,».
const escaparMensaje = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escaparPropiedad = (s) => escaparMensaje(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

function relativo(archivo, raiz) {
  if (!archivo) return null;
  const ruta = archivo.startsWith('file:') ? fileURLToPath(archivo) : archivo;
  return path.relative(raiz, ruta).split(path.sep).join('/');
}

function mensajeDe(error) {
  // node --test envuelve el error de la prueba en uno propio («ERR_TEST_FAILURE»); el que importa es su causa.
  const causa = error?.cause ?? error;
  return (causa?.message ?? String(causa ?? 'La prueba falló.')).trim() || 'La prueba falló.';
}

/** Arma la línea «::error …» de una prueba que falló, o null si el evento no es de una prueba (un archivo que no carga sí lo es). */
export function anotacion(datos, raiz = process.cwd()) {
  if (!datos || datos.details?.type === 'suite') return null;
  const propiedades = [];
  const archivo = relativo(datos.file, raiz);
  if (archivo) propiedades.push(`file=${escaparPropiedad(archivo)}`);
  if (archivo && datos.line) propiedades.push(`line=${datos.line}`);
  if (archivo && datos.column) propiedades.push(`col=${datos.column}`);
  propiedades.push(`title=${escaparPropiedad(datos.name ?? 'Prueba')}`);
  return `::error ${propiedades.join(',')}::${escaparMensaje(mensajeDe(datos.details?.error))}\n`;
}

export default async function* reporteroGithub(fuente) {
  let fallidas = 0;
  for await (const evento of fuente) {
    if (evento.type !== 'test:fail') continue;
    const linea = anotacion(evento.data);
    if (linea) { fallidas += 1; yield linea; }
  }
  if (fallidas) yield `::notice title=Pruebas::${fallidas} ${fallidas === 1 ? 'prueba falló' : 'pruebas fallaron'}\n`;
}
