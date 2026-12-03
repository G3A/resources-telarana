// «Otro editor» para la verificación de G-24, G-23 y G-30: cambia archivos de la copia sin pasar por la aplicación, como
// lo haría cualquier editor de texto, el explorador de archivos o el script de enlaces. verificar.js corre dentro del
// navegador y no puede escribir archivos, así que se lo pide con metacampos de un recurso:
// - «editar_por_fuera: "texto"»: le pone ese texto como notas, escribiendo el .md directamente (G-24);
// - «soltar_en_entrada: "[{ nombre, texto }]"»: escribe esos archivos en la carpeta de entrada (G-23);
// - «quitar_de_entrada: "nombre"»: borra ese archivo de la carpeta de entrada (G-23);
// - «poner_campo: "{ campo: valor }"»: escribe esos campos en el frontmatter, como el script de enlaces (G-30).
// En todos los casos quita el metacampo del .md del recurso. Lo arranca por-fuera.mjs (lo crea preparar.mjs) y termina
// solo cuando el servidor deja de responder.

import { readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';

const CLAVES = ['editar_por_fuera', 'soltar_en_entrada', 'quitar_de_entrada', 'poner_campo'];

// Reescribe el texto del archivo: sin esos metacampos en la línea «metacampos:», con los campos dados (reemplazando los
// que ya estaban) y, si se da, con otro cuerpo.
export function editar(texto, nuevo = null, campos = {}) {
  const m = texto.match(/^(---\r?\n[\s\S]*?\r?\n)---\r?\n([\s\S]*)$/);
  if (!m) return null;
  const lineas = m[1].split(/\r?\n/).filter((l) => l !== '' && !Object.keys(campos).some((k) => l.startsWith(`${k}: `)))
    .map((l) => {
      if (!l.startsWith('metacampos: ')) return l;
      const metas = JSON.parse(l.slice('metacampos: '.length));
      for (const k of CLAVES) delete metas[k];
      return `metacampos: ${JSON.stringify(metas)}`;
    });
  for (const [k, v] of Object.entries(campos)) lineas.push(`${k}: ${JSON.stringify(v)}`);
  const cabecera = `${lineas.join('\n')}\n---\n`;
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
        const campos = typeof m.poner_campo === 'string' ? JSON.parse(m.poner_campo) : {};
        const nuevo = editar(await readFile(ruta, 'utf8'), typeof m.editar_por_fuera === 'string' ? m.editar_por_fuera : null, campos);
        if (nuevo) await writeFile(ruta, nuevo, 'utf8');
      }
    } catch {
      if (visto && ++fallas > 20) return; // el servidor se detuvo: termina
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}
