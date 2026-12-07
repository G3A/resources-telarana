// G-45 · Desplegar con docker compose (ADR 0029). Sobre carpetas temporales, nunca sobre datos/.
// Lo que se prueba aquí es lo que el servidor hace distinto dentro de un contenedor; el compose se revisa como texto.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm, access, unlink, rename } from 'node:fs/promises';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iniciar } from '../servidor.mjs';
import { tomarCerrojo, ARCHIVO } from '../cerrojo.mjs';
import { arrancar, ejemplo, carpetaDePrueba } from './ayuda.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(fn, ms = 3000) {
  const fin = Date.now() + ms;
  for (;;) { const x = await fn(); if (x || Date.now() > fin) return x; await pausa(50); }
}
const existe = (ruta) => access(ruta).then(() => true, () => false);

test('G-45.1 con TELARANA_SONDEO, un .md editado por fuera se ve aunque el sistema no avise', async () => {
  const s = await arrancar(ejemplo(), { sondeo: 300 });
  try {
    assert.equal((await s.pedir('/api/cambios')).datos.vigila, true);
    const v = (await s.pedir('/api/cambios')).datos.version;
    await s.escribir('c4 (1).md', (await s.leer('c4 (1).md')).replace('Mi nota sobre C4.', 'Editado desde Windows.'));
    const c = await hasta(async () => { const x = (await s.pedir(`/api/cambios?desde=${v}`)).datos; return x.cambiados?.length ? x : null; });
    assert.deepEqual(c?.cambiados, ['r1']);
    assert.equal((await s.pedir('/api/recursos/r1')).datos.cuerpo.trim(), 'Editado desde Windows.');
  } finally { await s.terminar(); }
});

// Una carpeta montada desde Windows no avisa nada dentro del contenedor: «sinAvisos» deja a fs.watch mudo.
test('G-45.1 con fs.watch mudo, el sondeo encuentra lo creado, editado y borrado por fuera', async () => {
  const s = await arrancar(ejemplo(), { sondeo: 300, sinAvisos: true });
  try {
    assert.equal((await s.pedir('/api/cambios')).datos.vigila, true);
    const v = (await s.pedir('/api/cambios')).datos.version;
    await s.escribir('suelto (3).md', (await s.leer('suelto (3).md')).replace('Algo que escribí.', 'Solo lo ve el sondeo.'));
    assert.ok(await hasta(async () => (await s.pedir('/api/recursos/r3')).datos.cuerpo.includes('Solo lo ve el sondeo.')), 'el sondeo lo trajo');
    assert.deepEqual((await s.pedir(`/api/cambios?desde=${v}`)).datos.cambiados, ['r3']);
    await unlink(path.join(s.datos, 'recursos', 'puertos (2).md'));
    assert.ok(await hasta(async () => (await s.pedir('/api/recursos/r2')).estado === 404), 'el borrado también');
  } finally { await s.terminar(); }
});

test('G-45.1 sin sondeo y con fs.watch mudo no se ve nada: por eso hace falta en Docker', async () => {
  const s = await arrancar(ejemplo(), { sinAvisos: true });
  try {
    await s.escribir('suelto (3).md', (await s.leer('suelto (3).md')).replace('Algo que escribí.', 'Nadie lo ve.'));
    await pausa(800);
    assert.ok(!(await s.pedir('/api/recursos/r3')).datos.cuerpo.includes('Nadie lo ve.'));
  } finally { await s.terminar(); }
});

