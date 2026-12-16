// G-58 · Guardar la carpeta de datos en su propio repositorio git (ADR 0032). Todo en carpetas temporales: un repositorio
// de datos de prueba, un remoto «bare» de prueba y, para la guarda del repositorio del código, otro repositorio falso.
// Ninguna prueba toca datos/ ni el repositorio del proyecto.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile, access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carpetaDePrueba, md } from './ayuda.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const ejecutar = (programa, args, opciones = {}) => new Promise((resolver) => {
  execFile(programa, args, { ...opciones, env: { ...process.env, ...opciones.env } },
    (error, stdout, stderr) => resolver({ codigo: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout, stderr }));
});
const git = async (carpeta, ...args) => {
  const r = await ejecutar('git', ['-C', carpeta, ...args]);
  if (r.codigo) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const correr = (args, env) => ejecutar(process.execPath, [path.join(RAIZ, 'guardar-datos.mjs'), ...args], { cwd: RAIZ, env });
const existe = (ruta) => access(ruta).then(() => true, () => false);

const temporal = async (t, prefijo) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefijo));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
};

// Un repositorio git nuevo en «carpeta», con autor de prueba en su config local (como el del usuario: G3A, sin correo).
async function iniciarRepo(carpeta) {
  await git(carpeta, 'init', '-q', '-b', 'main');
  await git(carpeta, 'config', 'user.name', 'Prueba');
  await git(carpeta, 'config', 'user.email', '');
  await git(carpeta, 'config', 'core.autocrlf', 'false');
}

// Una carpeta de datos con su repositorio, un primer commit subido y un remoto bare de prueba.
async function preparar(t) {
  const datos = await carpetaDePrueba({ 'uno.md': md({ id: 'local-1-aaaaaa', tipo: 'nota', titulo: 'Uno', padres: [], metacampos: {} }, 'Hola') });
  t.after(() => rm(datos, { recursive: true, force: true }));
  const remoto = await temporal(t, 'telarana-remoto-');
  await git(remoto, 'init', '-q', '--bare', '-b', 'main');
  await iniciarRepo(datos);
  await git(datos, 'remote', 'add', 'origin', remoto);
  await git(datos, 'add', '-A');
  await git(datos, 'commit', '-q', '-m', 'Primera copia');
  await git(datos, 'push', '-q', '-u', 'origin', 'main');
  return { datos, remoto, env: { TELARANA_DATOS: datos } };
}

const commitsDe = async (repo) => Number(await git(repo, 'rev-list', '--count', 'main'));
const archivosDe = async (repo) => (await git(repo, 'ls-tree', '-r', '--name-only', 'main')).split('\n').filter(Boolean).sort();

test('con cambios, hace un commit con lo nuevo, lo cambiado y lo borrado, y lo sube (G-58.1)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  await writeFile(path.join(datos, 'recursos', 'dos.md'), md({ id: 'local-2-bbbbbb', tipo: 'nota', titulo: 'Dos', padres: [], metacampos: {} }, 'Nuevo'), 'utf8');
  await writeFile(path.join(datos, 'recursos', 'uno.md'), md({ id: 'local-1-aaaaaa', tipo: 'nota', titulo: 'Uno', padres: [], metacampos: {} }, 'Cambiado'), 'utf8');
  await writeFile(path.join(datos, 'imagenes', 'foto.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const r = await correr([], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stdout, /3 archivos/);
  assert.match(r.stdout, /[Ss]ubido/);
  assert.equal(await commitsDe(remoto), 2, 'el remoto tiene el commit nuevo');
  assert.deepEqual(await archivosDe(remoto), ['imagenes/foto.png', 'recursos/dos.md', 'recursos/uno.md']);
  assert.equal(await git(datos, 'status', '--porcelain'), '', 'no queda nada sin guardar');

  await rm(path.join(datos, 'recursos', 'dos.md'));
  const r2 = await correr([], env);
  assert.equal(r2.codigo, 0, r2.stderr);
  assert.deepEqual(await archivosDe(remoto), ['imagenes/foto.png', 'recursos/uno.md'], 'lo borrado también se guarda');
});

test('--mensaje pone el mensaje del commit (G-58.1)', async (t) => {
  const { datos, env } = await preparar(t);
  await writeFile(path.join(datos, 'recursos', 'dos.md'), 'x', 'utf8');
  const r = await correr(['--mensaje', 'Ordené los temas de Java'], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(await git(datos, 'log', '-1', '--format=%s'), 'Ordené los temas de Java');
});

test('el estado local de cada computador nunca entra, aunque falte el .gitignore (G-58.2)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  const locales = ['_semantica.json', '_ajustes.json', '_servidor.lock', '_operaciones/historial.json', 'entrada/pendiente.md', '_entrada-procesada/viejo.md', '_servidor.lock.123.tmp'];
  for (const f of locales) {
    await mkdir(path.dirname(path.join(datos, f)), { recursive: true });
    await writeFile(path.join(datos, f), '{}', 'utf8');
  }
  await writeFile(path.join(datos, 'recursos', 'dos.md'), 'x', 'utf8');
  const r = await correr([], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(await archivosDe(remoto), ['recursos/dos.md', 'recursos/uno.md']);
});

test('con el .gitignore del vault, que ya ignora esos archivos, también guarda (G-58.2)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  await writeFile(path.join(datos, '.gitignore'), '_semantica.json\nentrada/\n_operaciones/\n', 'utf8');
  await mkdir(path.join(datos, 'entrada'), { recursive: true });
  await writeFile(path.join(datos, 'entrada', 'pendiente.md'), 'x', 'utf8');
  await writeFile(path.join(datos, '_semantica.json'), '{}', 'utf8');
  await writeFile(path.join(datos, 'recursos', 'dos.md'), 'x', 'utf8');
  const r = await correr([], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(await archivosDe(remoto), ['.gitignore', 'recursos/dos.md', 'recursos/uno.md']);
});

test('un archivo local que ya estaba en el repositorio sale de él, sin borrarse del computador (G-58.2)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  await writeFile(path.join(datos, '_ajustes.json'), '{}', 'utf8');
  await git(datos, 'add', '_ajustes.json');
  await git(datos, 'commit', '-q', '-m', 'Por error');
  const r = await correr([], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(await archivosDe(remoto), ['recursos/uno.md']);
  assert.equal(await existe(path.join(datos, '_ajustes.json')), true);
});

test('sin cambios y con todo subido, no hace ningún commit (G-58.3)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  const r = await correr([], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stdout, /[Nn]ada que guardar/);
  assert.equal(await commitsDe(datos), 1);
  assert.equal(await commitsDe(remoto), 1);
});

test('una carpeta sin repositorio propio se rechaza sin crear uno y dice cómo prepararla (G-58.4)', async (t) => {
  const datos = await carpetaDePrueba({ 'uno.md': 'x' });
  t.after(() => rm(datos, { recursive: true, force: true }));
  // Si el temporal quedara dentro de algún repositorio, la prueba sería de G-58.5: se avisa en vez de pasar en falso.
  const dentro = await ejecutar('git', ['-C', datos, 'rev-parse', '--show-toplevel']);
  if (dentro.codigo === 0) return t.skip(`la carpeta temporal está dentro de ${dentro.stdout.trim()}`);
  const r = await correr([], { TELARANA_DATOS: datos });
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /no tiene su propio repositorio git/);
  assert.match(r.stderr, /git init/);
  assert.equal(await existe(path.join(datos, '.git')), false, 'no crea el repositorio por su cuenta');
});

