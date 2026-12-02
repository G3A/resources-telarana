// Clasifica por temas lo que está en la Bandeja (recursos sin padre).
// Uso: node clasificar.mjs            → solo muestra el resultado
//      node clasificar.mjs --aplicar  → crea los temas y anida los recursos
// Método: palabras clave sobre el título, la dirección, tu nota y la descripción de la página.
// Lo que no coincide con nada toma el tema de un mensaje vecino (enviado con pocos minutos de diferencia);
// si tampoco hay vecino, se queda en la Bandeja. Cada recurso guarda cómo se clasificó, para poder revisarlo.

import { readdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { nombreSeguro } from './extraer.mjs';
import { leerRecurso, escribirRecurso } from './servidor.mjs';
import { respaldar } from './respaldo.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
export const MINUTOS_VECINO = 5;
// Peso de cada parte del recurso al contar palabras clave: el título pesa más que todo lo demás.
export const PESOS = { titulo: 3, direccion: 2, nota: 1, pagina: 1 };

// El orden define el desempate: primero los temas más específicos.
export const TEMAS = [
  { id: 'tema-modulith', titulo: 'Spring Modulith y monolito modular', claves: ['modulith', 'monolito modular', 'modular monoliths?', 'monolith', 'outbox'] },
  { id: 'tema-bdd', titulo: 'BDD, ATDD y pruebas de aceptación', padre: 'tema-pruebas', claves: ['bdd', 'atdd', 'gherkin', 'cucumber', 'criterios? de aceptacion', 'pruebas? de aceptacion', 'acceptance.test\\w*', 'example mapping', 'behaviou?r.driven', 'dirigido por el comportamiento'] },
  { id: 'tema-tdd', titulo: 'TDD y pruebas unitarias', padre: 'tema-pruebas', claves: ['tdd', 'test.driven', 'unit ?tests?', 'pruebas? unitarias?', 'pruebas? de unidad', 'junit', 'mockito', 'mockbean', 'mockist', 'property.based', 'jqwik', 'test smells?', 'asserts?', 'assertj', 'test double', 'wishful', 'outside.in', 'fakes?', 'mocks?', 'legacy code', 'codigo heredado', 'golden master'] },
  { id: 'tema-seguridad', titulo: 'Seguridad', claves: ['security', 'seguridad', 'oauth2?', 'jwt', 'xss', 'owasp', 'sanitiz\\w+', 'sanitar', 'tls', 'ciberseguridad', 'entra id', 'azure ad', 'vulnerab\\w+', 'autenticacion', 'authentication', 'authorization', 'userdetailsservice', 'rbac', 'certificados?', 'aadsts\w*', 'identity provider', 'admin approval'] },
  { id: 'tema-apis', titulo: 'APIs y OpenAPI', claves: ['openapi\\w*', 'api.first', 'postman', 'newman', 'swagger', 'api design', 'api guidelines', 'apitools', 'apiops', 'specification.first', 'contract.driven', 'rest api', 'apis?', 'restclient', 'data rest', 'protocol buffers'] },
  { id: 'tema-datos', titulo: 'JPA, Hibernate y bases de datos', claves: ['jpa', 'hibernate', 'hibernar', 'datasources?', 'postgres\\w*', 'sql', 'mysql', 'tsid', 'uuid\\w*', 'duckdb', 'bases? de datos', 'databases?', 'flyway', 'liquibase', 'projections?', 'redis', 'valkey', 'transaction\\w*', 'transaccion\\w*', 'multitenan\\w*', 'multi.tenancy', 'soft delete', 'eclipsestore'] },
  { id: 'tema-wildfly', titulo: 'WildFly y JBoss', claves: ['wildfly', 'jboss'] },
  { id: 'tema-observabilidad', titulo: 'Observabilidad y rendimiento', claves: ['observab\\w+', 'opentelemetry', 'opentelemtry', 'micrometer', 'jaeger', 'traces?', 'tracing', 'performance', 'rendimiento', 'monitoring', 'monitoreo', 'cache', 'caching', 'zgc', 'tuning', 'logs?'] },
  { id: 'tema-frontend', titulo: 'Angular y frontend', claves: ['angular\\w*', 'htmx', 'frontend', 'typescript', 'javascript', 'css', 'react', 'formularios?', 'thymeleaf', 'orval', 'service worker', 'datastar', 'alpine', 'hipermedia', 'hypermedia'] },
  { id: 'tema-ia', titulo: 'Inteligencia artificial', claves: ['ia', 'ai', 'llms?', 'gpt', 'chatgpt', 'diagramgpt', 'openai', 'claude', 'copilot', 'agentes', 'agents', 'prompts?', 'rag', 'mcp', 'machine learning', 'inteligencia artificial', 'ollama', 'langchain', 'n8n', 'perplexity', 'vlm', 'ai.native', 'ai.first', 'cursor', 'aider', 'cline', 'intelligence'] },
  { id: 'tema-devops', titulo: 'Azure y DevOps', claves: ['azure', 'devops', 'pipelines?', 'app service', 'sonarqube', 'github actions', 'docker', 'ci/cd', 'ci build', 'deploy\\w*', 'despliegue', 'desplegar', 'kubernetes', 'vps', 'yaml', 'git', 'front door', 'application gateway', 'jenkins', 'maven', 'linux', 'powershell', 'pwsh'] },
  { id: 'tema-agilidad', titulo: 'Agilidad e historias de usuario', claves: ['scrum\\w*', 'agile', 'agil', 'agiles', 'agilidad', 'historias? de usuarios?', 'user stor(?:y|ies)', 'story maps?', 'story mapping', 'inception', 'lean', 'kaizen', 'sprint', 'kanban', 'epic', 'backlog', 'checklist', 'splitting'] },
  { id: 'tema-calidad', titulo: 'Calidad, procesos y gestión del conocimiento', claves: ['iso', 'gestion del conocimiento', 'conocimiento', 'procedimientos?', 'procesos', 'calidad', 'productividad', 'segundo cerebro', 'second brain', 'dendron', 'notion'] },
  { id: 'tema-arquitectura', titulo: 'Arquitectura y diseño', claves: ['hexagonal\\w*', 'clean architecture', 'arquitectura', 'architecture', 'architect', 'ddd', 'domain.driven', 'cqrs', 'c4', 'microservic\\w+', 'design patterns?', 'patron', 'patrones', 'patterns?', 'value objects?', 'system design', 'domain events?', 'event.driven', 'kafka', 'pulsar', 'saga', 'dto', 'refactoring', 'antipattern', 'anti.patterns?', 'programacion funcional', 'modular', 'software engineering', 'interruptores funcionales'] },
  { id: 'tema-pruebas', titulo: 'Pruebas', claves: ['tests?', 'testing', 'pruebas?', 'qa', 'casos? de pruebas?', 'e2e', 'instancio', 'test scenario'] },
  { id: 'tema-java', titulo: 'Java y Spring Boot', claves: ['spring', 'spring boot', 'java', 'jvm', 'jdk', 'kotlin', 'gradle', 'records?', 'virtual threads?', 'lombok', 'jep', 'bean'] },
];
for (const t of TEMAS) t.patrones = t.claves.map((c) => new RegExp(`(?<![a-z0-9])(?:${c})(?![a-z0-9])`, 'g'));

export const normal = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// partes: [[texto normalizado, peso], …]. Cada patrón suma el peso de cada parte donde aparece.
export function puntuar(partes, temas = TEMAS) {
  let mejor = null;
  for (const t of temas) {
    let puntos = 0;
    for (const p of t.patrones) for (const [texto, peso] of partes) if (texto && texto.search(p) >= 0) puntos += peso;
    if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { tema: t, puntos }; // en empate gana el primero de la lista
  }
  return mejor;
}

// ---------- Reglas (sin leer ni escribir archivos) ----------

// Momento en que se guardó el recurso: la fecha del mensaje de origen, o «creado» si no la hay. 0 si no se sabe.
export function fechaDe(r) {
  const lineaFecha = (r.bloques?.origen ?? []).find((l) => /^\s*fecha:/.test(l));
  let fecha = r.campos.creado ?? '';
  if (lineaFecha) { try { fecha = JSON.parse(lineaFecha.replace(/^\s*fecha:\s*/, '')); } catch { /* sin fecha */ } }
  return Date.parse(fecha) || 0;
}

// Las partes de un recurso donde se buscan las palabras clave, cada una con su peso.
export function partesDe(r) {
  const c = r.campos;
  const vista = c.vista_previa && !c.vista_previa.error ? c.vista_previa : {};
  let ruta = '';
  try { const u = new URL(c.url); ruta = `${u.hostname} ${decodeURIComponent(u.pathname)}`; } catch { /* sin dirección */ }
  return [
    [normal(c.titulo), PESOS.titulo],
    [normal(ruta).replace(/[-_/+.]/g, ' '), PESOS.direccion],
    [normal(r.cuerpo).slice(0, 1500), PESOS.nota],
    [normal(`${vista.titulo ?? ''} ${vista.descripcion ?? ''}`), PESOS.pagina],
  ];
}

// Lo que está en la Bandeja: recursos sin padre que no son temas.
export const enBandeja = (lista) => lista.filter((x) => x.r.campos.tipo !== 'tema' && !(x.r.campos.padres ?? []).length);

// 1) Palabras clave. bandeja: [{ r, t }]. Devuelve Map(x → { tema, metodo: 'palabras' }).
export function porPalabras(bandeja, temas = TEMAS) {
  const asignado = new Map();
  for (const x of bandeja) {
    const resultado = puntuar(partesDe(x.r), temas);
    if (resultado) asignado.set(x, { tema: resultado.tema, metodo: 'palabras' });
  }
  return asignado;
}

// 2) Cercanía en el tiempo: lo que no tuvo palabras toma el tema del vecino más cercano, a 5 minutos o menos,
// que sí se clasificó por palabras. Un vecino clasificado por cercanía no contagia su tema. Completa «asignado».
export function porCercania(bandeja, asignado, minutos = MINUTOS_VECINO) {
  const enOrden = bandeja.filter((x) => x.t).sort((a, b) => a.t - b.t);
  const limite = minutos * 60_000;
  for (let i = 0; i < enOrden.length; i++) {
    const x = enOrden[i];
    if (asignado.has(x)) continue;
    let mejor = null;
    for (const paso of [-1, 1]) {
      for (let j = i + paso; j >= 0 && j < enOrden.length && Math.abs(enOrden[j].t - x.t) <= limite; j += paso) {
        const a = asignado.get(enOrden[j]);
        if (a && a.metodo === 'palabras') {
          const distancia = Math.abs(enOrden[j].t - x.t);
          if (!mejor || distancia < mejor.distancia) mejor = { tema: a.tema, distancia };
          break;
        }
      }
    }
    if (mejor) asignado.set(x, { tema: mejor.tema, metodo: 'cercania' });
  }
  return asignado;
}

// Las dos reglas en orden. lista: [{ archivo, r, t }]. Devuelve { bandeja, asignado }.
export function clasificar(lista, temas = TEMAS) {
  const bandeja = enBandeja(lista);
  return { bandeja, asignado: porCercania(bandeja, porPalabras(bandeja, temas)) };
}

// ---------- Ejecución ----------

async function principal() {
  const DIR = path.join(process.env.TELARANA_DATOS ? path.resolve(process.env.TELARANA_DATOS) : path.join(RAIZ, 'datos'), 'recursos');
  const aplicar = process.argv.includes('--aplicar');

  const todos = [];
  for (const archivo of await readdir(DIR)) {
    if (!archivo.endsWith('.md')) continue;
    const r = leerRecurso(await readFile(path.join(DIR, archivo), 'utf8'));
    todos.push({ archivo, r, t: fechaDe(r) });
  }
  const existentes = new Map(todos.map((x) => [x.r.campos.id, x]));
  const { bandeja, asignado } = clasificar(todos);

  const porTema = new Map(TEMAS.map((t) => [t.id, { palabras: 0, cercania: 0 }]));
  for (const { tema, metodo } of asignado.values()) porTema.get(tema.id)[metodo]++;
  const sinTema = bandeja.filter((x) => !asignado.has(x));
  const tabla = {};
  for (const t of TEMAS) { const n = porTema.get(t.id); tabla[t.titulo] = { 'por palabras': n.palabras, 'por cercanía': n.cercania, total: n.palabras + n.cercania }; }
  console.log(aplicar ? 'Aplicando…' : 'Simulación: no se escribió nada. Usa --aplicar para hacerlo.');
  console.table(tabla);
  const cuentaTipo = (lista) => JSON.stringify(lista.reduce((a, x) => { a[x.r.campos.tipo] = (a[x.r.campos.tipo] ?? 0) + 1; return a; }, {}));
  console.log(`Bandeja: ${bandeja.length} · clasificados: ${asignado.size} · quedan sin tema: ${sinTema.length} ${cuentaTipo(sinTema)}`);

  if (process.argv.includes('--muestra')) {
    for (const x of sinTema.filter((s) => s.r.campos.tipo !== 'imagen').slice(0, 60)) console.log('  ·', normal(x.r.campos.titulo).slice(0, 62), '|', (() => { try { return new URL(x.r.campos.url).hostname; } catch { return ''; } })());
  }

  if (aplicar && asignado.size) {
    try {
      const { carpeta } = await respaldar(path.dirname(DIR), 'clasificar');
      console.log(`Respaldo: ${carpeta}`);
    } catch (e) { console.error(e.message); process.exit(1); }
    const guardar = async (archivo, recurso) => {
      const destino = path.join(DIR, archivo);
      await writeFile(`${destino}.tmp`, escribirRecurso(recurso), 'utf8');
      await rename(`${destino}.tmp`, destino);
    };
    const usados = new Set([...asignado.values()].map((a) => a.tema.id));
    for (const t of TEMAS) if (usados.has(t.id) && t.padre) usados.add(t.padre);
    let creados = 0;
    for (const t of TEMAS) {
      if (!usados.has(t.id) || existentes.has(t.id)) continue;
      const recurso = { campos: { id: t.id, tipo: 'tema', titulo: t.titulo, padres: t.padre ? [t.padre] : [], metacampos: {}, creado: new Date().toISOString() }, bloques: {}, sueltas: [], cuerpo: '' };
      await guardar(`${nombreSeguro(t.titulo)}.md`, recurso);
      creados++;
    }
    for (const [x, { tema, metodo }] of asignado) {
      x.r.campos.padres = [tema.id];
      x.r.campos.clasificado_por = metodo;
      await guardar(x.archivo, x.r);
    }
    console.log(`Listo: ${creados} temas creados y ${asignado.size} recursos anidados.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
