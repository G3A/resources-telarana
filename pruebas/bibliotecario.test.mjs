// G-59 y G-60 · El bibliotecario lee y guarda salidas (ADR 0034). Sobre carpetas temporales: nunca toca datos/ ni
// escribe en el vault de ejemplo.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, writeFile, stat, rm, mkdtemp } from 'node:fs/promises';
import { spawnSync, execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bibliotecaDe, indiceDe, contextoDe, recursosDeTema, esTemaBibliotecario, fuentesDe, servidorDe, guardarSalida, Negado, DESCRIPCION_DE_SALIDAS, alcanceDe } from '../bibliotecario.mjs';
import { leerCarpeta } from '../salud.mjs';
import { md, carpetaDePrueba, arrancar } from './ayuda.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUION = path.join(RAIZ, 'bibliotecario.mjs');

// Un vault pequeño: dos temas (uno anidado), un tema «Bibliotecario» con dos reglas (una archivada), una decisión con
// una opción, algo en la Bandeja y un tema «Salidas» con dos apuntes.
// «lee» y «descripcion» son los del tema «Bibliotecario» (G-63): por defecto lee todo el vault.
function vault({ conBibliotecario = true, conSalidas = true, lee = 'todo', descripcion = 'Las reglas.' } = {}) {
  const tema = (id, titulo, padres = [], cuerpo = '') => md({ id, tipo: 'tema', titulo, padres, metacampos: {} }, cuerpo);
  const archivos = {
    'Arquitectura.md': tema('t-arq', 'Arquitectura', [], 'Cómo está hecho el sistema.\n\nSegunda línea.'),
    'Hexagonal.md': tema('t-hex', 'Hexagonal', ['t-arq'], ''),
    'Salidas.md': tema('t-sal', 'Salidas', [], 'Lo que respondió el bibliotecario.'),
    'c4.md': md({ id: 'r-c4', tipo: 'link', titulo: 'Guía del modelo C4', url: 'https://c4model.com/', padres: ['t-arq'], metacampos: {}, creado: '2026-11-02T10:00:00Z' }, 'Mi nota.'),
    'puertos.md': md({ id: 'r-pu', tipo: 'nota', titulo: 'Puertos y adaptadores', padres: ['t-hex'], metacampos: {} }, 'El dominio no conoce la base.'),
    'en-dos.md': md({ id: 'r-dos', tipo: 'nota', titulo: 'En dos temas', padres: ['t-arq', 't-hex'], metacampos: {} }, 'Cuenta una vez.'),
    'decision.md': md({ id: 'd-1', tipo: 'decision', titulo: '¿Qué base usar?', padres: ['t-arq'], metacampos: {}, clase: 'tecnica', criterios: [] }),
    'opcion.md': md({ id: 'o-1', tipo: 'opcion', titulo: 'Archivos', padres: ['d-1'], metacampos: {} }),
    'suelto.md': md({ id: 'r-su', tipo: 'texto', titulo: 'Texto sin ubicar', padres: [], metacampos: {} }, 'Algo.'),
    'salida-vieja.md': md({ id: 's-1', tipo: 'nota', titulo: 'Salida vieja', padres: ['t-sal'], metacampos: {}, creado: '2026-12-01T10:00:00Z' }, 'Ver [[r-c4|C4]].'),
    'salida-nueva.md': md({ id: 's-2', tipo: 'nota', titulo: 'Salida nueva', padres: ['t-sal'], metacampos: {}, creado: '2026-12-10T10:00:00Z' }, 'Ver [[r-pu|Puertos]].'),
  };
  if (!conSalidas) for (const nombre of ['Salidas.md', 'salida-vieja.md', 'salida-nueva.md']) delete archivos[nombre];
  if (conBibliotecario) Object.assign(archivos, {
    'Bibliotecario.md': md({ id: 't-bib', tipo: 'tema', titulo: '09 · Bibliotecario', padres: [], metacampos: lee ? { lee } : {} }, descripcion),
    'regla.md': md({ id: 'g-1', tipo: 'nota', titulo: 'Cómo escribes', padres: ['t-bib'], metacampos: {} }, 'Con tuteo y frases cortas.'),
    'regla-archivada.md': md({ id: 'g-2', tipo: 'nota', titulo: 'Regla retirada', padres: ['t-bib'], metacampos: {}, archivado: '2026-12-01T00:00:00Z' }, 'Ya no vale.'),
  });
  return archivos;
}

