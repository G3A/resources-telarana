// G-21 · El tipo de recurso y «las notas» (el cuerpo) no se llaman igual (D-09 en el ADR 0026).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NOMBRE_TIPO, nombreTipo } from '../web/tipos.js';
import { LETRA } from '../web/grafo.js';

const leer = (f) => readFile(new URL(`../${f}`, import.meta.url), 'utf8');

test('ningún tipo se llama «nota» y cada uno tiene un nombre y una letra propios', () => {
  const nombres = Object.values(NOMBRE_TIPO);
  assert.ok(nombres.every((n) => !/^notas?$/i.test(n)), 'el nombre «notas» es del cuerpo');
  assert.equal(new Set(nombres).size, nombres.length, 'dos tipos con el mismo nombre');
  assert.equal(nombreTipo('nota'), 'apunte');
  assert.equal(nombreTipo('texto'), 'mensaje');
  assert.equal(nombreTipo('desconocido'), 'desconocido', 'un tipo sin nombre se muestra tal cual');
  assert.deepEqual(Object.keys(LETRA).sort(), Object.keys(NOMBRE_TIPO).sort(), 'la telaraña tiene letra para cada tipo');
  assert.equal(new Set(Object.values(LETRA)).size, Object.keys(LETRA).length, 'dos tipos con la misma letra');
});

test('la interfaz no llama «nota» al tipo en ningún texto visible', async () => {
  const app = await leer('web/app.js');
  for (const viejo of ["'Nota'", "'Nota guardada.'", "'Guardar nota'", "'Nueva nota'", "'Nota (opcional)'", 'notas .md']) {
    assert.ok(!app.includes(viejo), `web/app.js todavía dice ${viejo}`);
  }
  assert.ok(app.includes("from './tipos.js'"), 'app.js toma los nombres de tipos.js');
  assert.ok(!(await leer('servidor.mjs')).includes('una nota .md'), 'el motivo de la carpeta de entrada');
});
