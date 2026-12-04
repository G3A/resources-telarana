// G-20 · Metacampos con tipo y vistas guardadas (ADR 0017). Las reglas, sin servidor; el servidor, sobre una carpeta
// temporal, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { comoNumero, comoFecha, calza, limpiarDefinicion, noCalzan, interpretarConsulta, cumpleFiltro, cumpleConsulta, plano } from '../web/metacampos.js';
import { arrancar, ejemplo, md } from './ayuda.mjs';

// ---------- Reglas ----------

test('números y fechas: qué se reconoce y qué no', () => {
  for (const [v, n] of [['4', 4], [' -2 ', -2], ['4.5', 4.5], ['4,5', 4.5], [7, 7]]) assert.equal(comoNumero(v), n, String(v));
  for (const v of ['?', '', '4 h', '1.000,5', true, NaN, null]) assert.equal(comoNumero(v), null, String(v));
  assert.equal(comoFecha('2026-12-02'), '2026-12-02');
  assert.equal(comoFecha('2026-11-28T14:02:00Z'), '2026-11-28');
  for (const v of ['2026-02-30', '02/12/2026', '2026-12', 'mañana', 20261202]) assert.equal(comoFecha(v), null, String(v));
});

test('un valor que no calza con su tipo se marca con el motivo (G-20.1)', () => {
  assert.deepEqual(calza('?', { tipo: 'numero' }), { ok: false, motivo: 'no es un número' });
  assert.equal(calza('3', { tipo: 'numero' }).ok, true);
  assert.equal(calza('ayer', { tipo: 'fecha' }).ok, false);
  const lista = { tipo: 'lista', valores: ['pendiente', 'En curso', 'hecha'] };
  assert.equal(calza('en curso', lista).ok, true, 'sin mayúsculas');
  assert.match(calza('quizás', lista).motivo, /no está en la lista \(pendiente, En curso, hecha\)/);
  assert.equal(calza('?', null).ok, true, 'sin tipo, todo calza');
  assert.equal(calza(42, { tipo: 'texto' }).ok, true);

  const tipos = { puntos: { tipo: 'numero' }, Estado: lista };
  const recursos = [
    { id: 'a', titulo: 'A', metacampos: { puntos: '?', estado: 'hecha' } },
    { id: 'b', titulo: 'B', metacampos: { puntos: '5', estado: 'quizás', otro: 'x' } },
  ];
  assert.deepEqual(noCalzan(recursos, tipos), {
    puntos: [{ id: 'a', titulo: 'A', valor: '?', motivo: 'no es un número' }],
    Estado: [{ id: 'b', titulo: 'B', valor: 'quizás', motivo: 'no está en la lista (pendiente, En curso, hecha)' }],
  });
});

test('una definición se valida y se limpia antes de guardarse', () => {
  assert.deepEqual(limpiarDefinicion({ tipo: 'numero', valores: ['x'] }), { def: { tipo: 'numero' } });
  assert.deepEqual(limpiarDefinicion({ tipo: 'lista', valores: [' a ', 'A', '', 'b'] }), { def: { tipo: 'lista', valores: ['a', 'b'] } });
  assert.ok(limpiarDefinicion({ tipo: 'lista', valores: [] }).error);
  assert.ok(limpiarDefinicion({ tipo: 'lista' }).error);
  assert.ok(limpiarDefinicion({ tipo: 'booleano' }).error);
  assert.ok(limpiarDefinicion({ tipo: 'lista', valores: Array.from({ length: 51 }, (_, i) => `v${i}`) }).error);
});

test('la consulta separa filtros por metacampo del texto libre (G-20.2)', () => {
  const conocidas = new Set(['estado', 'iteracion', 'horas']);
  assert.deepEqual(interpretarConsulta('estado:pendiente Iteración:3 tdd', conocidas), {
    palabras: ['tdd'], filtros: [{ clave: 'estado', op: ':', valor: 'pendiente' }, { clave: 'iteracion', op: ':', valor: '3' }],
  });
  assert.deepEqual(interpretarConsulta('horas>4 horas<=10', conocidas).filtros, [{ clave: 'horas', op: '>', valor: '4' }, { clave: 'horas', op: '<=', valor: '10' }]);
  assert.deepEqual(interpretarConsulta('estado:"en curso"', conocidas).filtros, [{ clave: 'estado', op: ':', valor: 'en curso' }]);
  assert.deepEqual(interpretarConsulta('estado:', conocidas).filtros, [{ clave: 'estado', op: ':', valor: '' }], 'solo el nombre: que lo tenga');
  // lo que no es un metacampo conocido sigue siendo texto
  assert.deepEqual(interpretarConsulta('https://github.com/x autor:kent', conocidas), { palabras: ['https://github.com/x', 'autor:kent'], filtros: [] });
  assert.deepEqual(interpretarConsulta('"modelo c4" Guía', conocidas), { palabras: ['modelo c4', 'guia'], filtros: [] });
  assert.deepEqual(interpretarConsulta('horas>', conocidas), { palabras: ['horas>'], filtros: [] });
  assert.deepEqual(interpretarConsulta('', conocidas), { palabras: [], filtros: [] });
});

