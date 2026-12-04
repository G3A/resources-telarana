// Pruebas del servidor: node --test pruebas/
// Cubren el formato de los archivos, la API y las protecciones del ADR 0008.

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { leerRecurso, escribirRecurso, tipoReal } from '../servidor.mjs';
import { arrancar, ejemplo, md, PNG, PDF } from './ayuda.mjs';

const porId = (lista) => new Map(lista.map((r) => [r.id, r]));

async function con(recursos, fn, opciones) {
  const s = await arrancar(recursos, opciones);
  try { await fn(s); } finally { await s.terminar(); }
}

// ---------- Formato de los archivos (A-07.3) ----------

test('un recurso se lee y se vuelve a escribir sin perder nada', () => {
  const original = ejemplo()['c4 (1).md'];
  const r = leerRecurso(original);
  assert.equal(r.campos.titulo, 'Guía del modelo C4');
  assert.deepEqual(r.campos.campo_raro, [1, 2]);
  assert.equal(r.bloques.origen.length, 3);
  assert.equal(r.cuerpo.trim(), 'Mi nota sobre C4.');
  const otraVez = leerRecurso(escribirRecurso(r));
  assert.deepEqual(otraVez, r);
});

test('se leen valores sin comillas y finales de línea de Windows', () => {
  const r = leerRecurso('---\r\nid: "x"\r\ntipo: imagen\r\nadjunto: true\r\n---\r\n\r\nCuerpo\r\n');
  assert.equal(r.campos.tipo, 'imagen');
  assert.equal(r.campos.adjunto, true);
  assert.equal(r.cuerpo.trim(), 'Cuerpo');
});

// ---------- A-01 · Lectura ----------

test('GET /api/recursos devuelve tipo, padres, fecha y cómo se clasificó', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir('/api/recursos');
  assert.equal(estado, 200);
  const r = porId(datos);
  assert.equal(datos.length, 7);
  assert.deepEqual(r.get('r2').padres, ['tema-b', 'tema-c']);
  assert.equal(r.get('r1').tipo, 'link');
  assert.equal(r.get('r1').fecha, '2026-11-01T10:00:00Z');
  assert.equal(r.get('r1').clasificadoPor, 'palabras');
  assert.equal(r.get('r3').clasificadoPor, null);
  assert.equal(r.get('r4').archivo, 'imagenes/aaaa.png');
}));

// ---------- A-04 · Editar un recurso ----------

test('PATCH cambia el título y conserva el origen y los campos desconocidos', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { titulo: '  C4 en breve  ' } });
  assert.equal(estado, 200);
  assert.equal(datos.titulo, 'C4 en breve');
  const archivo = leerRecurso(await s.leer('c4 (1).md'));
  assert.equal(archivo.campos.titulo, 'C4 en breve');
  assert.deepEqual(archivo.campos.campo_raro, [1, 2]);
  assert.equal(archivo.campos.clasificado_por, 'palabras');
  assert.match(archivo.bloques.origen.join('\n'), /mensaje_id: "1700000000001"/);
}));

test('PATCH rechaza un título vacío y no toca el archivo', () => con(ejemplo(), async (s) => {
  const antes = await s.leer('c4 (1).md');
  const { estado, datos } = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { titulo: '   ' } });
  assert.equal(estado, 400);
  assert.match(datos.error, /título/);
  assert.equal(await s.leer('c4 (1).md'), antes);
}));

test('PATCH de las notas cambia el cuerpo y deja intacto el bloque de origen', () => con(ejemplo(), async (s) => {
  await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { cuerpo: 'Nota nueva\ncon dos líneas' } });
  const archivo = leerRecurso(await s.leer('c4 (1).md'));
  assert.equal(archivo.cuerpo.trim(), 'Nota nueva\ncon dos líneas');
  assert.deepEqual(archivo.bloques.origen, leerRecurso(ejemplo()['c4 (1).md']).bloques.origen);
}));

test('PATCH de metacampos: agrega sin alterar los demás y valida los tipos', () => con(ejemplo(), async (s) => {
  const bien = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { metacampos: { prioridad: 'alta', leido: true, ' paginas ': 12, '  ': 'se ignora' } } });
  assert.deepEqual(bien.datos.metacampos, { prioridad: 'alta', leido: true, paginas: 12 });
  const mal = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { metacampos: { lista: [1] } } });
  assert.equal(mal.estado, 400);
  const lista = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { metacampos: ['a'] } });
  assert.equal(lista.estado, 400);
  assert.deepEqual(leerRecurso(await s.leer('c4 (1).md')).campos.metacampos, { prioridad: 'alta', leido: true, paginas: 12 });
}));

