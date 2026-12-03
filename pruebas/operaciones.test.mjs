// G-05 · Operaciones de varios archivos que se recuperan si se cortan, y G-06 · «Deshacer» que sobrevive al reinicio
// (ADR 0018). Sobre carpetas temporales, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { leerRecurso } from '../servidor.mjs';
import { crearDiario, MAX_HISTORIAL } from '../operaciones.mjs';
import { arrancar, ejemplo, PNG } from './ayuda.mjs';

async function con(recursos, fn, opciones = {}) {
  const s = await arrancar(recursos, opciones);
  try { await fn(s); } finally { await s.terminar(); }
}
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const parchar = (s, id, cuerpo) => s.pedir(`/api/recursos/${id}`, { metodo: 'PATCH', cuerpo });
const textos = (s, nombres) => Promise.all(nombres.map(s.leer));
const enCurso = async (s) => (await s.listar('_operaciones')).filter((f) => f.startsWith('en-curso-'));
const operaciones = async (s) => (await s.pedir('/api/operaciones')).datos;

// ---------- El diario, sin servidor ----------

test('el diario revierte en orden inverso, también un archivo que se escribe después de moverlo', async () => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), 'telarana-diario-'));
  try {
    await mkdir(path.join(raiz, 'recursos'));
    await writeFile(path.join(raiz, 'recursos', 'x.md'), 'A');
    await writeFile(path.join(raiz, 'recursos', 'y.md'), 'Y');
    const diario = crearDiario(raiz);
    const op = await diario.iniciar({ tipo: 'prueba', descripcion: 'Prueba' }, [
      { escribir: 'recursos/y.md' }, { desde: 'recursos/x.md', hasta: '_papelera/x.md' }, { escribir: '_papelera/x.md' }, { escribir: 'recursos/nuevo.md' },
    ]);
    const anotado = JSON.parse(await readFile(path.join(raiz, '_operaciones', `en-curso-${op.id}.json`), 'utf8'));
    assert.deepEqual(anotado.pasos.map((p) => ('archivo' in p ? p.antes : `${p.desde}→${p.hasta}`)), ['Y', 'recursos/x.md→_papelera/x.md', 'A', null], 'el «antes» de lo movido es el archivo movido; lo nuevo no tenía');
    await writeFile(path.join(raiz, 'recursos', 'y.md'), 'Y2');
    await mkdir(path.join(raiz, '_papelera'));
    await writeFile(path.join(raiz, '_papelera', 'x.md'), 'A');
    await rm(path.join(raiz, 'recursos', 'x.md'));
    await writeFile(path.join(raiz, '_papelera', 'x.md'), 'B');
    await writeFile(path.join(raiz, 'recursos', 'nuevo.md'), 'N');
    await op.revertir();
    assert.deepEqual((await readdir(path.join(raiz, 'recursos'))).sort(), ['x.md', 'y.md']);
    assert.equal(await readFile(path.join(raiz, 'recursos', 'x.md'), 'utf8'), 'A');
    assert.equal(await readFile(path.join(raiz, 'recursos', 'y.md'), 'utf8'), 'Y');
    assert.deepEqual(await readdir(path.join(raiz, '_papelera')), []);
    assert.deepEqual(await readdir(path.join(raiz, '_operaciones')), [], 'la anotación se quita');
    assert.throws(() => diario.absoluta('../fuera.md'), /fuera de la carpeta/);
  } finally { await rm(raiz, { recursive: true, force: true }); }
});

// ---------- G-05 · Recuperación ----------

test('G-05.3 un error a mitad de anidar en lote revierte lo que ya se había escrito', () => con(ejemplo(), async (s) => {
  const nombres = ['c4 (1).md', 'suelto (3).md', 'puertos (2).md'];
  const antes = await textos(s, nombres);
  const r = await post(s, '/api/anidar', { ids: ['r1', 'r3', 'r2'], padre: 'tema-c' });
  assert.equal(r.estado, 500);
  assert.deepEqual(await textos(s, nombres), antes, 'el primero ya escrito volvió a como estaba');
  assert.deepEqual(await enCurso(s), []);
  const indice = new Map((await s.pedir('/api/recursos')).datos.map((x) => [x.id, x]));
  assert.deepEqual(indice.get('r1').padres, ['tema-a'], 'el índice tampoco queda a medias');
  assert.deepEqual((await operaciones(s)).operaciones, [], 'lo revertido no entra al historial');
}, { fallarAlEscribir: (nombre) => nombre === 'suelto (3).md' }));

