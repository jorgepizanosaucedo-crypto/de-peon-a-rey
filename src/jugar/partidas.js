/* Jugar: partidas libres contra Karen (8 niveles, con o sin reloj, con deshacer y pistas), la jefa
   final (el duelo contra Karen maestra, sin deshacer ni pistas), entrenador de repertorio, visión de tablero y reto
   entre amigos. */

// Niveles de Karen en partidas libres.
// elo: lo que se muestra (aproximado). beg: principiante heurístico. cfg: Stockfish con poca
// profundidad que a veces
// elige entre varias jugadas o juega como principiante. uci: Stockfish con fuerza limitada (UCI_Elo).
const FREE_LV = [
  { name: 'Peón', pc: 'p', elo: 400, beg: 0 },
  { name: 'Caballo', pc: 'n', elo: 600, cfg: { d: 2, k: 5, r: 0.45, tol: 400 } },
  { name: 'Alfil', pc: 'b', elo: 800, cfg: { d: 3, k: 4, r: 0.3, tol: 260 } },
  { name: 'Torre', pc: 'r', elo: 1000, cfg: { d: 4, k: 4, r: 0.22, tol: 200 } },
  { name: 'Dama', pc: 'q', elo: 1150, cfg: DUEL_APRENDIZ },
  { name: 'Rey', pc: 'k', elo: 1350, uci: 1350 },
  { name: 'Leyenda', pc: 'k', elo: 1550, uci: 1550 },
  { name: 'Mítica', pc: 'k', elo: 1750, uci: 1750 },
];
const CLOCKS = [
  [0, 0, 'Sin reloj'],
  [300, 3, '5 + 3'],
  [600, 5, '10 + 5'],
  [900, 10, '15 + 10'],
];
let PL = null; // partida libre (o el resultado) abierta

function playDefault() {
  const z = () => [0, 0, 0, 0, 0, 0, 0, 0];
  return { lvl: 2, color: 'w', clock: 0, w: z(), l: z(), d: z(), cw: z(), cur: null, last: [] };
}

// Revisa lo guardado de la pestaña Jugar; lo que no tenga sentido vuelve a su valor inicial.
function normalizePlay(x) {
  const D = playDefault();
  if (!x || typeof x !== 'object') return D;
  const int = (v, lo, hi, d) => (Number.isFinite(+v) ? clamp(Math.floor(+v), lo, hi) : d);
  const arr = a => D.w.map((_, i) => (Array.isArray(a) ? int(a[i], 0, 1e5, 0) : 0));
  D.lvl = int(x.lvl, 0, 7, 2);
  D.color = ['w', 'b', 'r'].includes(x.color) ? x.color : 'w';
  D.clock = int(x.clock, 0, CLOCKS.length - 1, 0);
  D.w = arr(x.w);
  D.l = arr(x.l);
  D.d = arr(x.d);
  D.cw = arr(x.cw);
  const UCIS = /^([a-h][1-8][a-h][1-8][qrbn]?)( [a-h][1-8][a-h][1-8][qrbn]?)*$/,
    c = x.cur;
  if (
    c &&
    typeof c === 'object' &&
    ['w', 'b'].includes(c.color) &&
    (c.moves === '' ||
      (typeof c.moves === 'string' && c.moves.length <= 6000 && UCIS.test(c.moves)))
  )
    D.cur = {
      lvl: int(c.lvl, 0, 7, 0),
      color: c.color,
      clock: int(c.clock, 0, CLOCKS.length - 1, 0),
      moves: c.moves,
      t: Array.isArray(c.t) ? [int(c.t[0], 0, 36e5, 0), int(c.t[1], 0, 36e5, 0)] : null,
      undos: int(c.undos, 0, 9999, 0),
      hints: int(c.hints, 0, 9999, 0),
      t0: int(c.t0, 0, 9e15, 0),
    };
  if (Array.isArray(x.last))
    D.last = x.last
      .filter(
        g =>
          g &&
          typeof g.pgn === 'string' &&
          g.pgn.length <= 30000 &&
          ['win', 'loss', 'draw'].includes(g.res),
      )
      .slice(0, 5)
      .map(g => ({
        pgn: g.pgn,
        res: g.res,
        lvl: int(g.lvl, 0, 7, 0),
        color: g.color === 'b' ? 'b' : 'w',
        date: int(g.date, 0, 9e15, 0),
        why: typeof g.why === 'string' ? g.why.slice(0, 60) : '',
      }));
  return D;
}

// Elige la jugada de Karen según el nivel: reglas sencillas, Stockfish con poca profundidad o
// con elo limitado.
async function freeKarenPick(fen, lvl) {
  const L = FREE_LV[lvl],
    g = new Chess(fen);
  if (g.game_over()) return null;
  if (L.beg != null) {
    await sleep(250 + Math.random() * 450);
    return { mv: beginnerMove(g, 0), cp: null };
  }
  let ok = true;
  try {
    await engine.init();
  } catch (e) {
    ok = false;
  }
  if (!ok) return { mv: beginnerMove(g, 1), cp: null };
  if (L.uci && engine.hasElo) {
    try {
      const r = await engine.play(fen, L.uci, 650);
      if (r.best) return { mv: uciObj(r.best), cp: r.cp };
    } catch (e) {
      /* sigue con la búsqueda normal */
    }
  }
  const cfg = L.cfg || DUEL_FALLBACK[Math.min(4, lvl - 4)];
  try {
    const res = await engine.analyze(fen, cfg.d, cfg.k);
    if (Math.random() < cfg.r) return { mv: beginnerMove(g, 1), cp: res.cp };
    const white = g.turn() === 'w',
      sc = l => (white ? l.cp : -l.cp);
    const lines = (res.lines || []).filter(l => l.pv && l.pv[0]);
    if (!lines.length) return { mv: res.best ? uciObj(res.best) : beginnerMove(g, 1), cp: res.cp };
    const best = sc(lines[0]),
      good = lines.filter(l => best - sc(l) <= cfg.tol);
    return { mv: uciObj(good[Math.floor(Math.random() * good.length)].pv[0]), cp: res.cp };
  } catch (e) {
    return { mv: beginnerMove(g, 1), cp: null };
  }
}

// La pestaña Jugar.
function renderArena() {
  renderChips();
  const root = $('#view-arena');
  root.textContent = '';
  root.append(
    h('h2', { class: 'ar-title' }, 'Jugar'),
    plCard(),
    bossCard(),
    h('p', { class: 'section-title ar-more' }, 'Entrena jugando'),
    h('div', { class: 'ar-grid' }, repCard(), visCard(), retoCard()),
  );
  colSplit(root, 'cols-arena', [1, 2]);
  for (const [i, el] of $$('.ar-anim', root).entries()) el.style.setProperty('--i', i);
}

