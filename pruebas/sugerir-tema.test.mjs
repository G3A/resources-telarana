// G-25 · Sugerir el tema de lo nuevo. La regla es una función pura de web/sugerir-tema.js: no necesita servidor.

import test from 'node:test';
import assert from 'node:assert/strict';
import { temasSugeridos } from '../web/sugerir-tema.js';

const tema = (id, titulo, padres = []) => ({ id, tipo: 'tema', titulo, padres });
const link = (id, titulo, padres = [], extra = {}) => ({ id, tipo: 'link', titulo, padres, extracto: '', ...extra });

const base = () => [
  tema('t-pruebas', 'Pruebas'),
  tema('t-contrato', 'Pruebas de contrato', ['t-pruebas']),
  tema('t-spring', 'Java y Spring Boot'),
  tema('t-seguridad', 'Seguridad'),
  link('c1', 'Contract testing con Pact', ['t-contrato']),
  link('c2', 'Contract testing sin broker', ['t-contrato']),
  tema('t-api', 'APIs y OpenAPI'),
  link('s1', 'Spring Boot y JWT', ['t-spring']),
  link('s2', 'Configurar Spring Security', ['t-spring', 't-seguridad']),
];

test('G-25.1 sugiere hasta 3 temas, del más al menos parecido, con el porqué', () => {
  const s = temasSugeridos('nuevo', [...base(), link('nuevo', 'Contract testing de una API')]);
  // Contrato: dos vecinos con «contract» y «testing» (4 + 4). APIs: «api» en el nombre del tema (2 × 3).
  assert.deepEqual(s.map((x) => [x.id, x.puntos]), [['t-contrato', 8], ['t-api', 6]]);
  assert.deepEqual(s[0].palabras, ['contract', 'testing']);
  assert.deepEqual(s[0].parecidos, ['c1', 'c2'], 'dice a qué recursos se parece');
  assert.deepEqual(s[1].palabras, ['api']);

  const muchos = [...base(), tema('t-x', 'Testing'), tema('t-y', 'Contract'), link('nuevo', 'Contract testing de una API')];
  assert.equal(temasSugeridos('nuevo', muchos).length, 3, 'no más de 3');
});

test('G-25.1 el nombre del tema pesa más que un vecino', () => {
  const s = temasSugeridos('nuevo', [...base(), link('nuevo', 'Contract testing en Spring Boot')]);
  // Spring: «spring» y «boot» en su nombre (6 + 6) y en sus vecinos (4 + 2) = 18; contrato, 8.
  assert.deepEqual(s.slice(0, 2).map((x) => [x.id, x.puntos]), [['t-spring', 18], ['t-contrato', 8]]);
  assert.equal(s[0].enNombre, true);
});

test('G-25.1 el nombre del tema cuenta aunque el tema esté vacío', () => {
  const s = temasSugeridos('nuevo', [tema('t-rag', 'RAG'), tema('t-otro', 'Otro'), link('nuevo', 'Qué es RAG y cómo se evalúa')]);
  assert.deepEqual(s.map((x) => x.id), ['t-rag']);
  assert.equal(s[0].enNombre, true);
  assert.deepEqual(s[0].palabras, ['rag']);
});

test('G-25.1 las notas y la vista previa también cuentan, con menos peso que el título', () => {
  const recursos = [tema('t-a', 'Alfa'), tema('t-b', 'Beta'),
    link('a1', 'Observabilidad con OpenTelemetry', ['t-a']), link('b1', 'Trazas con Jaeger', ['t-b']),
    link('nuevo', 'Observabilidad en microservicios', [], { extracto: 'Sobre trazas.', vistaPrevia: { descripcion: 'Jaeger y Zipkin' } })];
  const s = temasSugeridos('nuevo', recursos);
  assert.deepEqual(s.map((x) => x.id), ['t-a', 't-b'], 'notas y vista previa cuentan (B: «trazas» 1 + «jaeger» 1 = 2) pero no más que el título (A: 2, gana por id)');
  assert.deepEqual(s.map((x) => x.puntos), [2, 2]);
  assert.deepEqual(s[1].palabras.sort(), ['jaeger', 'trazas']);
});

test('G-25.1 un tema grande no gana solo por tener muchos recursos', () => {
  const recursos = [tema('t-grande', 'Grande'), tema('t-chico', 'Chico')];
  for (let i = 0; i < 20; i++) recursos.push(link(`g${i}`, `Kafka número ${i}`, ['t-grande']));
  for (let i = 0; i < 3; i++) recursos.push(link(`k${i}`, `Kafka streams ${i}`, ['t-chico']));
  recursos.push(link('nuevo', 'Kafka streams en producción'));
  assert.equal(temasSugeridos('nuevo', recursos)[0].id, 't-chico', '3 vecinos que comparten dos palabras pesan más que 20 que comparten una');
});

test('G-25 sin palabras en común no sugiere nada, y nunca un tema del que ya cuelga', () => {
  assert.deepEqual(temasSugeridos('nuevo', [...base(), link('nuevo', 'Receta de pan casero')]), []);
  const s = temasSugeridos('nuevo', [...base(), link('nuevo', 'Contract testing en Spring Boot', ['t-contrato'])]);
  assert.ok(!s.some((x) => x.id === 't-contrato'));
});

test('G-25 no sugiere para temas, decisiones ni etapas, ni a sí mismo como vecino', () => {
  for (const tipo of ['tema', 'decision', 'opcion', 'consecuencia']) {
    assert.deepEqual(temasSugeridos('x', [...base(), { id: 'x', tipo, titulo: 'Contract testing', padres: [] }]), [], tipo);
  }
  assert.deepEqual(temasSugeridos('no-existe', base()), []);
  const s = temasSugeridos('c1', base().map((r) => (r.id === 'c1' ? { ...r, padres: [] } : r)));
  assert.ok(s.every((x) => !x.parecidos.includes('c1')));
});

test('G-25 los empates se ordenan por id, siempre igual', () => {
  const recursos = [tema('t-b', 'Docker'), tema('t-a', 'Docker'), link('nuevo', 'Docker compose')];
  assert.deepEqual(temasSugeridos('nuevo', recursos).map((x) => x.id), ['t-a', 't-b']);
  assert.deepEqual(temasSugeridos('nuevo', new Map(recursos.map((r) => [r.id, r]))).map((x) => x.id), ['t-a', 't-b'], 'acepta también un Map');
});
