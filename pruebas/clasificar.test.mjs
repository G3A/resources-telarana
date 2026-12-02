// Pruebas de las reglas de clasificar.mjs (G-08.1): palabras clave con más peso en el título
// y tema por cercanía de 5 minutos. Primero cada función, después el script completo sobre una carpeta temporal.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMAS, PESOS, MINUTOS_VECINO, normal, puntuar, partesDe, fechaDe, enBandeja, porPalabras, porCercania, clasificar } from '../clasificar.mjs';
import { leerRecurso } from '../servidor.mjs';
import { carpetaDePrueba, md } from './ayuda.mjs';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ejecutar = promisify(execFile);

const BASE = Date.parse('2026-11-28T14:00:00Z');
const minuto = (n) => new Date(BASE + n * 60_000).toISOString();
const origen = (id, fecha) => ({ mensaje_id: id, fecha });
// Un recurso leído como lo lee el script: { archivo, r, t }.
const recurso = (id, campos = {}, cuerpo = '', fecha = null) => {
  const r = leerRecurso(md({ id, tipo: 'link', titulo: id, padres: [], metacampos: {}, ...campos }, cuerpo, fecha ? origen(id, fecha) : null));
  return { archivo: `${id}.md`, r, t: fechaDe(r) };
};
const temaDe = (asignado, x) => asignado.get(x)?.tema.id;

// ---------- Funciones ----------

test('normal pasa a minúsculas y quita las tildes', () => {
  assert.equal(normal('Gestión del CONOCIMIENTO'), 'gestion del conocimiento');
  assert.equal(normal(undefined), '');
});

test('el título pesa 3, la dirección 2, la nota y la página 1', () => {
  assert.deepEqual(PESOS, { titulo: 3, direccion: 2, nota: 1, pagina: 1 });
  const { r } = recurso('x', { titulo: 'Guía de Docker', url: 'https://www.ejemplo.com/blog/spring-boot_3', vista_previa: { titulo: 'Título OG', descripcion: 'Descripción' } }, 'Mi nota');
  assert.deepEqual(partesDe(r), [
    ['guia de docker', 3],
    ['www ejemplo com  blog spring boot 3', 2],
    ['mi nota\n', 1],
    ['titulo og descripcion', 1],
  ]);
  // Una vista previa con error no aporta texto.
  const conError = recurso('y', { vista_previa: { error: 'no respondió', titulo: 'kafka' } }).r;
  assert.deepEqual(partesDe(conError).at(-1), [' ', 1]);
});

test('una palabra en el título gana a dos en la nota (3 contra 2)', () => {
  const x = recurso('x', { titulo: 'Guía de Docker' }, 'Con JPA y Hibernate');
  assert.equal(puntuar(partesDe(x.r)).tema.id, 'tema-devops');
  assert.equal(puntuar(partesDe(x.r)).puntos, 3);
});

test('a igual puntaje gana el tema que va primero en la lista; con más puntos gana el otro', () => {
  const orden = TEMAS.map((t) => t.id);
  assert.ok(orden.indexOf('tema-datos') < orden.indexOf('tema-devops'));
  const empate = recurso('x', { titulo: 'Guía de Docker' }, 'JPA, Hibernate y Flyway'); // 3 contra 3
  assert.equal(puntuar(partesDe(empate.r)).tema.id, 'tema-datos');
  const masNota = recurso('y', { titulo: 'Guía de Docker' }, 'JPA, Hibernate, Flyway y Liquibase'); // 3 contra 4
  assert.equal(puntuar(partesDe(masNota.r)).tema.id, 'tema-datos');
  const soloTitulo = recurso('z', { titulo: 'Guía de Docker' }, 'JPA'); // 3 contra 1
  assert.equal(puntuar(partesDe(soloTitulo.r)).tema.id, 'tema-devops');
});

test('cada clave cuenta una vez por parte, no por cada aparición', () => {
  const x = recurso('x', { titulo: 'Notas' }, 'docker docker docker docker');
  assert.equal(puntuar(partesDe(x.r)).puntos, 1);
});