test('quitar el único padre devuelve el recurso a la Bandeja y borra «clasificado_por» (B-01.3)', () => con(ejemplo(), async (s) => {
  const { datos } = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { padres: [] } });
  assert.deepEqual(datos.padres, []);
  assert.equal(datos.clasificadoPor, null);
  assert.equal('clasificado_por' in leerRecurso(await s.leer('c4 (1).md')).campos, false);
}));

test('PATCH de padres rechaza ciclos, padres inexistentes y el propio recurso', () => con(ejemplo(), async (s) => {
  const ciclo = await s.pedir('/api/recursos/tema-a', { metodo: 'PATCH', cuerpo: { padres: ['tema-b'] } });
  assert.equal(ciclo.estado, 400);
  assert.match(ciclo.datos.error, /ciclo/);
  assert.equal((await s.pedir('/api/recursos/tema-a', { metodo: 'PATCH', cuerpo: { padres: ['tema-a'] } })).estado, 400);
  assert.equal((await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { padres: ['no-existe'] } })).estado, 400);
  assert.equal((await s.pedir('/api/recursos/no-existe', { metodo: 'PATCH', cuerpo: { titulo: 'x' } })).estado, 404);
}));

// ---------- A-03 y B-02 · Anidar y mover en lote ----------

test('anidar agrega el padre a varios recursos sin duplicarlo', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['r1', 'r3', 'r2'], padre: 'tema-c' } });
  assert.equal(estado, 200);
  const r = porId(datos.recursos);
  assert.deepEqual(r.get('r1').padres, ['tema-a', 'tema-c']);
  assert.deepEqual(r.get('r3').padres, ['tema-c']);
  assert.deepEqual(r.get('r2').padres, ['tema-b', 'tema-c']); // ya lo tenía: no se duplica
  assert.equal(r.get('r2').clasificadoPor, 'cercania'); // no cambió: sigue siendo del programa
  assert.equal(r.get('r1').clasificadoPor, null);
  assert.deepEqual(leerRecurso(await s.leer('suelto (3).md')).campos.padres, ['tema-c']);
}));

test('anidar con un ciclo o un id inexistente no escribe ningún archivo', () => con(ejemplo(), async (s) => {
  const antes = await Promise.all(['c4 (1).md', 'Arquitectura.md', 'suelto (3).md'].map(s.leer));
  const ciclo = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['r1', 'tema-a', 'r3'], padre: 'tema-b' } });
  assert.equal(ciclo.estado, 400);
  assert.match(ciclo.datos.error, /ciclo/);
  const falta = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['r1', 'no-existe'], padre: 'tema-c' } });
  assert.equal(falta.estado, 404);
  assert.deepEqual(await Promise.all(['c4 (1).md', 'Arquitectura.md', 'suelto (3).md'].map(s.leer)), antes);
  assert.deepEqual(porId((await s.pedir('/api/recursos')).datos).get('r1').padres, ['tema-a']);
}));

test('mover quita el tema de origen, pone el destino y respeta los otros padres', () => con(ejemplo(), async (s) => {
  const { datos } = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['r2', 'r1'], padre: 'tema-a', quitar: 'tema-b' } });
  const r = porId(datos.recursos);
  assert.deepEqual(r.get('r2').padres, ['tema-c', 'tema-a']);
  assert.deepEqual(r.get('r1').padres, ['tema-a']); // no colgaba del origen: solo se asegura el destino
  const ciclo = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['tema-a'], padre: 'tema-b', quitar: 'tema-c' } });
  assert.equal(ciclo.estado, 400);
}));

test('mover desde la lista de un tema saca también de sus subtemas: «quitar» acepta una lista', () => con(ejemplo(), async (s) => {
  // r2 cuelga de tema-b (subtema de tema-a) y de tema-c; se mueve «fuera de tema-a» hacia tema-c
  const { datos } = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['r2'], padre: 'tema-c', quitar: ['tema-a', 'tema-b'] } });
  assert.deepEqual(porId(datos.recursos).get('r2').padres, ['tema-c']);
  const malo = await s.pedir('/api/anidar', { metodo: 'POST', cuerpo: { ids: ['r1'], padre: 'tema-c', quitar: ['tema-a', 3] } });
  assert.equal(malo.estado, 400);
}));

