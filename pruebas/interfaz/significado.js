// G-41 · Búsqueda por significado encendida, en un navegador real. Corre aparte de verificar.js porque necesita otro
// servidor: con TELARANA_SEMANTICA=1, TELARANA_OLLAMA hacia ollama-de-prueba.mjs y el puerto 4189. Ver LEEME.md.
async (page) => {
  const R = [];
  const ok = (n, c, x) => R.push(`${c ? 'OK   ' : 'FALLA'} ${n}${x !== undefined ? ' · ' + x : ''}`);
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(String(e)));
  const BASE = 'http://127.0.0.1:4189';
  const pedir = (ruta, cuerpo) => page.evaluate(async ([r, c]) => (await fetch(r, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [ruta, cuerpo]);
  const hasta = async (f) => { for (let i = 0; i < 50; i++) { const x = await f(); if (x) return x; await page.waitForTimeout(200); } return undefined; };
  const titulos = () => page.locator('#lista .fila .titulo').allTextContents();
  const fichaSignificado = page.locator('#lista [data-significado] .ficha');

  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(`${BASE}/`);
  await page.locator('#arbol .nodo').first().waitFor();
  const carro = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Cómo cambiar el aceite del carro G41', cuerpo: 'Paso a paso, con fotos.', padres: [] });
  const guiso = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Guiso de lentejas G41', cuerpo: 'Para el domingo.', padres: [] });
  const listo = await hasta(async () => {
    const [i, todos] = await page.evaluate(async () => [await (await fetch('/api/semantica')).json(), await (await fetch('/api/recursos')).json()]);
    // Las opciones y consecuencias no tienen vector propio: van dentro de su decisión.
    const conVector = todos.filter((r) => r.tipo !== 'opcion' && r.tipo !== 'consecuencia').length;
    return i.activa && i.total === conVector && i.indexados === i.total && !i.calculando && i;
  });
  ok('G-41 encendida: el servidor calcula un vector por recurso (salvo las etapas de Futuros) con el modelo elegido', Boolean(listo) && listo.modelo === 'embeddinggemma', listo ? `${listo.indexados} de ${listo.total}` : 'no terminó');

  await page.reload();
  await page.locator('#arbol .nodo').first().waitFor();
  await page.fill('#buscar', 'automóvil');
  await fichaSignificado.waitFor();
  ok('G-41 por palabras, «automóvil» no encuentra la nota del carro', !(await titulos()).some((t) => t.includes('carro G41')));
  ok('G-41 al buscar aparece «Por significado», apagada, con lo que hace', (await fichaSignificado.getAttribute('aria-pressed')) === 'false'
    && /otras palabras \(embeddinggemma, en este computador\)/.test(await page.locator('#lista [data-significado] [role=status]').textContent()));
  await fichaSignificado.click();
  const primero = await hasta(async () => (await titulos())[0]);
  ok('G-41 «Por significado» trae primero la nota del carro', primero === carro.titulo, primero);
  ok('G-41 dice que ordena por parecido y cuántos recursos están preparados', /Ordenado por parecido · \d+ de \d+ recursos preparados/.test(await page.locator('#lista [data-significado] [role=status]').textContent()));
  ok('G-41 una búsqueda por significado no se guarda como vista', (await page.getByRole('button', { name: /Guardar como vista/ }).count()) === 0);
  // G-44: el vault de ejemplo tiene 3 capturas; el Ollama de prueba «ve» un carro rojo en cualquier imagen.
  const imagenes = await hasta(async () => { const i = await page.evaluate(async () => (await (await fetch('/api/semantica')).json()).imagenes); return i && i.total > 0 && i.descritas === i.total && !i.describiendo && i; });
  ok('G-44 el modelo de visión describe todas las imágenes', Boolean(imagenes) && imagenes.vision === 'qwen3-vl:4b-instruct', imagenes ? `${imagenes.descritas} de ${imagenes.total}` : 'no terminó');
  await page.reload(); // la página trae de nuevo el estado de las imágenes
  await page.locator('#arbol .nodo').first().waitFor();
  await page.fill('#buscar', 'automóvil rojo');
  await fichaSignificado.waitFor();
  if ((await fichaSignificado.getAttribute('aria-pressed')) !== 'true') await fichaSignificado.click();
  ok('G-44 la lista dice cuántas imágenes están descritas', Boolean(await hasta(async () => /\d+ de \d+ imágenes descritas/.test(await page.locator('#lista [data-significado] [role=status]').textContent()))));
  await page.locator('#lista .filtros .ficha', { hasText: /^imagen$/ }).click();
  const capturas = await hasta(async () => { const t = await titulos(); return t.length > 0 && t.every((x) => x.startsWith('Captura')) && t; });
  ok('G-44 una imagen se encuentra por lo que se ve en ella, no por su título', Boolean(capturas), capturas ? capturas.join(' | ') : (await titulos()).join(' | '));
  await page.locator('#lista .filtros .ficha', { hasText: /^Todos$/ }).click();
  await page.fill('#buscar', 'automóvil');
  await page.fill('#buscar', 'receta');
  ok('G-41 sigue encendida al cambiar el texto: «receta» trae el guiso', (await hasta(async () => (await titulos())[0] === guiso.titulo && guiso.titulo)) === guiso.titulo);
  await fichaSignificado.click();
  ok('G-41.2 al apagarla vuelve la búsqueda por palabras', Boolean(await hasta(async () => !(await titulos()).includes(guiso.titulo) && (await fichaSignificado.getAttribute('aria-pressed')) === 'false')));

  // Si Ollama deja de responder, se dice y la búsqueda normal sigue.
  await page.route('**/api/semantica/buscar**', (ruta) => ruta.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ activa: true, indexados: 1, total: 1, resultados: [], error: 'No se pudo buscar: Ollama no responde en http://127.0.0.1:11435.' }) }));
  await fichaSignificado.click();
  await page.fill('#buscar', 'otra consulta');
  const aviso = await hasta(async () => { const t = await page.locator('#lista [data-significado] .rota').textContent().catch(() => ''); return t.includes('Ollama no responde') && t; });
  ok('G-41 si Ollama no responde, la lista lo dice', Boolean(aviso), aviso);
  await page.unroute('**/api/semantica/buscar**');
  // Si nada alcanza el parecido mínimo, la lista lo dice en vez de mostrar lo menos lejano.
  await page.route('**/api/semantica/buscar**', (ruta) => ruta.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ activa: true, minimo: 0.22, indexados: 1, total: 1, resultados: [] }) }));
  await page.fill('#buscar', 'nada que ver con el vault');
  const sinParecido = await hasta(async () => { const t = await page.locator('#lista [data-significado] [role=status]').textContent().catch(() => ''); return t.includes('Nada se parece lo suficiente') && t; });
  ok('G-41 si nada alcanza el parecido mínimo, la lista lo dice y no muestra nada', Boolean(sinParecido) && /mínimo 0,22/.test(sinParecido) && (await titulos()).length === 0, sinParecido);
  await page.unroute('**/api/semantica/buscar**');
  await fichaSignificado.click();
  await page.fill('#buscar', 'guiso');
  ok('G-41 y apagándola se sigue buscando por palabras', Boolean(await hasta(async () => (await titulos()).includes(guiso.titulo))));

  // G-51: se apaga y se enciende desde «Ajustes», sin reiniciar, y la elección queda en el servidor.
  const estadoAjuste = () => page.locator('#dialogo [data-estado-significado]').textContent();
  const botonAjuste = page.locator('#dialogo [data-cambiar-significado]');
  await page.locator('#ajustes').click();
  await page.locator('#dialogo[open] [data-estado-significado]').waitFor();
  ok('G-51.1 «Ajustes» dice que está encendida, con qué modelo y cuántos recursos tiene preparados', /^Encendida · embeddinggemma · \d+ de \d+ recursos preparados/.test(await estadoAjuste()), await estadoAjuste());
  await botonAjuste.click();
  await page.waitForFunction(() => /^Apagada/.test(document.querySelector('#dialogo [data-estado-significado]')?.textContent ?? ''), null, { timeout: 4000 });
  ok('G-51.1 «Apagar» la apaga sin reiniciar y el botón pasa a «Encender»', /Encender/.test(await botonAjuste.textContent()));
  await page.keyboard.press('Escape');
  await page.fill('#buscar', 'guiso');
  await page.locator('#lista .fila').first().waitFor();
  ok('G-51.1 apagada, el buscador ya no muestra «Por significado»', (await fichaSignificado.count()) === 0);
  await page.reload();
  await page.locator('#arbol .nodo').first().waitFor();
  await page.fill('#buscar', 'guiso');
  await page.locator('#lista .fila').first().waitFor();
  ok('G-51.2 al recargar sigue apagada: la elección está en el servidor', (await fichaSignificado.count()) === 0 && (await page.evaluate(async () => (await (await fetch('/api/semantica')).json()).activa)) === false);
  await page.locator('#ajustes').click();
  await botonAjuste.click();
  await page.waitForFunction(() => /^Encendida/.test(document.querySelector('#dialogo [data-estado-significado]')?.textContent ?? ''), null, { timeout: 4000 });
  await page.keyboard.press('Escape');
  await page.fill('#buscar', 'receta');
  await fichaSignificado.waitFor({ timeout: 4000 });
  const otraVez = await hasta(async () => { const i = await page.evaluate(async () => (await (await fetch('/api/semantica')).json())); return i.indexados === i.total && !i.calculando && i; });
  ok('G-51.3 encendida otra vez vuelve la ficha y la caché ya está lista', (await fichaSignificado.count()) === 1 && Boolean(otraVez), otraVez ? `${otraVez.indexados} de ${otraVez.total}` : 'no terminó');
  await page.fill('#buscar', '');

  await pedir('/api/eliminar', { ids: [carro.id, guiso.id] });
  // Como en verificar.js, los 40x no cuentan: el navegador pide /favicon.ico, que no existe.
  const reales = errores.filter((e) => !/40[0-9]|41[35]/.test(e));
  ok('Sin errores en la consola del navegador', reales.length === 0, reales.slice(0, 3).join(' | ') || undefined);
  return R.join('\n');
}
