// Une recursos que deberían ser uno solo:
//  1) respuestas en las que citaste otro mensaje tuyo → el comentario pasa a las notas del recurso citado
//  2) links con la misma dirección → queda uno, con todas las notas y fechas
// Uso: node unir.mjs            → solo muestra lo que haría
//      node unir.mjs --aplicar  → lo hace
// No borra nada: los archivos que sobran se mueven a datos/_papelera/.

import { readdir, readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { analizarMensaje, tituloDeUrl } from './extraer.mjs';
import { leerRecurso, escribirRecurso } from './servidor.mjs';
import { respaldar } from './respaldo.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));

// ---------- Reglas (sin leer ni escribir archivos) ----------
// Trabajan sobre un «plan» en memoria: los recursos leídos y lo que se va decidiendo con ellos.

// El mensaje de Teams y la fecha de los que salió un recurso, leídos de su bloque «origen».
export function datosDeOrigen(r) {
  const origen = Object.fromEntries((r.bloques?.origen ?? []).map((l) => l.trim().split(/: (.*)/s).slice(0, 2)));
  const leer = (v) => { try { return JSON.parse(v); } catch { return v ?? ''; } };
  return { mensaje: leer(origen.mensaje_id), fecha: leer(origen.fecha) || r.campos.creado || '' };
}

export const dia = (f) => String(f).slice(0, 10);

// El cuerpo con un párrafo más al final; igual que estaba si el párrafo viene vacío o ya está.
export function conNota(cuerpo, texto) {
  const actual = String(cuerpo ?? '').trim();
  if (!texto || actual.includes(texto)) return cuerpo ?? '';
  return actual ? `${actual}\n\n${texto}` : texto;
}

// lista: [{ archivo, r }]. Devuelve el plan vacío, con los recursos por id y agrupados por mensaje.
export function nuevoPlan(lista) {
  const recursos = new Map();
  for (const { archivo, r } of lista) recursos.set(r.campos.id, { archivo, r, ...datosDeOrigen(r) });
  const porMensaje = new Map();
  for (const x of recursos.values()) {
    if (!x.mensaje) continue;
    if (!porMensaje.has(x.mensaje)) porMensaje.set(x.mensaje, []);
    porMensaje.get(x.mensaje).push(x);
  }
  for (const grupo of porMensaje.values()) grupo.sort((a, b) => a.r.campos.id.localeCompare(b.r.campos.id));
  return {
    recursos, porMensaje,
    cambiados: new Set(), // recursos a reescribir
    retirados: new Map(), // id retirado → id que lo reemplaza
    informe: { citas: { encontradas: 0, unidas: 0, anidadas: 0, sinDestino: 0 }, duplicados: { direcciones: 0, copiasRetiradas: 0 }, reapuntados: 0 },
  };
}

function agregarNota(plan, x, texto) {
  x.r.cuerpo = conNota(x.r.cuerpo, texto);
  plan.cambiados.add(x);
}

// 1) Respuestas que citan otro mensaje: un texto pasa a ser nota del recurso citado y se retira;
// un link o una imagen se conserva y se anida bajo el citado.
export function unirCitas(plan, mensajes) {
  const { porMensaje, retirados, cambiados, informe } = plan;
  for (const m of mensajes) {
    const citas = (m.attachments ?? []).filter((a) => a.contentType === 'messageReference');
    if (!citas.length || m.deletedDateTime) continue;
    informe.citas.encontradas++;
    const propios = (porMensaje.get(String(m.id)) ?? []).filter((x) => !retirados.has(x.r.campos.id));
    const destino = citas.map((c) => (porMensaje.get(String(c.id)) ?? []).find((x) => !retirados.has(x.r.campos.id))).find(Boolean);
    if (!destino || !propios.length) { informe.citas.sinDestino++; continue; }
    for (const x of propios) {
      if (x.r.campos.tipo === 'texto') {
        agregarNota(plan, destino, `Comentario del ${dia(m.createdDateTime)}:\n${analizarMensaje(m).texto}`);
        retirados.set(x.r.campos.id, destino.r.campos.id);
        informe.citas.unidas++;
      } else {
        x.r.campos.padres = [...new Set([...(x.r.campos.padres ?? []), destino.r.campos.id])];
        cambiados.add(x);
        informe.citas.anidadas++;
      }
    }
  }
  return plan;
}

// 2) Links con la misma dirección: queda el más antiguo, con las notas, fechas, padres y metacampos de las copias.
export function unirDuplicados(plan) {
  const { recursos, retirados, cambiados, informe } = plan;
  const porUrl = new Map();
  for (const x of recursos.values()) {
    const c = x.r.campos;
    if (c.tipo !== 'link' || typeof c.url !== 'string' || retirados.has(c.id)) continue;
    if (!porUrl.has(c.url)) porUrl.set(c.url, []);
    porUrl.get(c.url).push(x);
  }
  for (const [url, grupo] of porUrl) {
    if (grupo.length < 2) continue;
    informe.duplicados.direcciones++;
    grupo.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    const [principal, ...copias] = grupo;
    const p = principal.r.campos;
    const fechas = new Set(p.tambien_guardado ?? []);
    for (const copia of copias) {
      const c = copia.r.campos;
      const nota = copia.r.cuerpo.trim();
      if (nota) agregarNota(plan, principal, principal.r.cuerpo.includes(nota) ? '' : `Nota del ${dia(copia.fecha)}:\n${nota}`);
      if (copia.fecha) fechas.add(copia.fecha);
      p.padres = [...new Set([...(p.padres ?? []), ...(c.padres ?? [])])];
      p.metacampos = { ...(c.metacampos ?? {}), ...(p.metacampos ?? {}) };
      const tituloFlojo = p.titulo === tituloDeUrl(url) || p.vista_previa?.titulo_deducido;
      if (tituloFlojo && c.titulo && c.titulo !== tituloDeUrl(url) && !c.vista_previa?.titulo_deducido) p.titulo = c.titulo;
      if ((!p.vista_previa || p.vista_previa.error) && c.vista_previa && !c.vista_previa.error) p.vista_previa = c.vista_previa;
      retirados.set(c.id, p.id);
      informe.duplicados.copiasRetiradas++;
    }
    p.tambien_guardado = [...fechas].sort();
    cambiados.add(principal);
  }
  return plan;
}

// El id que queda en pie al seguir la cadena de retirados (a → b → c). Tolera ciclos.
export function idFinal(retirados, id) {
  let actual = id;
  const vistos = new Set();
  while (retirados.has(actual) && !vistos.has(actual)) { vistos.add(actual); actual = retirados.get(actual); }
  return actual;
}

// 3) Quien tenía de padre a un retirado pasa a colgar del que lo reemplaza; nadie queda como su propio padre.
export function reapuntar(plan) {
  const { recursos, retirados, cambiados, informe } = plan;
  for (const x of recursos.values()) {
    const c = x.r.campos;
    if (retirados.has(c.id) || !Array.isArray(c.padres) || !c.padres.some((p) => retirados.has(p))) continue;
    c.padres = [...new Set(c.padres.map((p) => idFinal(retirados, p)))].filter((p) => p !== c.id);
    cambiados.add(x);
    informe.reapuntados++;
  }
  for (const x of cambiados) if (!retirados.has(x.r.campos.id)) x.r.campos.padres = (x.r.campos.padres ?? []).filter((p) => p !== x.r.campos.id);
  return plan;
}

// Las tres etapas en orden. Devuelve el plan con «aEscribir»: los recursos cambiados que siguen en pie.
export function planificar(lista, mensajes = []) {
  const plan = reapuntar(unirDuplicados(unirCitas(nuevoPlan(lista), mensajes)));
  plan.aEscribir = [...plan.cambiados].filter((x) => !plan.retirados.has(x.r.campos.id));
  return plan;
}

// ---------- Ejecución ----------

async function principal() {
  const DATOS = process.env.TELARANA_DATOS ? path.resolve(process.env.TELARANA_DATOS) : path.join(RAIZ, 'datos');
  const DIR = path.join(DATOS, 'recursos');
  const PAPELERA = path.join(DATOS, '_papelera');
  const CRUDO = path.join(DATOS, '_crudo');
  const aplicar = process.argv.includes('--aplicar');

  const lista = [];
  for (const archivo of await readdir(DIR)) {
    if (!archivo.endsWith('.md')) continue;
    lista.push({ archivo, r: leerRecurso(await readFile(path.join(DIR, archivo), 'utf8')) });
  }
  const mensajes = [];
  try {
    for (const f of (await readdir(CRUDO)).sort()) mensajes.push(...JSON.parse(await readFile(path.join(CRUDO, f), 'utf8')));
  } catch { console.log('No encontré datos/_crudo; se omite la unión de mensajes citados.'); }

  const { recursos, retirados, informe, aEscribir } = planificar(lista, mensajes);
  console.log(aplicar ? 'Aplicando cambios…' : 'Simulación: no se escribió nada. Usa --aplicar para hacerlo.');
  console.table({
    'Respuestas que citan otro mensaje': informe.citas.encontradas,
    'Comentarios pasados a las notas del recurso citado': informe.citas.unidas,
    'Respuestas con link o imagen, anidadas bajo el citado': informe.citas.anidadas,
    'Citas sin recurso de destino (mensaje borrado o vacío)': informe.citas.sinDestino,
    'Direcciones repetidas': informe.duplicados.direcciones,
    'Copias retiradas': informe.duplicados.copiasRetiradas,
    'Recursos que apuntaban a uno retirado y se corrigieron': informe.reapuntados,
    'Archivos que se reescriben': aEscribir.length,
    'Archivos que van a la papelera': retirados.size,
  });

  if (aplicar && (aEscribir.length || retirados.size)) {
    try {
      const { carpeta } = await respaldar(DATOS, 'unir');
      console.log(`Respaldo: ${carpeta}`);
    } catch (e) { console.error(e.message); process.exit(1); }
    await mkdir(PAPELERA, { recursive: true });
    for (const x of aEscribir) {
      const destino = path.join(DIR, x.archivo);
      await writeFile(`${destino}.tmp`, escribirRecurso(x.r), 'utf8');
      await rename(`${destino}.tmp`, destino);
    }
    for (const id of retirados.keys()) {
      const x = recursos.get(id);
      await rename(path.join(DIR, x.archivo), path.join(PAPELERA, x.archivo));
    }
    console.log(`Listo. Recursos ahora: ${recursos.size - retirados.size}. Los retirados están en ${PAPELERA}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