// ---------- A-05 · Recargar ----------

test('recargar lee los cambios hechos por fuera y cuenta los archivos omitidos', () => con(ejemplo(), async (s) => {
  await s.escribir('c4 (1).md', md({ id: 'r1', tipo: 'link', titulo: 'Editado por fuera', url: 'https://c4model.com/', padres: [], metacampos: {} }));
  await s.escribir('copia.md', md({ id: 'r3', tipo: 'texto', titulo: 'Mismo id', padres: [], metacampos: {} }));
  await s.escribir('sin-id.md', 'Un archivo sin cabecera');
  const { estado, datos } = await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
  assert.equal(estado, 200);
  assert.deepEqual(datos, { recursos: 7, omitidos: 2 });
  assert.equal((await s.pedir('/api/recursos/r1')).datos.titulo, 'Editado por fuera');
}));

// ---------- A-06 · Protecciones (ADR 0008) ----------

function crudo(puerto, opciones, cuerpo) {
  return new Promise((resolver, rechazar) => {
    const req = http.request({ host: '127.0.0.1', port: puerto, ...opciones }, (res) => {
      let texto = '';
      res.on('data', (d) => { texto += d; });
      res.on('end', () => resolver({ estado: res.statusCode, texto }));
    });
    req.on('error', rechazar);
    req.end(cuerpo);
  });
}

test('una escritura sin la cabecera X-Telarana recibe 403', () => con(ejemplo(), async (s) => {
  const r = await fetch(`${s.url}/api/recursos`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'tema', titulo: 'Intruso' }) });
  assert.equal(r.status, 403);
  assert.equal((await s.pedir('/api/recursos')).datos.length, 7);
}));

test('otro anfitrión u otro origen reciben 403', () => con(ejemplo(), async (s) => {
  const anfitrion = await crudo(s.puerto, { path: '/api/recursos', headers: { Host: 'sitio-ajeno.example' } });
  assert.equal(anfitrion.estado, 403);
  const origen = await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {}, cabeceras: { Origin: 'https://sitio-ajeno.example' } });
  assert.equal(origen.estado, 403);
  const propio = await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {}, cabeceras: { Origin: s.url } });
  assert.equal(propio.estado, 200);
}));

test('no se puede salir de web/ ni de datos/imagenes/', () => con(ejemplo(), async (s) => {
  const host = { Host: `127.0.0.1:${s.puerto}` };
  for (const ruta of ['/..%2fservidor.mjs', '/%2e%2e/servidor.mjs', '/imagenes/..%2frecursos%2fArquitectura.md', '/imagenes/..%5c..%5cservidor.mjs', '/archivos/..%2frecursos%2fArquitectura.md']) {
    const r = await crudo(s.puerto, { path: ruta, headers: host });
    // «%2e%2e» lo resuelve el propio analizador de direcciones antes de llegar a la carpeta: da 404, sin salir de web/.
    assert.equal(r.estado, ruta.startsWith('/%2e') ? 404 : 403, ruta);
    assert.doesNotMatch(r.texto, /tema-a|node:http/);
  }
  assert.equal((await crudo(s.puerto, { path: '/%E0%A4%A', headers: host })).estado, 400);
  assert.equal((await crudo(s.puerto, { path: '/no-existe.js', headers: host })).estado, 404);
}));

test('solo escucha en 127.0.0.1 y sirve la página con su política de contenido', () => con(ejemplo(), async (s) => {
  assert.equal(s.servidor.address().address, '127.0.0.1');
  const r = await s.pedir('/');
  assert.equal(r.estado, 200);
  assert.match(r.cabeceras.get('content-security-policy'), /default-src 'self'/);
  assert.equal(r.cabeceras.get('x-content-type-options'), 'nosniff');
}));

// ---------- C-01 a C-04 · Crear links y notas ----------