// Tarjeta para empezar o continuar una partida.
function plCard() {
  const P = S.play,
    fig = new KarenFig(KHEAD);
  fig.pose({ mood: P.cur ? 'point' : 'wave', emote: P.cur ? null : 'sparkle' });
  const lvRow = h('div', { class: 'pl-lvls', role: 'radiogroup', 'aria-label': 'Nivel de Karen' });
  const colRow = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Tu color' }),
    clkRow = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Reloj' });
  const go = h('div', { class: 'stack', style: { marginTop: '12px' } });
  const draw = () => {
    lvRow.textContent = '';
    FREE_LV.forEach((L, i) => {
      const won = P.w[i] > 0;
      lvRow.append(
        h(
          'button',
          {
            type: 'button',
            role: 'radio',
            'aria-checked': P.lvl === i ? 'true' : 'false',
            class: 'pl-lv' + (P.lvl === i ? ' on' : '') + (won ? ' won' : ''),
            style: { '--i': i },
            'aria-label': `Nivel ${i + 1}, ${L.name}, unos ${L.elo} de elo${won ? ', ya le ganaste' : ''}`,
            onclick: () => {
              P.lvl = i;
              save();
              Sound.play('select');
              draw();
            },
          },
          h('span', { class: 'pl-lv-n' }, String(i + 1)),
          miniPiece(L.pc, 'pl-lv-pc', i >= 6 ? 'b' : 'w'),
          h('small', null, String(L.elo)),
          won ? icon('i-star', 'pl-lv-star') : null,
        ),
      );
    });
    colRow.textContent = '';
    for (const [c, t] of [
      ['w', 'Blancas'],
      ['r', 'Al azar'],
      ['b', 'Negras'],
    ])
      colRow.append(
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': P.color === c ? 'true' : 'false',
            onclick: () => {
              P.color = c;
              save();
              draw();
            },
          },
          t,
        ),
      );
    clkRow.textContent = '';
    CLOCKS.forEach((C, i) =>
      clkRow.append(
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': P.clock === i ? 'true' : 'false',
            onclick: () => {
              P.clock = i;
              save();
              draw();
            },
          },
          C[2],
        ),
      ),
    );
    go.textContent = '';
    if (P.cur) {
      const n = P.cur.moves ? Math.ceil(P.cur.moves.split(' ').length / 2) : 0;
      go.append(
        h(
          'button',
          {
            class: 'btn primary big',
            onclick: () => plStart(P.cur.lvl, P.cur.color, P.cur.clock, P.cur),
          },
          icon('i-play'),
          `Continuar contra el nivel ${P.cur.lvl + 1} (jugada ${n + 1})`,
        ),
        h(
          'button',
          {
            class: 'btn ghost',
            onclick: () =>
              schModal('¿Abandonar la partida?', 'Cuenta como derrota.', [
                ['Seguir jugándola', null, 'primary'],
                [
                  'Abandonarla',
                  () => {
                    plRecord(
                      P.cur.lvl,
                      'loss',
                      'Abandonaste la partida.',
                      null,
                      P.cur.color,
                      false,
                    );
                    renderArena();
                  },
                ],
              ]),
          },
          'Abandonarla',
        ),
      );
    } else
      go.append(
        h(
          'button',
          {
            class: 'btn primary big',
            onclick: () =>
              plStart(
                P.lvl,
                P.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : P.color,
                P.clock,
              ),
          },
          icon('i-play'),
          `Jugar en nivel ${FREE_LV[P.lvl].name}`,
        ),
      );
  };
  draw();
  const W = P.w.reduce((a, b) => a + b, 0),
    L = P.l.reduce((a, b) => a + b, 0),
    Dr = P.d.reduce((a, b) => a + b, 0);
  return h(
    'div',
    { class: 'card pl-card ar-anim' },
    h(
      'div',
      { class: 'pl-top' },
      h('div', { class: 'k-face', 'aria-hidden': 'true' }, fig.body),
      h(
        'div',
        null,
        h('h3', null, 'Partida contra Karen'),
        h(
          'p',
          { class: 'muted' },
          'Ocho niveles, de principiante a 1750. Puedes deshacer, pedir pistas y analizar la partida al terminar.',
        ),
        W + L + Dr
          ? h(
              'small',
              { class: 'pl-rec' },
              `${W} ${W === 1 ? 'victoria' : 'victorias'}, ${L} ${L === 1 ? 'derrota' : 'derrotas'}, ${Dr} tablas`,
            )
          : null,
      ),
    ),
    h('div', { class: 'section-title', style: { margin: '14px 0 6px' } }, 'Nivel y elo aproximado'),
    lvRow,
    h(
      'div',
      { class: 'pl-opts' },
      h(
        'div',
        null,
        h('div', { class: 'section-title', style: { margin: '0 0 6px' } }, 'Tu color'),
        colRow,
      ),
      h(
        'div',
        null,
        h('div', { class: 'section-title', style: { margin: '0 0 6px' } }, 'Reloj'),
        clkRow,
      ),
    ),
    go,
  );
}
// La jefa final: Karen maestra (el duelo). Sin deshacer, sin pistas. Bloqueada hasta terminar todo.
function bossCard() {
  const ready = duelReady(),
    D = S.duel;
  if (ready) preloadMaster();
  const fig = new KarenFig(KHEAD);
  fig.pose(ready && D.seen ? { mood: 'm-idle' } : { mood: 'idle' });
  const ws = worldState(),
    wd = ws.filter(w => w.done).length,
    ls = schAll().length,
    ld = schAll().filter(x => lessonDone(x.l.id)).length;
  const bar = (n, m, t) =>
    h(
      'div',
      { class: 'boss-req' },
      h('span', null, t),
      h(
        'div',
        { class: 'boss-track' },
        h('i', { style: { width: (100 * n) / Math.max(1, m) + '%' } }),
      ),
      h('b', { class: 'mono' }, `${n}/${m}`),
    );
  let body;
  if (ready && D.seen) {
    const W = D.w.reduce((a, b) => a + b, 0);
    body = [
      h(
        'p',
        null,
        'Partidas completas contra Karen maestra, de 1000 a 2000 de elo. Aquí no hay deshacer ni pistas: es la jefa final.',
      ),
      h(
        'div',
        { class: 'boss-pips' },
        DUEL_TIERS.map((T, i) =>
          h('span', {
            class: i <= D.best ? 'got' : i <= duelOpenTier() ? 'open' : '',
            title: T.name,
          }),
        ),
      ),
      W
        ? h('small', { class: 'pl-rec' }, `${W} ${W === 1 ? 'victoria' : 'victorias'} contra ella`)
        : null,
      h(
        'button',
        { class: 'btn boss-btn big', onclick: () => duelLobby() },
        icon('i-crown'),
        D.cur ? 'Continuar el duelo' : 'Enfrentar a la jefa final',
      ),
    ];
  } else if (ready)
    body = [
      h('p', null, 'Terminaste todo… y algo despertó.'),
      h('button', { class: 'btn boss-btn big', onclick: () => duelIntro() }, 'Descubrir qué pasa'),
    ];
  else
    body = [
      h(
        'p',
        null,
        'Cuando termines todos los mundos y todas las lecciones, alguien te estará esperando. Ella no te dejará deshacer ni una jugada.',
      ),
      bar(wd, ws.length, 'Mundos'),
      bar(ld, ls, 'Lecciones'),
    ];
  return h(
    'div',
    { class: 'card boss-card ar-anim' + (ready ? '' : ' locked') },
    h(
      'div',
      { class: 'boss-top' },
      h(
        'div',
        { class: 'k-face boss-face', 'aria-hidden': 'true' },
        fig.body,
        ready ? null : h('span', { class: 'boss-q' }, '?'),
      ),
      h(
        'div',
        null,
        h('div', { class: 'section-title', style: { margin: 0 } }, 'La jefa final'),
        h('h3', null, ready && D.seen ? 'Karen maestra' : '???'),
      ),
    ),
    ...body,
  );
}

// La partida.
function plShell(cls) {
  if (session) {
    session = null;
    if (board) {
      board.setInteractive(false);
      board.setPick(null);
    }
  }
  if (LS) schClose(true);
  if (DU) duelClose();
  plClose();
  Mascot.hide(true);
  currentTab = 'arena';
  showView('game');
  const root = $('#view-game');
  root.textContent = '';
  root.className = 'view ' + (cls || '');
  return root;
}

// Sale de la pantalla de juego y guarda lo que haya en curso.
function plClose() {
  if (!PL) return;
  if (PL.ty) PL.ty.stop();
  if (PL.fig) PL.fig.stopTalk();
  clearInterval(PL.clockT);
  clearTimeout(PL.visT);
  if (PL.board) {
    PL.board.setInteractive(false);
    PL.board.onMove = null;
    PL.board.setPick(null);
  }
  if (PL.onKey) document.removeEventListener('keydown', PL.onKey);
  if (PL.kind === 'game' && !PL.over) plPersist();
  PL.tok = {};
  PL = null;
  Music.setDuck(1);
}