test('una clave solo coincide como palabra entera', () => {
  // «ia» no está dentro de «multimedia» ni «api» dentro de «capital».
  assert.equal(puntuar([[normal('Multimedia y capital'), 3]]), null);
  assert.equal(puntuar([[normal('Agentes de IA'), 3]]).tema.id, 'tema-ia');
});

test('fechaDe lee la fecha del origen, si no la de «creado», y si no da 0', () => {
  assert.equal(recurso('a', {}, '', minuto(3)).t, BASE + 3 * 60_000);
  assert.equal(recurso('b', { creado: minuto(7) }).t, BASE + 7 * 60_000);
  assert.equal(recurso('c').t, 0);
});

test('la Bandeja son los recursos sin padre que no son temas', () => {
  const lista = [recurso('suelto'), recurso('anidado', { padres: ['tema-x'] }), recurso('tema-x', { tipo: 'tema' })];
  assert.deepEqual(enBandeja(lista).map((x) => x.r.campos.id), ['suelto']);
});

test('porPalabras solo asigna lo que coincide y lo marca como «palabras»', () => {
  const con = recurso('con', { titulo: 'Guía de Docker' });
  const sin = recurso('sin', { titulo: 'Una receta de cocina' });
  const asignado = porPalabras([con, sin]);
  assert.deepEqual([...asignado.values()].map((a) => [a.tema.id, a.metodo]), [['tema-devops', 'palabras']]);
  assert.equal(asignado.has(sin), false);
});

test(`lo que no tuvo palabras toma el tema de un vecino a ${MINUTOS_VECINO} minutos o menos`, () => {
  const ancla = recurso('ancla', { titulo: 'Guía de Docker' }, '', minuto(0));
  const a4 = recurso('a4', { titulo: 'Sin claves' }, '', minuto(4));
  const justo = recurso('justo', { titulo: 'Sin claves' }, '', minuto(-5)); // exactamente 5 minutos antes
  const seis = recurso('seis', { titulo: 'Sin claves' }, '', minuto(6)); // un minuto pasado el límite
  const lejos = recurso('lejos', { titulo: 'Sin claves' }, '', minuto(-11));
  const sinFecha = recurso('sin-fecha', { titulo: 'Sin claves' });
  const bandeja = [ancla, a4, justo, seis, lejos, sinFecha];
  const asignado = porCercania(bandeja, porPalabras(bandeja));
  assert.deepEqual(asignado.get(a4), { tema: asignado.get(ancla).tema, metodo: 'cercania' });
  assert.equal(temaDe(asignado, justo), 'tema-devops');
  assert.equal(asignado.has(seis), false);
  assert.equal(asignado.has(lejos), false);
  assert.equal(asignado.has(sinFecha), false);
});

test('con un vecino a cada lado gana el más cercano, antes o después', () => {
  const docker = recurso('docker', { titulo: 'Guía de Docker' }, '', minuto(0));
  const jpa = recurso('jpa', { titulo: 'Guía de JPA' }, '', minuto(5));
  const cerca = recurso('cerca-de-jpa', { titulo: 'Sin claves' }, '', minuto(3));
  const otro = recurso('cerca-de-docker', { titulo: 'Sin claves' }, '', minuto(1));
  const bandeja = [docker, jpa, cerca, otro];
  const asignado = porCercania(bandeja, porPalabras(bandeja));
  assert.equal(temaDe(asignado, cerca), 'tema-datos');
  assert.equal(temaDe(asignado, otro), 'tema-devops');
});

test('la cercanía salta los vecinos sin tema y no se contagia en cadena', () => {
  const ancla = recurso('ancla', { titulo: 'Guía de Docker' }, '', minuto(0));
  const primero = recurso('primero', { titulo: 'Sin claves' }, '', minuto(2));
  const segundo = recurso('segundo', { titulo: 'Sin claves' }, '', minuto(4));
  // «tercero» está a 2 minutos de «segundo», que tomó el tema por cercanía, pero a 6 del ancla: no lo hereda.
  const tercero = recurso('tercero', { titulo: 'Sin claves' }, '', minuto(6));
  const { asignado } = clasificar([tercero, segundo, primero, ancla]);
  assert.equal(temaDe(asignado, primero), 'tema-devops');
  assert.equal(temaDe(asignado, segundo), 'tema-devops'); // salta a «primero», que tomó su tema por cercanía, y llega al ancla
  assert.equal(asignado.has(tercero), false);
});

