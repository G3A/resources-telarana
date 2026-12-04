// G-41 · Búsqueda por significado, como experimento (ADR 0027). Un vector por recurso, calculado por Ollama en el mismo
// computador con embeddinggemma (por defecto desde el 2026-12-03; TELARANA_MODELO elige otro). Apagada por defecto: sin
// TELARANA_SEMANTICA=1 nada de esto corre.
// La caché vive en <datos>/_semantica.json; se puede borrar sin perder nada.

import { readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const MODELO = 'embeddinggemma';
export const OLLAMA = 'http://127.0.0.1:11434';
export const MAX_TEXTO = 2000;
// G-44 · Imágenes (ADR 0028): un modelo de visión del mismo Ollama describe cada imagen, y esa descripción entra al texto que
// se busca. TELARANA_VISION elige otro modelo; vacío o «no», no se describe nada y las imágenes se buscan por su texto.
export const VISION = 'qwen3-vl:4b-instruct';
const TANDA_IMAGENES = 5; // se describen 5 y después se calculan sus 5 vectores: así Ollama no alterna de modelo en cada imagen
export const MAX_DESCRIPCION = 800;
export const PROMPT_VISION = 'Describe esta imagen en español para poder encontrarla después con una búsqueda. Di qué es (captura de pantalla, diagrama, tuit, diapositiva, foto…) y de qué trata, y transcribe los títulos y las frases importantes que se leen. Sin introducción ni comentarios. Máximo 120 palabras.';
const TANDA = 16;
const RESULTADOS = 30;
// Qwen3-Embedding pide la instrucción solo en la consulta, y en inglés aunque el texto sea de otro idioma.
const INSTRUCCION = 'Instruct: Given a search query, retrieve the saved notes, links and documents that match its meaning\nQuery: ';

// Nada sale del computador: solo se acepta una dirección local. En Docker (G-45, ADR 0029), Ollama es otro contenedor
// del mismo compose, en su red interna: su nombre de servicio se acepta solo si TELARANA_OLLAMA_LOCALES lo nombra, y
// solo un nombre de una palabra (como «ollama»), nunca un dominio ni una IP.
export function localesDelEntorno(texto = process.env.TELARANA_OLLAMA_LOCALES) {
  return String(texto ?? '').split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[a-z][a-z0-9-]*$/.test(x) && x !== 'localhost');
}

export function direccionLocal(texto, locales = localesDelEntorno()) {
  let u;
  try { u = new URL(texto); } catch { return { error: `«${texto}» no es una dirección.` }; }
  if (u.protocol !== 'http:') return { error: `Ollama se llama por http local; «${texto}» no lo es.` };
  if (!['127.0.0.1', 'localhost', '[::1]', ...locales].includes(u.hostname)) return { error: `La búsqueda por significado solo usa un Ollama de este computador (127.0.0.1, localhost o [::1]), no «${u.hostname}».` };
  return { url: u.origin };
}

// El texto que representa a un recurso: título; qué es y en qué temas está; sitio y descripción de la vista previa; el
// comienzo de sus notas y, en una decisión, los títulos de sus opciones y consecuencias. El tipo y los temas dan contexto a
// un título corto («Retrospectiva · iteración 3» es un apunte de «Seguimiento»); las etapas van dentro de su decisión
// porque, solas, son una línea que se parece a cualquier consulta (medido con el modelo real el 2026-12-03, G-41).
export function textoDe(r) {
  const limpio = (x) => String(x ?? '').replace(/\s+/g, ' ').trim();
  const temas = (r.temas ?? []).map(limpio).filter(Boolean);
  const que = [r.tipo ? `Tipo: ${limpio(r.tipo)}` : '', temas.length ? `Temas: ${temas.join('; ')}` : ''].filter(Boolean).join(' · ');
  const etapas = (r.etapas ?? []).map(limpio).filter(Boolean);
  const partes = [r.titulo, que, r.vistaPrevia?.sitio, r.vistaPrevia?.descripcion, r.notas, etapas.length ? `Opciones y consecuencias: ${etapas.join('; ')}` : ''];
  return partes.map(limpio).filter(Boolean).join('\n').slice(0, MAX_TEXTO);
}

