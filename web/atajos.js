// Paleta de comandos y atajos de teclado (G-27). Sin DOM: lo que decide cuándo actúa una tecla y qué muestra la
// paleta. La interfaz pone las acciones; esto se prueba con node --test.

// Los atajos de una letra. «enOrdenar» solo vale mientras se ordena la Bandeja de a uno (G-26).
export const ATAJOS = [
  { tecla: 'Ctrl+K', que: 'Abrir la paleta: buscar recursos y acciones' },
  { tecla: '?', que: 'Ver esta lista de atajos' },
  { tecla: '/', que: 'Ir al buscador' },
  { tecla: 'n', que: 'Nuevo recurso' },
  { tecla: 'b', que: 'Ir a la Bandeja' },
  { tecla: 'h', que: 'Ir a «Hoy»' },
  { tecla: 't', que: 'Ir a «Todos»' },
  { tecla: 'f', que: 'Ir a Futuros' },
  { tecla: 'o', que: 'Ordenar la Bandeja de a uno' },
  { tecla: 's', que: 'Saltar, mientras se ordena la Bandeja', enOrdenar: true },
  { tecla: 'Esc', que: 'Cerrar el diálogo o la paleta' },
];

// Un elemento donde se escribe: ahí las letras son texto, no atajos (G-27.3).
export function esCampoDeTexto(el) {
  if (!el) return false;
  const etiqueta = String(el.tagName ?? '').toUpperCase();
  if (etiqueta === 'TEXTAREA' || etiqueta === 'SELECT' || el.isContentEditable) return true;
  if (etiqueta !== 'INPUT') return false;
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'].includes(String(el.type ?? 'text').toLowerCase());
}

// Qué hace una tecla: 'paleta', 'ayuda' o la letra de un atajo; null si no corresponde actuar.
// «evento» trae key, ctrlKey, metaKey, altKey y target; «dialogoAbierto» y «ordenando» vienen de la interfaz.
export function accionDeTecla(evento, { dialogoAbierto = false, ordenando = false } = {}) {
  const { key, ctrlKey, metaKey, altKey, target } = evento;
  if ((ctrlKey || metaKey) && !altKey && String(key).toLowerCase() === 'k') return 'paleta'; // también desde un cuadro de texto
  if (ctrlKey || metaKey || altKey || dialogoAbierto || esCampoDeTexto(target)) return null;
  if (key === '?') return 'ayuda';
  const letra = String(key);
  const atajo = ATAJOS.find((a) => a.tecla === letra && a.tecla.length === 1);
  if (!atajo || (atajo.enOrdenar && !ordenando)) return null;
  return letra;
}

const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Lo que muestra la paleta para lo escrito: primero las acciones que coinciden, después los recursos. Cada trozo de lo
// escrito debe aparecer (sin tildes ni mayúsculas); lo que empieza por lo escrito va antes. Sin texto, solo las acciones.
// «acciones»: [{ id, nombre, clave? }]; «recursos»: [{ id, titulo, tipo }].
export function opcionesDePaleta(texto, acciones, recursos, { maximo = 10 } = {}) {
  const q = plano(texto).trim();
  const trozos = q.split(/\s+/).filter(Boolean);
  const coincide = (nombre) => trozos.every((t) => plano(nombre).includes(t));
  const puntaje = (nombre) => (plano(nombre).startsWith(q) ? 0 : 1);
  const deAcciones = acciones.filter((a) => !q || coincide(`${a.nombre} ${a.clave ?? ''}`))
    .sort((a, b) => (q ? puntaje(a.nombre) - puntaje(b.nombre) : 0))
    .map((a) => ({ clase: 'accion', id: a.id, nombre: a.nombre }));
  if (!q) return deAcciones.slice(0, maximo);
  const deRecursos = recursos.filter((r) => coincide(r.titulo))
    .sort((a, b) => puntaje(a.titulo) - puntaje(b.titulo) || Number(b.tipo === 'tema') - Number(a.tipo === 'tema') || a.titulo.localeCompare(b.titulo, 'es'))
    .map((r) => ({ clase: 'recurso', id: r.id, nombre: r.titulo || '(sin título)', tipo: r.tipo }));
  return [...deAcciones, ...deRecursos].slice(0, maximo);
}