const correr = (args, datos) => spawnSync(process.execPath, [GUION, ...args], { encoding: 'utf8', env: { ...process.env, TELARANA_DATOS: datos, TELARANA_RESPALDOS: path.join(datos, '_no-se-usa') } });

async function foto(dir) {
  const lineas = [];
  for (const nombre of (await readdir(dir, { recursive: true })).sort()) {
    const s = await stat(path.join(dir, nombre));
    lineas.push(`${nombre} ${s.isDirectory() ? 'carpeta' : `${s.size} ${s.mtimeMs}`}`);
  }
  return lineas.join('\n');
}

test('G-59.1 el tema «Bibliotecario» puede llevar número, y sus reglas son los apuntes sin archivar', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const { recursos } = await leerCarpeta(datos);
    const b = bibliotecaDe(recursos);
    assert.equal(b.activo, true);
    assert.deepEqual(b.reglas.map((r) => r.titulo), ['Cómo escribes']);
    assert.equal(esTemaBibliotecario({ tipo: 'tema', titulo: 'Bibliotecario' }), true);
    assert.equal(esTemaBibliotecario({ tipo: 'tema', titulo: 'El bibliotecario y yo' }), false);
    assert.equal(esTemaBibliotecario({ tipo: 'nota', titulo: 'Bibliotecario' }), false);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-59.1 el índice da cada tema con su nivel, su descripción en una línea y el número que muestra la aplicación', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const { recursos } = await leerCarpeta(datos);
    const i = indiceDe(recursos);
    const linea = (t) => `${t.nivel} ${t.titulo} ${t.total} ${t.descripcion}`;
    assert.deepEqual(i.temas.map(linea), [
      '0 09 · Bibliotecario 2 Las reglas.',
      // Arquitectura: el link, la decisión (sin su opción), «En dos temas» una vez y el apunte del subtema.
      '0 Arquitectura 4 Cómo está hecho el sistema. Segunda línea.',
      '1 Hexagonal 2 ',
      '0 Salidas 2 Lo que respondió el bibliotecario.',
    ]);
    assert.equal(i.total, 14);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-59.2 el índice dice cuánto hay en la Bandeja y cuáles son las últimas salidas, la más nueva primero', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const { recursos } = await leerCarpeta(datos);
    const i = indiceDe(recursos);
    assert.deepEqual(i.bandeja.map((r) => r.titulo), ['Texto sin ubicar'], 'ni temas, ni decisiones, ni etapas');
    assert.deepEqual(i.salidas.map((r) => r.titulo), ['Salida nueva', 'Salida vieja']);
    const texto = contextoDe({ carpeta: datos, recursos });
    assert.match(texto, /## Cómo trabajas/);
    assert.match(texto, /### Cómo escribes\n\nCon tuteo y frases cortas\./);
    assert.doesNotMatch(texto, /Regla retirada/);
    assert.match(texto, /- \*\*Arquitectura\*\* \(4\): Cómo está hecho el sistema\. Segunda línea\. `t-arq`/);
    assert.match(texto, / {2}- \*\*Hexagonal\*\* \(2\): \(sin descripción\) `t-hex`/);
    assert.match(texto, /## Bandeja: 1 sin ubicar\n\n- texto · Texto sin ubicar/);
    assert.match(texto, /## Últimas salidas: 2 en total\n\n- 2026-12-10 · Salida nueva `s-2`/);
    // Una salida guardada con «guardar» ya lleva la fecha en el título: no se repite delante.
    const conFecha = recursos.map((r) => (r.id === 's-2' ? { ...r, titulo: 'Salida nueva · 2026-12-10' } : r));
    assert.match(contextoDe({ carpeta: datos, recursos: conFecha }), /\n- Salida nueva · 2026-12-10 `s-2`/);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-59.1 «tema» lista lo que hay en un tema, por título sin tildes o por id, con el archivo de cada recurso', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const { recursos } = await leerCarpeta(datos);
    assert.deepEqual(recursosDeTema(recursos, 'arquitectura').recursos.map((r) => r.id).sort(), ['d-1', 'r-c4', 'r-dos', 'r-pu']);
    assert.equal(recursosDeTema(recursos, 't-hex').tema.titulo, 'Hexagonal');
    assert.equal(recursosDeTema(recursos, 'No existe'), null);
    const r = correr(['tema', datos, 'Arquitectura'], datos);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^# Arquitectura: 4 recursos/);
    assert.match(r.stdout, /- link · Guía del modelo C4 · https:\/\/c4model\.com\/ · 2026-11-02 · `r-c4` · `recursos\/c4\.md`/);
    const falta = correr(['tema', datos, 'No existe'], datos);
    assert.equal(falta.status, 1);
    assert.match(falta.stderr, /No hay un tema llamado «No existe»/);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-59.3 sin el tema «Bibliotecario» no entrega nada del contenido: dice cómo activarlo y sale con 1', async () => {
  const datos = await carpetaDePrueba(vault({ conBibliotecario: false }));
  try {
    for (const args of [[datos], ['tema', datos, 'Arquitectura']]) {
      const r = correr(args, datos);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stdout, /no tiene bibliotecario: le falta el tema «Bibliotecario»/);
      assert.match(r.stdout, /crea un tema llamado «Bibliotecario»/);
      assert.doesNotMatch(r.stdout + r.stderr, /Arquitectura|Hexagonal|C4|Puertos|Texto sin ubicar|Salida/, 'ningún título del vault');
    }
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-59.4 el script solo lee: la carpeta queda igual, y sin carpeta usa TELARANA_DATOS', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const antes = await foto(datos);
    const r = correr([], datos); // sin argumento: la carpeta sale de TELARANA_DATOS
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^# Bibliotecario de «telarana-prueba-/);
    correr(['tema', datos, 'Salidas'], datos);
    assert.equal(await foto(datos), antes);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-59.4 una carpeta que no existe da un error claro y código 2', async () => {
  const vacia = await mkdtemp(path.join(os.tmpdir(), 'telarana-prueba-'));
  try {
    const r = correr([path.join(vacia, 'no-existe')], vacia);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /^bibliotecario\.mjs: /);
  } finally { await rm(vacia, { recursive: true, force: true }); }
});

test('G-59.5 el vault de ejemplo tiene su bibliotecario, con reglas y con el índice de sus temas', async () => {
  const carpeta = path.join(RAIZ, 'ejemplos', 'proyecto-desde-cero');
  const { recursos } = await leerCarpeta(carpeta); // solo lee
  const b = bibliotecaDe(recursos);
  assert.equal(b.activo, true);
  assert.ok(b.reglas.length >= 3, 'tiene reglas propias');
  const texto = contextoDe({ carpeta, recursos });
  assert.match(texto, /^# Bibliotecario de «proyecto-desde-cero»/);
  assert.match(texto, /- \*\*03 · Arquitectura\*\* \(\d+\): /);
  assert.doesNotMatch(texto, /\(sin descripción\)/, 'cada tema del vault de ejemplo tiene descripción');
});

// ---------- G-60 · Salidas ----------

// El servidor de la prueba vive en este proceso: el script se corre sin bloquear, o nadie le respondería.
const correrSinBloquear = (args, datos) => new Promise((listo) => {
  execFile(process.execPath, [GUION, ...args], { encoding: 'utf8', env: { ...process.env, TELARANA_DATOS: datos, TELARANA_RESPALDOS: path.join(datos, '_no-se-usa') } },
    (error, stdout, stderr) => listo({ status: error ? error.code : 0, stdout, stderr }));
});

async function conRespuesta(texto, hacer) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'telarana-respuesta-'));
  try {
    const archivo = path.join(dir, 'respuesta.md');
    await writeFile(archivo, texto, 'utf8');
    return await hacer(archivo);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const RESPUESTA = '## Síntesis\n\nLa guía [[r-c4|Guía del modelo C4]] y el apunte [[Puertos y adaptadores]] dicen lo mismo: el dominio va al centro.\n';

test('G-60 el servidor anota su puerto en el cerrojo de la carpeta, y servidorDe lo encuentra', async () => {
  const s = await arrancar(vault());
  try {
    const cerrojo = JSON.parse(await readFile(path.join(s.datos, '_servidor.lock'), 'utf8'));
    assert.equal(cerrojo.puerto, s.puerto);
    assert.equal(cerrojo.pid, process.pid);
    assert.equal(await servidorDe(s.datos), s.url);
  } finally { await s.terminar(); }
  const sola = await carpetaDePrueba(vault());
  try { assert.equal(await servidorDe(sola), null, 'sin servidor no hay cerrojo'); } finally { await rm(sola, { recursive: true, force: true }); }
});

test('G-60.1 y G-60.2 «guardar» crea el tema «Salidas» si falta y deja la respuesta como apunte, con la fecha del día', async () => {
  const s = await arrancar(vault({ conSalidas: false }));
  try {
    const antes = (await s.pedir('/api/recursos')).datos.length;
    const r = await conRespuesta(RESPUESTA, (archivo) => correrSinBloquear(['guardar', s.datos, '--titulo', '  Síntesis de   arquitectura ', '--archivo', archivo], s.datos));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^Guardado en «Salidas» \(el tema se creó ahora\): «Síntesis de arquitectura · \d{4}-\d{2}-\d{2}», con 2 fuentes\./);
    const id = r.stdout.match(/^id: (\S+)$/m)[1];
    assert.match(r.stdout, new RegExp(`Para verlo: ${s.url.replace(/[.]/g, '\\.')}/\\?abrir=${id}`));
    const lista = (await s.pedir('/api/recursos')).datos;
    assert.equal(lista.length, antes + 2, 'el tema y la salida');
    const tema = lista.find((x) => x.tipo === 'tema' && x.titulo === 'Salidas');
    assert.equal((await s.pedir(`/api/recursos/${tema.id}`)).datos.cuerpo, DESCRIPCION_DE_SALIDAS);
    const salida = (await s.pedir(`/api/recursos/${id}`)).datos;
    assert.equal(salida.tipo, 'nota');
    assert.equal(salida.titulo, `Síntesis de arquitectura · ${hoyLocal()}`);
    assert.deepEqual(salida.padres, [tema.id]);
    assert.equal(salida.cuerpo, RESPUESTA, 'el texto llega igual, con sus tildes');
    // La segunda usa el mismo tema.
    const otra = await conRespuesta(RESPUESTA, (archivo) => correrSinBloquear(['guardar', s.datos, '--titulo', 'Otra', '--archivo', archivo], s.datos));
    assert.equal(otra.status, 0, otra.stderr);
    assert.match(otra.stdout, /^Guardado en «Salidas»: «Otra · /);
    assert.equal((await s.pedir('/api/recursos')).datos.filter((x) => x.tipo === 'tema' && x.titulo === 'Salidas').length, 1);
  } finally { await s.terminar(); }
});

test('G-60.1 guardarSalida usa el tema «Salidas» que ya existe, aunque lleve número, y no repite la fecha en el título', async () => {
  const archivos = vault();
  archivos['Salidas.md'] = md({ id: 't-sal', tipo: 'tema', titulo: '10 · Salidas', padres: [], metacampos: {} }, 'Respuestas.');
  const s = await arrancar(archivos);
  try {
    const hoy = new Date(2026, 11, 5, 9, 30);
    const r = await guardarSalida({ carpeta: s.datos, titulo: 'Patrones · 2026-12-05', texto: RESPUESTA, hoy });
    assert.deepEqual({ titulo: r.titulo, tema: r.tema, temaCreado: r.temaCreado, fuentes: r.fuentes }, { titulo: 'Patrones · 2026-12-05', tema: '10 · Salidas', temaCreado: false, fuentes: 2 });
    assert.deepEqual((await s.pedir(`/api/recursos/${r.id}`)).datos.padres, ['t-sal']);
  } finally { await s.terminar(); }
});

test('G-60.3 sin una fuente que exista en el vault no guarda nada, y nombra el link que no lleva a ningún recurso', async () => {
  const s = await arrancar(vault());
  try {
    const antes = (await s.pedir('/api/recursos')).datos.length;
    const sinFuentes = await conRespuesta('Una respuesta de memoria, sin links.', (archivo) => correrSinBloquear(['guardar', s.datos, '--titulo', 'Sin fuentes', '--archivo', archivo], s.datos));
    assert.equal(sinFuentes.status, 1);
    assert.match(sinFuentes.stderr, /No se guardó: una salida lleva sus fuentes/);
    const rota = await conRespuesta('Según [[r-c4|C4]] y [[Recurso inventado]].', (archivo) => correrSinBloquear(['guardar', s.datos, '--titulo', 'Con una rota', '--archivo', archivo], s.datos));
    assert.equal(rota.status, 1);
    assert.match(rota.stderr, /estos links no llevan a ningún recurso del vault: «Recurso inventado»/);
    const sinArchivo = await correrSinBloquear(['guardar', s.datos, '--titulo', 'Sin archivo'], s.datos);
    assert.equal(sinArchivo.status, 1);
    assert.match(sinArchivo.stderr, /falta el archivo con la respuesta/);
    assert.equal((await s.pedir('/api/recursos')).datos.length, antes, 'no se creó nada');
    assert.deepEqual(fuentesDe('[[r-c4]] ![[Puertos y adaptadores]] [[No está]] ![[aaaa.png]]', (await leerCarpeta(s.datos)).recursos), { buenas: ['r-c4', 'r-pu'], rotas: ['No está', 'aaaa.png'] });
  } finally { await s.terminar(); }
});

test('G-60.4 sin un servidor sobre la carpeta se niega y no escribe ningún archivo, también si quedó un cerrojo viejo', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const antes = await foto(datos);
    const r = await conRespuesta(RESPUESTA, (archivo) => correrSinBloquear(['guardar', datos, '--titulo', 'Nadie atiende', '--archivo', archivo], datos));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /No se guardó: ningún servidor tiene abierta la carpeta/);
    assert.equal(await foto(datos), antes);
    // Un servidor que se cerró mal deja el cerrojo: el puerto 9 no atiende.
    await writeFile(path.join(datos, '_servidor.lock'), JSON.stringify({ pid: 1, equipo: 'otro', desde: '2026-12-01T00:00:00Z', latidos: 3, puerto: 9 }));
    const conCerrojo = await foto(datos);
    await assert.rejects(guardarSalida({ carpeta: datos, titulo: 'Cerrojo viejo', texto: RESPUESTA }), (e) => e instanceof Negado && /el servidor de http:\/\/127\.0\.0\.1:9 no responde/.test(e.message));
    assert.equal(await foto(datos), conCerrojo);
    const contexto = correr([datos], datos);
    assert.match(contexto.stdout, /Servidor de este vault: ninguno abierto/);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-60.5 sin el tema «Bibliotecario» no guarda, aunque haya servidor y fuentes: el tema es el permiso', async () => {
  const s = await arrancar(vault({ conBibliotecario: false }));
  try {
    const antes = (await s.pedir('/api/recursos')).datos.length;
    const r = await conRespuesta(RESPUESTA, (archivo) => correrSinBloquear(['guardar', s.datos, '--titulo', 'Sin permiso', '--archivo', archivo], s.datos));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no tiene bibliotecario: le falta el tema «Bibliotecario»/);
    assert.equal((await s.pedir('/api/recursos')).datos.length, antes);
  } finally { await s.terminar(); }
});

