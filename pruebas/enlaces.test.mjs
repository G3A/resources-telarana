// G-30 · Enlaces rotos y copia del texto de la página. Sin salir a internet: el resolvedor y las conexiones son
// simulados, y el servidor recibe comprobaciones y copias falsas.

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { comprobarEnlace, copiaDeLaPagina, textoLegible, esEstadoRoto, revisarTodos } from '../enlaces.mjs';
import { leerRecurso } from '../servidor.mjs';
import { arrancar, ejemplo } from './ayuda.mjs';

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const buscar = async () => [{ address: '93.184.216.34', family: 4 }]; // toda dirección resuelve a una IP pública
const modulos = (respuestas) => {
  const get = (url, opciones, cb) => {
    const req = new EventEmitter();
    const r = respuestas(url);
    if (r instanceof Error) { queueMicrotask(() => req.emit('error', r)); return req; }
    const { status = 200, headers = { 'content-type': 'text/html; charset=utf-8' }, cuerpo = '' } = r;
    const res = Readable.from([Buffer.from(cuerpo)]);
    Object.assign(res, { statusCode: status, headers });
    queueMicrotask(() => cb(res));
    return req;
  };
  return { http: { get }, https: { get } };
};

test('G-30.1 un enlace que no responde se distingue de uno que pide permiso', async () => {
  const red = modulos((url) => ({ '/bien': { status: 200 }, '/no-esta': { status: 404 }, '/privado': { status: 403 }, '/cae': { status: 503 } })[new URL(url).pathname] ?? new Error('ECONNREFUSED'));
  const probar = (ruta) => comprobarEnlace(`https://sitio.example${ruta}`, { buscar, modulos: red });
  assert.deepEqual(await probar('/bien'), { roto: false, estado: 200 });
  assert.deepEqual(await probar('/no-esta'), { roto: true, motivo: 'respondió 404' });
  assert.deepEqual(await probar('/privado'), { roto: false, estado: 403 }, 'responde, aunque pida permiso');
  assert.deepEqual(await probar('/cae'), { roto: true, motivo: 'respondió 503' });
  assert.equal((await probar('/nada')).roto, true, 'sin conexión');
  assert.deepEqual([404, 410, 500, 418, 401, 403, 429, 200, 301].map(esEstadoRoto), [true, true, true, true, false, false, false, false, false]);
});

test('G-30.3 las reglas de C-03 y G-07: no se consultan direcciones internas ni sitios con sesión', async () => {
  const nunca = { http: { get: () => { throw new Error('no debía conectar'); } }, https: { get: () => { throw new Error('no debía conectar'); } } };
  assert.match((await comprobarEnlace('http://127.0.0.1/admin', { buscar, modulos: nunca })).omitido, /interna/);
  assert.match((await comprobarEnlace('https://empresa.sharepoint.com/sitio', { buscar, modulos: nunca })).omitido, /sesión/);
  const interna = async () => [{ address: '10.0.0.5', family: 4 }];
  assert.match((await comprobarEnlace('https://parece-publico.example/', { buscar: interna, modulos: nunca })).omitido, /red interna/);
  await assert.rejects(copiaDeLaPagina('http://192.168.1.1/', { buscar, modulos: nunca }), /interna/);
  await assert.rejects(copiaDeLaPagina('https://x.example/', { buscar: interna, modulos: nunca }), /red interna/);
});

test('G-30.2 el texto legible deja fuera scripts, estilos y menús, y toma el artículo si lo hay', async () => {
  const html = `<html><head><title>Título del artículo</title><style>.a{}</style></head><body><nav>Menú Inicio</nav>
    <article><h1>Título del artículo</h1><p>Primer p&aacute;rrafo con <b>negrita</b> &amp; m&aacute;s texto suficiente para que cuente como artículo principal de la página, con varias palabras.</p>
    <ul><li>Uno</li><li>Dos</li></ul><script>alert(1)</script><p>Segundo&nbsp;párrafo, también largo para pasar el mínimo de doscientos caracteres del artículo principal.</p></article>
    <footer>Pie de página</footer></body></html>`;
  const t = textoLegible(html);
  assert.match(t, /^Título del artículo\n\nPrimer/, 'el título no se repite si el texto ya empieza por él');
  assert.match(t, /Primer párrafo con negrita & más texto/);
  // Como example.com hoy: el título solo está en <title>.
  assert.equal(textoLegible('<html><head><title>Example Domain</title></head><body><p>This domain is for use in examples.</p></body></html>'),
    'Example Domain\n\nThis domain is for use in examples.');
  assert.match(t, /\n- Uno\n- Dos\n/);
  assert.doesNotMatch(t, /Menú|alert|Pie de página|\.a\{\}/);
  assert.doesNotMatch(t, /\n{3,}/);
  const red = modulos(() => ({ cuerpo: html }));
  assert.equal((await copiaDeLaPagina('https://blog.example/post', { buscar, modulos: red })).texto, t);
  await assert.rejects(copiaDeLaPagina('https://blog.example/archivo.zip', { buscar, modulos: modulos(() => ({ headers: { 'content-type': 'application/zip' } })) }), /no es una página/);
});

