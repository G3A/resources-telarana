// Un Ollama de mentira para probar la búsqueda por significado (G-41) sin descargar el modelo. Responde /api/embed
// con vectores que solo entienden unos pocos sinónimos: «carro», «coche» y «automóvil» son lo mismo; «receta», «guiso»
// y «cocina», también. Lo usan pruebas/semantica.test.mjs (la función) y la verificación en Edge (el servidor).
// Uso: node pruebas/interfaz/ollama-de-prueba.mjs [puerto]   → escucha en 127.0.0.1 (11435 si no se da otro).

import http from 'node:http';
import { pathToFileURL } from 'node:url';

const SINONIMOS = { coche: 0, automovil: 0, auto: 0, carro: 0, vehiculo: 0, receta: 1, cocina: 1, cocinar: 1, plato: 1, guiso: 1 };
const plano = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function vectorDe(texto) {
  const v = new Array(64).fill(0);
  for (const p of plano(String(texto).replace(/^(Instruct:[^\n]*\nQuery: |task: search result \| query: |query: )/, '')).match(/[a-z]+/g) ?? []) {
    if (p in SINONIMOS) v[SINONIMOS[p]] += 3;
    else v[2 + ([...p].reduce((a, c) => a + c.charCodeAt(0), 0) % 62)] += 1;
  }
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const puerto = Number(process.argv[2]) || 11435;
  http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (c) => { cuerpo += c; });
    req.on('end', () => {
      if (req.method !== 'POST' || !['/api/embed', '/api/chat'].includes(req.url)) { res.writeHead(404).end(); return; }
      const { model, input, messages } = JSON.parse(cuerpo || '{}');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      // G-44: cualquier imagen es «un carro rojo», para poder encontrarla buscando «automóvil».
      if (req.url === '/api/chat') { res.end(JSON.stringify({ model, message: { role: 'assistant', content: messages?.[0]?.images?.length ? 'Una foto de un carro rojo estacionado en la calle.' : '' } })); return; }
      res.end(JSON.stringify({ model, embeddings: [input].flat().map(vectorDe) }));
    });
  }).listen(puerto, '127.0.0.1', () => console.log(`Ollama de prueba en http://127.0.0.1:${puerto}`));
}
