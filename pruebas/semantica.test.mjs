// G-41 · Búsqueda por significado como experimento (ADR 0027). Ollama se reemplaza por un doble que entiende unos
// pocos sinónimos: así se ve que la búsqueda encuentra por significado lo que el buscador de palabras no encuentra.

import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { direccionLocal, localesDelEntorno, textoDe, consultaDe, documentoDe, minimoDe, parecido, MODELO, VISION, PROMPT_VISION } from '../semantica.mjs';
import { arrancar, ejemplo, PNG } from './ayuda.mjs';
import { vectorDe } from './interfaz/ollama-de-prueba.mjs';

delete process.env.TELARANA_SEMANTICA; // la prueba decide; el entorno de quien la corre no

// Un Ollama de mentira: anota cada pedido y responde como /api/embed y, para las imágenes (G-44), como /api/chat:
// «ve» lo que diga «vista» en cualquier imagen, o responde que no tiene el modelo de visión.
function ollamaDeMentira({ caido = false, vista = 'Una foto de un carro rojo estacionado en la calle.', sinVision = false } = {}) {
  const pedidos = [];
  const pedir = async (url, opciones) => {
    const cuerpo = JSON.parse(opciones.body);
    pedidos.push({ url, ...cuerpo });
    if (caido) throw new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } });
    if (url.endsWith('/api/chat')) {
      if (sinVision) return { ok: false, status: 404, json: async () => ({ error: `model "${cuerpo.model}" not found, try pulling it first` }) };
      return { ok: true, status: 200, json: async () => ({ model: cuerpo.model, message: { role: 'assistant', content: vista } }) };
    }
    return { ok: true, status: 200, json: async () => ({ model: cuerpo.model, embeddings: cuerpo.input.map(vectorDe) }) };
  };
  // Las consultas llevan el prefijo de su modelo (ver PREFIJOS en semantica.mjs); lo demás son recursos.
  const documentos = () => pedidos.filter((p) => p.input).flatMap((p) => p.input).filter((t) => !/^(Instruct:|task: search result \| query: |query: )/.test(t));
  const vistas = () => pedidos.filter((p) => p.url.endsWith('/api/chat'));
  return { pedir, pedidos, documentos, vistas };
}

const hasta = async (cond, ms = 4000) => { const fin = Date.now() + ms; while (Date.now() < fin) { const x = await cond(); if (x) return x; await new Promise((r) => setTimeout(r, 25)); } return cond(); };
const existe = (ruta) => access(ruta).then(() => true, () => false);

test('solo acepta un Ollama de este computador', () => {
  for (const ok of ['http://127.0.0.1:11434', 'http://localhost:11434/', 'http://[::1]:11434']) assert.ok(direccionLocal(ok).url, ok);
  for (const no of ['http://192.168.1.5:11434', 'http://ollama.example.com', 'https://127.0.0.1:11434', 'no es url']) assert.ok(direccionLocal(no).error, no);
});

test('G-45 el nombre del servicio de Ollama en el compose se acepta solo si TELARANA_OLLAMA_LOCALES lo nombra', () => {
  assert.ok(direccionLocal('http://ollama:11434', []).error, 'sin nombrarlo, no');
  assert.equal(direccionLocal('http://ollama:11434', localesDelEntorno('ollama')).url, 'http://ollama:11434');
  // Un dominio o una IP no se vuelven locales por nombrarlos: lo que se nombra es un servicio del compose.
  assert.deepEqual(localesDelEntorno('ollama, ollama.example.com, 192.168.1.5, Otro-Servicio, , localhost'), ['ollama', 'otro-servicio']);
  assert.ok(direccionLocal('http://ollama.example.com:11434', localesDelEntorno('ollama.example.com')).error);
  assert.ok(direccionLocal('http://192.168.1.5:11434', localesDelEntorno('192.168.1.5')).error);
});