test('«:» contiene; entre números es igualdad y en una fecha toma el comienzo', () => {
  assert.equal(cumpleFiltro('Pendiente de revisar', { op: ':', valor: 'pend' }), true);
  assert.equal(cumpleFiltro('hecha', { op: ':', valor: 'pend' }), false);
  assert.equal(cumpleFiltro('3', { op: ':', valor: '3' }), true);
  assert.equal(cumpleFiltro('13', { op: ':', valor: '3' }), false, 'iteracion:3 no trae la 13');
  assert.equal(cumpleFiltro('13', { op: ':', valor: '3' }, { tipo: 'texto' }), true, 'en un campo de texto, contiene');
  assert.equal(cumpleFiltro('2026-12-02', { op: ':', valor: '2026-12' }, { tipo: 'fecha' }), true);
  assert.equal(cumpleFiltro('', { op: ':', valor: '' }), false, 'vacío no cuenta como tenerlo');
  assert.equal(cumpleFiltro(undefined, { op: ':', valor: 'x' }), false);
  assert.equal(cumpleFiltro(true, { op: ':', valor: 'true' }), true);
});

test('«horas>4» compara como número y las fechas como fechas (G-20.2)', () => {
  assert.equal(cumpleFiltro('10', { op: '>', valor: '4' }), true, 'como número: 10 > 4 aunque «10» < «4» como texto');
  assert.equal(cumpleFiltro('4', { op: '>', valor: '4' }), false);
  assert.equal(cumpleFiltro('4', { op: '>=', valor: '4' }), true);
  assert.equal(cumpleFiltro('3,5', { op: '<', valor: '4' }), true);
  assert.equal(cumpleFiltro('?', { op: '>', valor: '4' }), false, 'lo que no es número no cumple');
  assert.equal(cumpleFiltro(8, { op: '<=', valor: '8' }), true);
  assert.equal(cumpleFiltro('2026-12-02', { op: '>', valor: '2026-11-30' }), true);
  assert.equal(cumpleFiltro('2026-11-02', { op: '>', valor: '2026-11-30' }, { tipo: 'fecha' }), false);
  assert.equal(cumpleFiltro('ayer', { op: '<', valor: '2026-11-30' }, { tipo: 'fecha' }), false);
});

test('un recurso cumple la consulta si cumple cada filtro y cada palabra', () => {
  const r = { metacampos: { Estado: 'pendiente', horas: '6' } };
  const donde = plano('Guía del modelo C4 pendiente');
  const c = (q) => cumpleConsulta(r, interpretarConsulta(q, new Set(['estado', 'horas', 'iteracion'])), {}, donde);
  assert.equal(c('estado:pendiente horas>4'), true);
  assert.equal(c('estado:pendiente horas>6'), false);
  assert.equal(c('estado:pendiente guia'), true);
  assert.equal(c('estado:pendiente kafka'), false);
  assert.equal(c('iteracion:3'), false, 'no tiene el metacampo');
  assert.equal(c(''), true);
});

// ---------- Servidor ----------

async function con(fn, { otros } = {}) {
  const s = await arrancar(ejemplo(), { otros });
  try { await fn(s); } finally { await s.terminar(); }
}
const leerJsonDe = async (s, nombre) => JSON.parse(await readFile(path.join(s.datos, nombre), 'utf8'));

test('sin archivos, el esquema está vacío y nada se escribe al leerlo', async () => {
  await con(async (s) => {
    const r = await s.pedir('/api/esquema');
    assert.deepEqual(r.datos, { tipos: {}, vistas: [], errores: {} });
    assert.deepEqual((await s.listar('.')).filter((f) => f.startsWith('_') && f !== '_servidor.lock'), []); // el cerrojo es del servidor abierto (G-45)
  });
});

