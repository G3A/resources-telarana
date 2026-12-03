// Futuros (ADR 0012): reglas sobre decisiones, etapas y relaciones con tipo. Sin DOM:
// lo usan la interfaz, el servidor y las pruebas.

// Qué criterios trae una decisión nueva según su clase. Después se pueden cambiar en cada decisión.
export const CLASES = {
  tecnica: { nombre: 'Técnica de trabajo', criterios: ['Esfuerzo', 'Riesgo', 'Reversibilidad', 'Mantenimiento'] },
  personal: { nombre: 'Personal', criterios: ['Costo', 'Tiempo', 'Impacto', 'Reversibilidad'] },
  negocio: { nombre: 'De negocio', criterios: ['Costo', 'Ingreso esperado', 'Riesgo', 'Plazo'] },
  libre: { nombre: 'Sin criterios fijos', criterios: [] },
};
export const NIVELES = ['Bajo', 'Medio', 'Alto'];
export const SENTIDOS = { a_favor: 'A favor', en_contra: 'En contra' };

// Relaciones con tipo entre recursos cualquiera (G-17, ADR 0014). Se guardan en el origen; «ida» se lee desde el origen
// y «vuelta», desde el destino. «relacionado» es simétrica: se lee igual desde los dos lados.
export const VINCULOS = {
  implementa: { ida: 'Implementa a', vuelta: 'Implementado por' },
  depende_de: { ida: 'Depende de', vuelta: 'Necesario para' },
  reemplaza: { ida: 'Reemplaza a', vuelta: 'Reemplazado por' },
  contradice: { ida: 'Contradice a', vuelta: 'Contradicho por' },
  relacionado: { ida: 'Relacionado con', vuelta: 'Relacionado con' },
  verifica: { ida: 'Verifica a', vuelta: 'Verificado por' }, // una prueba hacia lo que comprueba (G-18)
};

// Una etapa es un paso de un futuro: la opción con la que empieza o una consecuencia.
export const esEtapa = (r) => r?.tipo === 'opcion' || r?.tipo === 'consecuencia';

// Lo que hay en «relaciones» de un archivo puede venir editado a mano: aquí queda solo lo que se entiende.
export function relacionesValidas(lista) {
  if (!Array.isArray(lista)) return [];
  const limpias = [];
  for (const x of lista) {
    if (!x || typeof x !== 'object' || typeof x.a !== 'string' || !x.a) continue;
    if (x.tipo === 'lleva_a') limpias.push({ tipo: 'lleva_a', a: x.a, ...(typeof x.condicion === 'string' && x.condicion.trim() ? { condicion: x.condicion.trim() } : {}) });
    else if (x.tipo === 'evidencia' && Object.hasOwn(SENTIDOS, x.sentido)) limpias.push({ tipo: 'evidencia', a: x.a, sentido: x.sentido });
    else if (x.tipo === 'abre') limpias.push({ tipo: 'abre', a: x.a }); // la etapa abre otra decisión (subdecisión)
    else if (Object.hasOwn(VINCULOS, x.tipo)) limpias.push({ tipo: x.tipo, a: x.a }); // entre recursos cualquiera (G-17)
  }
  return limpias;
}

// El descarte de una etapa y la elección de una decisión, tal como están en el archivo (que puede venir editado a mano).
const texto = (v) => (typeof v === 'string' ? v : '');
const esCamino = (c) => Array.isArray(c) && c.length > 0 && c.every((x) => typeof x === 'string');
export function descarteDe(campos) {
  const d = campos?.descartada;
  return esEtapa(campos) && d && typeof d === 'object' && texto(d.motivo) ? { motivo: d.motivo, fecha: texto(d.fecha) } : null;
}
export function eleccionDe(campos) {
  const e = campos?.elegido;
  if (campos?.tipo !== 'decision' || !e || typeof e !== 'object' || !esCamino(e.camino)) return null;
  const descartados = (Array.isArray(e.descartados) ? e.descartados : []).filter((x) => x && typeof x === 'object' && esCamino(x.camino));
  return { camino: e.camino, texto: texto(e.texto), motivo: texto(e.motivo), fecha: texto(e.fecha), descartados: descartados.map((x) => ({ camino: x.camino, texto: texto(x.texto), motivo: texto(x.motivo) })) };
}
// Elecciones anteriores de una decisión (G-15): al reabrirla, la elección pasa aquí con cuándo y por qué cambió.
export function historialDe(campos) {
  if (campos?.tipo !== 'decision' || !Array.isArray(campos.historial)) return [];
  return campos.historial.filter((e) => e && typeof e === 'object' && esCamino(e.camino))
    .map((e) => ({ camino: e.camino, texto: texto(e.texto), motivo: texto(e.motivo), fecha: texto(e.fecha), reabierta: texto(e.reabierta), motivoReapertura: texto(e.motivo_reapertura) }));
}
export const mismoCamino = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// ¿Se llega de «origen» a «meta» siguiendo «vecinos»? Sirve para rechazar un «lleva a» que cerraría un ciclo.
export function alcanza(origen, meta, vecinos) {
  const vistos = new Set();
  const pila = [origen];
  while (pila.length) {
    const actual = pila.pop();
    if (actual === meta) return true;
    if (vistos.has(actual)) continue;
    vistos.add(actual);
    pila.push(...vecinos(actual));
  }
  return false;
}

