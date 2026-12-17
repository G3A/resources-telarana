// Salud del vault (G-43): lo que hace que un vault se lea mal o no se pueda seguir mejorando, revisado por reglas.
// No escribe nada. Lo usan las pruebas (el vault de ejemplo tiene que salir sano) y este archivo como script:
//   node salud.mjs [carpeta]   → revisa la carpeta de datos (por defecto TELARANA_DATOS o datos/) y dice qué encontró.
// Sale con código 1 si encontró algo, para poder usarlo antes de un commit.

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { leerRecurso } from './servidor.mjs';
import { incrustacionesDe, mencionesDe, crearResolutor, extraerParte } from './web/markdown.js';
import { noCalzan } from './web/metacampos.js';
import { salidasSinFuente } from './web/salidas.js';

const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// Lo que la salida dice de cada regla, para que se pueda explicar y corregir.
export const REGLAS = {
  incrustacionRota: 'Incrustación rota: «![[…]]» apunta a un recurso que no existe, a uno de varios con el mismo título, o a una sección o un bloque que ya no está.',
  mencionRota: 'Link roto: «[[…]]» apunta a un recurso que no existe o a uno de varios con el mismo título.',
  referenciaSinDestino: 'Referencia escrita sin destino: «Ver «Título»» nombra un recurso que no existe. Cámbiala por un link [[…]].',
  relacionRota: 'Relación o tema que no existe: el recurso cuelga de un tema o apunta con una relación a un id que no está.',
  fueraDeTipo: 'Valor fuera de su tipo: el metacampo tiene un tipo (lista, número o fecha) y el valor no calza.',
  valoresParecidos: 'Valores casi iguales: el mismo metacampo tiene valores que solo cambian en el género o el plural, como «cerrado» y «cerrada».',
  temaSinDescripcion: 'Tema sin descripción: quien llega no sabe qué va ahí.',
  abiertoSinRevision: 'Abierto sin fecha de revisión: está «en curso» o «pendiente» y nada avisa cuándo volver a mirarlo.',
  salidaSinFuente: 'Salida sin fuente: un apunte del tema «Salidas» no enlaza ni incrusta ningún otro recurso que exista. Una respuesta guardada dice en qué se apoya (G-61).',
};

const ABIERTOS = new Set(['en curso', 'pendiente']);
// «cerrado», «cerrada» y «cerrados» comparten raíz; «hecha» y «hecho», también.
const raiz = (v) => plano(v).replace(/(os|as|o|a|s)$/, '');

