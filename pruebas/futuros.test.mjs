// Pruebas de Futuros (bloque E, ADR 0012): decisiones, opciones, consecuencias, evidencia y los caminos que forman.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerRecurso } from '../servidor.mjs';
import { futurosDe, relacionesValidas, sugerenciasDe, palabrasDe, CLASES, quedanSinConectar } from '../web/futuros.js';
import { arrancar, ejemplo } from './ayuda.mjs';

async function con(recursos, fn) {
  const s = await arrancar(recursos);
  try { await fn(s); } finally { await s.terminar(); }
}
const crear = async (s, cuerpo) => {
  const r = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo });
  assert.equal(r.estado, 201, r.texto);
  return r.datos;
};
const relacionar = (s, cuerpo) => s.pedir('/api/relaciones', { metodo: 'POST', cuerpo });
const archivoDe = async (s, id) => leerRecurso(await s.leer((await s.pedir(`/api/recursos/${id}`)).datos.archivoMd));
const titulos = (futuros, porId) => futuros.map((f) => f.etapas.map((e) => `${e.condicion ? `[${e.condicion}] ` : ''}${porId.get(e.id).titulo}`).join(' → '));

// Una decisión con dos opciones; la primera se bifurca y una de sus ramas sigue un nivel más.
async function decisionDeEjemplo(s) {
  const d = await crear(s, { tipo: 'decision', titulo: '¿Dónde guardo los recursos?', clase: 'tecnica', padres: ['tema-a'] });
  const md = await crear(s, { tipo: 'opcion', titulo: 'Archivos Markdown', decision: d.id });
  const pg = await crear(s, { tipo: 'opcion', titulo: 'PostgreSQL', decision: d.id });
  const git = await crear(s, { tipo: 'consecuencia', titulo: 'Versiono con git', desde: md.id });
  const sinTx = await crear(s, { tipo: 'consecuencia', titulo: 'Sin transacciones', desde: md.id });
  const conflictos = await crear(s, { tipo: 'consecuencia', titulo: 'Conflictos al guardar', desde: sinTx.id, condicion: '  Solo si hay varios usuarios ' });
  return { d, md, pg, git, sinTx, conflictos };
}

// ---------- Reglas puras ----------

test('relacionesValidas descarta lo que no se entiende y limpia la condición', () => {
  assert.deepEqual(relacionesValidas([
    { tipo: 'lleva_a', a: 'x', condicion: '  si llueve ' }, { tipo: 'lleva_a', a: 'y', condicion: '' },
    { tipo: 'evidencia', a: 'z', sentido: 'a_favor' }, { tipo: 'evidencia', a: 'z', sentido: 'quizas' },
    { tipo: 'otra', a: 'x' }, { tipo: 'lleva_a' }, null, 'texto',
  ]), [{ tipo: 'lleva_a', a: 'x', condicion: 'si llueve' }, { tipo: 'lleva_a', a: 'y' }, { tipo: 'evidencia', a: 'z', sentido: 'a_favor' }]);
  assert.deepEqual(relacionesValidas('no es una lista'), []);
});

test('futurosDe: un nodo compartido aparece en cada camino, un ciclo escrito a mano no cuelga y lo inalcanzable queda suelto', () => {
  const etapa = (id, tipo, relaciones = []) => ({ id, tipo, titulo: id, padres: ['d'], fecha: id, relaciones: relaciones.map((a) => ({ tipo: 'lleva_a', a })) });
  const recursos = [
    { id: 'd', tipo: 'decision', padres: [], relaciones: [] },
    etapa('o1', 'opcion', ['c1', 'c2']), etapa('o2', 'opcion', ['c2', 'ajena']),
    etapa('c1', 'consecuencia', ['c3']), etapa('c2', 'consecuencia', ['c3']),
    etapa('c3', 'consecuencia', ['c1']), // ciclo c1 → c3 → c1
    etapa('c9', 'consecuencia'),
    { ...etapa('ajena', 'consecuencia'), padres: ['otra-decision'] },
  ];
  const { futuros, sueltas, cortado } = futurosDe('d', recursos);
  assert.deepEqual(futuros.map((f) => f.etapas.map((e) => e.id).join('>')), ['o1>c1>c3', 'o1>c2>c3>c1', 'o2>c2>c3>c1']);
  assert.deepEqual(sueltas, ['c9']);
  assert.equal(cortado, false);
  assert.equal(futurosDe('d', recursos, 2).cortado, true);
});

// ---------- E-A · Crear una decisión con opciones ----------

