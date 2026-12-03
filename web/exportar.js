// Exportar una decisión (o un ADR, que en el vault es una decisión con camino elegido) como Markdown (G-40).
// Sin DOM: lo usa el servidor para la descarga y se prueba con node --test.
// El documento se lee solo, fuera de la aplicación: las incrustaciones se resuelven como texto y los links
// [[...]] quedan como el título al que apuntan.

import { leerIncrustacion, extraerParte, crearResolutor } from './markdown.js';
import { CLASES, SENTIDOS, esEtapa, futurosDe, relacionesValidas } from './futuros.js';

const MAX_PROFUNDIDAD = 4;
const dia = (f) => (typeof f === 'string' ? f.slice(0, 10) : '');

// «recursos»: resúmenes del servidor con su «cuerpo» (en lista o en Map). Devuelve el texto de las notas con las
// incrustaciones reemplazadas por lo incrustado (como cita) y los links por su título.
export function resolverTexto(texto, recursos, camino = []) {
  const porId = recursos instanceof Map ? recursos : new Map(recursos.map((r) => [r.id, r]));
  const resolver = crearResolutor([...porId.values()]);
  const titulo = (id) => porId.get(id)?.titulo || '(sin título)';
  return String(texto ?? '').replace(/(!?)\[\[([^[\]\n]+)\]\]/g, (_, bang, dentro) => {
    const ref = leerIncrustacion(dentro);
    const hallado = resolver(ref.destino);
    if (!bang) return hallado?.id ? titulo(hallado.id) : (ref.alias || ref.destino);
    if (!hallado) return `*[Incrustación rota: ${ref.alias || ref.destino}]*`;
    if (hallado.ambiguo) return `*[Incrustación ambigua: «${ref.destino}» nombra ${hallado.ambiguo} recursos]*`;
    if (hallado.archivo) return `*[${/^archivos\//.test(hallado.archivo) ? 'PDF' : 'Imagen'}: ${hallado.archivo.split('/').pop()}]*`;
    const r = porId.get(hallado.id);
    if (r.archivo) return `*[${r.tipo === 'pdf' ? 'PDF' : 'Imagen'}: ${titulo(r.id)}]*`;
    if (camino.includes(r.id) || camino.length >= MAX_PROFUNDIDAD) return `*[Incrustación circular: ${titulo(r.id)}]*`;
    const parte = extraerParte(r.cuerpo ?? '', ref);
    if (parte === null) return `*[Incrustación rota: «${titulo(r.id)}» ya no tiene esa parte]*`;
    const dentroResuelto = resolverTexto(parte, porId, [...camino, r.id]).trim();
    const donde = ref.seccion ? ` › ${ref.seccion}` : ref.bloque ? ' › un bloque' : '';
    const lineas = [`**Incrustado de «${titulo(r.id)}»${donde}**`, '', ...(dentroResuelto ? dentroResuelto.split(/\r?\n/) : ['(vacío)'])];
    return `\n${lineas.map((l) => (l ? `> ${l}` : '>')).join('\n')}\n`;
  });
}

