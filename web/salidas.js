// G-61 · Las salidas del bibliotecario (ADR 0034): qué recurso es una salida y cuáles no dicen en qué se apoyan.
// Sin DOM y sin guardar nada: lo usan la interfaz («Huecos»), salud.mjs y bibliotecario.mjs.

import { incrustacionesDe, mencionesDe, crearResolutor } from './markdown.js';

const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const esApunte = (r) => r?.tipo === 'nota' || r?.tipo === 'texto';

// «Salidas» o «10 · Salidas»: el nombre puede llevar un número delante, como los demás temas de un vault.
const temaLlamado = (nombre) => (r) => r?.tipo === 'tema' && new RegExp(`(^|·\\s*)${nombre}$`).test(plano(r.titulo));
export const esTemaBibliotecario = temaLlamado('bibliotecario');
export const esTemaSalidas = temaLlamado('salidas');

export const REGLA_SALIDAS_SIN_FUENTE = 'Salidas sin fuente: apuntes del tema «Salidas» que no enlazan ni incrustan ningún otro recurso que exista. Una respuesta guardada dice en qué se apoya.';

const enLista = (recursos) => [...(recursos instanceof Map ? recursos.values() : recursos)];

// Las salidas: los apuntes que cuelgan directamente de un tema «Salidas».
export function salidasDe(recursos) {
  const lista = enLista(recursos);
  const temas = new Set(lista.filter(esTemaSalidas).map((t) => t.id));
  return lista.filter((r) => esApunte(r) && (r.padres ?? []).some((p) => temas.has(p)));
}

// Lo que un recurso enlaza o incrusta, tal como está escrito. Leído del archivo, sale del cuerpo; en el resumen que
// entrega el servidor, de «menciona» e «incrusta».
const destinosDe = (r) => (typeof r.cuerpo === 'string'
  ? [...mencionesDe(r.cuerpo), ...incrustacionesDe(r.cuerpo)].map((x) => x.destino)
  : [...(r.menciona ?? []), ...(r.incrusta ?? [])]);

// Las salidas que no llevan a ningún otro recurso: ni por id ni por un título que tenga un solo recurso.
export function salidasSinFuente(recursos) {
  const lista = enLista(recursos);
  const resolver = crearResolutor(lista);
  const esFuente = (salida) => (destino) => { const x = resolver(destino); return Boolean(x?.id) && x.id !== salida.id; };
  return salidasDe(lista).filter((s) => !destinosDe(s).some(esFuente(s)));
}
