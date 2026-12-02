// G-18 · Trazabilidad y huecos por reglas (ADR 0015). Funciones puras sobre resúmenes como los de /api/recursos.

import test from 'node:test';
import assert from 'node:assert/strict';
import { trazabilidad, codigoDeHistoria } from '../web/trazabilidad.js';

const R = (id, titulo, extra = {}) => ({ id, titulo, tipo: 'nota', padres: [], metacampos: {}, relaciones: [], ...extra });
const titulos = (lista) => lista.map((r) => r.titulo).sort();

function proyecto() {
  return [
    R('h1', 'HU-01 · Importar', { metacampos: { estado: 'hecha' } }),
    R('h2', 'HU-02 · Buscar', { relaciones: [{ tipo: 'depende_de', a: 'adr1' }] }),
    R('h3', 'HU-03 · Grafo', { metacampos: { estado: 'pospuesta' } }),
    R('h4', 'Historia sin código', { metacampos: { rol: 'historia' } }),
    R('t1', 'extraer.mjs', { metacampos: { historia: 'HU-01', estado: 'hecha' } }),
    R('t2', 'Prueba de acceso a Graph', { metacampos: { historia: 'hu-01', estado: 'hecha' } }), // es tarea aunque su título diga «Prueba»
    R('t3', 'Buscador', { metacampos: { estado: 'hecha' }, relaciones: [{ tipo: 'implementa', a: 'h2' }] }),
    R('t4', 'Pendiente', { metacampos: { historia: 'HU-02', estado: 'pendiente' } }),
    R('p1', 'extraer.test.mjs', { relaciones: [{ tipo: 'verifica', a: 't1' }] }),
    R('p2', 'Aceptación HU-02', { metacampos: { rol: 'prueba' }, relaciones: [{ tipo: 'verifica', a: 'h2' }] }),
    R('adr1', 'ADR 0001 · ¿Dónde guardar?', { tipo: 'decision' }),
    R('o1', 'Markdown', { tipo: 'opcion', padres: ['adr1'], relaciones: [{ tipo: 'evidencia', a: 'h1', sentido: 'a_favor' }] }),
    R('adr2', 'ADR 0008 · ¿Cómo proteger?', { tipo: 'decision' }),
    R('o2', 'Solo local', { tipo: 'opcion', padres: ['adr2'] }),
    R('d1', '¿Construir el grafo?', { tipo: 'decision' }),
  ];
}

test('reconoce historias, tareas, pruebas y ADR por sus reglas (G-18)', () => {
  const t = trazabilidad(proyecto());
  assert.deepEqual(titulos(t.historias), ['HU-01 · Importar', 'HU-02 · Buscar', 'HU-03 · Grafo', 'Historia sin código']);
  assert.deepEqual(titulos(t.pruebas), ['Aceptación HU-02', 'extraer.test.mjs'], '«Prueba de acceso…» es una tarea, no una prueba');
  assert.deepEqual(titulos(t.adrs), ['ADR 0001 · ¿Dónde guardar?', 'ADR 0008 · ¿Cómo proteger?'], 'una decisión sin «ADR NNNN» no es un ADR');
  assert.equal(codigoDeHistoria({ titulo: 'hu-7 · algo' }), 'HU-7');
  assert.deepEqual(titulos(t.historiasDeTarea('t2')), ['HU-01 · Importar'], 'el código se compara sin distinguir mayúsculas');
});

test('una historia muestra sus tareas, las pruebas que la cubren y los ADR de los que depende (G-18.1)', () => {
  const t = trazabilidad(proyecto());
  const uno = t.de('h1');
  assert.deepEqual(titulos(uno.tareas), ['Prueba de acceso a Graph', 'extraer.mjs']);
  assert.deepEqual(titulos(uno.pruebas), ['extraer.test.mjs'], 'una prueba de una de sus tareas también la cubre');
  assert.deepEqual(uno.adrs, []);
  const dos = t.de('h2');
  assert.deepEqual(titulos(dos.tareas), ['Buscador', 'Pendiente'], 'por «Implementa a» y por el metacampo');
  assert.deepEqual(titulos(dos.pruebas), ['Aceptación HU-02']);
  assert.deepEqual(titulos(dos.adrs), ['ADR 0001 · ¿Dónde guardar?']);
});

test('«Huecos» lista historias sin tareas, ADR sin evidencia y tareas hechas sin prueba (G-18.2)', () => {
  const { huecos, total } = trazabilidad(proyecto());
  assert.deepEqual(titulos(huecos.historiasSinTareas), ['Historia sin código'], 'la pospuesta no cuenta');
  assert.deepEqual(titulos(huecos.adrSinEvidencia), ['ADR 0008 · ¿Cómo proteger?']);
  assert.deepEqual(titulos(huecos.tareasSinPrueba), ['Prueba de acceso a Graph'], 't1 tiene prueba propia y t3 la tiene por su historia; t4 no está hecha');
  assert.equal(total, 3);
});

test('al conectar lo que faltaba, el caso sale de «Huecos» (G-18.3)', () => {
  const datos = proyecto();
  const por = (id) => datos.find((r) => r.id === id);
  por('p1').relaciones.push({ tipo: 'verifica', a: 't2' });
  por('o2').relaciones.push({ tipo: 'evidencia', a: 'h1', sentido: 'en_contra' });
  datos.push(R('t5', 'Tarea nueva', { relaciones: [{ tipo: 'implementa', a: 'h4' }] }));
  const { huecos, total } = trazabilidad(datos);
  assert.deepEqual([huecos.historiasSinTareas, huecos.adrSinEvidencia, huecos.tareasSinPrueba], [[], [], []]);
  assert.equal(total, 0);
});

test('acepta un Map de recursos y no se confunde con datos incompletos', () => {
  const t = trazabilidad(new Map([['x', { id: 'x', titulo: 'HU-09 · Suelta' }], ['y', { id: 'y', tipo: 'decision' }]]));
  assert.equal(t.huecos.historiasSinTareas.length, 1);
  assert.equal(t.adrs.length, 0);
  assert.deepEqual(t.de('no-existe'), { tareas: [], pruebas: [], adrs: [] });
});
