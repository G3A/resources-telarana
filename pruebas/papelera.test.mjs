// Pantalla de la papelera: listar, restaurar y borrar definitivamente. Siempre sobre carpetas temporales.

import test from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, ejemplo, md, PNG } from './ayuda.mjs';

const porId = (lista) => new Map(lista.map((r) => [r.id, r]));
const con = async (recursos, fn, opciones) => {
  const s = await arrancar(recursos, opciones);
  try { await fn(s); } finally { await s.terminar(); }
};
const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });
const conImagen = { otros: { 'imagenes/aaaa.png': PNG } };

test('la papelera lista lo eliminado con su título, tipo y si tiene archivo', () => con(ejemplo(), async (s) => {
  assert.deepEqual((await s.pedir('/api/papelera')).datos, []); // sin carpeta _papelera no falla
  await post(s, '/api/eliminar', { ids: ['r1', 'r4'] });
  const { estado, datos } = await s.pedir('/api/papelera');
  assert.equal(estado, 200);
  assert.deepEqual(datos, [
    { archivo: 'c4 (1).md', tipo: 'link', titulo: 'Guía del modelo C4', url: 'https://c4model.com/', conAdjunto: false },
    { archivo: 'imagen (4).md', tipo: 'imagen', titulo: 'Imagen del 2026-11-04', url: null, conAdjunto: true },
  ]);
}, conImagen));

test('una entrada de la papelera se puede ver completa, con su imagen, sin restaurarla (C-08)', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r3', 'r4'] });
  const texto = await s.pedir('/api/papelera/suelto (3).md');
  assert.equal(texto.estado, 200);
  assert.equal(texto.datos.titulo, 'Texto suelto');
  assert.equal(typeof texto.datos.cuerpo, 'string');
  assert.equal(texto.datos.archivoMd, 'suelto (3).md');
  assert.equal(texto.datos.rutaAdjunto, null);
  const imagen = await s.pedir('/api/papelera/imagen (4).md');
  assert.equal(imagen.datos.rutaAdjunto, '/papelera/imagenes/aaaa.png');
  assert.equal((await s.pedir('/papelera/imagenes/aaaa.png')).estado, 200);
  assert.deepEqual((await s.listar('_papelera')).sort(), ['imagen (4).md', 'imagenes', 'suelto (3).md']); // verla no mueve nada
  assert.equal(porId((await s.pedir('/api/recursos')).datos).has('r3'), false);
}, conImagen));

test('si otro recurso vivo usa la imagen, la entrada la muestra desde su carpeta', () => con({
  ...ejemplo(),
  'copia (5).md': md({ id: 'r5', tipo: 'imagen', titulo: 'La misma imagen', archivo: 'imagenes/aaaa.png', padres: [], metacampos: {} }),
}, async (s) => {
  await post(s, '/api/eliminar', { ids: ['r4'] });
  assert.equal((await s.pedir('/api/papelera/imagen (4).md')).datos.rutaAdjunto, '/imagenes/aaaa.png');
}, conImagen));

test('ver la papelera no deja leer nada fuera de ella', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r1'] });
  for (const ruta of ['/api/papelera/no-existe.md', '/api/papelera/..%2Frecursos%2Fsuelto (3).md', '/api/papelera/suelto (3).md']) {
    assert.ok([403, 404].includes((await s.pedir(ruta)).estado), ruta);
  }
  for (const ruta of ['/papelera/c4 (1).md', '/papelera/imagenes/..%2F..%2Frecursos%2Fsuelto (3).md', '/papelera/imagenes/no.png']) {
    assert.ok([403, 404].includes((await s.pedir(ruta)).estado), ruta);
  }
}));

test('borrar definitivamente quita del disco el recurso y su imagen, y solo lo seleccionado', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r1', 'r3', 'r4'] });
  const { estado, datos } = await post(s, '/api/papelera/borrar', { archivos: ['imagen (4).md', 'c4 (1).md'] });
  assert.equal(estado, 200);
  assert.equal(datos.borrados, 2);
  assert.deepEqual(await s.listar('_papelera'), ['imagenes', 'suelto (3).md']);
  assert.deepEqual(await s.listar('_papelera/imagenes'), []);
  assert.deepEqual((await s.pedir('/api/papelera')).datos.map((e) => e.archivo), ['suelto (3).md']);
  assert.equal(porId((await s.pedir('/api/recursos')).datos).has('r2'), true); // lo vivo no se toca
}, conImagen));

