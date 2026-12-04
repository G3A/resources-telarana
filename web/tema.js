// G-54 · El tema elegido en «Ajustes» se pone antes de pintar nada, así no parpadea el otro. Es un script clásico, no un
// módulo: los módulos esperan a que termine de leerse la página. Sin elección (o con «Como el sistema») no pone nada y
// manda prefers-color-scheme, como desde G-37.
(function () {
  try {
    var t = localStorage.getItem('telarana.tema');
    if (t === 'claro' || t === 'oscuro') document.documentElement.dataset.tema = t;
  } catch (e) { /* sin almacenamiento: como el sistema */ }
})();
