// G-47 · Cargar el arnés desde el vault y medir cada corrida. arnes.mjs y scripts/metricas-arnes.mjs, sin Claude Code:
// los hooks se simulan pasándoles por la entrada estándar lo que les pasaría Claude Code.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arnesDe, contextoDe, proyectarSkills, leerVault, seccion, slugDe, resultadoDePruebas, MARCA } from '../arnes.mjs';
import { metricasDe, carpetaDeProyecto } from '../scripts/metricas-arnes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temporal = () => mkdtemp(path.join(os.tmpdir(), 'telarana-arnes-'));

const tema = (id, titulo, padres = []) => ({ id, tipo: 'tema', titulo, padres, metacampos: {}, cuerpo: 'Descripción.' });
const apunte = (id, titulo, padres, metacampos, cuerpo = 'Texto.') => ({ id, tipo: 'nota', titulo, padres, metacampos, cuerpo });
const vaultDePrueba = () => [
  tema('a', '08 · Arnés'), tema('b', 'Arnés base', ['a']), tema('c', 'Biblioteca', ['a']), tema('otro', 'Arnés base'),
  apunte('1', 'Nunca contra datos/', ['b'], { componente: 'guarda', estado: 'vigente' }, 'No escribas en datos/.'),
  apunte('2', 'Componente retirado', ['b'], { componente: 'guía', estado: 'pospuesta' }),
  apunte('3', 'Revisar el vault', ['b'], { componente: 'skill', estado: 'Vigente' }, '# Revisa el vault\nCorre salud.mjs.'),
  apunte('4', 'Lección · Usa fetch', ['c'], { alcance: 'invariante', estado: 'vigente' }, '## Cuándo aplica\nAl escribir tildes por la API.\n\n## Lección\nfetch, no curl.'),
  apunte('5', 'Lección · Pospuesta', ['c'], { estado: 'pospuesta' }, '## Cuándo aplica\nNunca.'),
  apunte('6', 'Suelto con el mismo nombre', ['otro'], { estado: 'vigente' }),
];