test('E-A una decisión trae los criterios de su clase y sus opciones cuelgan de ella', () => con(ejemplo(), async (s) => {
  const d = await crear(s, { tipo: 'decision', titulo: '¿Dónde guardo los recursos?', clase: 'tecnica', padres: ['tema-a'] });
  assert.equal(d.tipo, 'decision');
  assert.equal(d.clase, 'tecnica');
  assert.deepEqual(d.criterios, CLASES.tecnica.criterios);
  assert.deepEqual(d.padres, ['tema-a']);
  const libre = await crear(s, { tipo: 'decision', titulo: 'Otra' });
  assert.equal(libre.clase, 'libre');
  assert.deepEqual(libre.criterios, []);
  assert.deepEqual((await crear(s, { tipo: 'decision', titulo: 'Negocio', clase: 'negocio' })).criterios, CLASES.negocio.criterios);
  assert.deepEqual((await crear(s, { tipo: 'decision', titulo: 'Personal', clase: 'personal' })).criterios, CLASES.personal.criterios);

  const o = await crear(s, { tipo: 'opcion', titulo: 'Archivos Markdown', decision: d.id, padres: ['tema-c'] });
  assert.deepEqual(o.padres, [d.id]); // cuelga de la decisión, no de lo que diga «padres»
  const archivo = await archivoDe(s, d.id);
  assert.equal(archivo.campos.clase, 'tecnica');
  assert.deepEqual(archivo.campos.criterios, CLASES.tecnica.criterios);
}));

test('E-A se rechaza una clase desconocida y una opción sin decisión', () => con(ejemplo(), async (s) => {
  const antes = (await s.listar('recursos')).length;
  assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'decision', titulo: 'X', clase: 'rara' } })).estado, 400);
  assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'decision', titulo: '  ' } })).estado, 400);
  assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'opcion', titulo: 'X' } })).estado, 400);
  assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'opcion', titulo: 'X', decision: 'tema-a' } })).estado, 400);
  assert.equal((await s.listar('recursos')).length, antes);
}));

test('E-A los criterios de una decisión se cambian con PATCH, sin repetidos; otros recursos no tienen criterios', () => con(ejemplo(), async (s) => {
  const d = await crear(s, { tipo: 'decision', titulo: 'D', clase: 'libre' });
  const r = await s.pedir(`/api/recursos/${d.id}`, { metodo: 'PATCH', cuerpo: { criterios: [' Costo ', 'costo', '', 'Plazo'] } });
  assert.equal(r.estado, 200);
  assert.deepEqual(r.datos.criterios, ['Costo', 'Plazo']);
  assert.deepEqual((await archivoDe(s, d.id)).campos.criterios, ['Costo', 'Plazo']);
  assert.equal((await s.pedir(`/api/recursos/${d.id}`, { metodo: 'PATCH', cuerpo: { criterios: 'Costo' } })).estado, 400);
  assert.equal((await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { criterios: ['Costo'] } })).estado, 400);
}));

// ---------- E-B · Encadenar consecuencias con «lleva a» ----------

test('E-B una etapa admite varias ramas, a cualquier profundidad, con condición opcional', () => con(ejemplo(), async (s) => {
  const { d, md, sinTx, conflictos } = await decisionDeEjemplo(s);
  assert.deepEqual(conflictos.padres, [d.id]);
  assert.deepEqual(conflictos.origen.relaciones, [{ tipo: 'lleva_a', a: conflictos.id, condicion: 'Solo si hay varios usuarios' }]);
  const enArchivo = (await archivoDe(s, md.id)).campos.relaciones;
  assert.equal(enArchivo.length, 2);
  assert.ok(enArchivo.every((x) => x.tipo === 'lleva_a' && !('condicion' in x)));
  assert.deepEqual((await archivoDe(s, sinTx.id)).campos.relaciones, [{ tipo: 'lleva_a', a: conflictos.id, condicion: 'Solo si hay varios usuarios' }]);
}));

test('E-B la condición de un «lleva a» se cambia y se quita sin duplicar la relación', () => con(ejemplo(), async (s) => {
  const { sinTx, conflictos } = await decisionDeEjemplo(s);
  let r = await relacionar(s, { de: sinTx.id, tipo: 'lleva_a', a: conflictos.id, condicion: 'Si crece el equipo' });
  assert.equal(r.estado, 200);
  assert.deepEqual(r.datos.relaciones, [{ tipo: 'lleva_a', a: conflictos.id, condicion: 'Si crece el equipo' }]);
  r = await relacionar(s, { de: sinTx.id, tipo: 'lleva_a', a: conflictos.id, condicion: '' });
  assert.deepEqual(r.datos.relaciones, [{ tipo: 'lleva_a', a: conflictos.id }]);
}));

