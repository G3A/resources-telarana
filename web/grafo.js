// Telaraña (G-19, ADR 0016): el vecindario de un recurso como grafo. Sin DOM: arma las aristas con tipo, el vecindario
// que se va abriendo nodo a nodo y una disposición radial. La interfaz lo dibuja en SVG; las pruebas lo usan con node --test.

import { crearResolutor } from './markdown.js';
import { VINCULOS } from './futuros.js';

// Cada tipo se distingue por su trazo (y su etiqueta y la leyenda), no solo por el color.
export const TIPOS_ARISTA = {
  contiene: { nombre: 'Contiene', trazo: null, ancho: 2.6 },
  incrusta: { nombre: 'Incrusta', trazo: '10 5', ancho: 1.7 },
  menciona: { nombre: 'Menciona', trazo: '2 5', ancho: 2 },
  evidencia: { nombre: 'Evidencia', trazo: '12 4 2 4', ancho: 1.7 },
  relacion: { nombre: 'Relación con tipo', trazo: '16 3 3 3 3 3', ancho: 1.7 },
  futuro: { nombre: 'Lleva a / abre (Futuros)', trazo: '5 3', ancho: 1.2 },
};

// Tipos cuya etiqueta dice algo que el trazo no dice («a favor», «implementa a», «lleva a»): solo esos la muestran.
export const CON_ETIQUETA = new Set(['evidencia', 'relacion', 'futuro']);

// Una letra por tipo de recurso: el nodo se reconoce sin depender del color.
export const LETRA = { tema: 'T', link: 'L', nota: 'N', texto: 'X', imagen: 'I', pdf: 'P', decision: 'D', opcion: 'O', consecuencia: 'C' };

// Todas las conexiones entre recursos que existen, con su tipo. Van del origen al destino.
export function aristasDe(recursos) {
  const lista = [...(recursos instanceof Map ? recursos.values() : recursos)];
  const ids = new Set(lista.map((r) => r.id));
  const resolver = crearResolutor(lista);
  const aristas = [];
  const vistas = new Set();
  const poner = (de, a, tipo, etiqueta) => {
    if (!ids.has(de) || !ids.has(a) || de === a) return;
    const clave = `${de}|${a}|${tipo}|${etiqueta}`;
    if (vistas.has(clave)) return;
    vistas.add(clave);
    aristas.push({ de, a, tipo, etiqueta });
  };
  for (const r of lista) {
    for (const p of r.padres ?? []) poner(p, r.id, 'contiene', 'contiene');
    for (const d of r.incrusta ?? []) { const x = resolver(d)?.id; if (x) poner(r.id, x, 'incrusta', 'incrusta'); }
    for (const d of r.menciona ?? []) { const x = resolver(d)?.id; if (x) poner(r.id, x, 'menciona', 'menciona'); }
    for (const x of r.relaciones ?? []) {
      if (x.tipo === 'evidencia') poner(r.id, x.a, 'evidencia', x.sentido === 'en_contra' ? 'en contra' : 'a favor');
      else if (x.tipo === 'lleva_a') poner(r.id, x.a, 'futuro', 'lleva a');
      else if (x.tipo === 'abre') poner(r.id, x.a, 'futuro', 'abre');
      else if (Object.hasOwn(VINCULOS, x.tipo)) poner(r.id, x.a, 'relacion', VINCULOS[x.tipo].ida.toLowerCase());
    }
  }
  return aristas;
}

// Lo que se ve: el centro, sus vecinos directos y los vecinos de cada nodo abierto (en el orden en que se abrieron).
// Un nodo con más de «maximo» vecinos nuevos muestra solo los primeros y lo dice en «recortes».
export function vecindario(aristas, centro, expandidos = [], { maximo = 24, orden = null } = {}) {
  const vecinosDe = (id) => {
    const v = new Set();
    for (const x of aristas) { if (x.de === id) v.add(x.a); else if (x.a === id) v.add(x.de); }
    return orden ? [...v].sort(orden) : [...v];
  };
  const nodos = new Map([[centro, { id: centro, nivel: 0, padre: null }]]);
  const recortes = new Map();
  for (const id of [centro, ...expandidos.filter((x) => x !== centro)]) {
    if (!nodos.has(id)) continue; // solo se abre lo que ya se ve
    const nuevos = vecinosDe(id).filter((v) => !nodos.has(v));
    if (nuevos.length > maximo) recortes.set(id, { mostrados: maximo, total: nuevos.length });
    for (const v of nuevos.slice(0, maximo)) nodos.set(v, { id: v, nivel: nodos.get(id).nivel + 1, padre: id });
  }
  const visibles = new Set(nodos.keys());
  return { nodos: [...nodos.values()], aristas: aristas.filter((x) => visibles.has(x.de) && visibles.has(x.a)), recortes };
}

// Disposición radial: el centro en (0,0); cada nivel en un anillo más afuera. El primer anillo reparte sus nodos en el
// círculo; los hijos de un nodo abierto se abren en abanico hacia afuera, alrededor del ángulo de su padre.
// El radio crece para que haya al menos «separacion» píxeles entre nodos vecinos del mismo anillo.
export function disposicion({ nodos }, { paso = 170, separacion = 96 } = {}) {
  const pos = new Map();
  const angulo = new Map();
  const porNivel = new Map();
  for (const n of nodos) { if (!porNivel.has(n.nivel)) porNivel.set(n.nivel, []); porNivel.get(n.nivel).push(n); }
  let radio = 0;
  for (const nivel of [...porNivel.keys()].sort((a, b) => a - b)) {
    const grupo = porNivel.get(nivel);
    if (nivel === 0) { for (const n of grupo) { pos.set(n.id, { x: 0, y: 0 }); angulo.set(n.id, -Math.PI / 2); } continue; }
    radio = Math.max(radio + paso, (grupo.length * separacion) / (2 * Math.PI));
    if (nivel === 1) {
      grupo.forEach((n, i) => angulo.set(n.id, -Math.PI / 2 + (2 * Math.PI * i) / grupo.length));
    } else {
      const porPadre = new Map();
      for (const n of grupo) { if (!porPadre.has(n.padre)) porPadre.set(n.padre, []); porPadre.get(n.padre).push(n); }
      for (const [padre, hijos] of porPadre) {
        const medio = angulo.get(padre) ?? 0;
        const abanico = Math.min(Math.PI * 0.9, (hijos.length * separacion) / radio);
        hijos.forEach((n, i) => angulo.set(n.id, hijos.length === 1 ? medio : medio - abanico / 2 + (abanico * i) / (hijos.length - 1)));
      }
    }
    for (const n of grupo) pos.set(n.id, { x: Math.round(radio * Math.cos(angulo.get(n.id))), y: Math.round(radio * Math.sin(angulo.get(n.id))) });
  }
  return pos;
}