test('una carpeta dentro de otro repositorio (como el vault de ejemplo) se rechaza sin commit en ese repositorio (G-58.5)', async (t) => {
  const codigo = await temporal(t, 'telarana-codigo-');
  await iniciarRepo(codigo);
  await writeFile(path.join(codigo, 'servidor.mjs'), '// código', 'utf8');
  await git(codigo, 'add', '-A');
  await git(codigo, 'commit', '-q', '-m', 'Código');
  const vault = path.join(codigo, 'ejemplos', 'vault');
  await mkdir(path.join(vault, 'recursos'), { recursive: true });
  await writeFile(path.join(vault, 'recursos', 'uno.md'), 'x', 'utf8');
  const r = await correr([vault], {});
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /está dentro del repositorio/);
  assert.equal(await commitsDe(codigo), 1, 'el repositorio que la contiene no recibe ningún commit');
  assert.equal(await git(codigo, 'diff', '--cached', '--name-only'), '', 'ni queda nada preparado en él');
});

test('una carpeta cuyo remoto es el del repositorio del código se rechaza (G-58.5)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  const codigo = await temporal(t, 'telarana-codigo-');
  await iniciarRepo(codigo);
  await git(codigo, 'remote', 'add', 'origin', `${remoto}${path.sep}`);
  await writeFile(path.join(datos, 'recursos', 'dos.md'), 'x', 'utf8');
  const r = await correr([], { ...env, TELARANA_CODIGO: codigo });
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /mismo remoto que el código/);
  assert.equal(await commitsDe(datos), 1);
});

test('si la subida falla, el commit queda en el computador y la corrida siguiente lo sube (G-58.6)', async (t) => {
  const { datos, remoto, env } = await preparar(t);
  const otroLado = `${remoto}-movido`;
  t.after(() => rm(otroLado, { recursive: true, force: true }));
  await writeFile(path.join(datos, 'recursos', 'dos.md'), 'x', 'utf8');
  await git(datos, 'remote', 'set-url', 'origin', otroLado); // un remoto que no existe: la subida falla
  const r = await correr([], env);
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /quedó guardado en este computador/);
  assert.equal(await commitsDe(datos), 2, 'el commit se hizo');
  assert.equal(await commitsDe(remoto), 1);

  await git(datos, 'remote', 'set-url', 'origin', remoto);
  const r2 = await correr([], env);
  assert.equal(r2.codigo, 0, r2.stderr);
  assert.match(r2.stdout, /[Ss]ubido/);
  assert.equal(await commitsDe(remoto), 2, 'la corrida siguiente sube el commit pendiente');
  assert.equal(await commitsDe(datos), 2, 'sin un commit vacío de más');
});

test('sin remoto, guarda el commit y avisa que no hay a dónde subirlo (G-58.6)', async (t) => {
  const { datos, env } = await preparar(t);
  await git(datos, 'remote', 'remove', 'origin');
  await writeFile(path.join(datos, 'recursos', 'dos.md'), 'x', 'utf8');
  const r = await correr([], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stdout, /no tiene remoto/);
  assert.equal(await commitsDe(datos), 2);
});
