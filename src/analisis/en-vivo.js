/* Lo que se ve mientras Karen trabaja: la búsqueda de tus partidas (el fichero), el análisis en vivo
   (el tablero avanza, la lupa sigue lo que piensa Stockfish y Karen llena la planilla) y el tablero del diagnóstico.
   Todo lo que aparece es real: las jugadas candidatas salen del motor y los pasos, de la respuesta del sitio. */

// Buscar partidas: el fichero.
// Karen va pasando planillas con la lupa; cada paso cuenta lo que de verdad está haciendo.
function slipEl(i, g) {
  // una planilla de partida: tablerito y renglones escritos a mano (o los datos de una partida tuya)
  const rnd = mulberry32(97 + i * 31),
    svg = svgEl('svg', { viewBox: '0 0 92 118', class: 'slip-svg', 'aria-hidden': 'true' });
  let sq = '',
    ink = '';
  for (let r = 0; r < 4; r++)
    for (let f = 0; f < 4; f++) if ((r + f) % 2) sq += `M${10 + f * 9} ${10 + r * 9}h9v9h-9z`;
  for (let r = 0; r < (g ? 0 : 6); r++)
    for (const x of [10, 48]) {
      let y = 58 + r * 9,
        d = `M${x} ${y}`;
      const w = 16 + rnd() * 16;
      for (let k = 4; k < w; k += 4)
        d += `L${(x + k).toFixed(1)} ${(y + (rnd() - 0.5) * 5).toFixed(1)}`;
      ink += d;
    }
  svg.append(
    svgEl('path', { d: sq, class: 'slip-sq' }),
    svgEl('path', { d: 'M10 10h36v36h-36z', class: 'slip-fr' }),
    svgEl('path', { d: ink, class: 'slip-ink' }),
    svgEl('path', { d: 'M52 14h30M52 22h22M52 30h26', class: 'slip-ln' }),
  );
  return h(
    'div',
    {
      class: 'slip' + (g ? ' real ' + (g.userResult || 'draw') : ''),
      style: { '--i': i, '--r': ((i * 37) % 7) - 3 + 'deg' },
    },
    svg,
    g ? h('span', { class: 'slip-vs' }, g.opp || '?') : null,
    g
      ? h(
          'b',
          { class: 'slip-res' },
          g.userResult === 'win' ? 'Ganaste' : g.userResult === 'loss' ? 'Perdiste' : 'Tablas',
        )
      : null,
  );
}

function lupaEl(cls) {
  return svgN(
    'svg',
    { viewBox: '0 0 100 100', class: 'lupa ' + (cls || ''), 'aria-hidden': 'true' },
    svgEl('path', { d: 'M63 64 L88 90', class: 'lu-h1' }),
    svgEl('path', { d: 'M63 64 L88 90', class: 'lu-h2' }),
    svgEl('circle', { cx: 42, cy: 42, r: 30, class: 'lu-g' }),
    svgEl('path', { d: 'M24 38 C27 28 34 23 43 22', class: 'lu-s' }),
  );
}

function conveyorEl() {
  const belt = h('div', { class: 'fich-belt' });
  for (let k = 0; k < 2; k++) for (let i = 0; i < 7; i++) belt.append(slipEl(i));
  return h('div', { class: 'fichero', 'aria-hidden': 'true' }, belt, lupaEl('fich-lupa'));
}

// Textos del avance de la búsqueda.
function searchText(q) {
  const site = q.platform === 'lichess' ? 'Lichess' : 'Chess.com';
  if (q.found) return `¡Aquí están! Encontré ${q.n} ${q.n === 1 ? 'partida' : 'partidas'}.`;
  if (q.step === 2 && q.month) {
    const [y, m] = q.month.split('-').map(Number);
    return (
      `Estoy revisando las de ${new Date(y, m - 1, 1).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}.` +
      (q.n ? ` Ya llevo ${q.n}.` : '')
    );
  }
  if (q.step === 2) return 'Ya me las están entregando. Las pongo en orden.';
  if (q.step === 1)
    return `Encontré tu archivo: ${q.months} ${q.months === 1 ? 'mes' : 'meses'} con partidas.`;
  return `Voy a buscar a ${q.user} en ${site}.`;
}

