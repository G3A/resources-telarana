// G-03 · Integración continua (ADR 0033). El reportero de GitHub, corrido de verdad con node --test sobre pruebas
// escritas en una carpeta temporal, y el workflow revisado como texto. Nunca toca datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { anotacion } from '../scripts/reportero-github.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Como URL: en Windows, node --test no carga un reportero dado como ruta absoluta.
const REPORTERO = pathToFileURL(path.join(RAIZ, 'scripts', 'reportero-github.mjs')).href;

async function correr(contenido) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'telarana-ci-'));
  try {
    await writeFile(path.join(dir, 'muestra.test.mjs'), contenido);
    const r = spawnSync(process.execPath, ['--test', `--test-reporter=${REPORTERO}`, '--test-reporter-destination=stdout', 'muestra.test.mjs'],
      { cwd: dir, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
    return { codigo: r.status, salida: r.stdout };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('G-03.2 una prueba que falla sale como «::error» con su nombre, su archivo y su línea, y el código no es 0', async () => {
  const { codigo, salida } = await correr([
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "test('pasa', () => {});",
    "test('suma: 1 + 1, en dos líneas', () => { assert.equal(1 + 1, 3, 'esperaba 3\\ny no 2'); });",
    '',
  ].join('\n'));
  assert.notEqual(codigo, 0);
  const errores = salida.split('\n').filter((l) => l.startsWith('::error'));
  assert.equal(errores.length, 1, salida);
  assert.match(errores[0], /^::error file=muestra\.test\.mjs,line=4,col=\d+,title=suma%3A 1 \+ 1%2C en dos líneas::esperaba 3%0Ay no 2(%0A[^\n]*)?$/);
  assert.doesNotMatch(errores[0].slice(errores[0].indexOf('::', 2)), /\r|\n/, 'el mensaje cabe en una línea');
  assert.match(salida, /::notice title=Pruebas::1 prueba falló/);
  assert.doesNotMatch(salida, /title=pasa/);
});

test('G-03.1 si todo pasa, el reportero no anota nada y el código es 0', async () => {
  const { codigo, salida } = await correr("import test from 'node:test';\ntest('pasa', () => {});\n");
  assert.equal(codigo, 0);
  assert.equal(salida.trim(), '');
});

test('G-03.2 anotacion escapa % y saltos en el mensaje, y deja fuera las suites y lo que no es prueba', () => {
  const raiz = path.resolve('/proyecto');
  const linea = anotacion({ name: 'a', file: path.join(raiz, 'pruebas', 'x.test.mjs'), line: 7, details: { error: { cause: { message: '100%\r\nlisto' } } } }, raiz);
  assert.equal(linea, '::error file=pruebas/x.test.mjs,line=7,title=a::100%25%0D%0Alisto\n');
  assert.equal(anotacion({ name: 'grupo', details: { type: 'suite', error: {} } }), null);
  assert.equal(anotacion(undefined), null);
  assert.equal(anotacion({ name: 'sin archivo', details: {} }), '::error title=sin archivo::La prueba falló.\n');
});

test('G-03.3 el workflow corre node --test con el reportero, en Linux y Windows, sin instalar dependencias', async () => {
  const texto = await readFile(path.join(RAIZ, '.github', 'workflows', 'pruebas.yml'), 'utf8');
  assert.match(texto, /^on:\s*\n\s+push:/m);
  assert.match(texto, /node --test/);
  assert.match(texto, /--test-reporter=\.\/scripts\/reportero-github\.mjs/);
  assert.match(texto, /ubuntu-latest/);
  assert.match(texto, /windows-latest/);
  assert.match(texto, /permissions:\s*\n\s+contents: read/);
  assert.doesNotMatch(texto, /npm (ci|install)|yarn|pnpm/, 'no instala nada: solo Node (ADR 0002)');
  const acciones = [...texto.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1].split('@')[0]);
  assert.deepEqual(acciones.sort(), ['actions/checkout', 'actions/setup-node']);
});