// Decisión del usuario (2026-12-04): mientras se mira la página no se barre; se barre cuando la página vuelve.
test('G-45.1 la consulta normal no barre; la de una página que vuelve (revisar=1) barre y responde con lo cambiado', async () => {
  const s = await arrancar(ejemplo(), { sondeo: 60_000, sinAvisos: true });
  try {
    const v = (await s.pedir('/api/cambios')).datos.version;
    await s.escribir('suelto (3).md', (await s.leer('suelto (3).md')).replace('Algo que escribí.', 'Guardado en VS Code.'));
    await pausa(700);
    assert.deepEqual((await s.pedir(`/api/cambios?desde=${v}`)).datos.cambiados, [], 'la consulta de cada 1,5 s no barre');
    const c = (await s.pedir(`/api/cambios?desde=${v}&revisar=1`)).datos; // la página recupera el foco
    assert.deepEqual(c.cambiados, ['r3'], 'en la misma respuesta');
    assert.ok((await s.pedir('/api/recursos/r3')).datos.cuerpo.includes('Guardado en VS Code.'));
    // Foco y visibilidad llegan juntos: el segundo aviso no vuelve a barrer, pero ve lo del primero.
    await s.escribir('suelto (3).md', (await s.leer('suelto (3).md')).replace('Guardado en VS Code.', 'Otra vez.'));
    assert.deepEqual((await s.pedir(`/api/cambios?desde=${c.version}&revisar=1`)).datos.cambiados, [], 'menos de 0,5 s después no barre');
  } finally { await s.terminar(); }
});

test('G-45.1 sin sondeo, revisar=1 no hace nada distinto: fs.watch ya avisa', async () => {
  const s = await arrancar(ejemplo());
  try {
    const r = await s.pedir('/api/cambios?revisar=1');
    assert.equal(r.estado, 200);
    assert.equal(typeof r.datos.version, 'number');
  } finally { await s.terminar(); }
});

test('G-45.1 con el sondeo, lo que escribe la propia aplicación no cuenta como cambio por fuera', async () => {
  const s = await arrancar(ejemplo(), { sondeo: 200 });
  try {
    const v = (await s.pedir('/api/cambios')).datos.version;
    const r = await s.pedir('/api/recursos/r1', { metodo: 'PATCH', cuerpo: { cuerpo: 'Desde la aplicación.' } });
    assert.equal(r.estado, 200);
    await pausa(700);
    assert.deepEqual((await s.pedir(`/api/cambios?desde=${v}`)).datos.cambiados ?? [], []);
  } finally { await s.terminar(); }
});

test('G-45.1 lo soltado en la carpeta de entrada llega también por el sondeo', async () => {
  const s = await arrancar(ejemplo(), { sondeo: 300, sinAvisos: true });
  try {
    await writeFile(path.join(s.datos, 'entrada', 'Desde el sondeo.md'), '# Hola');
    assert.ok(await hasta(async () => (await s.pedir('/api/recursos')).datos.some((x) => x.titulo === 'Desde el sondeo'), 5000));
  } finally { await s.terminar(); }
});

test('G-45.2 sin TELARANA_ESCUCHAR el servidor solo escucha en 127.0.0.1; con ella, donde se le diga', async () => {
  const s = await arrancar(ejemplo());
  try { assert.equal(s.servidor.address().address, '127.0.0.1'); } finally { await s.terminar(); }
  const t = await arrancar(ejemplo(), { escuchar: '0.0.0.0' });
  try {
    assert.equal(t.servidor.address().address, '0.0.0.0');
    // El control de anfitrión del ADR 0008 sigue: un Host que no es 127.0.0.1 o localhost con ese puerto se rechaza.
    // (fetch no deja cambiar la cabecera Host: se usa http.request).
    const estado = (host) => new Promise((ok, mal) => http.get({ host: '127.0.0.1', port: t.puerto, path: '/api/recursos', headers: { Host: host } }, (r) => { r.resume(); ok(r.statusCode); }).on('error', mal));
    assert.equal(await estado(`192.168.1.10:${t.puerto}`), 403);
    assert.equal(await estado(`127.0.0.1:${t.puerto}`), 200);
  } finally { await t.terminar(); }
});

