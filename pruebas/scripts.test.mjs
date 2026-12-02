// Pruebas de las funciones puras de los scripts de importación y de unir.mjs sobre una carpeta temporal.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodificar, aTexto, analizarMensaje, mensajeARecursos, tituloDeUrl, nombreSeguro, aMarkdown } from '../extraer.mjs';
import { esDireccionPublica, exigeSesion, extraerVistaPrevia, tituloDeducido } from '../enriquecer.mjs';
import { leerRecurso } from '../servidor.mjs';
import { carpetaDePrueba, md } from './ayuda.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ejecutar = promisify(execFile);

// ---------- extraer.mjs ----------

test('decodificar y aTexto convierten el HTML de Teams en texto', () => {
  assert.equal(decodificar('&amp;&#233;&#xE9;&lt;&desconocida;'), '&éé<&desconocida;');
  assert.equal(aTexto('<p>Hola <b>mundo</b></p><p>Otra<br>línea &amp; fin</p>'), 'Hola mundo\nOtra\nlínea & fin');
});

test('analizarMensaje separa links, imágenes, adjuntos y texto', () => {
  const m = {
    body: { contentType: 'html', content: '<p>Mira esto <a href="https://a.example/x?b=1&amp;c=2">https://a.example/x?b=1&amp;c=2</a> y <a href="https://b.example/">la guía</a></p><img src="https://graph.microsoft.com/v1.0/chats/1/messages/2/hostedContents/3/$value"><img src="https://otro.example/rastreador.png"><a href="javascript:alert(1)">trampa</a>' },
    attachments: [{ contentType: 'reference', name: 'Informe.docx', contentUrl: 'https://empresa.sharepoint.com/Informe.docx' }, { contentType: 'messageReference', id: '9' }],
  };
  const r = analizarMensaje(m);
  assert.deepEqual(r.links, [{ url: 'https://a.example/x?b=1&c=2', texto: '' }, { url: 'https://b.example/', texto: 'la guía' }]);
  assert.equal(r.imagenes.length, 1); // solo las alojadas en Teams
  assert.deepEqual(r.adjuntos, [{ nombre: 'Informe.docx', url: 'https://empresa.sharepoint.com/Informe.docx' }]);
  assert.equal(r.texto, 'Mira esto y la guía\ntrampa');
});

test('mensajeARecursos crea un recurso por link y uno de texto si no hay nada más', () => {
  const dos = mensajeARecursos({ id: '1700000000001', createdDateTime: '2026-11-28T14:02:00Z', body: { contentType: 'html', content: '<a href="https://a.example/uno">https://a.example/uno</a> <a href="https://a.example/dos">Dos</a>' } });
  assert.deepEqual(dos.map((r) => [r.id, r.tipo, r.titulo, r.companeros]), [['teams-1700000000001-1', 'link', 'a.example/uno', 1], ['teams-1700000000001-2', 'link', 'Dos', 1]]);
  const texto = mensajeARecursos({ id: '5', createdDateTime: '2026-11-28T14:02:00Z', body: { contentType: 'html', content: '<p>Primera línea</p><p>Segunda</p>' } });
  assert.deepEqual(texto.map((r) => [r.tipo, r.titulo]), [['texto', 'Primera línea']]);
  assert.deepEqual(mensajeARecursos({ id: '6', body: { content: '' } }), []);
});

test('tituloDeUrl y nombreSeguro dan títulos y nombres de archivo válidos', () => {
  assert.equal(tituloDeUrl('https://www.ejemplo.com/a/b/'), 'ejemplo.com/a/b');
  assert.equal(tituloDeUrl('no es una dirección'), 'no es una dirección');
  assert.equal(nombreSeguro('a/b: c? [d] #e. '), 'a b c d e');
  assert.equal(nombreSeguro('???'), 'Sin título');
  assert.ok(nombreSeguro('x'.repeat(200)).length <= 60);
});

test('lo que escribe aMarkdown lo entiende el servidor', () => {
  const [r] = mensajeARecursos({ id: '1700000000001', createdDateTime: '2026-11-28T14:02:00Z', body: { contentType: 'html', content: '<p>Con "comillas": y dos puntos</p><a href="https://a.example/uno">https://a.example/uno</a>' } });
  const leido = leerRecurso(aMarkdown(r));
  assert.equal(leido.campos.id, 'teams-1700000000001-1');
  assert.equal(leido.campos.tipo, 'link');
  assert.equal(leido.campos.url, 'https://a.example/uno');
  assert.deepEqual(leido.campos.padres, []);
  assert.match(leido.bloques.origen.join('\n'), /fecha: "2026-11-28T14:02:00Z"/);
  assert.equal(leido.cuerpo.trim(), 'Con "comillas": y dos puntos');
});