test('el texto de un recurso y el prefijo de la consulta y del recurso según el modelo', () => {
  assert.equal(textoDe({ titulo: 'Título', vistaPrevia: { sitio: 'YouTube', descripcion: '  Algo  dicho ' }, notas: 'Notas' }), 'Título\nYouTube\nAlgo dicho\nNotas');
  assert.equal(textoDe({ titulo: 'x'.repeat(3000) }).length, 2000);
  // Medido con el modelo real (G-41): el tipo y los temas dan contexto; las etapas van dentro de su decisión.
  assert.equal(textoDe({ titulo: 'Retrospectiva · iteración 3', tipo: 'apunte', temas: ['07 · Seguimiento', ' Iteración 3 '], notas: 'Qué funcionó' }),
    'Retrospectiva · iteración 3\nTipo: apunte · Temas: 07 · Seguimiento; Iteración 3\nQué funcionó');
  assert.equal(textoDe({ titulo: '¿Dónde guardar?', tipo: 'decisión', etapas: ['SQLite', 'Archivos Markdown'] }),
    '¿Dónde guardar?\nTipo: decisión\nOpciones y consecuencias: SQLite; Archivos Markdown');
  assert.equal(MODELO, 'embeddinggemma', 'el modelo por defecto desde el 2026-12-03');
  assert.equal(consultaDe(' coche '), 'task: search result | query: coche');
  assert.match(consultaDe(' coche ', 'qwen3-embedding:0.6b'), /^Instruct: .+\nQuery: coche$/);
  assert.equal(consultaDe(' coche ', 'bge-m3'), 'coche', 'la instrucción es solo de Qwen3-Embedding');
  assert.equal(consultaDe('coche', 'snowflake-arctic-embed2'), 'query: coche');
  assert.equal(consultaDe('coche', 'embeddinggemma:latest'), 'task: search result | query: coche');
  assert.equal(documentoDe('Título\nTipo: apunte\nNotas', 'embeddinggemma'), 'title: Título | text: Tipo: apunte\nNotas');
  assert.equal(documentoDe('Título\nNotas', 'qwen3-embedding:4b'), 'Título\nNotas', 'Qwen3 no lleva prefijo en el recurso');
  assert.equal(minimoDe(), 0.22, 'EmbeddingGemma: medido con el vault de ejemplo');
  assert.equal(minimoDe('bge-m3'), 0, 'un modelo sin medir no tiene mínimo');
  assert.equal(parecido([1, 0], [1, 0]), 1);
  assert.equal(parecido([1, 0], [0, 1]), 0);
});

test('apagada por defecto: no llama a Ollama, no escribe nada y la API lo dice', async () => {
  const s = await arrancar(ejemplo());
  try {
    assert.deepEqual((await s.pedir('/api/semantica')).datos, { activa: false, modelo: MODELO }); // G-51: con qué modelo se encendería
    const buscar = await s.pedir('/api/semantica/buscar?q=coche');
    assert.equal(buscar.estado, 404);
    assert.match(buscar.datos.error, /apagada/);
    assert.equal(await existe(path.join(s.datos, '_semantica.json')), false);
  } finally { await s.terminar(); }
});

test('con una dirección que no es local queda apagada y no sale ninguna petición', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar(ejemplo(), { semantica: { url: 'http://192.168.0.10:11434', pedir: o.pedir } });
  try {
    const info = (await s.pedir('/api/semantica')).datos;
    assert.equal(info.activa, false);
    assert.match(info.error, /solo usa un Ollama de este computador/);
    assert.equal(o.pedidos.length, 0);
  } finally { await s.terminar(); }
});

