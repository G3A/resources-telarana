// G-02 · El vault de ejemplo se genera entero con la API del servidor. Si un cambio en el servidor rechaza alguna
// llamada de ejemplos/crear-ejemplo.mjs, esta prueba falla con el mensaje del rechazo. Escribe siempre en una carpeta
// temporal: nunca en ejemplos/ (el vault vivo, D-06) ni en datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, readdir, writeFile, access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iniciar } from '../servidor.mjs';
import { incrustacionesDe, crearResolutor, extraerParte } from '../web/markdown.js';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCRIPT = path.join(RAIZ, 'ejemplos', 'crear-ejemplo.mjs');
const RECURSOS_ESPERADOS = 124; // cambia solo si cambia crear-ejemplo.mjs

// crear-ejemplo.mjs levanta el servidor, que hace su respaldo automático (G-55): va a una carpeta temporal.
const RESPALDOS = path.join(os.tmpdir(), `telarana-ejemplo-respaldos-${process.pid}`);
test.after(() => rm(RESPALDOS, { recursive: true, force: true }));
function ejecutar(...args) {
  return new Promise((resolver) => {
    const env = { ...process.env, TELARANA_RESPALDOS: RESPALDOS };
    execFile(process.execPath, [SCRIPT, ...args], { cwd: RAIZ, timeout: 120_000, env }, (error, stdout, stderr) => resolver({ error, stdout, stderr }));
  });
}

test('el vault de ejemplo se genera completo y coherente en una carpeta temporal (G-02)', { timeout: 180_000 }, async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-ejemplo-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const destino = path.join(base, 'vault');

  // Criterio 3: si el script falla, el mensaje de la prueba trae lo que dijo (el rechazo del servidor incluido).
  const { error, stdout, stderr } = await ejecutar(destino);
  assert.equal(error, null, `crear-ejemplo.mjs falló:\n${stderr || error?.message}`);
  assert.match(stdout, new RegExp(`Listo: ${RECURSOS_ESPERADOS} recursos`), stdout);

  // Se revisa con el mismo servidor que usa la aplicación, como lo vería la interfaz.
  const srv = await iniciar({ datos: destino, puerto: 0, respaldo: { base: path.join(base, 'respaldos') } });
  t.after(() => srv.cerrar());
  const pedir = async (ruta) => (await fetch(srv.url + ruta)).json();
  const resumenes = await pedir('/api/recursos');
  assert.equal(resumenes.length, RECURSOS_ESPERADOS);
  const recursos = await Promise.all(resumenes.map((r) => pedir(`/api/recursos/${encodeURIComponent(r.id)}`)));
  const porId = new Map(recursos.map((r) => [r.id, r]));

  // Criterio 2a: cada ADR es una decisión con su camino elegido, dentro del tema de ADR.
  const temaAdr = recursos.find((r) => r.tipo === 'tema' && r.titulo === 'ADR · Decisiones de arquitectura');
  assert.ok(temaAdr, 'falta el tema «ADR · Decisiones de arquitectura»');
  const adrs = recursos.filter((r) => /^ADR \d{4} · /.test(r.titulo));
  assert.deepEqual(adrs.map((r) => r.titulo.slice(0, 8)).sort(), ['ADR 0001', 'ADR 0002', 'ADR 0003', 'ADR 0008', 'ADR 0012']);
  for (const adr of adrs) {
    assert.equal(adr.tipo, 'decision', `${adr.titulo} debería ser una decisión`);
    assert.ok(adr.elegido?.camino?.length, `${adr.titulo} no tiene un camino elegido`);
    assert.ok(adr.padres.includes(temaAdr.id), `${adr.titulo} no está en el tema de ADR`);
    for (const seccion of ['Contexto', 'Decisión', 'Consecuencias']) {
      assert.notEqual(extraerParte(adr.cuerpo, { seccion }), null, `${adr.titulo} no tiene la sección «${seccion}»`);
    }
  }

  // Criterio 2b: ninguna incrustación queda rota. Cada destino existe, sin ambigüedad, y la sección o el bloque pedidos están.
  const resolver = crearResolutor(recursos);
  let revisadas = 0;
  for (const r of recursos) {
    for (const ref of incrustacionesDe(r.cuerpo)) {
      const donde = `«${r.titulo}» incrusta «${ref.destino}${ref.seccion ? `#${ref.seccion}` : ''}${ref.bloque ? `#^${ref.bloque}` : ''}»`;
      const destinoRef = resolver(ref.destino);
      assert.ok(destinoRef && !destinoRef.ambiguo, `${donde}: el destino no existe o es ambiguo`);
      if (destinoRef.id && (ref.seccion || ref.bloque)) {
        const original = porId.get(destinoRef.id);
        assert.notEqual(extraerParte(original.cuerpo, { seccion: ref.seccion, bloque: ref.bloque }), null, `${donde}: esa parte no existe`);
      }
      if (ref.pagina) assert.equal(porId.get(destinoRef.id)?.tipo, 'pdf', `${donde}: pide una página y no es un PDF`);
      revisadas += 1;
    }
  }
  assert.ok(revisadas >= 20, `se esperaban al menos 20 incrustaciones y hay ${revisadas}`);
});

