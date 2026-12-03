// Métricas desde los metacampos (G-39). Sin DOM: se prueba con node --test.
// Sobre los recursos que muestra una lista (un tema de iteración, una vista), suma los metacampos numéricos y cuenta
// los valores de los que toman pocos valores, como «estado». Con tipo (G-20, ADR 0017) manda el tipo; sin tipo, se mira
// lo que hay escrito.

import { comoNumero, definicionDe, plano } from './metacampos.js';

const MAX_VALORES_DISTINTOS = 8; // un metacampo sin tipo con más valores distintos no se cuenta: es texto libre

// Devuelve { sumas: [{ clave, total, con, sinNumero }], conteos: [{ clave, valores: [[valor, n]] }] }, por nombre.
// - Suma: tipo número, o sin tipo y todos sus valores son números. «con» es cuántos recursos lo tienen.
// - Conteo: tipo lista, o sin tipo, no numérico, en al menos 2 recursos y con pocos valores distintos.
// Un nombre que aparece en un solo recurso no da métrica: no hay nada que sumar ni comparar.
export function metricasDe(recursos, tipos = {}) {
  const porClave = new Map(); // nombre plano → { clave (como se escribió primero), valores: [] }
  for (const r of recursos) {
    for (const [k, v] of Object.entries(r.metacampos ?? {})) {
      if (v === '' || v === null || v === undefined) continue;
      const p = plano(k);
      if (!porClave.has(p)) porClave.set(p, { clave: k, valores: [] });
      porClave.get(p).valores.push(v);
    }
  }
  const sumas = [], conteos = [];
  for (const { clave, valores } of porClave.values()) {
    const def = definicionDe(tipos, clave);
    const numeros = valores.map(comoNumero);
    const numerico = def ? def.tipo === 'numero' : numeros.every((n) => n !== null);
    if (numerico && (def || valores.length >= 2)) {
      const validos = numeros.filter((n) => n !== null);
      sumas.push({ clave, total: Math.round(validos.reduce((a, b) => a + b, 0) * 100) / 100, con: validos.length, sinNumero: valores.length - validos.length });
      continue;
    }
    const distintos = new Map(); // plano → [como se escribió primero, n]
    for (const v of valores) {
      const p = plano(String(v).trim());
      if (!distintos.has(p)) distintos.set(p, [String(v).trim(), 0]);
      distintos.get(p)[1]++;
    }
    const esLista = def?.tipo === 'lista';
    if (!esLista && (def || valores.length < 2 || distintos.size > MAX_VALORES_DISTINTOS)) continue;
    conteos.push({ clave, valores: [...distintos.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')) });
  }
  const porNombre = (a, b) => a.clave.localeCompare(b.clave, 'es');
  return { sumas: sumas.sort(porNombre), conteos: conteos.sort(porNombre) };
}
