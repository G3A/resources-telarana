// G-56 · «Deshacer» en Futuros y en las relaciones (ADR 0018, ampliado). Relacionar, conectar o quitar evidencia,
// descartar, reabrir, elegir y quitar la elección quedan en el historial y se deshacen como las demás operaciones.
// Sobre carpetas temporales, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { leerRecurso } from '../servidor.mjs';
import { arrancar, ejemplo } from './ayuda.mjs';

async function con(recursos, fn) {
  const s = await arrancar(recursos);
  try { await fn(s); } finally { await s.terminar(); }
}
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const crear = async (s, cuerpo) => {
  const r = await post(s, '/api/recursos', cuerpo);
  assert.equal(r.estado, 201, r.texto);
  return r.datos;
};
const archivoDe = async (s, id) => (await s.pedir(`/api/recursos/${id}`)).datos.archivoMd;
const textoDe = async (s, id) => s.leer(await archivoDe(s, id));
const operaciones = async (s) => (await s.pedir('/api/operaciones')).datos.operaciones;
const enCurso = async (s) => (await s.listar('_operaciones')).filter((f) => f.startsWith('en-curso-'));

async function decisionDeEjemplo(s) {
  const d = await crear(s, { tipo: 'decision', titulo: '¿Dónde guardo los recursos?', clase: 'tecnica', padres: ['tema-a'] });
  const md = await crear(s, { tipo: 'opcion', titulo: 'Archivos Markdown', decision: d.id });
  const pg = await crear(s, { tipo: 'opcion', titulo: 'PostgreSQL', decision: d.id });
  const git = await crear(s, { tipo: 'consecuencia', titulo: 'Versiono con git', desde: md.id });
  return { d, md, pg, git };
}

// Hace la operación, comprueba que trae su «operacion» y que el historial la lista con su descripción; devuelve el id.
async function hacer(s, ruta, cuerpo, descripcion) {
  const r = await post(s, ruta, cuerpo);
  assert.equal(r.estado, 200, r.texto);
  assert.ok(r.datos.operacion, `${ruta} devuelve el id de la operación`);
  assert.ok(r.datos.id, 'y el recurso que cambió');
  const [ultima] = await operaciones(s);
  assert.equal(ultima.id, r.datos.operacion);
  assert.equal(ultima.descripcion, descripcion);
  assert.equal(ultima.sePuede, true);
  return r.datos.operacion;
}

// ---------- G-56.1 y .2 · Cada una queda en el historial y se deshace, también después de reiniciar ----------

test('G-56.1 y .2 relacionar dos recursos y quitar la relación se deshacen después de reiniciar', () => con(ejemplo(), async (s) => {
  const antes = await s.leer('c4 (1).md');
  const op = await hacer(s, '/api/relaciones', { de: 'r1', tipo: 'implementa', a: 'r2' }, 'Relacionar: «Guía del modelo C4» implementa a «Puertos y adaptadores»');
  const conRelacion = await s.leer('c4 (1).md');
  assert.notEqual(conRelacion, antes);
  await s.reiniciar();
  const r = await post(s, '/api/deshacer', { id: op });
  assert.equal(r.estado, 200, r.texto);
  assert.equal(await s.leer('c4 (1).md'), antes, 'el archivo vuelve exacto');
  assert.deepEqual((await s.pedir('/api/recursos/r1')).datos.relaciones, [], 'y el índice también');

  await post(s, '/api/relaciones', { de: 'r1', tipo: 'relacionado', a: 'r3' });
  const conOtra = await s.leer('c4 (1).md');
  const quitar = await hacer(s, '/api/relaciones/quitar', { de: 'r1', tipo: 'relacionado', a: 'r3' }, 'Quitar la relación: «Guía del modelo C4» relacionado con «Texto suelto»');
  await s.reiniciar();
  assert.equal((await post(s, '/api/deshacer', { id: quitar })).estado, 200);
  assert.equal(await s.leer('c4 (1).md'), conOtra);
  assert.equal((await operaciones(s)).find((o) => o.id === quitar).deshecha, true);
}));

