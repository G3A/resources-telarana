// G-32 · Restaurar un tema con lo que tenía anidado. Sobre carpetas temporales, nunca sobre datos/.
// En ejemplo(): «Arquitectura» (tema-a) contiene a «Hexagonal» (tema-b) y a r1; r2 cuelga de tema-b y de «Pruebas» (tema-c).

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerRecurso } from '../servidor.mjs';
import { arrancar, ejemplo } from './ayuda.mjs';

async function con(fn) {
  const s = await arrancar(ejemplo());
  try { await fn(s); } finally { await s.terminar(); }
}
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const padresDe = async (s, id) => (await s.pedir(`/api/recursos/${id}`)).datos.padres;
const restaurar = (s, archivo) => post(s, '/api/papelera/restaurar', { archivos: [archivo] });

test('G-32.1 al restaurar un tema, lo que colgaba de él vuelve a colgar de él', () => con(async (s) => {
  assert.equal((await post(s, '/api/eliminar', { ids: ['tema-a'], hijos: 'bandeja' })).estado, 200);
  assert.deepEqual(await padresDe(s, 'r1'), []);
  assert.deepEqual(await padresDe(s, 'tema-b'), []);
  const entrada = (await s.pedir('/api/papelera/Arquitectura.md')).datos;
  assert.deepEqual(entrada.contenia.sort(), ['r1', 'tema-b'], 'la papelera dice qué volverá a colgar de él');
  const r = await restaurar(s, 'Arquitectura.md');
  assert.equal(r.estado, 200);
  assert.equal(r.datos.reanidados, 2);
  assert.deepEqual(await padresDe(s, 'r1'), ['tema-a']);
  assert.deepEqual(await padresDe(s, 'tema-b'), ['tema-a']);
  assert.equal('contenia' in leerRecurso(await s.leer('Arquitectura.md')).campos, false, 'la anotación no vuelve con el tema');
}));

test('G-32.1 lo que subió al padre del eliminado vuelve a sus padres de antes', () => con(async (s) => {
  await post(s, '/api/eliminar', { ids: ['tema-b'], hijos: 'subir' });
  assert.deepEqual((await padresDe(s, 'r2')).sort(), ['tema-a', 'tema-c'], 'subió a Arquitectura');
  await restaurar(s, 'Hexagonal.md');
  assert.deepEqual(await padresDe(s, 'r2'), ['tema-b', 'tema-c'], 'sin el padre que le puso la eliminación');
}));

test('G-32.2 si mientras tanto se movió a otro tema, se agrega el restaurado sin quitar el nuevo', () => con(async (s) => {
  await post(s, '/api/eliminar', { ids: ['tema-b'], hijos: 'bandeja' });
  assert.deepEqual(await padresDe(s, 'r2'), ['tema-c']);
  await post(s, '/api/anidar', { ids: ['r2'], padre: 'tema-a' });
  await restaurar(s, 'Hexagonal.md');
  assert.deepEqual(await padresDe(s, 'r2'), ['tema-c', 'tema-a', 'tema-b']);
}));

test('G-32 lo que ya no existe se ignora y la restauración sigue', () => con(async (s) => {
  await post(s, '/api/eliminar', { ids: ['tema-a'], hijos: 'bandeja' });
  await post(s, '/api/eliminar', { ids: ['r1'] });
  const r = await restaurar(s, 'Arquitectura.md');
  assert.equal(r.estado, 200);
  assert.equal(r.datos.reanidados, 1, 'solo Hexagonal');
  assert.equal((await s.pedir('/api/recursos/r1')).estado, 404);
}));

test('G-32 un anidado que se eliminó después y se restaura junto con el tema también vuelve a colgar de él', () => con(async (s) => {
  await post(s, '/api/eliminar', { ids: ['tema-a'], hijos: 'bandeja' });
  await post(s, '/api/eliminar', { ids: ['r1'] }); // al eliminarlo estaba en la Bandeja
  const r = await post(s, '/api/papelera/restaurar', { archivos: ['Arquitectura.md', 'c4 (1).md'] });
  assert.equal(r.estado, 200);
  assert.equal(r.datos.reanidados, 2);
  assert.deepEqual(await padresDe(s, 'r1'), ['tema-a']);
  assert.deepEqual(await padresDe(s, 'tema-b'), ['tema-a']);
}));

test('G-32 deshacer la restauración deja todo como estaba antes de restaurar', () => con(async (s) => {
  await post(s, '/api/eliminar', { ids: ['tema-a'], hijos: 'bandeja' });
  await restaurar(s, 'Arquitectura.md');
  const { operaciones } = (await s.pedir('/api/operaciones')).datos;
  const ultima = operaciones.find((o) => o.tipo === 'restaurar');
  assert.equal((await post(s, '/api/deshacer', { id: ultima.id })).estado, 200);
  assert.deepEqual(await padresDe(s, 'r1'), []);
  assert.deepEqual(await padresDe(s, 'tema-b'), []);
  assert.equal((await s.pedir('/api/recursos/tema-a')).estado, 404);
  assert.ok((await s.listar('_papelera')).includes('Arquitectura.md'), 'el tema volvió a la papelera, con su anotación');
  assert.deepEqual((await s.pedir('/api/papelera/Arquitectura.md')).datos.contenia.sort(), ['r1', 'tema-b']);
}));

test('G-32 también al restaurar el tema que se unió con otro', () => con(async (s) => {
  await post(s, '/api/unir', { origen: 'tema-b', destino: 'tema-c' });
  assert.deepEqual(await padresDe(s, 'r2'), ['tema-c']);
  await restaurar(s, 'Hexagonal.md');
  assert.deepEqual(await padresDe(s, 'r2'), ['tema-b', 'tema-c']);
}));

test('G-32 no se forma un ciclo si el anidado pasó a estar encima del tema restaurado', () => con(async (s) => {
  await post(s, '/api/eliminar', { ids: ['tema-b'], hijos: 'bandeja' });
  await post(s, '/api/anidar', { ids: ['tema-a'], padre: 'r2' }); // ahora Arquitectura cuelga de r2
  const r = await restaurar(s, 'Hexagonal.md'); // Hexagonal cuelga de Arquitectura: r2 → Hexagonal cerraría el círculo
  assert.equal(r.estado, 200);
  assert.equal(r.datos.reanidados, 0);
  assert.deepEqual(await padresDe(s, 'r2'), ['tema-c']);
  assert.deepEqual(await padresDe(s, 'tema-b'), ['tema-a']);
}));
