// G-59 · El bibliotecario lee (ADR 0034). Sobre carpetas temporales: nunca toca datos/ ni escribe en el vault de ejemplo.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, stat, rm, mkdtemp } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bibliotecaDe, indiceDe, contextoDe, recursosDeTema, esTemaBibliotecario } from '../bibliotecario.mjs';
import { leerCarpeta } from '../salud.mjs';
import { md, carpetaDePrueba } from './ayuda.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUION = path.join(RAIZ, 'bibliotecario.mjs');

// Un vault pequeño: dos temas (uno anidado), un tema «Bibliotecario» con dos reglas (una archivada), una decisión con
// una opción, algo en la Bandeja y un tema «Salidas» con dos apuntes.
function vault({ conBibliotecario = true } = {}) {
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
  if (conBibliotecario) Object.assign(archivos, {
    'Bibliotecario.md': tema('t-bib', '09 · Bibliotecario', [], 'Las reglas.'),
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
