// G-45 · Un solo servidor por carpeta de datos (ADR 0029). Dos servidores sobre la misma carpeta (el contenedor y un
// `node servidor.mjs` olvidado en una consola) se pisarían el índice, el diario de operaciones y «Deshacer».
//
// El servidor deja `_servidor.lock` en la carpeta de datos con su equipo, su proceso y un contador de latidos que sube
// cada `latido` ms. Otro servidor que encuentra el archivo decide si su dueño sigue vivo:
//   - mismo equipo: pregunta al sistema si el proceso existe (inmediato);
//   - otro equipo (el contenedor frente a Windows): lee el contador dos veces, con un latido y medio de distancia. Si no
//     subió, el dueño murió sin soltarlo. Se compara el contador y no la fecha del archivo, porque el reloj del
//     contenedor y el de Windows pueden no coincidir (Docker Desktop se desfasa tras suspender el equipo).

import { readFile, writeFile, unlink, rename } from 'node:fs/promises';
import { unlinkSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ARCHIVO = '_servidor.lock';
export const LATIDO = 10_000;

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function leer(ruta) {
  try { return JSON.parse(await readFile(ruta, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return undefined; return null; } // null: ilegible
}

function procesoVivo(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

export class CarpetaOcupada extends Error {
  constructor(otro, ruta) {
    const quien = otro?.equipo ? `el proceso ${otro.pid} en «${otro.equipo}»` : 'otro servidor';
    super(`Esta carpeta de datos ya la usa ${quien}${otro?.desde ? `, desde ${otro.desde}` : ''}. Detén ese servidor antes de abrir otro sobre la misma carpeta (si estás seguro de que no hay ninguno, borra ${ruta}).`);
    this.code = 'ELOCKED';
    this.otro = otro;
  }
}

// ¿Sigue vivo el dueño del cerrojo que se encontró? «actual» es lo leído (null si el archivo no se pudo leer).
async function duenoVivo(ruta, actual, latido) {
  if (actual && actual.equipo === os.hostname()) return actual.pid !== process.pid && procesoVivo(actual.pid);
  // Otro equipo, o un archivo a medio escribir: se mira si el contador se mueve.
  await pausa(latido * 1.5);
  const despues = await leer(ruta);
  if (despues === undefined) return false; // lo soltó mientras se esperaba
  return JSON.stringify(despues) !== JSON.stringify(actual);
}

// Toma el cerrojo o lanza CarpetaOcupada. Devuelve { soltar, soltarYa } (el segundo, sincrónico, para las señales).
export async function tomarCerrojo(datos, { latido = LATIDO } = {}) {
  const ruta = path.join(datos, ARCHIVO);
  const yo = { pid: process.pid, equipo: os.hostname(), desde: new Date().toISOString(), latidos: 0 };
  for (let intento = 0; ; intento++) {
    try {
      await writeFile(ruta, JSON.stringify(yo), { flag: 'wx' });
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const otro = await leer(ruta);
      if (otro === undefined) continue; // se soltó entre medio
      if (intento > 0 || await duenoVivo(ruta, otro, latido)) throw new CarpetaOcupada(otro, ruta);
      await unlink(ruta).catch(() => {}); // abandonado: se reemplaza
    }
  }
  const esMio = (x) => x && x.pid === yo.pid && x.equipo === yo.equipo && x.desde === yo.desde;
  let soltado = false;
  const reloj = setInterval(async () => {
    yo.latidos++;
    try {
      const tmp = `${ruta}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(yo));
      if (!soltado) await rename(tmp, ruta); else await unlink(tmp);
    } catch { /* un latido perdido no importa: se pierden tres antes de que otro lo dé por muerto */ }
  }, latido);
  reloj.unref();
  return {
    ruta,
    // G-60: el servidor anota aquí en qué puerto atiende, para que `bibliotecario.mjs guardar` encuentre al servidor que
    // tiene abierta esta carpeta. Se escribe en el momento y va en cada latido.
    async anotar(extra) {
      Object.assign(yo, extra);
      if (soltado) return;
      const tmp = `${ruta}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(yo));
      if (!soltado) await rename(tmp, ruta); else await unlink(tmp).catch(() => {});
    },
    async soltar() {
      if (soltado) return;
      soltado = true;
      clearInterval(reloj);
      if (esMio(await leer(ruta))) await unlink(ruta).catch(() => {});
    },
    soltarYa() {
      if (soltado) return;
      soltado = true;
      clearInterval(reloj);
      try { if (esMio(JSON.parse(readFileSync(ruta, 'utf8')))) unlinkSync(ruta); } catch { /* ya no estaba */ }
    },
  };
}