test('crear un link: queda en el tema, sin bloque de origen y con fecha de creación', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'link', url: ' https://www.ejemplo.com/guias/c4/ ', padres: ['tema-a'] } });
  assert.equal(estado, 201);
  assert.equal(datos.titulo, 'ejemplo.com/guias/c4'); // sin título: dominio y ruta
  assert.deepEqual(datos.padres, ['tema-a']);
  const archivos = (await s.listar('recursos')).filter((f) => f.startsWith('ejemplo.com'));
  assert.equal(archivos.length, 1);
  const r = leerRecurso(await s.leer(archivos[0]));
  assert.equal(r.campos.url, 'https://www.ejemplo.com/guias/c4/');
  assert.equal(r.campos.tipo, 'link');
  assert.match(r.campos.creado, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(r.bloques, {});
  const sinPadre = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'link', url: 'https://a.example/x', titulo: 'Con título' } });
  assert.deepEqual(sinPadre.datos.padres, []);
  assert.equal(sinPadre.datos.titulo, 'Con título');
}));

test('crear un link con una dirección que no es http(s) se rechaza y no crea archivos', () => con(ejemplo(), async (s) => {
  const antes = await s.listar('recursos');
  for (const url of ['javascript:alert(1)', 'ftp://a.example/x', 'c4model.com', '', undefined]) {
    const r = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'link', titulo: 'x', url } });
    assert.equal(r.estado, 400, String(url));
  }
  assert.deepEqual(await s.listar('recursos'), antes);
}));

test('crear un link guarda la vista previa que trajo el formulario', () => con(ejemplo(), async (s) => {
  const { datos } = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'link', url: 'https://a.example/x', titulo: 'T', vistaPrevia: { titulo: 'De la página', descripcion: 'D', otro: '<b>' } } });
  assert.deepEqual(datos.vistaPrevia, { titulo: 'De la página', descripcion: 'D', sitio: '' });
}));

test('crear una nota: el título sale de la primera línea; vacía no se guarda', () => con(ejemplo(), async (s) => {
  const larga = `${'palabra '.repeat(20)}\nsegunda línea`;
  const { estado, datos } = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'nota', cuerpo: `\n${larga}` } });
  assert.equal(estado, 201);
  assert.equal(datos.titulo.length, 80);
  assert.equal(datos.cuerpo.trim(), larga.trim());
  const conTitulo = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'nota', titulo: 'Idea', cuerpo: 'Contenido' } });
  assert.equal(conTitulo.datos.titulo, 'Idea');
  const vacia = await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'nota', titulo: ' ', cuerpo: '  \n ' } });
  assert.equal(vacia.estado, 400);
  assert.equal((await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'imagen', titulo: 'x' } })).estado, 400);
}));

test('vista previa: consulta las direcciones públicas y nunca las internas o con sesión (C-03)', async () => {
  const pedidas = [];
  const vistaPrevia = async (url) => {
    pedidas.push(url);
    if (url.includes('lenta')) throw Object.assign(new Error('x'), { name: 'TimeoutError' });
    return { titulo: 'Título de la página', descripcion: 'Descripción' };
  };
  await con(ejemplo(), async (s) => {
    const bien = await s.pedir('/api/vista-previa', { metodo: 'POST', cuerpo: { url: 'https://publica.example/articulo' } });
    assert.deepEqual(bien.datos, { consultada: true, vista: { titulo: 'Título de la página', descripcion: 'Descripción' } });
    for (const url of ['http://localhost:8080/x', 'http://192.168.1.10/', 'http://intranet/wiki', 'https://empresa.sharepoint.com/sites/x', 'http://127.0.0.1:4173/']) {
      const r = await s.pedir('/api/vista-previa', { metodo: 'POST', cuerpo: { url } });
      assert.equal(r.datos.consultada, false, url);
    }
    assert.deepEqual(pedidas, ['https://publica.example/articulo']);
    const lenta = await s.pedir('/api/vista-previa', { metodo: 'POST', cuerpo: { url: 'https://lenta.example/' } });
    assert.match(lenta.datos.error, /no respondió/);
    assert.equal((await s.pedir('/api/vista-previa', { metodo: 'POST', cuerpo: { url: 'file:///etc/passwd' } })).estado, 400);
  }, { vistaPrevia });
});

// ---------- C-05 · Imágenes y PDF ----------

