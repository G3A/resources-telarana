// G-22 · La ventana que abre el marcador del navegador (D-08 en el ADR 0026). Muestra lo que se va a guardar y crea
// el link en la Bandeja solo cuando el usuario pulsa «Guardar». Es una página de la aplicación: la petición sale del
// mismo origen y con la cabecera propia, como todo lo que escribe (ADR 0008).
import { datosDeCaptura, yaGuardado } from './captura.js';

const raiz = document.getElementById('captura');

function h(etiqueta, atributos = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const hijo of hijos.flat()) if (hijo !== null && hijo !== undefined && hijo !== false) e.append(hijo);
  return e;
}

async function api(ruta, metodo = 'GET', cuerpo) {
  const r = await fetch(ruta, {
    method: metodo,
    headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Telarana': '1' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error ?? `Error ${r.status}`);
  return datos;
}

const titulo = h('h1', { id: 'captura-titulo' }, 'Guardar en la Bandeja');
const cerrar = () => window.close();
// «Abrir» lleva a la aplicación con ese recurso abierto; en otra pestaña, para no perder esta ventana.
const enlaceA = (r, texto) => h('a', { href: `/?abrir=${encodeURIComponent(r.id)}`, target: '_blank', rel: 'noopener' }, texto);

function mostrar(...hijos) { raiz.replaceChildren(titulo, ...hijos); }

function terminado(nuevo) {
  titulo.textContent = 'Guardado en la Bandeja';
  mostrar(
    h('p', { role: 'status', class: 'captura-hecho' }, `«${nuevo.titulo}» quedó en la Bandeja. Ordénalo desde la aplicación cuando quieras.`),
    h('div', { class: 'acciones' }, enlaceA(nuevo, 'Abrirlo en la aplicación'), h('button', { type: 'button', class: 'principal', onclick: cerrar }, 'Cerrar')));
  document.querySelector('.captura-hecho + .acciones button').focus();
  setTimeout(cerrar, 2500); // solo cierra si la abrió el marcador: una pestaña abierta a mano no se cierra sola
}

async function iniciar() {
  const datos = datosDeCaptura(location.search);
  if (datos.error) {
    mostrar(h('p', { role: 'alert', class: 'rota' }, datos.error), h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: cerrar }, 'Cerrar')));
    return;
  }
  const existente = yaGuardado(datos.url, await api('/api/recursos'));
  const campoTitulo = h('input', { type: 'text', value: datos.titulo, placeholder: 'Si lo dejas vacío, se usa la dirección' });
  const notas = h('textarea', { rows: 3 });
  const estado = h('p', { role: 'status', class: 'tenue' });
  const guardar = h('button', { type: 'submit', class: 'principal' }, existente ? 'Guardar de todos modos' : 'Guardar');
  const form = h('form', { class: 'formulario', onsubmit: async (e) => {
    e.preventDefault();
    guardar.disabled = true;
    estado.textContent = 'Guardando…';
    try {
      const vistaPrevia = datos.descripcion || datos.titulo ? { titulo: datos.titulo, descripcion: datos.descripcion } : undefined;
      terminado(await api('/api/recursos', 'POST', { tipo: 'link', url: datos.url, titulo: campoTitulo.value, cuerpo: notas.value, padres: [], vistaPrevia }));
    } catch (err) {
      estado.textContent = `No se guardó: ${err.message}`;
      estado.className = 'rota';
      guardar.disabled = false;
    }
  } },
    h('div', { class: 'campo' }, h('span', {}, 'Dirección'), h('span', { class: 'captura-url' }, datos.url)),
    existente ? h('div', { class: 'nota-form', role: 'alert' },
      h('span', {}, `Esta dirección ya está guardada como «${existente.titulo}».`), enlaceA(existente, 'Abrir el que ya existe')) : null,
    h('label', { class: 'campo' }, h('span', {}, 'Título'), campoTitulo),
    datos.descripcion ? h('p', { class: 'tenue' }, datos.descripcion) : null,
    h('label', { class: 'campo' }, h('span', {}, 'Notas (opcional)'), notas),
    h('div', { class: 'acciones' }, h('span', { class: 'tenue', style: 'flex:1' }, 'Se guardará en la Bandeja, sin tema.'),
      h('button', { type: 'button', onclick: cerrar }, 'Cancelar'), guardar),
    estado);
  mostrar(form);
  (existente ? campoTitulo : guardar).focus();
}

iniciar().catch((e) => mostrar(h('p', { role: 'alert', class: 'rota' }, `No se pudo hablar con la aplicación: ${e.message}. ¿Está abierto el servidor?`)));
