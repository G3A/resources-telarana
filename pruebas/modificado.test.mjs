// G-29 · Fecha de última modificación. Sobre carpetas temporales, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerRecurso } from '../servidor.mjs';
import { arrancar, ejemplo } from './ayuda.mjs';

async function con(fn) {
  const s = await arrancar(ejemplo());
  try { await fn(s); } finally { await s.terminar(); }
}
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const parchar = (s, id, cuerpo) => s.pedir(`/api/recursos/${id}`, { metodo: 'PATCH', cuerpo });
const modificadoDe = async (s, nombre) => leerRecurso(await s.leer(nombre)).campos.modificado;
const esperar = () => new Promise((r) => setTimeout(r, 5)); // para que dos fechas ISO seguidas no sean iguales

test('G-29.1 lo importado no tiene fecha de modificación: cuenta su fecha de origen', () => con(async (s) => {
  const r1 = (await s.pedir('/api/recursos/r1')).datos;
  assert.equal(r1.modificado, null);
  assert.equal(r1.fecha, '2026-11-01T10:00:00Z');
  assert.equal(await modificadoDe(s, 'c4 (1).md'), undefined, 'leerlo no escribe nada');
}));

test('G-29.1 crear y editar desde la aplicación registran la fecha de modificación', () => con(async (s) => {
  const antes = new Date().toISOString();
  const nota = (await post(s, '/api/recursos', { tipo: 'nota', titulo: 'Nota nueva', cuerpo: 'x' })).datos;
  assert.ok(nota.modificado >= antes, 'al crearla');
  const { datos } = await parchar(s, 'r1', { titulo: 'Otro título' });
  assert.ok(datos.modificado >= antes);
  assert.equal(await modificadoDe(s, 'c4 (1).md'), datos.modificado, 'queda en el archivo');
  await esperar();
  const segunda = (await parchar(s, 'r1', { cuerpo: 'Notas.' })).datos.modificado;
  assert.ok(segunda > datos.modificado, 'cada cambio la actualiza');
  assert.equal((await parchar(s, 'r1', { cuerpo: 'Notas.' })).datos.modificado, segunda, 'un guardado sin cambios no la toca');
}));

test('G-29.1 anidar, mover y relacionar marcan los recursos que cambian, y solo esos', () => con(async (s) => {
  await post(s, '/api/anidar', { ids: ['r1', 'r3'], padre: 'tema-c' });
  assert.ok(await modificadoDe(s, 'c4 (1).md'));
  assert.ok(await modificadoDe(s, 'suelto (3).md'));
  assert.equal(await modificadoDe(s, 'Pruebas.md'), undefined, 'el tema de destino no cambió');
  await post(s, '/api/relaciones', { de: 'r2', tipo: 'relacionado', a: 'r3' });
  assert.ok(await modificadoDe(s, 'puertos (2).md'), 'la relación se guarda en el origen');
}));

test('G-29.1 deshacer devuelve también la fecha de modificación que tenía', () => con(async (s) => {
  const primera = (await parchar(s, 'r1', { titulo: 'Uno' })).datos.modificado;
  await esperar();
  const { datos } = await parchar(s, 'r1', { titulo: 'Dos' });
  assert.ok(datos.modificado > primera);
  await post(s, '/api/deshacer', { id: datos.operacion });
  assert.equal(await modificadoDe(s, 'c4 (1).md'), primera);
  assert.equal((await s.pedir('/api/recursos/r1')).datos.modificado, primera);
}));