test('encendida: calcula todo, encuentra por significado y solo recalcula lo que cambia', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar(ejemplo(), { semantica: { pedir: o.pedir, cada: 30 } });
  try {
    const crear = async (cuerpo) => (await s.pedir('/api/recursos', { metodo: 'POST', cuerpo })).datos;
    const coche = await crear({ tipo: 'nota', titulo: 'Cómo cambiar el aceite del carro', cuerpo: 'Paso a paso.', padres: [] });
    const guiso = await crear({ tipo: 'nota', titulo: 'Guiso de lentejas', cuerpo: 'Para el domingo.', padres: [] });
    const cuantos = (await s.pedir('/api/recursos')).datos.length;
    const listo = await hasta(async () => { const i = (await s.pedir('/api/semantica')).datos; return i.total === cuantos && i.indexados === i.total && !i.calculando && i; });
    assert.ok(listo, 'termina de calcular');
    assert.equal(listo.modelo, MODELO);
    assert.ok(o.pedidos.every((p) => p.url === 'http://127.0.0.1:11434/api/embed' && p.model === 'embeddinggemma'));

    // «automóvil» no está escrito en ningún recurso; «receta», tampoco.
    const porAuto = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.equal(porAuto.resultados[0].id, coche.id, 'el carro aparece primero al buscar «automóvil»');
    const porReceta = (await s.pedir('/api/semantica/buscar?q=receta')).datos;
    assert.equal(porReceta.resultados[0].id, guiso.id);
    assert.equal(o.pedidos.at(-1).input[0], 'task: search result | query: receta', 'la consulta lleva el prefijo de EmbeddingGemma');
    assert.ok(o.documentos().length && o.documentos().every((t) => t.startsWith('title: ')), 'los recursos llevan su título como pide EmbeddingGemma');
    assert.ok(await existe(path.join(s.datos, '_semantica.json')), 'la caché queda en la carpeta de datos');

    // Al reiniciar, lo que no cambió no se vuelve a calcular.
    const antes = o.documentos().length;
    await s.reiniciar({ semantica: { pedir: o.pedir, cada: 30 } });
    assert.ok(await hasta(async () => (await s.pedir('/api/semantica')).datos.indexados > 0));
    assert.equal(o.documentos().length, antes, 'la caché se reutiliza');

    // Cambiar un recurso lo recalcula a él solo; eliminarlo lo saca de los resultados.
    await s.pedir(`/api/recursos/${guiso.id}`, { metodo: 'PATCH', cuerpo: { titulo: 'Guiso de garbanzos' } });
    assert.ok(await hasta(() => o.documentos().length === antes + 1), 'solo el que cambió');
    assert.match(o.documentos().at(-1), /garbanzos/);
    await s.pedir('/api/eliminar', { metodo: 'POST', cuerpo: { ids: [coche.id] } });
    const sinCoche = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.ok(!sinCoche.resultados.some((r) => r.id === coche.id), 'lo eliminado no aparece');
  } finally { await s.terminar(); }
});

test('cada recurso lleva su tipo y sus temas; las opciones y consecuencias van dentro de su decisión', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar({}, { semantica: { pedir: o.pedir, cada: 30 } });
  try {
    const crear = async (cuerpo) => (await s.pedir('/api/recursos', { metodo: 'POST', cuerpo })).datos;
    const tema = await crear({ tipo: 'tema', titulo: 'Taller', padres: [] });
    await crear({ tipo: 'nota', titulo: 'Lista de herramientas', cuerpo: 'Llaves.', padres: [tema.id] });
    const decision = await crear({ tipo: 'decision', titulo: '¿Qué comprar?', padres: [tema.id], clase: 'personal' });
    const opcion = await crear({ tipo: 'opcion', titulo: 'Un carro usado', decision: decision.id });
    await crear({ tipo: 'consecuencia', titulo: 'Más gastos de mantenimiento', desde: opcion.id });
    // Tres con vector: el tema, el apunte y la decisión. La opción y la consecuencia no tienen uno propio.
    // La decisión se calcula una vez sin etapas y otra con ellas: se espera a la segunda, no solo a que el contador cuadre.
    const conEtapas = (t) => t.startsWith('title: ¿Qué comprar? | text: Tipo: decisión · Temas: Taller') && t.endsWith('Opciones y consecuencias: Un carro usado; Más gastos de mantenimiento');
    const listo = await hasta(async () => {
      const i = (await s.pedir('/api/semantica')).datos;
      return i.total === 3 && i.indexados === 3 && !i.calculando && o.documentos().some(conEtapas) && i;
    }, 8000);
    assert.ok(listo, `calcula solo lo que no es etapa, con la decisión al día: ${o.documentos().join(' | ')}`);
    const docs = o.documentos();
    assert.ok(docs.includes('title: Lista de herramientas | text: Tipo: apunte · Temas: Taller\nLlaves.'), docs.join(' | '));
    assert.ok(!docs.some((t) => t.startsWith('title: Un carro usado')), 'la opción no se calcula sola');
    // Buscar «automóvil» lleva a la decisión, que es donde está el carro.
    const r = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.equal(r.resultados[0].id, decision.id);
    assert.ok(!r.resultados.some((x) => x.id === opcion.id));
  } finally { await s.terminar(); }
});

