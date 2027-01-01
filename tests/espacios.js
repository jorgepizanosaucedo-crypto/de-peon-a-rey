// Revisión de espacios: la corre tests/e2e.py en cada pantalla y tamaño. Devuelve lo que está encimado, pegado, cortado o fuera
// de la pantalla. El marco del tablero mide 7 px por fuera de su caja, así que junto a él se pide más aire.
(() => {
  const out = [],
    W = document.documentElement.clientWidth,
    box = e => e.getBoundingClientRect(),
    css = e => getComputedStyle(e);
  const name = e =>
    (e.id ? '#' + e.id : '') +
    '.' +
    String(e.className).trim().split(/\s+/).slice(0, 2).join('.') +
    ' «' +
    (e.textContent || '').trim().slice(0, 16) +
    '»';
  if (document.documentElement.scrollWidth > W + 1) out.push('se desborda a lo ancho');
  const lined = e => parseFloat(css(e).borderTopWidth) > 0 || e.matches('.board-wrap');
  const pick =
    'button, .btn, .card, input, .board-wrap, .speech, .seg, .pl-clock, .notice, .world-banner, .ls-prog, .rep-prog, .vis-bar, h2, h3';
  for (const root of document.querySelectorAll('main .view:not([hidden]), .modal')) {
    const els = [...root.querySelectorAll(pick)].filter(e => {
      const r = box(e),
        c = css(e);
      return (
        r.width > 4 &&
        r.height > 4 &&
        +c.opacity > 0.05 &&
        c.visibility !== 'hidden' &&
        c.position !== 'absolute' &&
        !e.closest('.board, svg, .movelist, .az-coach, .mi-list, .mv-list, .fichero, .cols-dg')
      );
    });
    els.forEach((a, i) => {
      const A = box(a);
      if (A.right > W + 1 || A.left < -1) out.push('fuera de la pantalla: ' + name(a));
      for (const b of els.slice(i + 1)) {
        if (
          a.contains(b) ||
          b.contains(a) ||
          (a.closest('.seg') && a.closest('.seg') === b.closest('.seg'))
        )
          continue;
        const B = box(b),
          x = Math.min(A.right, B.right) - Math.max(A.left, B.left),
          y = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (x > 3 && y > 3) out.push('encimados: ' + name(a) + ' y ' + name(b));
        else if (
          x > 8 &&
          y <= 3 &&
          y > (a.matches('.board-wrap') || b.matches('.board-wrap') ? -10.5 : -5) &&
          lined(a) &&
          lined(b)
        )
          out.push('pegados: ' + name(a) + ' y ' + name(b) + ' ' + (-y).toFixed(1));
      }
    });
  }
  return [...new Set(out)];
})();