// ---------- El script completo ----------

const carpeta = () => ({
  'docker.md': md({ id: 'r-docker', tipo: 'link', titulo: 'Guía de Docker', url: 'https://a.example/x', padres: [], metacampos: {} }, 'Con JPA y Hibernate', origen('1', minuto(0))),
  'vecino.md': md({ id: 'r-vecino', tipo: 'link', titulo: 'Algo sin claves', url: 'https://b.example/y', padres: [], metacampos: {} }, '', origen('2', minuto(4))),
  'lejano.md': md({ id: 'r-lejano', tipo: 'texto', titulo: 'Otra cosa sin claves', padres: [], metacampos: {} }, '', origen('3', minuto(30))),
  'tdd.md': md({ id: 'r-tdd', tipo: 'link', titulo: 'TDD paso a paso', url: 'https://c.example/z', padres: [], metacampos: {} }, '', origen('4', minuto(60))),
  'anidado.md': md({ id: 'r-anidado', tipo: 'link', titulo: 'Kafka en producción', url: 'https://d.example/', padres: ['tema-propio'], metacampos: {} }, '', origen('5', minuto(61))),
  'propio.md': md({ id: 'tema-propio', tipo: 'tema', titulo: 'Propio', padres: [], metacampos: {} }),
  'existente.md': md({ id: 'tema-devops', tipo: 'tema', titulo: 'Azure y DevOps', padres: [], metacampos: {} }),
});

test('clasificar.mjs --aplicar anida por palabras y por cercanía y deja el resto en la Bandeja', async () => {
  const datos = await carpetaDePrueba(carpeta());
  try {
    const leer = async (nombre) => leerRecurso(await readFile(path.join(datos, 'recursos', nombre), 'utf8')).campos;
    const { stdout: simulacion } = await ejecutar(process.execPath, [path.join(RAIZ, 'clasificar.mjs')], { env: { ...process.env, TELARANA_DATOS: datos } });
    assert.match(simulacion, /Bandeja: 4 · clasificados: 3 · quedan sin tema: 1 \{"texto":1\}/);
    assert.deepEqual((await leer('vecino.md')).padres, []); // la simulación no escribe

    const env = { ...process.env, TELARANA_DATOS: datos, TELARANA_RESPALDOS: path.join(datos, '_respaldos-prueba') };
    const { stdout } = await ejecutar(process.execPath, [path.join(RAIZ, 'clasificar.mjs'), '--aplicar'], { env });
    // tema-devops ya existía: solo se crean «TDD y pruebas unitarias» y su padre «Pruebas».
    assert.match(stdout, /Listo: 2 temas creados y 3 recursos anidados\./);

    const docker = await leer('docker.md');
    assert.deepEqual([docker.padres, docker.clasificado_por], [['tema-devops'], 'palabras']); // el título ganó a la nota
    const vecino = await leer('vecino.md');
    assert.deepEqual([vecino.padres, vecino.clasificado_por], [['tema-devops'], 'cercania']);
    const lejano = await leer('lejano.md');
    assert.deepEqual([lejano.padres, lejano.clasificado_por], [[], undefined]);
    assert.deepEqual((await leer('tdd.md')).padres, ['tema-tdd']);
    assert.deepEqual((await leer('anidado.md')).padres, ['tema-propio']); // lo que ya tenía padre no se toca

    const archivos = await readdir(path.join(datos, 'recursos'));
    const tdd = await leer(archivos.find((a) => a.startsWith('TDD')));
    assert.deepEqual([tdd.id, tdd.tipo, tdd.padres], ['tema-tdd', 'tema', ['tema-pruebas']]);
    assert.equal((await leer('Pruebas.md')).id, 'tema-pruebas');
    assert.equal(archivos.filter((a) => a.startsWith('Azure')).length, 0); // no duplica un tema existente
  } finally { await rm(datos, { recursive: true, force: true }); }
});
