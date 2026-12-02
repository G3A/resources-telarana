// Respaldo automático antes de que un script escriba en la carpeta de datos (G-04).
// Copia recursos/ e imagenes/ a respaldos/<script>-<fecha>/ y comprueba que la copia tenga los mismos archivos.
// Si algo falla, lanza un error: el script que lo llama se detiene antes de escribir.
// Nunca borra respaldos: si hay más de LIMITE de un mismo script, solo avisa cuánto ocupan.
//
// Dónde: respaldos/ en la raíz del proyecto (fuera de git), o la carpeta de TELARANA_RESPALDOS.

import { cp, mkdir, readdir, stat, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
export const LIMITE = 10;
const CARPETAS = ['recursos', 'imagenes'];

export const carpetaDeRespaldos = () => (process.env.TELARANA_RESPALDOS ? path.resolve(process.env.TELARANA_RESPALDOS) : path.join(RAIZ, 'respaldos'));

const sello = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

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

// Devuelve { carpeta, archivos, aviso }. «aviso» es null o el texto que el script debe mostrar.
export async function respaldar(datos, script, { aviso = console.warn } = {}) {
  const base = carpetaDeRespaldos();
  let destino = path.join(base, `${script}-${sello()}`);
  for (let n = 2; await access(destino).then(() => true, () => false); n++) destino = path.join(base, `${script}-${sello()}-${n}`);
  try {
    await mkdir(destino, { recursive: true });
    let archivos = 0;
    for (const sub of CARPETAS) {
      const origen = path.join(datos, sub);
      if (!(await access(origen).then(() => true, () => false))) continue;
      await cp(origen, path.join(destino, sub), { recursive: true, errorOnExist: true, force: false });
      const [a, b] = [await contar(origen), await contar(path.join(destino, sub))];
      if (a.archivos !== b.archivos || a.bytes !== b.bytes) throw new Error(`la copia de ${sub}/ quedó incompleta (${b.archivos} de ${a.archivos} archivos)`);
      archivos += a.archivos;
    }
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