// recursos: [{ id, tipo, titulo, archivo, padres, relaciones, metacampos, cuerpo, revisar, archivado }]
// tipos: los metacampos con tipo de la carpeta (_metacampos.json). Devuelve { revisados, hallazgos: [{ regla, id, titulo, detalle }] }.
export function saludDe(recursos, { tipos = {} } = {}) {
  const lista = [...recursos];
  const porId = new Map(lista.map((r) => [r.id, r]));
  const resolver = crearResolutor(lista);
  const titulos = new Set(lista.map((r) => plano(r.titulo)));
  const hallazgos = [];
  const anotar = (regla, r, detalle) => hallazgos.push({ regla, id: r.id, titulo: r.titulo, detalle });

  for (const r of lista) {
    const cuerpo = String(r.cuerpo ?? '');
    for (const ref of incrustacionesDe(cuerpo)) {
      const escrito = `${ref.destino}${ref.seccion ? `#${ref.seccion}` : ''}${ref.bloque ? `#^${ref.bloque}` : ''}`;
      const destino = resolver(ref.destino);
      if (!destino) anotar('incrustacionRota', r, `«${escrito}»: el destino no existe`);
      else if (destino.ambiguo) anotar('incrustacionRota', r, `«${escrito}»: hay ${destino.ambiguo} recursos con ese título`);
      else if (destino.id && (ref.seccion || ref.bloque) && extraerParte(porId.get(destino.id).cuerpo, ref) === null) {
        anotar('incrustacionRota', r, `«${escrito}»: esa ${ref.bloque ? 'parte' : 'sección'} no existe en «${porId.get(destino.id).titulo}»`);
      } else if (destino.id && ref.pagina && porId.get(destino.id).tipo !== 'pdf') anotar('incrustacionRota', r, `«${escrito}»: pide una página y no es un PDF`);
    }
    for (const ref of mencionesDe(cuerpo)) {
      const destino = resolver(ref.destino);
      if (!destino) anotar('mencionRota', r, `«${ref.destino}»: el destino no existe`);
      else if (destino.ambiguo) anotar('mencionRota', r, `«${ref.destino}»: hay ${destino.ambiguo} recursos con ese título`);
    }
    for (const m of cuerpo.matchAll(/\b[Vv]er «([^»]+)»/g)) {
      if (!titulos.has(plano(m[1]))) anotar('referenciaSinDestino', r, `«${m[1]}»`);
    }
    for (const p of r.padres ?? []) if (!porId.has(p)) anotar('relacionRota', r, `cuelga del tema ${p}, que no existe`);
    for (const x of r.relaciones ?? []) if (x && typeof x.a === 'string' && !porId.has(x.a)) anotar('relacionRota', r, `«${x.tipo}» apunta a ${x.a}, que no existe`);
    if (r.tipo === 'tema' && !cuerpo.trim()) anotar('temaSinDescripcion', r, 'sin descripción');
    const estado = r.metacampos?.estado;
    if (typeof estado === 'string' && ABIERTOS.has(plano(estado)) && !r.revisar && !r.archivado) anotar('abiertoSinRevision', r, `estado «${estado}»`);
  }

  // G-61: una salida del bibliotecario sin ninguna fuente. Un link roto ya salió arriba; aquí cuenta que no quede ninguno bueno.
  for (const s of salidasSinFuente(lista)) anotar('salidaSinFuente', s, 'ningún link [[…]] lleva a otro recurso');

  for (const [clave, malos] of Object.entries(noCalzan(lista, tipos))) {
    for (const x of malos) anotar('fueraDeTipo', porId.get(x.id), `${clave}: «${x.valor}» ${x.motivo}`);
  }

  // Valores casi iguales: por cada metacampo (sin mayúsculas ni tildes en el nombre), los valores de texto por su raíz.
  const valores = new Map(); // clave plana → raíz → Map(valor plano → [recursos])
  for (const r of lista) for (const [k, v] of Object.entries(r.metacampos ?? {})) {
    if (typeof v !== 'string' || !v.trim()) continue;
    const porRaiz = valores.get(plano(k)) ?? valores.set(plano(k), new Map()).get(plano(k));
    const formas = porRaiz.get(raiz(v)) ?? porRaiz.set(raiz(v), new Map()).get(raiz(v));
    (formas.get(plano(v)) ?? formas.set(plano(v), []).get(plano(v))).push({ r, k, v });
  }
  for (const porRaiz of valores.values()) for (const formas of porRaiz.values()) {
    if (formas.size < 2) continue;
    const todas = [...formas.values()];
    const nombres = todas.map((g) => `«${g[0].v}» (${g.length})`).join(', ');
    // Se anotan los de la forma menos usada: son los que habría que cambiar.
    const menos = todas.sort((a, b) => a.length - b.length).slice(0, -1).flat();
    for (const { r, k } of menos) anotar('valoresParecidos', r, `${k}: ${nombres}`);
  }

  return { revisados: lista.length, hallazgos };
}

// Lee una carpeta de datos como la lee el servidor: recursos/*.md y _metacampos.json.
export async function leerCarpeta(datos) {
  const dir = path.join(datos, 'recursos');
  const recursos = [];
  for (const nombre of (await readdir(dir)).filter((n) => n.endsWith('.md'))) {
    const { campos, cuerpo } = leerRecurso(await readFile(path.join(dir, nombre), 'utf8'));
    if (typeof campos.id === 'string') recursos.push({ ...campos, cuerpo, archivoMd: nombre }); // archivoMd: lo usa bibliotecario.mjs (G-59)
  }
  let tipos = {};
  try { tipos = JSON.parse(await readFile(path.join(datos, '_metacampos.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return { recursos, tipos };
}

export function informe({ revisados, hallazgos }) {
  if (!hallazgos.length) return `Sano: ${revisados} recursos revisados, nada que corregir.`;
  const lineas = [`${hallazgos.length} hallazgos en ${revisados} recursos:`];
  for (const regla of Object.keys(REGLAS)) {
    const de = hallazgos.filter((h) => h.regla === regla);
    if (!de.length) continue;
    lineas.push('', `${REGLAS[regla]} (${de.length})`);
    for (const h of de) lineas.push(`  - ${h.titulo}: ${h.detalle}`);
  }
  return lineas.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const raizProyecto = path.dirname(fileURLToPath(import.meta.url));
  const datos = path.resolve(process.argv[2] ?? process.env.TELARANA_DATOS ?? path.join(raizProyecto, 'datos'));
  const { recursos, tipos } = await leerCarpeta(datos);
  const resultado = saludDe(recursos, { tipos });
  console.log(informe(resultado));
  process.exitCode = resultado.hallazgos.length ? 1 : 0;
}