test('G-05.3 un error al mover a la papelera revierte la eliminación completa, con los hijos reubicados', () => con(ejemplo(), async (s) => {
  const antes = await textos(s, ['puertos (2).md', 'Hexagonal.md', 'imagen (4).md']);
  const r = await post(s, '/api/eliminar', { ids: ['tema-b', 'r4'], hijos: 'bandeja' });
  assert.equal(r.estado, 500);
  assert.deepEqual(await textos(s, ['puertos (2).md', 'Hexagonal.md', 'imagen (4).md']), antes);
  assert.deepEqual(await s.listar('imagenes'), ['aaaa.png']);
  assert.deepEqual(await s.listar('_papelera'), []);
}, { otros: { 'imagenes/aaaa.png': PNG }, fallarAlEscribir: (nombre) => nombre === 'aaaa.png' }));

test('G-05.1 y .2 una operación cortada a mitad se revierte al arrancar, y se dice cuál era y qué se hizo', () => con(ejemplo(), async (s) => {
  const antes = await textos(s, ['c4 (1).md', 'suelto (3).md']);
  // Lo que deja un proceso que se corta: la anotación y solo el primero de los dos archivos escrito.
  const nuevo = await s.reiniciar({}, async () => {
    await crearDiario(s.datos).iniciar({ tipo: 'mover', descripcion: 'Mover 2 recursos a «Pruebas»' }, [
      { escribir: 'recursos/c4 (1).md' }, { escribir: 'recursos/suelto (3).md' },
    ]);
    await writeFile(path.join(s.datos, 'recursos', 'c4 (1).md'), antes[0].replace('["tema-a"]', '["tema-c"]'));
    await writeFile(path.join(s.datos, 'recursos', 'c4 (1).md.0a1b2c3d.tmp'), 'temporal de una escritura cortada');
  });
  assert.deepEqual(await textos(s, ['c4 (1).md', 'suelto (3).md']), antes);
  assert.equal(nuevo.recuperadas.length, 1);
  assert.equal(nuevo.recuperadas[0].accion, 'revertida');
  assert.match(nuevo.recuperadas[0].mensaje, /«Mover 2 recursos a «Pruebas»» quedó a medias y se revirtió: sus 2 archivos volvieron a como estaban/);
  assert.deepEqual((await operaciones(s)).recuperadas.map((x) => x.accion), ['revertida'], 'la interfaz también lo recibe');
  assert.deepEqual(await enCurso(s), []);
  assert.deepEqual((await s.listar('recursos')).filter((f) => f.endsWith('.tmp')), [], 'el temporal se quitó');
}));

test('G-05.1 una eliminación cortada a mitad devuelve a su lugar lo que ya estaba en la papelera', () => con(ejemplo(), async (s) => {
  const texto = await s.leer('c4 (1).md');
  const nuevo = await s.reiniciar({}, async () => {
    await crearDiario(s.datos).iniciar({ tipo: 'eliminar', descripcion: 'Eliminar 2 recursos' }, [
      { desde: 'recursos/c4 (1).md', hasta: '_papelera/c4 (1).md' }, { desde: 'recursos/suelto (3).md', hasta: '_papelera/suelto (3).md' },
    ]);
    await mkdir(path.join(s.datos, '_papelera'));
    await writeFile(path.join(s.datos, '_papelera', 'c4 (1).md'), texto);
    await rm(path.join(s.datos, 'recursos', 'c4 (1).md'));
  });
  assert.equal(nuevo.recuperadas[0].accion, 'revertida');
  assert.ok((await s.listar('recursos')).includes('c4 (1).md'));
  assert.deepEqual(await s.listar('_papelera'), []);
  assert.equal(nuevo.recursos, 7);
}));

test('G-05.1 una operación que se cortó justo después de terminar no se revierte: solo se cierra', () => con(ejemplo(), async (s) => {
  const { datos } = await parchar(s, 'r1', { titulo: 'Título nuevo' });
  // Se simula el corte entre guardar el historial y quitar la anotación: la anotación vuelve a estar.
  const registro = JSON.parse(await readFile(path.join(s.datos, '_operaciones', 'historial', `${datos.operacion}.json`), 'utf8'));
  const { despues, ...sinDespues } = registro.pasos[0];
  await writeFile(path.join(s.datos, '_operaciones', `en-curso-${registro.id}.json`), JSON.stringify({ ...registro, pasos: [sinDespues] }));
  assert.ok(despues.includes('Título nuevo'));
  const nuevo = await s.reiniciar();
  assert.equal(nuevo.recuperadas[0].accion, 'terminada');
  assert.equal(leerRecurso(await s.leer('c4 (1).md')).campos.titulo, 'Título nuevo');
  assert.deepEqual(await enCurso(s), []);
}));

