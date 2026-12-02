// Pruebas de unir.mjs (G-08.2): cada función de reglas por separado y el script completo sobre una carpeta temporal.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { datosDeOrigen, dia, conNota, nuevoPlan, unirCitas, unirDuplicados, idFinal, reapuntar, planificar } from '../unir.mjs';
import { leerRecurso } from '../servidor.mjs';
import { carpetaDePrueba, md } from './ayuda.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ejecutar = promisify(execFile);

const origen = (id, fecha) => ({ mensaje_id: id, fecha });
const leido = (nombre, campos, cuerpo = '', o = null) => ({ archivo: nombre, r: leerRecurso(md({ padres: [], metacampos: {}, ...campos }, cuerpo, o)) });
const de = (plan, id) => plan.recursos.get(id).r;
const mensaje = (id, fecha, html, citados = [], extra = {}) => ({
  id, createdDateTime: fecha, body: { contentType: 'html', content: html },
  attachments: citados.map((c) => ({ contentType: 'messageReference', id: c })), ...extra,
});

// ---------- Funciones ----------

test('datosDeOrigen lee el mensaje y la fecha; sin origen usa «creado»', () => {
  assert.deepEqual(datosDeOrigen(leido('a.md', { id: 'a', tipo: 'link' }, '', origen('17', '2026-01-02T03:04:05Z')).r), { mensaje: '17', fecha: '2026-01-02T03:04:05Z' });
  assert.deepEqual(datosDeOrigen(leido('b.md', { id: 'b', tipo: 'nota', creado: '2026-05-01T00:00:00Z' }).r), { mensaje: '', fecha: '2026-05-01T00:00:00Z' });
  assert.equal(dia('2026-05-01T00:00:00Z'), '2026-05-01');
});

test('conNota agrega un párrafo, sin repetirlo y sin agregar vacíos', () => {
  assert.equal(conNota('', 'Uno'), 'Uno');
  assert.equal(conNota('Uno\n', 'Dos'), 'Uno\n\nDos');
  assert.equal(conNota('Uno\n\nDos\n', 'Dos'), 'Uno\n\nDos\n'); // ya estaba: queda igual
  assert.equal(conNota('Uno\n', ''), 'Uno\n');
});

test('nuevoPlan indexa por id y agrupa por mensaje, ordenado por id', () => {
  const plan = nuevoPlan([
    leido('b.md', { id: 'teams-1-2', tipo: 'link', url: 'https://a.example/2' }, '', origen('1', '2026-01-01T10:00:00Z')),
    leido('a.md', { id: 'teams-1-1', tipo: 'link', url: 'https://a.example/1' }, '', origen('1', '2026-01-01T10:00:00Z')),
    leido('c.md', { id: 'nota', tipo: 'nota' }),
  ]);
  assert.deepEqual([...plan.recursos.keys()], ['teams-1-2', 'teams-1-1', 'nota']);
  assert.deepEqual(plan.porMensaje.get('1').map((x) => x.r.campos.id), ['teams-1-1', 'teams-1-2']);
  assert.equal(plan.porMensaje.size, 1);
  assert.equal(plan.cambiados.size + plan.retirados.size, 0);
});

test('unirCitas: un comentario pasa a nota del citado; un link que responde se anida bajo él', () => {
  const plan = nuevoPlan([
    leido('citado.md', { id: 'teams-1-1', tipo: 'link', url: 'https://a.example/' }, 'Mi nota', origen('1', '2026-01-01T10:00:00Z')),
    leido('coment.md', { id: 'teams-2-1', tipo: 'texto' }, 'Muy bueno', origen('2', '2026-01-03T10:00:00Z')),
    leido('resp.md', { id: 'teams-3-1', tipo: 'link', url: 'https://b.example/', padres: ['tema-x'] }, '', origen('3', '2026-01-04T10:00:00Z')),
  ]);
  unirCitas(plan, [
    mensaje('2', '2026-01-03T10:00:00Z', '<p>Muy bueno</p>', ['1']),
    mensaje('3', '2026-01-04T10:00:00Z', '<a href="https://b.example/">b</a>', ['1']),
    mensaje('4', '2026-01-05T10:00:00Z', '<p>Cita a un mensaje que no se guardó</p>', ['99']),
    mensaje('5', '2026-01-06T10:00:00Z', '<p>Borrado</p>', ['1'], { deletedDateTime: '2026-01-07T00:00:00Z' }),
    mensaje('6', '2026-01-06T10:00:00Z', '<p>Sin cita</p>'),
  ]);
  assert.equal(de(plan, 'teams-1-1').cuerpo, 'Mi nota\n\nComentario del 2026-01-03:\nMuy bueno');
  assert.deepEqual([...plan.retirados], [['teams-2-1', 'teams-1-1']]);
  assert.deepEqual(de(plan, 'teams-3-1').campos.padres, ['tema-x', 'teams-1-1']);
  assert.deepEqual(plan.informe.citas, { encontradas: 3, unidas: 1, anidadas: 1, sinDestino: 1 });
  assert.deepEqual([...plan.cambiados].map((x) => x.r.campos.id).sort(), ['teams-1-1', 'teams-3-1']);
});