// ---------- G-12 · El script solo hace demostraciones: nunca escribe sobre el vault vivo ni sobre datos/ ----------

const VIVO = path.join(RAIZ, 'ejemplos', 'proyecto-desde-cero');
const existe = (p) => access(p).then(() => true, () => false);

test('el script se niega a escribir sobre el vault vivo, datos/ o la raíz, aun con --rehacer (G-12)', async () => {
  const antes = await readdir(path.join(VIVO, 'recursos')).catch(() => null);
  const casos = [
    [VIVO, 'vault vivo'], [VIVO, '--rehacer'], [path.join(VIVO, 'recursos'), '--rehacer'],
    [path.join(RAIZ, 'datos'), '--rehacer'], [RAIZ, '--rehacer'],
  ];
  for (const [carpeta, opcion] of casos) {
    const { error, stderr } = await ejecutar(carpeta, ...(opcion.startsWith('--') ? [opcion] : []));
    assert.ok(error, `debió negarse con ${carpeta} ${opcion}`);
    assert.match(stderr, /No se crea la demostración/, stderr);
  }
  assert.match((await ejecutar(VIVO)).stderr, /vault vivo/);
  assert.match((await ejecutar(path.join(RAIZ, 'datos'))).stderr, /datos reales/);
  if (antes) assert.deepEqual(await readdir(path.join(VIVO, 'recursos')), antes, 'el vault vivo cambió');
});

test('una carpeta con archivos solo se borra con --rehacer y si es una demostración (G-12)', async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-ejemplo-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const ajena = path.join(base, 'ajena');
  await mkdir(ajena);
  await writeFile(path.join(ajena, 'importante.txt'), 'no borrar');

  const sinRehacer = await ejecutar(ajena);
  assert.ok(sinRehacer.error);
  assert.match(sinRehacer.stderr, /ya tiene archivos/);
  const conRehacer = await ejecutar(ajena, '--rehacer');
  assert.ok(conRehacer.error);
  assert.match(conRehacer.stderr, /no es una demostración/);
  assert.ok(await existe(path.join(ajena, 'importante.txt')), 'borró una carpeta que no era una demostración');
  assert.match((await ejecutar('--rehacer')).stderr, /necesita la carpeta/);
});

test('--rehacer vuelve a crear una demostración anterior (G-12)', { timeout: 180_000 }, async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-ejemplo-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const demo = path.join(base, 'demo');
  await mkdir(demo);
  await writeFile(path.join(demo, '.demo-telarana'), 'demostración anterior');
  await writeFile(path.join(demo, 'sobrante.txt'), 'de la corrida anterior');

  const { error, stdout, stderr } = await ejecutar(demo, '--rehacer');
  assert.equal(error, null, stderr);
  assert.match(stdout, new RegExp(`Listo: ${RECURSOS_ESPERADOS} recursos`));
  assert.ok(await existe(path.join(demo, '.demo-telarana')), 'la demostración nueva no lleva su marca');
  assert.ok(!(await existe(path.join(demo, 'sobrante.txt'))), 'no se borró lo anterior');
});
