// Repaso periódico y vista «Hoy» (G-31, ADR 0019). Sin DOM: lo usan la interfaz y las pruebas. «hoy» es la fecha local
// «aaaa-mm-dd» del día en que se mira, así todo se puede probar con un día fijo.

export const ACCIONES = { revisado: 'Revisada', vigente: 'Sigue vigente', archivado: 'Archivada', desarchivado: 'Desarchivada' };
export const DIAS_SIN_TOCAR = 90;
export const CUANTOS_SIN_TOCAR = 5;
// Lo que vive dentro de otra cosa no se repasa solo: un tema se repasa por lo que contiene, una etapa con su decisión.
const NO_SE_REPASA = new Set(['tema', 'opcion', 'consecuencia']);

const dos = (n) => String(n).padStart(2, '0');
export const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const tocadoDe = (r) => r.modificado || r.fecha || '';

// Las revisiones que vencen hoy o ya vencieron, de la más atrasada a la más reciente.
export function revisionesVencidas(recursos, hoy) {
  return recursos.filter((r) => r.revisar && r.revisar <= hoy).sort((a, b) => a.revisar.localeCompare(b.revisar) || a.titulo.localeCompare(b.titulo, 'es'));
}

// Un número estable a partir de un texto: la misma entrada da siempre el mismo orden.
function mezcla(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Lo que lleva más de 90 días sin guardarse desde la aplicación. Devuelve el total de candidatos y una selección de 5
// que cambia de un día a otro pero no al recargar: el orden sale de mezclar el id con la fecha de hoy.
export function seleccionSinTocar(recursos, hoy, { dias = DIAS_SIN_TOCAR, cuantos = CUANTOS_SIN_TOCAR } = {}) {
  const [a, m, d] = hoy.split('-').map(Number);
  const limite = new Date(a, m - 1, d - dias).toISOString();
  const candidatos = recursos.filter((r) => !NO_SE_REPASA.has(r.tipo) && !r.archivado && tocadoDe(r) && tocadoDe(r) < limite);
  const elegidos = [...candidatos].sort((x, y) => mezcla(`${x.id}|${hoy}`) - mezcla(`${y.id}|${hoy}`) || x.id.localeCompare(y.id)).slice(0, cuantos);
  return { total: candidatos.length, elegidos };
}
