// Pruebas del intérprete de Markdown y de las incrustaciones (bloque D, ADR 0011).

import test from 'node:test';
import assert from 'node:assert/strict';
import { leerIncrustacion, escribirIncrustacion, escribirMencion, enLinea, bloquesDe, incrustacionesDe, mencionesDe, extraerParte, candidatosDe, marcarBloque, crearResolutor, textoPlano } from '../web/markdown.js';
import { arrancar, ejemplo, md } from './ayuda.mjs';
import { vectorDe } from './interfaz/ollama-de-prueba.mjs';

async function con(recursos, fn) {
  const s = await arrancar(recursos);
  try { await fn(s); } finally { await s.terminar(); }
}

const NOTA = ['# Guía', '', 'Primer párrafo', 'en dos líneas.', '', '## Instalar', '', '- uno', '- dos', '', 'Texto de instalar. ^abc123', '', '## Usar', '', 'Texto de usar.'].join('\n');

// ---------- D-A a D-D · Referencias ----------

test('una incrustación lleva el id y el título como alias (D-01)', () => {
  const ref = leerIncrustacion('teams-1700000000001-1|Guía del modelo C4');
  assert.equal(ref.destino, 'teams-1700000000001-1');
  assert.equal(ref.alias, 'Guía del modelo C4');
  assert.equal(escribirIncrustacion({ id: 'r1', titulo: 'Guía | del [modelo] C4' }), '![[r1|Guía del modelo C4]]');
  assert.equal(escribirIncrustacion({ id: 'r1', titulo: 'Guía', seccion: 'Instalar' }), '![[r1#Instalar|Guía]]');
  assert.equal(escribirIncrustacion({ id: 'r1', titulo: 'Guía', bloque: 'abc123' }), '![[r1#^abc123|Guía]]');
  assert.equal(escribirIncrustacion({ id: 'r1', titulo: '2024' }), '![[r1]]', 'un título que parece una medida no se usa de alias');
});

test('se leen sección, bloque, medida de imagen y página y alto de PDF (D-B, D-C, D-D)', () => {
  assert.equal(leerIncrustacion('r1#Instalar|Guía').seccion, 'Instalar');
  assert.equal(leerIncrustacion('r1#^abc123|Guía').bloque, 'abc123');
  assert.deepEqual((({ ancho, alto, alias }) => ({ ancho, alto, alias }))(leerIncrustacion('r4|Foto|300')), { ancho: 300, alto: null, alias: 'Foto' });
  assert.deepEqual((({ ancho, alto }) => ({ ancho, alto }))(leerIncrustacion('aaaa.png|300x200')), { ancho: 300, alto: 200 });
  const pdf = leerIncrustacion('r9#page=3&height=400|Informe');
  assert.deepEqual([pdf.pagina, pdf.altoPdf, pdf.seccion, pdf.alias], [3, 400, null, 'Informe']);
});

// ---------- Markdown ----------

test('el texto en línea reconoce negrita, cursiva, código, links e incrustaciones', () => {
  const piezas = enLinea('Hola **mundo** y *todos*, mira `x_y` en [el sitio](https://example.org/a) o https://example.com/b. ![[r1|Guía]]');
  assert.deepEqual(piezas.map((p) => p.t), ['texto', 'negrita', 'texto', 'cursiva', 'texto', 'codigo', 'texto', 'link', 'texto', 'link', 'texto', 'incrustacion']);
  assert.equal(piezas[9].url, 'https://example.com/b', 'el punto final no es parte de la dirección');
  assert.equal(piezas[11].ref.destino, 'r1');
});

test('lo que no es http(s) nunca se convierte en enlace', () => {
  const piezas = enLinea('[pulsa](javascript:alert(1)) y ![x](data:text/html,hola) y nombre_de_variable_larga');
  assert.ok(piezas.every((p) => p.t === 'texto'));
  assert.equal(enLinea('<script>alert(1)</script>')[0].t, 'texto');
});