// Pantalla de búsqueda: Karen revisa el fichero mientras llegan las partidas.
function renderSearch(root) {
  const q = AZ.search;
  if (!q) {
    AZ.view = 'home';
    return renderAnalyze();
  }
  const on = Mascot.enabled(),
    fig = on ? new KarenFig(DG_VIEW) : null,
    p = h('p');
  if (fig) fig.pose({ mood: 'think', prop: ['glasses', 'magnifier'] });
  q.fig = fig;
  q.p = p;
  q.ty = new Typer();
  q.belt = conveyorEl();
  root.append(
    h(
      'div',
      { class: 'play-head' },
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Cancelar la búsqueda',
          onclick: () => {
            AZ.search = null;
            AZ.view = 'home';
            renderAnalyze();
          },
        },
        icon('i-close'),
      ),
      h('div', { class: 't' }, h('h2', null, 'Buscando partidas')),
    ),
    h(
      'div',
      { class: 'srch' },
      h(
        'div',
        { class: 'dg-run' + (on ? '' : ' plain') },
        on ? h('div', { class: 'dg-fig', 'aria-hidden': 'true' }, fig.body) : null,
        h(
          'div',
          {
            class: (on ? 'speech ' : 'caption ') + 'dg-say',
            role: 'status',
            'aria-live': 'polite',
          },
          on ? h('span', { class: 'm-name' }, MASCOT.name) : null,
          p,
        ),
      ),
      q.belt,
    ),
  );
  q.snd = setInterval(() => {
    if (!q.belt.isConnected || q.found) return clearInterval(q.snd);
    Sound.play('page');
  }, 620);
  searchSay(q);
}

function searchSay(q) {
  if (q.p && q.p.isConnected) {
    if (q.fig) q.ty.type(q.p, searchText(q), q.fig);
    else q.p.textContent = searchText(q);
  }
}

// Anota un paso de la búsqueda y actualiza la pantalla si sigue abierta.
function searchStep(o) {
  const q = AZ.search;
  if (!q) return;
  Object.assign(q, o);
  searchSay(q);
}
// se ven tus partidas de verdad caer sobre la mesa antes de pasar a la lista
async function searchFound(q, list) {
  await sleep(Math.max(0, (reduceMotion ? 200 : 1500) - (Date.now() - q.t0)));
  if (AZ.search !== q || !q.belt || !q.belt.isConnected) return;
  q.found = true;
  q.n = list.length;
  clearInterval(q.snd);
  const pile = h(
    'div',
    { class: 'fich-pile', 'aria-hidden': 'true' },
    list.slice(0, 5).map((g, i) => slipEl(i, g)),
  );
  q.belt.replaceWith(pile);
  q.belt = pile;
  if (q.fig) q.fig.pose({ mood: 'cheer', emote: 'sparkle' });
  searchSay(q);
  haptic(20);
  if (!reduceMotion)
    for (let i = 0; i < Math.min(5, list.length); i++)
      setTimeout(
        () => {
          if (pile.isConnected) Sound.play('stamp');
        },
        120 * i + 90,
      );
  await sleep(reduceMotion ? 500 : 1700);
}

// Análisis en vivo.
let LV = null;
// calificación a primera vista (la definitiva se calcula al terminar): cuánto bajó la probabilidad
// de ganar
function lvMark(A, k) {
  if (A.cps[k + 1] == null) return '';
  const sg = A.fens[k].split(' ')[1] === 'w' ? 1 : -1,
    d = wp(sg * A.cps[k]) - wp(sg * A.cps[k + 1]);
  return d >= 20
    ? 'bad'
    : d >= 10
      ? 'err'
      : d >= 5
        ? 'dub'
        : A.best[k] === A.ucis[k]
          ? 'top'
          : 'ok';
}

