// G-22 · Guardar la página abierta con un marcador del navegador (D-08 en el ADR 0026).

import test from 'node:test';
import assert from 'node:assert/strict';
import { claveDeDireccion, marcadorDe, datosDeCaptura, yaGuardado } from '../web/captura.js';
import { arrancar, ejemplo } from './ayuda.mjs';

// Corre el código del marcador como lo haría el navegador en una página cualquiera, con lo mínimo que usa.
function pulsarMarcador(codigo, { href, titulo, descripcion }) {
  const abiertas = [];
  const documento = { title: titulo, querySelector: () => (descripcion === undefined ? null : { content: descripcion }) };
  const ventana = { open: (url, nombre, medidas) => abiertas.push({ url, nombre, medidas }) };
  new Function('document', 'location', 'window', codigo.replace(/^javascript:/, ''))(documento, { href }, ventana);
  return abiertas;
}

test('el marcador abre la ventana /capturar de la aplicación con la dirección, el título y la descripción', () => {
  const codigo = marcadorDe('http://127.0.0.1:4173/');
  assert.match(codigo, /^javascript:/);
  assert.ok(!codigo.includes('%'), 'un «%» en un favorito se decodifica al pulsarlo y rompería el código');
  assert.ok(!/fetch|XMLHttpRequest|X-Telarana/.test(codigo), 'el marcador no escribe: solo abre la ventana');
  const [v, ...otras] = pulsarMarcador(codigo, { href: 'https://ejemplo.test/a?b=1&c=ñ', titulo: 'Un  título & más', descripcion: 'Desc' });
  assert.equal(otras.length, 0);
  const url = new URL(v.url);
  assert.equal(url.origin + url.pathname, 'http://127.0.0.1:4173/capturar');
  assert.deepEqual(datosDeCaptura(url.search), { url: 'https://ejemplo.test/a?b=1&c=ñ', titulo: 'Un título & más', descripcion: 'Desc' });
  const sinDescripcion = new URL(pulsarMarcador(codigo, { href: 'https://x.test/', titulo: '' })[0].url);
  assert.deepEqual(datosDeCaptura(sinDescripcion.search), { url: 'https://x.test/', titulo: '', descripcion: '' });
});

test('la ventana solo acepta direcciones http(s) y recorta lo que trae', () => {
  assert.match(datosDeCaptura('').error, /ninguna dirección/);
  assert.match(datosDeCaptura('?url=file%3A%2F%2F%2FC%3A%2Fsecreto.txt').error, /http o https/);
  assert.match(datosDeCaptura('?url=javascript%3Aalert(1)').error, /http o https/);
  const largo = datosDeCaptura(`?url=https%3A%2F%2Fa.test&titulo=${'x'.repeat(500)}&descripcion=${'y'.repeat(900)}`);
  assert.equal(largo.titulo.length, 300);
  assert.equal(largo.descripcion.length, 600);
});

test('una dirección ya guardada se reconoce aunque cambien las mayúsculas del dominio o la barra final', () => {
  const recursos = [{ id: 'a', titulo: 'A', url: 'https://Ejemplo.test/ruta/' }, { id: 'b', titulo: 'Sin url' }];
  assert.equal(yaGuardado('https://ejemplo.test/ruta', recursos)?.id, 'a');
  assert.equal(yaGuardado('https://ejemplo.test/otra', recursos), null);
  assert.equal(yaGuardado('no es una dirección', recursos), null);
  assert.equal(claveDeDireccion('https://EJEMPLO.test/x//'), 'https://ejemplo.test/x');
});

test('el servidor entrega la ventana sin escribir nada y una página ajena no puede crear recursos', async () => {
  const s = await arrancar(ejemplo());
  try {
    const antes = (await s.pedir('/api/recursos')).datos.length;
    const ventana = await s.pedir('/capturar?url=https%3A%2F%2Fnuevo.test%2F&titulo=Nuevo');
    assert.equal(ventana.estado, 200);
    assert.match(ventana.cabeceras.get('content-type'), /text\/html/);
    assert.match(ventana.texto, /capturar\.js/);
    assert.match(ventana.cabeceras.get('content-security-policy'), /frame-ancestors 'self'/, 'una página ajena no puede enmarcarla para robar el clic');
    assert.equal((await s.pedir('/api/recursos')).datos.length, antes, 'abrir la ventana no crea nada');

    const link = { tipo: 'link', url: 'https://nuevo.test/', titulo: 'Nuevo', padres: [] };
    const sinCabecera = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: link, cabeceras: { 'X-Telarana': '' } });
    assert.equal(sinCabecera.estado, 403);
    const deOtroOrigen = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: link, cabeceras: { Origin: 'https://sitio-ajeno.example' } });
    assert.equal(deOtroOrigen.estado, 403);
    assert.equal((await s.pedir('/api/recursos')).datos.length, antes, 'nada se creó');

    // Lo que hace la ventana al pulsar «Guardar»: mismo origen y cabecera propia. Queda en la Bandeja con la vista previa.
    const creado = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { ...link, vistaPrevia: { titulo: 'Nuevo', descripcion: 'De la página' } }, cabeceras: { Origin: s.url } });
    assert.equal(creado.estado, 201);
    assert.deepEqual(creado.datos.padres, []);
    assert.equal(creado.datos.vistaPrevia.descripcion,'De la página');
  } finally { await s.terminar(); }
});
