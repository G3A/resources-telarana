// G-28 · Plantillas de cuerpo (D-04 en el ADR 0026). Una plantilla es un recurso más: un apunte dentro del tema
// «Plantillas», con el texto inicial en sus notas. No hay metacampos heredados (eso lo descartó la D-04).

const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const TEMA_DE_PLANTILLAS = 'Plantillas';

export const esTemaDePlantillas = (r) => r?.tipo === 'tema' && plano(r.titulo) === plano(TEMA_DE_PLANTILLAS);

// Las plantillas que hay: lo que cuelga directamente de un tema «Plantillas» y tiene texto (apuntes y mensajes),
// ordenado por título. Si hubiera dos temas con ese nombre, cuentan los dos.
export function plantillasDe(recursos) {
  const lista = [...(recursos instanceof Map ? recursos.values() : recursos)];
  const temas = new Set(lista.filter(esTemaDePlantillas).map((t) => t.id));
  return lista.filter((r) => (r.tipo === 'nota' || r.tipo === 'texto') && r.padres?.some((p) => temas.has(p)))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
}

// El contenido tras elegir una plantilla: si el cuadro está vacío o tiene la plantilla anterior sin tocar, se
// reemplaza; si ya se escribió algo propio, la plantilla va debajo, para no perder lo escrito.
export function contenidoConPlantilla(actual, plantilla, anterior = '') {
  const texto = String(plantilla ?? '');
  const ya = String(actual ?? '');
  if (!ya.trim() || ya === anterior) return texto;
  return `${ya.replace(/\s+$/, '')}\n\n${texto}`;
}

// Las cuatro que pide la historia, para empezar. Se crean como recursos y después se editan como cualquier apunte.
export const PLANTILLAS_DE_EJEMPLO = [
  { titulo: 'ADR', cuerpo: '## Contexto\n\nQué pasa y por qué hay que decidir.\n\n## Decisión\n\nQué se decidió.\n\n## Consecuencias\n\n- Qué se gana.\n- Qué se pierde o queda pendiente.\n' },
  { titulo: 'Historia', cuerpo: '**Como** quién, **quiero** qué, **para** qué.\n\n## Criterios de aceptación\n\n1. *Dado* el punto de partida, *cuando* hago algo, *entonces* pasa esto.\n' },
  { titulo: 'Tarea', cuerpo: '## Qué hay que hacer\n\n## Hecha cuando\n\n- \n\n## Notas del trabajo\n' },
  { titulo: 'Retrospectiva', cuerpo: '## Qué salió bien\n\n- \n\n## Qué no salió bien\n\n- \n\n## Qué probamos la próxima vez\n\n- \n' },
];