test('G-56.1 y .2 conectar, cambiar y quitar evidencia, conexiones y enlaces se deshacen', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git } = await decisionDeEjemplo(s);
  const sub = await crear(s, { tipo: 'decision', titulo: '¿Qué formato de fecha?', clase: 'tecnica', padres: ['tema-a'] });
  const casos = [
    ['/api/relaciones', { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' }, 'Conectar «Guía del modelo C4» como evidencia a favor de «Archivos Markdown»'],
    ['/api/relaciones', { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'en_contra' }, 'Cambiar la evidencia «Guía del modelo C4» de «Archivos Markdown» a en contra'],
    ['/api/relaciones/quitar', { de: md.id, tipo: 'evidencia', a: 'r1' }, 'Quitar la evidencia «Guía del modelo C4» de «Archivos Markdown»'],
    ['/api/relaciones', { de: md.id, tipo: 'lleva_a', a: git.id, condicion: 'Si somos pocos' }, 'Cambiar la conexión de «Archivos Markdown» con «Versiono con git»'],
    ['/api/relaciones/quitar', { de: md.id, tipo: 'lleva_a', a: git.id }, 'Quitar la conexión de «Archivos Markdown» con «Versiono con git»'],
    ['/api/relaciones', { de: pg.id, tipo: 'lleva_a', a: git.id }, 'Conectar «PostgreSQL» con «Versiono con git»'],
    ['/api/relaciones', { de: pg.id, tipo: 'abre', a: sub.id }, 'Enlazar «PostgreSQL» con la decisión «¿Qué formato de fecha?»'],
    ['/api/relaciones/quitar', { de: pg.id, tipo: 'abre', a: sub.id }, 'Quitar el enlace de «PostgreSQL» con la decisión «¿Qué formato de fecha?»'],
  ];
  const hechas = [];
  for (const [ruta, cuerpo, descripcion] of casos) {
    const antes = await textoDe(s, cuerpo.de);
    hechas.push({ id: await hacer(s, ruta, cuerpo, descripcion), de: cuerpo.de, antes });
  }
  await s.reiniciar();
  // De la última a la primera: cada una deja el archivo como estaba justo antes de ella.
  for (const { id, de, antes } of hechas.reverse()) {
    const r = await post(s, '/api/deshacer', { id });
    assert.equal(r.estado, 200, r.texto);
    assert.equal(await textoDe(s, de), antes);
  }
  assert.equal((await s.pedir(`/api/recursos/${md.id}`)).datos.relaciones.length, 1, 'md vuelve a llevar solo a «Versiono con git», sin condición');
}));

test('G-56.1 y .2 descartar y reabrir una etapa se deshacen', () => con(ejemplo(), async (s) => {
  const { pg } = await decisionDeEjemplo(s);
  const abierta = await textoDe(s, pg.id);
  const descarte = await hacer(s, '/api/futuros/descartar', { etapa: pg.id, motivo: 'Demasiado mantenimiento' }, 'Descartar «PostgreSQL»');
  const descartada = await textoDe(s, pg.id);
  const reapertura = await hacer(s, '/api/futuros/reabrir', { etapa: pg.id }, 'Reabrir «PostgreSQL»');
  await s.reiniciar();
  assert.equal((await post(s, '/api/deshacer', { id: reapertura })).estado, 200);
  assert.equal(await textoDe(s, pg.id), descartada);
  assert.equal((await s.pedir(`/api/recursos/${pg.id}`)).datos.descartada.motivo, 'Demasiado mantenimiento');
  assert.equal((await post(s, '/api/deshacer', { id: descarte })).estado, 200);
  assert.equal(await textoDe(s, pg.id), abierta);
  assert.equal((await s.pedir(`/api/recursos/${pg.id}`)).datos.descartada, null);
}));

