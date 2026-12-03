// G-24 · Ver los cambios hechos por fuera sin «Recargar datos». Sobre carpetas temporales, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { unlink, rename } from 'node:fs/promises';
import path from 'node:path';
import { leerRecurso } from '../servidor.mjs';
import { arrancar, ejemplo, md } from './ayuda.mjs';

async function con(fn) {
  const s = await arrancar(ejemplo());
  try { await fn(s); } finally { await s.terminar(); }
}
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const parchar = (s, id, cuerpo) => s.pedir(`/api/recursos/${id}`, { metodo: 'PATCH', cuerpo });
const version = async (s) => (await s.pedir('/api/cambios')).datos.version;
const cambiosDesde = async (s, v) => (await s.pedir(`/api/cambios?desde=${v}`)).datos;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// Pregunta cada 50 ms hasta que se cumple; el criterio pide menos de 3 s.
async function hasta(fn, ms = 3000) {
  const fin = Date.now() + ms;
  for (;;) {
    const x = await fn();
    if (x) return x;
    if (Date.now() > fin) return x;
    await pausa(50);
  }
}

// Como lo haría otro editor: cambia el texto del archivo tal cual, sin pasar por la aplicación.
async function editarPorFuera(s, nombre, cambiar) {
  await s.escribir(nombre, cambiar(await s.leer(nombre)));
}

test('G-24.1 un .md editado con otro programa se ve en menos de 3 s, en la lista y en el detalle', () => con(async (s) => {
  const v = await version(s);
  assert.equal(typeof v, 'number');
  assert.equal((await s.pedir('/api/cambios')).datos.vigila, true, 'el servidor dice que está vigilando');
  const antes = Date.now();
  await editarPorFuera(s, 'c4 (1).md', (t) => t.replace('Mi nota sobre C4.', 'Nota cambiada en otro editor.').replace('"Guía del modelo C4"', '"Guía C4 editada"'));
  const c = await hasta(async () => { const x = await cambiosDesde(s, v); return x.cambiados?.length ? x : null; });
  assert.ok(c, 'el cambio llegó');
  assert.ok(Date.now() - antes < 3000, `tardó ${Date.now() - antes} ms`);
  assert.deepEqual(c.cambiados, ['r1']);
  assert.deepEqual(c.eliminados, []);
  assert.ok(c.version > v);
  const detalle = (await s.pedir('/api/recursos/r1')).datos;
  assert.equal(detalle.cuerpo.trim(), 'Nota cambiada en otro editor.');
  assert.equal(detalle.porFuera, c.version, 'el detalle dice en qué versión cambió por fuera');
  const enLista = (await s.pedir('/api/recursos')).datos.find((r) => r.id === 'r1');
  assert.equal(enLista.titulo, 'Guía C4 editada');
  assert.deepEqual((await cambiosDesde(s, c.version)).cambiados, [], 'desde la versión nueva no hay nada más');
}));

test('G-24.1 un archivo creado, renombrado o borrado por fuera también se ve', () => con(async (s) => {
  const v = await version(s);
  await s.escribir('nuevo.md', md({ id: 'n1', tipo: 'texto', titulo: 'Creado por fuera', padres: [], metacampos: {} }, 'Hola.'));
  assert.ok(await hasta(async () => (await s.pedir('/api/recursos')).datos.some((r) => r.id === 'n1')), 'aparece el nuevo');
  const dir = path.join(s.datos, 'recursos');
  await rename(path.join(dir, 'nuevo.md'), path.join(dir, 'renombrado.md'));
  assert.ok(await hasta(async () => (await s.pedir('/api/recursos/n1')).datos?.archivoMd === 'renombrado.md'), 'sigue con su id y el nombre nuevo');
  const v2 = (await cambiosDesde(s, v)).version;
  await unlink(path.join(dir, 'suelto (3).md'));
  const c = await hasta(async () => { const x = await cambiosDesde(s, v2); return x.eliminados?.length ? x : null; });
  assert.deepEqual(c?.eliminados, ['r3']);
  assert.equal((await s.pedir('/api/recursos/r3')).estado, 404);
}));

test('G-24.1 un archivo con id repetido o sin id no entra, igual que al cargar', () => con(async (s) => {
  const v = await version(s);
  await s.escribir('copia.md', md({ id: 'r1', tipo: 'texto', titulo: 'Copia con el mismo id', padres: [], metacampos: {} }));
  await s.escribir('sin-id.md', '---\ntitulo: "Sin id"\n---\n\nNada.\n');
  await s.escribir('marca.md', md({ id: 'marca', tipo: 'texto', titulo: 'Marca', padres: [], metacampos: {} }));
  assert.ok(await hasta(async () => (await s.pedir('/api/recursos/marca')).estado === 200), 'los vigilados ya se leyeron');
  assert.equal((await s.pedir('/api/recursos/r1')).datos.titulo, 'Guía del modelo C4', 'gana el que ya estaba');
  assert.deepEqual((await cambiosDesde(s, v)).cambiados, ['marca']);
}));