test('G-05 crear una consecuencia que falla al escribir su etapa no deja la consecuencia suelta', () => con(ejemplo(), async (s) => {
  const d = (await post(s, '/api/recursos', { tipo: 'decision', titulo: 'Decisión de prueba' })).datos;
  const o = (await post(s, '/api/recursos', { tipo: 'opcion', titulo: 'Opción de prueba', decision: d.id })).datos;
  const archivos = await s.listar('recursos');
  const etapa = (await s.pedir(`/api/recursos/${o.id}`)).datos.archivoMd;
  await s.reiniciar({ fallarAlEscribir: (nombre) => nombre === etapa });
  const r = await post(s, '/api/recursos', { tipo: 'consecuencia', titulo: 'Consecuencia suelta', desde: o.id });
  assert.equal(r.estado, 500);
  assert.deepEqual(await s.listar('recursos'), archivos);
  assert.equal((await s.pedir('/api/recursos')).datos.some((x) => x.titulo === 'Consecuencia suelta'), false);
}));

// ---------- G-06 · «Deshacer» persistente ----------

test('G-06.1 una eliminación se deshace desde el historial después de reiniciar el servidor', () => con(ejemplo(), async (s) => {
  const antes = await textos(s, ['c4 (1).md', 'imagen (4).md']);
  const { datos } = await post(s, '/api/eliminar', { ids: ['r1', 'r4'] });
  await s.reiniciar();
  const { operaciones: lista } = await operaciones(s);
  assert.deepEqual(lista.map((o) => [o.id, o.descripcion, o.sePuede]), [[datos.lote, 'Eliminar 2 recursos', true]]);
  const r = await post(s, '/api/deshacer', { id: datos.lote });
  assert.equal(r.estado, 200, r.texto);
  assert.deepEqual(r.datos, { restaurados: 2 });
  assert.deepEqual(await textos(s, ['c4 (1).md', 'imagen (4).md']), antes);
  assert.deepEqual(await s.listar('imagenes'), ['aaaa.png']);
  const despues = (await operaciones(s)).operaciones[0];
  assert.equal(despues.deshecha, true);
  assert.equal(despues.sePuede, false);
  assert.equal((await post(s, '/api/deshacer', { id: datos.lote })).datos.error, 'Esa operación ya se deshizo.');
}, { otros: { 'imagenes/aaaa.png': PNG } }));

test('G-06.2 editar título, padres, metacampos o notas se deshace y el recurso vuelve a como estaba', () => con(ejemplo(), async (s) => {
  const original = await s.leer('c4 (1).md');
  for (const cambio of [{ titulo: 'Otro título' }, { padres: ['tema-c'] }, { metacampos: { prioridad: 'baja', estado: 'leído' } }, { cuerpo: 'Notas nuevas.' }]) {
    const { datos } = await parchar(s, 'r1', cambio);
    assert.ok(datos.operacion, JSON.stringify(cambio));
    assert.notEqual(await s.leer('c4 (1).md'), original);
    const r = await post(s, '/api/deshacer', { id: datos.operacion });
    assert.equal(r.estado, 200, r.texto);
    assert.equal(await s.leer('c4 (1).md'), original, JSON.stringify(cambio));
    assert.equal((await s.pedir('/api/recursos/r1')).datos.titulo, 'Guía del modelo C4', 'el índice también vuelve');
  }
  const descripciones = (await operaciones(s)).operaciones.map((o) => o.descripcion);
  assert.deepEqual(descripciones, ['Cambiar las notas de «Guía del modelo C4»', 'Cambiar los metacampos de «Guía del modelo C4»', 'Cambiar los temas de «Guía del modelo C4»', 'Cambiar el título de «Guía del modelo C4»']);
  assert.equal((await parchar(s, 'r1', { titulo: 'Guía del modelo C4' })).datos.operacion, null, 'sin cambios no se anota nada');
}));

