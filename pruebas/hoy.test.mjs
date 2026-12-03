// G-31 · Repaso periódico y vista «Hoy» (ADR 0019). Las reglas con un día fijo; el servidor, sobre carpetas temporales.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerRecurso } from '../servidor.mjs';
import { revisionesVencidas, seleccionSinTocar, fechaLocal } from '../web/hoy.js';
import { arrancar, ejemplo } from './ayuda.mjs';

const R = (id, extra = {}) => ({ id, tipo: 'link', titulo: id, fecha: '2026-01-01T10:00:00Z', modificado: null, revisar: null, archivado: null, ...extra });

// ---------- Reglas ----------

test('G-31.1 una revisión aparece el día que vence y después, no antes', () => {
  const recursos = [R('a', { revisar: '2026-12-02' }), R('b', { revisar: '2026-11-20' }), R('c', { revisar: '2026-12-03' }), R('d')];
  assert.deepEqual(revisionesVencidas(recursos, '2026-12-02').map((r) => r.id), ['b', 'a'], 'la más atrasada primero');
  assert.deepEqual(revisionesVencidas(recursos, '2026-12-01').map((r) => r.id), ['b']);
  assert.deepEqual(revisionesVencidas(recursos, '2026-12-03').map((r) => r.id), ['b', 'a', 'c']);
});

test('G-31.2 la selección toma lo que lleva más de 90 días sin tocar, sin temas, etapas ni archivados', () => {
  const recursos = [
    R('viejo-1'), R('viejo-2'), R('viejo-3'),
    R('reciente', { modificado: '2026-11-30T10:00:00Z' }),
    R('tocado-hace-91', { fecha: '2025-01-01T00:00:00Z', modificado: '2026-09-01T00:00:00Z' }),
    R('tema-viejo', { tipo: 'tema' }), R('opcion-vieja', { tipo: 'opcion' }), R('consecuencia-vieja', { tipo: 'consecuencia' }),
    R('archivado', { archivado: '2026-11-01T00:00:00Z' }),
  ];
  const { total, elegidos } = seleccionSinTocar(recursos, '2026-12-02');
  assert.equal(total, 4);
  assert.deepEqual(elegidos.map((r) => r.id).sort(), ['tocado-hace-91', 'viejo-1', 'viejo-2', 'viejo-3']);
});

test('G-31.2 la selección es de 5, la misma durante el día y distinta otro día', () => {
  const recursos = Array.from({ length: 40 }, (_, i) => R(`r${i}`));
  const hoy = seleccionSinTocar(recursos, '2026-12-02');
  assert.equal(hoy.total, 40);
  assert.equal(hoy.elegidos.length, 5);
  assert.deepEqual(seleccionSinTocar([...recursos].reverse(), '2026-12-02').elegidos.map((r) => r.id), hoy.elegidos.map((r) => r.id), 'no depende del orden de entrada');
  assert.notDeepEqual(seleccionSinTocar(recursos, '2026-12-03').elegidos.map((r) => r.id), hoy.elegidos.map((r) => r.id));
  assert.match(fechaLocal(), /^\d{4}-\d{2}-\d{2}$/);
});

// ---------- Servidor ----------

async function con(fn) {
  const s = await arrancar(ejemplo());
  try { await fn(s); } finally { await s.terminar(); }
}
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const parchar = (s, id, cuerpo) => s.pedir(`/api/recursos/${id}`, { metodo: 'PATCH', cuerpo });
const campos = async (s, nombre) => leerRecurso(await s.leer(nombre)).campos;

test('G-31.1 la fecha de revisión se pone, se valida y se quita desde la edición', async () => con(async (s) => {
  const { datos } = await parchar(s, 'r1', { revisar: '2026-12-15' });
  assert.equal(datos.revisar, '2026-12-15');
  assert.equal((await campos(s, 'c4 (1).md')).revisar, '2026-12-15');
  for (const malo of ['15/12/2026', '2026-02-30', 'mañana', 5]) assert.equal((await parchar(s, 'r1', { revisar: malo })).estado, 400, String(malo));
  assert.equal((await parchar(s, 'r1', { revisar: '' })).datos.revisar, null);
  assert.equal((await campos(s, 'c4 (1).md')).revisar, undefined);
}));

test('G-31.3 «Sigue vigente» queda registrado y saca al recurso de «sin tocar»', async () => con(async (s) => {
  assert.equal((await s.pedir('/api/recursos/r1')).datos.modificado, null);
  const { estado, datos } = await post(s, '/api/repaso', { id: 'r1', accion: 'vigente' });
  assert.equal(estado, 200);
  assert.ok(datos.modificado, 'lo guardó: ya no está sin tocar');
  assert.deepEqual(datos.repasos.map((x) => x.accion), ['vigente']);
  assert.deepEqual((await campos(s, 'c4 (1).md')).repasos.map((x) => x.accion), ['vigente']);
  assert.equal(seleccionSinTocar([datos], fechaLocal()).total, 0);
  assert.equal((await (await s.pedir('/api/operaciones')).datos).operaciones[0].descripcion, 'Marcar como vigente «Guía del modelo C4»');
}));

test('G-31.3 «Archivar» marca el recurso, lo registra, y se deshace o se desarchiva', async () => con(async (s) => {
  const original = await s.leer('c4 (1).md');
  const { datos } = await post(s, '/api/repaso', { id: 'r1', accion: 'archivado' });
  assert.ok(datos.archivado);
  assert.equal(seleccionSinTocar([{ ...datos, modificado: null }], fechaLocal()).total, 0, 'lo archivado no se repasa');
  assert.equal((await post(s, '/api/repaso', { id: 'r1', accion: 'archivado' })).estado, 409, 'no se archiva dos veces');
  assert.equal((await post(s, '/api/deshacer', { id: datos.operacion })).estado, 200);
  assert.equal(await s.leer('c4 (1).md'), original, 'deshacer lo deja como estaba, sin el registro');
  await post(s, '/api/repaso', { id: 'r1', accion: 'archivado' });
  const desarchivado = (await post(s, '/api/repaso', { id: 'r1', accion: 'desarchivado' })).datos;
  assert.equal(desarchivado.archivado, null);
  assert.deepEqual(desarchivado.repasos.map((x) => x.accion), ['archivado', 'desarchivado'], 'las dos acciones quedan registradas');
}));

test('G-31.1 «Revisada» quita la fecha de revisión y anota cuál era', async () => con(async (s) => {
  assert.equal((await post(s, '/api/repaso', { id: 'r1', accion: 'revisado' })).estado, 409, 'sin fecha no hay qué revisar');
  await parchar(s, 'r1', { revisar: '2026-12-01' });
  const { datos } = await post(s, '/api/repaso', { id: 'r1', accion: 'revisado' });
  assert.equal(datos.revisar, null);
  assert.equal(datos.repasos[0].accion, 'revisado');
  assert.equal(datos.repasos[0].revisar, '2026-12-01');
}));

test('el repaso valida la acción, el recurso y la cabecera propia', async () => con(async (s) => {
  assert.equal((await post(s, '/api/repaso', { id: 'r1', accion: 'borrar' })).estado, 400);
  assert.equal((await post(s, '/api/repaso', { id: 'no-existe', accion: 'vigente' })).estado, 404);
  assert.equal((await s.pedir('/api/repaso', { metodo: 'POST', cuerpo: { id: 'r1', accion: 'vigente' }, cabeceras: { 'X-Telarana': '0' } })).estado, 403);
}));
