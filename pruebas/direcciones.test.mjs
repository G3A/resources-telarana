// Pruebas del filtro de direcciones internas por la IP resuelta (G-07). Sin salir a internet:
// el resolvedor es simulado, y la única conexión real es a un servidor local de la propia prueba.

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { esIpPublica, resolverPublica, lookupFijo, pedir, obtenerVistaPrevia } from '../enriquecer.mjs';
import { arrancar } from './ayuda.mjs';

// Un resolvedor simulado: nombre → lista de IP. Cuenta cuántas veces se le preguntó.
const resolvedor = (tabla) => {
  const buscar = async (nombre) => {
    buscar.llamadas.push(nombre);
    const r = typeof tabla[nombre] === 'function' ? tabla[nombre]() : tabla[nombre];
    if (!r) throw Object.assign(new Error('no existe'), { code: 'ENOTFOUND' });
    return r.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }));
  };
  buscar.llamadas = [];
  return buscar;
};

// http/https simulados: anotan a qué IP conectaría cada petición (preguntándole a su lookup) y responden lo que se pida.
const modulosFalsos = (respuestas) => {
  const conexiones = [];
  const get = (url, opciones, cb) => {
    const req = new EventEmitter();
    opciones.lookup(new URL(url).hostname, {}, (error, address) => {
      conexiones.push({ url, ip: address });
      const { status = 200, headers = { 'content-type': 'text/html' }, cuerpo = '' } = respuestas(url) ?? {};
      const res = Readable.from([Buffer.from(cuerpo)]);
      Object.assign(res, { statusCode: status, headers });
      queueMicrotask(() => cb(res));
    });
    return req;
  };
  return { modulos: { http: { get }, https: { get } }, conexiones };
};

const noPublica = (e) => e.code === 'NO_PUBLICA';

test('esIpPublica rechaza las IP internas, reservadas y de multidifusión, en IPv4 e IPv6', () => {
  for (const ip of ['127.0.0.1', '127.8.9.10', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1', '192.0.0.8', '224.0.0.1', '255.255.255.255',
    '::', '::1', '[::1]', 'fe80::1%eth0', 'fd12:3456::1', 'fc00::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '::ffff:7f00:1', '::127.0.0.1', '64:ff9b::a00:1', 'no es una ip', '999.1.1.1']) {
    assert.equal(esIpPublica(ip), false, ip);
  }
  for (const ip of ['8.8.8.8', '1.1.1.1', '172.15.0.1', '172.32.0.1', '100.128.0.1', '203.0.113.7', '2606:4700::1111', '::ffff:8.8.8.8']) {
    assert.equal(esIpPublica(ip), true, ip);
  }
});

test('G-07.1 un nombre público que resuelve a una IP interna se rechaza', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.10', '169.254.169.254', '::1', 'fd00::5']) {
    const buscar = resolvedor({ 'publico.example': [ip] });
    await assert.rejects(resolverPublica('publico.example', buscar), noPublica, ip);
  }
});

test('G-07.1 basta una respuesta interna entre varias para rechazar', async () => {
  const buscar = resolvedor({ 'mixto.example': ['93.184.216.34', '10.0.0.1'] });
  await assert.rejects(resolverPublica('mixto.example', buscar), noPublica);
});

test('resolverPublica devuelve la primera IP si todas son públicas; una IP escrita no se resuelve', async () => {
  const buscar = resolvedor({ 'publico.example': ['93.184.216.34', '2606:2800::1'] });
  assert.deepEqual(await resolverPublica('publico.example', buscar), { address: '93.184.216.34', family: 4 });
  assert.deepEqual(await resolverPublica('8.8.8.8', buscar), { address: '8.8.8.8', family: 4 });
  assert.deepEqual(buscar.llamadas, ['publico.example']);
  await assert.rejects(resolverPublica('no-existe.example', buscar), /sin conexión \(ENOTFOUND\)/);
});

