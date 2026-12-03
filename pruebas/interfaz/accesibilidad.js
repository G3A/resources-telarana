// Auditoría de accesibilidad en el navegador (G-35). La usa verificar.js; también se puede correr sola con
// playwright-cli sobre una copia (ver LEEME.md). Cada función recibe la página de Playwright y devuelve una lista de
// fallas (vacía si todo cumple).

// Contraste WCAG AA de cada texto visible contra su fondo efectivo: 4,5:1, o 3:1 si es grande (24 px, o 18,66 px en
// negrita). No cuenta lo que WCAG exime: controles deshabilitados y lo atenuado a propósito (opacidad menor que 1).
export const auditarContraste = (page) => page.evaluate(() => {
  const rgb = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const lineal = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ({ r, g, b }) => 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
  const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const fondoDe = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; } return rgb(getComputedStyle(document.documentElement).backgroundColor) ?? { r: 255, g: 255, b: 255 }; };
  const opacidad = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const fallas = [], vistos = new Set();
  const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (recorrido.nextNode()) {
    const el = recorrido.currentNode.parentElement;
    if (!recorrido.currentNode.textContent.trim() || !el || vistos.has(el)) continue;
    vistos.add(el);
    if (el.closest('svg, [hidden], dialog:not([open]), option, script, style') || !el.getClientRects().length) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || el.closest(':disabled') || opacidad(el) < 1) continue;
    const tam = parseFloat(st.fontSize), negrita = parseInt(st.fontWeight, 10) >= 700;
    const minimo = tam >= 24 || (negrita && tam >= 18.66) ? 3 : 4.5;
    const c = contraste(rgb(st.color), fondoDe(el));
    if (c < minimo) fallas.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''} «${recorrido.currentNode.textContent.trim().slice(0, 30)}» ${c.toFixed(2)}`);
  }
  return [...new Set(fallas)];
});

// Cada control visible tiene nombre; un botón que solo muestra un ícono (sin letras ni números) lo lleva en aria-label.
export const auditarNombres = (page) => page.evaluate(() => [...document.querySelectorAll('button, a[href], [role="button"], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])')]
  .filter((e) => e.getClientRects().length && !e.closest('[hidden], dialog:not([open])'))
  .filter((e) => {
    const etiquetas = e.labels ? [...e.labels].map((l) => l.textContent).join(' ') : '';
    const nombre = (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby'))?.textContent || etiquetas || e.textContent || e.getAttribute('title') || e.getAttribute('placeholder') || e.getAttribute('alt') || '').trim();
    const soloIcono = e.tagName === 'BUTTON' && e.textContent.trim() && !/[\p{L}\p{N}]/u.test(e.textContent);
    return !nombre || (soloIcono && !e.getAttribute('aria-label'));
  })
  .map((e) => e.outerHTML.replace(/\s+/g, ' ').slice(0, 90)));

// Recorre con Tab hasta «veces» elementos y devuelve los que reciben el foco sin que se vea (sin contorno ni sombra).
export async function auditarFoco(page, veces = 40) {
  const fallas = [];
  for (let i = 0; i < veces; i++) {
    await page.keyboard.press('Tab');
    const mal = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const st = getComputedStyle(e);
      const contorno = st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0;
      const sombra = st.boxShadow && st.boxShadow !== 'none';
      const svg = e instanceof SVGElement; // los nodos de la telaraña marcan el foco con el trazo del círculo
      return contorno || sombra || svg ? null : e.outerHTML.replace(/\s+/g, ' ').slice(0, 90);
    });
    if (mal) fallas.push(mal);
  }
  return [...new Set(fallas)];
}
