// G-39 · Métricas del proyecto desde los metacampos. La regla es web/metricas.js, sin DOM.

import test from 'node:test';
import assert from 'node:assert/strict';
import { metricasDe } from '../web/metricas.js';

const tarea = (metacampos) => ({ id: Math.random().toString(36), tipo: 'nota', metacampos });

test('G-39.1 en una iteración se ve el total de horas y cuántas tareas hay en cada estado', () => {
  const m = metricasDe([tarea({ horas: 6, estado: 'hecha' }), tarea({ horas: '4,5', estado: 'pendiente' }), tarea({ horas: 2, estado: 'Hecha' }), tarea({})]);
  assert.deepEqual(m.sumas, [{ clave: 'horas', total: 12.5, con: 3, sinNumero: 0 }]);
  assert.deepEqual(m.conteos, [{ clave: 'estado', valores: [['hecha', 2], ['pendiente', 1]] }], 'sin distinguir mayúsculas');
});

test('G-39 con tipo número, lo que no calza se cuenta aparte y no se suma', () => {
  const tipos = { horas: { tipo: 'numero' } };
  const m = metricasDe([tarea({ horas: 3 }), tarea({ horas: '?' })], tipos);
  assert.deepEqual(m.sumas, [{ clave: 'horas', total: 3, con: 1, sinNumero: 1 }]);
  assert.deepEqual(metricasDe([tarea({ horas: '?' }), tarea({ horas: 'mucho' })]).sumas, [], 'sin tipo y sin números no es una suma');
});

test('G-39 una lista con tipo se cuenta aunque esté en un solo recurso; el texto libre no', () => {
  const tipos = { estado: { tipo: 'lista', valores: ['pendiente', 'hecha'] } };
  assert.deepEqual(metricasDe([tarea({ estado: 'hecha' })], tipos).conteos, [{ clave: 'estado', valores: [['hecha', 1]] }]);
  assert.deepEqual(metricasDe([tarea({ estado: 'hecha' })]).conteos, [], 'sin tipo, uno solo no se compara');
  const libres = Array.from({ length: 10 }, (_, i) => tarea({ comentario: `texto ${i}` }));
  assert.deepEqual(metricasDe(libres).conteos, [], 'más de 8 valores distintos es texto libre');
  assert.deepEqual(metricasDe([tarea({ autor: 'Ana' }), tarea({ autor: 'Ana' })], { autor: { tipo: 'texto' } }).conteos, [], 'con tipo texto no se cuenta');
});

test('G-39 sin metacampos no hay métricas', () => {
  assert.deepEqual(metricasDe([tarea({}), tarea({})]), { sumas: [], conteos: [] });
});
