// G-58 · Guarda la carpeta de datos en su propio repositorio git y lo sube (ADR 0032).
//
//   node guardar-datos.mjs [carpeta] [--mensaje "texto"]
//
// La carpeta es la del argumento, la de TELARANA_DATOS o datos/ del proyecto. Debe tener su PROPIO repositorio git
// (privado: son tus recursos reales): el del código es público y nunca recibe tus datos. Por eso se niega si:
//   - la carpeta no tiene repositorio git, o está dentro de otro (como el vault de ejemplo, dentro del del código);
//   - la carpeta es la raíz del proyecto, o su remoto es el mismo que el del código.
// Hace `git add -A` sin el estado local de cada computador (aunque falte el .gitignore), un commit si algo cambió y
// `git push`. Si la subida falla, el commit queda en el computador y la corrida siguiente lo sube.
// Se corre a mano (scripts\guardar-datos.cmd con doble clic): no lo llama el servidor, que en Docker no tiene git ni
// credenciales.

import { execFile } from 'node:child_process';
import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));

// Lo que es de cada computador y nunca se guarda, igual que en el .gitignore del código (G-05, G-23, G-41, G-45, G-51):
// tres carpetas y tres archivos, con sus .tmp, en la raíz de la carpeta de datos.
const CARPETAS_LOCALES = ['_operaciones', 'entrada', '_entrada-procesada'];
const ARCHIVO_LOCAL = /^(_semantica\.json|_servidor\.lock|_ajustes\.json)/;
export const esLocal = (relativo) => {
  const [primero, ...resto] = relativo.split('/');
  return resto.length ? CARPETAS_LOCALES.includes(primero) : ARCHIVO_LOCAL.test(primero);
};

export class Negativa extends Error {}

const git = (carpeta, args) => new Promise((resolver) => {
  execFile('git', ['-C', carpeta, ...args], { maxBuffer: 64 * 1024 * 1024, windowsHide: true },
    (error, stdout, stderr) => resolver({ ok: !error, stdout: stdout.trim(), stderr: stderr.trim(), sinGit: error?.code === 'ENOENT' }));
});
const gitOk = async (carpeta, args) => {
  const r = await git(carpeta, args);
  if (!r.ok) throw new Error(`git ${args[0]} falló: ${r.stderr || r.stdout}`);
  return r.stdout;
};

// Rutas comparables: reales (sin enlaces ni nombres cortos de Windows) y, en Windows, sin distinguir mayúsculas.
const comparable = async (ruta) => {
  const real = await realpath(ruta).catch(() => path.resolve(ruta));
  return process.platform === 'win32' ? real.toLowerCase() : real;
};
// Un remoto comparable: sin barras ni «.git» al final, y sin distinguir mayúsculas (GitHub no las distingue).
const remotoComparable = (url) => url.trim().replace(/[\\/]+$/, '').replace(/\.git$/i, '').replace(/\\/g, '/').toLowerCase();

const remotoDe = async (carpeta) => {
  const r = await git(carpeta, ['remote', 'get-url', 'origin']);
  return r.ok && r.stdout ? r.stdout : null;
};

// Las mismas guardas, sin escribir nada. Devuelve la carpeta resuelta.
async function revisar(carpeta, codigo) {
  carpeta = path.resolve(carpeta);
  if (!(await stat(carpeta).then((s) => s.isDirectory(), () => false))) throw new Negativa(`No existe la carpeta de datos ${carpeta}.`);
  const preparar = `Para prepararla, una sola vez:\n   cd "${carpeta}"\n   git init -b main\n   git remote add origin <url de un repositorio PRIVADO>\nVer «Guardar tus datos en git» en el README.`;
  const top = await git(carpeta, ['rev-parse', '--show-toplevel']);
  if (top.sinGit) throw new Negativa('No encontré git. Instálalo (https://git-scm.com) y vuelve a intentarlo.');
  if (!top.ok) throw new Negativa(`${carpeta} no tiene su propio repositorio git.\n${preparar}`);
  const [propia, raizDelRepo, delCodigo] = await Promise.all([comparable(carpeta), comparable(top.stdout), comparable(codigo)]);
  if (propia === delCodigo) throw new Negativa(`${carpeta} es la carpeta del código: aquí no se guardan datos.`);
  if (raizDelRepo !== propia) {
    throw new Negativa(`${carpeta} está dentro del repositorio ${top.stdout}, no tiene uno propio: guardar aquí subiría tus datos a ese repositorio.\n${preparar}`);
  }
  const [remoto, remotoCodigo] = await Promise.all([remotoDe(carpeta), remotoDe(codigo)]);
  if (remoto && remotoCodigo && remotoComparable(remoto) === remotoComparable(remotoCodigo)) {
    throw new Negativa(`El repositorio de ${carpeta} tiene el mismo remoto que el código (${remoto}): tus datos irían al repositorio del código. Usa un repositorio privado aparte.`);
  }
  return { carpeta, remoto };
}

