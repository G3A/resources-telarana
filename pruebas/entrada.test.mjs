// G-23 · Carpeta de entrada vigilada. Sobre carpetas temporales, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { arrancar, ejemplo, PNG, PDF } from './ayuda.mjs';

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(fn, ms = 5000) {
  const fin = Date.now() + ms;
  for (;;) { const x = await fn(); if (x || Date.now() > fin) return x; await pausa(50); }
}
const enEntrada = (s, nombre, contenido) => writeFile(path.join(s.datos, 'entrada', nombre), contenido);
const recursos = async (s) => (await s.pedir('/api/recursos')).datos;

test('G-23.1 lo soltado en la carpeta de entrada aparece en la Bandeja en menos de 5 s, según su tipo', async () => {
  const s = await arrancar(ejemplo());
  try {
    const v = (await s.pedir('/api/cambios')).datos.version;
    const antes = Date.now();
    await enEntrada(s, 'diagrama.png', PNG);
    await enEntrada(s, 'Informe trimestral.pdf', PDF);
    await enEntrada(s, 'Idea suelta.md', '# Idea\n\nAlgo para **pensar**.');
    await enEntrada(s, 'lista.txt', 'uno\ndos');
    const llegaron = await hasta(async () => {
      const r = await recursos(s);
      const de = (t) => r.find((x) => x.titulo === t);
      return de('diagrama') && de('Informe trimestral') && de('Idea suelta') && de('lista') ? r : null;
    });
    assert.ok(llegaron, 'llegaron los cuatro');
    assert.ok(Date.now() - antes < 5000, `tardó ${Date.now() - antes} ms`);
    const de = (t) => llegaron.find((x) => x.titulo === t);
    assert.deepEqual(['diagrama', 'Informe trimestral', 'Idea suelta', 'lista'].map((t) => [de(t).tipo, de(t).padres.length]),
      [['imagen', 0], ['pdf', 0], ['nota', 0], ['nota', 0]], 'en la Bandeja, sin tema');
    assert.equal((await s.pedir(`/api/recursos/${de('Idea suelta').id}`)).datos.cuerpo, '# Idea\n\nAlgo para **pensar**.');
    assert.match(de('diagrama').archivo, /^imagenes\/[0-9a-f]{16}\.png$/);
    const c = (await s.pedir(`/api/cambios?desde=${v}`)).datos;
    assert.equal(c.cambiados.length, 4, 'la página se entera sin recargar (G-24)');
  } finally { await s.terminar(); }
});

test('G-23.2 el archivo sale de la entrada y el original queda en _entrada-procesada', async () => {
  const s = await arrancar(ejemplo());
  try {
    await enEntrada(s, 'nota.txt', 'primera');
    assert.ok(await hasta(async () => (await recursos(s)).some((r) => r.titulo === 'nota')));
    await enEntrada(s, 'nota.txt', 'segunda'); // mismo nombre otra vez
    assert.ok(await hasta(async () => (await recursos(s)).filter((r) => r.titulo === 'nota').length === 2));
    assert.ok(await hasta(async () => (await s.listar('entrada')).length === 0), 'la entrada quedó vacía');
    const procesada = (await s.listar('_entrada-procesada')).sort();
    assert.deepEqual(procesada, ['nota (2).txt', 'nota.txt'], 'sin pisar el anterior');
    assert.equal(await readFile(path.join(s.datos, '_entrada-procesada', 'nota.txt'), 'utf8'), 'primera');
    const { operaciones } = (await s.pedir('/api/operaciones')).datos;
    assert.ok(!operaciones.some((o) => o.tipo === 'entrada'), 'no va al historial: deshacerlo la traería de nuevo');
  } finally { await s.terminar(); }
});

test('G-23.3 un tipo no admitido o de más de 20 MB se queda y se dice por qué', async () => {
  const s = await arrancar(ejemplo());
  try {
    await enEntrada(s, 'informe.docx', Buffer.from('PK\u0003\u0004 no soy una imagen'));
    await enEntrada(s, 'enorme.png', Buffer.concat([PNG, Buffer.alloc(20 * 1024 * 1024)]));
    await enEntrada(s, 'texto.txt', Buffer.from([0xff, 0xfe, 0x00, 0xd8])); // no es UTF-8
    const rechazados = await hasta(async () => { const e = (await s.pedir('/api/entrada')).datos; return e.rechazados.length === 3 ? e.rechazados : null; });
    assert.deepEqual(rechazados.map((x) => x.nombre), ['enorme.png', 'informe.docx', 'texto.txt']);
    assert.match(rechazados[0].motivo, /20 MB/);
    assert.match(rechazados[1].motivo, /no es una imagen/);
    assert.match(rechazados[2].motivo, /UTF-8/);
    assert.deepEqual((await s.listar('entrada')).sort(), ['enorme.png', 'informe.docx', 'texto.txt'], 'se quedan en la carpeta');
    assert.equal((await s.pedir('/api/cambios')).datos.entrada.length, 3, 'la página lo sabe con la consulta de siempre');
    assert.equal((await recursos(s)).length, 7, 'no se creó nada');
    await unlink(path.join(s.datos, 'entrada', 'informe.docx'));
    assert.ok(await hasta(async () => (await s.pedir('/api/entrada')).datos.rechazados.length === 2), 'al quitarlo, deja de avisarse');
  } finally { await s.terminar(); }
});

test('G-23 lo que ya estaba en la entrada se trae al arrancar', async () => {
  const s = await arrancar(ejemplo(), { otros: { 'entrada/antes.md': 'Estaba antes de arrancar.', 'entrada/.oculto.md': 'x', 'entrada/bajando.crdownload': 'x' } });
  try {
    assert.ok(await hasta(async () => (await recursos(s)).some((r) => r.titulo === 'antes')));
    // El recurso entra al índice un instante antes de que el original salga de la entrada (servidor.mjs, traerDeEntrada):
    // se espera también a que se mueva. Sin esto falló en el runner de Windows de GitHub (G-03).
    await hasta(async () => !(await s.listar('entrada')).includes('antes.md'));
    assert.deepEqual((await s.listar('entrada')).sort(), ['.oculto.md', 'bajando.crdownload'], 'los ocultos y las descargas a medias se ignoran');
    assert.deepEqual((await s.pedir('/api/entrada')).datos.rechazados, []);
  } finally { await s.terminar(); }
});
