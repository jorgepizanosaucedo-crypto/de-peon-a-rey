// Progreso: meta semanal, logros, tablero y apoyo.
const BOARD_THEMES = [
  ['violeta', 'Violeta', '#d6e8c8', '#8a6fb4'],
  ['madera', 'Madera', '#efd9b4', '#b58863'],
  ['verde', 'Torneo', '#eeeed2', '#769656'],
  ['azul', 'Hielo', '#dee3e6', '#8ca2ad'],
  ['coral', 'Coral', '#f3e2d4', '#c97b63'],
];
function applyBoardTheme() {
  const t = S.settings.board;
  document.documentElement.dataset.board =
    BOARD_THEMES.some(x => x[0] === t) && t !== 'violeta' ? t : '';
}

// Parte baja de Progreso: meta, logros, tema del tablero, vista y Pase de apoyo.
function progressExtras(root) {
  const W = weekState();
  const r = 40,
    c = 2 * Math.PI * r,
    k = Math.min(1, W.n / W.goal);
  const ring = svgN(
    'svg',
    { class: 'wk-ring', viewBox: '0 0 100 100', 'aria-hidden': 'true' },
    svgEl('circle', { cx: 50, cy: 50, r, class: 'pl-ring-bg' }),
    svgEl('circle', {
      cx: 50,
      cy: 50,
      r,
      class: 'pl-ring-fg',
      'stroke-dasharray': c,
      'stroke-dashoffset': c * (1 - k),
      style: `--c:${c}`,
    }),
  );
  const seg = h(
    'div',
    { class: 'seg', role: 'group', 'aria-label': 'Meta de la semana' },
    WEEK_GOALS.map(g =>
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': W.goal === g ? 'true' : 'false',
          onclick: () => {
            W.goal = g;
            W.hit = W.n >= g;
            save();
            Sound.play('select');
            renderProgress();
          },
        },
        String(g),
      ),
    ),
  );
  root.append(
    h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Tu semana'),
    h(
      'div',
      { class: 'card wk-card' + (W.hit ? ' hit' : '') },
      h(
        'div',
        { class: 'wk-ring-box' },
        ring,
        h('div', { class: 'wk-n' }, h('b', null, String(W.n)), h('small', null, 'de ' + W.goal)),
      ),
      h(
        'div',
        null,
        h(
          'strong',
          null,
          W.hit ? '¡Meta cumplida!' : `Te faltan ${Math.max(0, W.goal - W.n)} puzzles`,
        ),
        h(
          'p',
          { class: 'muted', style: { margin: '2px 0 10px', fontSize: '14px' } },
          'Puzzles resueltos de lunes a domingo. Elige tu meta:',
        ),
        seg,
      ),
    ),
  );
  const cutAch = root.children.length;
  root.append(...achSection());
  const cutBoard = root.children.length;
  // tablero
  const sw = h('div', { class: 'bt-row', role: 'radiogroup', 'aria-label': 'Colores del tablero' });
  const cur = S.settings.board || 'violeta';
  for (const [id, name, lt, dk] of BOARD_THEMES)
    sw.append(
      h(
        'button',
        {
          type: 'button',
          role: 'radio',
          class: 'bt' + (cur === id ? ' on' : ''),
          'aria-checked': cur === id ? 'true' : 'false',
          'aria-label': name,
          onclick: () => {
            S.settings.board = id;
            save();
            applyBoardTheme();
            Sound.play('move');
            renderProgress();
          },
        },
        h('span', {
          class: 'bt-sw',
          style: {
            background: `conic-gradient(${dk} 25%, ${lt} 0 50%, ${dk} 0 75%, ${lt} 0) 0 0 / 50% 50%`,
          },
        }),
        h('small', null, name),
      ),
    );
  root.append(
    h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Tu tablero'),
    h(
      'div',
      { class: 'card' },
      sw,
      h(
        'p',
        { class: 'muted', style: { fontSize: '13px', margin: '10px 0 0' } },
        'También puedes jugar con el teclado: Tab hasta el tablero, flechas para moverte y Enter para tomar y soltar.',
      ),
    ),
    h('div', { class: 'card', style: { marginTop: '12px' } }, vistaControls(false)),
  );
  // apoyo
  root.append(
    h(
      'div',
      { class: 'card sp-mini' + (hasPlus() ? ' on' : ''), style: { marginTop: '22px' } },
      icon('i-crown', 'sp-mini-ic'),
      h(
        'div',
        null,
        h('strong', null, hasPlus() ? 'Tienes el Pase de apoyo' : 'Pase de apoyo'),
        h(
          'div',
          { class: 'muted', style: { fontSize: '14px' } },
          hasPlus()
            ? 'Vidas sin límite. ¡Gracias por apoyar!'
            : 'Vidas sin límite y apoyas a que la app siga gratis.',
        ),
      ),
      h(
        'button',
        { class: 'btn small brass', onclick: () => openSupport() },
        hasPlus() ? 'Ver' : 'Conocer',
      ),
    ),
  );
  return [cutAch, cutBoard];
}
