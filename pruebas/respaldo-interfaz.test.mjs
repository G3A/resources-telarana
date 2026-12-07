// G-55 · Respaldo automático de lo que se cambia desde la interfaz (ADR 0031). Todo en carpetas temporales: el servidor
// arranca sobre una carpeta de prueba con su carpeta de respaldos temporal (ayuda.mjs), y el script de restaurar recibe
// TELARANA_DATOS y TELARANA_RESPALDOS en carpetas temporales.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, writeFile, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arrancar, ejemplo, PNG, PDF } from './ayuda.mjs';
import { respaldarInterfaz, huellaDe, maximoDelEntorno, MAXIMO_INTERFAZ, UN_DIA } from '../respaldo.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HORA = 60 * 60 * 1000;
const otros = { 'imagenes/aaaa.png': PNG, 'archivos/informe.pdf': PDF };

const deInterfaz = async (dir) => (await readdir(dir)).filter((n) => n.startsWith('interfaz-')).sort();
const operaciones = async (s) => (await s.pedir('/api/operaciones')).datos;
// Espera a que el servidor diga algo de su respaldo, sin tiempos fijos: «revisado» es la hora del reloj de la prueba.
async function hasta(condicion, ms = 5000) {
  const fin = Date.now() + ms;
  for (;;) {
    const x = await condicion();
    if (x) return x;
    if (Date.now() > fin) throw new Error('No pasó a tiempo.');
    await new Promise((r) => setTimeout(r, 20));
  }
}

// Un respaldo «viejo» de esa carpeta de datos, como lo deja el servidor: con su ficha.
async function respaldoViejo(base, nombre, { datos, fecha, huella = 'otra', hecho_por = 'interfaz' }) {
  const carpeta = path.join(base, nombre);
  await mkdir(path.join(carpeta, 'recursos'), { recursive: true });
  await writeFile(path.join(carpeta, 'recursos', 'viejo.md'), 'respaldo viejo');
  await writeFile(path.join(carpeta, '_respaldo.json'), JSON.stringify({ hecho_por, datos, fecha, huella, archivos: 1 }));
  return carpeta;
}

test('G-55.1 al arrancar sin respaldo previo copia recursos, imágenes y archivos antes de aceptar escrituras', async () => {
  const s = await arrancar(ejemplo(), { otros });
  try {
    const [carpeta] = await deInterfaz(s.respaldos);
    assert.match(carpeta, /^interfaz-\d{8}-\d{6}$/);
    const copia = path.join(s.respaldos, carpeta);
    for (const nombre of await s.listar('recursos')) assert.equal(await readFile(path.join(copia, 'recursos', nombre), 'utf8'), await s.leer(nombre), `${nombre} no quedó igual`);
    assert.deepEqual(await readFile(path.join(copia, 'imagenes', 'aaaa.png')), PNG);
    assert.deepEqual(await readFile(path.join(copia, 'archivos', 'informe.pdf')), PDF);
    const ficha = JSON.parse(await readFile(path.join(copia, '_respaldo.json'), 'utf8'));
    assert.equal(ficha.datos, path.resolve(s.datos));
    assert.equal(ficha.archivos, Object.keys(ejemplo()).length + 2);
    assert.equal(ficha.huella, await huellaDe(s.datos));
    assert.match(await readFile(path.join(copia, 'LEEME.txt'), 'utf8'), /--restaurar/);
    const { respaldo } = await operaciones(s);
    assert.equal(respaldo.ultimo.carpeta, copia);
    assert.equal(respaldo.error, null);
    // Lo que se escribe después no entra a la copia ya hecha.
    await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { titulo: 'Después del respaldo' } });
    assert.doesNotMatch(await readFile(path.join(copia, 'recursos', 'c4 (1).md'), 'utf8'), /Después del respaldo/);
  } finally { await s.terminar(); }
});