test('con otro modelo, se le pide a ese y la consulta va sin prefijo si su ficha no lo pide', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar(ejemplo(), { semantica: { pedir: o.pedir, cada: 30, modelo: 'bge-m3' } });
  try {
    const listo = await hasta(async () => { const i = (await s.pedir('/api/semantica')).datos; return i.total && i.indexados === i.total && !i.calculando && i; });
    assert.equal(listo.modelo, 'bge-m3');
    await s.pedir('/api/semantica/buscar?q=coche');
    assert.ok(o.pedidos.every((p) => p.model === 'bge-m3'));
    assert.deepEqual(o.pedidos.at(-1).input, ['coche']);
  } finally { await s.terminar(); }
});

test('lo que no alcanza el parecido mínimo no se devuelve, y la API dice cuál es', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar(ejemplo(), { semantica: { pedir: o.pedir, cada: 30, minimo: 0.5 } });
  try {
    const crear = async (cuerpo) => (await s.pedir('/api/recursos', { metodo: 'POST', cuerpo })).datos;
    const coche = await crear({ tipo: 'nota', titulo: 'Cómo cambiar el aceite del carro', cuerpo: 'Paso a paso.', padres: [] });
    await crear({ tipo: 'nota', titulo: 'Guiso de lentejas', cuerpo: 'Para el domingo.', padres: [] });
    const cuantos = (await s.pedir('/api/recursos')).datos.length;
    assert.ok(await hasta(async () => { const i = (await s.pedir('/api/semantica')).datos; return i.total === cuantos && i.indexados === i.total && !i.calculando; }));
    const r = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.equal(r.minimo, 0.5);
    assert.deepEqual(r.resultados.map((x) => x.id), [coche.id], 'solo lo que pasa el mínimo');
    assert.ok(r.resultados.every((x) => x.puntaje >= 0.5));
    // Sin mínimo (un modelo sin medir), vuelven todos.
    await s.reiniciar({ semantica: { pedir: o.pedir, cada: 30, modelo: 'otro-modelo' } });
    assert.ok(await hasta(async () => { const i = (await s.pedir('/api/semantica')).datos; return i.total === cuantos && i.indexados === i.total && !i.calculando; }));
    const todos = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.equal(todos.minimo, 0);
    assert.equal(todos.resultados.length, cuantos);
  } finally { await s.terminar(); }
});

// ---------- G-44 · Imágenes descritas por un modelo de visión (ADR 0028) ----------

const leerSemantica = async (datos) => JSON.parse(await readFile(path.join(datos, '_semantica.json'), 'utf8'));