test('los bloques separan títulos, párrafos, listas, citas, código y reglas', () => {
  const bloques = bloquesDe(['# Título', 'Párrafo uno', 'sigue', '', '1. a', '2. b', '   continúa', '', '> cita', '> más', '', '```', '# no es título', '![[r1]]', '```', '---', '#etiqueta sin espacio'].join('\n'));
  assert.deepEqual(bloques.map((b) => b.tipo), ['titulo', 'parrafo', 'lista', 'cita', 'codigo', 'regla', 'parrafo']);
  assert.equal(bloques[1].texto, 'Párrafo uno\nsigue');
  assert.equal(bloques[2].ordenada, true);
  assert.equal(bloques[2].items[1].texto, 'b\ncontinúa');
  assert.equal(bloques[3].bloques[0].texto, 'cita\nmás');
  assert.equal(bloques[4].texto, '# no es título\n![[r1]]');
});

test('las incrustaciones dentro de código no cuentan', () => {
  assert.deepEqual(incrustacionesDe('Ver ![[r1|Uno]] y `![[r2]]`\n\n```\n![[r3]]\n```\n\n- ![[r4#Parte]]').map((r) => r.destino), ['r1', 'r4']);
  assert.deepEqual(incrustacionesDe('Sin nada'), []);
});

// ---------- D-B · Secciones y bloques ----------

test('una sección llega hasta el siguiente título de igual o mayor nivel', () => {
  assert.equal(extraerParte(NOTA, { seccion: 'instalar' }), '## Instalar\n\n- uno\n- dos\n\nTexto de instalar. ^abc123');
  assert.ok(extraerParte(NOTA, { seccion: 'Guía' }).endsWith('Texto de usar.'));
  assert.equal(extraerParte(NOTA, { seccion: 'No existe' }), null);
});

test('un bloque se encuentra por su id y el id no es parte del texto', () => {
  assert.equal(extraerParte(NOTA, { bloque: 'abc123' }), 'Texto de instalar. ^abc123');
  assert.equal(extraerParte(NOTA, { bloque: 'zzz' }), null);
  const bloque = bloquesDe(NOTA).find((b) => b.id === 'abc123');
  assert.equal(bloque.texto, 'Texto de instalar.');
  const conIdAparte = bloquesDe('- uno\n- dos\n\n^lista1\n\nOtro');
  assert.deepEqual(conIdAparte.map((b) => [b.tipo, b.id ?? null]), [['lista', 'lista1'], ['parrafo', null]]);
});

test('el autocompletado ofrece secciones y bloques, y marcar un bloque le pone id una sola vez', () => {
  const { secciones, bloques } = candidatosDe(NOTA);
  assert.deepEqual(secciones, ['Guía', 'Instalar', 'Usar']);
  assert.deepEqual(bloques.map((b) => [b.texto, b.id]), [['Primer párrafo en dos líneas.', null], ['uno · dos', null], ['Texto de instalar.', 'abc123'], ['Texto de usar.', null]]);
  const marcado = marcarBloque(NOTA, bloques[0].crudo, 'nuevo1');
  assert.equal(marcado.id, 'nuevo1');
  assert.ok(marcado.texto.includes('en dos líneas. ^nuevo1\n'));
  assert.equal(extraerParte(marcado.texto, { bloque: 'nuevo1' }), 'Primer párrafo\nen dos líneas. ^nuevo1');
  assert.deepEqual(marcarBloque(NOTA, bloques[2].crudo, 'otro'), { texto: NOTA, id: 'abc123' }, 'un bloque que ya tiene id lo conserva');
  assert.equal(marcarBloque(NOTA, 'Texto que no está', 'x'), null);
});

// ---------- D-01 y D-F · A qué apunta un destino ----------

