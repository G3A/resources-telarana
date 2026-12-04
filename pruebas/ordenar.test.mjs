// G-26 · Ordenar la Bandeja de a un recurso. La ronda es web/ordenar.js, sin DOM: no necesita servidor.

import test from 'node:test';
import assert from 'node:assert/strict';
import { iniciarOrden, actualDeOrden, saltarEnOrden, terminarOrden, cuentasDeOrden, resumenDeOrden, textoDeOrden, ordenDeTexto } from '../web/ordenar.js';

const enBandeja = (r) => r.padres.length === 0 && r.tipo !== 'tema' && r.tipo !== 'decision';
const bandeja = (...ids) => new Map(ids.map((id) => [id, { id, tipo: 'link', titulo: id, padres: [] }]));
const ponerTema = (porId, id) => porId.set(id, { ...porId.get(id), padres: ['t'] });

test('G-26.1 la ronda empieza por el primero de la Bandeja', () => {
  const porId = bandeja('a', 'b', 'c');
  const o = iniciarOrden(['a', 'b', 'c', 'a']);
  assert.deepEqual(o.cola, ['a', 'b', 'c'], 'sin repetidos');
  assert.equal(actualDeOrden(o, porId, enBandeja).id, 'a');
  assert.equal(actualDeOrden(o, porId, enBandeja).id, 'a', 'mirar no avanza');
});

test('G-26.2 asignar tema, eliminar o saltar pasan al siguiente', () => {
  const porId = bandeja('a', 'b', 'c', 'd');
  const o = iniciarOrden(['a', 'b', 'c', 'd']);
  ponerTema(porId, 'a'); // «Poner aquí»
  assert.equal(actualDeOrden(o, porId, enBandeja).id, 'b');
  porId.delete('b'); // eliminado
  assert.equal(actualDeOrden(o, porId, enBandeja).id, 'c');
  saltarEnOrden(o);
  assert.equal(actualDeOrden(o, porId, enBandeja).id, 'd');
  assert.deepEqual([o.ordenados, o.eliminados, o.saltados], [['a'], ['b'], ['c']]);
});

test('G-26.2 lo que salió de la Bandeja por otro camino se cuenta y no se muestra', () => {
  const porId = bandeja('a', 'b', 'c');
  const o = iniciarOrden(['a', 'b', 'c']);
  ponerTema(porId, 'b'); // por ejemplo, editado por fuera (G-24) mientras se veía «a»
  saltarEnOrden(o);
  assert.equal(actualDeOrden(o, porId, enBandeja).id, 'c');
  assert.deepEqual(o.ordenados, ['b']);
});

test('G-26.3 al final se dice cuántos se ordenaron y cuántos se saltaron', () => {
  const porId = bandeja('a', 'b', 'c', 'd');
  const o = iniciarOrden(['a', 'b', 'c', 'd']);
  ponerTema(porId, 'a'); actualDeOrden(o, porId, enBandeja);
  ponerTema(porId, 'b'); actualDeOrden(o, porId, enBandeja);
  saltarEnOrden(o);
  porId.delete('d');
  assert.equal(actualDeOrden(o, porId, enBandeja), null, 'terminó');
  const c = cuentasDeOrden(o, porId, enBandeja);
  assert.deepEqual({ ...c, saltadosQueSiguen: undefined }, { ordenados: 2, eliminados: 1, saltados: 1, vueltos: 0, sinVer: 0, saltadosQueSiguen: undefined });
  assert.deepEqual(c.saltadosQueSiguen, ['c']);
  assert.equal(resumenDeOrden(c), 'Se ordenaron 2 recursos y se saltó 1. 1 fue a la papelera.');
  assert.equal(resumenDeOrden({ ordenados: 1, saltados: 0, eliminados: 0, vueltos: 0, sinVer: 0 }), 'Se ordenó 1 recurso y se saltaron 0.');
});

test('G-26.3 «Terminar» antes de tiempo dice cuántos quedaron sin ver', () => {
  const porId = bandeja('a', 'b', 'c');
  const o = iniciarOrden(['a', 'b', 'c']);
  saltarEnOrden(o);
  terminarOrden(o);
  assert.equal(actualDeOrden(o, porId, enBandeja), null);
  saltarEnOrden(o); // ya no hace nada
  const c = cuentasDeOrden(o, porId, enBandeja);
  assert.deepEqual([c.saltados, c.sinVer], [1, 2]);
  assert.equal(resumenDeOrden(c), 'Se ordenaron 0 recursos y se saltó 1. Quedaron 2 sin ver.');
});

test('G-26.3 lo que se deshizo después no cuenta como ordenado', () => {
  const porId = bandeja('a', 'b');
  const o = iniciarOrden(['a', 'b']);
  ponerTema(porId, 'a'); actualDeOrden(o, porId, enBandeja);
  porId.set('a', { ...porId.get('a'), padres: [] }); // «Deshacer»: volvió a la Bandeja
  ponerTema(porId, 'b'); actualDeOrden(o, porId, enBandeja);
  const c = cuentasDeOrden(o, porId, enBandeja);
  assert.deepEqual([c.ordenados, c.vueltos], [1, 1]);
  assert.match(resumenDeOrden(c), /1 volvió a la Bandeja con «Deshacer»\./);
});

test('G-26 con la Bandeja vacía la ronda termina enseguida', () => {
  const o = iniciarOrden([]);
  assert.equal(actualDeOrden(o, new Map(), enBandeja), null);
  assert.equal(resumenDeOrden(cuentasDeOrden(o, new Map(), enBandeja)), 'Se ordenaron 0 recursos y se saltaron 0.');
});

test('G-53.1 la ronda guardada como texto vuelve igual y sigue contando', () => {
  const porId = bandeja('a', 'b', 'c', 'd');
  const o = iniciarOrden(['a', 'b', 'c', 'd']);
  saltarEnOrden(o);
  ponerTema(porId, 'b'); actualDeOrden(o, porId, enBandeja);
  o.mostrado = 'c'; // lo que la interfaz agrega no se guarda
  const vuelta = ordenDeTexto(textoDeOrden(o));
  assert.deepEqual(vuelta, { cola: ['a', 'b', 'c', 'd'], i: 2, ordenados: ['b'], eliminados: [], saltados: ['a'], terminado: false });
  porId.delete('c'); // G-53.3: eliminado por otro camino mientras la página se recargaba
  assert.equal(actualDeOrden(vuelta, porId, enBandeja).id, 'd');
  assert.deepEqual(vuelta.eliminados, ['c']);
  terminarOrden(vuelta);
  assert.equal(ordenDeTexto(textoDeOrden(vuelta)).terminado, true);
});

test('G-53 lo que no tiene la forma de una ronda no se usa', () => {
  for (const malo of [null, '', 'no es json', '[]', '{}', '{"cola":["a"],"i":2,"ordenados":[],"eliminados":[],"saltados":[]}',
    '{"cola":[1],"i":0,"ordenados":[],"eliminados":[],"saltados":[]}', '{"cola":["a"],"i":-1,"ordenados":[],"eliminados":[],"saltados":[]}',
    '{"cola":["a"],"i":0,"ordenados":[],"eliminados":"x","saltados":[]}']) assert.equal(ordenDeTexto(malo), null, String(malo));
});
