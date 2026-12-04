// G-47 · El arnés del agente, cargado desde el vault de ejemplo (ADR 0030). Lo corren dos hooks de Claude Code,
// declarados en .claude/settings.local.json (fuera de git, por decisión del usuario):
//
//   node arnes.mjs          SessionStart: entrega como contexto los componentes vigentes de «Arnés base» y el título y
//                           «Cuándo aplica» de cada lección vigente de «Biblioteca». Proyecta los componentes «skill» a
//                           .claude/skills/<slug>/SKILL.md (fuera de git), con la marca «generado desde el vault».
//   node arnes.mjs --stop   Stop (en segundo plano): si el código cambió desde la última vez, corre node --test y anota
//                           en .ia/captura/<sesión>.jsonl cuántas pruebas pasan y cuántas fallan. Solo números.
//
// Lee los archivos del vault con leerRecurso, sin el servidor. Nunca bloquea la sesión: un error termina con un aviso en
// stderr y código 0. Para las pruebas, TELARANA_ARNES_VAULT, TELARANA_ARNES_SKILLS, TELARANA_ARNES_CAPTURA y
// TELARANA_ARNES_PRUEBAS (un script que reemplaza a node --test) cambian dónde lee, escribe y qué corre.
import { readdir, readFile, writeFile, mkdir, rm, appendFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { leerRecurso } from './servidor.mjs';
import { plano } from './web/metacampos.js';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
export const MARCA = '<!-- generado desde el vault (08 · Arnés): no editar aquí -->';

export async function leerVault(dir) {
  const carpeta = path.join(dir, 'recursos');
  const lista = [];
  for (const nombre of (await readdir(carpeta)).filter((n) => n.endsWith('.md'))) {
    const { campos, cuerpo } = leerRecurso(await readFile(path.join(carpeta, nombre), 'utf8'));
    if (campos.id) lista.push({ ...campos, padres: Array.isArray(campos.padres) ? campos.padres : [], metacampos: campos.metacampos ?? {}, cuerpo });
  }
  return lista;
}

// Lo que dice una sección «## Título» del cuerpo, hasta la siguiente del mismo nivel.
export function seccion(cuerpo, titulo) {
  const lineas = String(cuerpo ?? '').split(/\r?\n/);
  const i = lineas.findIndex((l) => /^##\s/.test(l) && plano(l.replace(/^##\s+/, '')) === plano(titulo));
  if (i < 0) return '';
  const fin = lineas.findIndex((l, j) => j > i && /^##?\s/.test(l));
  return lineas.slice(i + 1, fin < 0 ? undefined : fin).join('\n').trim();
}

export const slugDe = (titulo) => plano(titulo).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'skill';
const vigente = (r) => plano(r.metacampos?.estado ?? '') === 'vigente';
const esApunte = (r) => r.tipo === 'nota' || r.tipo === 'texto';

// Del vault, lo que forma el arnés: los temas «Arnés base» y «Biblioteca» que cuelgan de un tema «… · Arnés».
export function arnesDe(lista) {
  const temas = lista.filter((r) => r.tipo === 'tema');
  const raices = new Set(temas.filter((t) => /(^|·\s*)arnes$/.test(plano(t.titulo))).map((t) => t.id));
  const hijo = (nombre) => temas.find((t) => plano(t.titulo) === nombre && t.padres.some((p) => raices.has(p)));
  const base = hijo('arnes base');
  const biblioteca = hijo('biblioteca');
  const de = (tema) => (tema ? lista.filter((r) => esApunte(r) && r.padres.includes(tema.id) && vigente(r)) : []);
  const porTitulo = (a, b) => a.titulo.localeCompare(b.titulo, 'es');
  const componentes = de(base).sort(porTitulo).map((r) => ({ id: r.id, titulo: r.titulo, componente: r.metacampos.componente ?? null, cuerpo: r.cuerpo.trim() }));
  const lecciones = de(biblioteca).sort(porTitulo).map((r) => ({ id: r.id, titulo: r.titulo, cuando: seccion(r.cuerpo, 'Cuándo aplica') }));
  return { encontrado: Boolean(base), componentes, lecciones, skills: componentes.filter((c) => plano(c.componente ?? '') === 'skill') };
}

// El texto que recibe el agente al empezar. Las skills van solo nombradas: su texto lo carga Claude Code cuando aplican.
export function contextoDe(arnes) {
  if (!arnes.encontrado) return 'Arnés de Telaraña: el vault de ejemplo no tiene el tema «08 · Arnés / Arnés base» (ADR 0030).';
  const partes = [
    '# Arnés de Telaraña (ADR 0030)',
    'Sale del vault de ejemplo, tema «08 · Arnés». No se edita aquí ni en el vault por cuenta propia: «Arnés base» solo cambia por una decisión elegida en Futuros. Se escribe en el vault por la API del servidor del 4174.',
    '',
    '## Arnés base',
  ];
  for (const c of arnes.componentes.filter((x) => !arnes.skills.includes(x))) partes.push('', `### ${c.titulo}${c.componente ? ` (${c.componente})` : ''}`, c.cuerpo);
  if (arnes.skills.length) partes.push('', `Skills del arnés, en .claude/skills/: ${arnes.skills.map((s) => slugDe(s.titulo)).join(', ')}.`);
  partes.push('', '## Lecciones vigentes (Biblioteca)');
  if (!arnes.lecciones.length) partes.push('Ninguna vigente todavía: una lección pasa a vigente cuando una corrida la respalda como evidencia a favor.');
  for (const l of arnes.lecciones) partes.push(`- **${l.titulo}.** Cuándo aplica: ${l.cuando.replace(/\s+/g, ' ') || '(sin decir)'}`);
  return partes.join('\n');
}

// Escribe cada skill y borra las que generó antes y ya no están vigentes. Una carpeta sin la marca no es suya: no la toca.
export async function proyectarSkills(dir, skills) {
  await mkdir(dir, { recursive: true });
  const escritas = [];
  for (const s of skills) {
    const slug = slugDe(s.titulo);
    const primera = (s.cuerpo.split(/\r?\n/).find((l) => l.trim()) ?? s.titulo).replace(/^#+\s*/, '').trim();
    const texto = ['---', `name: ${slug}`, `description: ${JSON.stringify(primera.slice(0, 300))}`, '---', MARCA, '', s.cuerpo, ''].join('\n');
    await mkdir(path.join(dir, slug), { recursive: true });
    await writeFile(path.join(dir, slug, 'SKILL.md'), texto, 'utf8');
    escritas.push(slug);
  }
  for (const nombre of await readdir(dir)) {
    if (escritas.includes(nombre)) continue;
    let texto = '';
    try { texto = await readFile(path.join(dir, nombre, 'SKILL.md'), 'utf8'); } catch { continue; }
    if (texto.includes(MARCA)) await rm(path.join(dir, nombre), { recursive: true, force: true });
  }
  return escritas;
}

// Una firma del estado del código: si no cambió desde el último Stop, no se vuelven a correr las pruebas.
export function firmaDelArbol(raiz) {
  const git = (...a) => { try { return execFileSync('git', a, { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); } catch { return ''; } };
  const h = createHash('sha256').update(git('rev-parse', 'HEAD')).update(git('diff', 'HEAD', '--binary'));
  for (const nombre of git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean)) {
    h.update(nombre);
    try { h.update(readFileSync(path.join(raiz, nombre))); } catch { /* se borró entre medio */ }
  }
  return h.digest('hex');
}

export function resultadoDePruebas(salida) {
  const n = (k) => { const m = String(salida).match(new RegExp(`^# ${k} (\\d+)`, 'm')); return m ? Number(m[1]) : null; };
  return { pasan: n('pass'), fallan: n('fail') };
}

const leerEntrada = () => { try { return JSON.parse(readFileSync(0, 'utf8')); } catch { return {}; } };
const sesionValida = (s) => (typeof s === 'string' && /^[\w-]{8,80}$/.test(s) ? s : null);
const capturaDe = (sesion) => path.join(process.env.TELARANA_ARNES_CAPTURA || path.join(RAIZ, '.ia', 'captura'), `${sesion}.jsonl`);
async function anotar(sesion, registro) {
  if (!sesion) return;
  await mkdir(path.dirname(capturaDe(sesion)), { recursive: true });
  await appendFile(capturaDe(sesion), `${JSON.stringify({ momento: new Date().toISOString(), ...registro })}\n`, 'utf8');
}

async function alEmpezar(entrada) {
  const arnes = arnesDe(await leerVault(process.env.TELARANA_ARNES_VAULT || path.join(RAIZ, 'ejemplos', 'proyecto-desde-cero')));
  const skills = await proyectarSkills(process.env.TELARANA_ARNES_SKILLS || path.join(RAIZ, '.claude', 'skills'), arnes.skills);
  await anotar(sesionValida(entrada.session_id), { evento: 'Arnes', componentes: arnes.componentes.length, lecciones: arnes.lecciones.length, skills: skills.length });
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: contextoDe(arnes) } }));
}

async function alTerminarTurno(entrada) {
  const sesion = sesionValida(entrada.session_id);
  if (!sesion) return;
  const firma = firmaDelArbol(RAIZ);
  let anterior = null;
  try {
    for (const l of (await readFile(capturaDe(sesion), 'utf8')).split('\n')) { try { const e = JSON.parse(l); if (e.evento === 'Stop' && e.firma) anterior = e.firma; } catch { /* otra línea */ } }
  } catch { /* sin captura todavía */ }
  if (anterior === firma) return; // nada cambió desde la última corrida de las pruebas
  const guion = process.env.TELARANA_ARNES_PRUEBAS;
  const r = spawnSync(process.execPath, guion ? [guion] : ['--test', '--test-reporter=tap'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 280_000 });
  await anotar(sesion, { evento: 'Stop', pruebas: resultadoDePruebas(`${r.stdout}\n${r.stderr}`), firma });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const entrada = leerEntrada();
  (process.argv.includes('--stop') ? alTerminarTurno(entrada) : alEmpezar(entrada))
    .catch((e) => { process.stderr.write(`arnes.mjs: ${e.message}\n`); })
    .finally(() => { process.exitCode = 0; });
}