// Pantalla del análisis en vivo: tablero, lupa, planilla y Karen.
function renderLive(root, A) {
  const on = Mascot.enabled(),
    fig = on ? new KarenFig(DG_VIEW) : null,
    p = h('p');
  const bh = h('div', { class: 'lv-bh' }),
    sheet = h('ol', { class: 'lv-sheet', 'aria-hidden': 'true' });
  const G = (LV = {
    A,
    shown: -1,
    fig,
    p,
    ty: new Typer(),
    saidAt: 0,
    saidPly: -9,
    good: 0,
    sheet,
    lastT: 0,
    think: null,
    thinkT: 0,
  });
  if (fig) fig.pose({ mood: 'think', prop: ['glasses', 'magnifier'] });
  G.evalEl = h(
    'div',
    { class: 'evalbar' + (A.userColor === 'b' ? ' flip' : ''), 'aria-hidden': 'true' },
    h('div', { class: 'fill' }),
    h('span', { class: 'lbl' }),
  );
  G.graph = svgN(
    'svg',
    {
      class: 'lv-graph',
      viewBox: `0 0 ${A.fens.length - 1} 100`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
    },
    svgEl('path', { class: 'lvg-w' }),
    svgEl('path', { class: 'lvg-m', d: `M0 50H${A.fens.length - 1}` }),
    svgEl('path', { class: 'lvg-l', 'vector-effect': 'non-scaling-stroke' }),
  );
  root.append(
    h(
      'div',
      { class: 'lv' },
      h(
        'div',
        { class: 'dg-run lv-karen' + (on ? '' : ' plain') },
        on ? h('div', { class: 'dg-fig', 'aria-hidden': 'true' }, fig.body) : null,
        h(
          'div',
          {
            class: (on ? 'speech ' : 'caption ') + 'dg-say',
            role: 'status',
            'aria-live': 'polite',
          },
          on ? h('span', { class: 'm-name' }, MASCOT.name) : null,
          p,
        ),
      ),
      h('div', { class: 'lv-stage' }, G.evalEl, bh),
      h(
        'div',
        { class: 'card lv-notes' },
        h(
          'div',
          { class: 'progress' },
          h('div', {
            id: 'az-progress',
            style: { width: (100 * A.cps.length) / A.fens.length + '%' },
          }),
        ),
        h(
          'div',
          { class: 'muted', id: 'az-progress-txt' },
          engine.name ? 'Estudiando la partida…' : 'Despertando a Stockfish…',
        ),
        sheet,
        G.graph,
      ),
    ),
  );
  G.board = new Board(bh);
  G.board.flip(A.userColor);
  G.board.setPosition(A.fens[0]);
  G.board.setInteractive(false);
  G.lupa = lupaEl('lv-lupa');
  G.board.wrap.append(G.lupa);
  for (let i = 0; i < A.sans.length; i += 2)
    sheet.append(
      h(
        'li',
        null,
        h('span', { class: 'n' }, String(i / 2 + 1)),
        h('span', { class: 'm', 'data-k': i }),
        h('span', { class: 'm', 'data-k': i + 1 }),
      ),
    );
  G.cells = $$('.m', sheet);
  // si regresas a la pestaña a medio análisis, lo ya revisado aparece de una vez
  const back = Math.max(0, A.cps.length - 1);
  for (let k = 0; k < back; k++) lvCell(G, k, true);
  G.shown = back;
  if (back) G.board.setPosition(A.fens[back], { last: lvSq(A.ucis[back - 1]) });
  lvSay('start', { opp: A.opp || 'tu rival' });
  engine.onThink = (fen, line) => {
    G.think = { fen, u: line.pv[0], cp: line.cp };
  };
  Music.setDuck(0.7);
  G.timer = setInterval(() => lvTick(G), 60);
  lvEval(G);
}

const lvSq = u => [u.slice(0, 2), u.slice(2, 4)];

