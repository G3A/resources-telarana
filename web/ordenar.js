// Ordenar la Bandeja de a un recurso (G-26). Sin DOM: se prueba con node --test.
//
// La ronda guarda la lista de ids con que empezó y por dónde va. No escucha a los botones: cada vez que la interfaz
// pinta, «actualDeOrden» mira si el recurso actual sigue en la Bandeja. Si ya tiene tema, se cuenta como ordenado; si ya
// no existe, como eliminado; y se pasa al siguiente. Así da igual si salió por «Poner aquí», por el diálogo de eliminar
// o por un cambio hecho por fuera (G-24). «Saltar» es lo único que avanza sin cambiar nada.

export function iniciarOrden(ids) {
  return { cola: [...new Set(ids)], i: 0, ordenados: [], eliminados: [], saltados: [], terminado: false };
}

// El recurso que toca ver, o null si la ronda terminó.
export function actualDeOrden(orden, porId, enBandeja) {
  if (orden.terminado) return null;
  while (orden.i < orden.cola.length) {
    const id = orden.cola[orden.i];
    const r = porId.get(id);
    if (r && enBandeja(r)) return r;
    (r ? orden.ordenados : orden.eliminados).push(id);
    orden.i++;
  }
  return null;
}

export function saltarEnOrden(orden) {
  if (orden.terminado || orden.i >= orden.cola.length) return;
  orden.saltados.push(orden.cola[orden.i]);
  orden.i++;
}

export function terminarOrden(orden) { orden.terminado = true; }

// G-53: la ronda sobrevive a recargar la página. Se guarda como texto (en localStorage) y se lee validando cada parte:
// lo que no tenga la forma de una ronda da null, y la página abre la Bandeja como siempre.
const LISTAS = ['cola', 'ordenados', 'eliminados', 'saltados'];
export function textoDeOrden(orden) {
  return JSON.stringify({ cola: orden.cola, i: orden.i, ordenados: orden.ordenados, eliminados: orden.eliminados, saltados: orden.saltados, terminado: orden.terminado });
}
export function ordenDeTexto(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  if (!LISTAS.every((k) => Array.isArray(o[k]) && o[k].every((id) => typeof id === 'string'))) return null;
  if (!Number.isInteger(o.i) || o.i < 0 || o.i > o.cola.length) return null;
  return { cola: o.cola, i: o.i, ordenados: o.ordenados, eliminados: o.eliminados, saltados: o.saltados, terminado: o.terminado === true };
}

// Las cuentas al final, mirando cómo quedó cada uno: lo que se deshizo después (volvió a la Bandeja) no cuenta como
// ordenado, y un saltado que alguien ordenó por otro camino tampoco sigue «saltado».
export function cuentasDeOrden(orden, porId, enBandeja) {
  const sigue = (id) => porId.has(id) && enBandeja(porId.get(id));
  const vistos = new Set([...orden.ordenados, ...orden.eliminados, ...orden.saltados]);
  return {
    ordenados: orden.ordenados.filter((id) => porId.has(id) && !enBandeja(porId.get(id))).length,
    eliminados: orden.eliminados.filter((id) => !porId.has(id)).length,
    saltados: orden.saltados.filter(sigue).length,
    vueltos: [...orden.ordenados, ...orden.eliminados].filter(sigue).length,
    sinVer: orden.cola.slice(orden.i).filter((id) => !vistos.has(id) && sigue(id)).length,
    saltadosQueSiguen: orden.saltados.filter(sigue),
  };
}

const veces = (n, uno, varios) => (n === 1 ? uno : varios.replace('#', n));

// La frase del final (G-26.3): cuántos se ordenaron y cuántos se saltaron, y lo demás solo si pasó.
export function resumenDeOrden(c) {
  const partes = [
    `Se ${veces(c.ordenados, 'ordenó 1 recurso', 'ordenaron # recursos')} y se ${veces(c.saltados, 'saltó 1', 'saltaron #')}.`,
    c.eliminados ? `${veces(c.eliminados, '1 fue', '# fueron')} a la papelera.` : '',
    c.vueltos ? `${veces(c.vueltos, '1 volvió', '# volvieron')} a la Bandeja con «Deshacer».` : '',
    c.sinVer ? `${veces(c.sinVer, 'Quedó 1', 'Quedaron #')} sin ver.` : '',
  ];
  return partes.filter(Boolean).join(' ');
}