test('un destino se resuelve por id, por nombre de archivo o por título único', () => {
  const resolver = crearResolutor([
    { id: 'r1', titulo: 'Guía del modelo C4' }, { id: 'r4', titulo: 'Imagen', archivo: 'imagenes/aaaa.png' },
    { id: 'r5', titulo: 'Repetido' }, { id: 'r6', titulo: 'repetido' }, { id: 'r7', titulo: 'Trampa', archivo: '../secreto.txt' },
  ]);
  assert.deepEqual(resolver('r1'), { id: 'r1' });
  assert.deepEqual(resolver('aaaa.png'), { archivo: 'imagenes/aaaa.png' });
  assert.deepEqual(resolver('guia del modelo c4'), { id: 'r1' });
  assert.deepEqual(resolver('Repetido'), { ambiguo: 2 });
  assert.equal(resolver('no-existe'), null);
  assert.equal(resolver('secreto.txt'), null, 'un campo «archivo» manipulado no se resuelve');
});

// ---------- Servidor ----------

const conNotas = () => ({
  ...ejemplo(),
  'guia (5).md': md({ id: 'n1', tipo: 'nota', titulo: 'Guía', padres: [], metacampos: {} }, NOTA),
  'resumen (6).md': md({ id: 'n2', tipo: 'nota', titulo: 'Resumen', padres: [], metacampos: {} }, 'Ver ![[n1#Instalar|Guía]] y ![[r4|Imagen|300]] y ![[n1|Guía]].'),
});

test('GET /api/recursos dice qué incrusta cada recurso (D-G)', () => con(conNotas(), async (s) => {
  const { datos } = await s.pedir('/api/recursos');
  const r = new Map(datos.map((x) => [x.id, x]));
  assert.deepEqual(r.get('n2').incrusta, ['n1', 'r4']);
  assert.deepEqual(r.get('r4').incrusta, ['aaaa.png']);
  assert.deepEqual(r.get('r1').incrusta, []);
  assert.equal(r.get('n2').extracto, 'Ver «Guía › Instalar» y «Imagen del 2026-11-04» y «Guía».', 'el extracto nombra lo incrustado con su título actual, sin su contenido');
}));

test('el texto plano quita las marcas de Markdown y deja el contenido', () => {
  assert.equal(textoPlano(NOTA), 'Guía Primer párrafo en dos líneas. Instalar uno dos Texto de instalar. Usar Texto de usar.');
  assert.equal(textoPlano('> Una **cita** con [un link](https://x.org) y `código`.\n\n1. *uno*\n2. _dos_'), 'Una cita con un link y código. uno dos');
  assert.equal(textoPlano('```js\nconst a = 1;\n```'), 'const a = 1;');
  assert.equal(textoPlano('Ver ![[n1|Guía]] aquí.'), 'Ver «Guía» aquí.', 'lo incrustado se nombra, no se copia');
  assert.equal(textoPlano('Ver ![[n1|Viejo]] aquí.', (d) => (d === 'n1' ? 'Nuevo' : null)), 'Ver «Nuevo» aquí.', 'manda el título actual sobre el alias escrito');
  assert.equal(textoPlano('Ver ![[n1#^abc]] aquí.'), 'Ver aquí.', 'sin título ni alias no deja texto');
  assert.equal(textoPlano('Línea que empieza por - pero no es lista'), 'Línea que empieza por - pero no es lista');
});

test('el extracto de la lista viene sin marcas de Markdown', () => con({ ...ejemplo(), 'guia (5).md': md({ id: 'n1', tipo: 'nota', titulo: 'Guía', padres: [], metacampos: {} }, NOTA) }, async (s) => {
  const { datos } = await s.pedir('/api/recursos');
  assert.equal(datos.find((x) => x.id === 'n1').extracto, 'Guía Primer párrafo en dos líneas. Instalar uno dos Texto de instalar. Usar Texto de usar.');
}));

test('el detalle dice dónde está el archivo en la carpeta de datos abierta, no siempre en datos/', () => con(conNotas(), async (s) => {
  const { datos } = await s.pedir('/api/recursos/n1');
  assert.ok(datos.ruta.endsWith('/recursos/guia (5).md'), datos.ruta);
  assert.ok(!datos.ruta.startsWith('datos/'), 'las pruebas usan una carpeta temporal, fuera del proyecto: la ruta es absoluta');
  const cambiado = await s.pedir('/api/recursos/n1', { metodo: 'PATCH', cuerpo: { titulo: 'Guía 2' } });
  assert.equal(cambiado.datos.ruta, datos.ruta);
}));

