// G-43 · Salud del vault: cada regla de salud.mjs con un caso que la cumple y otro que no, el script sobre una carpeta
// temporal y el vault de ejemplo, que tiene que salir sano. Solo lee ejemplos/; escribe únicamente en carpetas temporales.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saludDe, leerCarpeta, informe, REGLAS } from '../salud.mjs';
import { carpetaDePrueba, md } from './ayuda.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const reglas = (resultado) => resultado.hallazgos.map((h) => h.regla).sort();

// Un vault mínimo y sano: un tema con descripción, un apunte que lo incrusta por sección y lo menciona.
const sano = () => [
  { id: 't1', tipo: 'tema', titulo: 'Proyecto', padres: [], metacampos: {}, cuerpo: 'Qué va aquí.' },
  { id: 'n1', tipo: 'nota', titulo: 'Visión', padres: ['t1'], metacampos: { estado: 'aprobada' }, cuerpo: '## Problema\nAlgo. ^clave' },
  { id: 'n2', tipo: 'nota', titulo: 'Plan', padres: ['t1'], metacampos: { estado: 'en curso' }, revisar: '2026-12-17',
    cuerpo: '![[n1#Problema|Visión]]\n\n![[n1#^clave|Visión]]\n\nVer [[n1|Visión]]. Ver «Visión».', relaciones: [{ tipo: 'implementa', a: 'n1' }] },
];

test('un vault sano no tiene hallazgos (G-43)', () => {
  const r = saludDe(sano());
  assert.deepEqual(r.hallazgos, []);
  assert.equal(r.revisados, 3);
  assert.match(informe(r), /^Sano: 3 recursos revisados/);
});

test('G-43.1 encuentra incrustaciones, links, referencias escritas, temas y relaciones que no llevan a nada', () => {
  const v = sano();
  v[2].cuerpo = [
    '![[no-existe|Otro]]', // destino que no existe
    '![[n1#Sin sección|Visión]]', // sección que no está
    '![[n1#^otro|Visión]]', // bloque que no está
    '![[n1#page=2|Visión]]', // página de algo que no es un PDF
    'Ver [[tampoco|Nada]].', // link roto
    'Ver «Unir sin borrar».', // referencia escrita a un título que no existe
  ].join('\n\n');
  v[2].padres = ['t1', 'tema-borrado'];
  v[2].relaciones = [{ tipo: 'verifica', a: 'tarea-borrada' }];
  const r = saludDe(v);
  assert.deepEqual(reglas(r), ['incrustacionRota', 'incrustacionRota', 'incrustacionRota', 'incrustacionRota', 'mencionRota', 'referenciaSinDestino', 'relacionRota', 'relacionRota']);
  assert.ok(r.hallazgos.every((h) => h.id === 'n2' && h.titulo === 'Plan' && h.detalle));
  assert.ok(r.hallazgos.some((h) => /Sin sección.*no existe en «Visión»/.test(h.detalle)));
  assert.ok(r.hallazgos.some((h) => h.regla === 'referenciaSinDestino' && h.detalle === '«Unir sin borrar»'));
});

test('G-43.1 un título repetido hace ambigua la referencia por título', () => {
  const v = [...sano(), { id: 'n3', tipo: 'nota', titulo: 'Visión', padres: ['t1'], metacampos: {}, cuerpo: 'Otra.' }];
  v[2].cuerpo = '![[Visión]]';
  const r = saludDe(v);
  assert.deepEqual(reglas(r), ['incrustacionRota']);
  assert.match(r.hallazgos[0].detalle, /hay 2 recursos con ese título/);
});

test('G-43.2 marca los valores fuera de su tipo y los casi iguales, la forma menos usada', () => {
  const v = sano();
  v.push(
    { id: 'n3', tipo: 'nota', titulo: 'A', padres: ['t1'], metacampos: { estado: 'cerrada', puntos: '?' }, cuerpo: 'x' },
    { id: 'n4', tipo: 'nota', titulo: 'B', padres: ['t1'], metacampos: { Estado: 'Cerrada' }, cuerpo: 'x' },
    { id: 'n5', tipo: 'nota', titulo: 'C', padres: ['t1'], metacampos: { estado: 'cerrado' }, cuerpo: 'x' },
  );
  // Sin tipos: solo se ven los casi iguales. «cerrada» (2, sin importar mayúsculas) gana a «cerrado» (1).
  const sinTipos = saludDe(v);
  assert.deepEqual(reglas(sinTipos), ['valoresParecidos']);
  assert.equal(sinTipos.hallazgos[0].titulo, 'C');
  assert.match(sinTipos.hallazgos[0].detalle, /«cerrado» \(1\)/);
  // Con tipos: además, lo que no calza con la lista o con el número.
  const tipos = { estado: { tipo: 'lista', valores: ['en curso', 'cerrada', 'aprobada'] }, puntos: { tipo: 'numero' } };
  const conTipos = saludDe(v, { tipos });
  assert.deepEqual(reglas(conTipos), ['fueraDeTipo', 'fueraDeTipo', 'valoresParecidos']);
  assert.ok(conTipos.hallazgos.some((h) => h.regla === 'fueraDeTipo' && h.titulo === 'C' && /cerrado/.test(h.detalle)));
  assert.ok(conTipos.hallazgos.some((h) => h.regla === 'fueraDeTipo' && h.titulo === 'A' && /puntos: «\?» no es un número/.test(h.detalle)));
});

