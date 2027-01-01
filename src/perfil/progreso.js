// Progreso.
function renderProgress() {
  renderChips();
  const root = $('#view-progress');
  root.textContent = '';
  root.append(
    h(
      'div',
      { class: 'play-head prog-head' },
      h(
        'button',
        { class: 'icon-btn', 'aria-label': 'Volver a Inicio', onclick: () => setTab('home') },
        icon('i-back'),
      ),
      h('h2', null, 'Tu progreso'),
    ),
    accountCard(),
  );
  {
    const k = rankShown(),
      rp = rankProgress();
    root.append(
      h(
        'div',
        { class: 'card rank-card' },
        h('div', { class: 'piece' }, miniPiece(RANKS[k].p, 'big-pc')),
        h(
          'div',
          { style: { minWidth: 0 } },
          h('div', { class: 'section-title', style: { margin: 0 } }, 'Tu rango'),
          h('h3', null, RANKS[k].name),
          h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: rp.pct + '%' } })),
          h(
            'div',
            { class: 'muted', style: { fontSize: '14px', marginTop: '6px' } },
            rp.next ? `Para ascender a ${rp.next.name}:` : 'Llegaste al rango más alto.',
          ),
        ),
        rp.next
          ? h(
              'ul',
              { class: 'req-list' },
              rp.items.map(x =>
                h(
                  'li',
                  { class: x.ok ? 'ok' : '' },
                  h('span', { class: 'req-mark', 'aria-hidden': 'true' }, x.ok ? '✓' : ''),
                  h('span', null, x.label),
                  h('span', { class: 'mono req-have' }, x.have),
                ),
              ),
            )
          : null,
        h(
          'div',
          { class: 'rank-foot' },
          ladder(k),
          h(
            'span',
            { class: 'muted' },
            'Tu rango nunca baja. Rey pide 1500 de rating y todos los niveles con 3 estrellas.',
          ),
        ),
      ),
    );
  }
  root.append(schoolProgressCard());
  root.append(
    h(
      'div',
      { class: 'kpi' },
      h(
        'div',
        { class: 'card' },
        h('div', { class: 'v' }, String(Math.round(S.rating))),
        h('div', { class: 'l' }, 'Rating táctico estimado'),
      ),
      h(
        'div',
        { class: 'card' },
        h('div', { class: 'v' }, String(S.solved)),
        h('div', { class: 'l' }, 'Puzzles resueltos'),
      ),
      h(
        'div',
        { class: 'card' },
        h(
          'div',
          { class: 'v', style: { display: 'flex', alignItems: 'center', gap: '4px' } },
          icon('i-flame'),
          String(streakDays()),
        ),
        h('div', { class: 'l' }, 'Días seguidos'),
      ),
    ),
  );
  $('.kpi svg', root) &&
    Object.assign($('.kpi svg', root).style, {
      width: '22px',
      height: '22px',
      color: 'var(--w-mate2)',
    });
  const cutB = root.children.length;
  // modo infinito
  {
    const I = S.inf;
    root.append(
      h(
        'div',
        { class: 'card inf-prog' },
        infinitySvg('inf-svg'),
        h(
          'div',
          { style: { minWidth: 0 } },
          h('div', { class: 'section-title', style: { margin: 0 } }, 'Modo infinito'),
          I.runs
            ? h(
                'div',
                null,
                h('strong', null, `Récord: ${I.best} puzzle${I.best === 1 ? '' : 's'}`),
                I.best ? ` (nivel ${I.bestLv})` : '',
              )
            : h('div', null, 'Todavía no lo juegas.'),
          I.runs
            ? h(
                'div',
                { class: 'muted', style: { fontSize: '14px' } },
                `Mejor racha: ${I.bestRun}. ${I.runs} partida${I.runs === 1 ? '' : 's'}, ${I.total} resueltos.`,
              )
            : null,
        ),
        schoolGated()
          ? null
          : h('button', { class: 'btn small', onclick: () => startInfinite() }, 'Jugar'),
      ),
    );
  }

  // evolución
  const hist = S.ratingHist.slice(-60);
  const card = h(
    'div',
    { class: 'card', style: { marginTop: '12px' } },
    h('div', { class: 'section-title' }, 'Evolución del rating táctico'),
  );
  if (hist.length >= 2) card.append(sparkline(hist.map(x => x[1])));
  else
    card.append(h('div', { class: 'muted' }, 'Termina un par de niveles y aquí verás tu curva.'));
  card.append(
    h(
      'div',
      { class: 'muted', style: { fontSize: '13px', marginTop: '6px' } },
      'Se calcula como en el ajedrez: sube más al resolver puzzles difíciles. Es una estimación de tu fuerza en táctica, no tu elo oficial.',
    ),
  );
  root.append(card);

  // temas
  const themes = Object.entries(S.themeStats).filter(([, v]) => v[1] > 0);
  root.append(
    h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Precisión por tema'),
  );
  if (!themes.length)
    root.append(h('div', { class: 'notice' }, 'Todavía no hay datos. Juega algunos niveles.'));
  else {
    const weakest = themes
      .filter(([, v]) => v[1] >= 5)
      .sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0];
    const box = h('div', { class: 'card bars' });
    for (const [t, v] of themes.sort((a, b) => b[1][1] - a[1][1])) {
      const pct = Math.round((100 * v[0]) / v[1]);
      box.append(
        h(
          'div',
          { class: 'bar-row' },
          h('span', null, THEME_ES[t] || t),
          h(
            'div',
            { class: 'track' },
            h('div', {
              class: 'fill',
              style: {
                width: pct + '%',
                background: pct >= 75 ? 'var(--good)' : pct >= 50 ? 'var(--warn)' : 'var(--bad)',
              },
            }),
          ),
          h('span', { class: 'pct' }, pct + '% · ' + v[1]),
        ),
      );
    }
    root.append(box);
    if (weakest) {
      const wk = {
        defense: 'defense',
        mateIn1: 'mate1',
        hangingPiece: 'hanging',
        fork: 'fork',
        mateIn2: 'mate2',
        pin: 'pin',
        skewer: 'pin',
        discoveredAttack: 'discovered',
      }[weakest[0]];
      root.append(
        h(
          'div',
          { class: 'card weak', style: { marginTop: '10px' } },
          h('strong', null, `Tu punto débil: ${THEME_ES[weakest[0]]}`),
          h(
            'div',
            { class: 'muted', style: { fontSize: '15px', margin: '4px 0 10px' } },
            `Aciertas ${Math.round((100 * weakest[1][0]) / weakest[1][1])}% de estos puzzles. Repasa la lección de ese mundo y repite sus niveles.`,
          ),
          wk && WORLDS.includes(wk)
            ? h(
                'button',
                {
                  class: 'btn small',
                  onclick: () => {
                    S.lessonsOpen[wk] = true;
                    save();
                    setTab('map');
                    setTimeout(() => {
                      const el = $('#world-' + wk);
                      if (el) el.scrollIntoView({ block: 'start' });
                    }, 80);
                  },
                },
                'Ir a ese mundo',
              )
            : null,
        ),
      );
    }
  }

  // partidas
  root.append(
    h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Lo que dicen tus partidas'),
  );
  const games = S.games.filter(g => g.done && g.id !== 'sample');
  if (!games.length)
    root.append(
      h(
        'div',
        { class: 'notice' },
        'Analiza tus partidas para ver qué tipo de error te cuesta más puntos.',
      ),
    );
  else {
    const tot = {};
    let n = 0;
    for (const g of games)
      for (const [k, v] of Object.entries(g.catCounts || {})) {
        tot[k] = (tot[k] || 0) + v;
        n += v;
      }
    const avg = Math.round(games.reduce((a, g) => a + g.accuracy, 0) / games.length);
    const box = h(
      'div',
      { class: 'card bars' },
      h(
        'div',
        { class: 'muted', style: { fontSize: '14px' } },
        `${games.length} partida${games.length > 1 ? 's' : ''} · precisión media ${avg}% · ${n} errores graves o normales`,
      ),
    );
    for (const [k, v] of Object.entries(tot).sort((a, b) => b[1] - a[1])) {
      const pct = Math.round((100 * v) / n);
      box.append(
        h(
          'div',
          { class: 'bar-row' },
          h('span', null, CAT_ES[k]),
          h(
            'div',
            { class: 'track' },
            h('div', { class: 'fill', style: { width: pct + '%', background: 'var(--bad)' } }),
          ),
          h('span', { class: 'pct' }, v + ''),
        ),
      );
    }
    root.append(box);
    const top = Object.entries(tot).sort((a, b) => b[1] - a[1])[0];
    if (top) {
      const advice = {
        hanging:
          'Antes de soltar la pieza, revisa: ¿qué queda sin defensa después de mi jugada? Juega el mundo "Piezas colgadas" para entrenar el ojo.',
        mate_allowed:
          'Antes de mover, mira todos los jaques que tendría tu rival. Los mundos de mate te enseñan a verlos desde el otro lado.',
        mate_missed:
          'Revisa siempre tus jaques primero, aunque parezcan raros. Practica "Mate en 1" y "Mate en 2".',
        missed_tactic:
          'Tu rival te dejó oportunidades. Haz el chequeo: jaques, capturas y amenazas. Las horquillas y clavadas son las más comunes.',
        allowed_tactic:
          'Antes de mover, ponte en el lugar de tu rival: ¿qué jaques y capturas tendría después de mi jugada? Los mundos de horquillas y clavadas entrenan ese ojo.',
        plan: 'Tus errores son más de plan que de táctica: juega partidas más lentas (15+10) y revisa tus aperturas.',
      }[top[0]];
      root.append(
        h(
          'div',
          { class: 'card weak', style: { marginTop: '10px' } },
          h('strong', null, 'Recomendación'),
          h('div', { style: { fontSize: '15px', marginTop: '4px' } }, advice),
        ),
      );
    }
  }

  const cutC = root.children.length;
  const [cutAch, cutBoard] = progressExtras(root),
    cutEnd = root.children.length;
  // reinicio
  const resetBox = h('div', { class: 'confirm', style: { marginTop: '26px' } });
  const askReset = () => {
    resetBox.textContent = '';
    resetBox.append(
      h('span', { style: { fontWeight: 700 } }, '¿Borrar todo tu progreso?'),
      h(
        'button',
        {
          class: 'btn small',
          style: { borderColor: 'var(--bad)', color: 'var(--bad)' },
          onclick: () => {
            const keep = {
              profile: S.profile,
              account: S.account,
              owner: S.owner,
              settings: S.settings,
              epoch: (S.epoch || 0) + 1,
            };
            S = Object.assign(defaultState(), keep);
            save();
            renderProgress();
            toast('Progreso reiniciado.');
          },
        },
        'Sí, borrar',
      ),
      h(
        'button',
        {
          class: 'btn small',
          onclick: () => {
            resetBox.textContent = '';
            resetBox.append(resetBtn);
          },
        },
        'Cancelar',
      ),
    );
  };
  const resetBtn = h('button', { class: 'btn small', onclick: askReset }, 'Reiniciar progreso');
  resetBox.append(resetBtn);
  root.append(resetBox);
  root.append(
    h(
      'p',
      { class: 'credits' },
      'Hecho por Jorge Luis Pizano Saucedo. Karen, la mascota, fue ilustrada por Karen. ',
      `Versión ${APP_VERSION}. `,
      cloud ? 'Tu progreso se guarda en tu cuenta. ' : 'Tu progreso se guarda en este navegador. ',
      'Puzzles generados con Stockfish a partir de partidas simuladas. Motor: ',
      h(
        'a',
        {
          href: 'https://github.com/nmrugg/stockfish.js',
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        'Stockfish.js',
      ),
      ' (GPLv3). ',
      'Reglas: ',
      h(
        'a',
        {
          href: 'https://github.com/jhlywa/chess.js',
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        'chess.js',
      ),
      ' (BSD). ',
      'Piezas: Cburnett vía cm-chessboard (CC BY-SA 3.0). ',
      'Sonidos: grabaciones de VSCO 2 Community Edition, Kenney y OpenGameArt (CC0).',
    ),
  );
  colSplit(root, 'cols-prog', [1, cutB, cutC, cutAch, cutBoard, cutEnd]);
}

// Línea del rating táctico.
function sparkline(vals) {
  const W = 600,
    H = 120,
    pad = 8;
  const lo = Math.min(...vals) - 10,
    hi = Math.max(...vals) + 10;
  const x = i => pad + (i / (vals.length - 1)) * (W - 2 * pad),
    y = v => H - pad - ((v - lo) / (hi - lo)) * (H - 2 * pad);
  const svg = svgEl('svg', {
    class: 'spark',
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: 'none',
    role: 'img',
    'aria-label': `Rating de ${vals[0]} a ${vals[vals.length - 1]}`,
  });
  for (let k = 1; k < 4; k++)
    svg.append(
      svgEl('line', {
        x1: 0,
        x2: W,
        y1: (H / 4) * k,
        y2: (H / 4) * k,
        stroke: 'var(--line)',
        'stroke-width': '1',
        'vector-effect': 'non-scaling-stroke',
      }),
    );
  let d = '';
  vals.forEach((v, i) => {
    d += (i ? ' L' : 'M') + x(i) + ' ' + y(v);
  });
  svg.append(
    svgEl('path', {
      d: d + ` L${x(vals.length - 1)} ${H} L${x(0)} ${H} Z`,
      fill: 'var(--brass)',
      opacity: '.15',
    }),
  );
  svg.append(
    svgEl('path', {
      d,
      fill: 'none',
      stroke: 'var(--brass)',
      'stroke-width': '2.5',
      'vector-effect': 'non-scaling-stroke',
    }),
  );
  svg.append(
    svgEl('circle', {
      cx: x(vals.length - 1),
      cy: y(vals[vals.length - 1]),
      r: '5',
      fill: 'var(--brass)',
    }),
  );
  const wrap = h(
    'div',
    { style: { position: 'relative' } },
    svg,
    h(
      'div',
      {
        class: 'mono',
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: 'var(--muted)',
        },
      },
      h('span', null, String(vals[0])),
      h('span', null, 'ahora: ' + vals[vals.length - 1]),
    ),
  );
  return wrap;
}