test('POST /api/recursos/:id/bloque agrega el id al origen una sola vez (D-B)', () => con(conNotas(), async (s) => {
  const texto = 'Primer párrafo\nen dos líneas.';
  const uno = await s.pedir('/api/recursos/n1/bloque', { metodo: 'POST', cuerpo: { texto } });
  assert.equal(uno.estado, 200);
  assert.match(uno.datos.bloque, /^[0-9a-f]{6}$/);
  const archivo = await s.leer('guia (5).md');
  assert.ok(archivo.includes(`en dos líneas. ^${uno.datos.bloque}\n`));
  const dos = await s.pedir('/api/recursos/n1/bloque', { metodo: 'POST', cuerpo: { texto: `${texto} ^${uno.datos.bloque}` } });
  assert.equal(dos.datos.bloque, uno.datos.bloque);
  assert.equal(await s.leer('guia (5).md'), archivo, 'pedirlo otra vez no reescribe el archivo');
  const previo = await s.pedir('/api/recursos/n1/bloque', { metodo: 'POST', cuerpo: { texto: 'Texto de instalar. ^abc123' } });
  assert.equal(previo.datos.bloque, 'abc123');
}));

test('POST /api/recursos/:id/bloque rechaza lo que no existe y exige la cabecera', () => con(conNotas(), async (s) => {
  const antes = await s.leer('guia (5).md');
  assert.equal((await s.pedir('/api/recursos/n1/bloque', { metodo: 'POST', cuerpo: { texto: 'Esto no está' } })).estado, 409);
  assert.equal((await s.pedir('/api/recursos/nadie/bloque', { metodo: 'POST', cuerpo: { texto: 'x' } })).estado, 404);
  assert.equal((await s.pedir('/api/recursos/n1/bloque', { metodo: 'POST', cuerpo: {} })).estado, 400);
  assert.equal((await s.pedir('/api/recursos/n1/bloque', { metodo: 'POST', cuerpo: { texto: 'Texto de usar.' }, cabeceras: { 'X-Telarana': '0' } })).estado, 403);
  assert.equal(await s.leer('guia (5).md'), antes);
}));

test('un PDF se puede enmarcar solo desde la propia aplicación (D-D)', () => con(conNotas(), async (s) => {
  const { cabeceras } = await s.pedir('/');
  assert.match(cabeceras.get('content-security-policy'), /frame-ancestors 'self'/);
}));

// ---------- G-16 · Links simples [[...]] ----------

test('[[id|Título]] es una mención: un link al recurso, distinto de una incrustación (G-16.1)', () => {
  const piezas = enLinea('Ver [[r1|Guía]] y ![[r2|Otra]] y [texto](https://example.org/a).');
  assert.deepEqual(piezas.map((p) => p.t), ['texto', 'mencion', 'texto', 'incrustacion', 'texto', 'link', 'texto']);
  assert.equal(piezas[1].ref.destino, 'r1');
  assert.equal(piezas[1].ref.alias, 'Guía');
  assert.equal(piezas[1].crudo, '[[r1|Guía]]');
  assert.deepEqual(mencionesDe('Ver [[r1|Guía]] y ![[r2|Otra]]').map((r) => r.destino), ['r1']);
  assert.deepEqual(incrustacionesDe('Ver [[r1|Guía]] y ![[r2|Otra]]').map((r) => r.destino), ['r2'], 'una mención no es una incrustación');
});

test('las menciones se encuentran en listas, citas y títulos, pero no dentro de código (G-16.3)', () => {
  const texto = ['# Sobre [[r1]]', '', '- uno [[r2|Dos]]', '', '> cita [[r3]]', '', '`[[r4]]`', '', '```', '[[r5]]', '```'].join('\n');
  assert.deepEqual(mencionesDe(texto).map((r) => r.destino), ['r1', 'r2', 'r3']);
});