test('G-45.3 con TELARANA_EXIGIR_DATOS no arranca sobre una carpeta sin recursos/ y no la crea', async () => {
  const vacia = await mkdtemp(path.join(os.tmpdir(), 'telarana-vacia-'));
  try {
    await assert.rejects(iniciar({ datos: vacia, puerto: 0, exigirDatos: true }), (e) => e.code === 'ESINDATOS' && e.message.includes('no tiene recursos/'));
    assert.equal(await existe(path.join(vacia, 'recursos')), false, 'no creó recursos/');
    assert.equal(await existe(path.join(vacia, ARCHIVO)), false, 'no dejó el cerrojo');
  } finally { await rm(vacia, { recursive: true, force: true }); }
});

test('G-45.4 un segundo servidor sobre la misma carpeta no arranca mientras el primero viva', async () => {
  const s = await arrancar(ejemplo());
  try {
    const cerrojo = JSON.parse(await readFile(path.join(s.datos, ARCHIVO), 'utf8'));
    assert.equal(cerrojo.pid, process.pid);
    // Otro proceso del mismo equipo que sigue vivo: el de este mismo Node no sirve (sería «yo mismo»), así que se
    // anota el del proceso padre, que está vivo seguro.
    await writeFile(path.join(s.datos, ARCHIVO), JSON.stringify({ ...cerrojo, pid: process.ppid }));
    await assert.rejects(tomarCerrojo(s.datos), (e) => e.code === 'ELOCKED' && e.message.includes(String(process.ppid)));
  } finally { await s.terminar(); }
});

test('G-45.4 al cerrar se suelta el cerrojo y se puede volver a arrancar enseguida', async () => {
  const s = await arrancar(ejemplo());
  try {
    await s.reiniciar();
    assert.equal(await existe(path.join(s.datos, ARCHIVO)), true);
  } finally { await s.terminar(); }
  assert.equal(await existe(path.join(s.datos, ARCHIVO)), false);
});

test('G-45.4 un cerrojo abandonado se reemplaza: proceso muerto en este equipo, o contador quieto en otro', async () => {
  const datos = await carpetaDePrueba(ejemplo());
  const ruta = path.join(datos, ARCHIVO);
  try {
    await writeFile(ruta, JSON.stringify({ pid: 2 ** 22 + 12345, equipo: os.hostname(), desde: 'ayer', latidos: 3 }));
    let c = await tomarCerrojo(datos, { latido: 100 });
    await c.soltar();
    await writeFile(ruta, JSON.stringify({ pid: 1, equipo: 'otro-equipo', desde: 'ayer', latidos: 3 }));
    const antes = Date.now();
    c = await tomarCerrojo(datos, { latido: 100 });
    assert.ok(Date.now() - antes >= 150, 'esperó un latido y medio antes de darlo por muerto');
    await c.soltar();
    assert.equal(await existe(ruta), false);
  } finally { await rm(datos, { recursive: true, force: true }); }
});

test('G-45.4 el cerrojo de otro equipo cuyo contador sube se respeta', async () => {
  const datos = await carpetaDePrueba(ejemplo());
  const ruta = path.join(datos, ARCHIVO);
  let latidos = 0;
  await writeFile(ruta, JSON.stringify({ pid: 1, equipo: 'contenedor', desde: 'hoy', latidos: 0 }));
  // Como el servidor de verdad: escribe aparte y renombra, para que nunca se lea a medias.
  const otro = setInterval(() => writeFile(`${ruta}.otro`, JSON.stringify({ pid: 1, equipo: 'contenedor', desde: 'hoy', latidos: ++latidos })).then(() => rename(`${ruta}.otro`, ruta)).catch(() => {}), 50);
  try {
    await pausa(60);
    await assert.rejects(tomarCerrojo(datos, { latido: 100 }), (e) => e.code === 'ELOCKED' && e.message.includes('contenedor'));
  } finally { clearInterval(otro); await pausa(60); await rm(datos, { recursive: true, force: true }); }
});