test('G-43.3 marca los temas sin descripción y lo abierto sin fecha de revisión, salvo lo archivado', () => {
  const v = sano();
  v[0].cuerpo = '  \n';
  delete v[2].revisar;
  v.push({ id: 'n3', tipo: 'nota', titulo: 'Tarea', padres: ['t1'], metacampos: { estado: 'Pendiente' }, cuerpo: 'x' });
  v.push({ id: 'n4', tipo: 'nota', titulo: 'Vieja', padres: ['t1'], metacampos: { estado: 'pendiente' }, archivado: '2026-12-01T00:00:00Z', cuerpo: 'x' });
  v.push({ id: 'n5', tipo: 'nota', titulo: 'Hecha', padres: ['t1'], metacampos: { estado: 'hecha' }, cuerpo: 'x' });
  const r = saludDe(v);
  assert.deepEqual(r.hallazgos.map((h) => `${h.regla}:${h.titulo}`).sort(), ['abiertoSinRevision:Plan', 'abiertoSinRevision:Tarea', 'temaSinDescripcion:Proyecto']);
});

test('el script revisa una carpeta, dice qué encontró y sale con 1; sana, sale con 0 (G-43)', { timeout: 30_000 }, async (t) => {
  const correr = (datos) => new Promise((resolver) => {
    execFile(process.execPath, [path.join(RAIZ, 'salud.mjs'), datos], { cwd: RAIZ, timeout: 20_000 }, (error, stdout) => resolver({ codigo: error?.code ?? 0, stdout }));
  });
  const enferma = await carpetaDePrueba({
    'tema.md': md({ id: 't1', tipo: 'tema', titulo: 'Tema', padres: [] }),
    'nota.md': md({ id: 'n1', tipo: 'nota', titulo: 'Nota', padres: ['t1'], metacampos: { estado: 'cerrado' } }, 'Ver [[nada|Nada]].'),
  }, { '_metacampos.json': JSON.stringify({ estado: { tipo: 'lista', valores: ['cerrada'] } }) });
  const sanaDir = await carpetaDePrueba({ 'tema.md': md({ id: 't1', tipo: 'tema', titulo: 'Tema', padres: [] }, 'Qué va aquí.') });
  t.after(() => Promise.all([enferma, sanaDir].map((d) => rm(d, { recursive: true, force: true }))));

  const mal = await correr(enferma);
  assert.equal(mal.codigo, 1, mal.stdout);
  assert.match(mal.stdout, /^3 hallazgos en 2 recursos/);
  for (const regla of ['mencionRota', 'fueraDeTipo', 'temaSinDescripcion']) assert.ok(mal.stdout.includes(REGLAS[regla]), `falta «${regla}» en:\n${mal.stdout}`);
  assert.match(mal.stdout, /- Nota: estado: «cerrado» no está en la lista \(cerrada\)/);

  const bien = await correr(sanaDir);
  assert.equal(bien.codigo, 0, bien.stdout);
  assert.match(bien.stdout, /^Sano: 1 recursos revisados/);
});

test('G-43.4 el vault de ejemplo está sano', async () => {
  const { recursos, tipos } = await leerCarpeta(path.join(RAIZ, 'ejemplos', 'proyecto-desde-cero'));
  assert.ok(recursos.length > 100, `se esperaban más de 100 recursos y hay ${recursos.length}`);
  assert.ok(Object.keys(tipos).includes('estado'), 'el vault de ejemplo debería fijar el tipo de «estado»');
  const r = saludDe(recursos, { tipos });
  assert.equal(r.hallazgos.length, 0, informe(r));
});