// ---------- G-56.5 · Deshacer una elección deja la decisión como estaba, con su historial ----------

test('G-56.1, .2 y .5 elegir y quitar la elección se deshacen, con el historial de elecciones como estaba', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git } = await decisionDeEjemplo(s);
  await post(s, '/api/futuros/elegir', { decision: d.id, camino: [pg.id], motivo: 'Lo primero' });
  await post(s, '/api/futuros/quitar-eleccion', { decision: d.id, motivo: 'Cambió el equipo' });
  const conHistorial = await textoDe(s, d.id);
  const eleccion = await hacer(s, '/api/futuros/elegir', { decision: d.id, camino: [md.id, git.id], motivo: 'Sin mantenimiento' }, 'Elegir «Archivos Markdown → Versiono con git» en «¿Dónde guardo los recursos?»');
  const elegida = await textoDe(s, d.id);
  const reapertura = await hacer(s, '/api/futuros/quitar-eleccion', { decision: d.id, motivo: 'Otra vez' }, 'Reabrir la decisión «¿Dónde guardo los recursos?»');
  assert.equal(leerRecurso(await textoDe(s, d.id)).campos.historial.length, 2);
  await s.reiniciar();

  assert.equal((await post(s, '/api/deshacer', { id: reapertura })).estado, 200);
  assert.equal(await textoDe(s, d.id), elegida, 'vuelve la elección y el historial pierde la reapertura');
  let decision = (await s.pedir(`/api/recursos/${d.id}`)).datos;
  assert.deepEqual(decision.elegido.camino, [md.id, git.id]);
  assert.equal(decision.historial.length, 1);

  assert.equal((await post(s, '/api/deshacer', { id: eleccion })).estado, 200);
  assert.equal(await textoDe(s, d.id), conHistorial, 'la decisión queda abierta, con la elección anterior en su historial');
  decision = (await s.pedir(`/api/recursos/${d.id}`)).datos;
  assert.equal(decision.elegido, null);
  assert.deepEqual(decision.historial.map((x) => [x.camino, x.motivo, x.motivoReapertura]), [[[pg.id], 'Lo primero', 'Cambió el equipo']]);
}));

test('G-56.5 deshacer una elección que reemplazó a otra devuelve la anterior', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git } = await decisionDeEjemplo(s);
  await post(s, '/api/futuros/elegir', { decision: d.id, camino: [pg.id], motivo: 'Lo primero' });
  const primera = await textoDe(s, d.id);
  const segunda = (await post(s, '/api/futuros/elegir', { decision: d.id, camino: [md.id, git.id] })).datos.operacion;
  assert.equal((await post(s, '/api/deshacer', { id: segunda })).estado, 200);
  assert.equal(await textoDe(s, d.id), primera);
  assert.deepEqual((await s.pedir(`/api/recursos/${d.id}`)).datos.elegido.camino, [pg.id]);
}));

// ---------- G-56.3 · Se niega si el archivo cambió después ----------

test('G-56.3 si el recurso cambió después, deshacer se niega, dice por qué y no pisa el cambio', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git } = await decisionDeEjemplo(s);
  const evidencia = (await post(s, '/api/relaciones', { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' })).datos.operacion;
  await post(s, '/api/futuros/descartar', { etapa: md.id, motivo: 'Por ahora no' });
  const despues = await textoDe(s, md.id);
  const r = await post(s, '/api/deshacer', { id: evidencia });
  assert.equal(r.estado, 409);
  assert.equal(r.datos.error, 'No se deshizo: «Archivos Markdown» cambió después de esta operación, y deshacerla pisaría ese cambio.');
  assert.equal(await textoDe(s, md.id), despues);
  const fila = (await operaciones(s)).find((o) => o.id === evidencia);
  assert.equal(fila.sePuede, false);
  assert.match(fila.motivo, /cambió después/);

  // Lo mismo con una elección: si la decisión se editó después, no se deshace.
  const eleccion = (await post(s, '/api/futuros/elegir', { decision: d.id, camino: [pg.id] })).datos.operacion;
  await s.pedir(`/api/recursos/${d.id}`, { metodo: 'PATCH', cuerpo: { cuerpo: 'Notas posteriores.' } });
  assert.equal((await post(s, '/api/deshacer', { id: eleccion })).estado, 409);
  assert.ok(git);
}));

