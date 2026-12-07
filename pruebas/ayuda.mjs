// Apoyo para las pruebas: cada una arranca el servidor sobre una carpeta temporal, nunca sobre datos/.

import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { iniciar } from '../servidor.mjs';

// Texto de un recurso tal como lo dejan extraer.mjs y el servidor.
export function md(campos, cuerpo = '', origen = null) {
  const lineas = ['---', ...Object.entries(campos).map(([k, v]) => `${k}: ${JSON.stringify(v)}`)];
  if (origen) lineas.push('origen:', '  fuente: teams', `  mensaje_id: ${JSON.stringify(origen.mensaje_id)}`, `  fecha: ${JSON.stringify(origen.fecha)}`);
  lineas.push('---', '', cuerpo, '');
  return lineas.join('\n');
}

export async function carpetaDePrueba(recursos = {}, otros = {}) {
  const datos = await mkdtemp(path.join(os.tmpdir(), 'telarana-prueba-'));
  await mkdir(path.join(datos, 'recursos'), { recursive: true });
  await mkdir(path.join(datos, 'imagenes'), { recursive: true });
  for (const [nombre, texto] of Object.entries(recursos)) await writeFile(path.join(datos, 'recursos', nombre), texto, 'utf8');
  for (const [relativo, contenido] of Object.entries(otros)) {
    await mkdir(path.dirname(path.join(datos, relativo)), { recursive: true });
    await writeFile(path.join(datos, relativo), contenido);
  }
  return datos;
}

// G-55: el respaldo automático del servidor va a una carpeta temporal propia, nunca a respaldos/ del proyecto.
export async function arrancar(recursos = {}, { otros = {}, ...opciones } = {}) {
  const datos = await carpetaDePrueba(recursos, otros);
  const respaldos = await mkdtemp(path.join(os.tmpdir(), 'telarana-respaldos-'));
  const conRespaldo = (o) => ({ ...o, respaldo: { base: respaldos, ...o.respaldo } });
  let s = await iniciar(conRespaldo({ datos, puerto: 0, ...opciones }));
  const pedir = async (ruta, { metodo = 'GET', cuerpo, cabeceras, binario } = {}) => {
    const r = await fetch(s.url + ruta, {
      method: metodo,
      headers: { ...(metodo === 'GET' ? {} : { 'X-Telarana': '1', 'Content-Type': binario ? 'application/octet-stream' : 'application/json' }), ...cabeceras },
      body: binario ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)),
    });
    const texto = await r.text();
    let datosJson = null;
    try { datosJson = JSON.parse(texto); } catch { /* no era JSON */ }
    return { estado: r.status, datos: datosJson, texto, cabeceras: r.headers };
  };
  return {
    ...s, datos, respaldos, pedir,
    // Cierra y vuelve a arrancar sobre la misma carpeta, como un reinicio. «entre» corre con el servidor cerrado
    // (por ejemplo, para dejar una operación a medias). Devuelve lo que devuelve iniciar().
    async reiniciar(nuevas = {}, entre = null) {
      await s.cerrar();
      if (entre) await entre();
      s = await iniciar(conRespaldo({ datos, puerto: 0, ...nuevas }));
      return s;
    },
    leer: (nombre) => readFile(path.join(datos, 'recursos', nombre), 'utf8'),
    listar: (sub) => readdir(path.join(datos, sub)).catch(() => []),
    escribir: (nombre, texto) => writeFile(path.join(datos, 'recursos', nombre), texto, 'utf8'),
    async terminar() { await s.cerrar(); await rm(datos, { recursive: true, force: true }); await rm(respaldos, { recursive: true, force: true }); },
  };
}

// Tres temas (uno anidado) y recursos de cada tipo: el punto de partida de casi todas las pruebas.
export function ejemplo() {
  const origen = (n) => ({ mensaje_id: `170000000000${n}`, fecha: `2026-11-0${n}T10:00:00Z` });
  return {
    'Arquitectura.md': md({ id: 'tema-a', tipo: 'tema', titulo: 'Arquitectura', padres: [], metacampos: {} }),
    'Hexagonal.md': md({ id: 'tema-b', tipo: 'tema', titulo: 'Hexagonal', padres: ['tema-a'], metacampos: {} }),
    'Pruebas.md': md({ id: 'tema-c', tipo: 'tema', titulo: 'Pruebas', padres: [], metacampos: {} }),
    'c4 (1).md': md({ id: 'r1', tipo: 'link', titulo: 'Guía del modelo C4', url: 'https://c4model.com/', padres: ['tema-a'], metacampos: { prioridad: 'alta' }, clasificado_por: 'palabras', campo_raro: [1, 2] }, 'Mi nota sobre C4.', origen(1)),
    'puertos (2).md': md({ id: 'r2', tipo: 'link', titulo: 'Puertos y adaptadores', url: 'https://example.org/puertos', padres: ['tema-b', 'tema-c'], metacampos: {}, clasificado_por: 'cercania' }, '', origen(2)),
    'suelto (3).md': md({ id: 'r3', tipo: 'texto', titulo: 'Texto suelto', padres: [], metacampos: {} }, 'Algo que escribí.', origen(3)),
    'imagen (4).md': md({ id: 'r4', tipo: 'imagen', titulo: 'Imagen del 2026-11-04', archivo: 'imagenes/aaaa.png', hash: 'aaaa', padres: [], metacampos: {} }, '![[aaaa.png]]', origen(4)),
  };
}

export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('datos de una imagen de prueba')]);
export const PDF = Buffer.from('%PDF-1.4\n% documento de prueba\n');