// Detiene los temporizadores de la vista en vivo.
function lvStop(G) {
  clearInterval(G.timer);
  if (G.ty) G.ty.stop();
  if (LV === G) {
    LV = null;
    engine.onThink = null;
    if (!PL && !DU) Music.setDuck(1);
  }
}

// Karen comenta en la vista en vivo, sin interrumpirse a sí misma.
function lvSay(kind, vars, mood) {
  const G = LV;
  if (!G || !G.p.isConnected) return;
  const t = karenLine('lv' + kind[0].toUpperCase() + kind.slice(1), vars || {});
  G.saidAt = Date.now();
  G.saidPly = G.shown;
  if (!G.fig) {
    G.p.textContent = t;
    return;
  }
  G.fig.pose(mood || { mood: 'think', prop: ['glasses', 'magnifier'] });
  G.ty.type(G.p, t, G.fig);
}

// Escribe una jugada en la planilla y la colorea si llamó la atención.
function lvCell(G, k, quiet) {
  const el = G.cells[k];
  if (!el) return;
  if (!el.textContent) {
    el.textContent = es(G.A.sans[k]);
    if (!quiet) el.classList.add('new');
  }
  const m = lvMark(G.A, k);
  if (m) el.classList.add(m);
  return m;
}

// Ritmo de la vista en vivo: el tablero alcanza al motor sin saltarse jugadas.
function lvTick(G) {
  if (!G.board.wrap.isConnected || LV !== G) return lvStop(G);
  const A = G.A,
    now = Date.now(),
    top = Math.min(A.cps.length, A.fens.length - 1),
    behind = top - G.shown;
  const pace = reduceMotion ? 0 : G.rush ? 55 : behind > 8 ? 130 : behind > 3 ? 230 : 380;
  if (behind > 0 && now - G.lastT >= pace) {
    G.lastT = now;
    lvAdvance(G, reduceMotion ? top : G.shown + 1);
    return;
  }
  // la lupa y la flecha siguen lo que Stockfish está pensando en esta posición
  const T = G.think;
  if (
    T &&
    T.fen === A.fens[G.shown] &&
    T.u &&
    T.u !== G.thinkU &&
    now - G.thinkT > 260 &&
    !G.rush
  ) {
    G.thinkU = T.u;
    G.thinkT = now;
    G.board.arrows([{ from: T.u.slice(0, 2), to: T.u.slice(2, 4), color: 'var(--c-great)' }]);
    lvLupa(G, T.u.slice(2, 4));
    lvEval(G, T.cp);
  }
  if (behind <= 0 && now - G.saidAt > 9000 && !G.ty.cur) lvSay('think');
}

// Lleva el tablero a la posición i, con su sonido y su comentario.
function lvAdvance(G, i) {
  const A = G.A;
  G.shown = i;
  G.thinkU = null;
  if (i < 1) return;
  const u = A.ucis[i - 1],
    sq = lvSq(u);
  G.board.arrows([]);
  G.board.setPosition(A.fens[i], { last: sq, animate: G.rush || reduceMotion ? null : sq });
  if (!G.rush) {
    Sound.play('pencil');
    lvLupa(G, sq[1]);
  }
  lvCell(G, i - 1);
  let m = '';
  for (let k = Math.max(0, i - 6); k < i; k++) {
    const x = lvCell(G, k, true);
    if (k === i - 2) m = x;
  }
  const li = G.cells[i - 1] && G.cells[i - 1].parentNode;
  if (li) G.sheet.scrollTop = li.offsetTop - G.sheet.clientHeight + li.offsetHeight + 6;
  lvEval(G);
  // Karen comenta cuando pasa algo (la jugada anterior ya tiene calificación)
  const k = i - 2;
  if (k < 0 || G.rush) return;
  const mine = (A.fens[k].split(' ')[1] === 'w' ? 'w' : 'b') === A.userColor,
    n = Math.floor(k / 2) + 1,
    mv = `${n}${k % 2 ? '…' : '.'}${es(A.sans[k])}`;
  if (mine) G.good = m === 'top' || m === 'ok' ? G.good + 1 : 0;
  const gap = Date.now() - G.saidAt;
  if (m === 'bad' && gap > 1500) {
    return lvSay(
      mine ? 'badMe' : 'badOpp',
      { mv, opp: A.opp || 'tu rival' },
      { mood: mine ? 'worry' : 'surprise', emote: mine ? 'sweat' : 'exclaim', prop: 'glasses' },
    );
  }
  if (gap < 3800 || G.ty.cur) return;
  if (k >= 20 && !G.midSaid) {
    G.midSaid = true;
    return lvSay('mid');
  }
  if (!G.endSaid && dgPhase(A.fens[i], i) === 'e') {
    G.endSaid = true;
    return lvSay('end');
  }
  if (G.good >= 6) {
    G.good = 0;
    return lvSay('good', null, { mood: 'happy', emote: 'sparkle', prop: 'glasses' });
  }
}