// Empieza o continúa una partida libre.
async function plStart(lvl, color, clock, resume) {
  const P = S.play,
    root = plShell('pl-game' + ((CLOCKS[clock] || CLOCKS[0])[0] > 0 ? ' timed' : ''));
  const g = new Chess();
  if (resume)
    for (const u of resume.moves.split(' ').filter(Boolean)) {
      if (!g.move(uciObj(u))) break;
    }
  const C = CLOCKS[clock] || CLOCKS[0],
    timed = C[0] > 0;
  const G = (PL = {
    kind: 'game',
    lvl,
    color,
    clock,
    g,
    tok: {},
    over: false,
    kadv: null,
    said: 0,
    undos: resume ? resume.undos : 0,
    hints: resume ? resume.hints : 0,
    ty: new Typer(),
    fig: new KarenFig(KV),
    timed,
    inc: C[1] * 1000,
    t: null,
    turnAt: 0,
  });
  if (timed) {
    const base = C[0] * 1000;
    G.t =
      resume && resume.t
        ? { w: resume.t[0] || base, b: resume.t[1] || base }
        : { w: base, b: base };
  }
  if (!resume)
    P.cur = {
      lvl,
      color,
      clock,
      moves: '',
      t: timed ? [G.t.w, G.t.b] : null,
      undos: 0,
      hints: 0,
      t0: Date.now(),
    };
  save();
  const p = h('p');
  const bub = h(
    'div',
    { class: 'speech ls-say', role: 'status', 'aria-live': 'polite', onclick: () => G.ty.finish() },
    h('span', { class: 'm-name' }, MASCOT.name),
    p,
  );
  const host = h('div', { class: 'ls-board' }),
    info = h('div', { class: 'ls-info', 'aria-live': 'polite' }),
    mat = h('div', { class: 'du-mat', 'aria-hidden': 'true' });
  const acts = h('div', { class: 'ls-acts' });
  const clk = c =>
    h(
      'div',
      { class: 'pl-clock ' + c, 'data-c': c },
      h('span', { class: 'pl-cn' }, c === color ? 'Tú' : 'Karen'),
      h('b', { class: 'mono' }, '–:––'),
    );
  const clocks = timed ? { top: clk(color === 'w' ? 'b' : 'w'), bot: clk(color) } : null;
  root.append(
    h(
      'div',
      { class: 'ls-head' },
      h(
        'button',
        { class: 'icon-btn', 'aria-label': 'Salir de la partida', onclick: () => plAskExit() },
        icon('i-close'),
      ),
      h(
        'div',
        { class: 't' },
        h(
          'div',
          { class: 'ls-tl' },
          h('h2', null, `Karen ${FREE_LV[lvl].name}`),
          h('span', null, `Nivel ${lvl + 1}${timed ? ', ' + C[2] : ''}`),
        ),
      ),
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Girar el tablero',
          onclick: () => {
            G.board.flip(G.board.orient === 'w' ? 'b' : 'w');
          },
        },
        icon('i-flip'),
      ),
      vistaBtn(),
    ),
    h(
      'div',
      { class: 'ls-grid' },
      h('div', { class: 'ls-karen' }, h('div', { class: 'kf' }, G.fig.body), bub),
      h(
        'div',
        { class: 'ls-stage' },
        clocks ? clocks.top : null,
        host,
        clocks ? clocks.bot : null,
        mat,
        info,
      ),
      acts,
      (G.moves = h('div', { class: 'mv-list' })),
    ),
  );
  Object.assign(G, { p, bub, info, mat, acts, clocks });
  G.board = new Board(host);
  if (color === 'b') G.board.flip('b');
  G.board.setPosition(g.fen(), { last: duelLast(g) });
  if (!resume && !reduceMotion) G.board.intro();
  G.board.onMove = (from, to, promo, dragged) => plUserMove(PL && PL.tok, from, to, promo, dragged);
  G.undoBtn = h('button', { class: 'btn', onclick: () => plUndo() }, icon('i-undo'), 'Deshacer');
  acts.append(
    G.undoBtn,
    h('button', { class: 'btn', onclick: () => plHint(G.tok) }, icon('i-bulb'), 'Pista'),
    h('button', { class: 'btn', onclick: () => plOfferDraw(G.tok) }, '½ Tablas'),
    h('button', { class: 'btn', onclick: () => plResign(G.tok) }, icon('i-flag'), 'Rendirse'),
  );
  G.onKey = e => {
    if ($('.modal')) return;
    if (e.key === 'Escape') plAskExit();
    else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      plUndo();
    }
  };
  document.addEventListener('keydown', G.onKey);
  plMat();
  plInfo();
  plClockDraw();
  Music.setDuck(0.6);
  const tok = G.tok,
    ready =
      FREE_LV[lvl].beg != null
        ? Promise.resolve()
        : engine
            .init()
            .then(() => engine.newGame())
            .catch(() => {
              /* se juega con el principiante */
            });
  await Promise.all([
    plSay(resume ? karenLine('freeBack') : karenLine('freeStart', { lv: FREE_LV[lvl].name }), {
      mood: resume ? 'point' : 'wave',
      emote: resume ? null : 'sparkle',
    }),
    ready,
  ]);
  if (PL !== G || G.tok !== tok) return;
  if (timed) G.clockT = setInterval(plClockTick, 200);
  plTurn(tok);
}

function plSay(text, o) {
  const G = PL;
  if (!G || !G.ty) return Promise.resolve();
  if (o) G.fig.pose(o);
  G.lastLine = G.g ? G.g.history().length : 0;
  G.said = 0;
  return new Promise(res => G.ty.type(G.p, text, G.fig, res));
}

function plInfo(text) {
  const G = PL;
  if (!G || !G.info) return;
  const n = Math.floor(G.g.history().length / 2) + 1;
  G.info.textContent =
    text != null
      ? text
      : G.over
        ? ''
        : G.g.turn() === G.color
          ? `Jugada ${n}: tu turno`
          : `Jugada ${n}: Karen piensa…`;
}

// Material de cada lado y lista de jugadas.
function plMat() {
  const G = PL;
  if (!G) return;
  const sv = DU;
  DU = G;
  try {
    duelMat();
  } finally {
    DU = sv;
  }
}

// Guarda la partida en curso con sus relojes.
function plPersist() {
  const G = PL,
    P = S.play;
  if (!G || G.kind !== 'game' || !P.cur) return;
  P.cur.moves = G.g
    .history({ verbose: true })
    .map(m => m.from + m.to + (m.promotion || ''))
    .join(' ');
  P.cur.undos = G.undos;
  P.cur.hints = G.hints;
  if (G.timed) {
    plClockSpend();
    P.cur.t = [Math.round(G.t.w), Math.round(G.t.b)];
  }
  save();
}
// Reloj.
function plClockSpend() {
  const G = PL;
  if (!G || !G.timed || !G.turnAt) return;
  const now = Date.now(),
    side = G.g.turn();
  G.t[side] = Math.max(0, G.t[side] - (now - G.turnAt));
  G.turnAt = now;
}

function plClockDraw() {
  const G = PL;
  if (!G || !G.clocks) return;
  const side = G.g.turn(),
    now = Date.now();
  for (const el of [G.clocks.top, G.clocks.bot]) {
    const c = el.dataset.c,
      ms = Math.max(0, G.t[c] - (c === side && G.turnAt && !G.over ? now - G.turnAt : 0));
    const s = Math.ceil(ms / 1000),
      txt =
        ms < 10000
          ? (ms / 1000).toFixed(1)
          : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.querySelector('b').textContent = txt;
    el.classList.toggle('run', c === side && !G.over && !!G.turnAt);
    el.classList.toggle('low', ms < 20000);
  }
}

// Revisa el reloj cada 200 ms: avisa cuando queda poco y termina la partida si se acaba.
function plClockTick() {
  const G = PL;
  if (!G || !G.timed || G.over || !G.turnAt) return plClockDraw();
  const side = G.g.turn(),
    left = G.t[side] - (Date.now() - G.turnAt);
  if (side === G.color && left < 10000 && left > 0) {
    const sec = Math.ceil(left / 1000);
    if (sec !== G.lastTick) {
      G.lastTick = sec;
      Sound.play('tick');
    }
  }
  plClockDraw();
  if (left <= 0) {
    G.t[side] = 0;
    const tok = G.tok;
    if (side === G.color) plEnd(tok, 'loss', 'Se te acabó el tiempo.', 'time');
    else plEnd(tok, 'win', 'A Karen se le acabó el tiempo.', 'time');
  }
}

// Cierra el turno en el reloj y suma el incremento.
function plClockSwitch() {
  // termina el turno de quien movió (con su incremento) y arranca el del otro
  const G = PL;
  if (!G || !G.timed) return;
  const now = Date.now(),
    mover = G.g.turn() === 'w' ? 'b' : 'w';
  if (G.turnAt) {
    G.t[mover] = Math.max(0, G.t[mover] - (now - G.turnAt)) + G.inc;
  }
  G.turnAt = now;
  plClockDraw();
}
// Turnos.
function plTurn(tok) {
  const G = PL;
  if (!G || G.tok !== tok || G.over) return;
  plInfo();
  if (G.timed && !G.turnAt) {
    G.turnAt = Date.now();
    plClockDraw();
  }
  G.undoBtn.disabled = G.g.history().length < 1;
  if (G.g.turn() === G.color) {
    G.board.setInteractive(true);
    if (!G.ty.cur)
      G.fig.pose({
        mood:
          G.kadv != null && G.kadv >= 250
            ? 'happy'
            : G.kadv != null && G.kadv <= -250
              ? 'worry'
              : 'idle',
      });
    return;
  }
  plKarenTurn(tok);
}