test('el tipo de un archivo se reconoce por su contenido', () => {
  assert.deepEqual(tipoReal(PNG), { tipo: 'imagen', ext: 'png' });
  assert.deepEqual(tipoReal(PDF), { tipo: 'pdf', ext: 'pdf' });
  assert.deepEqual(tipoReal(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), { tipo: 'imagen', ext: 'jpg' });
  assert.deepEqual(tipoReal(Buffer.from('GIF89a....')), { tipo: 'imagen', ext: 'gif' });
  assert.deepEqual(tipoReal(Buffer.from('RIFF\0\0\0\0WEBPVP8 ')), { tipo: 'imagen', ext: 'webp' });
  assert.equal(tipoReal(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')), null);
  assert.equal(tipoReal(Buffer.from('MZ ejecutable')), null);
  assert.equal(tipoReal(Buffer.alloc(0)), null);
});

test('subir una imagen la guarda por su hash; una idéntica no duplica el archivo', () => con(ejemplo(), async (s) => {
  const uno = await s.pedir(`/api/subir?nombre=${encodeURIComponent('Diagrama C4.png')}&padre=tema-a`, { metodo: 'POST', binario: PNG });
  assert.equal(uno.estado, 201);
  assert.equal(uno.datos.tipo, 'imagen');
  assert.equal(uno.datos.titulo, 'Diagrama C4');
  assert.deepEqual(uno.datos.padres, ['tema-a']);
  assert.match(uno.datos.archivo, /^imagenes\/[0-9a-f]{16}\.png$/);
  const servida = await fetch(`${s.url}/${uno.datos.archivo}`);
  assert.equal(servida.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await servida.arrayBuffer()), PNG);
  const dos = await s.pedir('/api/subir?nombre=image.png', { metodo: 'POST', binario: PNG });
  assert.match(dos.datos.titulo, /^Imagen del \d{4}-\d{2}-\d{2}$/); // pegada del portapapeles: nombre genérico
  assert.equal(dos.datos.archivo, uno.datos.archivo);
  assert.notEqual(dos.datos.id, uno.datos.id);
  assert.equal((await s.listar('imagenes')).length, 1);
}));

test('subir un PDF lo guarda en datos/archivos y se puede abrir', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir(`/api/subir?nombre=${encodeURIComponent('Informe anual.pdf')}`, { metodo: 'POST', binario: PDF });
  assert.equal(estado, 201);
  assert.equal(datos.tipo, 'pdf');
  assert.equal(datos.titulo, 'Informe anual');
  assert.match(datos.archivo, /^archivos\/[0-9a-f]{16}\.pdf$/);
  const servido = await fetch(`${s.url}/${datos.archivo}`);
  assert.equal(servido.headers.get('content-type'), 'application/pdf');
}));

test('subir se rechaza si no es imagen ni PDF, o si pesa más de 20 MB, sin guardar nada', () => con(ejemplo(), async (s) => {
  const texto = await s.pedir('/api/subir?nombre=falso.png', { metodo: 'POST', binario: Buffer.from('no soy una imagen') });
  assert.equal(texto.estado, 415);
  const svg = await s.pedir('/api/subir?nombre=a.svg', { metodo: 'POST', binario: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
  assert.equal(svg.estado, 415);
  const grande = await s.pedir('/api/subir?nombre=grande.png', { metodo: 'POST', binario: Buffer.concat([PNG, Buffer.alloc(20 * 1024 * 1024)]) });
  assert.equal(grande.estado, 413);
  assert.match(grande.datos.error, /20 MB/);
  const sinPadre = await s.pedir('/api/subir?nombre=a.png&padre=no-existe', { metodo: 'POST', binario: PNG });
  assert.equal(sinPadre.estado, 400);
  assert.deepEqual(await s.listar('imagenes'), []);
  assert.deepEqual(await s.listar('archivos'), []);
  assert.equal((await s.pedir('/api/recursos')).datos.length, 7);
}));

// ---------- C-06 · Enviar a la papelera ----------

test('eliminar un recurso sin hijos lo manda a la papelera y sobrevive a una recarga', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r3'] } });
  assert.equal(estado, 200);
  assert.deepEqual(datos.eliminados, ['r3']);
  assert.ok((await s.listar('_papelera')).includes('suelto (3).md'));
  assert.equal((await s.listar('recursos')).includes('suelto (3).md'), false);
  await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
  assert.equal(porId((await s.pedir('/api/recursos')).datos).has('r3'), false);
  assert.equal((await s.pedir('/api/recursos/r3')).estado, 404);
}));

