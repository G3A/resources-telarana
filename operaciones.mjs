// Diario de operaciones (G-05 y G-06, ADR 0018). Una operación que toca varios archivos anota antes de empezar qué
// va a escribir (con el contenido anterior) y qué va a mover. Si el proceso se corta, al arrancar se revierte con esa
// anotación. Al terminar, la anotación pasa al historial con el contenido de antes y de después: con eso «Deshacer»
// sobrevive al reinicio y se niega si un archivo cambió después.
//
// Todo vive en <datos>/_operaciones/: en-curso-<id>.json mientras dura una operación e historial/<id>.json después.
// Las rutas se guardan relativas a la carpeta de datos, con «/».

import { readdir, readFile, writeFile, rename, mkdir, unlink, open, access } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const MAX_HISTORIAL = 50;

async function existe(ruta) {
  try { await access(ruta); return true; } catch { return false; }
}
async function leerTexto(ruta) {
  try { return await readFile(ruta, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}

// Escribe y fuerza el contenido al disco antes de ponerlo en su lugar: la anotación debe existir entera antes de tocar
// cualquier archivo, aunque se corte la luz.
async function escribirSeguro(ruta, texto) {
  const temporal = `${ruta}.${randomBytes(4).toString('hex')}.tmp`;
  const h = await open(temporal, 'w');
  try { await h.writeFile(texto, 'utf8'); await h.sync(); } finally { await h.close(); }
  await rename(temporal, ruta);
}

export function crearDiario(raiz) {
  const DIR = path.join(raiz, '_operaciones');
  const DIR_HISTORIAL = path.join(DIR, 'historial');
  // Una ruta anotada nunca sale de la carpeta de datos, aunque alguien edite el diario a mano.
  const absoluta = (relativa) => {
    const r = path.resolve(raiz, relativa);
    if (typeof relativa !== 'string' || !r.startsWith(path.resolve(raiz) + path.sep)) throw new Error(`Ruta fuera de la carpeta de datos: ${relativa}`);
    return r;
  };
  const relativa = (ruta) => path.relative(raiz, ruta).split(path.sep).join('/');

  // Deshace los pasos en orden inverso. Cada paso se deshace solo si hace falta, así que repetirlo no daña nada.
  async function deshacerPasos(pasos) {
    for (const p of [...pasos].reverse()) {
      if ('archivo' in p) {
        const ruta = absoluta(p.archivo);
        const ahora = await leerTexto(ruta);
        if (p.antes === null) { if (ahora !== null) await unlink(ruta); }
        else if (ahora !== p.antes) { await mkdir(path.dirname(ruta), { recursive: true }); await escribirSeguro(ruta, p.antes); }
      } else {
        const desde = absoluta(p.desde), hasta = absoluta(p.hasta);
        if (await existe(hasta) && !(await existe(desde))) { await mkdir(path.dirname(desde), { recursive: true }); await rename(hasta, desde); }
      }
    }
  }

  // «pasos» es la lista de lo que se hará, en orden: { escribir: ruta } o { desde, hasta } (mover).
  // El «antes» de un archivo que se escribe después de moverlo es lo que habrá en ese momento: el archivo movido.
  async function iniciar({ tipo, descripcion }, pasos) {
    const id = `${new Date().toISOString().replace(/[-:.]/g, '').replace('T', '-').slice(0, 18)}-${randomBytes(3).toString('hex')}`;
    const donde = new Map(); // ruta → de dónde saldrá su contenido en ese paso (null: ya no estará)
    const anotados = [];
    for (const p of pasos) {
      if ('escribir' in p) {
        const ruta = relativa(absoluta(p.escribir));
        const origen = donde.has(ruta) ? donde.get(ruta) : ruta;
        anotados.push({ archivo: ruta, antes: origen === null ? null : await leerTexto(absoluta(origen)) });
        donde.set(ruta, ruta);
      } else {
        const desde = relativa(absoluta(p.desde)), hasta = relativa(absoluta(p.hasta));
        donde.set(hasta, donde.has(desde) ? donde.get(desde) : desde);
        donde.set(desde, null);
        anotados.push({ desde, hasta });
      }
    }
    const registro = { id, fecha: new Date().toISOString(), tipo, descripcion, pasos: anotados };
    await mkdir(DIR, { recursive: true });
    const enCurso = path.join(DIR, `en-curso-${id}.json`);
    await escribirSeguro(enCurso, JSON.stringify(registro));
    return {
      id,
      // Guarda en el historial lo que quedó en cada archivo y quita la anotación «en curso».
      // La operación ya está hecha: si falla el historial, se pierde su «Deshacer», pero la anotación se quita igual,
      // porque si quedara, el próximo arranque revertiría algo que se completó.
      async terminar({ historial = true } = {}) {
        if (historial) {
          try {
            const pasosFinales = [];
            for (const p of registro.pasos) pasosFinales.push('archivo' in p ? { ...p, despues: await leerTexto(absoluta(p.archivo)) } : p);
            await mkdir(DIR_HISTORIAL, { recursive: true });
            await escribirSeguro(path.join(DIR_HISTORIAL, `${id}.json`), `${JSON.stringify({ ...registro, pasos: pasosFinales }, null, 1)}\n`);
            await podar();
          } catch (e) { console.error(`«${descripcion}» se hizo, pero no se pudo guardar en el historial:`, e.message); }
        }
        await unlink(enCurso);
      },
      // Vuelve todo a como estaba antes de empezar. Si no puede, la anotación queda para el próximo arranque.
      async revertir() {
        await deshacerPasos(registro.pasos);
        await unlink(enCurso);
      },
    };
  }

  async function podar() {
    const nombres = (await readdir(DIR_HISTORIAL)).filter((f) => f.endsWith('.json')).sort();
    for (const f of nombres.slice(0, Math.max(0, nombres.length - MAX_HISTORIAL))) await unlink(path.join(DIR_HISTORIAL, f));
  }

  // Al arrancar: cada operación que quedó «en curso» se revierte, salvo que ya esté en el historial (se cortó justo
  // después de terminarla: solo falta quitar la anotación). También se quitan los temporales que dejó una escritura cortada.
  async function recuperar(carpetasDeTemporales = []) {
    const hechas = [];
    let nombres = [];
    try { nombres = await readdir(DIR); } catch { /* sin diario todavía */ }
    for (const f of nombres.filter((x) => /^en-curso-.+\.json$/.test(x)).sort()) {
      const ruta = path.join(DIR, f);
      let registro;
      try { registro = JSON.parse(await readFile(ruta, 'utf8')); } catch {
        hechas.push({ archivo: f, descripcion: '(anotación ilegible)', accion: 'ninguna', mensaje: `No se pudo leer ${f}: revísalo a mano; no se tocó nada.` });
        continue;
      }
      if (await existe(path.join(DIR_HISTORIAL, `${registro.id}.json`))) {
        await unlink(ruta);
        hechas.push({ id: registro.id, descripcion: registro.descripcion, fecha: registro.fecha, accion: 'terminada', mensaje: `«${registro.descripcion}» se había completado; solo faltaba cerrar su anotación.` });
        continue;
      }
      try {
        await deshacerPasos(registro.pasos);
        await unlink(ruta);
        const archivos = new Set(registro.pasos.map((p) => p.archivo ?? p.desde)).size;
        hechas.push({ id: registro.id, descripcion: registro.descripcion, fecha: registro.fecha, accion: 'revertida', mensaje: `«${registro.descripcion}» quedó a medias y se revirtió: ${archivos === 1 ? 'su archivo volvió a como estaba' : `sus ${archivos} archivos volvieron a como estaban`} antes de empezar.` });
      } catch (e) {
        hechas.push({ id: registro.id, descripcion: registro.descripcion, fecha: registro.fecha, accion: 'fallida', mensaje: `«${registro.descripcion}» quedó a medias y no se pudo revertir (${e.message}). La anotación sigue en ${f}.` });
      }
    }
    for (const dir of carpetasDeTemporales) {
      let archivos = [];
      try { archivos = await readdir(dir); } catch { continue; }
      for (const t of archivos.filter((x) => /\.[0-9a-f]{8}\.tmp$/.test(x))) await unlink(path.join(dir, t)).catch(() => {});
    }
    return hechas;
  }

  async function leer(id) {
    if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) return null;
    try { return JSON.parse(await readFile(path.join(DIR_HISTORIAL, `${id}.json`), 'utf8')); } catch { return null; }
  }

  // Si se puede deshacer: cada archivo debe seguir como lo dejó la operación. Devuelve null o { estado, mensaje }.
  // «nombre» dice cómo nombrar un archivo en el mensaje (por ejemplo, con el título del recurso).
  async function comprobar(registro, nombre = (ruta) => ruta) {
    if (registro.deshecha) return { estado: 404, mensaje: 'Esa operación ya se deshizo.' };
    for (const p of registro.pasos) {
      if ('archivo' in p) {
        if ((await leerTexto(absoluta(p.archivo))) !== p.despues) {
          return { estado: 409, mensaje: `No se deshizo: ${nombre(p.archivo, p)} cambió después de esta operación, y deshacerla pisaría ese cambio.` };
        }
      } else if (!(await existe(absoluta(p.hasta))) || (await existe(absoluta(p.desde)))) {
        const enPapelera = p.hasta.startsWith('_papelera/');
        return { estado: 404, mensaje: enPapelera ? `Esa operación ya no se puede deshacer: ${nombre(p.desde, p)} ya no está en la papelera.` : `No se deshizo: ${nombre(p.desde, p)} ya no está donde lo dejó esta operación.` };
      }
    }
    return null;
  }

  async function marcarDeshecha(id) {
    const registro = await leer(id);
    if (!registro) return;
    await escribirSeguro(path.join(DIR_HISTORIAL, `${id}.json`), `${JSON.stringify({ ...registro, deshecha: new Date().toISOString() }, null, 1)}\n`);
  }

  async function historial() {
    let nombres = [];
    try { nombres = await readdir(DIR_HISTORIAL); } catch { return []; }
    const lista = [];
    for (const f of nombres.filter((x) => x.endsWith('.json')).sort().reverse()) {
      try { lista.push(JSON.parse(await readFile(path.join(DIR_HISTORIAL, f), 'utf8'))); } catch { /* una anotación ilegible no se lista */ }
    }
    return lista;
  }

  return { iniciar, recuperar, leer, comprobar, marcarDeshecha, historial, deshacerPasos, absoluta };
}