test('unirCitas no usa como destino un recurso ya retirado', () => {
  const plan = nuevoPlan([
    leido('a.md', { id: 'teams-1-1', tipo: 'texto' }, 'Original', origen('1', '2026-01-01T10:00:00Z')),
    leido('b.md', { id: 'teams-2-1', tipo: 'texto' }, 'Respuesta', origen('2', '2026-01-02T10:00:00Z')),
  ]);
  plan.retirados.set('teams-1-1', 'otro');
  unirCitas(plan, [mensaje('2', '2026-01-02T10:00:00Z', '<p>Respuesta</p>', ['1'])]);
  assert.equal(plan.informe.citas.sinDestino, 1);
  assert.equal(plan.retirados.has('teams-2-1'), false);
});

const duplicados = () => ({
  'viejo.md': md({ id: 'teams-1-1', tipo: 'link', titulo: 'a.example/guia', url: 'https://a.example/guia', padres: [], metacampos: { prioridad: 'baja' } }, '', origen('1', '2026-01-01T10:00:00Z')),
  'nuevo.md': md({ id: 'teams-2-1', tipo: 'link', titulo: 'La guía', url: 'https://a.example/guia', padres: ['tema-x'], metacampos: { prioridad: 'alta', autor: 'Ana' }, vista_previa: { titulo: 'Guía', sitio: 'a' } }, 'Releer esto', origen('2', '2026-02-01T10:00:00Z')),
  'tema.md': md({ id: 'tema-x', tipo: 'tema', titulo: 'X', padres: [], metacampos: {} }),
  'hijo.md': md({ id: 'teams-3-1', tipo: 'texto', titulo: 'Colgaba de la copia', padres: ['teams-2-1'], metacampos: {} }, '', origen('3', '2026-03-01T10:00:00Z')),
});
const lista = (archivos) => Object.entries(archivos).map(([archivo, texto]) => ({ archivo, r: leerRecurso(texto) }));

test('unirDuplicados conserva el link más antiguo y le pasa lo de la copia', () => {
  const plan = unirDuplicados(nuevoPlan(lista(duplicados())));
  const p = de(plan, 'teams-1-1').campos;
  assert.equal(p.titulo, 'La guía'); // el título puesto a mano gana al deducido de la dirección
  assert.deepEqual(p.padres, ['tema-x']);
  assert.deepEqual(p.metacampos, { prioridad: 'baja', autor: 'Ana' }); // en un choque gana el que se conserva
  assert.deepEqual(p.vista_previa, { titulo: 'Guía', sitio: 'a' }); // no tenía: toma la de la copia
  assert.deepEqual(p.tambien_guardado, ['2026-02-01T10:00:00Z']);
  assert.match(de(plan, 'teams-1-1').cuerpo, /^Nota del 2026-02-01:\nReleer esto$/);
  assert.deepEqual([...plan.retirados], [['teams-2-1', 'teams-1-1']]);
  assert.deepEqual(plan.informe.duplicados, { direcciones: 1, copiasRetiradas: 1 });
});

test('unirDuplicados no cambia un título puesto a mano ni junta links distintos', () => {
  const plan = unirDuplicados(nuevoPlan([
    leido('a.md', { id: 'a', tipo: 'link', titulo: 'Mi título', url: 'https://a.example/' }, '', origen('1', '2026-01-01T10:00:00Z')),
    leido('b.md', { id: 'b', tipo: 'link', titulo: 'Otro título', url: 'https://a.example/' }, '', origen('2', '2026-01-02T10:00:00Z')),
    leido('c.md', { id: 'c', tipo: 'link', titulo: 'Otra dirección', url: 'https://a.example/otra' }, '', origen('3', '2026-01-03T10:00:00Z')),
  ]));
  assert.equal(de(plan, 'a').campos.titulo, 'Mi título');
  assert.deepEqual([...plan.retirados.keys()], ['b']);
});

test('idFinal sigue la cadena de retirados y no se cuelga con un ciclo', () => {
  const retirados = new Map([['a', 'b'], ['b', 'c'], ['x', 'y'], ['y', 'x']]);
  assert.equal(idFinal(retirados, 'a'), 'c');
  assert.equal(idFinal(retirados, 'c'), 'c');
  assert.ok(['x', 'y'].includes(idFinal(retirados, 'x')));
});

