// G-22 · Guardar la página abierta con un marcador del navegador (D-08 en el ADR 0026). Funciones puras: las usan la
// página principal (para ofrecer el marcador) y la ventana /capturar (para leer lo que trae y buscar repetidos).

// Dos direcciones son la misma si solo cambian las mayúsculas del dominio o la barra final (como C-02).
export const claveDeDireccion = (url) => { try { return new URL(String(url).trim()).href.replace(/\/+$/, ''); } catch { return null; } };

// El código del marcador. Corre en la página que se quiere guardar: no escribe nada, solo abre la ventana /capturar
// de la aplicación con la dirección, el título y la descripción de la página. Guardar lo decide el usuario en esa
// ventana, que es de la aplicación (mismo origen): el servidor no acepta escrituras de otros orígenes (ADR 0008).
export function marcadorDe(origen) {
  const base = `${String(origen).replace(/\/+$/, '')}/capturar`;
  const codigo = "(function(){var d=document,m=d.querySelector('meta[name=\"description\"],meta[property=\"og:description\"]'),"
    + "q=function(v){return encodeURIComponent(String(v||'').slice(0,600))};"
    + `window.open('${base}?url='+encodeURIComponent(location.href)+'&titulo='+q(d.title)+'&descripcion='+q(m&&m.content),`
    + "'telarana-captura','width=560,height=600');})()";
  return `javascript:${codigo}`;
}

// Lo que trae la ventana en la consulta. Solo se guardan direcciones http(s), como al crear un link a mano (C-01.4).
export function datosDeCaptura(consulta) {
  const p = new URLSearchParams(consulta);
  const url = (p.get('url') ?? '').trim();
  const titulo = (p.get('titulo') ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  const descripcion = (p.get('descripcion') ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
  if (!url) return { error: 'El marcador no trajo ninguna dirección.' };
  if (!/^https?:\/\/\S/i.test(url)) return { error: `Solo se guardan páginas http o https; esta es «${url.slice(0, 80)}».` };
  return { url, titulo, descripcion };
}

// El recurso que ya tiene esa dirección, si hay uno.
export function yaGuardado(url, recursos) {
  const clave = claveDeDireccion(url);
  return (clave && recursos.find((r) => r.url && claveDeDireccion(r.url) === clave)) ?? null;
}
