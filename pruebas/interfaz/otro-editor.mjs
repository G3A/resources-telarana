// «Otro editor» para la verificación de G-24: cambia archivos de la copia sin pasar por la aplicación, como lo haría
// cualquier editor de texto. verificar.js corre dentro del navegador y no puede escribir archivos, así que se lo pide
// con un metacampo: a un recurso con «editar_por_fuera: "texto"» le quita ese metacampo y le pone ese texto como notas,
// escribiendo el .md directamente. Lo arranca por-fuera.mjs (lo crea preparar.mjs) y termina solo cuando el servidor
// deja de responder.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const CLAVE = 'editar_por_fuera';

// Reescribe el texto del archivo: el metacampo fuera de la línea «metacampos:» y el texto nuevo como cuerpo.
export function editar(texto, nuevo) {
  const m = texto.match(/^(---\r?\n[\s\S]*?\r?\n---\r?\n)/);
  if (!m) return null;
  const cabecera = m[1].replace(/^metacampos: (.*)$/m, (_, json) => {
    const metas = JSON.parse(json);
    delete metas[CLAVE];
    return `metacampos: ${JSON.stringify(metas)}`;
  });
  return `${cabecera}\n${nuevo}\n`;
}

export async function vigilar({ datos, url }) {
  let visto = false, fallas = 0;
  for (;;) {
    try {
      const recursos = await (await fetch(`${url}/api/recursos`)).json();
      visto = true;
      fallas = 0;
      for (const r of recursos.filter((x) => typeof x.metacampos?.[CLAVE] === 'string')) {
        const { archivoMd } = await (await fetch(`${url}/api/recursos/${encodeURIComponent(r.id)}`)).json();
        const ruta = path.join(datos, 'recursos', archivoMd);
        const nuevo = editar(await readFile(ruta, 'utf8'), r.metacampos[CLAVE]);
        if (nuevo) await writeFile(ruta, nuevo, 'utf8');
      }
    } catch {
      if (visto && ++fallas > 20) return; // el servidor se detuvo: termina
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}