// Cada familia de modelos pide su propio prefijo, según su ficha oficial (consultada el 2026-12-03):
// Qwen3-Embedding, una instrucción solo en la consulta; Arctic Embed 2, «query: » en la consulta; EmbeddingGemma, un
// prefijo en la consulta y otro con el título en el recurso. Los demás (bge-m3, por ejemplo) reciben el texto tal cual.
const PREFIJOS = [
  { modelo: /^qwen3-embedding/i, consulta: INSTRUCCION },
  { modelo: /arctic-embed2|arctic-embed-[lm]-v2/i, consulta: 'query: ' },
  // «minimo»: el parecido por debajo del cual un resultado no se muestra. Cada modelo tiene su escala, así que va por modelo.
  // EmbeddingGemma, medido el 2026-12-03 con el vault de ejemplo: los aciertos en el primer puesto dieron de 0,266 a
  // 0,553 y lo mejor de seis preguntas sin nada que ver, de 0,091 a 0,194. Con 0,22 lo ajeno no muestra nada.
  { modelo: /^embeddinggemma/i, consulta: 'task: search result | query: ', minimo: 0.22,
    documento: (texto) => { const [titulo, ...resto] = texto.split('\n'); return `title: ${titulo || 'none'} | text: ${resto.join('\n') || titulo}`; } },
];
const prefijosDe = (modelo) => PREFIJOS.find((p) => p.modelo.test(String(modelo))) ?? {};
export const consultaDe = (q, modelo = MODELO) => (prefijosDe(modelo).consulta ?? '') + String(q).trim();
export const documentoDe = (texto, modelo = MODELO) => (prefijosDe(modelo).documento ?? ((t) => t))(texto);
// Los modelos sin medir no tienen mínimo: muestran sus resultados como antes.
export const minimoDe = (modelo = MODELO) => prefijosDe(modelo).minimo ?? 0;
const huella = (texto) => createHash('sha1').update(texto).digest('hex');
const aBase64 = (v) => Buffer.from(Float32Array.from(v).buffer).toString('base64');
const deBase64 = (b) => { const buf = Buffer.from(b, 'base64'); return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4); };

// Producto punto: Ollama devuelve vectores de largo 1, así que es el coseno. Se normaliza igual, por si otro no lo hace.
export function parecido(a, b) {
  let p = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? p / Math.sqrt(na * nb) : 0;
}

// El texto con el que se busca una imagen: el suyo y, si ya la describió el modelo de visión, lo que se ve en ella.
export const conDescripcion = (texto, descripcion) => (descripcion ? `${texto}\nLo que muestra la imagen: ${descripcion}` : texto);