// Karen piensa y juega. G.tok evita que mueva si deshiciste o saliste mientras pensaba.
async function plKarenTurn(tok) {
  const G = PL,
    B = G.board;
  B.setInteractive(false);
  const t0 = Date.now(),
    prev = G.kadv;
  const slow = setTimeout(() => {
    if (PL === G && G.tok === tok && !G.ty.cur) G.fig.pose({ mood: 'think', emote: 'think' });
  }, 450);
  const pick = await freeKarenPick(G.g.fen(), G.lvl);
  clearTimeout(slow);
  if (PL !== G || G.tok !== tok || G.over || !pick || !pick.mv) return;
  const kc = G.color === 'w' ? 'b' : 'w';
  if (pick.cp != null) G.kadv = Math.round(kc === 'w' ? pick.cp : -pick.cp);
  const last = G.g.history({ verbose: true }).slice(-1)[0];
  if (prev != null && G.kadv != null && last && last.color === G.color && !G.ty.cur) {
    if (G.kadv - prev >= 250) {
      plSay(karenLine('freeThanks'), { mood: 'surprise', emote: 'exclaim' });
      Sound.play('hint');
      await sleep(reduceMotion ? 250 : 1100);
    } else if (prev - G.kadv >= 180) {
      plSay(karenLine('freeGood'), { mood: 'surprise', emote: 'sparkle' });
      await sleep(reduceMotion ? 250 : 1100);
    }
    if (PL !== G || G.tok !== tok || G.over) return;
  }
  await sleep(Math.max(0, (reduceMotion ? 150 : 650) - (Date.now() - t0)));
  if (PL !== G || G.tok !== tok || G.over) return;
  const r = G.g.move({ from: pick.mv.from, to: pick.mv.to, promotion: pick.mv.promotion || 'q' });
  if (!r) return;
  B.setPosition(G.g.fen(), { last: [r.from, r.to], animate: [r.from, r.to] });
  Sound.play(sfxForSan(r.san));
  plClockSwitch();
  plPersist();
  plMat();
  G.said++;
  if (!G.g.game_over() && !G.ty.cur) {
    if (G.g.in_check() && Math.random() < 0.4)
      plSay(karenLine('freeCheck'), { mood: 'point', emote: 'exclaim' });
    else if (G.said >= 4 && G.g.history().length - (G.lastLine || 0) >= 8 && Math.random() < 0.3)
      plSay(karenLine('freeMove'), { mood: 'point' });
  }
  plAfter(tok, false);
}