test('borrar definitivamente conserva la imagen si otra entrada de la papelera la usa', () => con({
  ...ejemplo(),
  'copia (5).md': md({ id: 'r5', tipo: 'imagen', titulo: 'La misma imagen', archivo: 'imagenes/aaaa.png', padres: [], metacampos: {} }),
}, async (s) => {
  await post(s, '/api/eliminar', { ids: ['r4', 'r5'] });
  await post(s, '/api/papelera/borrar', { archivos: ['imagen (4).md'] });
  assert.deepEqual(await s.listar('_papelera/imagenes'), ['aaaa.png']);
  await post(s, '/api/papelera/borrar', { archivos: ['copia (5).md'] });
  assert.deepEqual(await s.listar('_papelera/imagenes'), []);
}, conImagen));

test('borrar definitivamente es todo o nada y no acepta rutas fuera de la papelera', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r1'] });
  for (const archivos of [['c4 (1).md', 'no-existe.md'], ['../recursos/suelto (3).md'], ['imagenes'], [], 'c4 (1).md', [7]]) {
    const r = await post(s, '/api/papelera/borrar', { archivos });
    assert.ok([400, 404].includes(r.estado), JSON.stringify(archivos));
  }
  assert.deepEqual(await s.listar('_papelera'), ['c4 (1).md']);
  assert.equal((await s.listar('recursos')).includes('suelto (3).md'), true);
  const sinCabecera = await s.pedir('/api/papelera/borrar', { metodo: 'POST', cuerpo: { archivos: ['c4 (1).md'] }, cabeceras: { 'X-Telarana': '0' } });
  assert.equal(sinCabecera.estado, 403);
  assert.deepEqual(await s.listar('_papelera'), ['c4 (1).md']);
}));

test('después de borrar definitivamente ya no se puede deshacer esa eliminación', () => con(ejemplo(), async (s) => {
  const { datos } = await post(s, '/api/eliminar', { ids: ['r1'] });
  await post(s, '/api/papelera/borrar', { archivos: ['c4 (1).md'] });
  assert.equal((await post(s, '/api/restaurar', { lote: datos.lote })).estado, 404);
}));

test('restaurar desde la papelera devuelve el recurso, su imagen y sus padres que aún existen', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r2', 'r4'] });
  await post(s, '/api/eliminar', { ids: ['tema-c'], hijos: 'bandeja' });
  const { estado, datos } = await post(s, '/api/papelera/restaurar', { archivos: ['puertos (2).md', 'imagen (4).md'] });
  assert.equal(estado, 200);
  assert.deepEqual(datos.restaurados.sort(), ['r2', 'r4']);
  const r = porId((await s.pedir('/api/recursos')).datos);
  assert.deepEqual(r.get('r2').padres, ['tema-b']); // tema-c sigue en la papelera
  assert.match(await s.leer('puertos (2).md'), /padres: \["tema-b"\]/);
  assert.deepEqual(await s.listar('imagenes'), ['aaaa.png']);
  assert.equal((await s.pedir('/imagenes/aaaa.png')).estado, 200);
  assert.deepEqual((await s.pedir('/api/papelera')).datos.map((e) => e.archivo), ['Pruebas.md']);
}, conImagen));

test('restaurar sirve después de reiniciar el servidor', async () => {
  const s = await arrancar(ejemplo());
  try {
    await post(s, '/api/eliminar', { ids: ['r3'] });
    await post(s, '/api/recargar', {}); // el índice se arma de nuevo, como al arrancar
    assert.equal((await post(s, '/api/papelera/restaurar', { archivos: ['suelto (3).md'] })).estado, 200);
    assert.equal((await s.pedir('/api/recursos/r3')).datos.titulo, 'Texto suelto');
  } finally { await s.terminar(); }
});

test('restaurar rechaza todo si un id o un nombre de archivo ya está en uso', () => con(ejemplo(), async (s) => {
  await post(s, '/api/eliminar', { ids: ['r1', 'r3'] });
  await s.escribir('otro.md', md({ id: 'r3', tipo: 'texto', titulo: 'Ocupa el id', padres: [], metacampos: {} }));
  await post(s, '/api/recargar', {});
  const r = await post(s, '/api/papelera/restaurar', { archivos: ['c4 (1).md', 'suelto (3).md'] });
  assert.equal(r.estado, 409);
  assert.deepEqual((await s.listar('_papelera')).sort(), ['c4 (1).md', 'suelto (3).md']);
  assert.equal(porId((await s.pedir('/api/recursos')).datos).has('r1'), false);
}));