test('G-47.1 del vault sale solo lo vigente de «Arnés base» y de «Biblioteca» de un tema «… · Arnés»', () => {
  const a = arnesDe(vaultDePrueba());
  assert.equal(a.encontrado, true);
  assert.deepEqual(a.componentes.map((c) => c.titulo), ['Nunca contra datos/', 'Revisar el vault']);
  assert.deepEqual(a.lecciones, [{ id: '4', titulo: 'Lección · Usa fetch', cuando: 'Al escribir tildes por la API.' }]);
  assert.deepEqual(a.skills.map((s) => s.id), ['3']);
  const texto = contextoDe(a);
  assert.match(texto, /### Nunca contra datos\/ \(guarda\)\nNo escribas en datos\//);
  assert.match(texto, /\*\*Lección · Usa fetch\.\*\* Cuándo aplica: Al escribir tildes por la API\./);
  assert.match(texto, /Skills del arnés, en \.claude\/skills\/: revisar-el-vault\./);
  for (const fuera of ['Componente retirado', 'Pospuesta', 'Suelto con el mismo nombre', 'Corre salud.mjs']) assert.ok(!texto.includes(fuera), fuera);
  assert.match(contextoDe(arnesDe([])), /no tiene el tema/);
  assert.match(contextoDe(arnesDe(vaultDePrueba().filter((r) => r.id !== '4'))), /Ninguna vigente todavía/);
});

test('G-47.1 el vault de ejemplo da el arnés base de G-46', async () => {
  const a = arnesDe(await leerVault(path.join(RAIZ, 'ejemplos', 'proyecto-desde-cero')));
  assert.deepEqual(a.componentes.map((c) => c.titulo).sort(), ['Cómo se prueba', 'Definición de «hecho»', 'Markdown propio, sin dependencias', 'Nunca contra datos/']);
  assert.equal(a.lecciones.length, 0, 'las tres lecciones siguen pospuestas hasta tener una corrida');
});

test('G-47 secciones y nombres de skill', () => {
  assert.equal(seccion('## Otra\nx\n## Cuando aplica\nAquí.\nY aquí.\n## Lección\ny', 'Cuándo aplica'), 'Aquí.\nY aquí.');
  assert.equal(seccion('Sin secciones', 'Cuándo aplica'), '');
  assert.equal(slugDe('Revisar «el» vault: ¿ya?'), 'revisar-el-vault-ya');
  assert.deepEqual(resultadoDePruebas('# tests 3\n# pass 2\n# fail 1\n'), { pasan: 2, fallan: 1 });
  assert.deepEqual(resultadoDePruebas('nada'), { pasan: null, fallan: null });
});

test('G-47.2 una skill vigente se proyecta con la marca, y la que dejó de estarlo se borra; lo ajeno no se toca', async () => {
  const dir = await temporal();
  try {
    await mkdir(path.join(dir, 'mia-a-mano'));
    await writeFile(path.join(dir, 'mia-a-mano', 'SKILL.md'), '---\nname: mia-a-mano\n---\nEscrita a mano.');
    const [skill] = arnesDe(vaultDePrueba()).skills;
    assert.deepEqual(await proyectarSkills(dir, [skill]), ['revisar-el-vault']);
    const texto = await readFile(path.join(dir, 'revisar-el-vault', 'SKILL.md'), 'utf8');
    assert.match(texto, /^---\nname: revisar-el-vault\ndescription: "Revisa el vault"\n---\n/);
    assert.ok(texto.includes(MARCA) && texto.includes('Corre salud.mjs.'));
    await proyectarSkills(dir, []);
    assert.deepEqual((await readdir(dir)).sort(), ['mia-a-mano']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// Corre arnes.mjs como lo haría el hook, con la entrada que manda Claude Code.
function hook(args, entrada, env) {
  return spawnSync(process.execPath, [path.join(RAIZ, 'arnes.mjs'), ...args], { input: JSON.stringify(entrada), encoding: 'utf8', env: { ...process.env, ...env } });
}

test('G-47.1 el hook SessionStart entrega el arnés como contexto y anota solo cuántos componentes cargó', async () => {
  const dir = await temporal();
  try {
    const env = { TELARANA_ARNES_SKILLS: path.join(dir, 'skills'), TELARANA_ARNES_CAPTURA: path.join(dir, 'captura') };
    const r = hook([], { session_id: 'sesion-de-prueba-1', hook_event_name: 'SessionStart' }, env);
    assert.equal(r.status, 0);
    const salida = JSON.parse(r.stdout);
    assert.equal(salida.hookSpecificOutput.hookEventName, 'SessionStart');
    assert.match(salida.hookSpecificOutput.additionalContext, /### Definición de «hecho» \(guía\)/);
    const [linea, ...resto] = (await readFile(path.join(dir, 'captura', 'sesion-de-prueba-1.jsonl'), 'utf8')).trim().split('\n');
    assert.equal(resto.length, 0);
    const { momento, ...numeros } = JSON.parse(linea);
    assert.deepEqual(numeros, { evento: 'Arnes', componentes: 4, lecciones: 0, skills: 0 });
    // Un vault que no se puede leer no bloquea la sesión.
    const roto = hook([], { session_id: 'sesion-de-prueba-2' }, { ...env, TELARANA_ARNES_VAULT: path.join(dir, 'no-existe') });
    assert.equal(roto.status, 0);
    assert.match(roto.stderr, /arnes\.mjs:/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('G-47.3 el hook Stop anota cuántas pruebas pasan y fallan, y no las repite si el código no cambió', async () => {
  const dir = await temporal();
  try {
    // Un node --test de mentira: correr la suite de verdad desde dentro de la suite no tendría fin.
    const falso = path.join(dir, 'pruebas-falsas.mjs');
    await writeFile(falso, "console.log('TAP version 13');\nconsole.log('# tests 5');\nconsole.log('# pass 4');\nconsole.log('# fail 1');\n");
    const env = { TELARANA_ARNES_CAPTURA: path.join(dir, 'captura'), TELARANA_ARNES_PRUEBAS: falso };
    assert.equal(hook(['--stop'], { session_id: 'sesion-de-prueba-3', hook_event_name: 'Stop' }, env).status, 0);
    assert.equal(hook(['--stop'], { session_id: 'sesion-de-prueba-3', hook_event_name: 'Stop' }, env).status, 0);
    const lineas = (await readFile(path.join(dir, 'captura', 'sesion-de-prueba-3.jsonl'), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lineas.length, 1, 'la segunda vez el árbol era el mismo');
    assert.deepEqual(lineas[0].pruebas, { pasan: 4, fallan: 1 });
    assert.match(lineas[0].firma, /^[0-9a-f]{64}$/);
    assert.deepEqual(Object.keys(lineas[0]).sort(), ['evento', 'firma', 'momento', 'pruebas']);
    // Sin sesión, o con un id que no parece uno, no escribe nada.
    assert.equal(hook(['--stop'], { session_id: '../../fuera' }, env).status, 0);
    assert.deepEqual(await readdir(path.join(dir, 'captura')), ['sesion-de-prueba-3.jsonl']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// Un transcript mínimo con la forma del de Claude Code.
const usoDe = (id, nombre, input) => ({ type: 'assistant', timestamp: '2026-12-04T10:00:00Z', message: { id: `m-${id}`, usage: { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 20 }, content: [{ type: 'tool_use', id, name: nombre, input }] } });
const resultadoDe = (id, minuto, { error = false, texto = 'ok' } = {}) => ({ type: 'user', timestamp: `2026-12-04T10:${String(minuto).padStart(2, '0')}:00Z`, message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: error, content: texto }] } });

test('G-47.4 los números de una sesión: fallas, permisos, vueltas, minutos hasta el primer verde y tokens', () => {
  const transcript = [
    usoDe('e1', 'Edit', { file_path: 'a.mjs' }), resultadoDe('e1', 1),
    usoDe('e2', 'Edit', { file_path: 'a.mjs' }), resultadoDe('e2', 2), // sin falla entre medio: no es vuelta
    usoDe('t1', 'Bash', { command: 'node --test' }), resultadoDe('t1', 3, { error: true, texto: '# tests 3\n# pass 2\n# fail 1' }),
    usoDe('e3', 'Edit', { file_path: 'a.mjs' }), resultadoDe('e3', 4), // vuelta: después de la falla
    usoDe('e4', 'Write', { file_path: 'b.mjs' }), resultadoDe('e4', 5), // primera edición de b: no es vuelta
    usoDe('t2', 'Bash', { command: 'cd x && node --test 2>&1 | tail' }), resultadoDe('t2', 7, { texto: 'ℹ tests 3\nℹ pass 3\nℹ fail 0' }),
  ];
  transcript.push({ ...transcript[0] }); // el mismo mensaje dos veces (un bloque por contenido) cuenta una sola vez
  const captura = [
    { evento: 'SessionStart', momento: '2026-12-04T10:00:00Z' },
    { evento: 'PreToolUse', momento: '2026-12-04T10:00:30Z' },
    { evento: 'PostToolUseFailure', momento: '2026-12-04T10:03:00Z' },
    { evento: 'PermissionRequest', momento: '2026-12-04T10:04:00Z' },
    { evento: 'Stop', momento: '2026-12-04T10:09:00Z', pruebas: { pasan: 4, fallan: 0 } },
  ];
  assert.deepEqual(metricasDe({ captura, transcript }), { fallas: 1, permisos: 1, vueltas: 1, tokens: 6 * 130, minutos: 7, pruebas_verdes: 4 });
  // Sin la captura, las fallas salen de los resultados con error del transcript, y no hay permisos.
  const sinCaptura = metricasDe({ transcript });
  assert.equal(sinCaptura.fallas, 1);
  assert.equal(sinCaptura.permisos, 0);
  assert.equal(sinCaptura.minutos, 7, 'sin SessionStart, cuenta desde el primer evento del transcript');
  // Sin ninguna corrida verde no hay minutos ni pruebas verdes que inventar.
  assert.deepEqual(metricasDe({ transcript: transcript.slice(0, 6) }), { fallas: 1, permisos: 0, vueltas: 0, tokens: 3 * 130, pruebas_verdes: 2 });
});

test('G-47.4 una corrida de node --test por PowerShell también cuenta (G-57)', () => {
  const transcript = [
    usoDe('p1', 'PowerShell', { command: 'node --test 2>&1 | Select-Object -Last 12' }), resultadoDe('p1', 4, { texto: 'ℹ tests 5\nℹ pass 5\nℹ fail 0' }),
  ];
  assert.deepEqual(metricasDe({ captura: [{ evento: 'SessionStart', momento: '2026-12-04T10:00:00Z' }], transcript }), { fallas: 0, permisos: 0, vueltas: 0, tokens: 130, minutos: 4, pruebas_verdes: 5 });
});

test('G-47.5 a la corrida solo llegan números', () => {
  const m = metricasDe({ transcript: [usoDe('e1', 'Edit', { file_path: 'C:/Users/alguien/secreto.mjs' }), resultadoDe('e1', 1, { texto: 'el texto de un recurso' })] });
  for (const [k, v] of Object.entries(m)) assert.equal(typeof v, 'number', k);
  assert.equal(carpetaDeProyecto('D:\\GitHub_public\\resources-telaraña'), 'D--GitHub-public-resources-telara-a');
});