test('G-55.1 al arrancar copia solo si el último respaldo de la interfaz tiene más de un día', async () => {
  const s = await arrancar(ejemplo());
  try {
    assert.equal((await deInterfaz(s.respaldos)).length, 1, 'el primer arranque respalda');
    await s.reiniciar();
    assert.equal((await deInterfaz(s.respaldos)).length, 1, 'un respaldo de hace un rato alcanza');
    const manana = () => new Date(Date.now() + UN_DIA + HORA);
    await s.reiniciar({}, () => s.escribir('nuevo.md', '---\nid: "n1"\ntipo: "texto"\ntitulo: "Nuevo"\npadres: []\nmetacampos: {}\n---\n\nhola\n'));
    await s.reiniciar({ respaldo: { ahora: manana } });
    const lista = await deInterfaz(s.respaldos);
    assert.equal(lista.length, 2, 'con más de un día y un cambio, respalda otra vez');
    assert.ok((await readdir(path.join(s.respaldos, lista[1], 'recursos'))).includes('nuevo.md'));
  } finally { await s.terminar(); }
});

test('G-55.2 con el servidor abierto repite la copia una vez al día y solo si algo cambió', async () => {
  let reloj = new Date('2026-12-01T09:00:00');
  const s = await arrancar(ejemplo(), { respaldo: { ahora: () => reloj, cada: 25 } });
  try {
    assert.equal((await deInterfaz(s.respaldos)).length, 1);
    const revisadoA = async (fecha) => hasta(async () => (await operaciones(s)).respaldo.revisado === fecha.toISOString());

    // Pasaron 3 horas y algo cambió: todavía no toca.
    await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { titulo: 'Cambio de la mañana' } });
    reloj = new Date('2026-12-01T12:00:00');
    await revisadoA(reloj);
    assert.equal((await deInterfaz(s.respaldos)).length, 1, 'antes del día no copia');

    // Al día siguiente, con el cambio pendiente: copia.
    reloj = new Date('2026-12-02T10:00:00');
    await revisadoA(reloj);
    const lista = await deInterfaz(s.respaldos);
    assert.equal(lista.length, 2, 'pasado el día y con un cambio, copia');
    assert.equal(lista[1], 'interfaz-20261202-100000');
    assert.match(await readFile(path.join(s.respaldos, lista[1], 'recursos', 'c4 (1).md'), 'utf8'), /Cambio de la mañana/);

    // Otro día más sin cambios: no copia.
    reloj = new Date('2026-12-03T11:00:00');
    await revisadoA(reloj);
    assert.equal((await deInterfaz(s.respaldos)).length, 2, 'sin cambios no copia');
    assert.equal((await operaciones(s)).respaldo.ultimo.carpeta, path.join(s.respaldos, lista[1]));
  } finally { await s.terminar(); }
});

test('G-55.3 guarda los últimos 14 respaldos de la interfaz de esa carpeta y no toca los de los scripts ni los de otra carpeta', async () => {
  const s = await arrancar(ejemplo(), { respaldo: { ahora: () => new Date('2026-12-04T10:00:00') } });
  try {
    await s.cerrar();
    const datos = path.resolve(s.datos);
    for (let i = 1; i <= 15; i++) {
      const dia = String(i).padStart(2, '0');
      await respaldoViejo(s.respaldos, `interfaz-202611${dia}-090000`, { datos, fecha: new Date(`2026-11-${dia}T09:00:00`).toISOString() });
    }
    await respaldoViejo(s.respaldos, 'interfaz-20260101-090000', { datos: path.join(os.tmpdir(), 'otra-carpeta-de-datos'), fecha: '2026-01-01T09:00:00.000Z' });
    await mkdir(path.join(s.respaldos, 'interfaz-20250101-090000')); // sin ficha: hecha a mano, no se borra
    await mkdir(path.join(s.respaldos, 'unir-20250101-090000'));
    await mkdir(path.join(s.respaldos, 'clasificar-20250101-090000'));
    for (const n of await deInterfaz(s.respaldos)) if (n.startsWith('interfaz-20261204')) await rm(path.join(s.respaldos, n), { recursive: true });

    await s.reiniciar({ respaldo: { ahora: () => new Date('2026-12-04T10:00:00') } });
    const quedan = await readdir(s.respaldos);
    const mios = (await deInterfaz(s.respaldos)).filter((n) => n.startsWith('interfaz-2026') && !n.startsWith('interfaz-20260101'));
    assert.equal(mios.length, MAXIMO_INTERFAZ);
    assert.equal(mios[0], 'interfaz-20261103-090000', 'se borran los más viejos');
    assert.equal(mios.at(-1), 'interfaz-20261204-100000');
    for (const ajeno of ['interfaz-20260101-090000', 'interfaz-20250101-090000', 'unir-20250101-090000', 'clasificar-20250101-090000']) assert.ok(quedan.includes(ajeno), `${ajeno} no debió borrarse`);
  } finally { await s.terminar(); }
});

