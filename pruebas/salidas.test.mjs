// G-61 · Salud de la wiki (ADR 0034): las salidas sin fuente en web/salidas.js, en salud.mjs y en «Huecos», y los
// huecos que el bibliotecario recibe. Funciones puras y carpetas temporales: nunca toca datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { salidasDe, salidasSinFuente, esTemaSalidas, esTemaBibliotecario } from '../web/salidas.js';
import { trazabilidad } from '../web/trazabilidad.js';
import { saludDe, informe } from '../salud.mjs';
import { huecosDe, contextoDe } from '../bibliotecario.mjs';

const titulos = (lista) => lista.map((r) => r.titulo).sort();
const R = (id, tipo, titulo, extra = {}) => ({ id, tipo, titulo, padres: [], metacampos: {}, relaciones: [], ...extra });

// Leídos del disco: cada recurso con su cuerpo.
function delDisco() {
  return [
    R('t-sal', 'tema', '10 · Salidas', { cuerpo: 'Respuestas guardadas.' }),
    R('t-arq', 'tema', 'Arquitectura', { cuerpo: 'Cómo está hecho.' }),
    R('l1', 'link', 'Guía C4', { padres: ['t-arq'], cuerpo: '' }),
    R('n1', 'nota', 'Resumen de C4', { padres: ['t-arq'], cuerpo: 'Lo esencial.' }),
    R('s-ok', 'nota', 'Con fuente por id', { padres: ['t-sal'], cuerpo: 'Según [[l1|la guía]].' }),
    R('s-titulo', 'nota', 'Con fuente por título', { padres: ['t-sal'], cuerpo: 'Incrusta ![[Resumen de C4]].' }),
    R('s-nada', 'nota', 'De memoria', { padres: ['t-sal'], cuerpo: 'Sin un solo link.' }),
    R('s-rota', 'nota', 'Con un link roto', { padres: ['t-sal'], cuerpo: 'Según [[No existe]].' }),
    R('s-si-misma', 'nota', 'Se cita a sí misma', { padres: ['t-sal'], cuerpo: 'Mira [[s-si-misma|esto]].' }),
    R('n2', 'nota', 'Apunte suelto sin links', { padres: ['t-arq'], cuerpo: 'No es una salida.' }),
  ];
}