test('escribirMencion limpia el alias y el extracto muestra el título actual del destino (G-16)', () => {
  assert.equal(escribirMencion({ id: 'r1', titulo: 'Guía | del [modelo] C4' }), '[[r1|Guía del modelo C4]]');
  assert.equal(escribirMencion({ id: 'r1' }), '[[r1]]');
  assert.equal(textoPlano('Ver [[r1|Título viejo]] mañana.', (d) => (d === 'r1' ? 'Título nuevo' : null)), 'Ver Título nuevo mañana.');
  assert.equal(textoPlano('Ver [[r9|Sin destino]].'), 'Ver Sin destino.');
});

test('el servidor lista a quién menciona cada recurso (G-16.3)', async () => {
  await con({
    ...ejemplo(),
    'nota.md': md({ id: 'n1', tipo: 'nota', titulo: 'Nota con links', padres: [], metacampos: {} }, 'Leer [[r1|Guía]], [[r1]] otra vez y ![[r3|Texto]].'),
  }, async (s) => {
    const { datos } = await s.pedir('/api/recursos');
    const nota = datos.find((r) => r.id === 'n1');
    assert.deepEqual(nota.menciona, ['r1'], 'sin repetir y sin contar la incrustación');
    assert.deepEqual(nota.incrusta, ['r3']);
    assert.match(nota.extracto, /Leer Guía del modelo C4, Guía del modelo C4 otra vez/);
  });
});

// ---------- G-57 · Tablas ----------

const TABLA = ['| Paso | **Quién** | Costo |', '|:---|:---:|---:|', '| `a|b` | x \\| y | [[r1|Guía]] |', '| [sitio](https://example.org/t) | ![[n1#Instalar|Guía]] | 3 |'].join('\n');

test('una tabla con fila de guiones es un bloque tabla, con el texto en línea en las celdas (G-57.1)', () => {
  const [b, ...resto] = bloquesDe(`Antes\n\n${TABLA}\n\nDespués`).slice(1);
  assert.equal(b.tipo, 'tabla');
  assert.deepEqual(b.titulos, ['Paso', '**Quién**', 'Costo']);
  assert.equal(b.filas.length, 2);
  assert.deepEqual([b.desde, b.hasta, b.crudo], [2, 6, TABLA]);
  assert.deepEqual(resto.map((x) => x.tipo), ['parrafo']);
  assert.deepEqual(enLinea(b.titulos[1]).map((p) => p.t), ['negrita']);
  assert.deepEqual(enLinea(b.filas[1][0]).map((p) => p.t), ['link']);
  assert.deepEqual(mencionesDe(TABLA).map((r) => r.destino), ['r1'], 'una mención en una celda cuenta');
  assert.deepEqual(incrustacionesDe(TABLA).map((r) => r.destino), ['n1'], 'una incrustación en una celda cuenta');
});

test('la fila de guiones alinea cada columna (G-57.2)', () => {
  assert.deepEqual(bloquesDe(TABLA)[0].alineacion, ['izquierda', 'centro', 'derecha']);
  assert.deepEqual(bloquesDe('a | b\n--- | ---\n1 | 2')[0].alineacion, [null, null], 'sin barras en los bordes también es tabla');
});

test('\\| es una barra del texto y una barra dentro de código no separa (G-57.3)', () => {
  const [fila] = bloquesDe(TABLA)[0].filas;
  assert.deepEqual(fila, ['`a|b`', 'x | y', '[[r1|Guía]]']);
  assert.deepEqual(enLinea(fila[0]), [{ t: 'codigo', v: 'a|b' }]);
  assert.deepEqual(bloquesDe('| a | b |\n|---|---|\n| | 2 |')[0].filas, [['', '2']], 'una celda vacía sigue siendo una columna');
  assert.deepEqual(bloquesDe('| a | b |\n|---|---|\n| [[r1\\|Guía]] | 2 |')[0].filas, [['[[r1|Guía]]', '2']], 'el alias escrito al estilo Obsidian, con \\|, también sirve');
});