// Los futuros de una decisión: cada camino de una opción hasta una punta, siguiendo «lleva a».
// «recursos» son los resúmenes que entrega el servidor (id, tipo, padres, relaciones, fecha, descartada, elegido), en lista o en Map.
// Devuelve también las consecuencias de la decisión a las que ninguna opción llega («sueltas»).
export function futurosDe(decisionId, recursos, maximo = 200) {
  const porId = recursos instanceof Map ? recursos : new Map(recursos.map((r) => [r.id, r]));
  const propias = [...porId.values()].filter((r) => esEtapa(r) && (r.padres ?? []).includes(decisionId));
  const enDecision = new Set(propias.map((r) => r.id));
  const ramasDe = (r) => (r.relaciones ?? []).filter((x) => x.tipo === 'lleva_a' && enDecision.has(x.a) && porId.get(x.a).tipo === 'consecuencia');
  const futuros = [];
  const alcanzadas = new Set();
  let cortado = false;
  const andar = (camino) => {
    const ultimo = porId.get(camino.at(-1).id);
    alcanzadas.add(ultimo.id);
    // Un ciclo escrito a mano en los archivos no cuelga la vista: la rama que vuelve atrás no se sigue.
    const ramas = ramasDe(ultimo).filter((x) => !camino.some((e) => e.id === x.a));
    if (!ramas.length) {
      if (futuros.length >= maximo) cortado = true; else futuros.push({ etapas: camino });
      return;
    }
    for (const x of ramas) if (!cortado) andar([...camino, { id: x.a, condicion: x.condicion ?? '' }]);
  };
  const opciones = propias.filter((r) => r.tipo === 'opcion').sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || a.id.localeCompare(b.id));
  for (const o of opciones) if (!cortado) andar([{ id: o.id, condicion: '' }]);
  const sueltas = cortado ? [] : propias.filter((r) => r.tipo === 'consecuencia' && !alcanzadas.has(r.id)).map((r) => r.id);
  // Estado de cada futuro: elegido si es el camino que guarda la decisión; descartado si pasa por una etapa descartada.
  const elegido = porId.get(decisionId)?.elegido ?? null;
  for (const f of futuros) {
    const descartada = f.etapas.map((e) => porId.get(e.id)).find((r) => r.descartada);
    if (elegido && mismoCamino(f.etapas.map((e) => e.id), elegido.camino)) Object.assign(f, { estado: 'elegido', motivo: elegido.motivo ?? '' });
    else if (descartada) Object.assign(f, { estado: 'descartado', motivo: descartada.descartada.motivo, descartadaEn: descartada.id });
    else Object.assign(f, { estado: 'abierto', motivo: '' });
  }
  // La elección guardada deja de coincidir si el camino cambió después (por ejemplo, se le agregó una consecuencia).
  const eleccionPerdida = Boolean(elegido) && !cortado && !futuros.some((f) => f.estado === 'elegido');
  return { futuros, sueltas, cortado, eleccionPerdida };
}

// Las consecuencias que quedarían «sin conectar» si se eliminan «ids» (G-34): las que solo se alcanzan pasando por lo
// eliminado. Una consecuencia a la que también llega otra etapa que se queda no cuenta: sigue conectada.
export function quedanSinConectar(ids, recursos) {
  const porId = recursos instanceof Map ? recursos : new Map(recursos.map((r) => [r.id, r]));
  const fuera = new Set(ids);
  const entran = new Map(); // consecuencia → etapas que llevan a ella
  for (const r of porId.values()) {
    if (!esEtapa(r)) continue;
    for (const x of relacionesValidas(r.relaciones)) {
      if (x.tipo !== 'lleva_a' || porId.get(x.a)?.tipo !== 'consecuencia') continue;
      if (!entran.has(x.a)) entran.set(x.a, []);
      entran.get(x.a).push(r.id);
    }
  }
  const sueltas = [];
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const [c, desde] of entran) {
      if (fuera.has(c) || !desde.some((d) => fuera.has(d)) || !desde.every((d) => fuera.has(d))) continue;
      fuera.add(c);
      sueltas.push(c);
      cambio = true;
    }
  }
  return sueltas;
}