// Como los entrega /api/recursos: sin cuerpo, con lo que mencionan e incrustan tal como está escrito.
function delServidor() {
  return delDisco().map(({ cuerpo, ...r }) => ({
    ...r,
    menciona: [...cuerpo.matchAll(/(?<!!)\[\[([^\]|#]+)/g)].map((m) => m[1]),
    incrusta: [...cuerpo.matchAll(/!\[\[([^\]|#]+)/g)].map((m) => m[1]),
  }));
}

test('G-61 el tema de las salidas y el del bibliotecario se reconocen con o sin número delante', () => {
  for (const titulo of ['Salidas', '10 · Salidas', 'SALIDAS']) assert.equal(esTemaSalidas({ tipo: 'tema', titulo }), true, titulo);
  for (const titulo of ['Salidas de emergencia', 'Mis salidas y entradas', '']) assert.equal(esTemaSalidas({ tipo: 'tema', titulo }), false, titulo);
  assert.equal(esTemaSalidas({ tipo: 'nota', titulo: 'Salidas' }), false);
  assert.equal(esTemaBibliotecario({ tipo: 'tema', titulo: '09 · Bibliotecario' }), true);
});

test('G-61.1 una salida sin ningún link a otro recurso que exista es una salida sin fuente, leída del disco o del servidor', () => {
  for (const [origen, lista] of [['disco', delDisco()], ['servidor', delServidor()]]) {
    assert.equal(salidasDe(lista).length, 5, origen);
    assert.deepEqual(titulos(salidasSinFuente(lista)), ['Con un link roto', 'De memoria', 'Se cita a sí misma'], origen);
    assert.deepEqual(titulos(salidasSinFuente(new Map(lista.map((r) => [r.id, r])))), ['Con un link roto', 'De memoria', 'Se cita a sí misma'], `${origen}, como Map`);
  }
  assert.deepEqual(salidasSinFuente([]), []);
});

test('G-61.1 salud.mjs anota cada salida sin fuente, y deja de anotarla cuando enlaza un recurso', () => {
  const r = saludDe(delDisco());
  assert.deepEqual(titulos(r.hallazgos.filter((h) => h.regla === 'salidaSinFuente')), ['Con un link roto', 'De memoria', 'Se cita a sí misma']);
  assert.match(informe(r), /Salida sin fuente: un apunte del tema «Salidas» no enlaza[^\n]*\(3\)\n {2}- /);
  const corregido = delDisco().map((x) => (x.id.startsWith('s-') ? { ...x, cuerpo: 'Según [[l1|la guía]].' } : x));
  assert.deepEqual(saludDe(corregido).hallazgos, []);
});

test('G-61.3 «Huecos» suma las salidas sin fuente a su total', () => {
  const t = trazabilidad(delServidor());
  assert.deepEqual(titulos(t.huecos.salidasSinFuente), ['Con un link roto', 'De memoria', 'Se cita a sí misma']);
  assert.equal(t.total, 3);
  assert.equal(trazabilidad([R('n', 'nota', 'Sin tema «Salidas» no hay salidas')]).total, 0);
});

test('G-61.2 el bibliotecario recibe los huecos del vault, de mayor a menor, con sus cantidades', () => {
  const lista = [
    ...delDisco(),
    R('t-vacio', 'tema', 'Sin describir', { cuerpo: '' }),
    R('t-crudo', 'tema', 'Solo material', { cuerpo: 'Links sin resumir.' }),
    R('l2', 'link', 'Un link', { padres: ['t-crudo'], cuerpo: '' }),
    R('t-bib', 'tema', 'Bibliotecario', { cuerpo: 'Las reglas.', metacampos: { lee: 'todo' } }),
    R('suelto', 'texto', 'Sin ubicar', { cuerpo: 'x' }),
    R('a', 'nota', 'Dice A', { padres: ['t-arq'], cuerpo: 'A.', relaciones: [{ tipo: 'contradice', a: 'n1' }, { tipo: 'contradice', a: 'ya-no-esta' }] }),
  ];
  const porClave = Object.fromEntries(huecosDe(lista).map((x) => [x.clave, titulos(x.lista)]));
  assert.deepEqual(porClave, {
    salidasSinFuente: ['Con un link roto', 'De memoria', 'Se cita a sí misma'],
    temasSinDescripcion: ['Sin describir'],
    // «Arquitectura» tiene un link, pero también apuntes; «10 · Salidas» y «Bibliotecario» no cuentan.
    temasSinApunte: ['Solo material'],
    bandeja: ['Sin ubicar'],
    contradicciones: ['Dice A ↔ Resumen de C4'],
  });
  assert.equal(huecosDe(lista)[0].clave, 'salidasSinFuente', 'el más grande, primero');
  const texto = contextoDe({ carpeta: 'vault', recursos: lista });
  assert.match(texto, /## Huecos\n/);
  assert.match(texto, /- \*\*Salidas sin fuente: 3\*\* \(respuestas guardadas que no dicen en qué se apoyan\)\. «Con un link roto», «De memoria», «Se cita a sí misma»\./);
  assert.match(texto, /- \*\*Contradicciones anotadas: 1\*\* [^\n]*«Dice A ↔ Resumen de C4»\./);
  assert.match(texto, /6\. \*\*Señala los huecos\.\*\*/);
});

test('G-61.2 un vault sin huecos lo dice en una línea', () => {
  const lista = [
    R('t-bib', 'tema', 'Bibliotecario', { cuerpo: 'Las reglas.', metacampos: { lee: 'todo' } }),
    R('t-arq', 'tema', 'Arquitectura', { cuerpo: 'Cómo está hecho.' }),
    R('n1', 'nota', 'Resumen', { padres: ['t-arq'], cuerpo: 'Lo esencial.' }),
  ];
  assert.ok(huecosDe(lista).every((x) => x.lista.length === 0));
  assert.match(contextoDe({ carpeta: 'vault', recursos: lista }), /## Huecos\n\n[^\n]+\n\n- Sin casos: [^\n]*salidas sin fuente[^\n]*\.$/);
});