test('una tabla mal formada se ve como texto y el resto de la nota no cambia (G-57.4)', () => {
  const sinGuiones = '# T\n\n| a | b |\n| 1 | 2 |\n\nFin.';
  assert.deepEqual(bloquesDe(sinGuiones).map((b) => b.tipo), ['titulo', 'parrafo', 'parrafo']);
  assert.equal(bloquesDe(sinGuiones)[1].texto, '| a | b |\n| 1 | 2 |');
  const otraCantidad = '| a | b |\n|---|---|\n| 1 | 2 | 3 |\n\nFin.';
  assert.deepEqual(bloquesDe(otraCantidad).map((b) => b.tipo), ['parrafo', 'parrafo']);
  assert.deepEqual(bloquesDe('| a | b |\n|---|---|---|\n| 1 | 2 |').map((b) => b.tipo), ['parrafo'], 'los guiones con otra cantidad de columnas');
  assert.deepEqual(bloquesDe('a | b\n---').map((b) => b.tipo), ['parrafo', 'regla'], 'una regla bajo un texto con barra no es tabla');
  assert.deepEqual(bloquesDe('Texto suelto.\n| a | b |\n|---|---|\n| 1 | 2 |\nSigue.').map((b) => b.tipo), ['parrafo', 'tabla', 'parrafo'], 'una tabla corta el párrafo de arriba y termina en la línea sin barras');
});

test('una tabla se incrusta como sección o como bloque, con su id (G-57.5)', () => {
  const nota = `# Uno\n\n${TABLA}\n\n# Dos\n\nOtro.`;
  assert.equal(extraerParte(nota, { seccion: 'Uno' }), `# Uno\n\n${TABLA}`);
  assert.equal(bloquesDe(extraerParte(nota, { seccion: 'Uno' }))[1].tipo, 'tabla');
  const ofrecida = candidatosDe(nota).bloques.find((b) => b.crudo === TABLA);
  assert.equal(ofrecida?.texto, 'Tabla: Paso · **Quién** · Costo', 'el autocompletado ofrece la tabla como bloque');
  const marcado = marcarBloque(nota, TABLA, 'abc123');
  const parte = extraerParte(marcado.texto, { bloque: 'abc123' });
  assert.equal(parte, `${TABLA} ^abc123`);
  const [b] = bloquesDe(parte);
  assert.deepEqual([b.tipo, b.id, b.filas.at(-1).at(-1)], ['tabla', 'abc123', '3'], 'el id no queda en la última celda');
  assert.equal(marcarBloque(marcado.texto, parte, 'otro').id, 'abc123', 'ya tenía id');
  const conIdAbajo = bloquesDe(`${TABLA}\n^xyz`);
  assert.deepEqual([conIdAbajo.length, conIdAbajo[0].tipo, conIdAbajo[0].id], [1, 'tabla', 'xyz'], 'un ^id en su línea nombra la tabla de arriba');
});

test('el texto plano de una tabla lee las celdas, sin las barras (G-57.6)', () => {
  assert.equal(textoPlano(TABLA), 'Paso Quién Costo a|b x | y Guía sitio «Guía › Instalar» 3');
  assert.equal(textoPlano('| a | b |\n|---|---|\n| 1 | 2 |'), 'a b 1 2');
});

test('el extracto de la lista lee las celdas de una tabla, y una mención en una celda cuenta (G-57.6)', () => con({ ...ejemplo(), 'tabla.md': md({ id: 'n1', tipo: 'nota', titulo: 'Con tabla', padres: [], metacampos: {} }, 'Costos:\n\n| Ítem | Valor |\n|---|---:|\n| **Uno** | [[r1|Guía]] |') }, async (s) => {
  const { datos } = await s.pedir('/api/recursos');
  const nota = datos.find((x) => x.id === 'n1');
  assert.match(nota.extracto, /^Costos: Ítem Valor Uno \S/);
  assert.ok(!nota.extracto.includes('|'), nota.extracto);
  assert.deepEqual(nota.menciona, ['r1'], 'una mención dentro de una celda cuenta como relación');
}));

