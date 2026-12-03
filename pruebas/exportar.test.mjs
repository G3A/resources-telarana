// G-40 · Exportar una decisión o un ADR. Sobre carpetas temporales, nunca sobre datos/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverTexto } from '../web/exportar.js';
import { arrancar, ejemplo } from './ayuda.mjs';

const post = (s, ruta, cuerpo) => s.pedir(ruta, { metodo: 'POST', cuerpo });

test('G-40.1 la decisión se descarga como Markdown con notas, futuros, lo elegido y lo descartado', async () => {
  const s = await arrancar(ejemplo());
  try {
    const d = (await post(s, '/api/recursos', { tipo: 'decision', titulo: 'Base de datos del proyecto', clase: 'tecnica', padres: ['tema-a'],
      cuerpo: 'Contexto de la decisión.\n\n![[r1|Guía del modelo C4]]\n\nVer también [[r2|Puertos]].' })).datos;
    const o1 = (await post(s, '/api/recursos', { tipo: 'opcion', titulo: 'PostgreSQL', decision: d.id })).datos;
    const o2 = (await post(s, '/api/recursos', { tipo: 'opcion', titulo: 'MongoDB', decision: d.id })).datos;
    const c1 = (await post(s, '/api/recursos', { tipo: 'consecuencia', titulo: 'Esquema estricto', desde: o1.id, condicion: 'si hay transacciones' })).datos;
    await post(s, '/api/relaciones', { de: o1.id, tipo: 'evidencia', a: 'r1', sentido: 'a_favor' });
    await s.pedir(`/api/recursos/${o1.id}`, { metodo: 'PATCH', cuerpo: { metacampos: { Riesgo: 'Bajo' } } });
    await post(s, '/api/futuros/descartar', { etapa: o2.id, motivo: 'Sin transacciones' });
    await post(s, '/api/futuros/elegir', { decision: d.id, camino: [o1.id, c1.id], motivo: 'Lo conoce el equipo' });

    const r = await fetch(`${s.url}/api/exportar/${d.id}`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /^text\/markdown/);
    assert.match(r.headers.get('content-disposition'), /attachment; filename="Base de datos del proyecto\.md"/);
    const md = await r.text();
    assert.match(md, /^# Base de datos del proyecto\n/);
    assert.match(md, /\*\*Tema:\*\* Arquitectura/);
    assert.match(md, /Contexto de la decisión\./);
    assert.match(md, /> \*\*Incrustado de «Guía del modelo C4»\*\*\n>\n> Mi nota sobre C4\./, 'la incrustación queda como texto');
    assert.match(md, /Ver también Puertos y adaptadores\./, 'el link queda como el título actual');
    assert.match(md, /\*\*Elegido:\*\* PostgreSQL → Esquema estricto/);
    assert.match(md, /\*\*Por qué:\*\* Lo conoce el equipo/);
    assert.match(md, /- MongoDB — Sin transacciones/, 'lo descartado al elegir');
    assert.match(md, /1\. PostgreSQL → \[si hay transacciones\] Esquema estricto — \*\*Elegido\*\*/);
    assert.match(md, /2\. MongoDB — \*\*Descartado\*\* \(Sin transacciones\)/);
    assert.match(md, /### PostgreSQL · opción\n\n\*\*Valoración:\*\* Riesgo: Bajo/);
    assert.match(md, /\*\*Evidencia a favor:\*\* Guía del modelo C4 \(https:\/\/c4model\.com\/\)/);
    assert.doesNotMatch(md, /\[\[|\n{3,}/, 'sin referencias sin resolver ni líneas vacías de más');

    assert.equal((await fetch(`${s.url}/api/exportar/r1`)).status, 404, 'solo decisiones');
  } finally { await s.terminar(); }
});

test('G-40 las incrustaciones se resuelven por sección, y las rotas, circulares e imágenes quedan avisadas', () => {
  const recursos = [
    { id: 'a', tipo: 'nota', titulo: 'A', cuerpo: '# Uno\nTexto uno.\n# Dos\nTexto dos.' },
    { id: 'b', tipo: 'nota', titulo: 'B', cuerpo: 'B incrusta ![[c]]' },
    { id: 'c', tipo: 'nota', titulo: 'C', cuerpo: 'C incrusta ![[b]]' },
    { id: 'i', tipo: 'imagen', titulo: 'Diagrama', archivo: 'imagenes/x.png', cuerpo: '' },
  ];
  assert.match(resolverTexto('![[a#Dos]]', recursos), /Incrustado de «A» › Dos\*\*\n>\n> # Dos\n> Texto dos\./);
  assert.doesNotMatch(resolverTexto('![[a#Dos]]', recursos), /Texto uno/);
  assert.match(resolverTexto('![[no-existe|Nada]]', recursos), /\*\[Incrustación rota: Nada\]\*/);
  assert.match(resolverTexto('![[b]]', recursos, ['b']), /Incrustación circular: B/);
  assert.match(resolverTexto('![[b]]', recursos), /Incrustación circular: B/, 'b → c → b se corta');
  assert.match(resolverTexto('![[i]]', recursos), /\*\[Imagen: Diagrama\]\*/);
  assert.equal(resolverTexto('[[a|Otro nombre]] y [[nada|Sin destino]]', recursos), 'A y Sin destino');
});