test('asignar, cambiar y quitar el tipo de un metacampo; los recursos no se reescriben (G-20.1)', async () => {
  await con(async (s) => {
    await s.escribir('puntos.md', md({ id: 'p1', tipo: 'nota', titulo: 'Con puntos raros', padres: [], metacampos: { puntos: '?' } }));
    await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
    const antes = await s.leer('puntos.md');
    let r = await s.pedir('/api/metacampos/tipo', { metodo: 'POST', cuerpo: { clave: 'puntos', tipo: 'numero' } });
    assert.equal(r.estado, 200, r.texto);
    assert.deepEqual(r.datos.tipos, { puntos: { tipo: 'numero' } });
    r = await s.pedir('/api/metacampos/tipo', { metodo: 'POST', cuerpo: { clave: 'Estado', tipo: 'lista', valores: ['pendiente', 'hecha'] } });
    assert.deepEqual(await leerJsonDe(s, '_metacampos.json'), { puntos: { tipo: 'numero' }, Estado: { tipo: 'lista', valores: ['pendiente', 'hecha'] } });
    // el mismo nombre con otras mayúsculas reemplaza la definición
    await s.pedir('/api/metacampos/tipo', { metodo: 'POST', cuerpo: { clave: 'estado', tipo: 'texto' } });
    assert.deepEqual((await s.pedir('/api/esquema')).datos.tipos, { puntos: { tipo: 'numero' }, estado: { tipo: 'texto' } });
    // tipo vacío: lo quita
    await s.pedir('/api/metacampos/tipo', { metodo: 'POST', cuerpo: { clave: 'puntos', tipo: '' } });
    assert.deepEqual(await leerJsonDe(s, '_metacampos.json'), { estado: { tipo: 'texto' } });
    assert.equal(await s.leer('puntos.md'), antes, 'el «?» sigue ahí, sin tocar');
    for (const cuerpo of [{ clave: '', tipo: 'numero' }, { clave: 'x', tipo: 'booleano' }, { clave: 'x', tipo: 'lista', valores: [] }]) {
      assert.equal((await s.pedir('/api/metacampos/tipo', { metodo: 'POST', cuerpo })).estado, 400, JSON.stringify(cuerpo));
    }
  });
});

test('guardar, renombrar, cambiar y eliminar una vista (G-20.3)', async () => {
  await con(async (s) => {
    let r = await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: '  Pendientes ', consulta: 'prioridad:alta' } });
    assert.equal(r.estado, 201, r.texto);
    const id = r.datos.id;
    assert.deepEqual(r.datos, { id, tema: null, nombre: 'Pendientes', consulta: 'prioridad:alta' });
    r = await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: 'De arquitectura', consulta: 'c4', tema: 'tema-a' } });
    assert.equal(r.datos.tema, 'tema-a');
    assert.equal((await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: 'pendientes', consulta: 'x' } })).estado, 400, 'nombre repetido');
    assert.equal((await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: 'Sin búsqueda', consulta: ' ' } })).estado, 400);
    assert.equal((await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: 'Tema raro', consulta: 'x', tema: 'r1' } })).estado, 400, 'r1 no es un tema');

    r = await s.pedir(`/api/vistas/${id}`, { metodo: 'PATCH', cuerpo: { nombre: 'Alta prioridad', consulta: 'prioridad:alta c4' } });
    assert.equal(r.estado, 200, r.texto);
    assert.deepEqual((await leerJsonDe(s, '_vistas.json'))[0], { id, tema: null, nombre: 'Alta prioridad', consulta: 'prioridad:alta c4' });
    assert.equal((await s.pedir('/api/vistas/no-existe', { metodo: 'PATCH', cuerpo: { nombre: 'x' } })).estado, 404);

    assert.equal((await s.pedir('/api/vistas/eliminar', { metodo: 'POST', cuerpo: { id } })).estado, 200);
    assert.deepEqual((await leerJsonDe(s, '_vistas.json')).map((v) => v.nombre), ['De arquitectura']);
    assert.equal((await s.pedir('/api/vistas/eliminar', { metodo: 'POST', cuerpo: { id } })).estado, 404);
  });
});

test('las vistas y los tipos se leen de los archivos al arrancar y al recargar', async () => {
  const vistas = [{ id: 'v1', nombre: 'Altas', consulta: 'prioridad:alta', tema: null }];
  await con(async (s) => {
    assert.deepEqual((await s.pedir('/api/esquema')).datos, { tipos: { prioridad: { tipo: 'lista', valores: ['alta', 'baja'] } }, vistas, errores: {} });
    await writeFile(path.join(s.datos, '_vistas.json'), '[]\n');
    await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
    assert.deepEqual((await s.pedir('/api/esquema')).datos.vistas, []);
  }, { otros: { '_vistas.json': JSON.stringify(vistas), '_metacampos.json': JSON.stringify({ prioridad: { tipo: 'lista', valores: ['alta', 'baja'] } }) } });
});

test('un archivo dañado se avisa y no se escribe encima', async () => {
  await con(async (s) => {
    const e = (await s.pedir('/api/esquema')).datos;
    assert.deepEqual(e.vistas, []);
    assert.match(e.errores.vistas, /_vistas\.json no se pudo leer/);
    const r = await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: 'Nueva', consulta: 'x' } });
    assert.equal(r.estado, 409);
    assert.equal(await readFile(path.join(s.datos, '_vistas.json'), 'utf8'), '[{"id": roto');
    // el otro archivo sigue funcionando
    assert.equal((await s.pedir('/api/metacampos/tipo', { metodo: 'POST', cuerpo: { clave: 'puntos', tipo: 'numero' } })).estado, 200);
  }, { otros: { '_vistas.json': '[{"id": roto' } });
});

test('escribir el esquema exige la cabecera propia, como todo lo que cambia datos', async () => {
  await con(async (s) => {
    const r = await s.pedir('/api/vistas', { metodo: 'POST', cuerpo: { nombre: 'x', consulta: 'y' }, cabeceras: { 'X-Telarana': '0' } });
    assert.equal(r.estado, 403);
  });
});
