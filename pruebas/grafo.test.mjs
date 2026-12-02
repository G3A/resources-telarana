// G-19 · Telaraña: aristas con tipo, vecindario expandible y disposición radial (ADR 0016). Funciones puras.

import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS_ARISTA, aristasDe, vecindario, disposicion } from '../web/grafo.js';

const R = (id, titulo, extra = {}) => ({ id, titulo, tipo: 'nota', padres: [], incrusta: [], menciona: [], relaciones: [], ...extra });
function datos() {
  return [
    R('tema', 'Arquitectura', { tipo: 'tema' }),
    R('a', 'Nota A', { padres: ['tema'], incrusta: ['b'], menciona: ['Nota C'] }), // un destino por título también vale
    R('b', 'Nota B', { padres: ['tema'], relaciones: [{ tipo: 'implementa', a: 'c' }] }),
    R('c', 'Nota C'),
    R('d', 'Decisión', { tipo: 'decision' }),
    R('o', 'Opción', { tipo: 'opcion', padres: ['d'], relaciones: [{ tipo: 'evidencia', a: 'a', sentido: 'en_contra' }, { tipo: 'lleva_a', a: 'k' }] }),
    R('k', 'Consecuencia', { tipo: 'consecuencia', padres: ['d'] }),
    R('suelto', 'Sin conexiones'),
    R('roto', 'Con destino roto', { incrusta: ['no-existe'], relaciones: [{ tipo: 'relacionado', a: 'tampoco' }] }),
  ];
}
const clave = (x) => `${x.de}>${x.a}:${x.tipo}:${x.etiqueta}`;

test('cada conexión que existe es una arista con su tipo y su sentido (G-19, F-C)', () => {
  const aristas = aristasDe(datos()).map(clave).sort();
  assert.deepEqual(aristas, [
    'a>b:incrusta:incrusta', 'a>c:menciona:menciona', 'b>c:relacion:implementa a',
    'd>k:contiene:contiene', 'd>o:contiene:contiene', 'o>a:evidencia:en contra', 'o>k:futuro:lleva a',
    'tema>a:contiene:contiene', 'tema>b:contiene:contiene',
  ], 'los destinos que no existen no generan aristas');
});

test('cada tipo de conexión tiene un trazo distinto, no solo un color (F-C)', () => {
  const trazos = Object.values(TIPOS_ARISTA).map((x) => `${x.trazo}|${x.ancho}`);
  assert.equal(new Set(trazos).size, trazos.length);
  assert.ok(Object.values(TIPOS_ARISTA).every((x) => x.nombre));
});

test('el vecindario parte del recurso y muestra sus conexiones directas, en ambos sentidos (F-A)', () => {
  const v = vecindario(aristasDe(datos()), 'a');
  assert.deepEqual(v.nodos.map((n) => n.id).sort(), ['a', 'b', 'c', 'o', 'tema']);
  assert.deepEqual(v.nodos.find((n) => n.id === 'a'), { id: 'a', nivel: 0, padre: null });
  assert.ok(v.aristas.every((x) => x.de !== 'd' && x.a !== 'd'), 'lo que no se ve no tiene aristas');
  assert.ok(v.aristas.some((x) => x.de === 'b' && x.a === 'c'), 'entre dos nodos visibles se ve su conexión aunque no toque al centro');
  assert.deepEqual(vecindario([], 'suelto').nodos.map((n) => n.id), ['suelto']);
});

test('abrir un nodo trae sus vecinos, una sola vez cada uno (F-B)', () => {
  const aristas = aristasDe(datos());
  const v = vecindario(aristas, 'a', ['o']);
  assert.deepEqual(v.nodos.filter((n) => n.nivel === 2).map((n) => [n.id, n.padre]).sort(), [['d', 'o'], ['k', 'o']]);
  assert.equal(new Set(v.nodos.map((n) => n.id)).size, v.nodos.length);
  assert.deepEqual(vecindario(aristas, 'a', ['d']).nodos.length, vecindario(aristas, 'a').nodos.length, 'no se abre algo que todavía no se ve');
});

test('un nodo con muchas conexiones muestra las primeras y dice cuántas hay', () => {
  const muchos = [R('t', 'Tema', { tipo: 'tema' }), ...Array.from({ length: 30 }, (_, i) => R(`n${String(i).padStart(2, '0')}`, `N${i}`, { padres: ['t'] }))];
  const v = vecindario(aristasDe(muchos), 't', [], { maximo: 24, orden: (a, b) => a.localeCompare(b) });
  assert.equal(v.nodos.length, 25);
  assert.deepEqual(v.recortes.get('t'), { mostrados: 24, total: 30 });
  assert.equal(v.nodos[1].id, 'n00', 'el orden pedido decide cuáles se muestran');
});

test('la disposición pone el centro en el origen, un anillo por nivel y nodos sin encimarse en el primero', () => {
  const v = vecindario(aristasDe(datos()), 'a', ['o']);
  const pos = disposicion(v, { paso: 150, separacion: 58 });
  assert.deepEqual(pos.get('a'), { x: 0, y: 0 });
  const distancia = (id) => Math.hypot(pos.get(id).x, pos.get(id).y);
  const primeros = v.nodos.filter((n) => n.nivel === 1).map((n) => n.id);
  for (const id of primeros) assert.ok(Math.abs(distancia(id) - 150) <= 1, `${id} en el primer anillo`);
  for (const id of ['d', 'k']) assert.ok(distancia(id) > 290, `${id} en el segundo anillo`);
  const puntos = primeros.map((id) => pos.get(id));
  for (let i = 0; i < puntos.length; i++) for (let j = i + 1; j < puntos.length; j++) assert.ok(Math.hypot(puntos[i].x - puntos[j].x, puntos[i].y - puntos[j].y) >= 58, 'separados');
  assert.deepEqual(disposicion(v), disposicion(v), 'misma entrada, mismo dibujo');
});
