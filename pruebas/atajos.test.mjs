// G-27 · Paleta de comandos y atajos de teclado. La regla es web/atajos.js, sin DOM.

import test from 'node:test';
import assert from 'node:assert/strict';
import { accionDeTecla, esCampoDeTexto, opcionesDePaleta, ATAJOS } from '../web/atajos.js';

const tecla = (key, extra = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, target: { tagName: 'BODY' }, ...extra });

test('G-27.1 Ctrl+K (o Cmd+K) abre la paleta, también desde un cuadro de texto', () => {
  assert.equal(accionDeTecla(tecla('k', { ctrlKey: true })), 'paleta');
  assert.equal(accionDeTecla(tecla('K', { metaKey: true })), 'paleta');
  assert.equal(accionDeTecla(tecla('k', { ctrlKey: true, target: { tagName: 'TEXTAREA' } })), 'paleta');
  assert.equal(accionDeTecla(tecla('k', { ctrlKey: true, altKey: true })), null);
});

test('G-27.2 «?» lista los atajos, y la lista los nombra a todos', () => {
  assert.equal(accionDeTecla(tecla('?')), 'ayuda');
  for (const t of ['Ctrl+K', '?', '/', 'n', 'b', 'h', 't', 'f', 'o', 's']) assert.ok(ATAJOS.some((a) => a.tecla === t), t);
});

test('G-27.3 con el foco en un cuadro de texto los atajos de una letra no se disparan', () => {
  for (const target of [{ tagName: 'INPUT', type: 'text' }, { tagName: 'INPUT', type: 'search' }, { tagName: 'TEXTAREA' }, { tagName: 'SELECT' }, { tagName: 'DIV', isContentEditable: true }]) {
    assert.equal(accionDeTecla(tecla('n', { target })), null, JSON.stringify(target));
    assert.equal(accionDeTecla(tecla('?', { target })), null);
  }
  assert.equal(accionDeTecla(tecla('n', { target: { tagName: 'INPUT', type: 'checkbox' } })), 'n', 'una casilla no es un cuadro de texto');
  assert.equal(esCampoDeTexto(null), false);
});

test('G-27 los atajos de una letra no actúan con un diálogo abierto, con modificadores ni fuera de su modo', () => {
  assert.equal(accionDeTecla(tecla('b')), 'b');
  assert.equal(accionDeTecla(tecla('b'), { dialogoAbierto: true }), null);
  assert.equal(accionDeTecla(tecla('b', { ctrlKey: true })), null, 'Ctrl+B es del navegador');
  assert.equal(accionDeTecla(tecla('B')), null, 'con mayúscula no');
  assert.equal(accionDeTecla(tecla('s')), null, '«Saltar» solo mientras se ordena');
  assert.equal(accionDeTecla(tecla('s'), { ordenando: true }), 's');
  assert.equal(accionDeTecla(tecla('x')), null);
  assert.equal(accionDeTecla(tecla('Escape')), null, 'Esc lo maneja el diálogo');
});

test('G-27.1 la paleta muestra acciones y recursos que coinciden con lo escrito', () => {
  const acciones = [{ id: 'nuevo', nombre: 'Nuevo link', clave: 'crear url' }, { id: 'futuros', nombre: 'Ir a Futuros', clave: 'decisiones' }, { id: 'ordenar', nombre: 'Ordenar la Bandeja' }];
  const recursos = [{ id: 'r1', titulo: 'Guía de Futuros', tipo: 'link' }, { id: 't1', titulo: 'Futuros', tipo: 'tema' }, { id: 'r2', titulo: 'Otra cosa', tipo: 'nota' }];
  assert.deepEqual(opcionesDePaleta('', acciones, recursos).map((o) => o.id), ['nuevo', 'futuros', 'ordenar'], 'sin texto, solo las acciones');
  assert.deepEqual(opcionesDePaleta('futuros', acciones, recursos).map((o) => o.id), ['futuros', 't1', 'r1'], 'acciones primero; lo que empieza por lo escrito, antes');
  assert.deepEqual(opcionesDePaleta('decisiones', acciones, recursos).map((o) => o.id), ['futuros'], 'por su clave también');
  assert.deepEqual(opcionesDePaleta('GUIA futur', acciones, recursos).map((o) => o.id), ['r1'], 'trozos, sin tildes ni mayúsculas');
  assert.equal(opcionesDePaleta('a', acciones, Array.from({ length: 30 }, (_, i) => ({ id: `x${i}`, titulo: `a${i}`, tipo: 'nota' }))).length, 10, 'hasta 10');
});