// El Markdown de una decisión: notas, criterios, elección, futuros con su estado, cada etapa con su valoración y su
// evidencia, e historial de reaperturas. Devuelve null si «id» no es una decisión.
export function exportarDecision(id, recursos, { hoy = new Date().toISOString() } = {}) {
  const porId = recursos instanceof Map ? recursos : new Map(recursos.map((r) => [r.id, r]));
  const d = porId.get(id);
  if (d?.tipo !== 'decision') return null;
  const titulo = (x) => porId.get(x)?.titulo || '(sin título)';
  const notas = (r) => resolverTexto(r.cuerpo ?? '', porId, [r.id]).trim();
  const camino = (ids) => ids.map(titulo).join(' → ');
  const l = [`# ${d.titulo || '(sin título)'}`, '',
    `*Decisión ${(CLASES[d.clase]?.nombre ?? CLASES.libre.nombre).toLowerCase()} · exportada de Telaraña el ${dia(hoy)}*`, ''];
  const temas = (d.padres ?? []).filter((p) => porId.has(p)).map(titulo);
  if (temas.length) l.push(`**Tema:** ${temas.join(', ')}`, '');
  if (notas(d)) l.push('## Notas', '', notas(d), '');
  const criterios = d.criterios ?? [];
  if (criterios.length) l.push('## Criterios', '', ...criterios.map((c) => `- ${c}`), '');

  l.push('## Elección', '');
  if (d.elegido) {
    l.push(`**Elegido:** ${d.elegido.texto || camino(d.elegido.camino)}${dia(d.elegido.fecha) ? ` (el ${dia(d.elegido.fecha)})` : ''}`, '');
    if (d.elegido.motivo) l.push(`**Por qué:** ${d.elegido.motivo}`, '');
    if (d.elegido.descartados?.length) {
      l.push('Al elegir ya se había descartado:', '', ...d.elegido.descartados.map((x) => `- ${x.texto || camino(x.camino)}${x.motivo ? ` — ${x.motivo}` : ''}`), '');
    }
  } else l.push('Todavía no se eligió ningún futuro.', '');

  const { futuros, sueltas, cortado } = futurosDe(id, porId);
  l.push(`## Futuros · ${futuros.length}`, '');
  if (!futuros.length) l.push('Todavía no hay opciones.', '');
  const ESTADOS = { elegido: 'Elegido', descartado: 'Descartado', abierto: 'Abierto' };
  futuros.forEach((f, i) => {
    const pasos = f.etapas.map((e) => `${e.condicion ? `[${e.condicion}] ` : ''}${titulo(e.id)}`).join(' → ');
    l.push(`${i + 1}. ${pasos} — **${ESTADOS[f.estado]}**${f.estado === 'descartado' && f.motivo ? ` (${f.motivo})` : ''}`);
  });
  if (futuros.length) l.push('');
  if (cortado) l.push('*Hay más futuros de los que se listan.*', '');
  if (sueltas.length) l.push(`**Sin conectar:** ${sueltas.map(titulo).join(', ')}`, '');

  const etapas = [...porId.values()].filter((r) => esEtapa(r) && (r.padres ?? []).includes(id))
    .sort((a, b) => Number(b.tipo === 'opcion') - Number(a.tipo === 'opcion') || (a.fecha || '').localeCompare(b.fecha || '') || a.id.localeCompare(b.id));
  if (etapas.length) l.push('## Opciones y consecuencias', '');
  for (const e of etapas) {
    l.push(`### ${e.titulo || '(sin título)'} · ${e.tipo === 'opcion' ? 'opción' : 'consecuencia'}`, '');
    if (e.descartada) l.push(`*Descartada${dia(e.descartada.fecha) ? ` el ${dia(e.descartada.fecha)}` : ''}: ${e.descartada.motivo}*`, '');
    if (notas(e)) l.push(notas(e), '');
    const valores = criterios.filter((c) => e.metacampos?.[c] !== undefined).map((c) => `${c}: ${e.metacampos[c]}`);
    if (valores.length) l.push(`**Valoración:** ${valores.join(' · ')}`, '');
    const relaciones = relacionesValidas(e.relaciones).filter((x) => porId.has(x.a));
    for (const [sentido, nombre] of Object.entries(SENTIDOS)) {
      const ev = relaciones.filter((x) => x.tipo === 'evidencia' && x.sentido === sentido);
      if (ev.length) l.push(`**Evidencia ${nombre.toLowerCase()}:** ${ev.map((x) => `${titulo(x.a)}${porId.get(x.a).url ? ` (${porId.get(x.a).url})` : ''}`).join('; ')}`, '');
    }
    const lleva = relaciones.filter((x) => x.tipo === 'lleva_a');
    if (lleva.length) l.push(`**Lleva a:** ${lleva.map((x) => `${titulo(x.a)}${x.condicion ? ` (si ${x.condicion})` : ''}`).join('; ')}`, '');
    const abre = relaciones.filter((x) => x.tipo === 'abre');
    if (abre.length) l.push(`**Abre la decisión:** ${abre.map((x) => titulo(x.a)).join('; ')}`, '');
  }

  if (d.historial?.length) {
    l.push(`## Historial · ${d.historial.length}`, '');
    for (const x of d.historial) {
      l.push(`- ${x.texto || camino(x.camino)} — elegido el ${dia(x.fecha) || '?'}, reabierta el ${dia(x.reabierta) || '?'}${x.motivo ? `. Por qué se eligió: ${x.motivo}` : ''}${x.motivoReapertura ? `. Por qué cambió: ${x.motivoReapertura}` : ''}`);
    }
    l.push('');
  }
  return `${l.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}