test('G-45.4 el servidor renueva su cerrojo: otro equipo lo ve vivo', async () => {
  const s = await arrancar(ejemplo(), { latido: 100 });
  try {
    const ruta = path.join(s.datos, ARCHIVO);
    const a = JSON.parse(await readFile(ruta, 'utf8'));
    await pausa(350);
    const b = JSON.parse(await readFile(ruta, 'utf8'));
    assert.ok(b.latidos > a.latidos, `el contador subió de ${a.latidos} a ${b.latidos}`);
  } finally { await s.terminar(); }
});

// ---------- El compose, revisado como texto (sin dependencias para leer YAML) ----------

async function servicios() {
  const texto = await readFile(path.join(RAIZ, 'docker-compose.yml'), 'utf8');
  const bloque = texto.split(/^services:\s*$/m)[1].split(/^\S/m)[0];
  const lista = {};
  let actual = null;
  for (const linea of bloque.split(/\r?\n/)) {
    const nombre = linea.match(/^ {2}([\w-]+):\s*$/);
    if (nombre) { actual = lista[nombre[1]] = []; continue; }
    if (actual) actual.push(linea);
  }
  return Object.fromEntries(Object.entries(lista).map(([n, l]) => [n, l.join('\n')]));
}

test('G-45.2 el compose publica todos los puertos solo en 127.0.0.1', async () => {
  const todos = await servicios();
  assert.ok(Object.keys(todos).length >= 3, 'telarana-mio, telarana-ejemplo y ollama');
  for (const [nombre, texto] of Object.entries(todos)) {
    for (const p of texto.matchAll(/^\s*-\s*"([^"]+)"\s*$/gm)) {
      if (!/^\d+:\d+$|^[\d.]+:\d+:\d+$/.test(p[1])) continue; // no es un puerto
      assert.match(p[1], /^127\.0\.0\.1:\d+:\d+$/, `${nombre} publica ${p[1]}`);
    }
  }
});

test('G-45.2 cada servidor de Telaraña usa el mismo puerto adentro y afuera, y monta su carpeta sin crearla', async () => {
  const todos = await servicios();
  const telarana = Object.entries(todos).filter(([n]) => n.startsWith('telarana-'));
  assert.deepEqual(telarana.map(([n]) => n).sort(), ['telarana-ejemplo', 'telarana-mio']);
  const usados = new Set();
  for (const [nombre, texto] of telarana) {
    const puerto = texto.match(/TELARANA_PUERTO:\s*"(\d+)"/)?.[1];
    const publicado = texto.match(/"127\.0\.0\.1:(\d+):(\d+)"/);
    assert.ok(puerto && publicado, `${nombre} declara su puerto`);
    assert.equal(publicado[1], puerto, `${nombre}: el puerto de afuera es el de TELARANA_PUERTO (si no, el control de anfitrión responde 403)`);
    assert.equal(publicado[2], puerto, `${nombre}: el puerto de adentro es el de TELARANA_PUERTO`);
    assert.ok(!usados.has(puerto), `${nombre} repite el puerto ${puerto}`);
    usados.add(puerto);
    assert.match(texto, /type:\s*bind/, `${nombre} monta una carpeta del equipo`);
    assert.match(texto, /create_host_path:\s*false/, `${nombre} no crea la carpeta si la ruta está mal`);
    assert.match(texto, /target:\s*\/datos/, `${nombre} la monta en /datos`);
  }
});

test('G-55 en Docker solo tu vault respalda lo que se cambia desde la interfaz, en respaldos/ del equipo y fuera de los datos', async () => {
  const todos = await servicios();
  assert.match(todos['telarana-mio'], /TELARANA_RESPALDOS:\s*\/respaldos/);
  assert.match(todos['telarana-mio'], /source:\s*\.\/respaldos\s+target:\s*\/respaldos/);
  assert.match(todos['telarana-ejemplo'], /TELARANA_RESPALDOS_INTERFAZ:\s*"0"/, 'el vault de ejemplo está en git: no respalda');
  assert.doesNotMatch(await readFile(new URL('../Dockerfile', import.meta.url), 'utf8'), /TELARANA_RESPALDOS/, 'la imagen no decide dónde van los respaldos');
});