test('G-24 lo que escribe la propia aplicación no cuenta como cambio por fuera', () => con(async (s) => {
  const v = await version(s);
  await parchar(s, 'r1', { titulo: 'Otro', cuerpo: 'Notas nuevas.' });
  await post(s, '/api/anidar', { ids: ['r3'], padre: 'tema-c' });
  const nota = (await post(s, '/api/recursos', { tipo: 'nota', titulo: 'Nota', cuerpo: 'x' })).datos;
  const { lote } = (await post(s, '/api/eliminar', { ids: [nota.id] })).datos;
  await post(s, '/api/deshacer', { id: lote });
  await post(s, '/api/relaciones', { de: 'r2', tipo: 'relacionado', a: 'r3' });
  await pausa(600); // más que la espera del vigilante: si algo se fuera a anotar, ya estaría
  const c = await cambiosDesde(s, v);
  assert.deepEqual([c.cambiados, c.eliminados], [[], []]);
  assert.equal(c.version, v);
}));

test('G-24.2 guardar las notas sobre un cambio externo se rechaza con el texto nuevo, sin pisarlo', () => con(async (s) => {
  const abierto = (await s.pedir('/api/recursos/r1')).datos; // la página abre el editor con esta versión
  assert.equal(abierto.porFuera, 0);
  await editarPorFuera(s, 'c4 (1).md', (t) => t.replace('Mi nota sobre C4.', 'Lo escribió otro programa.'));
  // Sin esperar al vigilante: el guardado lee antes el archivo.
  const r = await parchar(s, 'r1', { cuerpo: 'Lo que escribí en la aplicación.', porFuera: abierto.porFuera });
  assert.equal(r.estado, 409);
  assert.equal(r.datos.conflicto, 'por_fuera');
  assert.match(r.datos.error, /cambió por fuera/);
  assert.equal(r.datos.cuerpo.trim(), 'Lo escribió otro programa.');
  assert.ok(r.datos.porFuera > 0);
  assert.match(await s.leer('c4 (1).md'), /Lo escribió otro programa\./, 'el archivo quedó como lo dejó el otro programa');
  // Con la versión que trajo el rechazo, el usuario decide guardar lo suyo.
  const bien = await parchar(s, 'r1', { cuerpo: 'Lo que escribí en la aplicación.', porFuera: r.datos.porFuera });
  assert.equal(bien.estado, 200);
  assert.match(await s.leer('c4 (1).md'), /Lo que escribí en la aplicación\./);
}));

test('G-24.2 cambiar otro campo después de un cambio externo conserva lo que escribió el otro programa', () => con(async (s) => {
  await editarPorFuera(s, 'c4 (1).md', (t) => t.replace('Mi nota sobre C4.', 'Nota de otro editor.'));
  const r = await parchar(s, 'r1', { titulo: 'Título desde la aplicación' });
  assert.equal(r.estado, 200);
  const archivo = leerRecurso(await s.leer('c4 (1).md'));
  assert.equal(archivo.campos.titulo, 'Título desde la aplicación');
  assert.equal(archivo.cuerpo.trim(), 'Nota de otro editor.');
}));

test('G-24.2 una operación que alcanza a ver un cambio externo sin leer no lo pisa', () => con(async (s) => {
  await editarPorFuera(s, 'suelto (3).md', (t) => t.replace('Algo que escribí.', 'Editado por fuera justo antes.'));
  const r = await post(s, '/api/anidar', { ids: ['r3'], padre: 'tema-c' });
  // Según quién llegue primero, el vigilante ya lo leyó (y anidar sigue) o anidar lo encuentra sin leer y se rechaza.
  assert.ok([200, 409].includes(r.estado), `estado ${r.estado}`);
  if (r.estado === 409) assert.equal(r.datos.conflicto, 'por_fuera');
  assert.match(await s.leer('suelto (3).md'), /Editado por fuera justo antes\./, 'el texto externo sigue en el archivo');
  if (r.estado === 200) assert.deepEqual(leerRecurso(await s.leer('suelto (3).md')).campos.padres, ['tema-c']);
}));

test('G-24.3 «Recargar datos» sigue funcionando y una página de antes del reinicio pide todo', () => con(async (s) => {
  const v = await version(s);
  const r = await post(s, '/api/recargar', {});
  assert.equal(r.estado, 200);
  assert.equal(r.datos.recursos, 7);
  assert.equal((await cambiosDesde(s, v - 1)).todo, true, 'una versión anterior al arranque no se puede detallar');
  assert.equal((await cambiosDesde(s, v)).todo, undefined);
  await pausa(5);
  await s.reiniciar();
  assert.equal((await cambiosDesde(s, v)).todo, true, 'después de reiniciar, la página vuelve a cargar todo');
}));

// G-33 · Lo que la página necesita para no perder las notas: un rechazo con motivo y sin escribir nada.
test('G-33 unas notas de más de 2 MB se rechazan con el motivo y el archivo no cambia', () => con(async (s) => {
  const antes = await s.leer('c4 (1).md');
  const r = await parchar(s, 'r1', { cuerpo: 'x'.repeat(2_100_000) });
  assert.equal(r.estado, 413);
  assert.match(r.datos.error, /2 MB/);
  assert.equal(await s.leer('c4 (1).md'), antes);
}));
