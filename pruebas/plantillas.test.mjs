// G-28 · Plantillas de cuerpo: un apunte dentro del tema «Plantillas» (D-04 en el ADR 0026).

import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANTILLAS_DE_EJEMPLO, TEMA_DE_PLANTILLAS, esTemaDePlantillas, plantillasDe, contenidoConPlantilla } from '../web/plantillas.js';
import { arrancar, ejemplo } from './ayuda.mjs';

const R = (id, tipo, titulo, padres = []) => ({ id, tipo, titulo, padres });

test('una plantilla es un apunte o un mensaje que cuelga directo del tema «Plantillas»', () => {
  const recursos = [
    R('t', 'tema', 'plantillas'), R('otro', 'tema', 'Plantillas viejas'),
    R('b', 'nota', 'Tarea', ['t']), R('a', 'nota', 'ADR', ['t', 'otro']), R('m', 'texto', 'Mensaje', ['t']),
    R('l', 'link', 'Un link', ['t']), R('sub', 'tema', 'Subtema', ['t']), R('nieto', 'nota', 'Nieto', ['sub']), R('fuera', 'nota', 'Fuera', ['otro']),
  ];
  assert.ok(esTemaDePlantillas(R('x', 'tema', ' PLANTILLAS ')), 'sin distinguir mayúsculas ni espacios');
  assert.ok(!esTemaDePlantillas(R('x', 'nota', 'Plantillas')), 'tiene que ser un tema');
  assert.deepEqual(plantillasDe(recursos).map((r) => r.id), ['a', 'm', 'b'], 'ordenadas por título; sin links, subtemas ni lo de más abajo');
  assert.deepEqual(plantillasDe(new Map(recursos.map((r) => [r.id, r]))).map((r) => r.id), ['a', 'm', 'b']);
  assert.deepEqual(plantillasDe([R('n', 'nota', 'Suelto')]), [], 'sin tema no hay plantillas');
});

test('elegir una plantilla no pisa lo que ya se escribió', () => {
  assert.equal(contenidoConPlantilla('', '## A\n'), '## A\n');
  assert.equal(contenidoConPlantilla('   \n', '## A\n'), '## A\n', 'solo espacios cuenta como vacío');
  assert.equal(contenidoConPlantilla('## A\n', '## B\n', '## A\n'), '## B\n', 'la plantilla anterior sin tocar se cambia por la nueva');
  assert.equal(contenidoConPlantilla('Lo mío\n\n', '## B\n', '## A\n'), 'Lo mío\n\n## B\n', 'lo escrito queda arriba');
});

test('las de ejemplo son las cuatro de la historia, con sus secciones', () => {
  assert.deepEqual(PLANTILLAS_DE_EJEMPLO.map((p) => p.titulo), ['ADR', 'Historia', 'Tarea', 'Retrospectiva']);
  const adr = PLANTILLAS_DE_EJEMPLO[0].cuerpo;
  for (const s of ['## Contexto', '## Decisión', '## Consecuencias']) assert.ok(adr.includes(s), s);
  assert.match(PLANTILLAS_DE_EJEMPLO[1].cuerpo, /\*Dado\*.*\*cuando\*.*\*entonces\*/);
});

test('una plantilla es un recurso más: se crea, se edita y lo nuevo sale de su texto actual', async () => {
  const s = await arrancar(ejemplo());
  try {
    const crear = (cuerpo) => s.pedir('/api/recursos', { metodo: 'POST', cuerpo });
    const tema = (await crear({ tipo: 'tema', titulo: TEMA_DE_PLANTILLAS, padres: [] })).datos;
    const adr = (await crear({ tipo: 'nota', titulo: 'ADR', cuerpo: PLANTILLAS_DE_EJEMPLO[0].cuerpo, padres: [tema.id] })).datos;
    await s.pedir(`/api/recursos/${adr.id}`, { metodo: 'PATCH', cuerpo: { cuerpo: '## Contexto\n\n## Decisión\n\n## Consecuencias\n\n## Alternativas\n' } });
    const hay = plantillasDe((await s.pedir('/api/recursos')).datos);
    assert.deepEqual(hay.map((r) => r.titulo), ['ADR']);
    const { cuerpo } = (await s.pedir(`/api/recursos/${hay[0].id}`)).datos;
    const nuevo = (await crear({ tipo: 'nota', titulo: 'ADR 0099', cuerpo: contenidoConPlantilla('', cuerpo), padres: [] })).datos;
    assert.match(nuevo.cuerpo, /## Alternativas/, 'el apunte nuevo parte de la plantilla editada');
    assert.deepEqual(nuevo.padres, [], 'no hereda el tema de la plantilla');
  } finally { await s.terminar(); }
});