// Mueve la lupa a una casilla.
function lvLupa(G, sq) {
  const w = G.board.orient === 'w',
    f = 'abcdefgh'.indexOf(sq[0]),
    r = +sq[1] - 1;
  G.lupa.style.left = (w ? f : 7 - f) * 12.5 + '%';
  G.lupa.style.top = (w ? 7 - r : r) * 12.5 + '%';
}

// Barra de ventaja de la vista en vivo.
function lvEval(G, live) {
  const A = G.A,
    cp =
      live != null ? live : A.cps[G.shown] != null ? A.cps[G.shown] : A.cps[A.cps.length - 1] || 0,
    el = G.evalEl;
  el.querySelector('.fill').style.height = clamp(wp(cp), 3, 97) + '%';
  el.querySelector('.lbl').textContent =
    Math.abs(cp) >= 9000 ? 'M' : (Math.abs(cp) / 100).toFixed(1);
  el.classList.toggle('w-ahead', cp >= 0);
  const pts = A.cps.slice(0, G.shown + 1).map((c, i) => `${i} ${(100 - wp(c)).toFixed(1)}`);
  if (!pts.length) return;
  const P = G.graph.children;
  P[2].setAttribute('d', 'M' + pts.join('L'));
  P[0].setAttribute('d', `M0 100L${pts.join('L')}L${pts.length - 1} 100Z`);
}
// al terminar el motor: el tablero alcanza la última jugada y Karen cierra la planilla
async function liveFinish(A) {
  const G = LV;
  if (!G || G.A !== A) return;
  G.rush = true;
  const t0 = Date.now();
  while (LV === G && G.shown < A.fens.length - 1 && Date.now() - t0 < 1600) await sleep(40);
  if (LV !== G) return;
  A.ucis.forEach((_, k) => lvCell(G, k, true));
  G.board.arrows([]);
  G.lupa.classList.add('off');
  G.sheet.scrollTop = G.sheet.scrollHeight;
  if (!reduceMotion) {
    lvSay('done', null, { mood: 'cheer', emote: 'sparkle' });
    Sound.play('stamp');
    await sleep(1250);
  }
  lvStop(G);
}

// El diagnóstico: el tablero de la partida que Karen revisa.
function dgStage() {
  const bh = h('div', { class: 'dgl-board' }),
    el = h('div', { class: 'dgl' }, conveyorEl(), bh);
  AZ.dgB = new Board(bh);
  AZ.dgB.setInteractive(false);
  AZ.dgB.setPosition('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  AZ.dgEl = el;
  AZ.dgT = 0;
  return el;
}

// Enseña en el tablero del diagnóstico la posición que se está revisando.
function dgShow(A, i) {
  const B = AZ.dgB;
  if (!B || !B.wrap.isConnected || !A) return;
  const now = Date.now();
  if (i > 0 && now - AZ.dgT < 150) return;
  AZ.dgT = now;
  if (B.orient !== A.userColor) B.flip(A.userColor);
  const sq = i ? lvSq(A.ucis[i - 1]) : null;
  B.setPosition(A.fens[i], { last: sq, animate: sq && !reduceMotion ? sq : null });
}