async function plUserMove(tok, from, to, promo, dragged) {
  const G = PL;
  if (!G || G.tok !== tok || G.over || G.g.turn() !== G.color) return;
  const mv = G.g.move({ from, to, promotion: promo || 'q' });
  if (!mv) return;
  G.board.setInteractive(false);
  G.board.arrows([]);
  G.board.setPosition(G.g.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
  Sound.play(sfxForSan(mv.san));
  if (mv.captured && VAL[mv.captured] >= 3 && !G.ty.cur)
    G.fig.pose({ mood: 'surprise', emote: 'sweat' });
  plClockSwitch();
  plPersist();
  plMat();
  plAfter(tok, true);
}

// Revisa después de cada jugada si la partida terminó.
function plAfter(tok, byUser) {
  const G = PL;
  if (!G || G.tok !== tok) return;
  const g = G.g;
  if (g.in_checkmate())
    return plEnd(
      tok,
      byUser ? 'win' : 'loss',
      byUser ? 'Jaque mate.' : 'Jaque mate de Karen.',
      'mate',
    );
  if (g.in_stalemate()) return plEnd(tok, 'draw', 'Tablas por ahogado.');
  if (g.in_threefold_repetition()) return plEnd(tok, 'draw', 'Tablas por repetición.');
  if (g.insufficient_material())
    return plEnd(tok, 'draw', 'Tablas: no queda material para dar mate.');
  if (g.in_draw()) return plEnd(tok, 'draw', 'Tablas por la regla de las 50 jugadas.');
  plTurn(tok);
}
// Deshacer: regresa tu última jugada (y la respuesta de Karen). Con Karen maestra no existe.
function plUndo() {
  const G = PL;
  if (!G || G.kind !== 'game' || G.over || G.asking) return;
  const n = G.g.history().length;
  if (!n) return;
  const back = G.g.turn() === G.color ? Math.min(2, n) : 1; // si Karen está pensando, solo se regresa tu jugada
  if (G.g.turn() === G.color && n === 1) return; // Karen abrió y aún no juegas
  plClockSpend();
  G.tok = {};
  for (let i = 0; i < back; i++) G.g.undo();
  G.undos++;
  G.kadv = null;
  G.board.setPosition(G.g.fen(), { last: duelLast(G.g) });
  G.board.arrows([]);
  Sound.play('whoosh');
  haptic(10);
  if (G.timed) {
    G.turnAt = Date.now();
    plClockDraw();
  }
  plPersist();
  plMat();
  if (!G.ty.cur || Math.random() < 0.5) plSay(karenLine('freeUndo'), { mood: 'wave' });
  plTurn(G.tok);
}

// Flecha con la mejor jugada. La victoria ya no cuenta como limpia.
async function plHint(tok) {
  const G = PL;
  if (!G || G.tok !== tok || G.over || G.g.turn() !== G.color || G.hinting) return;
  G.hinting = true;
  plInfo('Karen busca una pista…');
  let best = null;
  try {
    await engine.init();
    const r = await engine.analyze(G.g.fen(), 12);
    best = r.best;
  } catch (e) {
    best = null;
  }
  G.hinting = false;
  if (PL !== G || G.tok !== tok || G.over) return;
  plInfo();
  if (!best) {
    const m = beginnerMove(new Chess(G.g.fen()), 1);
    if (m) best = m.from + m.to;
  }
  if (!best) return;
  G.hints++;
  plPersist();
  G.board.arrows([{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' }]);
  G.board.mark(best.slice(0, 2), 'hint');
  Sound.play('hint');
  plSay(karenLine('freeHint'), { mood: 'point', emote: 'idea' });
}

// Ofreces tablas; Karen acepta si no va mejor.
async function plOfferDraw(tok) {
  const G = PL;
  if (!G || G.tok !== tok || G.over || G.asking) return;
  const say = (t, o) => {
    if (karenHidden()) toast(t);
    return plSay(t, o);
  }; // con Karen oculta, su respuesta sale como aviso
  const ply = G.g.history().length;
  if (ply < 16) return say('¿Tablas tan pronto? ¡Si apenas empezamos!', { mood: 'happy' });
  G.asking = true;
  plInfo('Karen lo está pensando…');
  G.fig.pose({ mood: 'think', emote: 'think' });
  let adv = null;
  try {
    await engine.init();
    const r = await engine.analyze(G.g.fen(), 12);
    const kc = G.color === 'w' ? 'b' : 'w';
    adv = kc === 'w' ? r.cp : -r.cp;
  } catch (e) {
    adv = null;
  }
  G.asking = false;
  if (PL !== G || G.tok !== tok || G.over) return;
  plInfo();
  const accept =
    adv != null &&
    (adv <= -120 ||
      (Math.abs(adv) <= 50 && ply >= 40) ||
      (nonPawnMaterial(G.g.fen()) <= 10 && Math.abs(adv) <= 90));
  if (accept) return plEnd(tok, 'draw', 'Tablas de común acuerdo.');
  say(
    adv != null && adv >= 200
      ? 'No, gracias: voy ganando. ¡Defiéndete!'
      : 'Mejor sigamos jugando. Todavía hay partida.',
    { mood: 'point' },
  );
}

function plResign(tok) {
  const G = PL;
  if (!G || G.tok !== tok || G.over) return;
  schModal('¿Te rindes?', 'Cuenta como derrota. Después la puedes analizar para ver qué pasó.', [
    ['Seguir jugando', null, 'primary'],
    [
      'Rendirme',
      () => {
        if (PL === G && G.tok === tok && !G.over) plEnd(tok, 'loss', 'Te rendiste.', 'resign');
      },
    ],
  ]);
}

// Al salir se puede guardar la partida o rendirse.
function plAskExit() {
  const G = PL;
  if (!G || G.kind !== 'game' || G.over) {
    plClose();
    return setTab('arena');
  }
  schModal('¿Salir de la partida?', 'Se guarda tal como está: la continúas desde Jugar.', [
    ['Seguir jugando', null, 'primary'],
    [
      'Salir',
      () => {
        plClose();
        setTab('arena');
      },
    ],
  ]);
}

// La partida en PGN, para analizarla o compartirla.
function plPgn(g, lvl, color, res) {
  const d = new Date(),
    date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const me = (S.profile && S.profile.name) || 'Tú',
    karen = `Karen nivel ${lvl + 1} (${FREE_LV[lvl].name})`;
  const result = res === 'draw' ? '1/2-1/2' : (res === 'win') === (color === 'w') ? '1-0' : '0-1';
  const c = new Chess();
  for (const m of g.history()) c.move(m);
  c.header(
    'Event',
    'Partida contra Karen',
    'Site',
    'De Peón a Rey',
    'Date',
    date,
    'White',
    color === 'w' ? me : karen,
    'Black',
    color === 'w' ? karen : me,
    'WhiteElo',
    color === 'w' ? '?' : String(FREE_LV[lvl].elo),
    'BlackElo',
    color === 'w' ? String(FREE_LV[lvl].elo) : '?',
    'Result',
    result,
  );
  return c.pgn() + (c.pgn().endsWith(result) ? '' : ' ' + result);
}

// Suma el resultado al marcador y guarda las últimas cinco partidas.
function plRecord(lvl, res, why, g, color, clean) {
  const P = S.play;
  P[res === 'win' ? 'w' : res === 'loss' ? 'l' : 'd'][lvl]++;
  if (res === 'win' && clean) P.cw[lvl]++;
  P.cur = null;
  if (g && g.history().length) {
    P.last.unshift({ pgn: plPgn(g, lvl, color, res), res, lvl, color, date: Date.now(), why });
    P.last = P.last.slice(0, 5);
  }
  touchStreak();
  cntAdd('games');
  planMark('karen');
  save();
  return P.last[0];
}

// Termina la partida: detiene los relojes, anima el final y guarda el resultado.
function plEnd(tok, res, why, reason) {
  const G = PL;
  if (!G || G.tok !== tok || G.over) return;
  plClockSpend();
  G.over = true;
  G.board.setInteractive(false);
  G.ty.stop();
  clearInterval(G.clockT);
  plClockDraw();
  const clean = !G.undos && !G.hints;
  const game = plRecord(G.lvl, res, why, G.g, G.color, clean);
  const moves = Math.ceil(G.g.history().length / 2);
  const winner = res === 'draw' ? null : res === 'win' ? G.color : G.color === 'w' ? 'b' : 'w';
  G.board.gameEnd({
    winner,
    reason: reason === 'mate' ? 'mate' : reason === 'resign' || reason === 'time' ? 'resign' : '',
    mine: G.color,
    label:
      res === 'win'
        ? reason === 'mate'
          ? '¡Jaque mate!'
          : '¡Ganaste!'
        : res === 'loss'
          ? reason === 'mate'
            ? 'Jaque mate de Karen'
            : reason === 'time'
              ? 'Se acabó tu tiempo'
              : 'Ganó Karen'
          : 'Tablas',
  });
  if (res === 'win')
    setTimeout(() => celebrate(['--brass', '--violet', '#ffffff', '--good'], 70), 500);
  const lvl = G.lvl,
    color = G.color,
    undos = G.undos,
    hints = G.hints;
  setTimeout(
    () => {
      if (PL === G) plResult({ res, why, lvl, color, moves, clean, undos, hints, game, reason });
    },
    reduceMotion ? 700 : 2300,
  );
}

// Pantalla de resultado, con analizar, revancha y cambio de nivel.
function plResult({ res, why, lvl, color, moves, clean, undos, hints, game, reason }) {
  const P = S.play,
    root = plShell('pl-result');
  const R = (PL = { kind: 'result', tok: {}, ty: new Typer(), fig: new KarenFig(KV) });
  const p = h('p'),
    btns = h('div', { class: 'stack' });
  if (game)
    btns.append(
      h(
        'button',
        { class: 'btn primary', onclick: () => plAnalyze(game) },
        icon('i-scan'),
        'Analizar la partida',
      ),
    );
  if (res === 'win' && lvl < FREE_LV.length - 1)
    btns.append(
      h(
        'button',
        {
          class: 'btn brass',
          onclick: () => {
            P.lvl = lvl + 1;
            save();
            plStart(lvl + 1, color === 'w' ? 'b' : 'w', P.clock);
          },
        },
        `Subir al nivel ${lvl + 2}: ${FREE_LV[lvl + 1].name}`,
      ),
    );
  btns.append(
    h(
      'button',
      { class: 'btn', onclick: () => plStart(lvl, color === 'w' ? 'b' : 'w', P.clock) },
      'Revancha (con el otro color)',
    ),
  );
  if (res === 'loss' && lvl > 0 && P.l[lvl] >= 2 && !P.w[lvl])
    btns.append(
      h(
        'button',
        {
          class: 'btn',
          onclick: () => {
            P.lvl = lvl - 1;
            save();
            plStart(lvl - 1, color, P.clock);
          },
        },
        `Bajar al nivel ${lvl}`,
      ),
    );
  btns.append(
    h(
      'button',
      {
        class: 'btn ghost',
        onclick: () => {
          plClose();
          setTab('arena');
        },
      },
      'Volver a Jugar',
    ),
  );
  const help = !clean
    ? h(
        'p',
        { class: 'muted', style: { fontSize: '14px' } },
        `Con ${cJoin([undos && `${undos} ${undos === 1 ? 'deshacer' : 'deshaceres'}`, hints && `${hints} ${hints === 1 ? 'pista' : 'pistas'}`].filter(Boolean))}. Sin ayudas, la victoria cuenta para los logros.`,
      )
    : null;
  root.append(
    h(
      'div',
      { class: 'result ls-result pl-res-' + res },
      h(
        'div',
        { class: 'ls-karen solo' },
        h('div', { class: 'kf full' }, R.fig.body),
        h(
          'div',
          { class: 'speech ls-say', onclick: () => R.ty.finish() },
          h('span', { class: 'm-name' }, MASCOT.name),
          p,
        ),
      ),
      h('div', { class: 'section-title' }, `Karen ${FREE_LV[lvl].name}, nivel ${lvl + 1}`),
      h('h2', null, res === 'win' ? '¡Ganaste!' : res === 'loss' ? 'Ganó Karen' : 'Tablas'),
      h('p', { class: 'muted' }, `${why} ${moves} ${moves === 1 ? 'jugada' : 'jugadas'}.`),
      help,
      h(
        'div',
        { class: 'stat-grid du-stats' },
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'v' }, String(P.w[lvl])),
          h('div', { class: 'l' }, 'Victorias'),
        ),
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'v' }, String(P.d[lvl])),
          h('div', { class: 'l' }, 'Tablas'),
        ),
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'v' }, String(P.l[lvl])),
          h('div', { class: 'l' }, 'Derrotas'),
        ),
      ),
      btns,
    ),
  );
  R.fig.pose(
    res === 'win'
      ? { mood: 'cheer', emote: 'sparkle', prop: 'crown' }
      : res === 'loss'
        ? { mood: 'happy', emote: 'heart' }
        : { mood: 'wave' },
  );
  const line =
    res === 'win'
      ? karenLine('freeWin')
      : res === 'draw'
        ? karenLine('freeDraw')
        : reason === 'time'
          ? karenLine('freeTimeLose')
          : reason === 'resign'
            ? karenLine('freeResign')
            : karenLine('freeLose');
  setTimeout(
    () => {
      if (PL === R && p.isConnected) R.ty.type(p, line, R.fig);
    },
    reduceMotion ? 0 : 450,
  );
  if (res === 'win') {
    Sound.play('gameWin', 0.1);
    haptic(40);
    setTimeout(() => celebrate(['--brass', '--violet', '#ffffff', '--good'], 100), 300);
  } else if (res === 'loss') Sound.play('gameLose', 0.15);
  else Sound.play('gameDraw', 0.1);
  window.scrollTo({ top: 0 });
}

function plAnalyze(game) {
  if (!game) return;
  plClose();
  setTab('analyze');
  const hd = (() => {
    const c = new Chess();
    c.load_pgn(game.pgn);
    return c.header();
  })();
  const d = new Date(game.date || Date.now());
  openGame({
    id: 'karen-' + hash(game.pgn),
    pgn: game.pgn,
    userColor: game.color,
    opp: `Karen nivel ${game.lvl + 1}`,
    oppRating: String(FREE_LV[game.lvl].elo),
    userResult: game.res,
    timeClass: 'Contra Karen',
    date: hd.Date || `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`,
  });
}