test('la búsqueda por significado recibe el texto de las celdas, sin barras (G-57.6)', async () => {
  const pedidos = [];
  const pedir = async (url, opciones) => {
    const cuerpo = JSON.parse(opciones.body);
    pedidos.push(cuerpo);
    return { ok: true, status: 200, json: async () => ({ model: cuerpo.model, embeddings: cuerpo.input.map(vectorDe) }) };
  };
  const nota = md({ id: 'p1', tipo: 'nota', titulo: 'Precios', padres: [], metacampos: {} }, '| Fruta | Precio |\n|:---|---:|\n| Mango | 3 |\n| Pera | 2 |');
  const s = await arrancar({ 'precios.md': nota }, { semantica: { pedir, cada: 30 } });
  try {
    const fin = Date.now() + 5000;
    let doc;
    while (!doc && Date.now() < fin) {
      doc = pedidos.flatMap((p) => p.input ?? []).find((t) => t.startsWith('title: Precios'));
      if (!doc) await new Promise((r) => setTimeout(r, 25));
    }
    assert.ok(doc, 'el recurso se calcula');
    assert.match(doc, /Fruta Precio Mango 3 Pera 2/);
    const texto = doc.slice(doc.indexOf(' | text: ') + 9); // el «|» de antes es el prefijo del modelo
    assert.ok(!texto.includes('|') && !texto.includes('--'), doc);
  } finally { await s.terminar(); }
});

test('una tabla con solo títulos se puede marcar como bloque y sigue siendo tabla (G-57.5)', () => {
  const sola = '| a | b |\n|---|---|';
  assert.deepEqual(bloquesDe(sola).map((b) => [b.tipo, b.filas.length]), [['tabla', 0]]);
  const marcado = marcarBloque(`Antes.\n\n${sola}\n\nDespués.`, sola, 'yy');
  const [b] = bloquesDe(extraerParte(marcado.texto, { bloque: 'yy' }));
  assert.deepEqual([b.tipo, b.id, b.alineacion.length, b.filas.length], ['tabla', 'yy', 2, 0]);
});

test('una tabla mal formada de cualquier forma deja igual el resto de la nota (G-57.4)', () => {
  const casos = [
    '| a | b |\n| 1 | 2 |', // sin fila de guiones
    '| a | b |\n|---|\n| 1 | 2 |', // los guiones con otra cantidad de columnas
    '| a | b |\n|---|---|\n| 1 |', // una fila de datos con menos
    '| a | b |\n|---|---|\n| 1 | 2 | 3 |', // y con más
    '| a | b |\n|-x-|---|\n| 1 | 2 |', // la fila de guiones no es de guiones
  ];
  for (const mala of casos) {
    const bloques = bloquesDe(`# Título\n\nAntes.\n\n${mala}\n\n- uno\n- dos\n\nDespués.`);
    assert.deepEqual(bloques.map((b) => b.tipo), ['titulo', 'parrafo', 'parrafo', 'lista', 'parrafo'], mala);
    assert.equal(bloques[2].texto, mala, 'el texto queda tal como está escrito');
  }
});

test('una tabla dentro de código sigue siendo código, y el HTML de una celda entra como texto (G-57.8)', () => {
  assert.deepEqual(bloquesDe('```\n| a | b |\n|---|---|\n| 1 | 2 |\n```').map((b) => b.tipo), ['codigo']);
  const [t] = bloquesDe('| <b>x</b> | <script>alert(1)</script> |\n| - | - |');
  assert.deepEqual(t.titulos.flatMap((c) => enLinea(c).map((p) => p.t)), ['texto', 'texto']);
  assert.deepEqual(bloquesDe('# A | B\n---|---\n1 | 2').map((b) => b.tipo), ['titulo', 'parrafo'], 'un título con barras no es tabla');
});