test('G-55.3 la cantidad se cambia con TELARANA_RESPALDOS_INTERFAZ', async (t) => {
  const antes = process.env.TELARANA_RESPALDOS_INTERFAZ;
  t.after(() => { if (antes === undefined) delete process.env.TELARANA_RESPALDOS_INTERFAZ; else process.env.TELARANA_RESPALDOS_INTERFAZ = antes; });
  delete process.env.TELARANA_RESPALDOS_INTERFAZ;
  assert.equal(maximoDelEntorno(), 14);
  process.env.TELARANA_RESPALDOS_INTERFAZ = '3';
  assert.equal(maximoDelEntorno(), 3);
  const avisos = [];
  process.env.TELARANA_RESPALDOS_INTERFAZ = 'cero';
  assert.equal(maximoDelEntorno((x) => avisos.push(x)), 14);
  assert.match(avisos[0], /no es un número entero/);

  process.env.TELARANA_RESPALDOS_INTERFAZ = '2';
  let reloj = new Date('2026-12-01T09:00:00');
  const s = await arrancar(ejemplo(), { respaldo: { ahora: () => reloj } });
  try {
    for (const dia of ['02', '03', '04']) {
      reloj = new Date(`2026-12-${dia}T09:00:00`);
      await s.reiniciar({ respaldo: { ahora: () => reloj } }, () => s.escribir(`dia-${dia}.md`, `---\nid: "d${dia}"\ntipo: "texto"\ntitulo: "Día ${dia}"\npadres: []\nmetacampos: {}\n---\n\n`));
    }
    assert.deepEqual(await deInterfaz(s.respaldos), ['interfaz-20261203-090000', 'interfaz-20261204-090000']);
  } finally { await s.terminar(); }
});

test('G-55.3 con TELARANA_RESPALDOS_INTERFAZ=0 no se respalda nada', async (t) => {
  const antes = process.env.TELARANA_RESPALDOS_INTERFAZ;
  t.after(() => { if (antes === undefined) delete process.env.TELARANA_RESPALDOS_INTERFAZ; else process.env.TELARANA_RESPALDOS_INTERFAZ = antes; });
  process.env.TELARANA_RESPALDOS_INTERFAZ = '0';
  assert.equal(maximoDelEntorno(), 0);
  const s = await arrancar(ejemplo(), { respaldo: { maximo: maximoDelEntorno() } });
  try {
    assert.deepEqual(await deInterfaz(s.respaldos), []);
    const { respaldo } = await operaciones(s);
    assert.equal(respaldo.apagado, true);
    assert.equal(respaldo.error, null);
  } finally { await s.terminar(); }
});

test('G-55.1 un respaldo con fecha futura (el reloj cambió) no impide los siguientes', async (t) => {
  const datos = await mkdtemp(path.join(os.tmpdir(), 'telarana-prueba-'));
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-'));
  t.after(() => Promise.all([rm(datos, { recursive: true, force: true }), rm(base, { recursive: true, force: true })]));
  await mkdir(path.join(datos, 'recursos'));
  await writeFile(path.join(datos, 'recursos', 'a.md'), 'a');
  await respaldoViejo(base, 'interfaz-20271201-090000', { datos: path.resolve(datos), fecha: '2027-12-01T09:00:00.000Z' });
  const r = await respaldarInterfaz(datos, { base, ahora: new Date('2026-12-01T09:00:00') });
  assert.equal(r.hecho, true);
});