test('E-B se rechaza un ciclo, una etapa de otra decisión, un destino que no es consecuencia y una consecuencia sin etapa de origen', () => con(ejemplo(), async (s) => {
  const { md, pg, git, sinTx, conflictos } = await decisionDeEjemplo(s);
  const otra = await crear(s, { tipo: 'decision', titulo: 'Otra decisión' });
  const ajena = await crear(s, { tipo: 'consecuencia', titulo: 'Ajena', desde: (await crear(s, { tipo: 'opcion', titulo: 'Opción ajena', decision: otra.id })).id });
  const antes = await s.leer((await s.pedir(`/api/recursos/${conflictos.id}`)).datos.archivoMd);
  const rechazo = async (cuerpo, estado, texto) => {
    const r = await relacionar(s, cuerpo);
    assert.equal(r.estado, estado, r.texto);
    assert.match(r.datos.error, texto);
  };
  await rechazo({ de: conflictos.id, tipo: 'lleva_a', a: sinTx.id }, 400, /ciclo/);
  await rechazo({ de: git.id, tipo: 'lleva_a', a: git.id }, 400, /consigo mismo/);
  await rechazo({ de: md.id, tipo: 'lleva_a', a: ajena.id }, 400, /misma decisión/);
  await rechazo({ de: md.id, tipo: 'lleva_a', a: pg.id }, 400, /consecuencia/);
  await rechazo({ de: 'r1', tipo: 'lleva_a', a: git.id }, 400, /opción o una consecuencia/);
  await rechazo({ de: md.id, tipo: 'lleva_a', a: 'no-existe' }, 404, /no existe/);
  await rechazo({ de: md.id, tipo: 'inventada', a: git.id }, 400, /desconocido/);
  assert.equal(await s.leer((await s.pedir(`/api/recursos/${conflictos.id}`)).datos.archivoMd), antes);
  // un nodo compartido sí se admite: dos etapas llevan a la misma consecuencia
  assert.equal((await relacionar(s, { de: pg.id, tipo: 'lleva_a', a: git.id })).estado, 200);

  const archivos = (await s.listar('recursos')).length;
  for (const desde of [undefined, 'r1', 'no-existe', (await crear(s, { tipo: 'decision', titulo: 'Sin opciones' })).id]) {
    assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'consecuencia', titulo: 'X', desde } })).estado, 400);
  }
  assert.equal((await s.listar('recursos')).length, archivos + 1); // solo la decisión «Sin opciones»
}));

// ---------- E-C · Conectar recursos como evidencia ----------