test('G-56.3 no se deshace lo que dejaría Futuros incoherente: lo explica', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git } = await decisionDeEjemplo(s);
  // Reabrir una etapa y después elegir un futuro que pasa por ella: deshacer la reapertura la volvería a descartar.
  await post(s, '/api/futuros/descartar', { etapa: pg.id, motivo: 'No' });
  const reapertura = (await post(s, '/api/futuros/reabrir', { etapa: pg.id })).datos.operacion;
  await post(s, '/api/futuros/elegir', { decision: d.id, camino: [pg.id] });
  const antes = await textoDe(s, pg.id);
  let r = await post(s, '/api/deshacer', { id: reapertura });
  assert.equal(r.estado, 409);
  assert.equal(r.datos.error, 'No se deshizo: «PostgreSQL» es parte del futuro elegido de «¿Dónde guardo los recursos?»; quita primero la elección.');
  assert.equal(await textoDe(s, pg.id), antes);

  // Quitar la elección y después descartar una etapa del camino: deshacer la reapertura elegiría un futuro descartado.
  const quitar = (await post(s, '/api/futuros/quitar-eleccion', { decision: d.id })).datos.operacion;
  await post(s, '/api/futuros/descartar', { etapa: pg.id, motivo: 'Ahora sí, no' });
  r = await post(s, '/api/deshacer', { id: quitar });
  assert.equal(r.estado, 409);
  assert.equal(r.datos.error, 'No se deshizo: el futuro que estaba elegido pasa por «PostgreSQL», que ahora está descartada; reábrela antes.');
  assert.equal((await s.pedir(`/api/recursos/${d.id}`)).datos.elegido, null);
  assert.equal((await operaciones(s)).find((o) => o.id === quitar).sePuede, false, 'el historial tampoco la ofrece');

  // Quitar un reemplazo y después reemplazar al revés: deshacer formaría un ciclo de reemplazos.
  await post(s, '/api/relaciones', { de: 'r1', tipo: 'reemplaza', a: 'r2' });
  const sinReemplazo = (await post(s, '/api/relaciones/quitar', { de: 'r1', tipo: 'reemplaza', a: 'r2' })).datos.operacion;
  await post(s, '/api/relaciones', { de: 'r2', tipo: 'reemplaza', a: 'r1' });
  r = await post(s, '/api/deshacer', { id: sinReemplazo });
  assert.equal(r.estado, 409);
  assert.match(r.datos.error, /^No se deshizo: se formaría un ciclo de reemplazos\.$/);
  assert.ok(md && git);
}));

// ---------- G-56.4 · Una operación cortada a mitad se revierte al arrancar ----------

