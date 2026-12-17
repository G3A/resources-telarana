// Verificación de la interfaz en un navegador real, criterio por criterio del backlog (bloques A, B, C, D y E-A a E-D y E-F), más la búsqueda, el filtro por plataforma y la papelera.
// No es parte de `node --test`: necesita playwright-cli y una copia de datos/. Ver LEEME.md en esta carpeta.
// Supone los temas que creó clasificar.mjs (Seguridad, Pruebas, WildFly y JBoss, Java y Spring Boot).
async (page) => {
  const R = [];
  const ok = (n, c, x) => R.push(`${c ? 'OK   ' : 'FALLA'} ${n}${x !== undefined ? ' · ' + x : ''}`);
  const DIR = 'RUTA_DE_LOS_ARCHIVOS_DE_PRUEBA'; // la reemplaza preparar.mjs
  // preparar.mjs copia aquí accesibilidad.js (auditarContraste, auditarNombres y auditarFoco, G-35).
  /* AUDITORIA_DE_ACCESIBILIDAD */
  const errores = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(String(e)));
  const todos = () => page.evaluate(async () => (await fetch('/api/recursos')).json());
  const uno = async (id) => (await todos()).find((r) => r.id === id);
  const nodo = (nombre) => page.locator('#arbol .nodo').filter({ has: page.locator('.nombre', { hasText: new RegExp(`^${nombre}$`) }) });
  const cuentaNodo = async (nombre) => Number(await nodo(nombre).locator('.cuenta').textContent());
  // Cada aviso que muestra la app queda numerado (data-serie), y cada acción del usuario marca un corte (G-09).
  // «aviso» solo acepta uno posterior al último corte: el del paso anterior, aunque diga lo mismo, ya no sirve.
  await page.addInitScript(() => {
    window.__avisos = 0;
    window.__corte = 0;
    const cortar = () => { window.__corte = window.__avisos; };
    for (const tipo of ['click', 'keydown']) document.addEventListener(tipo, (e) => { if (e.isTrusted) cortar(); }, true);
    for (const tipo of ['drop', 'paste']) document.addEventListener(tipo, cortar, true); // la prueba los simula
    document.addEventListener('DOMContentLoaded', () => {
      const a = document.getElementById('aviso');
      if (!a) return; // otro documento: un PDF en su marco, about:blank
      new MutationObserver(() => { a.dataset.serie = String(++window.__avisos); }).observe(a, { childList: true });
    });
  });
  const aviso = async (texto) => {
    try {
      await page.waitForFunction((t) => {
        const a = document.getElementById('aviso');
        const normal = (s) => s.replace(/\s+/g, ' ').toLowerCase();
        return Number(a?.dataset.serie) > window.__corte && normal(a.textContent).includes(normal(t));
      }, texto, { timeout: 4000 });
      return true;
    } catch { return false; }
  };
  // El detalle terminó de pedirse y pintarse: la app quita aria-busy de #detalle.
  const detalleListo = () => page.locator('#detalle:not([aria-busy])').waitFor({ state: 'attached', timeout: 4000 });
  const filas = () => page.locator('#lista .fila');
  // Lo que depende de la consulta de cambios de la página (cada 10 s, G-52) espera hasta POR_FUERA.
  const POR_FUERA = 14000;
  const hasta = async (buscarlo, ms = 5000) => { for (let i = 0; i < ms / 200; i++) { const x = await buscarlo(); if (x) return x; await page.waitForTimeout(200); } return undefined; };
  const resumen = () => page.locator('.cabecera .tenue').first().textContent();
  const seccion = async (nombre, fn) => { try { await fn(); } catch (e) { R.push(`ERROR ${nombre} · ${String(e.message).split('\n')[0]}`); await page.keyboard.press('Escape').catch(() => {}); } };
  const buscar = async (t) => { await page.fill('#buscar', t); };
  const titulosVisibles = () => page.locator('#lista .fila .titulo').allTextContents();

  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('http://127.0.0.1:4188/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await filas().first().waitFor();
  const inicio = await todos();
  const hijos = (id, lista) => lista.filter((r) => r.padres.includes(id));
  // Lo que hay en un tema, como lo cuenta el árbol y lo muestra la lista: sus recursos y los de sus subtemas, una vez cada
  // uno, sin los subtemas mismos y sin entrar en las decisiones (sus opciones y consecuencias viven dentro de ellas).
  const contenido = (id, lista) => {
    const vistos = new Set([id]), dentro = [], pila = [id];
    while (pila.length) for (const h of hijos(pila.pop(), lista)) if (!vistos.has(h.id)) { vistos.add(h.id); if (h.tipo !== 'tema') dentro.push(h); if (h.tipo !== 'decision') pila.push(h.id); }
    return dentro;
  };

  await seccion('A-01', async () => {
    ok('A-01.1 Bandeja seleccionada al cargar', (await page.locator('#arbol .nodo[aria-current="true"] .nombre').textContent()) === 'Bandeja' && (await page.locator('h1').textContent()) === 'Bandeja');
    const esperados = inicio.filter((r) => !r.padres.length && r.tipo !== 'tema' && r.tipo !== 'decision').length;
    ok('A-01.1 la Bandeja lista lo que no tiene padre ni es tema', (await resumen()) === `${esperados} de ${esperados}`, await resumen());
    const temas = inicio.filter((r) => r.tipo === 'tema' && !r.padres.length);
    let iguales = 0;
    for (const t of temas) if ((await cuentaNodo(t.titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))) === contenido(t.id, inicio).length) iguales++;
    ok('A-01.2 la cantidad de cada tema coincide con sus recursos y los de sus subtemas', iguales === temas.length, `${iguales} de ${temas.length} temas`);
    // El número del árbol es lo que muestra la lista al abrir el tema; las fichas «En:» la acotan a lo directo o a un subtema.
    const conSub = temas.find((t) => contenido(t.id, inicio).some((r) => !r.padres.includes(t.id)));
    if (conSub) {
      const total = contenido(conSub.id, inicio).length, directos = contenido(conSub.id, inicio).filter((r) => r.padres.includes(conSub.id)).length;
      const sub = hijos(conSub.id, inicio).filter((x) => x.tipo === 'tema').sort((a, b) => contenido(b.id, inicio).length - contenido(a.id, inicio).length)[0];
      const enSub = contenido(sub.id, inicio).length;
      await nodo(conSub.titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).click();
      const lista = await resumen();
      const marcas = await page.locator('#lista .fila .en-subtema').count();
      const fichaRama = (texto) => page.locator('.filtros .ficha', { hasText: new RegExp(`^${texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} · \\d+$`) });
      await fichaRama('Directos').click();
      const soloDirectos = await resumen();
      await fichaRama(sub.titulo).click();
      const soloSub = await resumen();
      const textoFicha = await fichaRama(sub.titulo).textContent();
      await fichaRama(sub.titulo).click();
      const deVuelta = await resumen();
      ok('A-01.2 la lista de un tema trae lo de sus subtemas y el árbol dice ese mismo número', lista === `${total} de ${total}` && (await cuentaNodo(conSub.titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))) === total && marcas > 0, `${conSub.titulo}: ${lista}, ${marcas} con subtema`);
      ok('A-01.2 la ficha «Directos» deja lo que cuelga del tema mismo', soloDirectos === `${directos} de ${total}`, soloDirectos);
      ok('A-01.2 la ficha de un subtema deja lo suyo y lo de sus subtemas, y al pulsarla otra vez vuelve todo', soloSub === `${enSub} de ${total}` && textoFicha.endsWith(` · ${enSub}`) && deVuelta === `${total} de ${total}`, `${sub.titulo}: ${soloSub} → ${deVuelta}`);
    } else ok('A-01.2 hay un tema con subtemas para revisar la lista', false);
    await nodo('Bandeja').click();
    await page.getByRole('button', { name: 'Desplegar Pruebas', exact: true }).click();
    ok('A-01.3 la flecha despliega sin cambiar la selección', (await nodo('TDD y pruebas unitarias').count()) === 1 && (await page.locator('#arbol .nodo[aria-current="true"] .nombre').textContent()) === 'Bandeja');
    await page.getByRole('button', { name: 'Plegar Pruebas', exact: true }).click();
    ok('A-01.3 la flecha pliega', (await nodo('TDD y pruebas unitarias').count()) === 0);
    await nodo('Java y Spring Boot').click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await filas().first().locator('input[type=checkbox]').check();
    const habiaLote = await page.locator('.lote').count();
    await nodo('Seguridad').click();
    ok('A-01.4 cambiar de tema vuelve a la página 1 y limpia las casillas', habiaLote === 1 && (await page.locator('.lote').count()) === 0 && /Página 1 de/.test(await page.locator('.paginador').textContent()) && (await page.locator('h1').textContent()) === 'Seguridad');
  });

  await seccion('A-02', async () => {
    await nodo('Todos').click();
    const conTilde = inicio.find((r) => /[áéíóú]/.test(r.titulo) && r.titulo.length > 12);
    const sinTilde = conTilde.titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    await buscar(sinTilde);
    ok('A-02.1 la búsqueda ignora mayúsculas y tildes', (await titulosVisibles()).includes(conTilde.titulo), `«${sinTilde.slice(0, 40)}»`);
    const conMeta = inicio.find((r) => r.url);
    await buscar(conMeta.url.split('/')[2].toUpperCase());
    ok('A-02.1 busca también en la dirección', (await filas().count()) > 0);
    await buscar('');
    await page.locator('.filtros .ficha', { hasText: /^imagen$/ }).click();
    const tipos = await page.locator('#lista .fila .tipo').allTextContents();
    const imagenes = inicio.filter((r) => r.tipo === 'imagen').length;
    ok('A-02.2 el filtro «imagen» deja solo imágenes y dice N de M', tipos.every((t) => t === 'imagen') && (await resumen()) === `${imagenes} de ${inicio.length}`, await resumen());
    await page.locator('.filtros .ficha', { hasText: /^Todos$/ }).click();
    const fichaDominio = page.locator('.filtros .ficha', { hasText: ' · ' }).filter({ hasNotText: 'cercanía' }).first();
    const [dom, n] = (await fichaDominio.textContent()).split(' · ');
    await fichaDominio.click();
    const filtrado = await resumen();
    await page.locator('.filtros .ficha[aria-pressed="true"]', { hasText: dom }).click();
    ok('A-02.3 el botón de dominio filtra y al pulsarlo otra vez se quita', Number(filtrado.split(' ')[0]) >= Number(n) && Number(filtrado.split(' ')[0]) < inicio.length, `${dom}: ${filtrado} → ${await resumen()}`);
    ok('A-02.3 sin filtro vuelve el total', (await resumen()) === `${inicio.length} de ${inicio.length}`);
    await page.selectOption('#por-pagina', '10');
    const diez = (await filas().count()) === 10 && /1–10 de/.test(await page.locator('.paginador').textContent());
    await page.reload();
    await filas().first().waitFor();
    ok('A-02.4 «10 por página» muestra 10 y se conserva al recargar', diez && (await page.locator('#por-pagina').inputValue()) === '10' && (await filas().count()) === 10);
    for (let i = 0; i < 20 && !(await page.getByRole('button', { name: 'Siguiente' }).isDisabled()); i++) await page.getByRole('button', { name: 'Siguiente' }).click();
    ok('A-02.5 en la última página «Siguiente» está deshabilitado', await page.getByRole('button', { name: 'Siguiente' }).isDisabled(), (await page.locator('.paginador').textContent()).match(/Página \d+ de \d+/)[0]);
    await buscar('zzzqqqxxx');
    ok('A-02.6 sin resultados: mensaje y sin paginador', /Ningún recurso coincide/.test(await page.locator('#lista .vacio').textContent()) && (await page.locator('.paginador').count()) === 0);
    await buscar('');
  });

  let temaUI = null;
  await seccion('A-03', async () => {
    await page.getByRole('button', { name: 'Seleccionar esta página' }).click();
    ok('A-03.5 «Seleccionar esta página» marca solo las visibles', (await page.locator('.lote strong').textContent()) === '10 seleccionados');
    await page.getByRole('button', { name: 'Quitar selección' }).click();
    const antes = await todos();
    const ids3 = antes.filter((r) => !r.padres.length && r.tipo !== 'tema' && r.tipo !== 'decision').sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, 3);
    for (let i = 0; i < 3; i++) await filas().nth(i).locator('input[type=checkbox]').check();
    await page.fill('.lote .buscador input', 'segurid');
    await page.locator('.lote .opciones button', { hasText: 'Seguridad' }).first().click();
    const avisado = await aviso('3 recursos anidados en «Seguridad»');
    const despues = await todos();
    ok('A-03.1 tres marcados quedan en el tema, con aviso y sin selección', avisado && ids3.every((x) => despues.find((r) => r.id === x.id).padres.includes('tema-seguridad')) && (await page.locator('.lote').count()) === 0);
    for (let i = 0; i < 2; i++) await filas().nth(i).locator('input[type=checkbox]').check();
    await page.fill('.lote .buscador input', 'Tema de prueba UI');
    await page.locator('.lote .opciones button', { hasText: 'Crear el tema «Tema de prueba UI»' }).click();
    await aviso('anidados en «Tema de prueba UI»');
    temaUI = (await todos()).find((r) => r.titulo === 'Tema de prueba UI');
    ok('A-03.2 crear el tema desde el buscador y anidar en él', Boolean(temaUI) && (await cuentaNodo('Tema de prueba UI')) === 2);
    await nodo('Todos').click();
    await buscar('pruebas');
    await page.getByRole('checkbox', { name: 'Seleccionar Pruebas', exact: true }).check();
    await page.fill('.lote .buscador input', 'TDD y pruebas');
    await page.locator('.lote .opciones button', { hasText: 'TDD y pruebas unitarias' }).first().click();
    const ciclo = await aviso('ciclo');
    ok('A-03.3 anidar un tema dentro de su descendiente se rechaza', ciclo && (await uno('tema-pruebas')).padres.length === 0);
    await page.getByRole('button', { name: 'Quitar selección' }).click();
    await buscar('');
    const yaEn = hijos('tema-seguridad', await todos())[0];
    await nodo('Seguridad').click();
    await filas().first().locator('input[type=checkbox]').check();
    const marcado = (await titulosVisibles())[0];
    await page.fill('.lote .buscador input', 'Tema de prueba');
    await page.locator('.lote .opciones button', { hasText: 'Tema de prueba UI' }).first().click();
    await aviso('anidados');
    const doble = (await todos()).find((r) => r.titulo === marcado && r.padres.includes(temaUI.id));
    ok('A-01.5 un recurso con dos padres aparece en ambos temas', Boolean(doble) && doble.padres.includes('tema-seguridad') && Boolean(yaEn));
    await nodo('Tema de prueba UI').click();
    ok('A-01.5 …y se ve en el segundo tema', (await titulosVisibles()).includes(marcado));
  });

  await seccion('A-04', async () => {
    await nodo('Seguridad').click();
    await page.locator('.filtros .ficha', { hasText: /^link$/ }).click();
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle .titulo-edit').waitFor();
    const enlace = page.locator('#detalle a.rompe');
    ok('A-04.1 el detalle de un link muestra tipo, enlace en otra pestaña, padres, metacampos y notas',
      /link/.test(await page.locator('#detalle .tenue').first().textContent()) && (await enlace.getAttribute('target')) === '_blank' && /noopener/.test(await enlace.getAttribute('rel'))
      && (await page.locator('#detalle .chip').count()) >= 1 && (await page.locator('#detalle .seccion h2', { hasText: /^Notas$/ }).count()) === 1 && /Metacampos/i.test(await page.locator('#detalle').textContent()));
    const idAbierto = await page.evaluate(() => [...document.querySelectorAll('#detalle .ruta')][0].textContent);
    const original = await page.locator('#detalle .titulo-edit').inputValue();
    await page.fill('#detalle .titulo-edit', 'Título editado desde la UI');
    await page.keyboard.press('Tab');
    await aviso('Guardado');
    ok('A-04.3 cambiar el título lo guarda y la lista lo muestra', (await titulosVisibles()).includes('Título editado desde la UI') && (await todos()).some((r) => r.titulo === 'Título editado desde la UI'));
    await page.fill('#detalle .titulo-edit', '   ');
    await page.keyboard.press('Tab');
    const rechazo = await aviso('título no puede quedar vacío');
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Título editado desde la UI', null, { timeout: 4000 }).catch(() => {});
    ok('A-04.3 un título vacío se rechaza y se conserva el anterior', rechazo && (await page.locator('#detalle .titulo-edit').inputValue()) === 'Título editado desde la UI', `antes: «${original.slice(0, 30)}»`);
    const rec = (await todos()).find((r) => r.titulo === 'Título editado desde la UI');
    // metacampos: el recurso puede traer otros (formato, autor); esos no deben cambiar
    const previos = (await uno(rec.id)).metacampos;
    const con = (extra) => JSON.stringify({ ...previos, ...extra });
    await page.fill('#detalle [aria-label="Nombre del metacampo nuevo"]', 'estado');
    await page.fill('#detalle [aria-label="Valor del metacampo nuevo"]', 'leído');
    await page.locator('#detalle').getByRole('button', { name: 'Agregar', exact: true }).click();
    await aviso('Metacampo agregado');
    await page.locator('#detalle [aria-label="Valor de estado"]').waitFor();
    await page.fill('#detalle [aria-label="Nombre del metacampo nuevo"]', 'prioridad');
    await page.fill('#detalle [aria-label="Valor del metacampo nuevo"]', 'alta');
    await page.locator('#detalle').getByRole('button', { name: 'Agregar', exact: true }).click();
    await page.locator('#detalle [aria-label="Valor de prioridad"]').waitFor();
    const m1 = (await uno(rec.id)).metacampos;
    await page.locator('#detalle .meta', { has: page.locator('[aria-label="Valor de estado"]') }).locator('[aria-label="Nombre del metacampo"]').fill('situación');
    await page.keyboard.press('Tab');
    await page.locator('#detalle [aria-label="Valor de situación"]').waitFor();
    await page.fill('#detalle [aria-label="Valor de situación"]', 'pendiente');
    await page.keyboard.press('Tab');
    await hasta(async () => (await uno(rec.id)).metacampos['situación'] === 'pendiente');
    await detalleListo();
    const m2 = (await uno(rec.id)).metacampos;
    await page.locator('#detalle').getByRole('button', { name: 'Eliminar prioridad' }).click();
    await aviso('Metacampo eliminado');
    const m3 = (await uno(rec.id)).metacampos;
    ok('A-04.5 agregar, renombrar, cambiar y eliminar metacampos sin alterar los demás',
      JSON.stringify(m1) === con({ estado: 'leído', prioridad: 'alta' }) && JSON.stringify(m2) === con({ situación: 'pendiente', prioridad: 'alta' }) && JSON.stringify(m3) === con({ situación: 'pendiente' }), JSON.stringify([m1, m2, m3]));
    // notas: si ya hay algo escrito se ven interpretadas y hay que pulsar «Editar notas»
    if (await page.locator('#detalle').getByRole('button', { name: 'Editar notas' }).count()) await page.locator('#detalle').getByRole('button', { name: 'Editar notas' }).click();
    await page.fill('#detalle textarea', 'Nota escrita en la prueba de interfaz.');
    await page.getByRole('button', { name: 'Guardar notas' }).click();
    await aviso('Notas guardadas');
    const tras = await page.evaluate(async (id) => (await fetch(`/api/recursos/${encodeURIComponent(id)}`)).json(), rec.id);
    ok('A-04.6 guardar notas cambia el cuerpo y conserva la fecha de origen', tras.cuerpo.trim() === 'Nota escrita en la prueba de interfaz.' && tras.fecha === rec.fecha && Boolean(tras.fecha), idAbierto);
    // fijo al desplazar
    await nodo('Todos').click();
    await page.selectOption('#por-pagina', '25');
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForFunction(() => window.scrollY > 0);
    await detalleListo();
    const caja = await page.locator('#detalle').boundingBox();
    ok('A-04.7 a 1366 px el detalle queda fijo al desplazar la lista', caja && Math.abs(caja.y - 72) < 3 && caja.y + caja.height <= 900, `y=${Math.round(caja.y)} alto=${Math.round(caja.height)}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    // quitar padre
    const padresAntes = (await uno(rec.id)).padres;
    await page.locator('#detalle .chip button').first().click();
    await aviso('Se quitó el padre');
    const padresDespues = (await uno(rec.id)).padres;
    ok('A-04.4 «Quitar» deja de colgar del padre; sin padres vuelve a la Bandeja', padresDespues.length === padresAntes.length - 1 && (padresDespues.length > 0 || /Está en la Bandeja/.test(await page.locator('#detalle').textContent())), `${padresAntes.length} → ${padresDespues.length}`);
    ok('B-01.3 al cambiar los padres a mano deja de figurar como clasificado por el programa', (await uno(rec.id)).clasificadoPor === null);
    // imagen
    await page.locator('.filtros .ficha', { hasText: /^imagen$/ }).click();
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle img.vista').waitFor();
    await page.waitForFunction(() => document.querySelector('#detalle img.vista')?.complete);
    ok('A-04.2 una imagen se muestra desde datos/imagenes', (await page.evaluate(() => document.querySelector('#detalle img.vista').naturalWidth)) > 0, await page.locator('#detalle img.vista').getAttribute('src'));
    await page.locator('.filtros .ficha', { hasText: /^Todos$/ }).click();
  });

  await seccion('A-05', async () => {
    // Desde G-24 el archivo creado por fuera entra solo, sin «Recargar datos»; recargar sigue diciendo cuántos omitió.
    const solo = await hasta(async () => (await todos()).some((r) => r.id === 'raro-ui'));
    const antes = (await todos()).length;
    await page.getByRole('button', { name: 'Recargar datos' }).click();
    const dicho = await aviso('1 archivos omitidos');
    ok('A-05.1 y .3 el archivo creado por fuera entra, y recargar dice cuántos omitió', solo && dicho && (await todos()).length === antes, await page.locator('#aviso').textContent());
    await buscar('Direccion rara UI');
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle .titulo-edit').waitFor();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Direccion rara UI');
    ok('A-04.8 una dirección que no es http(s) se muestra como texto, no como enlace', (await page.locator('#detalle a.rompe').count()) === 0 && (await page.locator('#detalle span.rompe').textContent()) === 'javascript:alert(1)');
    await buscar('');
  });

  await seccion('B-01', async () => {
    const lista = await todos();
    const tema = lista.find((t) => t.tipo === 'tema' && !t.padres.length && contenido(t.id, lista).some((r) => r.clasificadoPor === 'cercania'));
    await nodo(tema.titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).click();
    const ficha = page.locator('.filtros .ficha', { hasText: 'Clasificados por cercanía' });
    const n = Number((await ficha.textContent()).split(' · ')[1]);
    await ficha.click();
    ok('B-01.2 el filtro «clasificados por cercanía» muestra solo esos', (await resumen()).startsWith(`${n} de`) && n === contenido(tema.id, await todos()).filter((r) => r.clasificadoPor === 'cercania').length, `${tema.titulo}: ${await resumen()}`);
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle', { hasText: 'Lo clasificó el programa por cercanía' }).waitFor({ timeout: 4000 });
    ok('B-01.1 el detalle dice si fue por palabras clave o por cercanía', true);
    await ficha.click();
  });

  await seccion('B-02', async () => {
    await nodo('Seguridad').click();
    const previo = await todos();
    const en = (lista, tema) => new Set(lista.filter((r) => r.padres.includes(tema)).map((r) => r.id));
    for (let i = 0; i < 2; i++) await filas().nth(i).locator('input[type=checkbox]').check();
    ok('B-02 en un tema la barra ofrece «Agregar a…» y «Mover a…»', (await page.locator('.lote select option').allTextContents()).join('|') === 'Agregar a…|Mover a…');
    await page.selectOption('.lote select', 'mover');
    await page.fill('.lote .buscador input', 'wildfly');
    await page.locator('.lote .opciones button', { hasText: 'WildFly y JBoss' }).first().click();
    const dicho = await aviso('2 recursos movidos a «WildFly y JBoss»');
    const medio = await todos();
    const salieron = [...en(previo, 'tema-seguridad')].filter((id) => !en(medio, 'tema-seguridad').has(id));
    ok('B-02.1 «Mover a…» cambia el tema actual por el destino', dicho && salieron.length === 2 && salieron.every((id) => en(medio, 'tema-wildfly').has(id)) && medio.filter((r) => salieron.includes(r.id)).every((r) => r.padres.length === previo.find((x) => x.id === r.id).padres.length), `${salieron.length} salieron de Seguridad`);
    await filas().first().locator('input[type=checkbox]').check();
    await page.fill('.lote .buscador input', 'wildfly');
    await page.locator('.lote .opciones button', { hasText: 'WildFly y JBoss' }).first().click();
    await aviso('1 recurso anidado en');
    const fin = await todos();
    const sumados = [...en(fin, 'tema-wildfly')].filter((id) => !en(medio, 'tema-wildfly').has(id));
    ok('B-02.2 «Agregar a…» conserva el tema actual y suma el destino', sumados.length === 1 && en(fin, 'tema-seguridad').has(sumados[0]) && en(fin, 'tema-seguridad').size === en(medio, 'tema-seguridad').size, await page.locator('#aviso span').textContent());
    await nodo('Bandeja').click();
    await filas().first().locator('input[type=checkbox]').check();
    const enBandeja = await page.locator('.lote select').count();
    await nodo('Todos').click();
    await filas().first().locator('input[type=checkbox]').check();
    ok('B-02.3 en la Bandeja y en Todos solo se ofrece agregar', enBandeja === 0 && (await page.locator('.lote select').count()) === 0 && /Agregar a…/.test(await page.locator('.lote .buscador input').getAttribute('placeholder')));
    await page.getByRole('button', { name: 'Quitar selección' }).click();
  });

  const abrirNuevo = async (pestana) => {
    await page.getByRole('button', { name: 'Nuevo recurso' }).click();
    await page.locator('#dialogo[open]').waitFor();
    if (pestana) await page.locator('#dialogo .ficha', { hasText: pestana }).click();
  };

  await seccion('C-01 a C-03', async () => {
    await nodo('Seguridad').click();
    const cuantos = (await todos()).length;
    await abrirNuevo();
    await page.fill('#dialogo input[type=url]', 'ftp://servidor.example/archivo');
    await page.getByRole('button', { name: 'Guardar link' }).click();
    const rechazo = await aviso('debe empezar por http');
    ok('C-01.4 una dirección que no es http(s) se rechaza y no crea nada', rechazo && (await todos()).length === cuantos && (await page.locator('#dialogo[open]').count()) === 1);
    await page.fill('#dialogo input[type=url]', 'http://localhost:9999/interno');
    await page.getByRole('button', { name: 'Traer datos de la página' }).click();
    await page.locator('#dialogo [role=status]', { hasText: 'no se consultó' }).first().waitFor({ timeout: 4000 });
    ok('C-03.3 una dirección interna no se consulta y lo dice', true);
    await page.fill('#dialogo input[type=url]', 'https://Ejemplo-Nuevo.test/Ruta/De/Prueba/');
    await page.getByRole('button', { name: 'Guardar link' }).click();
    await aviso('Link guardado');
    const nuevo = (await todos()).find((r) => r.url === 'https://Ejemplo-Nuevo.test/Ruta/De/Prueba/');
    ok('C-01.1 el link se crea en el tema y aparece en la lista sin recargar', Boolean(nuevo) && nuevo.padres.join() === 'tema-seguridad' && (await titulosVisibles()).includes(nuevo.titulo) && (await page.locator('#dialogo[open]').count()) === 0);
    ok('C-01.3 sin título se usa dominio y ruta', nuevo.titulo === 'ejemplo-nuevo.test/Ruta/De/Prueba', nuevo.titulo);
    await abrirNuevo();
    await page.fill('#dialogo input[type=url]', 'https://EJEMPLO-nuevo.test/Ruta/De/Prueba');
    const avisoRepetido = await page.locator('#dialogo .nota-form').textContent();
    ok('C-02.1 y .3 avisa que la dirección ya existe, ignorando mayúsculas del dominio y barra final', /ya está guardada como «ejemplo-nuevo.test/.test(avisoRepetido) && (await page.locator('#dialogo .nota-form button').textContent()) === 'Abrir el que ya existe');
    await page.fill('#dialogo .campo input[type=text]', 'Copia a propósito');
    await page.getByRole('button', { name: 'Guardar link' }).click();
    await aviso('Link guardado');
    ok('C-02.2 el aviso no bloquea: se puede crear de todos modos', (await todos()).some((r) => r.titulo === 'Copia a propósito'));
    await nodo('Bandeja').click();
    await abrirNuevo();
    ok('C-01.2 en la Bandeja el formulario dice que quedará sin tema', /Se guardará en la Bandeja/.test(await page.locator('#dialogo').textContent()));
    await page.fill('#dialogo input[type=url]', 'https://example.com/');
    await page.fill('#dialogo .campo input[type=text]', 'Mi título');
    await page.getByRole('button', { name: 'Traer datos de la página' }).click();
    await page.waitForFunction(() => /Listo|No se pudo/.test(document.querySelector('#dialogo .linea [role=status]')?.textContent ?? ''), null, { timeout: 20000 });
    const estadoVista = await page.locator('#dialogo .linea [role=status]').textContent();
    ok('C-03.2 traer datos no pisa un título ya escrito', (await page.locator('#dialogo .campo input[type=text]').inputValue()) === 'Mi título', estadoVista);
    await page.fill('#dialogo .campo input[type=text]', '');
    await page.getByRole('button', { name: 'Traer datos de la página' }).click();
    await page.waitForFunction(() => !document.querySelector('#dialogo .linea button').disabled, null, { timeout: 20000 });
    const traido = await page.locator('#dialogo .campo input[type=text]').inputValue();
    await page.getByRole('button', { name: 'Guardar link' }).click();
    // Se espera a que el recurso exista, con su vista previa.
    const conVista = await hasta(async () => (await todos()).find((r) => r.url === 'https://example.com/' && !r.padres.length));
    ok('C-03.1 traer datos completa el título y guarda la vista previa (depende de internet)', traido.length > 0 && Boolean(conVista?.vistaPrevia?.titulo), `título traído: «${traido}»`);
    ok('C-01.2 un link creado en la Bandeja queda sin padre', Boolean(conVista));
  });

  await seccion('C-04', async () => {
    await nodo('Bandeja').click();
    await abrirNuevo('Apunte');
    const cuantos = (await todos()).length;
    await page.locator('#dialogo').getByRole('button', { name: 'Guardar apunte' }).click();
    const rechazo = await aviso('Escribe un título o un contenido');
    ok('C-04.3 una nota vacía no se guarda', rechazo && (await todos()).length === cuantos);
    await page.fill('#dialogo textarea', `Primera línea de la nota de prueba que es deliberadamente larga para pasar de los ochenta caracteres permitidos\nSegunda línea`);
    await page.locator('#dialogo').getByRole('button', { name: 'Guardar apunte' }).click();
    await aviso('Apunte guardado');
    const nota = (await todos()).find((r) => r.tipo === 'nota');
    ok('C-04.1 y .2 la nota se crea con su contenido y el título es la primera línea cortada a 80', Boolean(nota) && nota.titulo.length === 80 && nota.titulo.startsWith('Primera línea de la nota'), nota?.titulo);
  });

  await seccion('C-05', async () => {
    await nodo('Bandeja').click();
    const subir = async (archivo, boton = 'Guardar archivo') => {
      await abrirNuevo('Imagen o PDF');
      await page.locator('#dialogo input[type=file]').setInputFiles(`${DIR}/${archivo}`);
      await page.getByRole('button', { name: boton }).click();
    };
    await subir('punto.png');
    await aviso('Imagen guardada');
    await page.locator('#detalle img.vista').waitFor();
    await page.waitForFunction(() => document.querySelector('#detalle img.vista')?.complete);
    const img = (await todos()).find((r) => r.titulo === 'punto');
    ok('C-05.1 una imagen elegida se guarda por su hash y se ve en el detalle', Boolean(img) && /^imagenes\/[0-9a-f]{16}\.png$/.test(img.archivo) && (await page.evaluate(() => document.querySelector('#detalle img.vista').naturalWidth)) === 1, img?.archivo);
    await subir('Informe de prueba.pdf');
    await aviso('PDF guardado');
    const pdf = (await todos()).find((r) => r.tipo === 'pdf');
    const enlace = page.locator('#detalle a', { hasText: 'Abrir el PDF en otra pestaña' });
    await enlace.waitFor();
    const servido = await page.evaluate(async (u) => { const r = await fetch(u); return `${r.status} ${r.headers.get('content-type')}`; }, await enlace.getAttribute('href'));
    ok('C-05.2 y .5 un PDF se guarda en datos/archivos, titulado con su nombre, y se puede abrir', pdf?.titulo === 'Informe de prueba' && /^archivos\//.test(pdf.archivo) && servido === '200 application/pdf' && (await enlace.getAttribute('target')) === '_blank', servido);
    const cuantos = (await todos()).length;
    await subir('falso.png');
    const rechazo = await aviso('Solo se aceptan imágenes');
    ok('C-05.3 un archivo que dice ser PNG pero no lo es se rechaza', rechazo && (await todos()).length === cuantos);
    await page.keyboard.press('Escape');
    // pegar desde el portapapeles
    await abrirNuevo();
    await page.evaluate(async () => {
      const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
      document.querySelector('#dialogo').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    const tomado = await page.locator('#dialogo .zona [role=status]').textContent();
    await page.getByRole('button', { name: 'Guardar archivo' }).click();
    await aviso('Imagen guardada');
    const pegada = (await todos()).find((r) => /^Imagen del \d{4}-\d\d-\d\d$/.test(r.titulo) && r.id.startsWith('local-'));
    ok('C-05.1 pegar una imagen con Ctrl+V la toma y la guarda', /image\.png/.test(tomado) && Boolean(pegada), tomado);
    // arrastrar
    await abrirNuevo('Imagen o PDF');
    await page.evaluate(() => {
      const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], 'arrastrada.png', { type: 'image/png' }));
      document.querySelector('#dialogo .zona').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await page.getByRole('button', { name: 'Guardar archivo' }).click();
    const arrastrada = await hasta(async () => (await todos()).find((r) => r.titulo === 'arrastrada'));
    ok('C-05.1 y .4 arrastrar una imagen idéntica crea el recurso sin duplicar el archivo', Boolean(arrastrada) && arrastrada.archivo === pegada.archivo && arrastrada.id !== pegada.id, arrastrada?.archivo);
  });

  await seccion('C-06', async () => {
    await nodo('Bandeja').click();
    await buscar('arrastrada');
    await filas().first().locator('.abrir').click();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'arrastrada');
    const cuantos = (await todos()).length;
    await page.locator('#detalle').getByRole('button', { name: 'Eliminar', exact: true }).click();
    const texto = await page.locator('#dialogo').textContent();
    await page.locator('#dialogo').getByRole('button', { name: 'Eliminar', exact: true }).click();
    const dicho = await aviso('1 recurso enviado a la papelera');
    ok('C-06.1 eliminar un recurso sin hijos pide confirmar, lo saca de la lista y cierra el detalle', /«arrastrada» irá a la papelera/.test(texto) && !/anidados/.test(texto) && dicho && (await todos()).length === cuantos - 1 && (await page.locator('#detalle').textContent()) === '');
    await page.locator('#aviso button', { hasText: 'Deshacer' }).click();
    await aviso('volvió a su lugar');
    ok('C-06.7 «Deshacer» devuelve el recurso', (await todos()).some((r) => r.titulo === 'arrastrada'));
    await buscar('');
    // lote
    const antes = await todos();
    await nodo('Tema de prueba UI').click();
    const enTema = await filas().count();
    await page.getByRole('button', { name: 'Seleccionar esta página' }).click();
    await page.getByRole('button', { name: 'Eliminar seleccionados' }).click();
    const textoLote = await page.locator('#dialogo').textContent();
    await page.locator('#dialogo').getByRole('button', { name: `Eliminar ${enTema}` }).click();
    const dichoLote = await aviso(`${enTema} recursos enviados a la papelera`);
    R.push('      texto del diálogo: ' + textoLote);
    ok('C-06.5 eliminar seleccionados dice cuántos son y los manda todos', new RegExp(`${enTema} recursos irán a la papelera`).test(textoLote) && dichoLote && (await todos()).length === antes.length - enTema, textoLote.slice(0, 60));
    await page.locator('#aviso button', { hasText: 'Deshacer' }).click();
    await aviso('volvieron a su lugar');
    const vuelta = await todos();
    ok('C-06.7 «Deshacer» del lote los devuelve con sus padres originales', JSON.stringify(vuelta.map((r) => [r.id, r.padres]).sort()) === JSON.stringify(antes.map((r) => [r.id, r.padres]).sort()));
    // tema con hijos
    await nodo('Tema de prueba UI').click();
    await page.getByRole('button', { name: 'Ver este tema' }).click();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Tema de prueba UI');
    const hijosAntes = hijos(temaUI.id, vuelta);
    await page.locator('#detalle').getByRole('button', { name: 'Eliminar', exact: true }).click();
    const textoHijos = await page.locator('#dialogo').textContent();
    const opciones = await page.locator('#dialogo input[type=radio]').count();
    await page.locator('#dialogo input[value=bandeja]').check();
    await page.locator('#dialogo').getByRole('button', { name: 'Eliminar', exact: true }).click();
    await aviso('1 recurso enviado a la papelera');
    const sinTema = await todos();
    const ids = new Set(sinTema.map((r) => r.id));
    ok('C-06.2 y B-03.3 eliminar un tema con contenido pregunta qué hacer con los anidados y no los elimina', /Tiene recursos anidados, que no se eliminan/.test(textoHijos) && opciones === 2 && hijosAntes.every((x) => ids.has(x.id)), `${hijosAntes.length} anidados conservados`);
    ok('C-06.3 nadie queda apuntando a un id inexistente', sinTema.every((r) => r.padres.every((p) => ids.has(p))) && (await page.locator('h1').textContent()) === 'Bandeja');
    await page.locator('#aviso button', { hasText: 'Deshacer' }).click();
    await aviso('volvió a su lugar');
    await page.getByRole('button', { name: 'Recargar datos' }).click();
    await aviso('Datos recargados');
    ok('C-06.8 tras recargar, lo que sigue en la papelera no reaparece y lo restaurado sí está', (await todos()).some((r) => r.id === temaUI.id) && (await todos()).length === vuelta.length);
  });

  await seccion('B-03', async () => {
    await nodo('Tema de prueba UI').click();
    await page.getByRole('button', { name: 'Ver este tema' }).click();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Tema de prueba UI');
    await page.fill('#detalle .titulo-edit', 'Tema renombrado UI');
    await page.keyboard.press('Tab');
    await aviso('Guardado');
    const tras = await todos();
    ok('B-03.1 renombrar un tema conserva sus recursos', (await cuentaNodo('Tema renombrado UI')) === hijos(temaUI.id, tras).length && hijos(temaUI.id, tras).length > 0 && (await page.locator('h1').textContent()) === 'Tema renombrado UI');
    const suyos = hijos(temaUI.id, tras).map((r) => r.id);
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Tema renombrado UI');
    await page.fill('#detalle [aria-label="Unir con… (escribe un tema)"]', 'wildfly');
    await page.locator('#detalle .opciones button', { hasText: 'WildFly y JBoss' }).click();
    const texto = await page.locator('#dialogo').textContent();
    await page.locator('#dialogo').getByRole('button', { name: 'Unir', exact: true }).click();
    await aviso('se unió a «WildFly y JBoss»');
    const unidos = await todos();
    ok('B-03.2 unir pasa todo al otro tema y manda el primero a la papelera', /pasará a «WildFly y JBoss»/.test(texto) && !unidos.some((r) => r.id === temaUI.id) && suyos.every((id) => unidos.find((r) => r.id === id).padres.includes('tema-wildfly')) && (await nodo('Tema renombrado UI').count()) === 0);
  });

  const pedir = (ruta, cuerpo) => page.evaluate(async ([r, c]) => (await fetch(r, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [ruta, cuerpo]);
  const enPapelera = () => page.evaluate(async () => (await fetch('/api/papelera')).json());
  // La app avisa «Datos recargados» después de cargar todo: esperar ese aviso, y no el de un paso anterior, es esperar el dato.
  const recargar = async () => {
    await page.getByRole('button', { name: 'Recargar datos' }).click();
    await aviso('Datos recargados');
  };
  const cuantos = async () => Number((await resumen()).split(' de ')[0]);

  await seccion('Búsqueda', async () => {
    await nodo('Bandeja').click();
    await buscar('tdd');
    const enTitulo = (await todos()).filter((r) => /tdd/i.test(r.titulo)).length;
    const enTodo = await cuantos();
    ok('Búsqueda.1 con texto se busca en todos los recursos y el título lo dice', (await page.locator('#lista h1').textContent()) === 'Resultados de «tdd»' && enTitulo > 0 && enTodo >= enTitulo, `${enTodo} resultados, ${enTitulo} con «tdd» en el título`);
    await page.locator('#lista .ficha', { hasText: 'Solo «Bandeja»' }).click();
    const soloBandeja = await cuantos();
    ok('Búsqueda.2 se puede acotar al tema abierto', (await page.locator('#lista h1').textContent()) === 'Bandeja' && soloBandeja < enTodo, `${soloBandeja} en la Bandeja`);
    await page.locator('#lista .ficha', { hasText: 'Todos los recursos' }).click();
    await buscar('tdd outs');
    const dosPalabras = await cuantos();
    const titulos = await titulosVisibles();
    ok('Búsqueda.3 varios trozos de palabra, todos deben aparecer', dosPalabras > 0 && dosPalabras < enTodo, `«tdd outs»: ${dosPalabras} · ${titulos[0]}`);
    await buscar('tdd');
    const ficha = page.locator('#lista .ficha', { hasText: /^YouTube · / });
    const anunciados = Number((await ficha.textContent()).split('· ')[1]);
    await ficha.click();
    const dominios = await filas().evaluateAll((fs) => fs.map((f) => f.querySelectorAll('.dato')[0].textContent));
    ok('Plataforma.1 la ficha YouTube deja solo links de YouTube y su número coincide', (await cuantos()) === anunciados && dominios.length > 0 && dominios.every((d) => /youtu/.test(d)), `${anunciados} anunciados, ${await cuantos()} listados`);
    await ficha.click();
    ok('Plataforma.2 al quitar la ficha vuelven todos los resultados', (await cuantos()) === enTodo);
    await buscar('');
    ok('Búsqueda.4 al borrar el texto se vuelve al tema abierto', (await page.locator('#lista h1').textContent()) === 'Bandeja');
  });

  await seccion('Eliminar tema y papelera', async () => {
    const titulo = 'Tema para borrar desde la interfaz';
    const tema = await pedir('/api/recursos', { tipo: 'tema', titulo });
    const hijo = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Nota dentro del tema para borrar', cuerpo: 'Nota dentro del tema para borrar', padres: [tema.id] });
    await recargar();
    const antes = await cuentaNodo('Papelera');
    await nodo(titulo).click();
    await page.getByRole('button', { name: 'Eliminar este tema' }).click();
    const dialogo = await page.locator('#dialogo').textContent();
    await page.locator('#dialogo input[value=bandeja]').check();
    await page.locator('#dialogo button[type=submit]').click();
    await aviso('papelera');
    const tras = await todos();
    ok('Tema.1 «Eliminar este tema» pregunta por lo anidado y manda el tema a la papelera', dialogo.includes(titulo) && /anidados/.test(dialogo) && !tras.some((r) => r.id === tema.id) && tras.find((r) => r.id === hijo.id).padres.length === 0 && (await page.locator('#lista h1').textContent()) === 'Bandeja');
    ok('C-07.1 el árbol muestra la Papelera con una entrada más', (await cuentaNodo('Papelera')) === antes + 1, `${antes} → ${await cuentaNodo('Papelera')}`);
    await pedir('/api/eliminar', { ids: [hijo.id] }); // así la papelera tiene al menos dos tipos: tema y nota
    await recargar();

    await nodo('Papelera').click();
    const lista = await enPapelera();
    ok('C-07.1 la vista Papelera lista lo eliminado', (await page.locator('#lista h1').textContent()) === 'Papelera' && (await resumen()) === `${lista.length} de ${lista.length}` && lista.some((e) => e.titulo === titulo), await resumen());
    const fichaTema = page.locator('#lista .ficha', { hasText: /^tema · / });
    await fichaTema.click();
    const tipos = await page.locator('#lista .fila .tipo').allTextContents();
    ok('Papelera: se filtra por tipo', tipos.length === lista.filter((e) => e.tipo === 'tema').length && tipos.every((t) => t === 'tema'), `${tipos.length} temas`);
    await page.locator('#lista .ficha', { hasText: /^Todos$/ }).click();

    // C-08: ver una entrada sin restaurarla.
    await buscar('Nota dentro del tema para borrar');
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle .aviso-papelera').waitFor();
    const detalle = await page.locator('#detalle').textContent();
    ok('C-08.1 al pulsar el título se ve la entrada de solo lectura, sin marcarla', /solo lectura/.test(detalle) && detalle.includes('Nota dentro del tema para borrar')
      && (await page.locator('#detalle textarea, #detalle input').count()) === 0 && !(await filas().first().locator('input[type=checkbox]').isChecked()) && (await page.locator('#lista .lote').count()) === 0);
    ok('C-08.2 dice dónde estaba y que sigue en la papelera', /Estaba en/.test(detalle) && (await enPapelera()).some((e) => e.titulo === 'Nota dentro del tema para borrar'));
    const conImagen = (await enPapelera()).find((e) => e.conAdjunto && e.tipo === 'imagen');
    if (conImagen) {
      await buscar(conImagen.archivo.replace(/\.md$/, ''));
      await filas().first().locator('.abrir').click();
      const img = page.locator('#detalle img.vista');
      await img.waitFor();
      await page.waitForFunction(() => document.querySelector('#detalle img.vista')?.complete);
      ok('C-08.3 la imagen de una entrada se ve aunque esté en la papelera', await img.evaluate((i) => i.naturalWidth > 0), await img.getAttribute('src'));
    } else ok('C-08.3 la imagen de una entrada se ve aunque esté en la papelera', false, 'la copia no trae ninguna imagen en la papelera');
    await page.locator('#detalle').getByRole('button', { name: 'Cerrar' }).click();
    ok('C-08.4 «Cerrar» quita el detalle', (await page.locator('#detalle').textContent()) === '');

    await buscar(titulo);
    ok('Papelera: el buscador filtra las entradas', (await filas().count()) === 1);
    await filas().first().locator('input[type=checkbox]').check();
    await page.getByRole('button', { name: 'Restaurar', exact: true }).click();
    await aviso('restaurado');
    ok('C-07.4 restaurar devuelve el recurso a su lugar', (await todos()).some((r) => r.id === tema.id) && !(await enPapelera()).some((e) => e.titulo === titulo));

    await pedir('/api/eliminar', { ids: [tema.id] });
    await recargar();
    await nodo('Papelera').click();
    await buscar(titulo);
    await page.getByRole('button', { name: /^Seleccionar/ }).click();
    await page.locator('#lista .lote').getByRole('button', { name: 'Borrar definitivamente' }).click();
    const advertencia = await page.locator('#dialogo').textContent();
    await page.locator('#dialogo').getByRole('button', { name: 'Cancelar' }).click();
    ok('C-07.2 borrar definitivamente advierte y, si se cancela, no borra', /no se puede deshacer/i.test(advertencia) && (await enPapelera()).some((e) => e.titulo === titulo));
    await page.locator('#lista .lote').getByRole('button', { name: 'Borrar definitivamente' }).click();
    await page.locator('#dialogo button.peligro').click();
    await aviso('definitivamente');
    ok('C-07.2 al confirmar, la entrada desaparece de la papelera y nada más', !(await enPapelera()).some((e) => e.titulo === titulo) && (await enPapelera()).length === lista.length - 1 && !(await todos()).some((r) => r.id === tema.id));
    await buscar('');
    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Papelera en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Nota dentro del tema para borrar').map((e) => e.archivo) });
    await recargar();
  });

  await seccion('D · Incrustaciones', async () => {
    const lista = await todos();
    const imagen = lista.find((r) => r.titulo === 'punto');
    const pdf = lista.find((r) => r.tipo === 'pdf');
    const origen = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Origen D de prueba', cuerpo: '# Uno\n\nPárrafo **uno** con <b>etiqueta</b>.\n\n## Dos\n\nPárrafo dos.\n\nOtro párrafo de dos.\n\n## Tres\n\nPárrafo tres.' });
    const cuerpo = [`![[${origen.id}|Origen D de prueba]]`, `![[${origen.id}#Dos|Origen D de prueba]]`, '![[no-existe-d|Nada]]', `![[${imagen.id}|punto|40]]`, `![[${pdf.id}#page=1&height=300|Informe]]`, 'Texto con [un enlace](https://example.org/d) y `código`.'].join('\n\n');
    const destino = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Destino D de prueba', cuerpo });
    await page.evaluate(async ([id, c]) => fetch(`/api/recursos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify({ cuerpo: `${c}\n\n![[${id}|Yo mismo]]` }) }), [destino.id, cuerpo]);
    await recargar();
    const abrir = async (titulo) => {
      await nodo('Bandeja').click();
      await buscar(titulo);
      await filas().first().locator('.abrir').click();
      await page.waitForFunction((t) => document.querySelector('#detalle .titulo-edit')?.value === t, titulo);
      await buscar('');
    };
    await abrir('Destino D de prueba');
    const cajas = page.locator('#detalle .md > .parrafo > .incrustacion');
    await page.waitForFunction(() => !/Cargando…/.test(document.querySelector('#detalle .md')?.textContent ?? 'Cargando…'));
    const completa = cajas.nth(0), parcial = cajas.nth(1);
    ok('D-A el recurso incrustado se ve en el lugar, de solo lectura y con enlace al original',
      /Párrafo uno con <b>etiqueta<\/b>\./.test(await completa.textContent()) && /Párrafo tres/.test(await completa.textContent()) && (await completa.locator('strong', { hasText: /^uno$/ }).count()) === 1
      && (await completa.locator('textarea, input').count()) === 0 && (await completa.getByRole('button', { name: 'Abrir el original' }).count()) === 1 && (await completa.locator('b').count()) === 0);
    ok('D-B una sección muestra solo esa parte', /Párrafo dos\./.test(await parcial.textContent()) && !/Párrafo uno|Párrafo tres/.test(await parcial.textContent()) && /› Dos/.test(await parcial.locator('.incrustacion-cabeza').textContent()));
    const rotas = await page.locator('#detalle .md > .parrafo > .incrustacion.rota').allTextContents();
    ok('D-F la incrustación rota y la circular avisan en su lugar y el resto sigue', rotas.length === 2 && /no existe/.test(rotas[0]) && /circular/.test(rotas[1]) && (await page.locator('#detalle .md a[href="https://example.org/d"]').count()) === 1 && (await page.locator('#detalle .md code', { hasText: /^código$/ }).count()) === 1, rotas.join(' | ').slice(0, 120));
    const img = page.locator('#detalle .md .incrustacion img.vista');
    await page.waitForFunction(() => document.querySelector('#detalle .md .incrustacion img.vista')?.complete);
    ok('D-C la imagen incrustada respeta el ancho pedido', Math.round((await img.boundingBox()).width) === 40, `${Math.round((await img.boundingBox()).width)} px`);
    const marco = page.locator('#detalle .md iframe.pdf-marco');
    ok('D-D el PDF incrustado abre en la página y con el alto pedidos', /#page=1$/.test(await marco.getAttribute('src')) && Math.round((await marco.boundingBox()).height) === 300, await marco.getAttribute('src'));
    const relaciones = await page.locator('#detalle .seccion', { hasText: 'Incrusta a' }).locator('.relaciones button').allTextContents();
    ok('D-G el detalle lista «Incrusta a»', relaciones.includes('Origen D de prueba') && relaciones.includes('punto') && relaciones.length === 3, relaciones.join(', '));
    // el original cambia y la incrustación lo refleja
    await page.evaluate(async (id) => fetch(`/api/recursos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify({ cuerpo: '# Uno\n\nTexto cambiado en el original.\n\n## Dos\n\nPárrafo dos.\n\nOtro párrafo de dos.' }) }), origen.id);
    await recargar();
    await page.waitForFunction(() => /Texto cambiado en el original/.test(document.querySelector('#detalle .md')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    ok('D-A la incrustación cambia cuando cambia el original', /Texto cambiado en el original/.test(await cajas.nth(0).textContent()));
    // autocompletar
    await page.locator('#detalle').getByRole('button', { name: 'Editar notas' }).click();
    const area = page.locator('#detalle textarea');
    await area.fill('');
    await area.pressSequentially('Antes ![[zzzqqq');
    const sinNada = await page.locator('#detalle .incrustables').textContent();
    await area.fill('');
    await area.pressSequentially('Antes ![[origen d de');
    await page.locator('#detalle .incrustables button', { hasText: 'Origen D de prueba' }).click();
    await page.locator('#detalle .incrustables button', { hasText: 'Todo el recurso' }).waitFor();
    const ofrecidas = await page.locator('#detalle .incrustables button').allTextContents();
    await page.locator('#detalle .incrustables button', { hasText: 'Bloque: Otro párrafo de dos.' }).click();
    await page.waitForFunction(() => /\]\]$/.test(document.querySelector('#detalle textarea')?.value ?? ''));
    const escrito = await area.inputValue();
    const idBloque = escrito.match(/#\^([0-9a-f]{6})\|/)?.[1];
    const origenAhora = await page.evaluate(async (id) => (await fetch(`/api/recursos/${id}`)).json(), origen.id);
    ok('D-E al escribir «![[» se listan recursos, secciones y bloques, y solo se elige algo que existe', /solo se puede incrustar algo que existe/.test(sinNada) && ofrecidas.some((t) => /^Sección: Dos/.test(t)) && ofrecidas.some((t) => /^Bloque: Párrafo dos\./.test(t)), ofrecidas.length + ' opciones');
    ok('D-B al incrustar un bloque se inserta la referencia y el id queda en el original', escrito === `Antes ![[${origen.id}#^${idBloque}|Origen D de prueba]]` && origenAhora.cuerpo.includes(`Otro párrafo de dos. ^${idBloque}`), escrito);
    await page.locator('#detalle').getByRole('button', { name: 'Guardar notas' }).click();
    await page.waitForFunction(() => /Otro párrafo de dos\./.test(document.querySelector('#detalle .md .incrustacion-cuerpo')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    const bloque = page.locator('#detalle .md .incrustacion').first();
    ok('D-B el bloque incrustado muestra solo ese bloque, sin su id', (await bloque.locator('.incrustacion-cuerpo').textContent()) === 'Otro párrafo de dos.', await bloque.locator('.incrustacion-cuerpo').textContent());
    await bloque.getByRole('button', { name: 'Abrir el original' }).click();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Origen D de prueba');
    const enQuien = await page.locator('#detalle .seccion', { hasText: 'Incrustado en' }).locator('.relaciones button').allTextContents();
    ok('D-G «Abrir el original» lleva al recurso, que lista «Incrustado en»', enQuien.join() === 'Destino D de prueba', enQuien.join(', '));
    await page.setViewportSize({ width: 420, height: 800 });
    await page.locator('#detalle .relaciones button').first().click();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Destino D de prueba');
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Incrustaciones en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });
    await pedir('/api/eliminar', { ids: [origen.id, destino.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / D de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-16 · Links simples [[...]]', async () => {
    const destino = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Destino G16 de prueba', cuerpo: 'Texto del destino.' });
    const fuente = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Fuente G16 de prueba', cuerpo: `Ver [[${destino.id}|Alias viejo]] y [[no-existe-g16|Nada]] y sigue el texto.` });
    await recargar();
    const enDetalle = (t) => page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, t);
    await nodo('Bandeja').click();
    await buscar('Fuente G16 de prueba');
    await filas().first().locator('.abrir').click();
    await enDetalle('Fuente G16 de prueba');
    await buscar('');
    const md = page.locator('#detalle .md');
    const link = md.locator('button.mencion');
    ok('G-16.1 [[...]] se ve como link en línea con el título actual del destino, sin incrustarlo',
      (await link.count()) === 1 && (await link.textContent()) === 'Destino G16 de prueba' && (await md.locator('.incrustacion').count()) === 0 && /Ver Destino G16 de prueba y/.test(await md.textContent()), await link.textContent());
    const rota = md.locator('.mencion.rota');
    ok('G-16.4 un link a algo que no existe avisa en su lugar y el resto de la nota se ve igual',
      (await rota.count()) === 1 && (await rota.textContent()) === '[[no-existe-g16|Nada]]' && /no existe/.test(await rota.getAttribute('title')) && /y sigue el texto\./.test(await md.textContent()));
    const menciona = await page.locator('#detalle .seccion', { hasText: 'Menciona a' }).locator('.relaciones button').allTextContents();
    ok('G-16.3 el detalle lista «Menciona a»', menciona.join() === 'Destino G16 de prueba', menciona.join(', '));
    await link.click();
    await enDetalle('Destino G16 de prueba');
    const quien = await page.locator('#detalle .seccion', { hasText: 'Mencionado en' }).locator('.relaciones button').allTextContents();
    ok('G-16.1 y G-16.3 el link abre el destino, que lista «Mencionado en»', quien.join() === 'Fuente G16 de prueba', quien.join(', '));
    // autocompletar con «[[»
    await page.locator('#detalle').getByRole('button', { name: 'Editar notas' }).click();
    const area = page.locator('#detalle textarea');
    await area.fill('');
    await area.pressSequentially('Hola [[zzzqqq');
    const sinNada = await page.locator('#detalle .incrustables').textContent();
    await area.fill('');
    await area.pressSequentially('Hola [[fuente g16');
    await page.locator('#detalle .incrustables button', { hasText: 'Fuente G16 de prueba' }).click();
    const escrito = await area.inputValue();
    ok('G-16.2 al escribir «[[» se ofrecen recursos y se inserta un link (no una incrustación)',
      /solo se puede enlazar algo que existe/.test(sinNada) && escrito === `Hola [[${fuente.id}|Fuente G16 de prueba]]`, escrito);
    await page.locator('#detalle').getByRole('button', { name: 'Guardar notas' }).click();
    await page.waitForFunction(() => document.querySelector('#detalle .md button.mencion')?.textContent === 'Fuente G16 de prueba', null, { timeout: 4000 }).catch(() => {});
    ok('G-16.1 el link guardado se ve con el título del destino', (await page.locator('#detalle .md button.mencion').textContent().catch(() => '')) === 'Fuente G16 de prueba');
    await pedir('/api/eliminar', { ids: [fuente.id, destino.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G16 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-57 · Tablas en las notas', async () => {
    const ancha = `| ${Array.from({ length: 12 }, (_, k) => `Columna ancha número ${k + 1}`).join(' | ')} |\n|${' --- |'.repeat(12)}\n| ${Array.from({ length: 12 }, (_, k) => `valor${k + 1}`).join(' | ')} |`;
    const destino = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Destino G57 de prueba', cuerpo: 'Texto del destino.' });
    const tablas = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Tablas G57 de prueba', cuerpo: [
      '# Precios', '',
      '| Ítem | **Quién** | Costo |', '|:---|:---:|---:|', `| \`a|b\` | x \\| y <b>no</b> | [[${destino.id}|Destino]] |`, '| [sitio](https://example.org/g57) | dos | 3 |', '',
      'Mal formada:', '', '| a | b |', '| 1 | 2 |', '', 'Fin del texto.', '', '# Ancha', '', ancha,
    ].join('\n') });
    const fuente = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Fuente G57 de prueba', cuerpo: `Antes ![[${tablas.id}#Precios|Tablas G57 de prueba]]` });
    await recargar();
    try { // si algo falla, la limpieza igual corre: los tres apuntes no deben llegar a las secciones de la Bandeja
    // Por el título de la fila: «Fuente G57» incrusta la tabla con su alias y también sale al buscar «Tablas G57».
    const filaDe = (t) => filas().filter({ has: page.locator('.abrir', { hasText: new RegExp(`^${t}`) }) }).first();
    const abrirPorTitulo = async (t) => { await nodo('Bandeja').click(); await buscar(t); await filaDe(t).locator('.abrir').click(); await page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, t); await buscar(''); };
    await abrirPorTitulo('Tablas G57 de prueba');
    await detalleListo();
    const tabla = page.locator('#detalle .md > .tabla table').first();
    await tabla.waitFor();
    const celdas = tabla.locator('tbody tr').first().locator('td');
    ok('G-57.1 la tabla se ve como tabla, con negrita, código, links y menciones en las celdas',
      (await tabla.locator('thead th').count()) === 3 && (await tabla.locator('tbody tr').count()) === 2 && (await tabla.locator('th strong', { hasText: /^Quién$/ }).count()) === 1
      && (await celdas.nth(0).locator('code').textContent()) === 'a|b' && (await celdas.nth(2).locator('button.mencion').textContent()) === 'Destino G57 de prueba'
      && (await tabla.locator('a[href="https://example.org/g57"]').count()) === 1, await tabla.textContent());
    const alineacion = await tabla.locator('tbody tr').first().locator('td').evaluateAll((tds) => tds.map((td) => getComputedStyle(td).textAlign));
    ok('G-57.2 cada columna se alinea según la fila de guiones', alineacion.join() === 'left,center,right', alineacion.join());
    ok('G-57.3 y G-57.8 \\| es una barra del texto y el HTML de una celda entra como texto',
      (await celdas.nth(1).textContent()) === 'x | y <b>no</b>' && (await tabla.locator('b').count()) === 0, await celdas.nth(1).textContent());
    const md = page.locator('#detalle .md').first();
    ok('G-57.4 la tabla mal formada se ve como texto y el resto de la nota igual',
      (await md.locator('.parrafo', { hasText: '| a | b |' }).count()) === 1 && /Fin del texto\./.test(await md.textContent()) && (await md.locator(':scope > .tabla').count()) === 2);
    await nodo('Bandeja').click();
    await buscar('Tablas G57 de prueba');
    const extracto = await hasta(async () => { const t = await filaDe('Tablas G57 de prueba').textContent().catch(() => ''); return /Ítem Quién Costo/.test(t) ? t : null; });
    ok('G-57.6 el extracto de la lista lee las celdas sin las barras', Boolean(extracto) && !/\| Ítem/.test(extracto), (extracto ?? '').slice(0, 120));
    await buscar('');
    await abrirPorTitulo('Fuente G57 de prueba');
    await page.waitForFunction(() => document.querySelector('#detalle .md .incrustacion-cuerpo .tabla table'), null, { timeout: 4000 }).catch(() => {});
    const incrustada = page.locator('#detalle .md .incrustacion-cuerpo');
    ok('G-57.5 la sección incrustada muestra la tabla como tabla', (await incrustada.locator('.tabla table thead th').count()) === 3 && !/\|:---/.test(await incrustada.textContent()));
    await abrirPorTitulo('Tablas G57 de prueba');
    await page.setViewportSize({ width: 420, height: 800 });
    const recuadro = page.locator('#detalle .md > .tabla').last();
    await recuadro.waitFor();
    const medidas = await recuadro.evaluate((e) => [e.scrollWidth, e.clientWidth, document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('G-57.7 en 420 px la tabla ancha se desplaza dentro de su recuadro y la página no se desplaza a lo ancho', medidas[0] > medidas[1] && medidas[2] <= medidas[3], medidas.join('/'));
    const nombre = [await recuadro.getAttribute('role'), await recuadro.getAttribute('tabindex'), await recuadro.getAttribute('aria-label')];
    ok('G-57.7 el recuadro se puede desplazar con el teclado y dice su tamaño', nombre.join('/') === 'region/0/Tabla de 12 columnas y 1 fila', nombre.join('/'));
    } finally {
      await page.setViewportSize({ width: 1366, height: 900 });
      await pedir('/api/eliminar', { ids: [tablas.id, fuente.id, destino.id] });
      await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G57 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
      await recargar();
    }
  });

  await seccion('G-17 · Relaciones con tipo', async () => {
    const historia = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Historia G17 de prueba', cuerpo: 'Una historia.' });
    const tarea = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Tarea G17 de prueba', cuerpo: 'Una tarea.' });
    await recargar();
    const enDetalle = (t) => page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, t);
    const abrirPorTitulo = async (t) => { await nodo('Bandeja').click(); await buscar(t); await filas().first().locator('.abrir').click(); await enDetalle(t); await buscar(''); };
    const relaciones = () => page.locator('#detalle .seccion').filter({ has: page.locator('h2', { hasText: /^Relaciones · / }) });
    const filasDe = async () => (await relaciones().locator('.vinculo').allTextContents()).map((t) => t.replace(/Quitar$/, ''));
    await abrirPorTitulo('Tarea G17 de prueba');
    await relaciones().locator('select').selectOption('implementa');
    await relaciones().locator('input').pressSequentially('Historia G17');
    await relaciones().locator('.opciones button', { hasText: 'Historia G17 de prueba' }).click();
    await page.waitForFunction(() => /Relaciones · 1/.test(document.querySelector('#detalle')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    const desdeTarea = await filasDe();
    ok('G-17.1 desde el detalle se relaciona con otro recurso eligiendo el tipo', desdeTarea.join() === 'Implementa aHistoria G17 de prueba', desdeTarea.join(' | '));
    const guardada = await page.evaluate(async (id) => (await (await fetch(`/api/recursos/${id}`)).json()).relaciones, tarea.id);
    ok('G-17.3 la relación se guarda en el recurso de origen', JSON.stringify(guardada) === JSON.stringify([{ tipo: 'implementa', a: historia.id }]), JSON.stringify(guardada));
    await relaciones().locator('.vinculo .enlace').first().click();
    await enDetalle('Historia G17 de prueba');
    const desdeHistoria = await filasDe();
    ok('G-17.2 el otro recurso la muestra en el sentido contrario', desdeHistoria.join() === 'Implementado porTarea G17 de prueba', desdeHistoria.join(' | '));
    await relaciones().locator('.vinculo').getByRole('button', { name: /Quitar la relación/ }).click();
    await page.waitForFunction(() => /Relaciones · 0/.test(document.querySelector('#detalle')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    const quedan = await page.evaluate(async (id) => (await (await fetch(`/api/recursos/${id}`)).json()).relaciones, tarea.id);
    ok('G-17 se quita desde el lado que la recibe y desaparece de los dos', (await filasDe()).length === 0 && quedan.length === 0, JSON.stringify(quedan));
    await pedir('/api/eliminar', { ids: [historia.id, tarea.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G17 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-18 · Trazabilidad y huecos', async () => {
    const historia = await pedir('/api/recursos', { tipo: 'nota', titulo: 'HU-98 · Historia G18 de prueba', cuerpo: 'Una historia.' });
    const tarea = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Tarea G18 de prueba', cuerpo: 'Una tarea.' });
    const prueba = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Prueba G18 de prueba', cuerpo: 'Una prueba.' });
    await page.evaluate(async (id) => fetch(`/api/recursos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify({ metacampos: { historia: 'HU-98', estado: 'hecha' } }) }), tarea.id);
    await recargar();
    const enDetalle = (t) => page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, t);
    const grupo = (patron) => page.locator('#lista .huecos-grupo').filter({ has: page.locator('h2', { hasText: patron }) });
    const enGrupo = async (patron) => grupo(patron).locator('.hueco .enlace').allTextContents();
    await nodo('Huecos').click();
    await page.locator('#lista h1', { hasText: 'Huecos' }).waitFor();
    // Además del aviso de la recarga, se espera que la vista muestre la tarea.
    await page.waitForFunction(() => /Tarea G18 de prueba/.test(document.querySelector('#lista')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    const sinPrueba = await enGrupo(/^Tareas hechas sin prueba/);
    const enArbol = Number((await nodo('Huecos').textContent()).match(/(\d+)\s*$/)?.[1]);
    const sumados = await page.locator('#lista .huecos-grupo h2').allTextContents();
    const suma = sumados.reduce((n, t) => n + Number(t.match(/· (\d+)$/)?.[1] ?? 0), 0);
    ok('G-18.2 «Huecos» lista la tarea hecha sin prueba y el árbol cuenta lo mismo que la vista', sinPrueba.includes('Tarea G18 de prueba') && enArbol === suma, `${enArbol} en el árbol, ${suma} en la vista`);
    await grupo(/^Tareas hechas sin prueba/).locator('.hueco .enlace', { hasText: 'Tarea G18 de prueba' }).click();
    await enDetalle('Tarea G18 de prueba');
    const traza = page.locator('#detalle .seccion').filter({ has: page.locator('h2', { hasText: /^Trazabilidad$/ }) });
    ok('G-18.1 la tarea dice de qué historia es', /Historia · 1HU-98 · Historia G18 de prueba/.test(await traza.textContent()), await traza.textContent());
    await traza.locator('.enlace', { hasText: 'HU-98' }).click();
    await enDetalle('HU-98 · Historia G18 de prueba');
    const antes = await traza.textContent();
    ok('G-18.1 la historia muestra sus tareas, las pruebas que la cubren y los ADR de los que depende',
      /Tareas · 1Tarea G18 de prueba/.test(antes) && /Pruebas que la cubren · 0/.test(antes) && /ADR de los que depende · 0/.test(antes), antes.slice(0, 160));
    await pedir('/api/relaciones', { de: prueba.id, tipo: 'verifica', a: tarea.id });
    await recargar();
    await page.waitForFunction(() => /Pruebas que la cubren · 1/.test(document.querySelector('#detalle')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    ok('G-18.3 al conectar una prueba, la historia la muestra', /Pruebas que la cubren · 1Prueba G18 de prueba/.test(await traza.textContent()));
    await nodo('Huecos').click();
    await page.locator('#lista h1', { hasText: 'Huecos' }).waitFor();
    ok('G-18.3 y el caso sale de «Huecos»', !(await enGrupo(/^Tareas hechas sin prueba/)).includes('Tarea G18 de prueba'));
    await pedir('/api/eliminar', { ids: [historia.id, tarea.id, prueba.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G18 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-61 · Salidas sin fuente en «Huecos»', async () => {
    // El tema lleva número para no chocar con un «Salidas» real de la copia: «99 · Salidas» también cuenta (web/salidas.js).
    const tema = await pedir('/api/recursos', { tipo: 'tema', titulo: '99 · Salidas', cuerpo: 'Tema de prueba de G-61.' });
    const fuente = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Fuente G61 de prueba', cuerpo: 'Un recurso cualquiera.' });
    const salida = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Salida G61 de prueba', cuerpo: 'Una respuesta de memoria, sin links.', padres: [tema.id] });
    await recargar();
    const grupo = (patron) => page.locator('#lista .huecos-grupo').filter({ has: page.locator('h2', { hasText: patron }) });
    const enGrupo = async (patron) => grupo(patron).locator('.hueco .enlace').allTextContents();
    const abrirHuecos = async () => { await nodo('Huecos').click(); await page.locator('#lista h1', { hasText: 'Huecos' }).waitFor(); };
    await abrirHuecos();
    // Además del aviso de la recarga, se espera que la vista muestre la salida.
    await page.waitForFunction(() => /Salida G61 de prueba/.test(document.querySelector('#lista')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    const enArbol = await cuentaNodo('Huecos');
    const suma = (await page.locator('#lista .huecos-grupo h2').allTextContents()).reduce((n, t) => n + Number(t.match(/· (\d+)$/)?.[1] ?? 0), 0);
    ok('G-61.3 «Huecos» lista la salida sin fuente con su regla, y el árbol cuenta lo mismo que la vista',
      (await enGrupo(/^Salidas sin fuente/)).includes('Salida G61 de prueba') && /no enlazan ni incrustan ningún otro recurso/.test(await grupo(/^Salidas sin fuente/).textContent()) && enArbol === suma,
      `${enArbol} en el árbol, ${suma} en la vista`);
    await grupo(/^Salidas sin fuente/).locator('.hueco .enlace', { hasText: 'Salida G61 de prueba' }).click();
    await page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, 'Salida G61 de prueba');
    ok('G-61.3 desde «Huecos» se abre la salida', true);
    // Al enlazar una fuente, la salida sale de «Huecos»: se espera el dato, no un tiempo.
    await page.evaluate(async ([id, cuerpo]) => fetch(`/api/recursos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify({ cuerpo }) }), [salida.id, `Según [[${fuente.id}|la fuente]].`]);
    await recargar();
    await abrirHuecos();
    const salio = await hasta(async () => !(await enGrupo(/^Salidas sin fuente/)).includes('Salida G61 de prueba'));
    ok('G-61.3 al enlazar una fuente, la salida sale de «Huecos» y el árbol baja en uno', Boolean(salio) && await cuentaNodo('Huecos') === enArbol - 1, `${await cuentaNodo('Huecos')} en el árbol`);
    await pedir('/api/eliminar', { ids: [salida.id, fuente.id] });
    await pedir('/api/eliminar', { ids: [tema.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G61 de prueba$|^99 · Salidas$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-19 · Telaraña', async () => {
    const tema = await pedir('/api/recursos', { tipo: 'tema', titulo: 'Tema G19 de prueba' });
    const b = await pedir('/api/recursos', { tipo: 'nota', titulo: 'B G19 de prueba', cuerpo: 'Nota B.', padres: [tema.id] });
    const c = await pedir('/api/recursos', { tipo: 'nota', titulo: 'C G19 de prueba', cuerpo: 'Nota C.' });
    const d = await pedir('/api/recursos', { tipo: 'nota', titulo: 'D G19 de prueba', cuerpo: 'Nota D.' });
    const a = await pedir('/api/recursos', { tipo: 'nota', titulo: 'A G19 de prueba', cuerpo: `Incrusta ![[${b.id}|B]] y menciona [[${c.id}|C]].`, padres: [tema.id] });
    await pedir('/api/relaciones', { de: b.id, tipo: 'relacionado', a: d.id });
    await recargar();
    const enDetalle = (t) => page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, t);
    await buscar('A G19 de prueba');
    await page.locator('#lista .fila .abrir', { hasText: /^A G19 de prueba/ }).first().click();
    await enDetalle('A G19 de prueba');
    await buscar('');
    await page.locator('#detalle').getByRole('button', { name: 'Ver su telaraña' }).click();
    const svg = page.locator('#lista svg.telarana');
    await svg.waitFor({ timeout: 4000 });
    const nodosVisibles = async () => (await svg.locator('.nodo-grafo').evaluateAll((ns) => ns.map((n) => n.getAttribute('aria-label').replace(/ \(.*\)$/, '')))).sort();
    const antes = await nodosVisibles();
    ok('F-A la telaraña parte del recurso y muestra sus conexiones directas',
      antes.join() === ['A G19 de prueba', 'B G19 de prueba', 'C G19 de prueba', 'Tema G19 de prueba'].join() && /Telaraña de «A G19 de prueba»/.test(await page.locator('#lista h1').textContent()), antes.join(' | '));
    const trazos = await svg.locator('.arista').evaluateAll((as) => as.map((x) => `${x.dataset.tipo}:${x.querySelector('line').getAttribute('stroke-dasharray') ?? 'continuo'}`));
    const porTipo = new Map(trazos.map((t) => t.split(':')));
    ok('F-C y G-19.2 contiene, incrusta y menciona se distinguen por el trazo, no solo por el color',
      ['contiene', 'incrusta', 'menciona'].every((t) => porTipo.has(t)) && new Set(porTipo.values()).size === porTipo.size, trazos.join(' | '));
    const leyenda = await page.locator('#lista .leyenda .leyenda-item').allTextContents();
    ok('F-C la leyenda nombra cada tipo de conexión', leyenda.length === 6 && leyenda.includes('Relación con tipo'), leyenda.join(', '));
    await svg.locator('.nodo-grafo[aria-label^="B G19 de prueba"] circle').last().click();
    await enDetalle('B G19 de prueba');
    await page.waitForFunction(() => document.querySelectorAll('#lista svg.telarana .nodo-grafo').length === 5, null, { timeout: 4000 }).catch(() => {});
    const despues = await nodosVisibles();
    ok('F-B abrir un nodo trae sus vecinos y abre su detalle', despues.includes('D G19 de prueba') && despues.length === 5 && (await svg.locator('.arista[data-tipo="relacion"]').count()) === 1, despues.join(' | '));
    const atenuados = await svg.locator('.nodo-grafo.atenuado').evaluateAll((ns) => ns.map((n) => n.getAttribute('aria-label').replace(/ \(.*\)$/, '')));
    ok('F-B al seleccionar un nodo, lo que no está conectado con él se atenúa', atenuados.join() === 'C G19 de prueba', atenuados.join(' | '));
    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Telaraña en 420 px: la página no se desplaza a lo ancho (el dibujo se desplaza por dentro)', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });
    await pedir('/api/eliminar', { ids: [a.id, b.id, c.id, d.id, tema.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G19 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-15 · Decisión reemplazada', async () => {
    const vieja = await pedir('/api/recursos', { tipo: 'decision', titulo: 'ADR 0901 · Vieja G15 de prueba', clase: 'tecnica' });
    const nueva = await pedir('/api/recursos', { tipo: 'decision', titulo: 'ADR 0902 · Nueva G15 de prueba', clase: 'tecnica' });
    await pedir('/api/relaciones', { de: nueva.id, tipo: 'reemplaza', a: vieja.id });
    await recargar();
    await nodo('Futuros').click();
    // Por el título exacto: la tarjeta vieja también nombra a la nueva («Reemplazada por «…»»).
    const carta = (t) => page.locator('#lista .decision-carta').filter({ has: page.locator('.texto', { hasText: new RegExp(`^ADR 090\\d · ${t}$`) }) });
    await page.waitForFunction(() => /Vieja G15 de prueba/.test(document.querySelector('#lista')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
    const cartaVieja = carta('Vieja G15 de prueba');
    ok('G-15.1 en Futuros la decisión reemplazada se distingue de las vigentes y dice por cuál',
      /reemplazada/.test(await cartaVieja.getAttribute('class')) && /Reemplazada por «ADR 0902 · Nueva G15 de prueba»/.test(await cartaVieja.textContent()) && !/reemplazada/.test(await carta('Nueva G15 de prueba').getAttribute('class')));
    await cartaVieja.click();
    const aviso15 = page.locator('#lista .reemplazo-aviso');
    await aviso15.waitFor({ timeout: 4000 }).catch(() => {});
    ok('G-15.1 el mapa de la reemplazada lo avisa y lleva a la nueva', /Reemplazada por/.test(await aviso15.textContent().catch(() => '')));
    await aviso15.locator('.enlace').click();
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'ADR 0902 · Nueva G15 de prueba', null, { timeout: 4000 }).catch(() => {});
    ok('G-15.1 …y desde el aviso se llega a la que la reemplaza', (await page.locator('#lista h1').textContent()) === 'ADR 0902 · Nueva G15 de prueba');
    await pedir('/api/eliminar', { ids: [vieja.id, nueva.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G15 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('E · Futuros', async () => {
    const porTitulo = async (t) => (await todos()).find((r) => r.titulo === t);
    const dialogo = page.locator('#dialogo');
    const enDetalle = (t) => page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, t);
    const seccionDetalle = (patron) => page.locator('#detalle .seccion').filter({ has: page.locator('h2', { hasText: patron }) });
    const etapa = (titulo) => page.locator('#lista .etapa').filter({ has: page.locator('.texto', { hasText: new RegExp(`^${titulo}$`) }) }).first();
    const abrirEtapa = async (titulo) => { await etapa(titulo).click(); await enDetalle(titulo); };
    const etapaNueva = async (boton, titulo, condicion) => {
      await boton.click();
      await dialogo.locator('input[type=text]').first().fill(titulo);
      if (condicion) await dialogo.locator('input[type=text]').nth(1).fill(condicion);
      await dialogo.locator('button[type=submit]').click();
      const creada = await hasta(() => porTitulo(titulo));
      await enDetalle(titulo);
      return creada;
    };
    const futuros = () => page.locator('#lista .futuro[aria-label]');
    const propios = ['Decisión E de prueba', 'Opción uno E', 'Opción dos E', 'Consecuencia A E', 'Consecuencia B E', 'Consecuencia C E'];

    await nodo('Seguridad').click();
    await abrirNuevo('Decisión');
    await dialogo.locator('input[type=text]').fill('Decisión E de prueba');
    const anuncio = await dialogo.locator('[role=status]').textContent();
    await dialogo.locator('button[type=submit]').click();
    const d = await hasta(() => porTitulo('Decisión E de prueba'));
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Decisión E de prueba');
    const abreEnMapa = (await page.locator('#lista .mapa').count()) === 1;
    await page.locator('#lista .ficha', { hasText: 'Filas' }).click(); // las historias E-A a E-F se comprueban en la vista de filas; el mapa, más abajo
    ok('E-A crear una decisión: queda en el tema, con los criterios de su clase, y abre su vista de futuros',
      d?.tipo === 'decision' && d.padres.includes('tema-seguridad') && d.criterios.join() === 'Esfuerzo,Riesgo,Reversibilidad,Mantenimiento' && /Esfuerzo/.test(anuncio) && abreEnMapa && /todavía no tiene opciones/.test(await page.locator('#lista .vacio').textContent()), d?.criterios?.join());

    const agregarOpcion = page.locator('#lista').getByRole('button', { name: 'Agregar opción' });
    const o1 = await etapaNueva(agregarOpcion, 'Opción uno E');
    const o2 = await etapaNueva(agregarOpcion, 'Opción dos E');
    await hasta(async () => (await futuros().count()) === 2);
    ok('E-A las opciones cuelgan de la decisión y cada una abre un futuro', o1.padres.join() === d.id && o2.padres.join() === d.id && (await futuros().count()) === 2 && (await cuentaNodo('Decisión E de prueba')) === 2);

    const a = await etapaNueva(futuros().first().getByRole('button', { name: 'Agregar consecuencia' }), 'Consecuencia A E');
    await etapaNueva(page.locator('#detalle').getByRole('button', { name: 'Agregar consecuencia' }), 'Consecuencia B E', 'Solo si X');
    await abrirEtapa('Opción uno E');
    await etapaNueva(page.locator('#detalle').getByRole('button', { name: 'Agregar consecuencia' }), 'Consecuencia C E');
    await hasta(async () => (await futuros().count()) === 3);
    const caminos = () => page.locator('#lista .futuro[aria-label] .camino').evaluateAll((cs) => cs.map((x) => [...x.querySelectorAll('.etapa')].map((e) => `${e.querySelector('.condicion') ? `[${e.querySelector('.condicion').textContent}] ` : ''}${e.querySelector('.texto').textContent}`).join(' > ')).join(' | '));
    ok('E-B una etapa admite varias ramas, a cualquier profundidad y con condición', (await caminos()) === 'Opción uno E > Consecuencia A E > [Solo si X] Consecuencia B E | Opción uno E > Consecuencia C E | Opción dos E', await caminos());
    const estados = await page.locator('#lista .futuro-estado').allTextContents();
    ok('E-D cada camino de una opción a una punta es una fila con su estado', estados.length === 3 && estados.every((x) => x === 'Abierto') && /^3 futuros$/.test(await page.locator('#lista .cuenta-futuros').textContent()), estados.join());

    await abrirEtapa('Consecuencia A E');
    const libres = (await todos()).filter((r, _, lista) => r.tipo === 'link' && /^[\w ]{16,60}$/.test(r.titulo) && lista.filter((x) => x.titulo.toLowerCase().includes(r.titulo.toLowerCase())).length === 1).slice(0, 2);
    const conectar = async (fuente, sentido, n) => {
      const s = seccionDetalle(/^Evidencia ·/);
      await s.locator('select').selectOption(sentido);
      await s.locator('.buscador input').fill(fuente.titulo);
      await s.locator('.opciones button').filter({ hasText: fuente.titulo }).first().click();
      const hecha = await hasta(async () => (await uno(a.id)).relaciones.some((x) => x.tipo === 'evidencia' && x.a === fuente.id && x.sentido === sentido));
      await seccionDetalle(new RegExp(`^Evidencia · ${n}$`)).waitFor();
      return hecha;
    };
    const e1 = await conectar(libres[0], 'en_contra', 1);
    const e2 = await conectar(libres[1], 'a_favor', 2);
    const cuenta = await hasta(async () => /1 a favor · 1 en contra/.test(await etapa('Consecuencia A E').textContent()));
    ok('E-C conectar recursos como evidencia a favor y en contra de una etapa', Boolean(e1 && e2 && cuenta), await etapa('Consecuencia A E').textContent());
    // G-56 · quitar evidencia ofrece «Deshacer» en el aviso, y deshacerlo la devuelve con su sentido.
    await detalleListo();
    await seccionDetalle(/^Evidencia ·/).getByRole('button', { name: `Quitar la evidencia ${libres[1].titulo}` }).click();
    const quitadaConDeshacer = (await aviso('Evidencia quitada')) && (await page.locator('#aviso button', { hasText: 'Deshacer' }).count()) === 1;
    await page.locator('#aviso button', { hasText: 'Deshacer' }).click();
    const evidenciaVuelta = await aviso('La relación quedó como estaba');
    const conSentido = (await uno(a.id)).relaciones.some((x) => x.tipo === 'evidencia' && x.a === libres[1].id && x.sentido === 'a_favor');
    await seccionDetalle(/^Evidencia · 2$/).waitFor();
    await detalleListo();
    ok('G-56 quitar evidencia se deshace desde el aviso y vuelve con su sentido', quitadaConDeshacer && evidenciaVuelta && conSentido);
    await seccionDetalle(/^Criterios$/).locator('label', { hasText: 'Esfuerzo' }).locator('select').selectOption('Alto');
    const valorada = await hasta(async () => (await uno(a.id)).metacampos.Esfuerzo === 'Alto');
    const seVe = await hasta(async () => /Esfuerzo: Alto/.test(await etapa('Consecuencia A E').textContent()));
    ok('E-D la etapa se valora en los criterios de la decisión y la fila lo muestra', Boolean(valorada && seVe));
    await detalleListo();
    const condicion = seccionDetalle(/^Lleva a ·/).locator('.relacion input');
    await condicion.fill('Si cambia');
    await condicion.press('Tab');
    const cambiada = await hasta(async () => (await uno(a.id)).relaciones.some((x) => x.condicion === 'Si cambia'));
    const enFila = await hasta(async () => (await etapa('Consecuencia B E').locator('.condicion').textContent()) === 'Si cambia');
    ok('E-B la condición se edita desde la etapa de la que sale', Boolean(cambiada && enFila));
    await detalleListo();
    await seccionDetalle(/^Evidencia ·/).locator('.relacion .enlace', { hasText: libres[0].titulo }).click();
    await enDetalle(libres[0].titulo);
    const sirve = await seccionDetalle(/^Es evidencia de ·/).textContent();
    ok('E-C el recurso conectado dice de qué es evidencia', /En contra/.test(sirve) && /Consecuencia A E/.test(sirve), sirve);

    await page.locator('#lista').getByRole('button', { name: 'Ver la decisión' }).click();
    await enDetalle('Decisión E de prueba');
    const sc = seccionDetalle(/^Criterios de comparación$/);
    await sc.locator('input').fill('Costo E');
    await sc.getByRole('button', { name: 'Agregar criterio' }).click();
    await sc.locator('.chip', { hasText: 'Costo E' }).waitFor();
    await sc.getByRole('button', { name: 'Quitar el criterio Riesgo' }).click();
    const criterios = await hasta(async () => { const c = (await uno(d.id)).criterios; return !c.includes('Riesgo') && c.includes('Costo E') ? c : null; });
    const enCabecera = await hasta(async () => /Criterios: Esfuerzo · Reversibilidad · Mantenimiento · Costo E/.test(await page.locator('#lista .filtros').textContent()));
    ok('E-A los criterios de la decisión se agregan y se quitan', Boolean(criterios && enCabecera), criterios?.join());

    // E-F · descartar y elegir
    const estadoDe = (n) => futuros().nth(n).locator('.futuro-estado').textContent();
    const conMotivo = async (texto) => { if (texto) await dialogo.locator('textarea').fill(texto); await dialogo.locator('button[type=submit]').click(); };
    await futuros().nth(2).getByRole('button', { name: 'Descartar este futuro' }).click();
    await conMotivo('');
    const sinMotivo = (await dialogo.evaluate((x) => x.open)) && !(await uno(o2.id)).descartada;
    await conMotivo('No aplica E');
    const descartada = await hasta(async () => (await uno(o2.id)).descartada);
    await hasta(async () => (await estadoDe(2)) === 'Descartado');
    ok('E-F descartar exige un motivo y deja el futuro como descartado, con su porqué', sinMotivo && descartada?.motivo === 'No aplica E' && (await estadoDe(2)) === 'Descartado' && /Por qué: No aplica E/.test(await futuros().nth(2).textContent()) && (await futuros().nth(2).getByRole('button', { name: 'Elegir este futuro' }).count()) === 0, await futuros().nth(2).locator('.motivo').textContent());

    await abrirEtapa('Opción uno E');
    await page.locator('#detalle').getByRole('button', { name: 'Descartar esta etapa' }).click();
    const avisoDeDescarte = await dialogo.textContent();
    await conMotivo('Prueba de etapa');
    await hasta(async () => (await uno(o1.id)).descartada);
    const todosDescartados = await hasta(async () => (await page.locator('#lista .futuro-estado').allTextContents()).join() === 'Descartado,Descartado,Descartado');
    ok('E-F descartar una etapa descarta todos los futuros que pasan por ella', /los 2 futuros que pasan por esta etapa/.test(avisoDeDescarte) && Boolean(todosDescartados), avisoDeDescarte.slice(0, 110));
    await page.locator('#detalle').getByRole('button', { name: 'Reabrir', exact: true }).click();
    const reabierta = await hasta(async () => !(await uno(o1.id)).descartada);
    const trasReabrir = await hasta(async () => (await page.locator('#lista .futuro-estado').allTextContents()).join() === 'Abierto,Abierto,Descartado');
    ok('E-F reabrir la etapa devuelve sus futuros a abiertos', Boolean(reabierta && trasReabrir));

    await futuros().nth(1).getByRole('button', { name: 'Elegir este futuro' }).click();
    await conMotivo('Mejor camino E');
    const eleccion = await hasta(async () => (await uno(d.id)).elegido);
    await hasta(async () => (await estadoDe(1)) === 'Elegido');
    ok('E-F elegir registra cuál, cuándo, por qué y qué estaba descartado', eleccion?.texto === 'Opción uno E → Consecuencia C E' && eleccion.motivo === 'Mejor camino E' && /^\d{4}-\d\d-\d\dT/.test(eleccion.fecha) && eleccion.descartados.length === 1 && eleccion.descartados[0].texto === 'Opción dos E' && eleccion.descartados[0].motivo === 'No aplica E' && (await estadoDe(1)) === 'Elegido', JSON.stringify(eleccion).slice(0, 160));
    const resumenDeEstados = (await page.locator('#lista .cuenta-futuros').allTextContents()).join(' · ');
    ok('E-F la cabecera cuenta elegidos, descartados y abiertos', resumenDeEstados === '3 futuros · 1 elegido · 1 descartado · 1 abierto', resumenDeEstados);
    await page.locator('#lista').getByRole('button', { name: 'Ver la decisión' }).click();
    await seccionDetalle(/^Elección$/).locator('strong', { hasText: 'Opción uno E → Consecuencia C E' }).waitFor();
    const enDecision = await seccionDetalle(/^Elección$/).textContent();
    ok('E-F la decisión muestra la elección con lo que se había descartado', /Mejor camino E/.test(enDecision) && /Opción dos E — No aplica E/.test(enDecision), enDecision.slice(0, 160));
    const protegida = await pedir('/api/futuros/descartar', { etapa: o1.id, motivo: 'x' });
    ok('E-F no se descarta una etapa del futuro elegido', /futuro elegido/.test(protegida.error ?? ''), protegida.error);
    await futuros().nth(1).getByRole('button', { name: 'Reabrir la decisión' }).click();
    ok('G-15.2 «Reabrir la decisión» pregunta por qué cambió', /La elección pasa al historial/.test(await dialogo.textContent()) && /Por qué \(opcional\)/.test(await dialogo.textContent()));
    await dialogo.locator('textarea').fill('Cambió el equipo E');
    await dialogo.locator('button[type=submit]').click();
    const sinEleccion = await hasta(async () => !(await uno(d.id)).elegido);
    await hasta(async () => (await estadoDe(1)) === 'Abierto');
    ok('E-F reabrir la decisión deja el futuro abierto', Boolean(sinEleccion) && (await estadoDe(1)) === 'Abierto');
    const historial = (await uno(d.id)).historial ?? [];
    ok('G-15.2 la elección anterior queda en el historial con fecha, camino, motivo y por qué cambió',
      historial.length === 1 && historial[0].texto === 'Opción uno E → Consecuencia C E' && historial[0].motivo === 'Mejor camino E' && historial[0].motivoReapertura === 'Cambió el equipo E' && Boolean(historial[0].reabierta), JSON.stringify(historial).slice(0, 160));
    await page.locator('#lista').getByRole('button', { name: 'Ver la decisión' }).click();
    await enDetalle('Decisión E de prueba');
    const enHistorial = await seccionDetalle(/^Historial · 1$/).textContent().catch(() => '');
    ok('G-15.3 la decisión dice cuántas veces se decidió y por qué cambió', /Se decidió 1 vez y se reabrió 1 vez/.test(enHistorial) && /Por qué cambió: Cambió el equipo E/.test(enHistorial), enHistorial.slice(0, 160));
    await detalleListo();

    // G-56 · elegir queda en el historial y su «Deshacer» deja la decisión como estaba, con su historial de elecciones.
    // El aviso flota abajo y con «Deshacer» dura 12 s: la fila se centra en la pantalla para que no la tape, como lo
    // haría quien la ve tapada.
    const centrar = (n) => futuros().nth(n).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await centrar(1);
    await futuros().nth(1).getByRole('button', { name: 'Elegir este futuro' }).click();
    await conMotivo('Para deshacer E');
    const elegidaParaDeshacer = await aviso('Futuro elegido');
    const enOperaciones = await hasta(async () => (await page.evaluate(async () => (await fetch('/api/operaciones')).json())).operaciones
      .find((o) => o.descripcion === 'Elegir «Opción uno E → Consecuencia C E» en «Decisión E de prueba»'));
    await page.locator('#aviso').getByRole('button', { name: 'Deshacer' }).click();
    const deshechaEleccion = await aviso('La decisión quedó como estaba antes de elegir');
    const comoAntes = await hasta(async () => { const x = await uno(d.id); return !x.elegido && (x.historial ?? []).length === 1 ? x : null; });
    const abiertoOtraVez = await hasta(async () => (await estadoDe(1)) === 'Abierto');
    ok('G-56.1 y .5 elegir queda en el historial, ofrece «Deshacer» y deshacerlo deja la decisión con su historial como estaba',
      elegidaParaDeshacer && Boolean(enOperaciones) && deshechaEleccion && Boolean(comoAntes) && Boolean(abiertoOtraVez),
      JSON.stringify({ elegida: elegidaParaDeshacer, enOperaciones: Boolean(enOperaciones), deshecha: deshechaEleccion, comoAntes: Boolean(comoAntes), abierto: Boolean(abiertoOtraVez) }));
    await detalleListo();
    // G-56 · reabrir una etapa también se deshace desde el aviso, y vuelve con su motivo.
    await centrar(2);
    // En las filas, el botón de un futuro descartado nombra la etapa: «Reabrir «Opción dos E»».
    await futuros().nth(2).getByRole('button', { name: /^Reabrir «/ }).click();
    const reabiertaG56 = (await aviso('Reabierta')) && !(await uno(o2.id)).descartada;
    await page.locator('#aviso button', { hasText: 'Deshacer' }).click();
    const reaperturaDeshecha = await aviso('La etapa volvió a quedar descartada');
    await hasta(async () => (await estadoDe(2)) === 'Descartado');
    ok('G-56 deshacer «Reabrir» deja la etapa descartada con su motivo', reabiertaG56 && reaperturaDeshecha && (await uno(o2.id)).descartada?.motivo === 'No aplica E' && (await estadoDe(2)) === 'Descartado');
    await detalleListo();

    await page.locator('#lista').getByRole('button', { name: 'Ver como lista' }).click();
    const tiposLista = await page.locator('#lista .fila .tipo').allTextContents();
    await page.locator('#lista').getByRole('button', { name: 'Ver futuros' }).click();
    ok('E-D «Ver como lista» muestra las etapas como recursos y «Ver futuros» vuelve', tiposLista.length === 5 && tiposLista.includes('opción') && tiposLista.includes('consecuencia') && (await futuros().count()) === 3, tiposLista.join());

    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Futuros en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });

    await detalleListo();
    await page.locator('#detalle').getByRole('button', { name: 'Eliminar', exact: true }).click();
    const pregunta = await dialogo.textContent();
    await dialogo.locator('button[type=submit]').click();
    const seFue = await hasta(async () => !(await todos()).some((r) => propios.includes(r.titulo)));
    ok('Eliminar una decisión se lleva sus opciones y consecuencias', /Se incluyen las 5 opciones y consecuencias/.test(pregunta) && Boolean(seFue), pregunta.slice(0, 120));
    await page.locator('#aviso button', { hasText: 'Deshacer' }).click();
    const volvio = await hasta(async () => { const r = (await todos()).find((x) => x.id === o1.id); return r && r.relaciones.length === 2 ? r : null; });
    ok('«Deshacer» devuelve la decisión con sus caminos', Boolean(volvio) && (await uno(a.id)).relaciones.length === 3);
    await pedir('/api/eliminar', { ids: (await todos()).filter((r) => r.id === d.id || r.padres.includes(d.id)).map((r) => r.id) });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => propios.includes(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('Futuros · mapa', async () => {
    const porTitulo = async (t) => (await todos()).find((r) => r.titulo === t);
    const enBandejaAntes = await cuentaNodo('Bandeja');
    const decisionesAntes = await cuentaNodo('Futuros');
    await nodo('Futuros').click();
    await page.locator('#lista .pregunta').fill('Decisión M de prueba');
    await page.locator('#lista .ficha', { hasText: 'Personal' }).click();
    const anuncio = await page.locator('#lista .nueva-decision [role=status]').textContent();
    await page.locator('#lista .pregunta').press('Enter');
    await page.locator('#lista .mapa').waitFor();
    const d = await hasta(() => porTitulo('Decisión M de prueba'));
    const conCursor = () => page.evaluate(() => document.activeElement?.closest('.cuadro')?.dataset.cuadro ?? null);
    ok('Mapa: la portada crea la decisión con una pregunta y un tipo, y abre el mapa listo para escribir', d?.clase === 'personal' && d.criterios.join() === 'Costo,Tiempo,Impacto,Reversibilidad' && /Costo/.test(anuncio) && (await conCursor()) === '', d?.criterios?.join());
    ok('Mapa: una decisión sin tema está en «Futuros», no en la Bandeja ni entre los temas', (await cuentaNodo('Futuros')) === decisionesAntes + 1 && (await cuentaNodo('Bandeja')) === enBandejaAntes && (await nodo('Decisión M de prueba').count()) === 0 && (await page.locator('#arbol .nodo[aria-current="true"] .nombre').textContent()) === 'Futuros');

    // se escribe y se pulsa Enter, una tras otra, sin diálogos
    const escribir = async (titulo, condicion) => {
      await page.keyboard.type(titulo);
      if (condicion) { await page.keyboard.press('Tab'); await page.keyboard.type(condicion); }
      await page.keyboard.press('Enter');
      await page.locator('#lista .carta .texto', { hasText: new RegExp(`^${titulo}$`) }).first().waitFor();
      return porTitulo(titulo);
    };
    const o1 = await escribir('Opción uno M');
    const o2 = await escribir('Opción dos M');
    ok('Mapa: las opciones se agregan escribiendo y pulsando Enter, una tras otra', o1?.padres.join() === d.id && o2?.padres.join() === d.id && (await conCursor()) === '' && (await page.locator('#dialogo[open]').count()) === 0);
    await page.getByRole('button', { name: 'Agregar qué pasa después de Opción uno M' }).click();
    const a = await escribir('Consecuencia A M');
    const b = await escribir('Consecuencia B M', 'Solo si M');
    const o1Ahora = await uno(o1.id);
    ok('Mapa: el «+» de una tarjeta agrega varias consecuencias seguidas, con condición', o1Ahora.relaciones.length === 2 && o1Ahora.relaciones[1].condicion === 'Solo si M' && (await conCursor()) === o1.id && (await page.locator('#lista .carta .condicion').textContent()) === 'Solo si M');
    await page.keyboard.press('Escape');
    ok('Mapa: Esc cierra el cuadro de escritura', (await page.locator('#lista .cuadro').count()) === 1);
    const puntas = () => page.locator('#lista .fin .futuro-estado').allTextContents();
    ok('Mapa: cada punta es un futuro con su estado', (await puntas()).join() === 'Futuro 1 · Abierto,Futuro 2 · Abierto,Futuro 3 · Abierto', (await puntas()).join());

    await page.getByRole('button', { name: 'Plegar lo que sigue a Opción uno M' }).click();
    const plegado = (await page.locator('#lista .carta').count()) === 2 && /2/.test(await page.getByRole('button', { name: 'Desplegar lo que sigue a Opción uno M' }).textContent());
    await page.getByRole('button', { name: 'Desplegar lo que sigue a Opción uno M' }).click();
    ok('Mapa: una rama se pliega, dice cuántos futuros guarda, y se despliega', plegado && (await page.locator('#lista .carta').count()) === 4);

    await page.getByRole('button', { name: 'Descartar el futuro 3' }).click();
    await page.locator('#dialogo textarea').fill('No aplica M');
    await page.locator('#dialogo button[type=submit]').click();
    await hasta(async () => (await uno(o2.id)).descartada);
    await page.getByRole('button', { name: 'Elegir el futuro 2' }).click();
    await page.locator('#dialogo button[type=submit]').click();
    const eleccion = await hasta(async () => (await uno(d.id)).elegido);
    await page.locator('#lista .fin.elegido').waitFor();
    const marcadas = await page.locator('#lista .carta.en-elegido .texto').allTextContents();
    ok('Mapa: se descarta y se elige desde la punta, y el camino elegido queda resaltado', eleccion?.texto === 'Opción uno M → Consecuencia B M' && eleccion.descartados.length === 1 && (await puntas()).join() === 'Futuro 1 · Abierto,Futuro 2 · Elegido,Futuro 3 · Descartado' && marcadas.join() === 'Opción uno M,Consecuencia B M', marcadas.join());

    await page.locator('#lista .carta', { hasText: 'Consecuencia A M' }).click();
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Consecuencia A M');
    ok('Mapa: pulsar una tarjeta abre su detalle, con evidencia y criterios', (await page.locator('#detalle .seccion h2', { hasText: /^Evidencia ·/ }).count()) === 1 && (await page.locator('#detalle .seccion h2', { hasText: /^Criterios$/ }).count()) === 1);
    await page.locator('#lista .ficha', { hasText: 'Filas' }).click();
    const enFilas = await page.locator('#lista .futuro[aria-label]').count();
    await page.locator('#lista .ficha', { hasText: 'Mapa' }).click();
    ok('Mapa: se cambia entre mapa y filas sin perder nada', enFilas === 3 && (await page.locator('#lista .fin').count()) === 3);

    // E-E · subdecisiones: una etapa abre otra decisión
    await page.getByRole('button', { name: 'Agregar qué pasa después de Consecuencia A M' }).click();
    await page.keyboard.type('Proveedor M de prueba');
    await page.locator('#lista .cuadro').getByRole('button', { name: 'Es otra decisión' }).click();
    const ficha = page.locator('#lista .subdecision', { hasText: 'Proveedor M de prueba' });
    await ficha.waitFor();
    const sub = await porTitulo('Proveedor M de prueba');
    const aAhora = await uno(a.id);
    ok('Subdecisión: «Es otra decisión» la abre desde la etapa, con el tipo de la decisión madre, y queda bajo su tarjeta', sub?.tipo === 'decision' && sub.clase === 'personal' && sub.padres.length === 0 && aAhora.relaciones.some((x) => x.tipo === 'abre' && x.a === sub.id) && /Sin opciones todavía/.test(await ficha.textContent()) && (await page.locator('#lista .fin').count()) === 3 && (await page.locator('#lista .cuadro').count()) === 1, await ficha.textContent());
    await ficha.click();
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Proveedor M de prueba');
    const saleDe = await page.locator('#lista .sale-de').textContent();
    await page.locator('#lista .cuadro input').first().click();
    const opS = await escribir('Opción S M');
    ok('Subdecisión: tiene su propio mapa y dice de qué etapa sale', /Sale de «Consecuencia A M» en Decisión M de prueba/.test(saleDe) && opS?.padres.join() === sub.id && (await puntas()).join() === 'Futuro 1 · Abierto', saleDe);
    await page.locator('#lista .sale-de .enlace').click();
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Decisión M de prueba');
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Consecuencia A M');
    const enDetalle = await page.locator('#detalle .seccion').filter({ has: page.locator('h2', { hasText: /^Abre decisiones · 1$/ }) }).textContent();
    ok('Subdecisión: se vuelve a la decisión madre, y la tarjeta y el detalle de la etapa dicen cómo va', /1 futuro, sin elegir/.test(await ficha.textContent()) && /Proveedor M de prueba/.test(enDetalle) && (await puntas()).length === 3, await ficha.textContent());
    const vuelta = await pedir('/api/relaciones', { de: opS.id, tipo: 'abre', a: d.id });
    ok('Subdecisión: una decisión no puede abrirse a sí misma por medio de sus subdecisiones', /lleva de vuelta/.test(vuelta.error ?? ''), vuelta.error);

    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Mapa en 420 px: la página no se desplaza a lo ancho (el mapa se desplaza por dentro)', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });

    await page.locator('#lista').getByRole('button', { name: '‹ Futuros' }).click();
    const tarjeta = await page.locator('#lista .decision-carta', { hasText: 'Decisión M de prueba' }).textContent();
    ok('Mapa: la portada lista la decisión con su resumen', /Elegido: Opción uno M → Consecuencia B M/.test(tarjeta) && /2 opciones · 3 futuros · 1 descartado/.test(tarjeta), tarjeta);
    const tarjetaSub = await page.locator('#lista .decision-carta', { hasText: 'Proveedor M de prueba' }).textContent();
    ok('Subdecisión: la portada la lista y dice de qué etapa sale', /Sale de «Consecuencia A M»/.test(tarjetaSub) && /1 opción · 1 futuro/.test(tarjetaSub), tarjetaSub);
    await pedir('/api/eliminar', { ids: (await todos()).filter((r) => / M$| M de prueba$/.test(r.titulo)).map((r) => r.id) });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / M$| M de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('Futuros · sugerencias', async () => {
    // E-G: una palabra que esté en el título de exactamente dos links da dos sugerencias conocidas: una se acepta y la otra se oculta.
    const links = (await todos()).filter((r) => r.tipo === 'link');
    const palabras = [...new Set(links.flatMap((r) => r.titulo.toLowerCase().match(/\b[a-z]{9,}\b/g) ?? []))].filter((p) => !p.endsWith('s'));
    const conPalabra = (p) => links.filter((r) => new RegExp(`\\b${p}\\b`, 'i').test(r.titulo));
    const distintos = ([a, b]) => !a.titulo.includes(b.titulo) && !b.titulo.includes(a.titulo);
    const palabra = palabras.find((p) => conPalabra(p).length === 2 && distintos(conPalabra(p)));
    const [f1, f2] = conPalabra(palabra);
    const titulo = `${palabra[0].toUpperCase()}${palabra.slice(1)} Gsug`;
    await nodo('Futuros').click();
    await page.locator('#lista .pregunta').fill('Decisión G de prueba');
    await page.locator('#lista .pregunta').press('Enter');
    await page.locator('#lista .mapa').waitFor();
    await page.keyboard.type(titulo);
    await page.keyboard.press('Enter');
    const carta = page.locator('#lista .carta', { hasText: titulo });
    await carta.waitFor();
    await page.keyboard.press('Escape');
    const o = (await todos()).find((r) => r.titulo === titulo);
    await carta.click();
    await page.waitForFunction((x) => document.querySelector('#detalle .titulo-edit')?.value === x, titulo);
    const evidencia = page.locator('#detalle .seccion').filter({ has: page.locator('h2', { hasText: /^Evidencia ·/ }) });
    const fila = (r) => evidencia.locator('.sugerencia').filter({ has: page.locator('.enlace', { hasText: r.titulo }) }).first();
    await fila(f1).waitFor();
    const texto = await fila(f1).textContent();
    const marcas = await evidencia.locator('.sugerencia .marca').allTextContents();
    ok('E-G una etapa sugiere como evidencia los recursos que comparten palabras con su título, y dice por cuáles',
      (await fila(f2).count()) === 1 && texto.includes(`Por: ${palabra}`) && /Sugerencias · \d/.test(await evidencia.locator('.sugerencias').textContent()), texto);
    const estilo = await fila(f1).locator('.marca').evaluate((e) => getComputedStyle(e).borderTopStyle);
    ok('E-G las sugerencias se distinguen a la vista y no se guardan', marcas.length >= 2 && marcas.every((m) => m === 'Sugerido') && estilo === 'dashed' && (await uno(o.id)).relaciones.length === 0 && (await evidencia.locator('h2').textContent()) === 'Evidencia · 0', `${marcas.length} · ${estilo}`);

    await fila(f2).locator('button', { hasText: /^No sirve$/ }).click();
    const oculta = await hasta(async () => (await fila(f2).count()) === 0);
    ok('E-G «No sirve» quita la sugerencia de la vista sin escribir nada', Boolean(oculta) && (await fila(f1).count()) === 1 && (await uno(o.id)).relaciones.length === 0);
    await fila(f1).locator('button', { hasText: /^En contra$/ }).click();
    const aceptada = await hasta(async () => (await uno(o.id)).relaciones.some((x) => x.tipo === 'evidencia' && x.a === f1.id && x.sentido === 'en_contra'));
    await page.locator('#detalle .seccion h2', { hasText: /^Evidencia · 1$/ }).waitFor();
    ok('E-G aceptar una sugerencia la guarda como evidencia con su sentido y deja de sugerirse', Boolean(aceptada) && (await fila(f1).count()) === 0 && (await evidencia.locator('.relacion:not(.sugerencia) .enlace', { hasText: f1.titulo }).count()) === 1 && (await uno(o.id)).relaciones.length === 1);

    const ids = (await todos()).filter((r) => r.id === o.id || r.titulo === 'Decisión G de prueba').map((r) => r.id);
    await pedir('/api/eliminar', { ids });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === titulo || e.titulo === 'Decisión G de prueba').map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-20 · Metacampos con tipo y vistas guardadas', async () => {
    const parchar = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const esquema = () => page.evaluate(async () => (await fetch('/api/esquema')).json());
    const tema = await pedir('/api/recursos', { tipo: 'tema', titulo: 'Tema G20 de prueba' });
    const n1 = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Uno G20 de prueba', cuerpo: 'Nota uno.', padres: [tema.id] });
    const n2 = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Dos G20 de prueba', cuerpo: 'Nota dos.', padres: [tema.id] });
    const n3 = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Tres G20 de prueba', cuerpo: 'Nota tres.' });
    await parchar(n1.id, { metacampos: { estado: 'pendiente', iteracion: '3', horas: '6', puntos: '?' } });
    await parchar(n2.id, { metacampos: { estado: 'pendiente', iteracion: '13', horas: '2' } });
    await parchar(n3.id, { metacampos: { estado: 'pendiente', iteracion: '3', horas: '10' } });
    await recargar();
    await nodo('Todos').click();
    const titulosG20 = async () => (await titulosVisibles()).filter((t) => / G20 de prueba$/.test(t)).sort();

    await buscar('estado:pendiente iteracion:3 g20');
    await hasta(async () => (await titulosG20()).length === 2);
    ok('G-20.2 «estado:pendiente iteracion:3» filtra por esos metacampos (la iteración 13 no entra)', (await titulosG20()).join() === 'Tres G20 de prueba,Uno G20 de prueba', (await titulosG20()).join(' | '));
    await buscar('horas>4 g20');
    await hasta(async () => (await titulosG20()).length === 2 && (await titulosG20()).includes('Tres G20 de prueba'));
    ok('G-20.2 «horas>4» compara como número (10 entra, 2 no)', (await titulosG20()).join() === 'Tres G20 de prueba,Uno G20 de prueba', (await titulosG20()).join(' | '));

    await page.locator('.cabecera').getByRole('button', { name: 'Guardar como vista' }).click();
    await page.getByLabel('Nombre de la vista').fill('Vista G20 de prueba');
    await page.getByRole('button', { name: 'Guardar vista' }).click();
    const guardada = await aviso('Vista «Vista G20 de prueba» guardada');
    await nodo('Vista G20 de prueba').waitFor();
    ok('G-20.3 la búsqueda guardada aparece en el árbol con su cantidad y se abre',
      guardada && (await cuentaNodo('Vista G20 de prueba')) === 2 && (await page.locator('#lista h1').textContent()) === 'Vista G20 de prueba' && (await titulosG20()).length === 2 && (await page.inputValue('#buscar')) === '');
    await parchar(n2.id, { metacampos: { estado: 'pendiente', iteracion: '13', horas: '8' } });
    await recargar();
    await nodo('Vista G20 de prueba').click();
    await hasta(async () => (await titulosG20()).length === 3);
    ok('G-20.3 la vista se recalcula al abrirla', (await cuentaNodo('Vista G20 de prueba')) === 3 && (await titulosG20()).length === 3, `${await cuentaNodo('Vista G20 de prueba')} en el árbol`);

    await page.locator('#lista .fila .abrir', { hasText: /^Uno G20 de prueba/ }).click();
    await detalleListo();
    await page.locator('#detalle').getByRole('button', { name: 'Tipos de metacampos…' }).click();
    await page.getByLabel('Tipo de puntos').selectOption('numero');
    const tipado = await aviso('«puntos» es de tipo número');
    const enDialogo = await page.locator('#dialogo .no-calza').textContent();
    ok('G-20.1 asignar un tipo marca los valores que no calzan, en el diálogo', tipado && /Uno G20 de prueba/.test(enDialogo) && /«\?» no es un número/.test(enDialogo), enDialogo);
    await page.getByLabel('Tipo de estado').selectOption('lista');
    await aviso('«estado» es de tipo lista');
    const valoresEstado = (await esquema()).tipos.estado?.valores ?? [];
    ok('G-20.1 una lista toma los valores que ya se usan', valoresEstado.includes('pendiente'), valoresEstado.join(', '));
    await page.locator('#dialogo').getByRole('button', { name: 'Cerrar' }).click();
    await detalleListo();
    const marcado = await page.getByLabel('Valor de puntos').getAttribute('aria-invalid');
    ok('G-20.1 en el detalle el valor que no calza se marca y no se borra',
      marcado === 'true' && (await page.inputValue('#detalle [aria-label="Valor de puntos"]')) === '?' && (await page.locator('#detalle .no-calza').count()) === 1 && (await uno(n1.id)).metacampos.puntos === '?');

    await nodo('Vista G20 de prueba').click();
    await page.locator('.cabecera').getByRole('button', { name: 'Eliminar la vista' }).click();
    await page.locator('#dialogo').getByRole('button', { name: 'Eliminar la vista' }).click();
    await aviso('Vista «Vista G20 de prueba» eliminada');
    ok('G-20.3 eliminar la vista la quita del árbol sin tocar los recursos', (await nodo('Vista G20 de prueba').count()) === 0 && (await esquema()).vistas.every((v) => v.nombre !== 'Vista G20 de prueba') && Boolean(await uno(n1.id)));

    for (const clave of ['puntos', 'estado']) await pedir('/api/metacampos/tipo', { clave, tipo: '' });
    await pedir('/api/eliminar', { ids: [n1.id, n2.id, n3.id, tema.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => / G20 de prueba$/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-05 y G-06 · Recuperación e historial', async () => {
    const parchar = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    // preparar.mjs dejó una operación a medias: el servidor la revirtió al arrancar.
    await nodo('Historial').click();
    await page.locator('#lista .recuperadas').waitFor({ timeout: 4000 });
    const recuperada = await page.locator('#lista .recuperadas').textContent();
    ok('G-05.2 la interfaz dice qué operación quedó a medias al arrancar y qué se hizo con ella', /«Mover «Relleno de Bandeja 01» a «Tema de cercanía UI»» quedó a medias y se revirtió/.test(recuperada), recuperada.slice(0, 120));
    ok('G-05.1 lo que quedó a medias volvió a como estaba', (await uno('relleno-bandeja-01')).padres.length === 0);

    const n = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Nota G06 de prueba', cuerpo: 'Texto de la nota G06.' });
    await recargar();
    await nodo('Todos').click();
    await buscar('Nota G06 de prueba');
    await page.locator('#lista .fila .abrir', { hasText: /^Nota G06 de prueba/ }).first().click();
    await detalleListo();
    await page.fill('#detalle .titulo-edit', 'Nota G06 cambiada');
    await page.keyboard.press('Tab');
    await aviso('Guardado');
    await page.locator('#aviso').getByRole('button', { name: 'Deshacer' }).click();
    const volvio = await aviso('El recurso volvió a como estaba');
    ok('G-06.2 editar el título se deshace desde el aviso', volvio && (await uno(n.id)).titulo === 'Nota G06 de prueba');
    await buscar('');

    // G-06.1: la eliminación se deshace desde el historial en otra carga de la página (el reinicio del servidor lo prueba node --test).
    await pedir('/api/eliminar', { ids: [n.id] });
    await page.reload();
    await filas().first().waitFor();
    await nodo('Historial').click();
    const fila = page.locator('#lista .fila.operacion', { hasText: 'Eliminar «Nota G06 de prueba»' }).first();
    await fila.waitFor({ timeout: 4000 });
    await fila.getByRole('button', { name: /^Deshacer/ }).click();
    const deshecha = await aviso('Se deshizo: Eliminar «Nota G06 de prueba»');
    await hasta(async () => /Deshecha/.test(await fila.textContent()));
    ok('G-06.1 desde «Historial» se deshace una eliminación y queda marcada como deshecha', deshecha && Boolean(await uno(n.id)) && /Deshecha/.test(await fila.textContent()));

    // G-06.3: una operación cuyo recurso cambió después no ofrece «Deshacer» y dice por qué.
    await parchar(n.id, { metacampos: { prueba: 'G06' } });
    await parchar(n.id, { cuerpo: 'Texto cambiado después.' });
    await nodo('Bandeja').click();
    await nodo('Historial').click();
    const vieja = page.locator('#lista .fila.operacion', { hasText: 'Cambiar los metacampos de «Nota G06 de prueba»' }).first();
    await hasta(async () => (await vieja.count()) === 1 && /No se puede/.test(await vieja.textContent()));
    const texto = await vieja.textContent();
    ok('G-06.3 si el recurso cambió después, el historial no ofrece deshacer y dice por qué', /No se puede/.test(texto) && /cambió después/.test(texto) && (await vieja.getByRole('button').count()) === 0, texto.slice(0, 140));
    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Historial en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });

    await pedir('/api/eliminar', { ids: [n.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Nota G06 de prueba').map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-55 · Respaldo automático fallido', async () => {
    // preparar.mjs arranca el servidor con TELARANA_RESPALDOS en un archivo: la copia del arranque falla y el servidor sigue.
    await page.reload();
    await filas().first().waitFor();
    const dicho = await aviso('No se pudo hacer el respaldo automático');
    ok('G-55.4 al cargar, la interfaz avisa que el respaldo automático falló', dicho, await page.locator('#aviso').textContent());
    await nodo('Historial').click();
    const bloque = page.locator('#lista .respaldo-fallido');
    await bloque.waitFor({ timeout: 4000 });
    const texto = await bloque.textContent();
    ok('G-55.4 «Historial» muestra por qué falló el respaldo y que la aplicación sigue funcionando', /El respaldo automático falló:.*No se pudo hacer el respaldo automático.*sigue funcionando/s.test(texto), texto.slice(0, 160));
    const n = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Nota G55 de prueba', cuerpo: 'Se guarda aunque el respaldo falle.' });
    ok('G-55.4 con el respaldo fallido se sigue guardando', Boolean(n?.id) && Boolean(await uno(n.id)));
    // Una falla nueva de la revisión de cada hora se avisa con la página abierta: llega en la consulta de cambios. El
    // reloj del servidor no se puede adelantar desde aquí, así que se agrega una falla a la respuesta real.
    await page.route('**/api/cambios**', async (ruta) => {
      const real = await ruta.fetch();
      const cuerpo = await real.json();
      cuerpo.respaldo = { ...cuerpo.respaldo, error: { fecha: '2099-01-01T10:00:00.000Z', mensaje: 'No se pudo hacer el respaldo automático en la revisión de las 10 (simulado)' } };
      await ruta.fulfill({ response: real, json: cuerpo });
    });
    // La página pregunta cada 10 s (G-52) y al volver a la ventana (G-45): se le avisa que volvió, sin esperar.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    const enVivo = await aviso('revisión de las 10 (simulado)');
    const bloqueEnVivo = await hasta(async () => /revisión de las 10/.test(await page.locator('#lista .respaldo-fallido').textContent().catch(() => '')));
    await page.unroute('**/api/cambios**');
    ok('G-55.4 una falla nueva con la página abierta se avisa sin recargar, y «Historial» se pone al día', enVivo && Boolean(bloqueEnVivo), await page.locator('#aviso').textContent());
    await pedir('/api/eliminar', { ids: [n.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Nota G55 de prueba').map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-29 · Fecha de modificación', async () => {
    const parchar = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const original = (await uno('relleno-bandeja-05')).titulo;
    const tocado = await parchar('relleno-bandeja-05', { titulo: 'Relleno tocado G29' });
    await recargar();
    await nodo('Bandeja').click();
    const fichaTiempo = (texto) => page.locator('.filtros .ficha', { hasText: new RegExp(`^${texto}$`) });
    await fichaTiempo('Modificado').click();
    await hasta(async () => (await titulosVisibles())[0] === 'Relleno tocado G29');
    const primeraFecha = await filas().first().locator('.dato').last().textContent();
    const primero = (await titulosVisibles())[0];
    await filas().first().locator('.abrir').click();
    await detalleListo();
    const enDetalle = await page.locator('#detalle [data-modificado]').textContent();
    ok('G-29.2 ordenar por «Modificado» pone primero lo último tocado, con el mismo día (local) que el detalle', primero === 'Relleno tocado G29' && Boolean(tocado.modificado) && enDetalle.includes(`el ${primeraFecha} `), `${primeraFecha} · ${enDetalle}`);
    ok('G-29.1 el detalle dice cuándo se modificó', /^Modificado el \d{4}-\d{2}-\d{2} \d{2}:\d{2}\.$/.test(enDetalle), enDetalle);

    await nodo('Todos').click();
    await fichaTiempo('90 días').click();
    const esperados = await page.evaluate(async () => {
      const desde = new Date(Date.now() - 90 * 86400000).toISOString();
      return (await (await fetch('/api/recursos')).json()).filter((r) => (r.modificado || r.fecha || '') < desde).length;
    });
    await hasta(async () => (await cuantos()) === esperados);
    const enLista = await cuantos();
    await buscar('Relleno tocado G29');
    const recienTocado = await hasta(async () => (await cuantos()) === 0);
    ok('G-29.3 «sin tocar en más de 90 días» deja solo eso, y lo recién tocado no entra', enLista === esperados && esperados > 0 && Boolean(recienTocado), `${enLista} de ${esperados} esperados`);
    await buscar('');
    await fichaTiempo('90 días').click();
    await fichaTiempo('Fecha').click(); // el orden se recuerda: se deja como estaba para lo que sigue
    await parchar('relleno-bandeja-05', { titulo: original });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-31 · Repaso y vista «Hoy»', async () => {
    const parchar = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const hoy = await page.evaluate(() => { const d = new Date(); const dos = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; });
    const n = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Decisión G31 de prueba', cuerpo: 'Revisar esto.' });
    await recargar();
    // La fecha de revisión se pone desde el detalle.
    await nodo('Todos').click();
    await buscar('Decisión G31 de prueba');
    await page.locator('#lista .fila .abrir', { hasText: /^Decisión G31 de prueba/ }).first().click();
    await detalleListo();
    await page.locator('#detalle input[type="date"]').fill(hoy);
    await aviso('Fecha de revisión guardada');
    ok('G-31.1 la fecha de revisión se pone desde el detalle', (await uno(n.id)).revisar === hoy);
    await buscar('');

    const grupo = (inicio) => page.locator('#lista .grupo-hoy').filter({ has: page.locator('h2', { hasText: new RegExp(`^${inicio}`) }) });
    await nodo('Hoy').click();
    const vencen = grupo('Revisiones que vencen');
    await vencen.locator('.fila', { hasText: 'Decisión G31 de prueba' }).waitFor({ timeout: 4000 });
    ok('G-31.1 el día que vence, la revisión aparece en «Hoy»', /vence hoy/.test(await vencen.locator('.fila', { hasText: 'Decisión G31 de prueba' }).textContent()));
    const enBandeja = (await todos()).filter((r) => !r.padres.length && r.tipo !== 'tema' && r.tipo !== 'decision').length;
    const titulo = await grupo('En la Bandeja').locator('h2').textContent();
    const candidatos = await page.evaluate(async () => {
      const d = new Date(); const limite = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 90).toISOString();
      return (await (await fetch('/api/recursos')).json()).filter((r) => !['tema', 'opcion', 'consecuencia'].includes(r.tipo) && !r.archivado && (r.modificado || r.fecha) && (r.modificado || r.fecha) < limite).length;
    });
    const tituloSinTocar = await grupo('Sin tocar').locator('h2').textContent();
    ok('G-31.2 «Hoy» muestra la Bandeja, las revisiones y una selección de lo que lleva 90 días sin tocar', titulo === `En la Bandeja · ${enBandeja}` && tituloSinTocar === `Sin tocar en 90 días · ${Math.min(5, candidatos)} de ${candidatos}` && (await grupo('Sin tocar').locator('.fila').count()) === Math.min(5, candidatos), `${titulo} | ${tituloSinTocar}`);
    await vencen.getByRole('button', { name: 'Revisada: Decisión G31 de prueba' }).click();
    await aviso('Revisión hecha');
    const revisada = await uno(n.id);
    ok('G-31.1 «Revisada» la saca de «Hoy» y queda registrada', (await vencen.locator('.fila', { hasText: 'Decisión G31 de prueba' }).count()) === 0 && revisada.revisar === null && revisada.repasos.map((x) => x.accion).join() === 'revisado');

    // «Sigue vigente» y «Archivar» desde la selección.
    const primero = async () => (await grupo('Sin tocar').locator('.fila .titulo').first().textContent());
    // Dos recursos pueden tener el mismo título (en datos/ los hay): cada uno se reconoce por el repaso que recibió.
    const conRepaso = async (titulo, accion) => (await todos()).find((r) => r.titulo === titulo && r.repasos?.at(-1)?.accion === accion);
    const vigente = await primero();
    await grupo('Sin tocar').locator('.fila').first().getByRole('button', { name: /^Sigue vigente/ }).click();
    await aviso('Sigue vigente');
    const archivar = await hasta(async () => { const t = await primero(); return t !== vigente ? t : null; });
    await grupo('Sin tocar').locator('.fila').first().getByRole('button', { name: /^Archivar/ }).click();
    await aviso('Archivado');
    const [rv, ra] = [await conRepaso(vigente, 'vigente'), await conRepaso(archivar, 'archivado')];
    const quedan = await grupo('Sin tocar').locator('.fila .titulo').allTextContents();
    ok('G-31.3 «Sigue vigente» y «Archivar» los sacan de «Hoy» y quedan registradas',
      quedan.filter((t) => t === vigente).length <= (await todos()).filter((r) => r.titulo === vigente && r.id !== rv?.id).length
      && quedan.filter((t) => t === archivar).length <= (await todos()).filter((r) => r.titulo === archivar && r.id !== ra?.id).length
      && Boolean(rv?.modificado) && Boolean(ra?.archivado) && (await todos()).filter((r) => r.titulo === archivar && r.archivado).length === 1, `${vigente} · ${archivar}`);
    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Hoy en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });

    await pedir('/api/repaso', { id: ra?.id, accion: 'desarchivado' });
    await pedir('/api/eliminar', { ids: [n.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Decisión G31 de prueba').map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-24 · Cambios hechos por fuera', async () => {
    // El navegador no escribe archivos: se le pide al «otro editor» (otro-editor.mjs, lo arranca por-fuera.mjs) con un
    // metacampo, y él reescribe el .md directamente. Pedirlo es una escritura de la aplicación; lo que él hace, no.
    const parchar = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const detalleDe = (id) => page.evaluate(async (i) => (await fetch(`/api/recursos/${i}`)).json(), id);
    const pedirAlOtroEditor = async (id, texto) => {
      await parchar(id, { metacampos: { editar_por_fuera: texto } });
      // Cuando el servidor ya lo leyó: desde ahí corre el plazo de la pantalla.
      return hasta(async () => ((await detalleDe(id)).cuerpo.includes(texto) ? Date.now() : null));
    };
    const n = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Nota G24 de prueba', cuerpo: 'Texto original G24.' });
    await recargar();
    await nodo('Todos').click();
    await buscar('Nota G24 de prueba');
    await page.locator('#lista .fila .abrir', { hasText: /^Nota G24 de prueba/ }).first().click();
    await detalleListo();

    // G-24.1: la lista y el detalle muestran el cambio sin «Recargar datos».
    const leido = await pedirAlOtroEditor(n.id, 'Texto cambiado por fuera G24.');
    const enDetalle = await hasta(async () => ((await page.locator('#detalle .md').first().textContent()).includes('Texto cambiado por fuera G24.') ? Date.now() : null), POR_FUERA);
    const enLista = await hasta(async () => ((await page.locator('#lista .fila', { hasText: 'Nota G24 de prueba' }).first().textContent()).includes('Texto cambiado por fuera G24.') ? Date.now() : null), POR_FUERA);
    ok('G-24.1 un .md editado por fuera se ve en la lista y en el detalle en la próxima consulta (cada 10 s, G-52), sin recargar',
      leido && enDetalle && enLista && Math.max(enDetalle, enLista) - leido < 11000, leido && enDetalle && enLista ? `${Math.max(enDetalle, enLista) - leido} ms` : 'no llegó');

    // G-24.2: con las notas a medio editar, el cambio externo se avisa y lo escrito no se pierde.
    await page.getByRole('button', { name: 'Editar notas' }).click();
    await page.locator('#detalle textarea[aria-label="Notas"]').fill('Lo que escribo en la aplicación G24.');
    await pedirAlOtroEditor(n.id, 'Segundo cambio por fuera G24.');
    const avisoNotas = page.locator('#detalle .por-fuera-aviso:not([hidden])');
    await avisoNotas.waitFor({ timeout: POR_FUERA });
    ok('G-24.2 editando las notas, el cambio externo se avisa sin pisar lo escrito',
      /cambiaron por fuera/.test(await avisoNotas.textContent()) && (await page.locator('#detalle textarea[aria-label="Notas"]').inputValue()) === 'Lo que escribo en la aplicación G24.'
      && (await avisoNotas.locator('.por-fuera-texto').textContent()).includes('Segundo cambio por fuera G24.'));
    await page.getByRole('button', { name: 'Guardar notas' }).click();
    await avisoNotas.waitFor({ timeout: POR_FUERA });
    await page.waitForFunction(() => !document.querySelector('#detalle')?.hasAttribute('aria-busy'));
    ok('G-24.2 «Guardar notas» sobre el cambio externo no lo pisa: sigue el aviso',
      (await detalleDe(n.id)).cuerpo.includes('Segundo cambio por fuera G24.') && (await page.locator('#detalle textarea[aria-label="Notas"]').inputValue()) === 'Lo que escribo en la aplicación G24.');
    await page.getByRole('button', { name: 'Guardar lo mío encima' }).click();
    await aviso('Notas guardadas');
    ok('G-24.2 «Guardar lo mío encima» guarda lo escrito en la aplicación', (await detalleDe(n.id)).cuerpo.trim() === 'Lo que escribo en la aplicación G24.');

    await detalleListo();
    await page.getByRole('button', { name: 'Editar notas' }).click();
    await page.locator('#detalle textarea[aria-label="Notas"]').fill('Esto lo voy a descartar G24.');
    await pedirAlOtroEditor(n.id, 'Tercer cambio por fuera G24.');
    await avisoNotas.waitFor({ timeout: POR_FUERA });
    await page.getByRole('button', { name: 'Descartar lo mío y ver el archivo' }).click();
    await detalleListo();
    await page.locator('#detalle .md', { hasText: 'Tercer cambio por fuera G24.' }).waitFor({ timeout: POR_FUERA });
    ok('G-24.2 «Descartar lo mío» muestra las notas del archivo', (await page.locator('#detalle textarea[aria-label="Notas"]').count()) === 0);

    // Sin notas a medio editar, el detalle simplemente se pone al día.
    await pedirAlOtroEditor(n.id, 'Cuarto cambio por fuera G24.');
    await page.locator('#detalle .md', { hasText: 'Cuarto cambio por fuera G24.' }).waitFor({ timeout: POR_FUERA });
    ok('G-24.1 sin edición en curso el detalle se pone al día solo y sin aviso', (await page.locator('#detalle .por-fuera-aviso:not([hidden])').count()) === 0);
    ok('G-24.3 «Recargar datos» sigue a la vista', await page.getByRole('button', { name: 'Recargar datos' }).isVisible());

    await buscar('');
    await pedir('/api/eliminar', { ids: [n.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Nota G24 de prueba').map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-25 · Temas sugeridos', async () => {
    const n = await pedir('/api/recursos', { tipo: 'link', url: 'https://example.com/g25-contrato', titulo: 'Pruebas de contrato con Pact sin broker G25' });
    await recargar();
    await nodo('Bandeja').click();
    await buscar('Pact sin broker G25');
    await page.locator('#lista .fila .abrir', { hasText: /^Pruebas de contrato con Pact/ }).first().click();
    await detalleListo();
    const caja = page.locator('#detalle .temas-sugeridos');
    await caja.waitFor({ timeout: 4000 });
    // Lo que se ve es lo que calcula la regla con los mismos recursos: el mismo módulo, importado en la página.
    const esperado = await page.evaluate(async (id) => {
      const { temasSugeridos } = await import('/sugerir-tema.js');
      const lista = await (await fetch('/api/recursos')).json();
      const porId = new Map(lista.map((r) => [r.id, r]));
      return temasSugeridos(id, porId).map((s) => ({ titulo: porId.get(s.id).titulo, por: s.palabras.join(', ') }));
    }, n.id);
    const filasSug = caja.locator('.sugerencia');
    const vistos = [];
    for (let i = 0; i < await filasSug.count(); i++) vistos.push({ titulo: (await filasSug.nth(i).locator('button.enlace').textContent()).split(' › ').pop(), motivo: await filasSug.nth(i).locator('.motivo').textContent() });
    ok('G-25.1 un recurso de la Bandeja muestra hasta 3 temas sugeridos, con el porqué', vistos.length >= 1 && vistos.length <= 3 && vistos.length === esperado.length
      && vistos.every((v, i) => v.titulo === esperado[i].titulo && v.motivo.startsWith(`Por: ${esperado[i].por}`)), vistos.map((v) => `${v.titulo} (${v.motivo})`).join(' | '));
    ok('G-25.1 entre las sugerencias está el tema de las pruebas de contrato', vistos.some((v) => /contrato/i.test(v.titulo)));
    ok('G-25.2 sugerir no guarda nada', (await uno(n.id)).padres.length === 0 && (await uno(n.id)).modificado === n.modificado && /Sugerido/.test(await caja.textContent()));
    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Temas sugeridos en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });
    const elegido = esperado.find((e) => /contrato/i.test(e.titulo)) ?? esperado[0];
    await caja.getByRole('button', { name: `Poner en ${elegido.titulo}` }).click();
    await aviso(`Quedó en «${elegido.titulo}»`);
    await detalleListo();
    const temaElegido = (await todos()).find((r) => r.tipo === 'tema' && r.titulo === elegido.titulo);
    ok('G-25.2 al aceptar, el recurso queda en ese tema y deja de sugerir', JSON.stringify((await uno(n.id)).padres) === JSON.stringify([temaElegido.id]) && (await page.locator('#detalle .temas-sugeridos').count()) === 0);

    await buscar('');
    await pedir('/api/eliminar', { ids: [n.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Pruebas de contrato con Pact sin broker G25').map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-26 · Ordenar la Bandeja de a uno', async () => {
    const parcharRecurso = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const progreso = () => page.locator('#lista [data-progreso]').textContent();
    const tituloTarjeta = () => page.locator('#lista .tarjeta-orden h2').textContent();
    const esperarProgreso = (texto) => page.waitForFunction((t) => document.querySelector('#lista [data-progreso]')?.textContent === t, texto, { timeout: 4000 });
    await nodo('Bandeja').click();
    const enBandeja = (await todos()).filter((r) => !r.padres.length && r.tipo !== 'tema' && r.tipo !== 'decision');
    const primero = (await page.locator('#lista .fila .titulo').first().textContent());
    await page.getByRole('button', { name: 'Ordenar de a uno' }).click();
    await page.locator('#lista .tarjeta-orden:not([aria-busy])').waitFor({ timeout: 4000 });
    const n = enBandeja.length;
    ok('G-26.1 «Ordenar de a uno» muestra el primero de la Bandeja con su vista previa y los temas sugeridos',
      (await page.locator('#lista h1').textContent()) === 'Ordenar la Bandeja' && (await progreso()) === `1 de ${n}` && (await tituloTarjeta()) === primero
      && (await page.locator('#lista .tarjeta-orden .md').count()) === 1 && !/Cargando/.test(await page.locator('#lista .tarjeta-orden .md').textContent())
      && ((await page.locator('#lista .temas-sugeridos').count()) === 1 || /No hay temas sugeridos/.test(await page.locator('#lista .acciones-orden').textContent())),
      `${await progreso()} · ${await tituloTarjeta()}`);
    ok('G-26.1 el árbol sigue marcando la Bandeja y el foco está en el recurso', (await page.locator('#arbol .nodo[aria-current="true"] .nombre').textContent()) === 'Bandeja'
      && (await page.evaluate(() => document.activeElement?.id)) === 'orden-titulo');

    // Saltar.
    const saltado = await tituloTarjeta();
    const idSaltado = enBandeja.find((r) => r.titulo === saltado)?.id;
    await page.getByRole('button', { name: 'Saltar' }).click();
    await esperarProgreso(`2 de ${n}`);
    ok('G-26.2 «Saltar» pasa al siguiente sin volver a la lista', (await tituloTarjeta()) !== saltado && (await page.locator('#lista .fila').count()) === 0);

    // Asignar tema con el buscador.
    const aOrdenar = await tituloTarjeta();
    const idOrdenado = enBandeja.find((r) => r.titulo === aOrdenar)?.id;
    await page.locator('#lista .acciones-orden input[placeholder^="Otro tema"]').fill('Tema de cercanía UI');
    await page.locator('#lista .acciones-orden .opciones button', { hasText: /^Tema de cercanía UItema$/ }).click();
    await aviso('quedó en «Tema de cercanía UI»');
    await esperarProgreso(`3 de ${n}`);
    ok('G-26.2 asignar un tema lo guarda y pasa al siguiente', JSON.stringify((await uno(idOrdenado)).padres) === JSON.stringify(['tema-cercania-ui']) && (await tituloTarjeta()) !== aOrdenar);

    // Eliminar.
    const aEliminar = await tituloTarjeta();
    const idEliminado = enBandeja.find((r) => r.titulo === aEliminar)?.id;
    await page.locator('#lista .acciones-orden').getByRole('button', { name: 'Eliminar' }).click();
    await page.locator('#dialogo button[type="submit"]').click();
    await aviso('a la papelera');
    await esperarProgreso(`4 de ${n}`);
    ok('G-26.2 eliminar lo manda a la papelera y pasa al siguiente', !(await uno(idEliminado)) && (await tituloTarjeta()) !== aEliminar);

    // G-53: recargar la página no pierde la ronda.
    const antesDeRecargar = [await tituloTarjeta(), await page.locator('#lista .cuentas-orden').textContent()];
    await page.reload();
    await page.locator('#lista .tarjeta-orden:not([aria-busy])').waitFor({ timeout: 4000 });
    await esperarProgreso(`4 de ${n}`);
    ok('G-53.1 al recargar, la ronda sigue donde iba y con sus cuentas', (await tituloTarjeta()) === antesDeRecargar[0]
      && (await page.locator('#lista .cuentas-orden').textContent()) === antesDeRecargar[1] && (await page.locator('#lista h1').textContent()) === 'Ordenar la Bandeja',
      `${await progreso()} · ${await page.locator('#lista .cuentas-orden').textContent()}`);

    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Ordenar en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });

    // Terminar: el final dice cuántos se ordenaron y cuántos se saltaron.
    await page.getByRole('button', { name: 'Terminar' }).click();
    const fin = page.locator('#lista .fin-orden');
    await fin.waitFor({ timeout: 4000 });
    const esperado = `Se ordenó 1 recurso y se saltó 1. 1 fue a la papelera.${n - 3 > 0 ? ` ${n - 3 === 1 ? 'Quedó 1' : `Quedaron ${n - 3}`} sin ver.` : ''}`;
    ok('G-26.3 al terminar se dice cuántos se ordenaron y cuántos se saltaron', (await fin.locator('p').textContent()) === esperado, await fin.locator('p').textContent());
    await fin.getByRole('button', { name: 'Ordenar el saltado' }).click();
    await esperarProgreso('1 de 1');
    ok('G-26.3 desde el final se puede ordenar lo saltado', (await tituloTarjeta()) === saltado);
    await page.getByRole('button', { name: 'Saltar' }).click();
    await fin.waitFor({ timeout: 4000 });
    ok('G-26.3 al recorrer todo, el final lo dice', /toda la Bandeja/.test(await fin.locator('h2').textContent()) && (await fin.locator('p').textContent()) === 'Se ordenaron 0 recursos y se saltó 1.');
    await fin.getByRole('button', { name: 'Volver a la Bandeja' }).click();
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Bandeja');
    ok('G-26 «Volver a la Bandeja» vuelve a la lista', (await uno(idSaltado)).padres.length === 0);
    await page.reload();
    await filas().first().waitFor();
    ok('G-53.2 después de salir de la ronda, recargar abre la Bandeja', (await page.locator('#lista h1').textContent()) === 'Bandeja');
    // Salir yendo a otra parte del árbol también deja atrás la ronda.
    await page.getByRole('button', { name: 'Ordenar de a uno' }).click();
    await page.locator('#lista .tarjeta-orden:not([aria-busy])').waitFor({ timeout: 4000 });
    await nodo('Todos').click();
    await page.reload();
    await filas().first().waitFor();
    ok('G-53.2 ir a otro nodo en medio de la ronda la deja atrás al recargar', (await page.locator('#lista h1').textContent()) === 'Bandeja');

    // Deja la Bandeja como estaba.
    await parcharRecurso(idOrdenado, { padres: [] });
    await pedir('/api/papelera/restaurar', { archivos: (await enPapelera()).filter((e) => e.titulo === aEliminar).map((e) => e.archivo).slice(-1) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-33 · No perder las notas cuando el servidor las rechaza', async () => {
    const detalleDe = (id) => page.evaluate(async (i) => (await fetch(`/api/recursos/${i}`)).json(), id);
    const n = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Nota G33 de prueba', cuerpo: 'Original G33.' });
    await recargar();
    await nodo('Todos').click();
    await buscar('Nota G33 de prueba');
    await page.locator('#lista .fila .abrir', { hasText: /^Nota G33 de prueba/ }).first().click();
    await detalleListo();
    await page.getByRole('button', { name: 'Editar notas' }).click();
    const cuadro = page.locator('#detalle textarea[aria-label="Notas"]');
    const rechazo = page.locator('#detalle .notas-rechazadas:not([hidden])');

    // Un rechazo real: más de 2 MB.
    await cuadro.evaluate((c) => { c.value = 'x'.repeat(2_100_000); });
    await page.getByRole('button', { name: 'Guardar notas' }).click();
    const dicho = await aviso('No se guardaron las notas');
    await rechazo.waitFor({ timeout: 4000 });
    ok('G-33.1 si el servidor rechaza las notas, el cuadro sigue abierto con lo escrito y se dice por qué',
      dicho && (await cuadro.evaluate((c) => c.value.length)) === 2_100_000 && /2 MB/.test(await rechazo.locator('[data-motivo]').textContent()) && (await detalleDe(n.id)).cuerpo.trim() === 'Original G33.',
      await rechazo.locator('[data-motivo]').textContent());

    // Otras fallas, simuladas en la red: un error del servidor y el servidor detenido.
    await cuadro.fill('Escrito en la aplicación G33.');
    const ruta = `**/api/recursos/${n.id}`;
    await page.route(ruta, (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Falla simulada del disco.' }) }) : r.continue()));
    await page.getByRole('button', { name: 'Guardar notas' }).click();
    await aviso('Falla simulada del disco');
    ok('G-33.1 otro motivo del servidor también se dice y lo escrito no se pierde', /Falla simulada del disco/.test(await rechazo.locator('[data-motivo]').textContent()) && (await cuadro.inputValue()) === 'Escrito en la aplicación G33.');
    await page.unroute(ruta);
    await page.route(ruta, (r) => (r.request().method() === 'PATCH' ? r.abort('connectionrefused') : r.continue()));
    await rechazo.getByRole('button', { name: 'Reintentar' }).click();
    await aviso('no se pudo conectar con el servidor');
    ok('G-33.1 con el servidor detenido se dice que no hubo conexión y lo escrito sigue', (await cuadro.inputValue()) === 'Escrito en la aplicación G33.' && /no se pudo conectar/.test(await rechazo.textContent()));
    await page.unroute(ruta);
    await rechazo.getByRole('button', { name: 'Reintentar' }).click();
    await aviso('Notas guardadas');
    await detalleListo();
    ok('G-33.1 «Reintentar» guarda lo escrito cuando el servidor responde', (await detalleDe(n.id)).cuerpo.trim() === 'Escrito en la aplicación G33.' && (await page.locator('#detalle .notas-rechazadas:not([hidden])').count()) === 0);
    // La petición cortada a propósito deja su error en la consola: no es un error de la aplicación.
    for (let i = errores.length - 1; i >= 0; i--) if (/ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to fetch/.test(errores[i])) errores.splice(i, 1);

    await buscar('');
    await pedir('/api/eliminar', { ids: [n.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Nota G33 de prueba').map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-32 · Restaurar un tema con lo que tenía anidado', async () => {
    const titulo = 'Tema G32 de prueba';
    const tema = await pedir('/api/recursos', { tipo: 'tema', titulo });
    const uno1 = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Hija G32 uno', cuerpo: 'Uno.', padres: [tema.id] });
    const dos = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Hija G32 dos', cuerpo: 'Dos.', padres: [tema.id] });
    await recargar();
    await nodo(titulo).click();
    await page.getByRole('button', { name: 'Eliminar este tema' }).click();
    await page.locator('#dialogo input[value=bandeja]').check();
    await page.locator('#dialogo button[type=submit]').click();
    await aviso('papelera');
    // Mientras está en la papelera, una de las dos se mueve a otro tema.
    await pedir('/api/anidar', { ids: [dos.id], padre: 'tema-cercania-ui' });
    await recargar();

    await nodo('Papelera').click();
    await buscar(titulo);
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle .aviso-papelera').waitFor();
    const contenia = page.locator('#detalle .seccion', { has: page.locator('h2', { hasText: /^Contenía · / }) });
    ok('G-32 la entrada de la papelera dice qué volverá a colgar del tema', (await contenia.locator('h2').textContent()) === 'Contenía · 2'
      && /Hija G32 uno/.test(await contenia.textContent()) && /Hija G32 dos/.test(await contenia.textContent()));
    await page.locator('#detalle').getByRole('button', { name: 'Restaurar' }).click();
    const dicho = await aviso('2 recursos volvieron a colgar de lo restaurado');
    const vuelto = await todos();
    const padresDe = (id) => vuelto.find((r) => r.id === id)?.padres ?? [];
    ok('G-32.1 al restaurar el tema, lo que colgaba de él vuelve a colgar de él', dicho && JSON.stringify(padresDe(uno1.id)) === JSON.stringify([tema.id]) && (await cuentaNodo(titulo)) === 2);
    ok('G-32.2 lo que se movió mientras tanto conserva su tema nuevo y suma el restaurado', JSON.stringify(padresDe(dos.id)) === JSON.stringify(['tema-cercania-ui', tema.id]));

    await buscar('');
    await pedir('/api/eliminar', { ids: [tema.id, uno1.id, dos.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => [titulo, 'Hija G32 uno', 'Hija G32 dos'].includes(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  // Abre un recurso desde «Todos» buscándolo por su título exacto.
  const abrirEnTodos = async (titulo) => {
    await nodo('Todos').click();
    await buscar(titulo);
    await page.locator('#lista .fila .abrir', { has: page.locator('.titulo', { hasText: new RegExp(`^${titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first().click();
    await page.waitForFunction((t) => document.querySelector('#detalle .titulo-edit')?.value === t, titulo, { timeout: 4000 });
    await detalleListo();
  };

  await seccion('G-34 · Lo que salía de una opción eliminada', async () => {
    const crear = (datos) => pedir('/api/recursos', datos);
    const d = await crear({ tipo: 'decision', titulo: 'Decisión G34 de prueba' });
    const o1 = await crear({ tipo: 'opcion', titulo: 'Opción G34 uno', decision: d.id });
    const c1 = await crear({ tipo: 'consecuencia', titulo: 'Consecuencia G34 A', desde: o1.id });
    const c2 = await crear({ tipo: 'consecuencia', titulo: 'Consecuencia G34 B', desde: c1.id });
    const o2 = await crear({ tipo: 'opcion', titulo: 'Opción G34 dos', decision: d.id });
    const c3 = await crear({ tipo: 'consecuencia', titulo: 'Consecuencia G34 C', desde: o2.id });
    await recargar();

    await abrirEnTodos('Opción G34 uno');
    await page.locator('#detalle').getByRole('button', { name: 'Eliminar', exact: true }).click();
    const leyenda = await page.locator('#dialogo fieldset legend').last().textContent();
    const lista = await page.locator('#dialogo fieldset').last().textContent();
    ok('G-34.1 al eliminar una opción con etapas que salen de ella, se pregunta qué pasa con ellas', /Salen de aquí 2 consecuencias/.test(leyenda) && lista.includes('Consecuencia G34 A') && lista.includes('Consecuencia G34 B')
      && await page.locator('#dialogo input[name=siguientes][value=sueltas]').isChecked(), leyenda);
    await page.locator('#dialogo input[name=siguientes][value=papelera]').check();
    await page.locator('#dialogo button[type=submit]').click();
    await aviso('3 recursos enviados a la papelera');
    const tras = await todos();
    ok('G-34.1 «También van a la papelera» se las lleva', ![o1.id, c1.id, c2.id].some((id) => tras.some((r) => r.id === id)));

    await abrirEnTodos('Opción G34 dos');
    await page.locator('#detalle').getByRole('button', { name: 'Eliminar', exact: true }).click();
    ok('G-34.1 con una sola, la pregunta lo dice en singular', /Sale de aquí 1 consecuencia/.test(await page.locator('#dialogo fieldset legend').last().textContent()));
    await page.locator('#dialogo button[type=submit]').click();
    await aviso('1 recurso enviado a la papelera');
    ok('G-34.1 «Quedan sin conectar» las deja en la decisión', (await todos()).some((r) => r.id === c3.id && r.padres.includes(d.id)));

    await buscar('');
    await pedir('/api/eliminar', { ids: [d.id, c3.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G34/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-39 · Métricas desde los metacampos', async () => {
    const parcharRecurso = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const tema = await pedir('/api/recursos', { tipo: 'tema', titulo: 'Iteración G39 de prueba' });
    const tareas = [];
    for (const [n, horas, estado] of [[1, 5, 'hecha'], [2, '3,5', 'pendiente'], [3, 2, 'Hecha']]) {
      const t = await pedir('/api/recursos', { tipo: 'nota', titulo: `Tarea G39 ${n}`, cuerpo: 'x', padres: [tema.id] });
      await parcharRecurso(t.id, { metacampos: { horas, estado } });
      tareas.push(t.id);
    }
    await recargar();
    await nodo('Iteración G39 de prueba').click();
    const texto = await page.locator('#lista [data-metricas]').textContent();
    ok('G-39.1 al abrir la iteración se ve el total de horas y cuántas tareas hay en cada estado', /horas: 10,5 en total \(3 de 3\)/.test(texto) && /estado: hecha 2 · pendiente 1/i.test(texto), texto);
    await pedir('/api/eliminar', { ids: [tema.id, ...tareas], hijos: 'bandeja' });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G39/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-40 · Exportar una decisión', async () => {
    const d = await pedir('/api/recursos', { tipo: 'decision', titulo: 'Decisión G40 de prueba', cuerpo: 'Por qué hay que decidir.' });
    await pedir('/api/recursos', { tipo: 'opcion', titulo: 'Opción G40', decision: d.id });
    await recargar();
    await abrirEnTodos('Decisión G40 de prueba');
    const enlace = page.locator('#detalle [data-exportar]');
    const href = await enlace.getAttribute('href');
    const r = await page.evaluate(async (u) => { const x = await fetch(u); return { estado: x.status, tipo: x.headers.get('content-type'), disp: x.headers.get('content-disposition'), texto: await x.text() }; }, href);
    ok('G-40.1 «Exportar en Markdown» descarga la decisión con sus notas y sus futuros', (await enlace.getAttribute('download')) !== null && r.estado === 200 && /^text\/markdown/.test(r.tipo) && /attachment/.test(r.disp)
      && r.texto.startsWith('# Decisión G40 de prueba\n') && r.texto.includes('Por qué hay que decidir.') && /1\. Opción G40 — \*\*Abierto\*\*/.test(r.texto), r.disp);
    await buscar('');
    const etapas = (await todos()).filter((x) => x.padres.includes(d.id)).map((x) => x.id);
    await pedir('/api/eliminar', { ids: [d.id, ...etapas] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G40/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-27 · Paleta de comandos y atajos', async () => {
    const tituloDialogo = () => page.locator('#dialogo-titulo').textContent();
    const h1 = () => page.locator('#lista h1').textContent();
    await nodo('Todos').click();
    await page.locator('#lista h1').click(); // el foco fuera de cualquier cuadro de texto
    await page.keyboard.press('Control+k');
    await page.locator('#dialogo[open] .paleta-opciones').waitFor({ timeout: 4000 });
    const sinTexto = await page.locator('#dialogo .paleta-opcion').count();
    await page.keyboard.type('ordenar');
    const primera = await page.locator('#dialogo .paleta-opcion[aria-selected="true"]').textContent();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Ordenar la Bandeja', null, { timeout: 4000 });
    ok('G-27.1 Ctrl+K abre la paleta con las acciones, y una acción se elige escribiendo y con Enter', (await tituloDialogo().catch(() => '')) !== 'Ir a… o hacer…' && sinTexto >= 10 && /^Ordenar la Bandeja de a uno/.test(primera), primera);
    const antes = await page.locator('#lista [data-progreso]').textContent();
    await page.keyboard.press('s');
    await page.waitForFunction((a) => document.querySelector('#lista [data-progreso]')?.textContent !== a, antes, { timeout: 4000 });
    await page.keyboard.press('b');
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Bandeja', null, { timeout: 4000 });
    ok('G-27 «s» salta mientras se ordena y «b» vuelve a la Bandeja', true);

    // Un recurso desde la paleta.
    const destino = (await todos()).find((r) => r.titulo === 'Relleno de Bandeja 07');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('Relleno de Bandeja 07');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#detalle .titulo-edit')?.value === 'Relleno de Bandeja 07', null, { timeout: 4000 });
    ok('G-27.1 la paleta también busca recursos y abre el elegido', Boolean(destino));
    // «Nuevo apunte» abre el formulario en su pestaña, después de cerrar la paleta.
    await page.locator('#lista h1').click();
    await page.keyboard.press('Control+k');
    await page.keyboard.type('nuevo apunte');
    await page.keyboard.press('Enter');
    await page.locator('#dialogo[open] .ficha[aria-pressed="true"]', { hasText: /^Apunte$/ }).waitFor({ timeout: 4000 });
    ok('G-27.1 «Nuevo apunte» abre el formulario de un apunte', (await tituloDialogo()) === 'Nuevo recurso');
    await page.keyboard.press('Escape');

    // «?» lista los atajos.
    await page.locator('#lista h1').click();
    await page.keyboard.press('?');
    await page.locator('#dialogo[open] table.atajos').waitFor({ timeout: 4000 });
    const filasAtajos = await page.locator('#dialogo table.atajos tr').count();
    ok('G-27.2 «?» lista los atajos disponibles', (await tituloDialogo()) === 'Atajos de teclado' && filasAtajos >= 10, `${filasAtajos} atajos`);
    await page.keyboard.press('Escape');

    // En un cuadro de texto, las letras son texto. Desde la Bandeja, escribir muestra «Resultados de…».
    await nodo('Bandeja').click();
    await page.locator('#buscar').focus();
    await page.keyboard.press('h');
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Resultados de «h»', null, { timeout: 4000 });
    ok('G-27.3 con el foco en el buscador, «h» se escribe y no lleva a «Hoy»', (await page.inputValue('#buscar')) === 'h' && (await h1()) !== 'Hoy');
    await buscar('');
    await page.locator('#lista h1').click();
    await page.keyboard.press('h');
    await page.waitForFunction(() => document.querySelector('#lista h1')?.textContent === 'Hoy', null, { timeout: 4000 });
    ok('G-27 fuera de un cuadro de texto, «h» lleva a «Hoy»', true);
    await nodo('Bandeja').click();
  });

  await seccion('G-23 · Carpeta de entrada vigilada', async () => {
    // El «otro editor» suelta y quita los archivos (ver otro-editor.mjs): el navegador no escribe en el disco.
    const parcharRecurso = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const mensajero = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Mensajero G23', cuerpo: 'Lleva los pedidos al otro editor.', padres: ['tema-cercania-ui'] });
    await recargar();
    await nodo('Bandeja').click();
    ok('G-23 la Bandeja dice dónde está la carpeta de entrada', /También llega aquí lo que sueltes en la carpeta .*entrada/.test(await page.locator('#lista .pista-entrada').textContent()));
    const pedido = Date.now();
    await parcharRecurso(mensajero.id, { metacampos: { soltar_en_entrada: JSON.stringify([
      { nombre: 'Nota desde la entrada G23.md', texto: 'Llegó por la carpeta de entrada.' },
      { nombre: 'no-admitido-g23.docx', texto: 'PK no soy una imagen ni un PDF' }]) } });
    const fila = page.locator('#lista .fila', { hasText: 'Nota desde la entrada G23' });
    await fila.first().waitFor({ timeout: POR_FUERA });
    const llego = Date.now() - pedido;
    ok('G-23.1 un archivo soltado en la carpeta aparece en la Bandeja sin recargar', /apunte/.test(await fila.first().locator('.tipo').textContent()), `${llego} ms desde el pedido al otro editor`);
    const avisoEntrada = page.locator('#lista .entrada-rechazados');
    await avisoEntrada.waitFor({ timeout: POR_FUERA });
    ok('G-23.3 un tipo no admitido se queda y la interfaz dice por qué', /«no-admitido-g23\.docx»: no es una imagen/.test(await avisoEntrada.textContent()));
    await nodo('Hoy').click();
    ok('G-23.3 «Hoy» también lo avisa', /no-admitido-g23\.docx/.test(await page.locator('#lista .entrada-rechazados').textContent()));
    await parcharRecurso(mensajero.id, { metacampos: { quitar_de_entrada: 'no-admitido-g23.docx' } });
    await page.locator('#lista .entrada-rechazados').waitFor({ state: 'detached', timeout: POR_FUERA });
    ok('G-23.3 al quitar el archivo de la carpeta, el aviso desaparece', true);

    const nueva = (await todos()).find((r) => r.titulo === 'Nota desde la entrada G23');
    await pedir('/api/eliminar', { ids: [mensajero.id, nueva.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G23/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-30 · Enlaces rotos y copia del texto', async () => {
    const parcharRecurso = (id, cuerpo) => page.evaluate(async ([i, c]) => (await fetch(`/api/recursos/${i}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify(c) })).json(), [id, cuerpo]);
    const roto = await pedir('/api/recursos', { tipo: 'link', url: 'https://ejemplo-g30.invalid/ya-no-esta', titulo: 'Link G30 roto' });
    const sano = await pedir('/api/recursos', { tipo: 'link', url: 'https://example.com/', titulo: 'Link G30 example' });
    await recargar();
    await nodo('Todos').click();
    ok('G-30.1 «Revisar enlaces» está en «Todos»', await page.locator('#lista [data-revisar-enlaces]').isVisible());
    // La marca la escribe el «otro editor», como lo haría el script `node enlaces.mjs`: la revisión real consulta internet.
    const hoy = await page.evaluate(() => new Date().toISOString().slice(0, 10));
    await parcharRecurso(roto.id, { metacampos: { poner_campo: JSON.stringify({ enlace_revisado: { fecha: hoy, roto: true, motivo: 'respondió 404' } }) } });
    const ficha = page.locator('#lista .ficha', { hasText: /^No responden · \d+$/ });
    await ficha.waitFor({ timeout: POR_FUERA });
    await ficha.click();
    const fila = page.locator('#lista .fila', { hasText: 'Link G30 roto' });
    ok('G-30.1 los links que no responden se filtran y se marcan en la lista, sin borrarse', (await fila.count()) === 1 && /No responde/.test(await fila.locator('.enlace-roto').textContent())
      && (await todos()).some((r) => r.id === roto.id));
    await fila.locator('.abrir').click();
    await detalleListo();
    const marca = await page.locator('#detalle .enlace-roto-detalle').textContent();
    ok('G-30.1 el detalle dice por qué no responde y la fecha de la revisión', marca.includes('respondió 404') && marca.includes(`revisado el ${hoy}`) && /se conserva/.test(marca), marca);
    await ficha.click(); // quita el filtro

    // La copia del texto (depende de internet, como C-03.1).
    await abrirEnTodos('Link G30 example');
    await page.locator('#detalle').getByRole('button', { name: 'Guardar copia del texto' }).click();
    const copia = page.locator('#detalle details.copia-pagina');
    await copia.waitFor({ timeout: 20000 });
    await copia.locator('summary').click();
    const texto = await copia.locator('.copia-texto').textContent();
    const enDisco = await page.evaluate(async (i) => (await (await fetch(`/api/recursos/${i}`)).json()), sano.id);
    ok('G-30.2 «Guardar copia del texto» guarda el texto de la página aparte de las notas (depende de internet)', /Example Domain/.test(texto) && enDisco.copiaPagina?.texto === texto && enDisco.cuerpo.trim() === '', `${texto.length} caracteres`);
    ok('G-30.2 el botón pasa a «Actualizar la copia»', await page.locator('#detalle').getByRole('button', { name: 'Actualizar la copia' }).isVisible());

    await buscar('');
    await pedir('/api/eliminar', { ids: [roto.id, sano.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G30/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-37 · Sistema de diseño, modo oscuro y tarjetas', async () => {
    const colores = () => page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color]);
    await nodo('Bandeja').click();
    const claro = await colores();
    await page.emulateMedia({ colorScheme: 'dark' });
    const oscuro = await colores();
    ok('G-37.2 con el sistema en modo oscuro la aplicación lo sigue', claro.join() === 'rgb(246, 247, 249),rgb(20, 24, 31)' && oscuro.join() === 'rgb(15, 19, 24),rgb(230, 234, 240)', `${claro.join(' / ')} → ${oscuro.join(' / ')}`);
    await page.emulateMedia({ colorScheme: 'light' });

    // G-54: el tema se elige en «Ajustes» y se mantiene al recargar, sin parpadeo (tema.js lo pone antes de pintar).
    const CLARO = 'rgb(246, 247, 249),rgb(20, 24, 31)';
    const OSCURO = 'rgb(15, 19, 24),rgb(230, 234, 240)';
    await page.locator('#ajustes').click();
    await page.locator('#dialogo[open] [data-tema-opcion]').first().waitFor({ timeout: 4000 });
    ok('G-54.1 «Ajustes» ofrece «Como el sistema», «Claro» y «Oscuro», con «Como el sistema» elegido',
      (await page.locator('#dialogo [data-tema-opcion]').allTextContents()).join('|') === 'Como el sistema|Claro|Oscuro'
      && (await page.locator('#dialogo [data-tema-opcion="sistema"]').getAttribute('aria-pressed')) === 'true');
    // G-51 con la búsqueda apagada (como corre verificar.js): «Ajustes» lo dice y ofrece encenderla. Encendida, en significado.js.
    ok('G-51.1 «Ajustes» dice que la búsqueda por significado está apagada y ofrece encenderla',
      /^Apagada\. Al encenderla usa embeddinggemma/.test(await page.locator('#dialogo [data-estado-significado]').textContent())
      && /Encender la búsqueda por significado/.test(await page.locator('#dialogo [data-cambiar-significado]').textContent()));
    await page.locator('#dialogo [data-tema-opcion="oscuro"]').click();
    ok('G-54.1 «Oscuro» pone el tema oscuro aunque el sistema esté en claro', (await colores()).join() === OSCURO, (await colores()).join(' / '));
    await page.keyboard.press('Escape');
    // Al recargar: el atributo ya está cuando el documento termina de leerse, antes de que corran los módulos.
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__temaAlCargar = document.documentElement.dataset.tema ?? ''; }, { once: true }));
    await page.reload();
    await filas().first().waitFor();
    ok('G-54.2 al recargar sigue oscuro, puesto antes de pintar', (await colores()).join() === OSCURO && (await page.evaluate(() => window.__temaAlCargar)) === 'oscuro');
    const captura = await page.context().newPage();
    await captura.goto('http://127.0.0.1:4188/capturar?url=https%3A%2F%2Fexample.com%2F&titulo=G54');
    const enCaptura = await captura.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await captura.close();
    ok('G-54.2 la ventana del marcador también abre en oscuro', enCaptura === 'rgb(15, 19, 24)', enCaptura);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.locator('#ajustes').click();
    await page.locator('#dialogo [data-tema-opcion="claro"]').click();
    ok('G-54.1 «Claro» pone el tema claro aunque el sistema esté en oscuro', (await colores()).join() === CLARO, (await colores()).join(' / '));
    await page.locator('#dialogo [data-tema-opcion="sistema"]').click();
    ok('G-54.1 «Como el sistema» vuelve a seguirlo', (await colores()).join() === OSCURO && (await page.evaluate(() => localStorage.getItem('telarana.tema'))) === null);
    await page.keyboard.press('Escape');
    await page.emulateMedia({ colorScheme: 'light' });

    const enPagina = await filas().count();
    await page.locator('.filtros .ficha', { hasText: /^Tarjetas$/ }).click();
    await page.locator('#lista .tarjetas .tarjeta').first().waitFor({ timeout: 4000 });
    const tarjetas = await page.locator('#lista .tarjetas .tarjeta').count();
    const conMedio = await page.locator('#lista .tarjeta').evaluateAll((ts) => ts.filter((t) => t.querySelector('.tarjeta-imagen, .tarjeta-marco')).length);
    ok('G-37.3 «Tarjetas» muestra cada recurso de la página con su imagen, su vista previa o sus notas', tarjetas === enPagina && conMedio === tarjetas && (await filas().count()) === 0, `${tarjetas} tarjetas`);
    const conImagen = page.locator('#lista .tarjeta', { has: page.locator('img.tarjeta-imagen') }).first();
    if (await conImagen.count()) {
      await conImagen.locator('img').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => { const i = document.querySelector('#lista img.tarjeta-imagen'); return i && i.complete; });
      ok('G-37.3 una imagen se ve en su tarjeta', (await conImagen.locator('img').evaluate((i) => i.naturalWidth)) > 0);
    }
    const titulo = await page.locator('#lista .tarjeta .abrir').first().textContent();
    await page.locator('#lista .tarjeta .abrir').first().click();
    await page.waitForFunction((t) => document.querySelector('#detalle .titulo-edit')?.value === t, titulo, { timeout: 4000 });
    ok('G-37.3 el título de una tarjeta abre su detalle', true);
    await page.setViewportSize({ width: 420, height: 800 });
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    ok('Tarjetas en 420 px: sin desplazamiento horizontal', ancho[0] <= ancho[1], `${ancho[0]}/${ancho[1]}`);
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.reload();
    await page.locator('#lista .tarjetas .tarjeta').first().waitFor({ timeout: 4000 });
    ok('G-37.3 la vista de tarjetas se recuerda al recargar', true);
    await page.locator('.filtros .ficha', { hasText: /^Lista$/ }).click();
    await filas().first().waitFor();
  });

  await seccion('G-35 · Accesibilidad', async () => {
    // Una decisión con ramas para recorrer el mapa con el teclado.
    const d = await pedir('/api/recursos', { tipo: 'decision', titulo: 'Decisión G35 de prueba' });
    const o1 = await pedir('/api/recursos', { tipo: 'opcion', titulo: 'Opción G35 uno', decision: d.id });
    await pedir('/api/recursos', { tipo: 'consecuencia', titulo: 'Consecuencia G35', desde: o1.id });
    await pedir('/api/recursos', { tipo: 'opcion', titulo: 'Opción G35 dos', decision: d.id });
    await recargar();

    const vistas = [
      ['Bandeja', async () => { await nodo('Bandeja').click(); }],
      ['Bandeja en tarjetas', async () => { await page.locator('.filtros .ficha', { hasText: /^Tarjetas$/ }).click(); await page.locator('#lista .tarjeta').first().waitFor(); }],
      ['detalle', async () => { await page.locator('.filtros .ficha', { hasText: /^Lista$/ }).click(); await filas().first().locator('.abrir').click(); await detalleListo(); }],
      ['Hoy', async () => { await nodo('Hoy').click(); }],
      ['Futuros', async () => { await nodo('Futuros').click(); }],
      ['mapa de una decisión', async () => { await page.locator('#lista .decision-carta', { hasText: 'Decisión G35 de prueba' }).click(); await page.locator('#lista .mapa').waitFor(); }],
      ['Historial', async () => { await nodo('Historial').click(); }],
      ['Papelera', async () => { await nodo('Papelera').click(); }],
      ['paleta', async () => { await nodo('Bandeja').click(); await page.locator('#lista h1').click(); await page.keyboard.press('Control+k'); await page.locator('#dialogo[open] .paleta-opciones').waitFor(); }],
    ];
    const contraste = { light: [], dark: [] }, nombres = [];
    for (const tema of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: tema });
      for (const [nombre, ir] of vistas) {
        await ir();
        contraste[tema].push(...(await auditarContraste(page)).map((x) => `${nombre}: ${x}`));
        if (tema === 'light') nombres.push(...(await auditarNombres(page)).map((x) => `${nombre}: ${x}`));
        if (nombre === 'paleta') await page.keyboard.press('Escape');
      }
    }
    await page.emulateMedia({ colorScheme: 'light' });
    ok('G-35.1 el texto cumple WCAG AA en el tema claro, en 9 pantallas', contraste.light.length === 0, contraste.light.slice(0, 3).join(' | ') || undefined);
    ok('G-35.1 y G-37.2 el texto cumple WCAG AA en el tema oscuro, en 9 pantallas', contraste.dark.length === 0, contraste.dark.slice(0, 3).join(' | ') || undefined);
    ok('G-35.3 cada control tiene nombre, y cada botón de ícono lo lleva en aria-label', nombres.length === 0, nombres.slice(0, 3).join(' | ') || undefined);

    // El foco se ve siempre: se recorre con Tab la Bandeja y el detalle.
    await nodo('Bandeja').click();
    await filas().first().locator('.abrir').click();
    await detalleListo();
    await page.locator('#lista h1').click();
    const sinFoco = await auditarFoco(page, 70);
    ok('G-35.1 el foco se ve en todo lo que lo recibe (70 pasos con Tab)', sinFoco.length === 0, sinFoco.slice(0, 3).join(' | ') || undefined);

    // El mapa de Futuros se recorre entero con el teclado: cada tarjeta y cada botón.
    await nodo('Futuros').click();
    await page.locator('#lista .decision-carta', { hasText: 'Decisión G35 de prueba' }).click();
    await page.locator('#lista .mapa').waitFor();
    const total = await page.evaluate(() => {
      const objetivos = [...document.querySelectorAll('#lista .mapa button')];
      objetivos.forEach((b, i) => { b.dataset.a11y = String(i); });
      return objetivos.length;
    });
    await page.locator('#lista h1').click();
    const alcanzados = new Set();
    for (let i = 0; i < total + 40 && alcanzados.size < total; i++) {
      await page.keyboard.press('Tab');
      const marca = await page.evaluate(() => document.activeElement?.dataset?.a11y ?? null);
      if (marca !== null) alcanzados.add(marca);
    }
    const cartas = await page.locator('#lista .mapa .etapa.carta').count();
    ok('G-35.2 con solo el teclado se llega a cada tarjeta del mapa y a sus botones', total > 0 && alcanzados.size === total, `${alcanzados.size} de ${total} botones (${cartas} tarjetas)`);

    const etapas = (await todos()).filter((x) => x.padres.includes(d.id)).map((x) => x.id);
    await pedir('/api/eliminar', { ids: [d.id, ...etapas] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G35/.test(e.titulo)).map((e) => e.archivo) });
    await recargar();
    await nodo('Bandeja').click();
  });

  await seccion('G-21 · El tipo y las notas no se llaman igual', async () => {
    const apunte = await pedir('/api/recursos', { tipo: 'nota', titulo: 'Apunte G21 de prueba', cuerpo: 'Cuerpo del apunte G21.' });
    await recargar();
    await nodo('Todos').click();
    await buscar('Apunte G21');
    const fila = page.locator('#lista .fila', { hasText: 'Apunte G21 de prueba' });
    await fila.first().waitFor();
    ok('G-21.1 la lista llama «apunte» al tipo nota', (await fila.first().locator('.tipo').textContent()).trim() === 'apunte');
    await fila.first().locator('.abrir').click();
    await detalleListo();
    const det = await page.locator('#detalle').textContent();
    ok('G-21.1 el detalle dice «apunte» y el cuerpo sigue en «Notas»', /apunte/.test(det) && (await page.locator('#detalle .seccion h2', { hasText: /^Notas$/ }).count()) === 1);
    await buscar('mensaje');
    const mensajes = await hasta(async () => { const tipos = await page.locator('#lista .fila .tipo').allTextContents(); return tipos.length && tipos; });
    ok('G-21.1 el buscador encuentra por el nombre en pantalla («mensaje» trae los textos de Teams)', Boolean(mensajes) && mensajes.includes('mensaje'), mensajes ? mensajes.length + ' filas' : 'ninguna');
    await abrirNuevo('Apunte');
    const pestanas = await page.locator('#dialogo [aria-label="Tipo de recurso"] button').allTextContents();
    ok('G-21.1 «Nuevo recurso» ofrece «Apunte», no «Nota»', pestanas.includes('Apunte') && !pestanas.includes('Nota'), pestanas.join(' · '));
    await page.keyboard.press('Escape');
    const archivo = (await todos()).filter((x) => x.id === apunte.id).map((x) => x.tipo)[0];
    ok('G-21.2 el archivo conserva el tipo interno «nota»', archivo === 'nota');
    await pedir('/api/eliminar', { ids: [apunte.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => /G21/.test(e.titulo)).map((e) => e.archivo) });
    await buscar('');
    await recargar();
  });

  await seccion('G-22 · Marcador del navegador', async () => {
    await nodo('Bandeja').click();
    await page.locator('#lista .pista-marcador button').click();
    const marcador = page.locator('#dialogo a.marcador');
    await marcador.waitFor();
    const codigo = await marcador.getAttribute('href');
    ok('G-22 la Bandeja ofrece el marcador para arrastrarlo a favoritos', codigo.startsWith('javascript:') && codigo.includes('http://127.0.0.1:4188/capturar'));
    await marcador.click();
    ok('G-22 pulsarlo dentro de la aplicación no hace nada y lo explica', await aviso('Arrástralo a la barra de favoritos'));
    await page.keyboard.press('Escape');

    // De punta a punta: el marcador pulsado en una página ajena abre la ventana, y nada se guarda hasta «Guardar».
    const ajena = await page.context().newPage();
    const cuantosAntes = (await todos()).length;
    await ajena.goto('https://example.com/?g22=1');
    const [ventana] = await Promise.all([ajena.waitForEvent('popup'), ajena.evaluate(codigo.slice('javascript:'.length))]);
    await ventana.locator('#captura form').waitFor();
    const enVentana = await ventana.locator('#captura').textContent();
    ok('G-22.1 el marcador abre la ventana de la aplicación con el título y la dirección de la página (depende de internet)',
      enVentana.includes('https://example.com/?g22=1') && (await ventana.locator('#captura input[type=text]').inputValue()) === 'Example Domain', enVentana.slice(0, 80));
    ok('G-22.3 abrir la ventana no guarda nada', (await todos()).length === cuantosAntes);
    await ventana.getByRole('button', { name: 'Guardar', exact: true }).click();
    await ventana.locator('.captura-hecho').waitFor();
    const guardado = await hasta(async () => (await todos()).find((r) => r.url === 'https://example.com/?g22=1' && r.titulo === 'Example Domain' && !r.padres.length));
    ok('G-22.1 «Guardar» crea el link en la Bandeja y la ventana lo confirma', Boolean(guardado) && /quedó en la Bandeja/.test(await ventana.locator('.captura-hecho').textContent()));
    const cerrada = await hasta(async () => ventana.isClosed());
    ok('G-22.1 la ventana se cierra sola después de confirmar', Boolean(cerrada));
    await ajena.close();
    await nodo('Bandeja').click();
    ok('G-22.1 la Bandeja lo muestra sin recargar', Boolean(await hasta(async () => (await titulosVisibles()).includes('Example Domain'))));

    // Una dirección repetida: lo dice y lleva al que ya existe.
    const otra = await page.context().newPage();
    await otra.goto(`http://127.0.0.1:4188/capturar?url=${encodeURIComponent('https://EXAMPLE.com/?g22=1')}&titulo=Repetida`);
    const repetida = otra.locator('#captura .nota-form');
    await repetida.waitFor();
    const irAlExistente = await repetida.locator('a').getAttribute('href');
    ok('G-22.2 si la dirección ya existe, la ventana lo dice y ofrece abrir el existente', /ya está guardada como «Example Domain»/.test(await repetida.textContent()) && irAlExistente === `/?abrir=${guardado?.id}`);
    ok('G-22.2 guardar de todos modos sigue disponible', await otra.getByRole('button', { name: 'Guardar de todos modos' }).isVisible());
    await otra.goto(`http://127.0.0.1:4188${irAlExistente}`);
    await otra.locator('#detalle .titulo-edit').waitFor();
    ok('G-22.2 «Abrir el que ya existe» abre la aplicación con ese recurso en el detalle', (await otra.locator('#detalle .titulo-edit').inputValue()) === 'Example Domain' && !otra.url().includes('abrir='));
    await otra.goto('http://127.0.0.1:4188/capturar?url=file%3A%2F%2F%2FC%3A%2Fsecreto.txt');
    ok('G-22 una dirección que no es http(s) no se ofrece para guardar', /Solo se guardan páginas http o https/.test(await otra.locator('#captura [role=alert]').textContent()) && !(await otra.locator('#captura form').count()));
    await otra.close();

    await pedir('/api/eliminar', { ids: [guardado.id] });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).filter((e) => e.titulo === 'Example Domain' && e.url === 'https://example.com/?g22=1').map((e) => e.archivo) });
    await recargar();
  });

  await seccion('G-28 · Plantillas de cuerpo', async () => {
    await nodo('Bandeja').click();
    await abrirNuevo('Apunte');
    const plantilla = page.locator('#dialogo select[aria-label="Plantilla"]');
    const crearEjemplo = page.locator('#dialogo').getByRole('button', { name: /Crear las de ejemplo/ });
    const habia = !(await crearEjemplo.count());
    if (!habia) {
      ok('G-28 sin plantillas, el selector está apagado y se ofrece crear las de ejemplo', await plantilla.isDisabled());
      await crearEjemplo.click();
      ok('G-28.2 las de ejemplo se crean como apuntes del tema «Plantillas»', await aviso('Plantillas creadas'));
    }
    const opciones = await plantilla.locator('option').allTextContents();
    ok('G-28.1 el selector ofrece las plantillas', ['ADR', 'Historia', 'Retrospectiva', 'Tarea'].every((t) => opciones.includes(t)), opciones.join(' · '));
    const cuadro = page.locator('#dialogo textarea').first();
    await plantilla.selectOption({ label: 'ADR' });
    await hasta(async () => (await cuadro.inputValue()).includes('## Contexto'));
    const conAdr = await cuadro.inputValue();
    ok('G-28.1 elegir «ADR» deja Contexto, Decisión y Consecuencias en el contenido', ['## Contexto', '## Decisión', '## Consecuencias'].every((x) => conAdr.includes(x)));
    await plantilla.selectOption({ label: 'Historia' });
    await hasta(async () => (await cuadro.inputValue()).includes('Criterios de aceptación'));
    ok('G-28.1 cambiar de plantilla sin haber escrito la reemplaza', !(await cuadro.inputValue()).includes('## Contexto'));
    await cuadro.fill('Lo escrito a mano G28.');
    await plantilla.selectOption({ label: 'Tarea' });
    await hasta(async () => (await cuadro.inputValue()).includes('Hecha cuando'));
    ok('G-28.1 con algo escrito, la plantilla va debajo y no lo pisa', (await cuadro.inputValue()).startsWith('Lo escrito a mano G28.'));
    await page.fill('#dialogo input[type=text]', 'Apunte G28 de prueba');
    await page.locator('#dialogo').getByRole('button', { name: 'Guardar apunte' }).click();
    await aviso('Apunte guardado');
    const creado = (await todos()).find((r) => r.titulo === 'Apunte G28 de prueba');
    ok('G-28.1 el apunte se guarda con el texto de la plantilla y no cuelga de «Plantillas»', Boolean(creado) && !creado.padres.length);

    // La plantilla se edita como cualquier apunte, y lo nuevo sale del texto actual.
    const tema = (await todos()).find((r) => r.tipo === 'tema' && r.titulo === 'Plantillas');
    const adr = (await todos()).find((r) => r.titulo === 'ADR' && r.padres.includes(tema.id));
    await page.evaluate(async ([id]) => fetch(`/api/recursos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telarana': '1' }, body: JSON.stringify({ cuerpo: '## Contexto\n\n## Alternativas G28\n' }) }), [adr.id]);
    await abrirNuevo('Apunte');
    await plantilla.selectOption({ label: 'ADR' });
    ok('G-28.2 la plantilla editada en la aplicación es la que se usa', Boolean(await hasta(async () => (await cuadro.inputValue()).includes('## Alternativas G28'))));
    await page.keyboard.press('Escape');

    const borrar = [creado.id, ...(habia ? [] : [tema.id, ...(await todos()).filter((r) => r.padres.includes(tema.id)).map((r) => r.id)])];
    const yaEnPapelera = new Set((await enPapelera()).map((e) => e.archivo));
    await pedir('/api/eliminar', { ids: borrar });
    await pedir('/api/papelera/borrar', { archivos: (await enPapelera()).map((e) => e.archivo).filter((a) => !yaEnPapelera.has(a)) });
    await recargar();
  });

  await seccion('G-41 · Búsqueda por significado apagada', async () => {
    // Este servidor arranca sin TELARANA_SEMANTICA: la búsqueda por significado está apagada y nada de ella se ve.
    // Encendida se comprueba aparte, con significado.js (ver LEEME.md).
    const info = await page.evaluate(async () => (await fetch('/api/semantica')).json());
    await nodo('Todos').click();
    await buscar('tdd');
    await filas().first().waitFor();
    ok('G-41.2 apagada, el servidor lo dice y la búsqueda no muestra «Por significado»', info.activa === false && (await page.locator('#lista [data-significado]').count()) === 0
      && (await page.locator('#lista .ficha', { hasText: 'Por significado' }).count()) === 0);
    await buscar('');
  });

  await seccion('Ventana angosta', async () => {
    await page.setViewportSize({ width: 420, height: 800 });
    await nodo('Todos').click();
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle .titulo-edit').waitFor();
    const ancho = await page.evaluate(() => [document.scrollingElement.scrollWidth, window.innerWidth]);
    await abrirNuevo();
    const dlg = await page.locator('#dialogo').boundingBox();
    ok('Ventana de 420 px: sin desplazamiento horizontal y el diálogo cabe', ancho[0] <= ancho[1] && dlg.x >= 0 && dlg.x + dlg.width <= 420, `página ${ancho[0]}/${ancho[1]} · diálogo ${Math.round(dlg.width)} px`);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1366, height: 900 });
  });

  await seccion('Aspecto', async () => {
    await nodo('Bandeja').click();
    await filas().first().locator('.abrir').click();
    await page.locator('#detalle .titulo-edit').waitFor();
    await page.getByRole('button', { name: 'Recargar datos' }).click();
    await aviso('Datos recargados');
    ok('No aparece el texto «null» en pantalla', !/null/.test(await page.evaluate(() => document.body.innerText)));
    const fuera = await page.evaluate(() => { const limite = document.querySelector('#arbol').getBoundingClientRect().right - 12; return [...document.querySelectorAll('#arbol .cuenta')].filter((c) => c.getBoundingClientRect().right > limite + 1).length; });
    ok('Las cantidades del árbol no se salen de su columna', fuera === 0, `${fuera} fuera`);
  });
  const html = await page.evaluate(() => document.querySelectorAll('#lista script, #detalle script, #lista iframe').length);
  ok('Ningún texto de un recurso terminó como HTML ejecutable', html === 0);
  ok('Sin errores en la consola del navegador', errores.filter((e) => !/40[0-9]|41[35]/.test(e)).length === 0, errores.filter((e) => !/40[0-9]|41[35]/.test(e)).slice(0, 3).join(' | ') || undefined);
  return R.join('\n');
}