test('E-C un recurso se conecta como evidencia a favor o en contra de una opción o consecuencia, y se puede quitar', () => con(ejemplo(), async (s) => {
  const { md, sinTx } = await decisionDeEjemplo(s);
  assert.equal((await relacionar(s, { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' })).estado, 200);
  assert.equal((await relacionar(s, { de: sinTx.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' })).estado, 200);
  // el mismo recurso cambia de sentido sin duplicarse
  const r = await relacionar(s, { de: sinTx.id, tipo: 'evidencia', a: 'r1', sentido: 'en_contra' });
  assert.deepEqual(r.datos.relaciones.filter((x) => x.tipo === 'evidencia'), [{ tipo: 'evidencia', a: 'r1', sentido: 'en_contra' }]);
  assert.equal(r.datos.relaciones.filter((x) => x.tipo === 'lleva_a').length, 1); // el «lleva a» que ya tenía sigue ahí
  const r1 = await s.leer('c4 (1).md');
  assert.ok(!r1.includes('relaciones')); // la evidencia se guarda en la etapa: el recurso no cambia

  const quitada = await s.pedir('/api/relaciones/quitar', { metodo: 'POST', cuerpo: { de: sinTx.id, tipo: 'evidencia', a: 'r1' } });
  assert.equal(quitada.estado, 200);
  assert.equal(quitada.datos.relaciones.filter((x) => x.tipo === 'evidencia').length, 0);
  assert.equal((await s.pedir('/api/relaciones/quitar', { metodo: 'POST', cuerpo: { de: sinTx.id, tipo: 'evidencia', a: 'r1' } })).estado, 404);
}));

test('E-C se rechaza la evidencia sin sentido, la que apunta a otra etapa y la que sale de un recurso común', () => con(ejemplo(), async (s) => {
  const { md, git } = await decisionDeEjemplo(s);
  assert.equal((await relacionar(s, { de: md.id, tipo: 'evidencia', a: 'r1' })).estado, 400);
  assert.equal((await relacionar(s, { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'neutral' })).estado, 400);
  assert.equal((await relacionar(s, { de: md.id, tipo: 'evidencia', a: git.id, sentido: 'a_favor' })).estado, 400);
  assert.equal((await relacionar(s, { de: 'r2', tipo: 'evidencia', a: 'r1', sentido: 'a_favor' })).estado, 400);
  assert.equal((await s.pedir('/api/relaciones', { metodo: 'POST', cuerpo: { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' }, cabeceras: { 'X-Telarana': '0' } })).estado, 403);
}));

test('E-C si la evidencia va a la papelera la relación se ignora, y vuelve al deshacer', () => con(ejemplo(), async (s) => {
  const { md } = await decisionDeEjemplo(s);
  await relacionar(s, { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' });
  const evidencia = async () => (await s.pedir(`/api/recursos/${md.id}`)).datos.relaciones.filter((x) => x.tipo === 'evidencia').length;
  const { datos } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r1'] } });
  assert.equal(await evidencia(), 0);
  await s.pedir('/api/restaurar', { metodo: 'POST', cuerpo: { lote: datos.lote } });
  assert.equal(await evidencia(), 1);
}));

// ---------- E-D · Ver los futuros en filas ----------

test('E-D cada camino de una opción a una punta es un futuro, con sus condiciones', () => con(ejemplo(), async (s) => {
  const { d, git } = await decisionDeEjemplo(s);
  const leer = async () => { const lista = (await s.pedir('/api/recursos')).datos; return { lista, porId: new Map(lista.map((r) => [r.id, r])) }; };
  let { lista, porId } = await leer();
  let v = futurosDe(d.id, lista);
  assert.deepEqual(titulos(v.futuros, porId), [
    'Archivos Markdown → Versiono con git',
    'Archivos Markdown → Sin transacciones → [Solo si hay varios usuarios] Conflictos al guardar',
    'PostgreSQL',
  ]);
  assert.deepEqual(v.sueltas, []);

  // al quitar un «lleva a», la consecuencia queda suelta: sigue en la decisión, sin camino que llegue a ella
  const md = lista.find((r) => r.titulo === 'Archivos Markdown');
  await s.pedir('/api/relaciones/quitar', { metodo: 'POST', cuerpo: { de: md.id, tipo: 'lleva_a', a: git.id } });
  ({ lista, porId } = await leer());
  v = futurosDe(d.id, lista);
  assert.equal(v.futuros.length, 2);
  assert.deepEqual(v.sueltas, [git.id]);
}));

test('E-D lo guardado sobrevive a recargar los archivos', () => con(ejemplo(), async (s) => {
  const { d, md } = await decisionDeEjemplo(s);
  await relacionar(s, { de: md.id, tipo: 'evidencia', a: 'r1', sentido: 'en_contra' });
  const antes = (await s.pedir('/api/recursos')).datos;
  await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
  const despues = (await s.pedir('/api/recursos')).datos;
  const clave = (lista) => JSON.stringify(lista.map((r) => [r.id, r.tipo, r.padres, r.relaciones, r.criterios, r.clase]).sort());
  assert.equal(clave(despues), clave(antes));
  assert.equal(futurosDe(d.id, despues).futuros.length, 3);
}));

// ---------- E-F · Descartar y elegir ----------

const futuro = (s, ruta, cuerpo) => s.pedir(`/api/futuros/${ruta}`, { metodo: 'POST', cuerpo });
const estados = async (s, d) => futurosDe(d.id, (await s.pedir('/api/recursos')).datos);

test('E-F descartar una etapa exige un motivo y descarta todos los futuros que pasan por ella; reabrir los devuelve', () => con(ejemplo(), async (s) => {
  const { d, md, sinTx } = await decisionDeEjemplo(s);
  assert.equal((await futuro(s, 'descartar', { etapa: sinTx.id })).estado, 400);
  assert.equal((await futuro(s, 'descartar', { etapa: sinTx.id, motivo: '   ' })).estado, 400);
  assert.equal((await futuro(s, 'descartar', { etapa: 'r1', motivo: 'x' })).estado, 404);
  assert.equal((await futuro(s, 'descartar', { etapa: d.id, motivo: 'x' })).estado, 404);
  assert.ok((await estados(s, d)).futuros.every((f) => f.estado === 'abierto'));

  const r = await futuro(s, 'descartar', { etapa: sinTx.id, motivo: '  Soy el único usuario ' });
  assert.equal(r.estado, 200);
  assert.equal(r.datos.descartada.motivo, 'Soy el único usuario');
  assert.match(r.datos.descartada.fecha, /^\d{4}-\d\d-\d\dT/);
  assert.equal((await archivoDe(s, sinTx.id)).campos.descartada.motivo, 'Soy el único usuario');
  let v = await estados(s, d);
  assert.deepEqual(v.futuros.map((f) => f.estado), ['abierto', 'descartado', 'abierto']);
  assert.equal(v.futuros[1].motivo, 'Soy el único usuario');
  assert.equal(v.futuros[1].descartadaEn, sinTx.id);

  // descartar la opción descarta sus dos caminos
  await futuro(s, 'descartar', { etapa: md.id, motivo: 'No sirve' });
  assert.deepEqual((await estados(s, d)).futuros.map((f) => f.estado), ['descartado', 'descartado', 'abierto']);

  assert.equal((await futuro(s, 'reabrir', { etapa: md.id })).estado, 200);
  assert.equal((await futuro(s, 'reabrir', { etapa: md.id })).estado, 404);
  assert.ok(!('descartada' in (await archivoDe(s, md.id)).campos));
  v = await estados(s, d);
  assert.deepEqual(v.futuros.map((f) => f.estado), ['abierto', 'descartado', 'abierto']);
}));

test('E-F elegir registra cuál, cuándo, por qué y qué estaba descartado', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git, sinTx, conflictos } = await decisionDeEjemplo(s);
  await futuro(s, 'descartar', { etapa: conflictos.id, motivo: 'Soy el único usuario' });
  await futuro(s, 'descartar', { etapa: pg.id, motivo: 'Demasiado mantenimiento' });

  const r = await futuro(s, 'elegir', { decision: d.id, camino: [md.id, git.id], motivo: 'Sin mantenimiento' });
  assert.equal(r.estado, 200, r.texto);
  const e = r.datos.elegido;
  assert.deepEqual(e.camino, [md.id, git.id]);
  assert.equal(e.texto, 'Archivos Markdown → Versiono con git');
  assert.equal(e.motivo, 'Sin mantenimiento');
  assert.match(e.fecha, /^\d{4}-\d\d-\d\dT/);
  assert.deepEqual(e.descartados, [
    { camino: [md.id, sinTx.id, conflictos.id], texto: 'Archivos Markdown → Sin transacciones → Conflictos al guardar', motivo: 'Soy el único usuario' },
    { camino: [pg.id], texto: 'PostgreSQL', motivo: 'Demasiado mantenimiento' },
  ]);
  assert.deepEqual((await archivoDe(s, d.id)).campos.elegido, { camino: e.camino, texto: e.texto, fecha: e.fecha, motivo: e.motivo, descartados: e.descartados });
  const v = await estados(s, d);
  assert.deepEqual(v.futuros.map((f) => f.estado), ['elegido', 'descartado', 'descartado']);
  assert.equal(v.futuros[0].motivo, 'Sin mantenimiento');
  assert.equal(v.eleccionPerdida, false);

  // sobrevive a recargar los archivos
  await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
  assert.deepEqual((await estados(s, d)).futuros.map((f) => f.estado), ['elegido', 'descartado', 'descartado']);

  assert.equal((await futuro(s, 'quitar-eleccion', { decision: d.id })).datos.elegido, null);
  assert.equal((await futuro(s, 'quitar-eleccion', { decision: d.id })).estado, 404);
  assert.ok(!('elegido' in (await archivoDe(s, d.id)).campos));
}));

test('E-F no se elige un futuro descartado ni un camino incompleto, y no se descarta una etapa del futuro elegido', () => con(ejemplo(), async (s) => {
  const { d, md, pg, git, sinTx, conflictos } = await decisionDeEjemplo(s);
  await futuro(s, 'descartar', { etapa: pg.id, motivo: 'No' });
  const rechazo = async (cuerpo, estado, patron) => {
    const r = await futuro(s, 'elegir', cuerpo);
    assert.equal(r.estado, estado, r.texto);
    assert.match(r.datos.error, patron);
  };
  await rechazo({ decision: d.id, camino: [pg.id] }, 409, /descartado/);
  await rechazo({ decision: d.id, camino: [md.id, sinTx.id] }, 409, /ya no es un futuro/); // no llega a una punta
  await rechazo({ decision: d.id, camino: [git.id] }, 409, /ya no es un futuro/);
  await rechazo({ decision: d.id, camino: 'x' }, 400, /camino/);
  await rechazo({ decision: 'tema-a', camino: [md.id, git.id] }, 404, /no existe/);
  assert.ok(!('elegido' in (await archivoDe(s, d.id)).campos));

  assert.equal((await futuro(s, 'elegir', { decision: d.id, camino: [md.id, sinTx.id, conflictos.id] })).estado, 200);
  const r = await futuro(s, 'descartar', { etapa: sinTx.id, motivo: 'x' });
  assert.equal(r.estado, 409);
  assert.match(r.datos.error, /futuro elegido/);
  assert.equal((await futuro(s, 'descartar', { etapa: git.id, motivo: 'otra rama' })).estado, 200); // fuera del camino elegido sí
  // elegir otro reemplaza la elección; el camino cambia y la elección anterior deja de coincidir
  await futuro(s, 'reabrir', { etapa: git.id });
  assert.deepEqual((await futuro(s, 'elegir', { decision: d.id, camino: [md.id, git.id] })).datos.elegido.camino, [md.id, git.id]);
  await crear(s, { tipo: 'consecuencia', titulo: 'Algo más', desde: git.id });
  const v = await estados(s, d);
  assert.equal(v.eleccionPerdida, true);
  assert.ok(v.futuros.every((f) => f.estado !== 'elegido'));
}));

// ---------- E-E · Subdecisiones: una etapa abre otra decisión ----------

test('E-E una etapa abre una decisión nueva: hereda tema y tipo, y queda enlazada con «abre»', () => con(ejemplo(), async (s) => {
  const { d, pg, git } = await decisionDeEjemplo(s);
  const sub = await crear(s, { tipo: 'decision', titulo: '¿Qué proveedor uso?', desde: pg.id });
  assert.equal(sub.tipo, 'decision');
  assert.deepEqual(sub.padres, ['tema-a']); // el tema de la decisión madre, no la decisión
  assert.equal(sub.clase, 'tecnica');
  assert.deepEqual(sub.criterios, CLASES.tecnica.criterios);
  assert.deepEqual(sub.origen.relaciones, [{ tipo: 'abre', a: sub.id }]);
  assert.deepEqual((await archivoDe(s, pg.id)).campos.relaciones, [{ tipo: 'abre', a: sub.id }]);
  // con su propio tipo, y desde una consecuencia
  const otra = await crear(s, { tipo: 'decision', titulo: 'Otra', desde: git.id, clase: 'personal' });
  assert.deepEqual(otra.criterios, CLASES.personal.criterios);
  assert.equal(otra.origen.relaciones.filter((x) => x.tipo === 'abre').length, 1);
  // la subdecisión es una decisión completa y no altera los futuros de la madre
  const o = await crear(s, { tipo: 'opcion', titulo: 'Proveedor A', decision: sub.id });
  const lista = (await s.pedir('/api/recursos')).datos;
  assert.equal(futurosDe(sub.id, lista).futuros.length, 1);
  assert.equal(futurosDe(d.id, lista).futuros.length, 3);
  assert.deepEqual(o.padres, [sub.id]);

  const antes = (await s.listar('recursos')).length;
  for (const desde of ['r1', 'no-existe', d.id, 7]) {
    assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'decision', titulo: 'X', desde } })).estado, 400);
  }
  assert.equal((await s.listar('recursos')).length, antes);
}));

test('E-E una etapa se enlaza con una decisión que ya existe; se rechazan la propia, las que vuelven a ella y lo que no es decisión', () => con(ejemplo(), async (s) => {
  const { d, md, pg } = await decisionDeEjemplo(s);
  const b = await crear(s, { tipo: 'decision', titulo: 'Decisión B' });
  const opB = await crear(s, { tipo: 'opcion', titulo: 'Opción de B', decision: b.id });
  const c = await crear(s, { tipo: 'decision', titulo: 'Decisión C', desde: opB.id });
  const opC = await crear(s, { tipo: 'opcion', titulo: 'Opción de C', decision: c.id });

  const r = await relacionar(s, { de: pg.id, tipo: 'abre', a: b.id });
  assert.equal(r.estado, 200, r.texto);
  assert.deepEqual(r.datos.relaciones, [{ tipo: 'abre', a: b.id }]);
  assert.equal((await relacionar(s, { de: pg.id, tipo: 'abre', a: b.id })).datos.relaciones.length, 1); // no se duplica

  const rechazo = async (cuerpo, patron) => {
    const x = await relacionar(s, cuerpo);
    assert.equal(x.estado, 400, x.texto);
    assert.match(x.datos.error, patron);
  };
  await rechazo({ de: md.id, tipo: 'abre', a: d.id }, /misma de la etapa/); // su propia decisión
  await rechazo({ de: opC.id, tipo: 'abre', a: d.id }, /lleva de vuelta/); // A → B → C → A
  await rechazo({ de: opB.id, tipo: 'abre', a: b.id }, /misma de la etapa/);
  await rechazo({ de: md.id, tipo: 'abre', a: 'tema-a' }, /solo puede abrir una decisión/);
  await rechazo({ de: md.id, tipo: 'abre', a: pg.id }, /solo puede abrir una decisión/);
  await rechazo({ de: 'r1', tipo: 'abre', a: b.id }, /opción o una consecuencia/);

  const quitada = await s.pedir('/api/relaciones/quitar', { metodo: 'POST', cuerpo: { de: pg.id, tipo: 'abre', a: b.id } });
  assert.deepEqual(quitada.datos.relaciones, []);
  assert.ok((await s.pedir(`/api/recursos/${b.id}`)).estado === 200); // quitar el enlace no elimina la decisión
}));

test('E-E si la subdecisión va a la papelera el enlace se ignora, y vuelve al deshacer', () => con(ejemplo(), async (s) => {
  const { pg } = await decisionDeEjemplo(s);
  const sub = await crear(s, { tipo: 'decision', titulo: 'Sub', desde: pg.id });
  const abre = async () => (await s.pedir(`/api/recursos/${pg.id}`)).datos.relaciones.filter((x) => x.tipo === 'abre').length;
  const { datos } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: [sub.id] } });
  assert.equal(await abre(), 0);
  await s.pedir('/api/restaurar', { metodo: 'POST', cuerpo: { lote: datos.lote } });
  assert.equal(await abre(), 1);
}));

// ---------- E-G · Sugerir evidencia por reglas ----------

test('E-G palabrasDe ignora tildes, plurales, números y palabras vacías, y une los trozos cortos', () => {
  assert.deepEqual([...palabrasDe('Guías para los Árboles de 2026')], [['guia', 'guias'], ['arbole', 'arboles']]);
  const [clave] = palabrasDe('nodejs').keys();
  assert.ok(palabrasDe('Node.js en producción').has(clave) && palabrasDe('node js').has(clave));
  assert.deepEqual([...palabrasDe('Node.js').values()], ['node', 'nodejs']);
  assert.equal(palabrasDe('de la y o').size, 0);
});

test('E-G sugerenciasDe ordena por palabras en común y tema, y deja fuera etapas, temas, lo ya conectado y lo ocultado', () => {
  const r = (id, titulo, extra = {}) => ({ id, tipo: 'link', titulo, padres: [], relaciones: [], extracto: '', ...extra });
  const recursos = [
    { id: 'tema', tipo: 'tema', titulo: 'Bases de datos PostgreSQL', padres: [], relaciones: [] },
    { id: 'sub', tipo: 'tema', titulo: 'Sub', padres: ['tema'], relaciones: [] },
    { id: 'd', tipo: 'decision', titulo: '¿PostgreSQL o archivos?', padres: ['tema'], relaciones: [] },
    { id: 'o', tipo: 'opcion', titulo: 'Usar PostgreSQL con réplicas', padres: ['d'], relaciones: [{ tipo: 'evidencia', a: 'ya', sentido: 'a_favor' }] },
    { id: 'o2', tipo: 'opcion', titulo: 'PostgreSQL administrado', padres: ['d'], relaciones: [] },
    r('titulo', 'Réplica en PostgreSQL'),
    r('nota', 'Un video', { extracto: 'habla de postgresql' }),
    r('vista', 'Otro video', { vistaPrevia: { titulo: 'Replicas lógicas', descripcion: '' } }),
    r('en-tema', 'Apuntes de PostgreSQL', { padres: ['sub'] }),
    r('solo-tema', 'Nada que ver', { padres: ['tema'] }),
    r('ya', 'PostgreSQL ya conectado'),
    r('oculto', 'PostgreSQL oculto'),
    r('ajeno', 'Recetas de cocina'),
  ];
  const s = sugerenciasDe('o', recursos, { excluir: new Set(['oculto']) });
  assert.deepEqual(s.map((x) => [x.id, x.puntos]), [['en-tema', 4], ['titulo', 4], ['nota', 1], ['vista', 1]]);
  assert.deepEqual(s[1].palabras, ['postgresql', 'replicas']); // como están escritas en la etapa
  assert.deepEqual([s[0].mismoTema, s[1].mismoTema], [true, false]);
  assert.equal(sugerenciasDe('o', recursos, { maximo: 2 }).length, 2);
  assert.deepEqual(sugerenciasDe('d', recursos), []); // solo las etapas reciben sugerencias
  assert.deepEqual(sugerenciasDe('no-existe', recursos), []);
});

test('E-G una sugerencia no se guarda: la etapa solo cambia al aceptarla como evidencia', () => con(ejemplo(), async (s) => {
  const d = await crear(s, { tipo: 'decision', titulo: 'Decisión con sugerencias', clase: 'libre' });
  const fuente = (await s.pedir('/api/recursos')).datos.find((x) => x.id === 'r1');
  const o = await crear(s, { tipo: 'opcion', titulo: fuente.titulo, decision: d.id });
  const todos = (await s.pedir('/api/recursos')).datos;
  assert.ok(sugerenciasDe(o.id, todos).some((x) => x.id === 'r1'));
  assert.deepEqual((await archivoDe(s, o.id)).campos.relaciones ?? [], []);
  assert.equal((await relacionar(s, { de: o.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' })).estado, 200);
  assert.ok(!sugerenciasDe(o.id, (await s.pedir('/api/recursos')).datos).some((x) => x.id === 'r1'));
}));

// ---------- G-15 · Reabrir con historial y decisiones reemplazadas ----------

test('G-15 reabrir guarda la elección en el historial, con fecha y por qué cambió, y la decisión queda abierta', () => con(ejemplo(), async (s) => {
  const { d, md, git, pg } = await decisionDeEjemplo(s);
  await futuro(s, 'elegir', { decision: d.id, camino: [md.id, git.id], motivo: 'Lo más simple' });
  const r1 = await futuro(s, 'quitar-eleccion', { decision: d.id, motivo: '  Ahora somos tres  personas ' });
  assert.equal(r1.estado, 200, r1.texto);
  assert.equal(r1.datos.elegido, null);
  assert.equal(r1.datos.historial.length, 1);
  const [primera] = r1.datos.historial;
  assert.deepEqual([primera.camino, primera.motivo, primera.motivoReapertura], [[md.id, git.id], 'Lo más simple', 'Ahora somos tres personas']);
  assert.ok(Date.parse(primera.fecha) <= Date.parse(primera.reabierta), 'se reabre después de elegir');
  // se vuelve a elegir y a reabrir sin motivo: el historial suma y conserva el orden
  await futuro(s, 'elegir', { decision: d.id, camino: [pg.id] });
  const r2 = await futuro(s, 'quitar-eleccion', { decision: d.id });
  assert.deepEqual(r2.datos.historial.map((x) => [x.camino.join(), x.motivoReapertura]), [[`${md.id},${git.id}`, 'Ahora somos tres personas'], [pg.id, '']]);
  const archivo = (await archivoDe(s, d.id)).campos;
  assert.equal(archivo.historial.length, 2);
  assert.equal(archivo.historial[0].motivo_reapertura, 'Ahora somos tres personas');
  assert.ok(!('elegido' in archivo));
  assert.equal((await futuro(s, 'quitar-eleccion', { decision: d.id, motivo: 5 })).estado, 404, 'sin elección no hay nada que reabrir');
  await futuro(s, 'elegir', { decision: d.id, camino: [pg.id] });
  assert.equal((await futuro(s, 'quitar-eleccion', { decision: d.id, motivo: 5 })).estado, 400, 'el motivo debe ser texto');
}));

test('G-15 una decisión reemplaza a otra con la relación «reemplaza», sin tocar su elección', () => con(ejemplo(), async (s) => {
  const { d, md, git } = await decisionDeEjemplo(s);
  await futuro(s, 'elegir', { decision: d.id, camino: [md.id, git.id] });
  const nueva = await crear(s, { tipo: 'decision', titulo: 'ADR 0099 · ¿Dónde guardo ahora?', clase: 'tecnica', padres: ['tema-a'] });
  assert.equal((await relacionar(s, { de: nueva.id, tipo: 'reemplaza', a: d.id })).estado, 200);
  const vieja = (await s.pedir('/api/recursos')).datos.find((r) => r.id === d.id);
  assert.deepEqual(vieja.elegido.camino, [md.id, git.id], 'la elección de la reemplazada se conserva como registro');
  assert.equal((await relacionar(s, { de: d.id, tipo: 'reemplaza', a: nueva.id })).estado, 400, 'no se reemplazan mutuamente');
}));

// G-34 · Qué hacer con lo que salía de una opción eliminada.
test('G-34 quedan sin conectar las consecuencias a las que solo se llega por lo eliminado', () => {
  // o1 → c1 → c2 ; o1 → c3 ; o2 → c3 ; c2 → c4 ; o2 → c4
  const e = (id, tipo, ...a) => ({ id, tipo, padres: ['d'], relaciones: a.map((x) => ({ tipo: 'lleva_a', a: x })) });
  const recursos = [{ id: 'd', tipo: 'decision', padres: [] }, e('o1', 'opcion', 'c1', 'c3'), e('o2', 'opcion', 'c3', 'c4'),
    e('c1', 'consecuencia', 'c2'), e('c2', 'consecuencia', 'c4'), e('c3', 'consecuencia'), e('c4', 'consecuencia')];
  assert.deepEqual(quedanSinConectar(['o1'], recursos).sort(), ['c1', 'c2'], 'c3 y c4 siguen conectadas por o2');
  assert.deepEqual(quedanSinConectar(['o1', 'o2'], recursos).sort(), ['c1', 'c2', 'c3', 'c4']);
  assert.deepEqual(quedanSinConectar(['c3'], recursos), [], 'una punta no deja nada suelto');
  assert.deepEqual(quedanSinConectar(['c1'], recursos), ['c2']);
  assert.deepEqual(quedanSinConectar(['d', 'o1', 'o2', 'c1', 'c2', 'c3', 'c4'], recursos), [], 'eliminar la decisión entera no pregunta');
});
