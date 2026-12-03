// «Otro editor» para la verificación de G-24 y G-23: cambia archivos de la copia sin pasar por la aplicación, como lo
// haría cualquier editor de texto o el explorador de archivos. verificar.js corre dentro del navegador y no puede escribir
// archivos, así que se lo pide con metacampos de un recurso:
// - «editar_por_fuera: "texto"»: le pone ese texto como notas, escribiendo el .md directamente (G-24);
// - «soltar_en_entrada: "[{ nombre, texto }]"»: escribe esos archivos en la carpeta de entrada (G-23);
// - «quitar_de_entrada: "nombre"»: borra ese archivo de la carpeta de entrada (G-23).
// En todos los casos quita el metacampo del .md del recurso. Lo arranca por-fuera.mjs (lo crea preparar.mjs) y termina
// solo cuando el servidor deja de responder.

import { readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';

const CLAVES = ['editar_por_fuera', 'soltar_en_entrada', 'quitar_de_entrada'];

// Reescribe el texto del archivo: sin esos metacampos en la línea «metacampos:» y, si se da, con otro cuerpo.
export function editar(texto, nuevo = null) {
  const m = texto.match(/^(---\r?\n[\s\S]*?\r?\n---\r?\n)([\s\S]*)$/);
  if (!m) return null;
  const cabecera = m[1].replace(/^metacampos: (.*)$/m, (_, json) => {
    const metas = JSON.parse(json);
    for (const k of CLAVES) delete metas[k];
    return `metacampos: ${JSON.stringify(metas)}`;
  });
  return nuevo === null ? `${cabecera}${m[2]}` : `${cabecera}\n${nuevo}\n`;
}

const nombreSimple = (n) => typeof n === 'string' && n && !/[\\/]/.test(n) && n !== '.' && n !== '..';

export async function vigilar({ datos, url }) {
  let visto = false, fallas = 0;
  for (;;) {
    try {
      const recursos = await (await fetch(`${url}/api/recursos`)).json();
      visto = true;
      fallas = 0;
      for (const r of recursos.filter((x) => CLAVES.some((k) => typeof x.metacampos?.[k] === 'string'))) {
        const m = r.metacampos;
        if (typeof m.soltar_en_entrada === 'string') {
          for (const { nombre, texto } of JSON.parse(m.soltar_en_entrada)) if (nombreSimple(nombre)) await writeFile(path.join(datos, 'entrada', nombre), String(texto), 'utf8');
        }
        if (nombreSimple(m.quitar_de_entrada)) await unlink(path.join(datos, 'entrada', m.quitar_de_entrada)).catch(() => {});
        const { archivoMd } = await (await fetch(`${url}/api/recursos/${encodeURIComponent(r.id)}`)).json();
        const ruta = path.join(datos, 'recursos', archivoMd);
        const nuevo = editar(await readFile(ruta, 'utf8'), typeof m.editar_por_fuera === 'string' ? m.editar_por_fuera : null);
        if (nuevo) await writeFile(ruta, nuevo, 'utf8');
      }
    } catch {
      if (visto && ++fallas > 20) return; // el servidor se detuvo: termina
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}
