// Temas sugeridos para lo que llega a la Bandeja (G-25, ADR 0021). Solo reglas, con las mismas palabras que las
// sugerencias de evidencia (ADR 0013), sin modelo de lenguaje (ADR 0007). Nada de esto se guarda: la interfaz lo
// calcula al pintar el detalle y el recurso cambia de tema solo cuando el usuario acepta una sugerencia.
// Sin DOM: se prueba con node --test.

import { palabrasDe } from './futuros.js';

const NO_CLASIFICABLES = new Set(['tema', 'decision', 'opcion', 'consecuencia']);
// Calibrado el 2026-12-02 dejando fuera, uno a uno, los 631 recursos con tema de datos/: con estos valores, el primer
// tema sugerido es uno de los suyos en el 59 % de los casos y alguno de los 3 en el 78 % (ADR 0021).
export const PESOS = { enTitulo: 2, enResto: 1, tituloDelTema: 3, vecinos: 5 };

// Palabras del recurso con su peso: 2 si están en el título, 1 si solo están en las notas o en la vista previa.
function pesosDe(r) {
  const pesos = new Map(), escritas = new Map();
  const anotar = (palabras, peso) => {
    for (const [p, escrita] of palabras) {
      if ((pesos.get(p) ?? 0) < peso) pesos.set(p, peso);
      if (!escritas.has(p)) escritas.set(p, escrita);
    }
  };
  anotar(palabrasDe(r.titulo), PESOS.enTitulo);
  anotar(palabrasDe([r.extracto, r.vistaPrevia?.titulo, r.vistaPrevia?.descripcion].filter(Boolean).join(' ')), PESOS.enResto);
  return { pesos, escritas };
}

// Hasta «maximo» temas para el recurso «id», del más al menos parecido, cada uno con las palabras que lo justifican.
// Un tema suma por dos caminos:
// - su propio nombre: cada palabra del recurso que también está en el nombre del tema vale 3 veces su peso;
// - sus vecinos: los recursos que ya cuelgan directamente de él y comparten palabras con el recurso. Cada vecino vale la
//   suma de los pesos de las palabras en común, y solo cuentan los 5 mejores: así un tema grande no gana solo por tener
//   muchos recursos.
// Sin ninguna palabra en común no se sugiere. Los temas de los que ya cuelga no se sugieren. Empates: por id.
export function temasSugeridos(id, recursos, { maximo = 3 } = {}) {
  const porId = recursos instanceof Map ? recursos : new Map(recursos.map((r) => [r.id, r]));
  const recurso = porId.get(id);
  if (!recurso || NO_CLASIFICABLES.has(recurso.tipo)) return [];
  const { pesos, escritas } = pesosDe(recurso);
  if (!pesos.size) return [];
  const yaEsta = new Set(recurso.padres ?? []);
  const temas = new Map(); // id del tema → { nombre: Map palabra → puntos, vecinos: [{ puntos, comunes }] }
  const delTema = (t) => {
    if (!temas.has(t)) temas.set(t, { nombre: new Map(), vecinos: [] });
    return temas.get(t);
  };
  for (const r of porId.values()) {
    if (r.id === id) continue;
    if (r.tipo === 'tema') {
      if (yaEsta.has(r.id)) continue;
      for (const p of palabrasDe(r.titulo).keys()) if (pesos.has(p)) delTema(r.id).nombre.set(p, pesos.get(p) * PESOS.tituloDelTema);
      continue;
    }
    if (NO_CLASIFICABLES.has(r.tipo)) continue;
    const susTemas = (r.padres ?? []).filter((p) => porId.get(p)?.tipo === 'tema' && !yaEsta.has(p));
    if (!susTemas.length) continue;
    const comunes = [...palabrasDe(r.titulo).keys()].filter((p) => pesos.has(p));
    if (!comunes.length) continue;
    const puntos = comunes.reduce((n, p) => n + pesos.get(p), 0);
    for (const t of susTemas) delTema(t).vecinos.push({ puntos, comunes, id: r.id });
  }
  const sugeridos = [];
  for (const [tema, { nombre, vecinos }] of temas) {
    const mejores = vecinos.sort((a, b) => b.puntos - a.puntos || a.id.localeCompare(b.id)).slice(0, PESOS.vecinos);
    const puntos = [...nombre.values()].reduce((n, x) => n + x, 0) + mejores.reduce((n, v) => n + v.puntos, 0);
    if (!puntos) continue;
    // El porqué: primero las palabras del nombre del tema, después las que más se repiten entre sus mejores vecinos.
    const veces = new Map();
    for (const v of mejores) for (const p of v.comunes) veces.set(p, (veces.get(p) ?? 0) + 1);
    const orden = [...nombre.keys(), ...[...veces].sort((a, b) => b[1] - a[1] || (pesos.get(b[0]) - pesos.get(a[0]))).map(([p]) => p)];
    sugeridos.push({ id: tema, puntos, palabras: [...new Set(orden)].slice(0, 4).map((p) => escritas.get(p)), enNombre: nombre.size > 0, parecidos: mejores.map((v) => v.id) });
  }
  return sugeridos.sort((a, b) => b.puntos - a.puntos || a.id.localeCompare(b.id)).slice(0, maximo);
}