test('G-30 la revisión consulta una sola vez cada dirección', async () => {
  const pedidas = [];
  const r = await revisarTodos([{ id: 'a', url: 'https://x.example/1' }, { id: 'b', url: 'https://x.example/1' }, { id: 'c', url: 'https://y.example/' }],
    { comprobar: async (url) => { pedidas.push(url); return { roto: false, estado: 200 }; }, porSitio: 0 });
  assert.equal(r.size, 3);
  assert.deepEqual(pedidas.sort(), ['https://x.example/1', 'https://y.example/']);
});

async function conServidor(enlaces, fn) {
  const s = await arrancar(ejemplo(), { enlaces });
  try { await fn(s); } finally { await s.terminar(); }
}
const terminada = async (s) => { for (let i = 0; i < 100; i++) { const r = (await s.pedir('/api/enlaces/revision')).datos; if (!r.enCurso) return r; await pausa(30); } return null; };

test('G-30.1 «Revisar enlaces» marca con la fecha los que no responden, sin borrarlos ni tocar su fecha de modificación', () => conServidor({
  comprobar: async (url) => { await pausa(50); return url.includes('example.org') ? { roto: true, motivo: 'respondió 404' } : { roto: false, estado: 200 }; },
}, async (s) => {
  const v = (await s.pedir('/api/cambios')).datos.version;
  const r = await s.pedir('/api/enlaces/revisar', { metodo: 'POST', cuerpo: {} });
  assert.equal(r.estado, 202);
  assert.equal(r.datos.total, 2);
  assert.equal((await s.pedir('/api/enlaces/revisar', { metodo: 'POST', cuerpo: {} })).estado, 409, 'una a la vez');
  const fin = await terminada(s);
  assert.deepEqual([fin.revisados, fin.rotos, fin.omitidos], [2, 1, 0]);
  const hoy = new Date().toISOString().slice(0, 10);
  const roto = (await s.pedir('/api/recursos/r2')).datos;
  assert.deepEqual(roto.enlace, { fecha: hoy, roto: true, motivo: 'respondió 404' });
  assert.equal(roto.modificado, null, 'revisar no cuenta como modificarlo');
  assert.deepEqual((await s.pedir('/api/recursos/r1')).datos.enlace, { fecha: hoy, roto: false, motivo: null });
  assert.match(await s.leer('puertos (2).md'), /enlace_revisado: \{"fecha":"[\d-]+","roto":true,"motivo":"respondió 404"\}/);
  assert.deepEqual((await s.pedir(`/api/cambios?desde=${v}`)).datos.cambiados.sort(), ['r1', 'r2'], 'la página se entera');
}));

test('G-30.2 «Guardar copia del texto» la guarda en el recurso, aparte de las notas, y se deshace', () => conServidor({
  copia: async (url) => (url.includes('c4model') ? { texto: 'El modelo C4 tiene cuatro niveles.' } : Promise.reject(new Error('la página respondió 500'))),
}, async (s) => {
  const r = await s.pedir('/api/recursos/r1/copia', { metodo: 'POST', cuerpo: {} });
  assert.equal(r.estado, 200);
  assert.equal(r.datos.copiaPagina.texto, 'El modelo C4 tiene cuatro niveles.');
  assert.equal(r.datos.copiaPagina.url, 'https://c4model.com/');
  assert.equal(r.datos.cuerpo.trim(), 'Mi nota sobre C4.', 'las notas no cambian');
  const archivo = leerRecurso(await s.leer('c4 (1).md'));
  assert.equal(archivo.campos.copia_pagina.texto, 'El modelo C4 tiene cuatro niveles.');
  assert.equal(archivo.cuerpo.trim(), 'Mi nota sobre C4.');
  assert.equal((await s.pedir('/api/deshacer', { metodo: 'POST', cuerpo: { id: r.datos.operacion } })).estado, 200);
  assert.equal((await s.pedir('/api/recursos/r1')).datos.copiaPagina, null);

  const mal = await s.pedir('/api/recursos/r2/copia', { metodo: 'POST', cuerpo: {} });
  assert.equal(mal.estado, 502);
  assert.match(mal.datos.error, /No se guardó la copia: la página respondió 500/);
  assert.doesNotMatch(await s.leer('puertos (2).md'), /copia_pagina/);
  assert.equal((await s.pedir('/api/recursos/r3/copia', { metodo: 'POST', cuerpo: {} })).estado, 400, 'solo links');
}));

test('G-30.1 el script también existe: «node enlaces.mjs --prueba» no consulta una dirección interna', async () => {
  const { execFile } = await import('node:child_process');
  const salida = await new Promise((resolver, rechazar) => execFile(process.execPath, ['enlaces.mjs', '--prueba', 'http://127.0.0.1/admin'], { cwd: new URL('..', import.meta.url) },
    (e, stdout) => (e ? rechazar(e) : resolver(stdout))));
  assert.match(salida, /omitido/);
  assert.match(salida, /interna/);
});