test('G-55.3 solo cuenta y solo se borra lo que la interfaz respaldó: nombre exacto y ficha con hecho_por', async (t) => {
  const datos = await mkdtemp(path.join(os.tmpdir(), 'telarana-prueba-'));
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-'));
  t.after(() => Promise.all([rm(datos, { recursive: true, force: true }), rm(base, { recursive: true, force: true })]));
  await mkdir(path.join(datos, 'recursos'));
  await writeFile(path.join(datos, 'recursos', 'a.md'), 'a');
  const mios = path.resolve(datos);
  await respaldoViejo(base, 'interfaz-20261101-090000', { datos: mios, fecha: '2026-11-01T09:00:00.000Z', hecho_por: 'otro' });
  await respaldoViejo(base, 'interfaz-copia-a-mano', { datos: mios, fecha: '2026-11-02T09:00:00.000Z' });
  await respaldoViejo(base, 'interfaz-20261103-090000', { datos: mios, fecha: '2026-11-03T09:00:00.000Z' });
  const r = await respaldarInterfaz(datos, { base, ahora: new Date('2026-12-01T09:00:00'), maximo: 1 });
  assert.deepEqual(r.borrados, ['interfaz-20261103-090000']);
  assert.deepEqual(r.noBorrados, []);
  assert.deepEqual((await readdir(base)).sort(), ['interfaz-20261101-090000', 'interfaz-20261201-090000', 'interfaz-copia-a-mano']);
});

test('G-55.4 si la copia falla, lo dice en la consola y en la interfaz, y el servidor sigue funcionando', async (t) => {
  const errores = [];
  t.mock.method(console, 'error', (...x) => errores.push(x.join(' ')));
  const malos = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-malos-'));
  t.after(() => rm(malos, { recursive: true, force: true }));
  const noEsCarpeta = path.join(malos, 'soy-un-archivo');
  await writeFile(noEsCarpeta, 'aquí dentro no se puede crear una carpeta');
  let reloj = new Date('2026-12-01T09:00:00');
  const s = await arrancar(ejemplo(), { respaldo: { base: noEsCarpeta, ahora: () => reloj, cada: 25 } });
  try {
    assert.ok(errores.some((e) => /No se pudo hacer el respaldo automático en .*soy-un-archivo.*El servidor sigue funcionando/s.test(e)), errores.join('\n'));
    const { respaldo } = await operaciones(s);
    assert.match(respaldo.error.mensaje, /No se pudo hacer el respaldo automático/);
    assert.equal(respaldo.ultimo, null);
    // Con la página abierta, la falla llega también en cada consulta de cambios (G-55.4).
    assert.match((await s.pedir('/api/cambios?desde=0')).datos.respaldo.error.mensaje, /No se pudo hacer el respaldo automático/);
    const editado = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { titulo: 'Sigue funcionando' } });
    assert.equal(editado.estado, 200);
    assert.match(await s.leer('c4 (1).md'), /Sigue funcionando/);
    // Lo vuelve a intentar en la próxima revisión, sin esperar un día: no hay ningún respaldo bueno.
    reloj = new Date('2026-12-01T10:00:00');
    await hasta(async () => (await operaciones(s)).respaldo.error?.fecha === reloj.toISOString());
  } finally { await s.terminar(); }
});

test('G-55.4 una copia cortada a mitad (sin su ficha) no cuenta como el último respaldo ni se borra', async (t) => {
  const datos = await mkdtemp(path.join(os.tmpdir(), 'telarana-prueba-'));
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-'));
  t.after(() => Promise.all([rm(datos, { recursive: true, force: true }), rm(base, { recursive: true, force: true })]));
  await mkdir(path.join(datos, 'recursos'));
  await writeFile(path.join(datos, 'recursos', 'a.md'), 'a');
  const ahora = new Date('2026-12-01T09:00:00');
  // Una copia de hace una hora que se cortó antes de escribir la ficha: no reemplaza a un respaldo bueno.
  const cortada = path.join(base, 'interfaz-20261201-080000');
  await mkdir(path.join(cortada, 'recursos'), { recursive: true });
  const r = await respaldarInterfaz(datos, { base, ahora, maximo: 1 });
  assert.equal(r.hecho, true, 'sin ficha, la copia cortada no cuenta: se respalda');
  assert.deepEqual(r.borrados, []);
  assert.deepEqual((await readdir(base)).sort(), ['interfaz-20261201-080000', 'interfaz-20261201-090000']);
  const r2 = await respaldarInterfaz(datos, { base, ahora: new Date(ahora.getTime() + HORA) });
  assert.equal(r2.motivo, 'reciente');
  assert.equal(r2.ultimo.carpeta, r.carpeta);
});