// Visión de tablero.
// 30 segundos: aparece una casilla y la tocas (con o sin el tablero al revés), o dices si es clara
// u oscura.
const VIS_MS = 30000;
function visCard() {
  const V = S.vis;
  return h(
    'button',
    { class: 'card ar-mini ar-anim', onclick: () => visOpen('coords') },
    h('span', { class: 'ar-ic vis-ic', 'aria-hidden': 'true' }, h('b', null, 'e4')),
    h('strong', null, 'Visión de tablero'),
    h(
      'small',
      null,
      V.c || V.l
        ? `Récord: ${Math.max(V.c || 0, V.cb || 0)} casillas`
        : 'Encuentra casillas contra el reloj',
    ),
  );
}

// Ejercicio de visión: encontrar casillas o decir si son claras u oscuras.
function visOpen(mode, black) {
  const root = plShell('vis');
  const V = S.vis,
    G = (PL = { kind: 'vis', mode, black: !!black, tok: {}, score: 0, run: 0, on: false });
  const modeSeg = h(
    'div',
    { class: 'seg', role: 'group', 'aria-label': 'Modo' },
    [
      ['coords', 'Encuentra la casilla'],
      ['color', '¿Clara u oscura?'],
    ].map(([m, t]) =>
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': mode === m ? 'true' : 'false',
          onclick: () => visOpen(m, G.black),
        },
        t,
      ),
    ),
  );
  const sideSeg =
    mode === 'coords'
      ? h(
          'div',
          { class: 'seg', role: 'group', 'aria-label': 'Lado' },
          [
            [false, 'Con blancas'],
            [true, 'Con negras'],
          ].map(([b, t]) =>
            h(
              'button',
              {
                type: 'button',
                'aria-pressed': G.black === b ? 'true' : 'false',
                onclick: () => visOpen(mode, b),
              },
              t,
            ),
          ),
        )
      : null;
  const best = mode === 'color' ? V.l || 0 : G.black ? V.cb || 0 : V.c || 0;
  G.target = h('div', { class: 'vis-target', 'aria-live': 'polite' }, '');
  G.scoreEl = h('div', { class: 'vis-score' }, h('span', null, 'Aciertos'), h('b', null, '0'));
  G.bar = h('div', { class: 'vis-bar' }, h('i'));
  const host = h('div', { class: 'vis-board' });
  const startBtn = h(
    'button',
    { class: 'btn primary big', onclick: () => visGo() },
    icon('i-play'),
    'Empezar',
  );
  root.append(
    h(
      'div',
      { class: 'ls-head' },
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Salir',
          onclick: () => {
            plClose();
            setTab('arena');
          },
        },
        icon('i-close'),
      ),
      h(
        'div',
        { class: 't' },
        h(
          'div',
          { class: 'ls-tl' },
          h('h2', null, 'Visión de tablero'),
          h('span', null, `Tu récord: ${best}`),
        ),
      ),
      vistaBtn(),
    ),
    h(
      'div',
      { class: 'vis-wrap' },
      h(
        'div',
        { class: 'vis-side' },
        h('div', { class: 'vis-opts' }, modeSeg, sideSeg),
        h('div', { class: 'vis-hud' }, G.scoreEl, G.target),
        G.bar,
      ),
      host,
      h('div', { class: 'vis-go' }, startBtn),
    ),
  );
  G.startBtn = startBtn;
  if (mode === 'coords') {
    G.board = new Board(host);
    G.board.wrap.classList.add('nocoords');
    if (G.black) G.board.flip('b');
    G.board.setPosition('8/8/8/8/8/8/8/8 w - - 0 1');
  } else {
    host.classList.add('vis-color');
    G.sq = h('div', { class: 'vis-sq', 'aria-hidden': 'true' });
    G.btns = h(
      'div',
      { class: 'vis-cbtns' },
      h('button', { class: 'vis-cbtn lt', onclick: () => visAnswer(false) }, 'Clara'),
      h('button', { class: 'vis-cbtn dk', onclick: () => visAnswer(true) }, 'Oscura'),
    );
    host.append(G.sq, G.btns);
  }
  G.onKey = e => {
    if (e.key === 'Escape') {
      plClose();
      setTab('arena');
    } else if (G.mode === 'color' && G.on && (e.key === 'ArrowLeft' || e.key === 'c'))
      visAnswer(false);
    else if (G.mode === 'color' && G.on && (e.key === 'ArrowRight' || e.key === 'o'))
      visAnswer(true);
  };
  document.addEventListener('keydown', G.onKey);
  G.target.textContent =
    mode === 'coords' ? 'Toca la casilla que aparezca aquí' : 'Di si la casilla es clara u oscura';
}

// Arranca los 30 segundos.
async function visGo() {
  const G = PL;
  if (!G || G.kind !== 'vis' || G.on) return;
  G.startBtn.hidden = true;
  G.score = 0;
  G.run = 0;
  G.scoreEl.querySelector('b').textContent = '0';
  const tok = (G.tok = {});
  G.target.classList.add('big');
  for (const n of ['3', '2', '1']) {
    G.target.textContent = n;
    G.target.classList.remove('pop');
    void G.target.offsetWidth;
    G.target.classList.add('pop');
    Sound.play('tick');
    await sleep(reduceMotion ? 300 : 650);
    if (PL !== G || G.tok !== tok) return;
  }
  Sound.play('whoosh');
  G.on = true;
  G.t0 = Date.now();
  const bar = G.bar.querySelector('i');
  bar.style.transition = 'none';
  bar.style.width = '100%';
  void bar.offsetWidth;
  bar.style.transition = `width ${VIS_MS}ms linear`;
  bar.style.width = '0%';
  if (G.board) G.board.setPick(sq => visPick(sq));
  visNext();
  const loop = () => {
    if (PL !== G || G.tok !== tok || !G.on) return;
    const left = VIS_MS - (Date.now() - G.t0);
    if (left <= 0) return visEnd();
    const s = Math.ceil(left / 1000);
    if (s <= 5 && s !== G.lastS) {
      G.lastS = s;
      Sound.play('tick');
      G.bar.classList.add('low');
    }
    G.visT = setTimeout(loop, 100);
  };
  loop();
}

// Siguiente casilla, distinta de la anterior.
function visNext() {
  const G = PL;
  let sq;
  do {
    sq = 'abcdefgh'[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8));
  } while (sq === G.cur);
  G.cur = sq;
  G.target.textContent = sq;
  G.target.classList.add('big');
  G.target.classList.remove('pop');
  void G.target.offsetWidth;
  G.target.classList.add('pop');
  if (G.sq) {
    G.sq.className = 'vis-sq';
    G.sq.textContent = '';
  }
}

const visDark = sq => ('abcdefgh'.indexOf(sq[0]) + +sq[1]) % 2 === 1; // a1 es oscura
function visGood() {
  const G = PL;
  G.score++;
  G.run++;
  const b = G.scoreEl.querySelector('b');
  b.textContent = String(G.score);
  b.classList.remove('bump');
  void b.offsetWidth;
  b.classList.add('bump');
  Sound.play('combo', 0, Math.min(12, G.run));
  haptic(8);
}

function visBad() {
  const G = PL;
  G.run = 0;
  Sound.play('wrong');
  haptic(50);
}

// Tocaste una casilla en el modo de coordenadas.
function visPick(sq) {
  const G = PL;
  if (!G || !G.on) return;
  const B = G.board;
  if (sq === G.cur) {
    B.mark(sq, 'good');
    B.ripple(sq, 'var(--good)');
    if (G.run >= 4) B.burst(sq);
    visGood();
    setTimeout(() => B.clearMarks(['good']), 260);
  } else {
    B.mark(sq, 'bad');
    B.mark(G.cur, 'hint');
    B.shake();
    visBad();
    setTimeout(() => B.clearMarks(['bad', 'hint']), 500);
  }
  visNext();
}

// Respondiste clara u oscura.
function visAnswer(dark) {
  const G = PL;
  if (!G || !G.on) return;
  const ok = visDark(G.cur) === dark;
  G.sq.className = 'vis-sq show ' + (visDark(G.cur) ? 'dk' : 'lt') + (ok ? ' ok' : ' ko');
  if (ok) visGood();
  else visBad();
  G.on = false;
  setTimeout(
    () => {
      if (PL === G && Date.now() - G.t0 < VIS_MS) {
        G.on = true;
        visNext();
      }
    },
    ok ? 180 : 520,
  );
}