test('eliminar algo con hijos exige decidir; «subir» los pasa al padre del eliminado', () => con(ejemplo(), async (s) => {
  const sinDecidir = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['tema-b'] } });
  assert.equal(sinDecidir.estado, 409);
  assert.ok((await s.listar('recursos')).includes('Hexagonal.md'));
  const { datos } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['tema-b'], hijos: 'subir' } });
  assert.equal(datos.reubicados, 1);
  const r2 = (await s.pedir('/api/recursos/r2')).datos;
  assert.deepEqual(r2.padres, ['tema-a', 'tema-c']); // sube a Arquitectura y conserva Pruebas
  assert.equal(r2.clasificadoPor, null);
}));

test('eliminar con «bandeja» quita ese padre; nadie queda apuntando a un id inexistente', () => con(ejemplo(), async (s) => {
  await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['tema-a'], hijos: 'bandeja' } });
  const todos = (await s.pedir('/api/recursos')).datos;
  const ids = new Set(todos.map((r) => r.id));
  for (const r of todos) for (const p of r.padres) assert.ok(ids.has(p), `${r.id} apunta a ${p}`);
  assert.deepEqual(porId(todos).get('r1').padres, []);
  assert.deepEqual(porId(todos).get('tema-b').padres, []);
  assert.deepEqual(leerRecurso(await s.leer('c4 (1).md')).campos.padres, []);
}));

test('eliminar un tema y su subtema a la vez: los nietos suben al padre que queda', () => con({
  ...ejemplo(),
  'Raiz.md': md({ id: 'tema-r', tipo: 'tema', titulo: 'Raíz', padres: [], metacampos: {} }),
  'Arquitectura.md': md({ id: 'tema-a', tipo: 'tema', titulo: 'Arquitectura', padres: ['tema-r'], metacampos: {} }),
}, async (s) => {
  await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['tema-b', 'tema-a'], hijos: 'subir' } });
  const r = porId((await s.pedir('/api/recursos')).datos);
  assert.deepEqual(r.get('r2').padres, ['tema-r', 'tema-c']);
  assert.deepEqual(r.get('r1').padres, ['tema-r']);
}));

test('la imagen va a la papelera solo si ningún otro recurso la usa', () => con({
  ...ejemplo(),
  'otra (5).md': md({ id: 'r5', tipo: 'imagen', titulo: 'La misma imagen', archivo: 'imagenes/aaaa.png', padres: [], metacampos: {} }),
}, async (s) => {
  await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r4'] } });
  assert.deepEqual(await s.listar('imagenes'), ['aaaa.png']); // r5 la sigue usando
  await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r5'] } });
  assert.deepEqual(await s.listar('imagenes'), []);
  assert.deepEqual(await s.listar('_papelera/imagenes'), ['aaaa.png']);
}, { otros: { 'imagenes/aaaa.png': PNG } }));

test('un «archivo» manipulado no saca nada de sus carpetas', () => con({
  'malo.md': md({ id: 'malo', tipo: 'imagen', titulo: 'Malo', archivo: 'imagenes/..', padres: [], metacampos: {} }),
  'peor.md': md({ id: 'peor', tipo: 'imagen', titulo: 'Peor', archivo: '../recursos/malo.md', padres: [], metacampos: {} }),
}, async (s) => {
  const { estado } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['malo', 'peor'] } });
  assert.equal(estado, 200);
  assert.deepEqual((await s.listar('')).sort(), ['_operaciones', '_papelera', '_servidor.lock', 'entrada', 'imagenes', 'recursos']); // entrada: la carpeta de G-23; el cerrojo, G-45
  assert.deepEqual((await s.listar('_papelera')).sort(), ['malo.md', 'peor.md']);
}));

test('eliminar en lote: si un id no existe no se elimina ninguno y se dice cuál', () => con(ejemplo(), async (s) => {
  const antes = await s.listar('recursos');
  const { estado, datos } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r1', 'fantasma', 'r3'] } });
  assert.equal(estado, 404);
  assert.match(datos.error, /fantasma/);
  assert.deepEqual(await s.listar('recursos'), antes);
  assert.deepEqual(await s.listar('_papelera'), []);
  assert.equal((await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: [] } })).estado, 400);
}));