// Guarda y sube. Devuelve { carpeta, archivos, commit, subido, remoto, error }; lanza Negativa si la carpeta no sirve.
export async function guardarDatos(carpeta, { mensaje, codigo = process.env.TELARANA_CODIGO || RAIZ, fecha = new Date() } = {}) {
  const revisada = await revisar(carpeta, codigo);
  carpeta = revisada.carpeta;
  // Primero todo, respetando el .gitignore; después sale del índice lo local que haya entrado (sin .gitignore, o porque
  // ya estaba en el repositorio). Excluirlo en el mismo `git add` falla si el .gitignore ya lo ignora.
  const preparadosAhora = async () => (await gitOk(carpeta, ['diff', '--cached', '--name-only', '-z'])).split('\0').filter(Boolean);
  await gitOk(carpeta, ['add', '-A']);
  const locales = (await preparadosAhora()).filter(esLocal);
  const yaGuardados = (await gitOk(carpeta, ['ls-files', '-z'])).split('\0').filter((f) => f && esLocal(f));
  const sacar = [...new Set([...locales, ...yaGuardados])];
  if (sacar.length) await gitOk(carpeta, ['rm', '-q', '-r', '--cached', '--ignore-unmatch', '--', ...sacar]);
  const preparados = await preparadosAhora();
  let commit = null;
  if (preparados.length) {
    const texto = mensaje?.trim() || `Guardar el vault: ${preparados.length} ${preparados.length === 1 ? 'archivo' : 'archivos'} (${fecha.toISOString().slice(0, 10)})`;
    await gitOk(carpeta, ['commit', '-q', '-m', texto]);
    commit = await gitOk(carpeta, ['rev-parse', '--short', 'HEAD']);
  }
  const resultado = { carpeta, archivos: preparados.length, commit, subido: false, remoto: revisada.remoto, error: null };
  if (!revisada.remoto) return resultado;
  const conRama = await git(carpeta, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  // Hay algo que subir si hubo commit, si la rama todavía no tiene su par en el remoto o si va adelante de él (una
  // subida anterior que falló).
  const pendientes = conRama.ok ? Number((await git(carpeta, ['rev-list', '--count', '@{u}..HEAD'])).stdout) || 0 : 1;
  if (!commit && !pendientes) return resultado;
  const subir = await git(carpeta, conRama.ok ? ['push', '-q'] : ['push', '-q', '-u', 'origin', 'HEAD']);
  if (subir.ok) resultado.subido = true;
  else resultado.error = subir.stderr || subir.stdout || 'git push falló';
  return resultado;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--mensaje');
  const mensaje = i >= 0 ? args[i + 1] : undefined;
  const sueltos = args.filter((a, j) => !a.startsWith('--') && !(i >= 0 && j === i + 1));
  const carpeta = sueltos[0] ?? process.env.TELARANA_DATOS ?? path.join(RAIZ, 'datos');
  try {
    const r = await guardarDatos(carpeta, { mensaje });
    if (r.commit) console.log(`Guardado: ${r.archivos} ${r.archivos === 1 ? 'archivo' : 'archivos'} en el commit ${r.commit}.`);
    else if (!r.error && !r.subido) console.log(`Nada que guardar: ${r.carpeta} no cambió${r.remoto ? ' y todo está subido' : ''}.`);
    if (!r.remoto) console.log('El repositorio de datos no tiene remoto (origin): quedó solo en este computador.');
    else if (r.subido) console.log(`Subido a ${r.remoto}.`);
    if (r.error) {
      console.error(`No se pudo subir a ${r.remoto}: ${r.error}`);
      console.error('El commit quedó guardado en este computador: corre de nuevo cuando haya conexión y se sube.');
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