test('G-55.1 una carpeta de datos nueva, sin nada todavía, no deja un respaldo vacío', async (t) => {
  const datos = await mkdtemp(path.join(os.tmpdir(), 'telarana-prueba-'));
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-'));
  t.after(() => Promise.all([rm(datos, { recursive: true, force: true }), rm(base, { recursive: true, force: true })]));
  assert.equal((await respaldarInterfaz(datos, { base })).motivo, 'vacía');
  assert.deepEqual(await readdir(base), []);
  await mkdir(path.join(datos, 'recursos'));
  await writeFile(path.join(datos, 'recursos', 'a.md'), 'a');
  assert.equal((await respaldarInterfaz(datos, { base })).hecho, true);
});

function restaurarCon(args, env) {
  return new Promise((resolver) => {
    execFile(process.execPath, [path.join(RAIZ, 'respaldo.mjs'), ...args], { cwd: RAIZ, env: { ...process.env, ...env } },
      (error, stdout, stderr) => resolver({ codigo: error ? error.code ?? 1 : 0, stdout, stderr }));
  });
}

test('G-55.5 node respaldo.mjs --restaurar copia un respaldo a otra carpeta para revisarlo, sin pisar los datos', async (t) => {
  const s = await arrancar(ejemplo(), { otros });
  const revisar = await mkdtemp(path.join(os.tmpdir(), 'telarana-revisar-'));
  t.after(async () => { await s.terminar(); await rm(revisar, { recursive: true, force: true }); });
  const [nombre] = await deInterfaz(s.respaldos);
  const env = { TELARANA_DATOS: s.datos, TELARANA_RESPALDOS: s.respaldos };
  await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { titulo: 'Cambio posterior' } });

  // Por su nombre dentro de la carpeta de respaldos.
  const destino = path.join(revisar, 'copia');
  const r = await restaurarCon(['--restaurar', nombre, '--en', destino], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stdout, /Restaurado: 9 archivos/);
  assert.deepEqual((await readdir(destino)).sort(), ['archivos', 'imagenes', 'recursos']);
  assert.doesNotMatch(await readFile(path.join(destino, 'recursos', 'c4 (1).md'), 'utf8'), /Cambio posterior/);
  assert.match(await s.leer('c4 (1).md'), /Cambio posterior/, 'los datos siguen como estaban');

  // Nunca sobre la carpeta de datos, ni dentro de ella, ni sobre una carpeta con archivos.
  for (const malo of [s.datos, path.join(s.datos, 'recursos'), destino]) {
    const x = await restaurarCon(['--restaurar', path.join(s.respaldos, nombre), '--en', malo], env);
    assert.notEqual(x.codigo, 0, `debió negarse a restaurar en ${malo}`);
    assert.match(x.stderr, /No se restaura en/);
  }
  assert.match(await s.leer('c4 (1).md'), /Cambio posterior/);
  const sinRespaldo = await restaurarCon(['--restaurar', 'no-existe', '--en', path.join(revisar, 'otra')], env);
  assert.notEqual(sinRespaldo.codigo, 0);
  assert.match(sinRespaldo.stderr, /no es un respaldo/);
  const sinDestino = await restaurarCon(['--restaurar', nombre], env);
  assert.match(sinDestino.stderr, /Uso: node respaldo.mjs --restaurar/);

  // Un enlace (junction en Windows) que lleva a la carpeta de datos tampoco pasa el control.
  const enlace = path.join(revisar, 'enlace-a-los-datos');
  await symlink(path.resolve(s.datos), enlace, 'junction');
  const porEnlace = await restaurarCon(['--restaurar', nombre, '--en', path.join(enlace, 'revision')], env);
  assert.notEqual(porEnlace.codigo, 0, 'debió negarse a restaurar a través del enlace');
  assert.match(porEnlace.stderr, /pisaría la carpeta de datos/);
  assert.deepEqual((await readdir(s.datos)).includes('revision'), false);
});