test('G-07.1 pedir no llega a conectar si el nombre resuelve a una red interna', async () => {
  const buscar = resolvedor({ 'trampa.example': ['127.0.0.1'] });
  const { modulos, conexiones } = modulosFalsos(() => ({ cuerpo: '<title>Secreto</title>' }));
  await assert.rejects(pedir('https://trampa.example/', 'text/html', { buscar, modulos }), noPublica);
  assert.equal(conexiones.length, 0);
});

test('G-07.2 se conecta a la IP validada aunque el nombre cambie de respuesta después', async () => {
  // Primera respuesta pública, después interna: un cambio de DNS entre validar y conectar.
  let veces = 0;
  const buscar = resolvedor({ 'cambiante.example': () => (veces++ === 0 ? ['93.184.216.34'] : ['127.0.0.1']) });
  const { modulos, conexiones } = modulosFalsos(() => ({ cuerpo: '<title>Página pública</title>' }));
  const r = await pedir('https://cambiante.example/articulo', 'text/html', { buscar, modulos });
  assert.equal(r.status, 200);
  assert.deepEqual(buscar.llamadas, ['cambiante.example']); // se resolvió una sola vez
  assert.deepEqual(conexiones, [{ url: 'https://cambiante.example/articulo', ip: '93.184.216.34' }]);
});

test('G-07.1 y .2 cada redirección se resuelve y se valida de nuevo', async () => {
  const buscar = resolvedor({ 'publico.example': ['93.184.216.34'], 'otro.example': ['198.51.100.20'], 'interno.example': ['10.0.0.5'] });
  const respuestas = (url) => ({
    'https://publico.example/a': { status: 301, headers: { location: 'https://otro.example/b' } },
    'https://otro.example/b': { status: 302, headers: { location: 'http://interno.example/admin' } },
  })[url];
  const { modulos, conexiones } = modulosFalsos(respuestas);
  await assert.rejects(pedir('https://publico.example/a', 'text/html', { buscar, modulos }), noPublica);
  assert.deepEqual(conexiones.map((c) => c.ip), ['93.184.216.34', '198.51.100.20']); // nunca a 10.0.0.5
  assert.deepEqual(buscar.llamadas, ['publico.example', 'otro.example', 'interno.example']);
});

test('obtenerVistaPrevia lee la página pedida a la IP validada', async () => {
  const buscar = resolvedor({ 'publico.example': ['93.184.216.34'] });
  const { modulos } = modulosFalsos(() => ({ cuerpo: '<html><head><title>Una guía</title><meta name="description" content="Corta"></head></html>' }));
  assert.deepEqual(await obtenerVistaPrevia('https://publico.example/guia', { buscar, modulos }), { titulo: 'Una guía', descripcion: 'Corta' });
});

test('G-07.2 con el http real de Node, lookupFijo decide a qué IP se conecta y el Host sigue siendo el nombre', async () => {
  const servidor = http.createServer((req, res) => { res.end(req.headers.host); });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const { port } = servidor.address();
  try {
    // El nombre no existe en ningún DNS: si la conexión volviera a resolverlo, fallaría.
    const host = await new Promise((resolver, rechazar) => {
      http.get(`http://no-existe-en-dns.invalid:${port}/`, { lookup: lookupFijo({ address: '127.0.0.1', family: 4 }) }, (res) => {
        let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => resolver(t));
      }).on('error', rechazar);
    });
    assert.equal(host, `no-existe-en-dns.invalid:${port}`);
  } finally { servidor.close(); }
});

test('G-07.1 «Traer datos de la página» dice que no se consultó si el nombre resuelve a una red interna', async () => {
  const buscar = resolvedor({ 'trampa.example': ['192.168.0.1'] });
  const s = await arrancar({}, { vistaPrevia: (url) => obtenerVistaPrevia(url, { buscar }) });
  try {
    const { datos } = await s.pedir('/api/vista-previa', { metodo: 'POST', cuerpo: { url: 'https://trampa.example/' } });
    assert.deepEqual(datos, { consultada: false, motivo: 'La dirección apunta a una red interna: no se consultó.' });
  } finally { await s.terminar(); }
});