test('deshacer devuelve los recursos, sus hijos y la imagen a como estaban', () => con(ejemplo(), async (s) => {
  const antes = (await s.pedir('/api/recursos')).datos;
  const textoAntes = await s.leer('puertos (2).md');
  const { datos } = await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['tema-b', 'r4', 'r1'], hijos: 'bandeja' } });
  assert.deepEqual(await s.listar('imagenes'), []);
  const vuelta = await s.pedir('/api/restaurar', { metodo: 'POST', cuerpo: { lote: datos.lote } });
  assert.deepEqual(vuelta.datos, { restaurados: 3 });
  const despues = (await s.pedir('/api/recursos')).datos;
  assert.deepEqual(porId(despues), porId(antes));
  assert.equal(await s.leer('puertos (2).md'), textoAntes);
  assert.deepEqual(await s.listar('imagenes'), ['aaaa.png']);
  assert.deepEqual((await s.listar('_papelera')).filter((f) => f.endsWith('.md')), []);
  assert.equal((await s.pedir('/api/restaurar', { metodo: 'POST', cuerpo: { lote: datos.lote } })).estado, 404); // solo una vez
}, { otros: { 'imagenes/aaaa.png': PNG } }));

test('dos archivos con el mismo nombre no se pisan en la papelera', () => con(ejemplo(), async (s) => {
  await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r3'] } });
  await s.escribir('suelto (3).md', md({ id: 'r3-bis', tipo: 'texto', titulo: 'Otro con el mismo archivo', padres: [], metacampos: {} }));
  await s.pedir('/api/recargar', { metodo: 'POST', cuerpo: {} });
  await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: ['r3-bis'] } });
  assert.deepEqual((await s.listar('_papelera')).sort(), ['suelto (3) (2).md', 'suelto (3).md']);
}));

// ---------- B-03 · Unir temas ----------

test('unir temas pasa recursos y subtemas al destino y manda el origen a la papelera', () => con(ejemplo(), async (s) => {
  const { estado, datos } = await s.pedir('/api/unir', { metodo: 'POST', cuerpo: { origen: 'tema-a', destino: 'tema-c' } });
  assert.equal(estado, 200);
  assert.equal(datos.movidos, 2);
  const r = porId((await s.pedir('/api/recursos')).datos);
  assert.equal(r.has('tema-a'), false);
  assert.deepEqual(r.get('r1').padres, ['tema-c']);
  assert.deepEqual(r.get('tema-b').padres, ['tema-c']);
  assert.ok((await s.listar('_papelera')).includes('Arquitectura.md'));
  await s.pedir('/api/restaurar', { metodo: 'POST', cuerpo: { lote: datos.lote } });
  const vuelta = porId((await s.pedir('/api/recursos')).datos);
  assert.deepEqual(vuelta.get('r1').padres, ['tema-a']);
  assert.equal(vuelta.get('r1').clasificadoPor, 'palabras');
}));

test('unir no duplica padres y rechaza unir un tema con su subtema o consigo mismo', () => con(ejemplo(), async (s) => {
  const ciclo = await s.pedir('/api/unir', { metodo: 'POST', cuerpo: { origen: 'tema-a', destino: 'tema-b' } });
  assert.equal(ciclo.estado, 400);
  assert.equal((await s.pedir('/api/unir', { metodo: 'POST', cuerpo: { origen: 'tema-a', destino: 'tema-a' } })).estado, 400);
  assert.equal((await s.pedir('/api/unir', { metodo: 'POST', cuerpo: { origen: 'tema-a', destino: 'nada' } })).estado, 404);
  await s.pedir('/api/unir', { metodo: 'POST', cuerpo: { origen: 'tema-b', destino: 'tema-c' } });
  assert.deepEqual((await s.pedir('/api/recursos/r2')).datos.padres, ['tema-c']); // tenía los dos: queda una sola vez
}));

test('renombrar un tema no desanida sus recursos (B-03.1)', () => con(ejemplo(), async (s) => {
  await s.pedir('/api/recursos/tema-a', { metodo: 'PATCH', cuerpo: { titulo: 'Arquitectura de software' } });
  const r = porId((await s.pedir('/api/recursos')).datos);
  assert.equal(r.get('tema-a').titulo, 'Arquitectura de software');
  assert.deepEqual(r.get('r1').padres, ['tema-a']);
  assert.equal(r.get('r1').clasificadoPor, 'palabras');
}));