// Fin del tiempo: marca y récord.
function visEnd() {
  const G = PL;
  if (!G) return;
  G.on = false;
  if (G.board) G.board.setPick(null);
  const V = S.vis,
    key = G.mode === 'color' ? 'l' : G.black ? 'cb' : 'c',
    before = V[key] || 0,
    rec = G.score > before;
  if (rec) V[key] = G.score;
  V.n = (V.n || 0) + 1;
  touchStreak();
  planMark('vision');
  save();
  G.target.classList.remove('big');
  G.target.textContent = rec ? `¡Récord! ${G.score}` : `${G.score} aciertos`;
  G.target.classList.remove('pop');
  void G.target.offsetWidth;
  G.target.classList.add('pop');
  G.startBtn.hidden = false;
  G.startBtn.lastChild.textContent = 'Otra vez';
  G.bar.classList.remove('low');
  if (rec && G.score) {
    Sound.play('levelup');
    celebrate(['--brass', '--violet', '--sq-light'], 80);
  } else Sound.play('done');
  const hd = $('#view-game .ls-tl span');
  if (hd) hd.textContent = `Tu récord: ${V[key] || 0}`;
}

// Repertorio.
// Las aperturas de la Escuela como líneas para repasar de memoria, con repaso espaciado (1, 3 y 7 días).
let REPS = null;

// Líneas del repertorio, sacadas de las lecciones de la Escuela.
function repList() {
  if (REPS) return REPS;
  REPS = [];
  for (const { b, l } of schAll()) {
    const s = l.steps.find(x => x.line && x.side && !x.play);
    if (!s) continue;
    const g = new Chess(),
      sans = [];
    for (const m of s.line.split(' ').filter(Boolean)) {
      const r = g.move(m, { sloppy: true });
      if (!r) break;
      sans.push(r.san);
    }
    REPS.push({ id: l.id, name: l.name, block: b.name, side: s.side, sans, notes: s.notes || {} });
  }
  return REPS;
}

// Líneas que toca repasar hoy.
function repDue() {
  const now = Date.now();
  return repList().filter(r => {
    const x = S.rep[r.id];
    return x && !x.m && x.d <= now;
  });
}

function repCard() {
  const due = repDue().length,
    mast = Object.values(S.rep).filter(x => x && x.m).length;
  return h(
    'button',
    { class: 'card ar-mini ar-anim', onclick: () => repOpen() },
    h('span', { class: 'ar-ic', 'aria-hidden': 'true' }, miniPiece('n', 'ar-pc')),
    due ? h('span', { class: 'ar-badge' }, String(due)) : null,
    h('strong', null, 'Repertorio'),
    h(
      'small',
      null,
      due
        ? `${due} ${due === 1 ? 'línea toca' : 'líneas tocan'} hoy`
        : mast
          ? `${mast} ${mast === 1 ? 'línea dominada' : 'líneas dominadas'}`
          : 'Aperturas de memoria',
    ),
  );
}

// Lista del repertorio con el estado de cada línea.
function repOpen() {
  const root = plShell('rep');
  PL = { kind: 'rep-list', tok: {} };
  const now = Date.now(),
    list = repList();
  root.append(
    h(
      'div',
      { class: 'ls-head' },
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Volver',
          onclick: () => {
            plClose();
            setTab('arena');
          },
        },
        icon('i-close'),
      ),
      h(
        'div',
        { class: 't' },
        h(
          'div',
          { class: 'ls-tl' },
          h('h2', null, 'Tu repertorio'),
          h('span', null, 'Aperturas de memoria'),
        ),
      ),
    ),
  );
  root.append(
    coachNote(
      'Juega la línea de memoria: yo hago las jugadas del otro lado. Si la haces sin errores, vuelve en 1, 3 y 7 días. Así se queda para siempre.',
      'point',
    ),
  );
  for (const side of ['w', 'b']) {
    const L = list.filter(r => r.side === side);
    if (!L.length) continue;
    root.append(
      h(
        'p',
        { class: 'section-title', style: { marginTop: '20px' } },
        side === 'w' ? 'Con blancas' : 'Con negras',
      ),
    );
    const box = h('div', { class: 'stack rep-list' });
    for (const r of L) {
      const x = S.rep[r.id],
        due = x && !x.m && x.d <= now,
        lv = x ? (x.m ? 4 : x.b) : 0;
      box.append(
        h(
          'button',
          {
            class: 'card rep-row' + (due ? ' due' : '') + (x && x.m ? ' mast' : ''),
            onclick: () => repTrain(r.id),
          },
          miniPiece(side === 'w' ? 'k' : 'k', 'rep-pc', side),
          h(
            'span',
            { class: 'rep-t' },
            h('strong', null, r.name),
            h(
              'small',
              null,
              x && x.m
                ? 'Dominada'
                : due
                  ? 'Toca hoy'
                  : x
                    ? `Vuelve ${repWhen(x.d)}`
                    : `${Math.ceil(r.sans.length / 2)} jugadas, ${r.block.toLowerCase()}`,
            ),
          ),
          h(
            'span',
            { class: 'rep-lv', 'aria-label': `Nivel ${lv} de 4` },
            [0, 1, 2, 3].map(i => h('i', { class: i < lv ? 'on' : '' })),
          ),
        ),
      );
    }
    root.append(box);
  }
}

