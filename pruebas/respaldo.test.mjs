// G-04 · Respaldo automático antes de un script que escribe. Todo en carpetas temporales:
// TELARANA_DATOS apunta a los datos de prueba y TELARANA_RESPALDOS a una carpeta de respaldos de prueba.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carpetaDePrueba, md, PNG } from './ayuda.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function correr(script, args, env) {
  return new Promise((resolver) => {
    execFile(process.execPath, [path.join(RAIZ, script), ...args], { cwd: RAIZ, env: { ...process.env, ...env } },
      (error, stdout, stderr) => resolver({ codigo: error ? error.code ?? 1 : 0, stdout, stderr }));
  });
}

const origen = (id, fecha) => ({ mensaje_id: id, fecha });
const duplicados = () => ({
  'viejo.md': md({ id: 'teams-1-1', tipo: 'link', titulo: 'a.example/guia', url: 'https://a.example/guia', padres: [], metacampos: {} }, '', origen('1', '2026-01-01T10:00:00Z')),
  'nuevo.md': md({ id: 'teams-2-1', tipo: 'link', titulo: 'La guía', url: 'https://a.example/guia', padres: [], metacampos: {} }, 'Releer', origen('2', '2026-02-01T10:00:00Z')),
  'suelto.md': md({ id: 'teams-3-1', tipo: 'texto', titulo: 'Pruebas unitarias con JUnit', padres: [], metacampos: {} }, '', origen('3', '2026-03-01T10:00:00Z')),
});

async function preparar(t) {
  const datos = await carpetaDePrueba(duplicados(), { 'imagenes/aaaa.png': PNG });
  const respaldos = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-'));
  t.after(() => Promise.all([rm(datos, { recursive: true, force: true }), rm(respaldos, { recursive: true, force: true })]));
  const leerTodo = async () => Object.fromEntries(await Promise.all((await readdir(path.join(datos, 'recursos'))).map(async (f) => [f, await readFile(path.join(datos, 'recursos', f), 'utf8')])));
  return { datos, respaldos, leerTodo, env: { TELARANA_DATOS: datos, TELARANA_RESPALDOS: respaldos } };
}

test('unir.mjs --aplicar respalda recursos e imágenes antes de escribir (G-04.1)', async (t) => {
  const { respaldos, leerTodo, env } = await preparar(t);
  const antes = await leerTodo();
  const r = await correr('unir.mjs', ['--aplicar'], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stdout, /Respaldo: /);
  const [carpeta] = await readdir(respaldos);
  assert.match(carpeta, /^unir-\d{8}-\d{6}$/);
  const copia = path.join(respaldos, carpeta);
  for (const [archivo, texto] of Object.entries(antes)) assert.equal(await readFile(path.join(copia, 'recursos', archivo), 'utf8'), texto, `${archivo} no quedó igual que antes de escribir`);
  assert.deepEqual(await readFile(path.join(copia, 'imagenes', 'aaaa.png')), PNG);
  assert.match(await readFile(path.join(copia, 'LEEME.txt'), 'utf8'), /Respaldo hecho por unir/);
  assert.notDeepEqual(await leerTodo(), antes, 'unir no escribió después del respaldo');
});

test('clasificar.mjs --aplicar respalda antes de escribir; sin --aplicar no respalda (G-04.1)', async (t) => {
  const { respaldos, env } = await preparar(t);
  assert.equal((await correr('clasificar.mjs', [], env)).codigo, 0);
  assert.deepEqual(await readdir(respaldos), [], 'una simulación no debe respaldar');
  const r = await correr('clasificar.mjs', ['--aplicar'], env);
  assert.equal(r.codigo, 0, r.stderr);
  const carpetas = await readdir(respaldos);
  assert.equal(carpetas.length, 1);
  assert.match(carpetas[0], /^clasificar-/);
  assert.ok((await readdir(path.join(respaldos, carpetas[0], 'recursos'))).includes('suelto.md'));
});

test('si el respaldo falla, el script se detiene sin escribir nada (G-04.2)', async (t) => {
  const { datos, respaldos, leerTodo, env } = await preparar(t);
  const noEsCarpeta = path.join(respaldos, 'soy-un-archivo');
  await writeFile(noEsCarpeta, 'no se puede crear una carpeta aquí dentro');
  const antes = await leerTodo();
  const r = await correr('unir.mjs', ['--aplicar'], { ...env, TELARANA_RESPALDOS: noEsCarpeta });
  assert.notEqual(r.codigo, 0);
  assert.match(r.stderr, /No se pudo hacer el respaldo.*No se escribió nada/s);
  assert.deepEqual(await leerTodo(), antes);
  assert.deepEqual(await readdir(datos), ['imagenes', 'recursos'], 'no debió crear la papelera');
});

test('con más de 10 respaldos de un script avisa cuánto ocupan y no borra ninguno (G-04.3)', async (t) => {
  const { respaldos, env } = await preparar(t);
  for (let i = 0; i < 11; i++) {
    const viejo = path.join(respaldos, `unir-202601${String(i + 10).padStart(2, '0')}-120000`);
    await mkdir(viejo);
    await writeFile(path.join(viejo, 'x.md'), 'respaldo viejo');
  }
  await mkdir(path.join(respaldos, 'clasificar-20260101-120000')); // de otro script: no cuenta
  const r = await correr('unir.mjs', ['--aplicar'], env);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stderr, /hay 12 respaldos de unir .* MB\)\. No se borra ninguno/);
  assert.equal((await readdir(respaldos)).length, 13);
});
