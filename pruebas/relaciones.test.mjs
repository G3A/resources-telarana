// G-17 · Relaciones con tipo entre recursos cualquiera (ADR 0014). Sobre una carpeta temporal, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerRecurso } from '../servidor.mjs';
import { VINCULOS } from '../web/futuros.js';
import { arrancar, ejemplo } from './ayuda.mjs';

async function con(fn) {
  const s = await arrancar(ejemplo());
  try { await fn(s); } finally { await s.terminar(); }
}
const relacionar = (s, cuerpo) => s.pedir('/api/relaciones', { metodo: 'POST', cuerpo });
const quitar = (s, cuerpo) => s.pedir('/api/relaciones/quitar', { metodo: 'POST', cuerpo });
const resumenDe = async (s, id) => (await s.pedir('/api/recursos')).datos.find((r) => r.id === id);

test('dos recursos cualquiera se relacionan con cada tipo, y se guarda en el origen (G-17.1 y .3)', async () => {
  await con(async (s) => {
    for (const tipo of Object.keys(VINCULOS)) {
      const r = await relacionar(s, { de: 'r1', tipo, a: tipo === 'relacionado' ? 'r3' : 'r2' });
      assert.equal(r.estado, 200, `${tipo}: ${r.texto}`);
    }
    const guardado = leerRecurso(await s.leer('c4 (1).md')).campos.relaciones;
    assert.deepEqual(guardado, [
      { tipo: 'implementa', a: 'r2' }, { tipo: 'depende_de', a: 'r2' }, { tipo: 'reemplaza', a: 'r2' }, { tipo: 'contradice', a: 'r2' }, { tipo: 'relacionado', a: 'r3' }, { tipo: 'verifica', a: 'r2' },
    ]);
    assert.equal((await resumenDe(s, 'r1')).relaciones.length, Object.keys(VINCULOS).length);
    assert.equal(leerRecurso(await s.leer('puertos (2).md')).campos.relaciones, undefined, 'el destino no se escribe');
    // un tema y una imagen también pueden relacionarse
    assert.equal((await relacionar(s, { de: 'tema-a', tipo: 'relacionado', a: 'r4' })).estado, 200);
  });
});

test('relacionar dos veces lo mismo no duplica, y quitar deja el archivo sin la relación (G-17.3)', async () => {
  await con(async (s) => {
    await relacionar(s, { de: 'r1', tipo: 'implementa', a: 'r2' });
    await relacionar(s, { de: 'r1', tipo: 'implementa', a: 'r2' });
    assert.deepEqual(leerRecurso(await s.leer('c4 (1).md')).campos.relaciones, [{ tipo: 'implementa', a: 'r2' }]);
    assert.equal((await quitar(s, { de: 'r1', tipo: 'implementa', a: 'r2' })).estado, 200);
    assert.deepEqual(leerRecurso(await s.leer('c4 (1).md')).campos.relaciones, []);
  });
});

test('se rechazan un tipo desconocido, relacionarse consigo mismo, un ciclo de reemplazos y «relacionado» repetido al revés', async () => {
  await con(async (s) => {
    assert.equal((await relacionar(s, { de: 'r1', tipo: 'inventado', a: 'r2' })).estado, 400);
    assert.equal((await relacionar(s, { de: 'r1', tipo: 'implementa', a: 'r1' })).estado, 400);
    assert.equal((await relacionar(s, { de: 'r1', tipo: 'implementa', a: 'no-existe' })).estado, 404);
    await relacionar(s, { de: 'r1', tipo: 'reemplaza', a: 'r2' });
    await relacionar(s, { de: 'r2', tipo: 'reemplaza', a: 'r3' });
    const ciclo = await relacionar(s, { de: 'r3', tipo: 'reemplaza', a: 'r1' });
    assert.equal(ciclo.estado, 400);
    assert.match(ciclo.datos.error, /ciclo de reemplazos/);
    await relacionar(s, { de: 'r1', tipo: 'relacionado', a: 'r3' });
    const alReves = await relacionar(s, { de: 'r3', tipo: 'relacionado', a: 'r1' });
    assert.equal(alReves.estado, 400);
    assert.match(alReves.datos.error, /ya están relacionados/);
    assert.equal((await relacionar(s, { de: 'r3', tipo: 'contradice', a: 'r1' })).estado, 200, 'otros tipos sí admiten el sentido contrario');
  });
});

test('al eliminar el destino la relación se oculta y vuelve al restaurar; al borrarlo definitivamente se quita del archivo (G-17.4)', async () => {
  await con(async (s) => {
    await relacionar(s, { de: 'r1', tipo: 'depende_de', a: 'r3' });
    await relacionar(s, { de: 'r1', tipo: 'implementa', a: 'r2' });
    await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r3'] } });
    assert.deepEqual((await resumenDe(s, 'r1')).relaciones, [{ tipo: 'implementa', a: 'r2' }], 'no se entrega una relación hacia lo eliminado');
    const entrada = (await s.pedir('/api/papelera')).datos.find((e) => e.id === 'r3' || e.titulo === 'Texto suelto');
    assert.ok(entrada, 'el eliminado está en la papelera');
    await s.pedir('/api/papelera/restaurar', { metodo: 'POST', cuerpo: { archivos: [entrada.archivo] } });
    assert.equal((await resumenDe(s, 'r1')).relaciones.length, 2, 'al restaurar vuelve la relación');
    await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r3'] } });
    const borrar = await s.pedir('/api/papelera/borrar', { metodo: 'POST', cuerpo: { archivos: [entrada.archivo] } });
    assert.equal(borrar.estado, 200, borrar.texto);
    assert.deepEqual(leerRecurso(await s.leer('c4 (1).md')).campos.relaciones, [{ tipo: 'implementa', a: 'r2' }], 'ningún id sin destino queda en el archivo');
  });
});

test('las reglas de Futuros siguen igual: una nota no puede «llevar a» ni tener evidencia', async () => {
  await con(async (s) => {
    const r = await relacionar(s, { de: 'r1', tipo: 'evidencia', a: 'r2', sentido: 'a_favor' });
    assert.equal(r.estado, 400);
    assert.match(r.datos.error, /Solo una opción o una consecuencia/);
  });
});