test('G-56.4 una elección, un descarte o una relación cortados a mitad se revierten al arrancar', () => con(ejemplo(), async (s) => {
  const { d, md, pg } = await decisionDeEjemplo(s);
  const casos = [
    ['/api/futuros/elegir', { decision: d.id, camino: [pg.id] }, d.id],
    ['/api/futuros/descartar', { etapa: md.id, motivo: 'No' }, md.id],
    ['/api/relaciones', { de: 'r1', tipo: 'depende_de', a: 'r3' }, 'r1'],
  ];
  for (const [ruta, cuerpo, id] of casos) {
    const antes = await textoDe(s, id);
    const { operacion } = (await post(s, ruta, cuerpo)).datos;
    const despues = await textoDe(s, id);
    assert.notEqual(despues, antes);
    // Lo que deja un proceso que se corta después de escribir el archivo y antes de pasar la operación al historial:
    // la anotación «en curso», tal como se escribió antes de empezar, y el archivo ya cambiado.
    const historial = path.join(s.datos, '_operaciones', 'historial', `${operacion}.json`);
    const nuevo = await s.reiniciar({}, async () => {
      const registro = JSON.parse(await readFile(historial, 'utf8'));
      await unlink(historial);
      const pasos = registro.pasos.map(({ despues: _, ...p }) => p);
      await writeFile(path.join(s.datos, '_operaciones', `en-curso-${operacion}.json`), JSON.stringify({ ...registro, pasos }));
    });
    assert.equal(nuevo.recuperadas.length, 1);
    assert.equal(nuevo.recuperadas[0].accion, 'revertida');
    assert.match(nuevo.recuperadas[0].mensaje, /quedó a medias y se revirtió: su archivo volvió a como estaba/);
    assert.equal(await textoDe(s, id), antes, ruta);
    assert.deepEqual(await enCurso(s), []);
  }
}));

test('G-56.4 si escribir falla a mitad, la operación se revierte y no entra al historial', async () => {
  const s = await arrancar(ejemplo(), { fallarAlEscribir: (nombre) => nombre === 'c4 (1).md' });
  try {
    const antes = await s.leer('c4 (1).md');
    assert.equal((await post(s, '/api/relaciones', { de: 'r1', tipo: 'implementa', a: 'r2' })).estado, 500);
    assert.equal(await s.leer('c4 (1).md'), antes);
    assert.deepEqual(await operaciones(s), []);
    assert.deepEqual(await enCurso(s), []);
  } finally { await s.terminar(); }
});

test('crear una consecuencia desde una etapa sigue siendo una sola operación, sin anotaciones anidadas', () => con(ejemplo(), async (s) => {
  const { md } = await decisionDeEjemplo(s);
  await crear(s, { tipo: 'consecuencia', titulo: 'Otra consecuencia', desde: md.id });
  assert.deepEqual(await enCurso(s), []);
  assert.deepEqual((await operaciones(s)).map((o) => o.tipo), [], 'crear no entra al historial (se elimina como cualquier recurso)');
}));

// ---------- Al integrar G-56 ----------

test('G-56 relacionar con exactamente lo mismo no escribe ni anota nada', () => con(ejemplo(), async (s) => {
  await hacer(s, '/api/relaciones', { de: 'r1', tipo: 'implementa', a: 'r2' }, 'Relacionar: «Guía del modelo C4» implementa a «Puertos y adaptadores»');
  const antes = [await operaciones(s), await textoDe(s, 'r1')];
  const otra = await post(s, '/api/relaciones', { de: 'r1', tipo: 'implementa', a: 'r2' });
  assert.equal(otra.estado, 200);
  assert.equal(otra.datos.operacion, null);
  assert.deepEqual([await operaciones(s), await textoDe(s, 'r1')], antes);
}));

test('G-56.3 deshacer hacia una relación cuyo destino está en la papelera no se niega', () => con(ejemplo(), async (s) => {
  await hacer(s, '/api/relaciones', { de: 'r1', tipo: 'implementa', a: 'r2' }, 'Relacionar: «Guía del modelo C4» implementa a «Puertos y adaptadores»');
  const quitar = await hacer(s, '/api/relaciones/quitar', { de: 'r1', tipo: 'implementa', a: 'r2' }, 'Quitar la relación: «Guía del modelo C4» implementa a «Puertos y adaptadores»');
  assert.equal((await post(s, '/api/eliminar', { ids: ['r2'] })).estado, 200);
  const [deQuitar] = (await operaciones(s)).filter((o) => o.id === quitar);
  assert.equal(deQuitar.sePuede, true, deQuitar.motivo);
  assert.equal((await post(s, '/api/deshacer', { id: quitar })).estado, 200);
  assert.match(await textoDe(s, 'r1'), /"tipo":"implementa","a":"r2"/);
}));