test('G-60 el contexto dice qué servidor tiene abierto el vault y cómo guardar', async () => {
  const s = await arrancar(vault());
  try {
    const r = await correrSinBloquear([s.datos], s.datos);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`Servidor de este vault: ${s.url.replace(/[.]/g, '\\.')} \\(abierto: se puede guardar\\)`));
    assert.match(r.stdout, /node bibliotecario\.mjs guardar <carpeta> --titulo/);
  } finally { await s.terminar(); }
});

// ---------- G-63 · Solo los temas que elijas ----------

const lineaDelIndice = (texto) => [...texto.matchAll(/^\s*- \*\*(.+?)\*\* \(\d+\)/gm)].map((m) => m[1]);

test('G-63.1 con «lee: todo» el bibliotecario lee el vault entero', async () => {
  const datos = await carpetaDePrueba(vault());
  try {
    const { recursos } = await leerCarpeta(datos);
    const a = alcanceDe(recursos);
    assert.equal(a.todo, true);
    assert.equal(a.visibles.size, recursos.length);
    assert.match(contextoDe({ carpeta: datos, recursos }), /\*\*Alcance: todo el vault\*\* \(14 recursos\)/);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-63.2 sin «lee: todo», solo los temas enlazados en la descripción, con lo que cuelga de ellos, sus reglas y las salidas', async () => {
  const datos = await carpetaDePrueba(vault({ lee: null, descripcion: 'Puede leer [[Hexagonal]] y [[r-c4|un link, que no es tema]].' }));
  try {
    const { recursos } = await leerCarpeta(datos);
    const a = alcanceDe(recursos);
    assert.equal(a.todo, false);
    assert.deepEqual(a.elegidos.map((t) => t.titulo), ['Hexagonal'], 'un link a algo que no es tema no amplía nada');
    assert.deepEqual([...a.visibles].sort(), ['g-1', 'g-2', 'r-dos', 'r-pu', 's-1', 's-2', 't-bib', 't-hex', 't-sal']);
    const texto = contextoDe({ carpeta: datos, recursos });
    assert.match(texto, /\*\*Alcance: solo el tema elegido\*\* \(«Hexagonal»\), con lo que cuelga de ellos: 9 de 14 recursos\. No abras ningún otro archivo/);
    assert.deepEqual(lineaDelIndice(texto), ['09 · Bibliotecario', 'Hexagonal', 'Salidas']);
    assert.doesNotMatch(texto, /Arquitectura|Guía del modelo C4|Texto sin ubicar|¿Qué base usar\?/, 'nada de fuera del alcance, ni la Bandeja');
    assert.match(texto, /## Bandeja: 0 sin ubicar/);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-63.3 sin «lee: todo» ni temas enlazados no lee nada más que sus reglas y las salidas', async () => {
  const datos = await carpetaDePrueba(vault({ lee: null }));
  try {
    const { recursos } = await leerCarpeta(datos);
    const texto = contextoDe({ carpeta: datos, recursos });
    assert.match(texto, /\*\*Alcance: ningún tema elegido todavía\.\*\* Solo puedes leer las reglas y las salidas\./);
    assert.deepEqual(lineaDelIndice(texto), ['09 · Bibliotecario', 'Salidas']);
    assert.doesNotMatch(texto, /Arquitectura|Hexagonal|Puertos|C4|Texto sin ubicar/);
    // Un tema de fuera responde como uno que no existe.
    const r = correr(['tema', datos, 'Arquitectura'], datos);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /No hay un tema llamado «Arquitectura» entre los que el bibliotecario puede leer/);
    assert.equal(r.stdout, '');
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-63.4 «guardar» se niega si una fuente está fuera del alcance, y guarda si todas están dentro', async () => {
  const s = await arrancar(vault({ lee: null, descripcion: 'Solo [[Hexagonal]].' }));
  try {
    const antes = (await s.pedir('/api/recursos')).datos.length;
    await assert.rejects(guardarSalida({ carpeta: s.datos, titulo: 'Mezcla', texto: 'Según [[r-pu|Puertos]] y [[r-c4|C4]].' }),
      (e) => e instanceof Negado && /esta fuente está fuera de los temas que el bibliotecario puede leer: «Guía del modelo C4»/.test(e.message));
    assert.equal((await s.pedir('/api/recursos')).datos.length, antes, 'no se creó nada');
    const r = await guardarSalida({ carpeta: s.datos, titulo: 'Dentro', texto: 'Según [[r-pu|Puertos]].' });
    assert.equal(r.fuentes, 1);
  } finally { await s.terminar(); }
});
