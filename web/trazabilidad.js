// Trazabilidad por reglas (G-18, ADR 0015): qué recurso es una historia, una tarea, una prueba o un ADR, cómo se
// conectan y dónde falta una conexión («huecos»). No toca el DOM ni guarda nada: se calcula cada vez sobre los
// resúmenes de /api/recursos. Lo usan la interfaz y las pruebas.
// Desde G-61 «Huecos» suma las salidas del bibliotecario que no enlazan ninguna fuente (ADR 0034, web/salidas.js).

import { salidasSinFuente, REGLA_SALIDAS_SIN_FUENTE } from './salidas.js';

const plano = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const RE_HISTORIA = /^(HU-\d{1,5})\b/i;
const RE_ADR = /^ADR \d{1,5}\b/;
const INACTIVAS = new Set(['pospuesta', 'descartada', 'cancelada']);
const HECHAS = new Set(['hecha', 'hecho', 'terminada', 'terminado']);

// Lo que la interfaz muestra para que cada regla se pueda explicar.
export const REGLAS = {
  historia: 'Historia: el título empieza con un código «HU-n» (por ejemplo «HU-03 · …»), o tiene el metacampo «rol: historia».',
  tarea: 'Tarea: tiene el metacampo «historia» con el código de una historia, o la relación «Implementa a» hacia una historia, o «rol: tarea».',
  prueba: 'Prueba: tiene la relación «Verifica a» hacia una tarea o una historia, o el metacampo «rol: prueba».',
  adr: 'ADR: una decisión cuyo título empieza con «ADR NNNN».',
  historiasSinTareas: 'Historias sin ninguna tarea. No cuentan las de estado «pospuesta», «descartada» o «cancelada».',
  adrSinEvidencia: 'ADR sin evidencia en ninguna de sus opciones o consecuencias.',
  tareasSinPrueba: 'Tareas en estado «hecha» sin una prueba que las verifique, ni a ellas ni a su historia.',
  salidasSinFuente: REGLA_SALIDAS_SIN_FUENTE,
};

export const codigoDeHistoria = (r) => r?.titulo?.match(RE_HISTORIA)?.[1]?.toUpperCase() ?? null;
const rolDe = (r) => plano(r?.metacampos?.rol);
const salen = (r, tipo) => (r?.relaciones ?? []).filter((x) => x.tipo === tipo).map((x) => x.a);
const esEtapa = (r) => r?.tipo === 'opcion' || r?.tipo === 'consecuencia';

export function trazabilidad(recursos) {
  const lista = [...(recursos instanceof Map ? recursos.values() : recursos)];
  const porId = new Map(lista.map((r) => [r.id, r]));
  const esHistoria = (r) => r.tipo !== 'decision' && !esEtapa(r) && (rolDe(r) === 'historia' || (!rolDe(r) && Boolean(codigoDeHistoria(r))));
  const historias = lista.filter(esHistoria);
  const idsHistoria = new Set(historias.map((x) => x.id));
  const porCodigo = new Map(historias.map((x) => [codigoDeHistoria(x), x]).filter(([c]) => c));
  const adrs = lista.filter((r) => r.tipo === 'decision' && RE_ADR.test(r.titulo ?? ''));
  const idsAdr = new Set(adrs.map((x) => x.id));

  // Tareas y su historia: por el metacampo «historia» o por «Implementa a».
  const historiasDe = new Map(); // id de tarea → Set de ids de historia
  for (const r of lista) {
    if (idsHistoria.has(r.id) || r.tipo === 'decision' || esEtapa(r)) continue;
    const suyas = new Set();
    const codigo = r.metacampos?.historia;
    if (typeof codigo === 'string' || typeof codigo === 'number') { const x = porCodigo.get(String(codigo).trim().toUpperCase()); if (x) suyas.add(x.id); }
    for (const a of salen(r, 'implementa')) if (idsHistoria.has(a)) suyas.add(a);
    if (suyas.size || rolDe(r) === 'tarea') historiasDe.set(r.id, suyas);
  }
  const tareasDe = new Map(historias.map((x) => [x.id, []]));
  for (const [t, hs] of historiasDe) for (const x of hs) tareasDe.get(x).push(porId.get(t));

  // Pruebas: lo que verifica algo, o lo marcado como prueba.
  const verificadoPor = new Map(); // id → Set de ids de prueba
  const pruebas = lista.filter((r) => rolDe(r) === 'prueba' || salen(r, 'verifica').length);
  for (const p of pruebas) for (const a of salen(p, 'verifica')) { if (!verificadoPor.has(a)) verificadoPor.set(a, new Set()); verificadoPor.get(a).add(p.id); }
  const pruebasDe = (id) => [...(verificadoPor.get(id) ?? [])];

  const de = (id) => {
    const tareas = tareasDe.get(id) ?? [];
    const ids = new Set([...pruebasDe(id), ...tareas.flatMap((t) => pruebasDe(t.id))]);
    return {
      tareas,
      pruebas: [...ids].map((x) => porId.get(x)).filter(Boolean),
      adrs: salen(porId.get(id), 'depende_de').filter((a) => idsAdr.has(a)).map((a) => porId.get(a)),
    };
  };

  const tieneEvidencia = (adr) => lista.some((e) => esEtapa(e) && (e.padres ?? []).includes(adr.id) && salen(e, 'evidencia').length);
  const tareaCubierta = (id) => pruebasDe(id).length || [...(historiasDe.get(id) ?? [])].some((x) => pruebasDe(x).length);
  const huecos = {
    historiasSinTareas: historias.filter((x) => !INACTIVAS.has(plano(x.metacampos?.estado)) && !(tareasDe.get(x.id) ?? []).length),
    adrSinEvidencia: adrs.filter((x) => !tieneEvidencia(x)),
    tareasSinPrueba: [...historiasDe.keys()].map((id) => porId.get(id)).filter((t) => HECHAS.has(plano(t.metacampos?.estado)) && !tareaCubierta(t.id)),
    salidasSinFuente: salidasSinFuente(lista),
  };
  const total = huecos.historiasSinTareas.length + huecos.adrSinEvidencia.length + huecos.tareasSinPrueba.length + huecos.salidasSinFuente.length;
  return {
    historias, adrs, pruebas, total, huecos, de,
    esHistoria: (id) => idsHistoria.has(id),
    historiasDeTarea: (id) => [...(historiasDe.get(id) ?? [])].map((x) => porId.get(x)),
  };
}