// ---------- Sugerencias de evidencia (E-G) ----------
// Solo reglas: un recurso se sugiere para una etapa si comparte palabras con su título, y pesa más si está en un tema
// de la decisión. Nada de esto se guarda: la interfaz lo calcula y la relación se escribe solo cuando el usuario acepta.

const VACIAS = new Set(('que como para por con sin una uno unos unas los las del desde hasta entre sobre esta este esto estos estas ese esa eso'
  + ' son ser hay mas muy pero porque cuando donde quien cual cuales tambien solo cada todo toda todos todas otro otra otros otras hacer usar cosa cosas algo'
  + ' the and for with from this that these those what when where which how why are was were you your not can will has have into about using').split(' '));
const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Desde G-25 desde 4 letras, para que «APIs» sea «api» (ADR 0021); las de 3 («bus», «gas») quedan igual.
const singular = (p) => (p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p);
const CORTAS = new Set('de la el y o a en un es se lo al su mi tu si no ya te me le ni of to in on is it at by or as an be we do vs'.split(' '));
const numero = (p) => /^\d+$/.test(p);
const cuenta = (p) => p.length >= 3 && !VACIAS.has(p) && !numero(p);
const pegable = (p) => !CORTAS.has(p) && !VACIAS.has(p) && !numero(p);

// Las palabras que cuentan de un texto, sin tildes ni plurales. Un trozo corto que no sea una palabra vacía se une al vecino,
// así «Node.js», «node js» y «nodejs» dan la misma. Devuelve un Map: la palabra reducida (con la que se compara) → como estaba escrita.
export function palabrasDe(texto) {
  const trozos = plano(texto).split(/[^a-z0-9]+/).filter(Boolean);
  const palabras = new Map();
  const anotar = (p) => { if (!palabras.has(singular(p))) palabras.set(singular(p), p); };
  trozos.forEach((t, i) => {
    if (cuenta(t)) anotar(t);
    const sigue = trozos[i + 1];
    if (sigue && (t.length < 3 || sigue.length < 3) && pegable(t) && pegable(sigue) && cuenta(t + sigue)) anotar(t + sigue);
  });
  return palabras;
}

// Recursos que podrían ser evidencia de una etapa, del más al menos parecido. Una palabra en común vale 2 si está
// en el título del recurso y 1 si está en su extracto o vista previa; estar en un tema de la decisión suma 2.
// Sin ninguna palabra en común no se sugiere, aunque comparta tema.
export function sugerenciasDe(etapaId, recursos, { excluir = new Set(), maximo = 5 } = {}) {
  const porId = recursos instanceof Map ? recursos : new Map(recursos.map((r) => [r.id, r]));
  const etapa = porId.get(etapaId);
  if (!esEtapa(etapa)) return [];
  const buscadas = palabrasDe(etapa.titulo);
  if (!buscadas.size) return [];
  const decision = (etapa.padres ?? []).map((p) => porId.get(p)).find((p) => p?.tipo === 'decision');
  const temas = new Set(decision?.padres ?? []);
  const enTema = (r) => temas.size > 0 && alcanza(r.id, null, (id) => {
    const padres = porId.get(id)?.padres ?? [];
    return padres.some((p) => temas.has(p)) ? [null] : padres;
  });
  const yaEs = new Set((etapa.relaciones ?? []).filter((x) => x.tipo === 'evidencia').map((x) => x.a));
  const sugeridas = [];
  for (const r of porId.values()) {
    if (esEtapa(r) || r.tipo === 'decision' || r.tipo === 'tema' || yaEs.has(r.id) || excluir.has(r.id)) continue;
    const enTitulo = palabrasDe(r.titulo);
    const enResto = palabrasDe([r.extracto, r.vistaPrevia?.titulo, r.vistaPrevia?.descripcion].filter(Boolean).join(' '));
    const comunes = [...buscadas.keys()].filter((p) => enTitulo.has(p) || enResto.has(p));
    if (!comunes.length) continue;
    const mismoTema = enTema(r);
    const puntos = comunes.reduce((n, p) => n + (enTitulo.has(p) ? 2 : 1), 0) + (mismoTema ? 2 : 0);
    sugeridas.push({ id: r.id, palabras: comunes.map((p) => buscadas.get(p)), mismoTema, puntos });
  }
  return sugeridas.sort((a, b) => b.puntos - a.puntos || a.id.localeCompare(b.id)).slice(0, maximo);
}