// «recursos»: una función que devuelve [{ id, texto, imagen? }] con lo que hay ahora; «imagen» es { ruta, hash } del archivo.
// «version»: un número que cambia con los datos. «leerImagen» y «pedir» se reemplazan en las pruebas.
export function crearSemantica({ datos, recursos, version, url = OLLAMA, modelo = MODELO, minimo = minimoDe(modelo), vision = VISION, pedir = fetch, leerImagen = (ruta) => readFile(ruta), cada = 3000 }) {
  const archivo = path.join(datos, '_semantica.json');
  const direccion = direccionLocal(url);
  const estado = { activa: !direccion.error, modelo, ollama: direccion.url ?? url, indexados: 0, total: 0, calculando: false, error: direccion.error ?? null };
  const describir = vision && !/^no$/i.test(vision) ? vision : null;
  const imagenes = { total: 0, descritas: 0, describiendo: false, aviso: null };
  let cache = new Map(); // id → { huella, vector }
  const descripciones = new Map(); // hash de la imagen → lo que el modelo de visión vio en ella
  const fallidas = new Set(); // imágenes que no se pudieron describir en esta corrida del servidor: no se insiste
  let vista = null, temporizador = null, enCurso = null, otraVez = false, cerrada = false; // G-51: cerrada corta el cálculo entre tandas

  async function embeber(textos) {
    const r = await pedir(`${estado.ollama}/api/embed`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: modelo, input: textos }) });
    const cuerpo = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(cuerpo.error ? `Ollama: ${cuerpo.error}` : `Ollama respondió ${r.status}`);
    if (!Array.isArray(cuerpo.embeddings) || cuerpo.embeddings.length !== textos.length) throw new Error('Ollama no devolvió un vector por texto.');
    return cuerpo.embeddings;
  }

  async function describirImagen(ruta) {
    const b64 = (await leerImagen(ruta)).toString('base64');
    const r = await pedir(`${estado.ollama}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      model: describir, stream: false, think: false, options: { temperature: 0, num_predict: 300 },
      messages: [{ role: 'user', content: PROMPT_VISION, images: [b64] }] }) });
    const cuerpo = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(cuerpo.error ? `Ollama: ${cuerpo.error}` : `Ollama respondió ${r.status}`);
    const texto = String(cuerpo.message?.content ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_DESCRIPCION);
    if (!texto) throw new Error('el modelo de visión no devolvió una descripción');
    return texto;
  }

  async function leer() {
    try {
      const j = JSON.parse(await readFile(archivo, 'utf8'));
      // Las descripciones dependen del modelo de visión, no del de los vectores: se conservan aunque cambie el otro.
      if (describir && j.vision === describir) for (const [h, t] of Object.entries(j.descripciones ?? {})) if (typeof t === 'string') descripciones.set(h, t);
      if (j.modelo !== modelo) return; // otro modelo: se recalcula todo
      for (const [id, x] of Object.entries(j.vectores ?? {})) if (typeof x?.huella === 'string' && typeof x.v === 'string') cache.set(id, { huella: x.huella, vector: deBase64(x.v) });
    } catch { /* sin caché o dañada: se recalcula */ }
  }

  async function guardar() {
    const vectores = Object.fromEntries([...cache].map(([id, x]) => [id, { huella: x.huella, v: aBase64(x.vector) }]));
    const tmp = `${archivo}.tmp`;
    await writeFile(tmp, JSON.stringify({ modelo, vectores, ...(describir ? { vision: describir, descripciones: Object.fromEntries(descripciones) } : {}) }), 'utf8');
    await rename(tmp, archivo);
  }

  // Calcula lo que falta o cambió y quita lo que ya no existe. Una sola corrida a la vez; si piden otra, se repite al final.
  function actualizar() {
    if (!estado.activa || cerrada) return Promise.resolve();
    if (enCurso) { otraVez = true; return enCurso; }
    enCurso = (async () => {
      do {
        otraVez = false;
        vista = version();
        const conTexto = (r) => (r.imagen && describir ? conDescripcion(r.texto, descripciones.get(r.imagen.hash)) : r.texto);
        const ahora = recursos().map((r) => { const texto = conTexto(r); return { ...r, texto, huella: huella(`${modelo}\n${texto}`) }; });
        const ids = new Set(ahora.map((r) => r.id));
        let cambio = false;
        for (const id of [...cache.keys()]) if (!ids.has(id)) { cache.delete(id); cambio = true; }
        const faltan = ahora.filter((r) => r.texto && cache.get(r.id)?.huella !== r.huella);
        estado.total = ahora.filter((r) => r.texto).length;
        estado.indexados = estado.total - faltan.length;
        estado.calculando = faltan.length > 0;
        try {
          for (let i = 0; i < faltan.length && !cerrada; i += TANDA) {
            const tanda = faltan.slice(i, i + TANDA);
            const vectores = await embeber(tanda.map((r) => documentoDe(r.texto, modelo)));
            tanda.forEach((r, j) => cache.set(r.id, { huella: r.huella, vector: Float32Array.from(vectores[j]) }));
            estado.indexados += tanda.length;
            cambio = true;
          }
          estado.error = null;
          // Después, las imágenes sin describir, por tandas: el modelo de visión describe una tanda y luego se recalculan los
          // vectores de esa tanda juntos. Se hace al final para que buscar funcione desde el principio con lo que ya hay.
          const conImagen = describir ? ahora.filter((r) => r.imagen) : [];
          imagenes.total = conImagen.length;
          imagenes.descritas = conImagen.filter((r) => descripciones.has(r.imagen.hash)).length;
          const sinDescribir = conImagen.filter((r) => !descripciones.has(r.imagen.hash) && !fallidas.has(r.imagen.hash));
          imagenes.describiendo = sinDescribir.length > 0;
          let sinModelo = false;
          for (let i = 0; i < sinDescribir.length && !sinModelo && !cerrada; i += TANDA_IMAGENES) {
            const descritas = [];
            for (const r of sinDescribir.slice(i, i + TANDA_IMAGENES)) {
              try {
                descripciones.set(r.imagen.hash, await describirImagen(r.imagen.ruta));
                imagenes.aviso = null;
                imagenes.descritas += 1;
                descritas.push(r);
              } catch (e) {
                fallidas.add(r.imagen.hash);
                imagenes.aviso = `No se pudo describir una imagen con ${describir}: ${e.cause?.code === 'ECONNREFUSED' ? `Ollama no responde en ${estado.ollama}` : e.message}. Se busca por su texto.`;
                // Falta el modelo: no tiene caso seguir con las demás en esta corrida del servidor.
                if (/not found|no encontr/i.test(e.message)) { for (const x of sinDescribir) fallidas.add(x.imagen.hash); sinModelo = true; break; }
              }
            }
            if (!descritas.length) continue;
            const textos = descritas.map(conTexto);
            const vectores = await embeber(textos.map((t) => documentoDe(t, modelo)));
            descritas.forEach((r, j) => cache.set(r.id, { huella: huella(`${modelo}\n${textos[j]}`), vector: Float32Array.from(vectores[j]) }));
            cambio = true;
            await guardar().catch(() => {});
          }
        } catch (e) {
          estado.error = `No se pudo calcular: ${e.cause?.code === 'ECONNREFUSED' ? `Ollama no responde en ${estado.ollama}` : e.message}.`;
        } finally {
          estado.calculando = false;
          imagenes.describiendo = false;
          if (cambio) await guardar().catch((e) => { estado.error = `No se pudo guardar la caché: ${e.message}.`; });
        }
      } while (otraVez && !cerrada);
    })().finally(() => { enCurso = null; });
    return enCurso;
  }

  async function buscar(q, { limite = RESULTADOS } = {}) {
    if (!estado.activa) return { activa: false, resultados: [] };
    const texto = String(q ?? '').trim();
    if (!texto) return { ...informe(), resultados: [] };
    let consulta;
    try { [consulta] = await embeber([consultaDe(texto, modelo)]); } catch (e) {
      return { ...informe(), resultados: [], error: `No se pudo buscar: ${e.cause?.code === 'ECONNREFUSED' ? `Ollama no responde en ${estado.ollama}` : e.message}.` };
    }
    const vivos = new Set(recursos().map((r) => r.id));
    const resultados = [...cache].filter(([id]) => vivos.has(id)).map(([id, x]) => ({ id, puntaje: Number(parecido(consulta, x.vector).toFixed(4)) }))
      .filter((x) => x.puntaje >= minimo)
      .sort((a, b) => b.puntaje - a.puntaje).slice(0, limite);
    return { ...informe(), resultados };
  }

  const informe = () => ({ activa: estado.activa, modelo, minimo, ollama: estado.ollama, indexados: estado.indexados, total: estado.total, calculando: estado.calculando, error: estado.error,
    imagenes: describir ? { vision: describir, ...imagenes } : null });
  // Lo que el modelo de visión vio en una imagen, o null si no la describió (todavía, o no hay modelo de visión).
  const descripcionDe = (hash) => descripciones.get(hash) ?? null;

  return {
    informe, buscar, actualizar, descripcionDe,
    async iniciar() {
      if (!estado.activa) return;
      await leer();
      actualizar();
      // Los datos cambian por la interfaz, por fuera o por la carpeta de entrada: basta con mirar la versión de vez en cuando.
      temporizador = setInterval(() => { if (version() !== vista) actualizar(); }, cada);
      temporizador.unref?.();
    },
    async cerrar() { cerrada = true; clearInterval(temporizador); await enCurso?.catch(() => {}); },
  };
}
