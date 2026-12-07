// Prepara la verificación de la interfaz sin tocar datos/: copia los datos a una carpeta temporal,
// crea los archivos de prueba y deja listo el script para playwright-cli.
// Uso: node pruebas/interfaz/preparar.mjs   → imprime los tres comandos que siguen.

import { cp, mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crearDiario } from '../../operaciones.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const base = await mkdtemp(path.join(os.tmpdir(), 'telarana-interfaz-'));
const datos = path.join(base, 'datos');
await cp(path.join(RAIZ, 'datos'), datos, { recursive: true });

const png = (b64) => Buffer.from(b64, 'base64');
await writeFile(path.join(base, 'punto.png'), png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));
await writeFile(path.join(base, 'Informe de prueba.pdf'), '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
await writeFile(path.join(base, 'falso.png'), 'no soy una imagen');
// G-55.4: los respaldos automáticos del servidor apuntan a un archivo, no a una carpeta. La copia del arranque falla, la
// interfaz lo avisa y la aplicación sigue funcionando. Así, además, la verificación nunca escribe en respaldos/.
const respaldosQueFallan = path.join(base, 'respaldos-no-es-carpeta');
await writeFile(respaldosQueFallan, 'Telaraña no puede crear respaldos aquí dentro: así se prueba el aviso de G-55.4.\n');

// Dos archivos «creados por fuera» después de arrancar el servidor: uno con dirección rara y otro con id repetido.
const recurso = (campos) => `---\n${Object.entries(campos).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n`;
const porFuera = {
  'raro-ui.md': recurso({ id: 'raro-ui', tipo: 'link', titulo: 'Direccion rara UI', url: 'javascript:alert(1)', padres: [], metacampos: {} }),
  'repetido-ui.md': recurso({ id: 'raro-ui', tipo: 'texto', titulo: 'Id repetido', padres: [], metacampos: {} }),
};
// La paginación y la selección en lote se prueban en la Bandeja, que con el uso queda casi vacía: se llena la copia.
for (let i = 1; i <= 15; i++) {
  const n = String(i).padStart(2, '0');
  await writeFile(path.join(datos, 'recursos', `relleno-bandeja-${n}.md`),
    recurso({ id: `relleno-bandeja-${n}`, tipo: 'texto', titulo: `Relleno de Bandeja ${n}`, padres: [], metacampos: {}, creado: `2026-01-01T00:00:${n}.000Z` }) + `Nota de relleno ${n} para la verificación.\n`);
}
// B-01 necesita un tema con recursos clasificados «por cercanía», y C-08.3 una imagen en la papelera. Con el uso, los datos
// reales pueden no tener ninguno de los dos (la revisión los resolvió y la papelera se vacía): se agregan a la copia.
await writeFile(path.join(datos, 'recursos', 'tema-cercania-ui.md'),
  recurso({ id: 'tema-cercania-ui', tipo: 'tema', titulo: 'Tema de cercanía UI', padres: [], metacampos: {}, creado: '2026-01-02T00:00:00.000Z' }));
for (const n of ['1', '2']) {
  await writeFile(path.join(datos, 'recursos', `cercania-ui-${n}.md`),
    recurso({ id: `cercania-ui-${n}`, tipo: 'link', titulo: `Link por cercanía UI ${n}`, url: `https://example.com/cercania-${n}`, padres: ['tema-cercania-ui'], metacampos: {}, clasificado_por: 'cercania', creado: `2026-01-02T00:00:0${n}.000Z` }));
}
await writeFile(path.join(datos, 'recursos', 'palabras-ui.md'),
  recurso({ id: 'palabras-ui', tipo: 'link', titulo: 'Link por palabras UI', url: 'https://example.com/palabras', padres: ['tema-cercania-ui'], metacampos: {}, clasificado_por: 'palabras', creado: '2026-01-02T00:00:03.000Z' }));
await mkdir(path.join(datos, '_papelera', 'imagenes'), { recursive: true });
await writeFile(path.join(datos, '_papelera', 'imagenes', 'papelera-ui.png'), png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));
await writeFile(path.join(datos, '_papelera', 'Imagen en la papelera UI.md'),
  recurso({ id: 'imagen-papelera-ui', tipo: 'imagen', titulo: 'Imagen en la papelera UI', archivo: 'imagenes/papelera-ui.png', padres: [], metacampos: {} }));

// G-05.2: una operación a medias, como si el servidor se hubiera cortado mientras movía «Relleno de Bandeja 01». Al
// arrancar sobre la copia, el servidor la revierte (el relleno vuelve a la Bandeja) y la interfaz lo avisa.
const relleno = path.join(datos, 'recursos', 'relleno-bandeja-01.md');
const original = await readFile(relleno, 'utf8');
await crearDiario(datos).iniciar({ tipo: 'mover', descripcion: 'Mover «Relleno de Bandeja 01» a «Tema de cercanía UI»' }, [{ escribir: 'recursos/relleno-bandeja-01.md' }]);
await writeFile(relleno, original.replace('padres: []', 'padres: ["tema-cercania-ui"]'));

// por-fuera.mjs crea esos dos archivos y se queda abierto como «otro editor» para G-24 (ver otro-editor.mjs).
const crearPorFuera = path.join(base, 'por-fuera.mjs');
await writeFile(crearPorFuera, [
  "import { writeFileSync } from 'node:fs';",
  `import { vigilar } from ${JSON.stringify(pathToFileURL(path.join(AQUI, 'otro-editor.mjs')).href)};`,
  `for (const [n, t] of Object.entries(${JSON.stringify(porFuera)})) writeFileSync(${JSON.stringify(path.join(datos, 'recursos') + path.sep)} + n, t);`,
  `await vigilar({ datos: ${JSON.stringify(datos)}, url: 'http://127.0.0.1:4188' });`,
  '',
].join('\n'));

// playwright-cli corre verificar.js como una sola función, sin importar módulos: la auditoría de accesibilidad (G-35)
// se copia dentro, donde está la marca.
const auditoria = (await readFile(path.join(AQUI, 'accesibilidad.js'), 'utf8')).replace(/^export /gm, '');
const guion = (await readFile(path.join(AQUI, 'verificar.js'), 'utf8')).replace('RUTA_DE_LOS_ARCHIVOS_DE_PRUEBA', base.replaceAll('\\', '/'))
  .replace('/* AUDITORIA_DE_ACCESIBILIDAD */', () => auditoria);
await writeFile(path.join(base, 'verificar.js'), guion);

console.log(`Copia de datos en ${datos}\n`);
console.log('1) En una terminal (PowerShell), arranca el servidor sobre la copia:');
console.log(`   $env:TELARANA_DATOS="${datos}"; $env:TELARANA_PUERTO="4188"; $env:TELARANA_RESPALDOS="${respaldosQueFallan}"; node servidor.mjs\n`);
console.log('2) En otra, con el servidor ya arriba, crea los archivos «por fuera». Queda abierta como «otro editor» (G-24)');
console.log('   y se cierra sola al detener el servidor:');
console.log(`   node "${crearPorFuera}"\n`);
console.log('3) En una tercera, corre la verificación:');
console.log(`   cd "${base}"; playwright-cli open --browser=msedge about:blank; playwright-cli --raw run-code --filename=verificar.js; playwright-cli close\n`);
console.log('Cada línea del resultado empieza por OK, FALLA o ERROR. La copia se puede borrar al terminar.');