test('G-06.2 anidar y mover en lote se deshacen', () => con(ejemplo(), async (s) => {
  const nombres = ['c4 (1).md', 'suelto (3).md', 'puertos (2).md'];
  const antes = await textos(s, nombres);
  const agregar = await post(s, '/api/anidar', { ids: ['r1', 'r3'], padre: 'tema-c' });
  assert.match((await operaciones(s)).operaciones[0].descripcion, /^Agregar 2 recursos a «Pruebas»$/);
  await post(s, '/api/deshacer', { id: agregar.datos.operacion });
  const mover = await post(s, '/api/anidar', { ids: ['r2'], padre: 'tema-a', quitar: 'tema-b' });
  assert.equal((await operaciones(s)).operaciones[0].descripcion, 'Mover «Puertos y adaptadores» a «Arquitectura»');
  await post(s, '/api/deshacer', { id: mover.datos.operacion });
  assert.deepEqual(await textos(s, nombres), antes);
}));

test('G-06.3 si el recurso cambió después, deshacer se rechaza con un mensaje y no pisa el cambio', () => con(ejemplo(), async (s) => {
  const titulo = (await parchar(s, 'r1', { titulo: 'Primero' })).datos.operacion;
  const notas = (await parchar(s, 'r1', { cuerpo: 'Notas posteriores.' })).datos.operacion;
  const despuesDeLasNotas = await s.leer('c4 (1).md');
  const r = await post(s, '/api/deshacer', { id: titulo });
  assert.equal(r.estado, 409);
  assert.equal(r.datos.error, 'No se deshizo: «Primero» cambió después de esta operación, y deshacerla pisaría ese cambio.');
  assert.equal(await s.leer('c4 (1).md'), despuesDeLasNotas);
  const lista = (await operaciones(s)).operaciones;
  assert.deepEqual(lista.map((o) => o.sePuede), [true, false], 'el historial dice cuál se puede y cuál no');
  assert.match(lista[1].motivo, /cambió después/);
  // deshaciendo en orden inverso, las dos se pueden
  assert.equal((await post(s, '/api/deshacer', { id: notas })).estado, 200);
  assert.equal((await post(s, '/api/deshacer', { id: titulo })).estado, 200);
  assert.equal(leerRecurso(await s.leer('c4 (1).md')).campos.titulo, 'Guía del modelo C4');
}));

test('G-06.3 una eliminación ya no se deshace si su archivo salió de la papelera', () => con(ejemplo(), async (s) => {
  const { datos } = await post(s, '/api/eliminar', { ids: ['r1'] });
  await post(s, '/api/papelera/restaurar', { archivos: ['c4 (1).md'] });
  const r = await post(s, '/api/deshacer', { id: datos.lote });
  assert.equal(r.estado, 404);
  assert.match(r.datos.error, /ya no está en la papelera/);
}));

test('restaurar desde la papelera también se deshace, con los padres como estaban en la papelera', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r1'] });
  await post(s, '/api/eliminar', { ids: ['tema-a'], hijos: 'bandeja' });
  const enPapelera = await readFile(path.join(s.datos, '_papelera', 'c4 (1).md'), 'utf8');
  await post(s, '/api/papelera/restaurar', { archivos: ['c4 (1).md'] });
  assert.deepEqual(leerRecurso(await s.leer('c4 (1).md')).campos.padres, [], 'su tema ya no existe: no queda colgando');
  const restaurar = (await operaciones(s)).operaciones[0];
  assert.equal(restaurar.descripcion, 'Restaurar «Guía del modelo C4» de la papelera');
  assert.equal((await post(s, '/api/deshacer', { id: restaurar.id })).estado, 200);
  assert.equal(await readFile(path.join(s.datos, '_papelera', 'c4 (1).md'), 'utf8'), enPapelera);
  assert.equal((await s.listar('recursos')).includes('c4 (1).md'), false);
}));

test('el historial guarda las últimas operaciones y descarta las más viejas', () => con(ejemplo(), async (s) => {
  for (let i = 0; i < MAX_HISTORIAL + 2; i++) await parchar(s, 'r3', { cuerpo: `Versión ${i}` });
  const lista = (await operaciones(s)).operaciones;
  assert.equal(lista.length, MAX_HISTORIAL);
  assert.equal((await s.listar('_operaciones/historial')).length, MAX_HISTORIAL);
  assert.equal(lista[0].sePuede, true, 'la más reciente primero');
}));

test('deshacer exige la cabecera propia y un id que exista', () => con(ejemplo(), async (s) => {
  const { datos } = await post(s, '/api/eliminar', { ids: ['r1'] });
  assert.equal((await s.pedir('/api/deshacer', { metodo: 'POST', cuerpo: { id: datos.lote }, cabeceras: { 'X-Telarana': '0' } })).estado, 403);
  assert.equal((await post(s, '/api/deshacer', { id: '../../secreto' })).estado, 404);
  assert.equal((await post(s, '/api/deshacer', { id: 'no-existe' })).estado, 404);
}));