test('G-44.1 una imagen se encuentra por lo que se ve en ella, no solo por su título', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar({}, { semantica: { pedir: o.pedir, cada: 30 } });
  try {
    const foto = (await s.pedir('/api/subir?nombre=foto.png&titulo=Foto%20del%20domingo', { metodo: 'POST', binario: PNG })).datos;
    const i = await hasta(async () => { const x = (await s.pedir('/api/semantica')).datos; return x.imagenes?.descritas === 1 && !x.calculando && x; });
    assert.ok(i, 'describe la imagen');
    assert.equal(i.imagenes.vision, VISION);
    const pedido = o.vistas()[0];
    assert.equal(pedido.model, VISION);
    assert.equal(pedido.messages[0].images[0], PNG.toString('base64'), 'manda la imagen misma');
    assert.equal(pedido.messages[0].content, PROMPT_VISION);
    assert.ok(o.documentos().some((t) => t.includes('Foto del domingo') && t.includes('Lo que muestra la imagen: Una foto de un carro rojo')), o.documentos().join(' | '));
    // «automóvil» no está en el título ni en las notas: está en lo que se ve (un carro).
    const r = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.equal(r.resultados[0]?.id, foto.id);
    // La descripción queda en la caché, no en el recurso.
    const cache = await leerSemantica(s.datos);
    assert.equal(cache.vision, VISION);
    assert.match(Object.values(cache.descripciones)[0], /carro rojo/);
    assert.doesNotMatch((await s.pedir(`/api/recursos/${foto.id}`)).datos.cuerpo, /carro/);
  } finally { await s.terminar(); }
});

test('G-44.2 una imagen descrita no se vuelve a describir al reiniciar', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar({}, { semantica: { pedir: o.pedir, cada: 30 } });
  try {
    await s.pedir('/api/subir?nombre=foto.png&titulo=Foto', { metodo: 'POST', binario: PNG });
    assert.ok(await hasta(async () => (await s.pedir('/api/semantica')).datos.imagenes?.descritas === 1));
    await hasta(async () => (await leerSemantica(s.datos).catch(() => ({}))).descripciones);
    await s.reiniciar({ semantica: { pedir: o.pedir, cada: 30 } });
    assert.ok(await hasta(async () => { const x = (await s.pedir('/api/semantica')).datos; return x.imagenes?.descritas === 1 && !x.calculando; }));
    assert.equal(o.vistas().length, 1, 'una sola descripción en total');
  } finally { await s.terminar(); }
});

test('G-44.3 sin el modelo de visión lo dice una vez, y la imagen se busca por su texto', async () => {
  const o = ollamaDeMentira({ sinVision: true });
  const s = await arrancar({}, { semantica: { pedir: o.pedir, cada: 30 } });
  try {
    const foto = (await s.pedir('/api/subir?nombre=foto.png&titulo=Foto%20del%20carro', { metodo: 'POST', binario: PNG })).datos;
    const i = await hasta(async () => { const x = (await s.pedir('/api/semantica')).datos; return x.imagenes?.aviso && x.indexados === x.total && !x.calculando && x; });
    assert.ok(i, 'avisa');
    assert.match(i.imagenes.aviso, /No se pudo describir una imagen con .+ not found.+Se busca por su texto/);
    assert.equal(i.error, null, 'no es un error de la búsqueda');
    const r = (await s.pedir(`/api/semantica/buscar?q=${encodeURIComponent('automóvil')}`)).datos;
    assert.equal(r.resultados[0]?.id, foto.id, 'por su título, que dice «carro»');
    await new Promise((x) => setTimeout(x, 200));
    assert.equal(o.vistas().length, 1, 'no insiste');
  } finally { await s.terminar(); }
});

test('G-44.4 con TELARANA_VISION=no no se describe nada', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar({}, { semantica: { pedir: o.pedir, cada: 30, vision: 'no' } });
  try {
    await s.pedir('/api/subir?nombre=foto.png&titulo=Foto', { metodo: 'POST', binario: PNG });
    assert.ok(await hasta(async () => { const x = (await s.pedir('/api/semantica')).datos; return x.total === 1 && x.indexados === 1 && !x.calculando; }));
    assert.equal((await s.pedir('/api/semantica')).datos.imagenes, null);
    assert.equal(o.vistas().length, 0);
  } finally { await s.terminar(); }
});