// ---------- enriquecer.mjs ----------

test('esDireccionPublica descarta lo interno y exigeSesion los sitios de trabajo', () => {
  for (const url of ['https://c4model.com/', 'http://8.8.8.8/x']) assert.equal(esDireccionPublica(url), true, url);
  for (const url of ['http://localhost/', 'http://127.0.0.1:4173/', 'http://10.0.0.5/', 'http://172.20.1.1/', 'http://192.168.0.1/', 'http://169.254.169.254/', 'http://intranet/', 'http://servidor.local/', 'http://[::1]/', 'ftp://a.example/', 'file:///c:/x', 'nada']) {
    assert.equal(esDireccionPublica(url), false, url);
  }
  assert.equal(exigeSesion('https://empresa.sharepoint.com/sites/x'), true);
  assert.equal(exigeSesion('https://c4model.com/'), false);
});

test('extraerVistaPrevia prefiere og:, cae a <title> y decodifica entidades', () => {
  const html = '<html><head><title>Título &amp; más</title><meta property="og:title" content="Título OG"><meta name="description" content="Una &quot;descripción&quot;"><meta content=\'Mi sitio\' property=\'og:site_name\'></head></html>';
  assert.deepEqual(extraerVistaPrevia(html), { titulo: 'Título OG', descripcion: 'Una "descripción"', sitio: 'Mi sitio' });
  assert.deepEqual(extraerVistaPrevia('<title>\n  Solo título &amp; ya\n</title>'), { titulo: 'Solo título & ya' });
  assert.deepEqual(extraerVistaPrevia('<p>sin cabecera</p>'), {});
});

test('tituloDeducido saca un título del último tramo de la dirección', () => {
  assert.equal(tituloDeducido('https://medium.com/@alguien/patrones-de-diseno-en-java-3f2a9c1b77aa'), 'Patrones de diseno en java');
  assert.equal(tituloDeducido('https://www.youtube.com/@CanalDePrueba'), 'Canal de YouTube @CanalDePrueba');
  assert.equal(tituloDeducido('https://a.example/12345'), null);
  assert.equal(tituloDeducido('https://a.example/'), null);
});

// ---------- unir.mjs ----------

const origen = (id, fecha) => ({ mensaje_id: id, fecha });
const duplicados = () => ({
  'viejo.md': md({ id: 'teams-1-1', tipo: 'link', titulo: 'a.example/guia', url: 'https://a.example/guia', padres: [], metacampos: {} }, '', origen('1', '2026-01-01T10:00:00Z')),
  'nuevo.md': md({ id: 'teams-2-1', tipo: 'link', titulo: 'La guía', url: 'https://a.example/guia', padres: ['tema-x'], metacampos: { prioridad: 'alta' } }, 'Releer esto', origen('2', '2026-02-01T10:00:00Z')),
  'tema.md': md({ id: 'tema-x', tipo: 'tema', titulo: 'X', padres: [], metacampos: {} }),
  'hijo.md': md({ id: 'teams-3-1', tipo: 'texto', titulo: 'Colgaba de la copia', padres: ['teams-2-1'], metacampos: {} }, '', origen('3', '2026-03-01T10:00:00Z')),
});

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
    assert.equal(unido.campos.titulo, 'La guía'); // el título puesto a mano gana al deducido de la dirección
    assert.deepEqual(unido.campos.padres, ['tema-x']);
    assert.deepEqual(unido.campos.metacampos, { prioridad: 'alta' });
    assert.deepEqual(unido.campos.tambien_guardado, ['2026-02-01T10:00:00Z']);
    assert.match(unido.cuerpo, /Nota del 2026-02-01:\nReleer esto/);
    const hijo = leerRecurso(await readFile(path.join(datos, 'recursos', 'hijo.md'), 'utf8'));
    assert.deepEqual(hijo.campos.padres, ['teams-1-1']); // ya no apunta al retirado
  } finally { await rm(datos, { recursive: true, force: true }); }
});