test('reapuntar cuelga del sustituto a quien colgaba de un retirado, sin dejarlo como su propio padre', () => {
  const plan = nuevoPlan([
    leido('a.md', { id: 'a', tipo: 'link' }),
    leido('b.md', { id: 'b', tipo: 'texto', padres: ['retirado', 'tema-x'] }),
    leido('c.md', { id: 'c', tipo: 'texto', padres: ['viejo-de-c'] }), // su padre retirado se reemplazó por él mismo
    leido('d.md', { id: 'd', tipo: 'texto', padres: ['tema-x'] }),
  ]);
  plan.retirados.set('retirado', 'a').set('viejo-de-c', 'c');
  reapuntar(plan);
  assert.deepEqual(de(plan, 'b').campos.padres, ['a', 'tema-x']);
  assert.deepEqual(de(plan, 'c').campos.padres, []);
  assert.deepEqual(de(plan, 'd').campos.padres, ['tema-x']); // no se toca
  assert.equal(plan.informe.reapuntados, 2);
});

test('planificar corre las tres etapas y no reescribe lo que va a la papelera', () => {
  const plan = planificar(lista(duplicados()));
  assert.deepEqual(plan.aEscribir.map((x) => x.r.campos.id).sort(), ['teams-1-1', 'teams-3-1']);
  assert.deepEqual(de(plan, 'teams-3-1').campos.padres, ['teams-1-1']);
  assert.equal(plan.informe.reapuntados, 1);
});

// ---------- El script completo ----------

test('unir.mjs sin --aplicar no escribe nada', async () => {
  const datos = await carpetaDePrueba(duplicados());
  try {
    const antes = await readFile(path.join(datos, 'recursos', 'viejo.md'), 'utf8');
    const { stdout } = await ejecutar(process.execPath, [path.join(RAIZ, 'unir.mjs')], { env: { ...process.env, TELARANA_DATOS: datos } });
    assert.match(stdout, /Simulación/);
    assert.equal((await readdir(path.join(datos, 'recursos'))).length, 4);
    assert.equal(await readFile(path.join(datos, 'recursos', 'viejo.md'), 'utf8'), antes);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('unir.mjs --aplicar deja un recurso por dirección y manda la copia a la papelera', async () => {
  const datos = await carpetaDePrueba(duplicados());
  try {
    // El respaldo de G-04 va a una carpeta dentro de la temporal, nunca a respaldos/ del proyecto.
    await ejecutar(process.execPath, [path.join(RAIZ, 'unir.mjs'), '--aplicar'], { env: { ...process.env, TELARANA_DATOS: datos, TELARANA_RESPALDOS: path.join(datos, '_respaldos-prueba') } });
    assert.deepEqual((await readdir(path.join(datos, 'recursos'))).sort(), ['hijo.md', 'tema.md', 'viejo.md']);
    assert.deepEqual(await readdir(path.join(datos, '_papelera')), ['nuevo.md']);
    const unido = leerRecurso(await readFile(path.join(datos, 'recursos', 'viejo.md'), 'utf8'));
    assert.equal(unido.campos.titulo, 'La guía');
    assert.deepEqual(unido.campos.padres, ['tema-x']);
    assert.deepEqual(unido.campos.metacampos, { prioridad: 'baja', autor: 'Ana' });
    assert.deepEqual(unido.campos.tambien_guardado, ['2026-02-01T10:00:00Z']);
    assert.match(unido.cuerpo, /Nota del 2026-02-01:\nReleer esto/);
    const hijo = leerRecurso(await readFile(path.join(datos, 'recursos', 'hijo.md'), 'utf8'));
    assert.deepEqual(hijo.campos.padres, ['teams-1-1']); // ya no apunta al retirado
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('unir.mjs --aplicar une un comentario citado leído de _crudo', async () => {
  const datos = await carpetaDePrueba({
    'citado.md': md({ id: 'teams-1-1', tipo: 'link', titulo: 'Guía', url: 'https://a.example/', padres: [], metacampos: {} }, '', origen('1', '2026-01-01T10:00:00Z')),
    'coment.md': md({ id: 'teams-2-1', tipo: 'texto', titulo: 'Muy bueno', padres: [], metacampos: {} }, 'Muy bueno', origen('2', '2026-01-03T10:00:00Z')),
  }, { '_crudo/pagina-1.json': JSON.stringify([mensaje('2', '2026-01-03T10:00:00Z', '<p>Muy bueno</p>', ['1'])]) });
  try {
    await ejecutar(process.execPath, [path.join(RAIZ, 'unir.mjs'), '--aplicar'], { env: { ...process.env, TELARANA_DATOS: datos, TELARANA_RESPALDOS: path.join(datos, '_respaldos-prueba') } });
    assert.deepEqual(await readdir(path.join(datos, 'recursos')), ['citado.md']);
    assert.deepEqual(await readdir(path.join(datos, '_papelera')), ['coment.md']);
    const citado = leerRecurso(await readFile(path.join(datos, 'recursos', 'citado.md'), 'utf8'));
    assert.equal(citado.cuerpo.trim(), 'Comentario del 2026-01-03:\nMuy bueno');
  } finally { await rm(datos, { recursive: true, force: true }); }
});