test('si Ollama no responde, lo dice y el resto de la aplicación sigue igual', async () => {
  const o = ollamaDeMentira({ caido: true });
  const s = await arrancar(ejemplo(), { semantica: { pedir: o.pedir, cada: 30 } });
  try {
    const info = await hasta(async () => { const i = (await s.pedir('/api/semantica')).datos; return i.error && i; });
    assert.match(info.error, /Ollama no responde en http:\/\/127\.0\.0\.1:11434/);
    const buscar = (await s.pedir('/api/semantica/buscar?q=coche')).datos;
    assert.deepEqual(buscar.resultados, []);
    assert.match(buscar.error, /Ollama no responde/);
    assert.equal((await s.pedir('/api/recursos')).estado, 200);
  } finally { await s.terminar(); }
});

test('G-51 se enciende y se apaga desde la interfaz, sin reiniciar, y la elección sobrevive al reinicio', async () => {
  const o = ollamaDeMentira();
  const con = { semantica: { pedir: o.pedir, cada: 30 } };
  const s = await arrancar(ejemplo(), con);
  try {
    const info = async () => (await s.pedir('/api/semantica')).datos;
    const cambiar = (activa) => s.pedir('/api/semantica', { metodo: 'POST', cuerpo: { activa } });
    assert.ok(await hasta(async () => { const i = await info(); return i.activa && i.total > 0 && i.indexados === i.total && !i.calculando; }), 'encendida por quien la arrancó');

    // Criterio 1 y 3: apagarla no reinicia nada, deja de llamar a Ollama y conserva la caché.
    const apagada = await cambiar(false);
    assert.equal(apagada.estado, 200);
    assert.equal(apagada.datos.activa, false);
    assert.equal((await s.pedir('/api/semantica/buscar?q=coche')).estado, 404);
    const pedidosAlApagar = o.pedidos.length;
    await s.pedir('/api/recursos', { metodo: 'POST', cuerpo: { tipo: 'nota', titulo: 'Escrita con la búsqueda apagada', cuerpo: 'Nada.', padres: [] } });
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(o.pedidos.length, pedidosAlApagar, 'apagada no llama a Ollama');
    assert.ok(await existe(path.join(s.datos, '_semantica.json')), 'la caché se conserva');
    assert.deepEqual(JSON.parse(await readFile(path.join(s.datos, '_ajustes.json'), 'utf8')), { semantica: false });

    // Criterio 2: la elección manda al reiniciar, aunque quien arranca diga lo contrario.
    await s.reiniciar(con);
    assert.equal((await info()).activa, false);
    assert.equal(o.pedidos.length, pedidosAlApagar);

    // Encenderla otra vez solo calcula lo que cambió (la nota nueva), no todo.
    const documentosAntes = o.documentos().length;
    assert.equal((await cambiar(true)).datos.activa, true);
    const lista = await hasta(async () => { const i = await info(); return i.indexados === i.total && !i.calculando && i.total > 0 && i; });
    assert.ok(lista);
    assert.deepEqual(o.documentos().slice(documentosAntes).map((t) => t.split(' | ')[0]), ['title: Escrita con la búsqueda apagada']);
    await s.reiniciar(con);
    assert.equal((await info()).activa, true, 'encendida sigue encendida');

    // Lo que no es un sí o un no se rechaza sin tocar nada.
    assert.equal((await cambiar('sí')).estado, 400);
    assert.deepEqual(JSON.parse(await readFile(path.join(s.datos, '_ajustes.json'), 'utf8')), { semantica: true });
  } finally { await s.terminar(); }
});

test('G-51.4 encenderla desde la interfaz con un Ollama que no es local no sale del computador', async () => {
  const o = ollamaDeMentira();
  const s = await arrancar(ejemplo(), { semantica: { url: 'http://192.168.0.10:11434', pedir: o.pedir } });
  try {
    const r = (await s.pedir('/api/semantica', { metodo: 'POST', cuerpo: { activa: true } })).datos;
    assert.equal(r.activa, false);
    assert.match(r.error, /solo usa un Ollama de este computador/);
    assert.equal(o.pedidos.length, 0);
  } finally { await s.terminar(); }
});