function repWhen(t) {
  const d = Math.round((t - Date.now()) / DAY_MS);
  return d <= 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`;
}

// Practica una línea de memoria.
async function repTrain(id) {
  const r = repList().find(x => x.id === id);
  if (!r) return;
  const root = plShell('rep-train');
  const G = (PL = { kind: 'rep', r, g: new Chess(), i: 0, errs: 0, miss: 0, tok: {}, over: false });
  const cap = h('p'),
    fig = new KarenFig(KHEAD);
  fig.pose({ mood: 'point', prop: 'glasses' });
  G.say = (t, mood) => {
    cap.textContent = t;
    if (mood) fig.pose({ mood, prop: 'glasses' });
  };
  const host = h('div', { class: 'ls-board' });
  G.prog = h('div', { class: 'rep-prog' }, h('i'));
  root.append(
    h(
      'div',
      { class: 'ls-head' },
      h(
        'button',
        { class: 'icon-btn', 'aria-label': 'Volver', onclick: () => repOpen() },
        icon('i-close'),
      ),
      h(
        'div',
        { class: 't' },
        h(
          'div',
          { class: 'ls-tl' },
          h('h2', null, r.name),
          h('span', null, `Con ${r.side === 'w' ? 'blancas' : 'negras'}`),
        ),
      ),
      vistaBtn(),
    ),
    h(
      'div',
      { class: 'rep-wrap' },
      h(
        'div',
        { class: 'rep-side' },
        h(
          'div',
          { class: 'k-note rep-note' },
          h('div', { class: 'k-face', 'aria-hidden': 'true' }, fig.body),
          h('div', { class: 'speech k-say' }, h('span', { class: 'm-name' }, MASCOT.name), cap),
        ),
        G.prog,
      ),
      h('div', { class: 'ls-stage' }, host),
      (G.acts = h('div', { class: 'ls-acts' })),
    ),
  );
  G.board = new Board(host);
  G.board.flip(r.side);
  G.board.setPosition(G.g.fen());
  if (!reduceMotion) G.board.intro();
  G.board.onMove = (from, to, promo, dragged) => repUser(G.tok, from, to, promo, dragged);
  G.say(`Juega ${r.name.toLowerCase()} de memoria. Yo hago las jugadas del otro lado.`);
  await sleep(reduceMotion ? 100 : 700);
  if (PL === G) repStep(G.tok);
}

// Juega la respuesta del rival o te pasa el turno.
function repStep(tok) {
  const G = PL;
  if (!G || G.tok !== tok || G.over) return;
  const r = G.r;
  G.prog.firstChild.style.width = (100 * G.i) / r.sans.length + '%';
  if (G.i >= r.sans.length) return repEnd();
  const mine = (G.i % 2 === 0) === (r.side === 'w');
  if (mine) {
    G.board.setInteractive(true);
    return;
  }
  G.board.setInteractive(false);
  setTimeout(
    () => {
      if (PL !== G || G.tok !== tok) return;
      const m = G.g.move(r.sans[G.i]);
      G.i++;
      G.board.setPosition(G.g.fen(), { last: [m.from, m.to], animate: [m.from, m.to] });
      Sound.play(sfxForSan(m.san));
      if (r.notes[G.i - 1]) G.say(r.notes[G.i - 1], 'point');
      repStep(tok);
    },
    reduceMotion ? 120 : 520,
  );
}

// Compara tu jugada con la de la línea.
function repUser(tok, from, to, promo, dragged) {
  const G = PL;
  if (!G || G.tok !== tok || G.over) return;
  const before = G.g.fen(),
    mv = G.g.move({ from, to, promotion: promo || 'q' });
  if (!mv) return;
  const exp = G.r.sans[G.i];
  if (mv.san !== exp) {
    G.g.undo();
    G.board.setPosition(before, { last: G.board.last });
    G.errs++;
    G.miss++;
    G.board.shake();
    G.board.mark(from, 'bad');
    G.board.mark(to, 'bad');
    setTimeout(() => G.board.clearMarks(['bad']), 600);
    Sound.play('wrong');
    haptic(50);
    const em = new Chess(before).move(exp);
    if (G.miss >= 2 && em) {
      G.board.arrows([{ from: em.from, to: em.to, color: 'var(--good)' }]);
      G.say(`Aquí va ${es(em.san)}. Sigue la flecha.`, 'think');
    } else G.say(karenLine('repBad'), 'worry');
    return;
  }
  G.miss = 0;
  G.i++;
  G.board.arrows([]);
  G.board.setPosition(G.g.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
  Sound.play(sfxForSan(mv.san));
  G.board.mark(to, 'good');
  if (G.r.notes[G.i - 1]) G.say(G.r.notes[G.i - 1], 'happy');
  repStep(tok);
}

// Termina la línea y la mueve de caja según los errores.
function repEnd() {
  const G = PL;
  G.over = true;
  G.board.setInteractive(false);
  const r = G.r,
    x = S.rep[r.id] || { b: 0, d: 0, n: 0, m: false };
  x.n++;
  const perfect = G.errs === 0;
  let mastered = false;
  if (perfect) {
    if (x.b === 0 || x.d <= Date.now() + 36e5) {
      // aprendiéndola (caja 0) siempre sube; después, solo en su día
      if (x.b >= SRS_GRAD) {
        x.m = true;
        mastered = true;
      } else {
        x.b++;
        x.d = Date.now() + SRS_DAYS[Math.min(x.b, SRS_DAYS.length - 1)] * DAY_MS - 2 * 36e5;
      }
    }
  } else {
    x.b = 0;
    x.d = Date.now() + 3 * 36e5;
  }
  S.rep[r.id] = x;
  if (!repDue().length) planMark('rep');
  touchStreak();
  save();
  G.prog.firstChild.style.width = '100%';
  if (mastered) {
    G.say(karenLine('repDone', { line: r.name }), 'cheer');
    Sound.play('levelup');
    celebrate(['--brass', '--violet', '#ffffff'], 90);
  } else if (perfect) {
    G.say(karenLine('repGood') + ` Vuelve ${repWhen(x.d)}.`, 'cheer');
    Sound.play('correct');
    Sound.play('star', 0.15, x.b - 1);
    G.board.burst(G.board.last ? G.board.last[1] : 'e4', true);
  } else {
    G.say(
      `Terminaste con ${G.errs} ${G.errs === 1 ? 'error' : 'errores'}. Repítela: en unas horas vuelve.`,
      'think',
    );
    Sound.play('done');
  }
  G.acts.append(
    h('button', { class: 'btn primary', onclick: () => repTrain(r.id) }, 'Otra vez'),
    h('button', { class: 'btn', onclick: () => repOpen() }, 'Ver mi repertorio'),
  );
}

// Reto entre amigos.
// Cinco puzzles: los mismos para ti y para quien abra tu enlace. El enlace lleva tu resultado para comparar.
function retoCard() {
  return h(
    'button',
    { class: 'card ar-mini ar-anim', onclick: () => retoNew() },
    h('span', { class: 'ar-ic', 'aria-hidden': 'true' }, icon('i-flag')),
    h('strong', null, 'Reto entre amigos'),
    h('small', null, 'Mismos 5 puzzles, a ver quién gana'),
  );
}

// Cinco puzzles para un reto: de un poco más fáciles a un poco más difíciles que tu nivel.
function retoPick() {
  const all = Object.values(PUZ).filter(p => p.type !== 'threat'),
    base = clamp(Math.round(S.rating), 600, 1500),
    out = [];
  for (const d of [-200, -100, 0, 80, 160]) {
    const pool = all.filter(p => Math.abs(p.rating - (base + d)) <= 70 && !out.includes(p));
    const src = pool.length ? pool : all.filter(p => !out.includes(p));
    out.push(src[Math.floor(Math.random() * src.length)]);
  }
  return out;
}

const retoName = n =>
  String(n || '')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .trim()
    .slice(0, 20);

// Empieza un reto para mandarlo a alguien.
function retoNew() {
  if (schoolGated()) {
    toast('El reto se abre al terminar lo básico en la Escuela.');
    return;
  }
  const ps = retoPick();
  startSession({
    kind: 'reto',
    reto: { ids: ps.map(p => p.id), from: null },
    kicker: 'Reto entre amigos',
    title: 'Tú primero',
    puzzles: ps,
    hideTheme: true,
  });
}

// Lee el reto de un enlace. Viene de fuera, así que se valida todo.
function retoParse(hashStr) {
  const m = /^#reto=([a-z0-9.]{2,80})~(\d{1,2})~(\d{1,5})~(.{0,80})$/i.exec(hashStr || '');
  if (!m) return null;
  const ids = m[1].split('.').filter(id => PUZ[id] && PUZ[id].type !== 'threat');
  if (ids.length !== 5) return null;
  let name = '';
  try {
    name = retoName(decodeURIComponent(m[4]));
  } catch (e) {
    name = '';
  }
  return { ids, pts: clamp(+m[2], 0, 10) / 2, secs: +m[3], name: name || 'Tu amigo' };
}

function retoLink(ids, pts, ms) {
  const base = location.href.split('#')[0];
  return `${base}#reto=${ids.join('.')}~${Math.round(pts * 2)}~${Math.round(ms / 1000)}~${encodeURIComponent(retoName((S.profile && S.profile.name) || 'Jugador'))}`;
}

// Invitación que ve quien abre el enlace.
function retoInvite(R) {
  history.replaceState(null, '', location.href.split('#')[0]);
  schModal(
    `${R.name} te reta`,
    `Hizo ${String(R.pts).replace('.', ',')} de 5 en ${fmtClock(R.secs * 1000)} con estos cinco puzzles. ¿Le ganas? (No gasta vidas.)`,
    [
      [
        '¡Acepto el reto!',
        () =>
          startSession({
            kind: 'reto',
            reto: { ids: R.ids, from: R },
            kicker: `Reto de ${R.name}`,
            title: '¿Le ganas?',
            puzzles: R.ids.map(id => PUZ[id]),
            hideTheme: true,
          }),
        'primary',
      ],
      ['Ahora no'],
    ],
  );
}
// lo que va en la pantalla de resultado del reto
function retoResult(s0, pts, ms, btns, shareHost) {
  const R = s0.reto,
    link = retoLink(R.ids, pts, ms),
    me = String(pts).replace('.', ',');
  cntAdd('retos');
  save();
  let headline,
    note,
    verdict = null;
  if (R.from) {
    const them = R.from.pts,
      tms = R.from.secs * 1000;
    const win = pts > them || (pts === them && ms < tms),
      tie = pts === them && Math.abs(ms - tms) < 1000;
    verdict = tie ? 'tie' : win ? 'win' : 'loss';
    headline = tie ? '¡Empate!' : win ? `¡Le ganaste a ${R.from.name}!` : `Ganó ${R.from.name}`;
    note = `Tú: ${me}/5 en ${fmtClock(ms)}. ${R.from.name}: ${String(them).replace('.', ',')}/5 en ${fmtClock(tms)}.`;
  } else {
    headline = `${me} de 5`;
    note = 'Ahora manda el enlace: tu amigo juega los mismos cinco puzzles y ve tu resultado.';
  }
  const text =
    (R.from
      ? `Acepté el reto de ${R.from.name} en De Peón a Rey: ${me}/5 en ${fmtClock(ms)}. `
      : `Te reto en De Peón a Rey: hice ${me}/5 en ${fmtClock(ms)}. ¿Me ganas? `) + link;
  btns.append(
    h(
      'button',
      { class: 'btn primary', onclick: () => shareResult(null, shareHost, text) },
      icon('i-flag'),
      R.from ? 'Mandar mi resultado' : 'Retar a un amigo',
    ),
    shareHost,
    h('button', { class: 'btn', onclick: () => retoNew() }, 'Crear otro reto'),
  );
  return { headline, note, verdict };
}
