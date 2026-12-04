// G-35 y G-37 · Contraste WCAG AA en los dos temas. Lee los tokens de web/estilos.css (el tema claro en :root y el
// oscuro bajo prefers-color-scheme: dark) y mide cada par de texto y fondo que usa la hoja. G-54: el oscuro elegido en
// «Ajustes» (:root[data-tema="oscuro"]) repite los del sistema, y una prueba exige que sean iguales.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8');
const tokensDe = (bloque) => Object.fromEntries([...bloque.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2]]));
const claro = tokensDe(css.match(/^:root \{([\s\S]*?)\n\}/m)[1]);
const oscuro = { ...claro, ...tokensDe(css.match(/@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-tema="claro"\]\) \{([\s\S]*?)\n {2}\}/)[1]) };
const oscuroElegido = { ...claro, ...tokensDe(css.match(/^:root\[data-tema="oscuro"\] \{([\s\S]*?)\n\}/m)[1]) };

// Luminancia relativa y contraste, como los define WCAG 2.
const lineal = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const luminancia = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b); };
export const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Texto (4,5:1) sobre su fondo, tal como se combinan en la hoja.
const TEXTO = [
  ['tinta', 'fondo'], ['tinta', 'superficie'], ['tinta', 'superficie2'], ['tinta2', 'superficie'], ['tinta2', 'fondo'],
  ['tenue', 'superficie'], ['tenue', 'fondo'], ['tenue', 'superficie2'], ['tinta', 'fila-actual'], ['tinta2', 'descartado-fondo'],
  ['acento', 'superficie'], ['acento', 'fondo'], ['acento-tinta', 'acento-suave'], ['sobre-acento', 'acento'],
  ['invertido-tinta', 'invertido-fondo'], ['invertido-tenue', 'invertido-fondo'], ['invertido-tinta', 'opcion-descartada'],
  ['aviso-tinta', 'aviso-fondo'], ['ambar-tinta', 'ambar-fondo'], ['error-tinta', 'error-fondo'], ['sobre-error', 'error-fuerte'],
  ['peligro', 'superficie'], ['sobre-peligro', 'peligro'], ['descartado-estado-tinta', 'descartado-estado-fondo'],
];
// Objetos gráficos y componentes (3:1): el foco, las líneas del grafo y los bordes de estado.
const GRAFICO = [
  ['acento', 'superficie'], ['acento', 'fondo'], ['grafo-linea', 'superficie'], ['grafo-contiene', 'superficie'], ['grafo-incrusta', 'superficie'],
  ['grafo-menciona', 'superficie'], ['grafo-evidencia', 'superficie'], ['grafo-relacion', 'superficie'], ['grafo-futuro', 'superficie'],
  ['ambar-linea', 'ambar-fondo'], ['error-linea', 'error-fondo'], ['estado-borde', 'superficie'],
];

for (const [nombre, tema] of [['claro', claro], ['oscuro', oscuro]]) {
  test(`G-35.1 tema ${nombre}: el texto cumple WCAG AA (4,5:1) sobre cada fondo`, () => {
    const fallan = TEXTO.map(([t, f]) => [t, f, contraste(tema[t], tema[f])]).filter(([, , c]) => c < 4.5);
    assert.deepEqual(fallan.map(([t, f, c]) => `${t} sobre ${f}: ${c.toFixed(2)}`), []);
  });
  test(`G-35.1 tema ${nombre}: el foco, las líneas y los bordes de estado se ven (3:1)`, () => {
    const fallan = GRAFICO.map(([t, f]) => [t, f, contraste(tema[t], tema[f])]).filter(([, , c]) => c < 3);
    assert.deepEqual(fallan.map(([t, f, c]) => `${t} sobre ${f}: ${c.toFixed(2)}`), []);
  });
}

test('G-37.1 la hoja no usa colores fuera de los tokens', () => {
  const sinRaiz = css.replace(/^:root \{[\s\S]*?\n\}/m, '').replace(/@media \(prefers-color-scheme: dark\) \{[\s\S]*?\n\}\n/, '')
    .replace(/^:root\[data-tema="oscuro"\] \{[\s\S]*?\n\}/m, '');
  assert.deepEqual([...new Set(sinRaiz.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) ?? [])], []);
  for (const t of Object.keys(claro)) assert.ok(t in oscuro, t);
  const usados = new Set([...sinRaiz.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1]));
  const sinDefinir = [...usados].filter((t) => !new RegExp(`--${t}:`).test(css) && !['paso', 'medio', 'hueco'].includes(t));
  assert.deepEqual(sinDefinir, [], 'todo token usado está definido');
});

test('G-54.3 el tema oscuro elegido en «Ajustes» es el mismo que el del sistema', () => {
  assert.deepEqual(oscuroElegido, oscuro);
  assert.ok(css.includes(':root[data-tema="claro"] { color-scheme: light; }'));
  assert.ok(css.includes(':root[data-tema="oscuro"] { color-scheme: dark; }'));
});
