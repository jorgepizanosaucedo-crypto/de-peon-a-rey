// Analizador.
let AZ = {
  view: 'home',
  list: [],
  fetchErr: null,
  loading: false,
  analysis: null,
  idx: 0,
  running: null,
  pasteColor: 'auto',
  cache: {},
};
const DEPTHS = [
  [14, 'Rápido'],
  [18, 'Normal'],
  [22, 'Profundo'],
];
const AN_VER = 3; // versión del análisis: las partidas guardadas con una versión anterior se vuelven a revisar

// Clasificación de jugadas (estilo Chess.com, umbrales en % de probabilidad de ganar)
const CLS = {
  brilliant: { sym: '!!', name: 'Brillante', color: 'var(--c-brill)' },
  great: { sym: '!', name: 'Gran jugada', color: 'var(--c-great)' },
  best: { sym: '★', name: 'Mejor', color: 'var(--c-best)' },
  excellent: { sym: '✓', name: 'Excelente', color: 'var(--c-excellent)' },
  good: { sym: '✓', name: 'Buena', color: 'var(--c-good)' },
  book: { sym: '▤', name: 'Libro', color: 'var(--c-book)' },
  forced: { sym: '→', name: 'Forzada', color: 'var(--muted)' },
  inaccuracy: { sym: '?!', name: 'Imprecisión', color: 'var(--c-inacc)' },
  mistake: { sym: '?', name: 'Error', color: 'var(--c-mistake)' },
  miss: { sym: '✕', name: 'Oportunidad perdida', color: 'var(--c-miss)' },
  blunder: { sym: '??', name: 'Error grave', color: 'var(--c-blunder)' },
};
const CLS_ORDER = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];
const TRAIN = new Set(['mistake', 'miss', 'blunder']);
const SHINE = new Set(['brilliant', 'great']);
const MARKED = new Set(['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder']);
const CAT_ES = {
  hanging: 'Dejaste una pieza sin defensa',
  mate_allowed: 'Permitiste un mate',
  mate_missed: 'No viste un mate',
  missed_tactic: 'Se te pasó una táctica',
  allowed_tactic: 'Le diste una táctica a tu rival',
  plan: 'Había una jugada mejor',
};

// libro de aperturas (lichess-org/chess-openings, CC0), cargado cuando hace falta
let OPENINGS = null,
  openingsP = null;

// Clave de una posición en el libro: pieza por pieza, turno y enroques, sin contar jugadas.
const posKey = fen => hash(fen.split(' ').slice(0, 3).join(' '));

// Descarga el libro de aperturas una sola vez. Sin él, el análisis funciona pero no marca
// jugadas de libro.
function loadOpenings() {
  if (!openingsP)
    openingsP = (async () => {
      try {
        const r = await fetch('data/openings.json');
        if (!r.ok) return null;
        const d = await r.json();
        let book;
        if (d.keys) {
          book = new Set();
          for (let i = 0; i < d.keys.length; i += 7)
            book.add(d.keys.slice(i, i + 7).replace(/^0+(?=.)/, ''));
        } else book = new Set(d.book);
        OPENINGS = { book, names: d.names };
        return OPENINGS;
      } catch (e) {
        return null;
      }
    })();
  return openingsP;
}

// casillas desde las que `color` ataca `sq` (sin tener en cuenta clavadas)
function attackers(map, sq, color) {
  const f = sq.charCodeAt(0) - 97,
    r = +sq[1] - 1,
    out = [];
  const at = (ff, rr) =>
    ff >= 0 && ff < 8 && rr >= 0 && rr < 8 ? 'abcdefgh'[ff] + (rr + 1) : null;
  const pawnDir = color === 'w' ? -1 : 1;
  for (const df of [-1, 1]) {
    const s = at(f + df, r + pawnDir);
    if (s && map[s] === color + 'p') out.push(s);
  }
  for (const [df, dr] of [
    [1, 2],
    [2, 1],
    [-1, 2],
    [-2, 1],
    [1, -2],
    [2, -1],
    [-1, -2],
    [-2, -1],
  ]) {
    const s = at(f + df, r + dr);
    if (s && map[s] === color + 'n') out.push(s);
  }
  for (let df = -1; df <= 1; df++)
    for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      const s = at(f + df, r + dr);
      if (s && map[s] === color + 'k') out.push(s);
    }
  for (const [df, dr, kinds] of [
    [1, 0, 'rq'],
    [-1, 0, 'rq'],
    [0, 1, 'rq'],
    [0, -1, 'rq'],
    [1, 1, 'bq'],
    [1, -1, 'bq'],
    [-1, 1, 'bq'],
    [-1, -1, 'bq'],
  ]) {
    let ff = f + df,
      rr = r + dr;
    while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
      const s = 'abcdefgh'[ff] + (rr + 1),
        p = map[s];
      if (p) {
        if (p[0] === color && kinds.includes(p[1])) out.push(s);
        break;
      }
      ff += df;
      rr += dr;
    }
  }
  return out;
}
// material que se puede perder en `sq` de inmediato
function enPriseLoss(map, sq) {
  const p = map[sq];
  if (!p || p[1] === 'k') return 0;
  const me = p[0],
    opp = me === 'w' ? 'b' : 'w',
    v = VAL[p[1]];
  let atk = attackers(map, sq, opp);
  if (!atk.length) return 0;
  const def = attackers(map, sq, me);
  if (def.length) atk = atk.filter(s => map[s][1] !== 'k');
  if (!atk.length) return 0;
  if (!def.length) return v;
  const minAtk = Math.min(...atk.map(s => VAL[map[s][1]]));
  return Math.max(0, v - minAtk);
}
// Intercambio en una casilla (SEE) con jugadas legales (respeta clavadas y piezas que se descubren detrás):
// material que gana el bando que mueve si empieza a capturar en `sq` y sigue mientras le convenga.
const SEE_ORDER = { p: 1, n: 3, b: 3.1, r: 5, q: 9, k: 100 };

// Intercambio estático: cuánto gana quien mueve si empieza a capturar en esa casilla. Solo usa
// jugadas legales, así que respeta clavadas.
function seeOn(g, sq, depth = 0) {
  if (depth > 14) return 0;
  const caps = g
    .moves({ verbose: true })
    .filter(m => m.to === sq && m.captured && m.captured !== 'k');
  if (!caps.length) return 0;
  let m = caps[0];
  for (const x of caps) if (SEE_ORDER[x.piece] < SEE_ORDER[m.piece]) m = x;
  const gain = VAL[m.captured] + (m.promotion ? VAL[m.promotion] - 1 : 0);
  g.move(m);
  const back = seeOn(g, sq, depth + 1);
  g.undo();
  return Math.max(0, gain - back);
}
// piezas (no peones ni rey) de `color` que el rival podría ganar ahora mismo
function unsafePieces(fen, color) {
  const f = fen.split(' '),
    opp = color === 'w' ? 'b' : 'w';
  if (f[1] !== opp) {
    f[1] = opp;
    f[3] = '-';
  }
  let g;
  try {
    g = new Chess(f.join(' '));
  } catch (e) {
    return [];
  }
  const out = [],
    hit = new Set(
      g
        .moves({ verbose: true })
        .filter(m => m.captured)
        .map(m => m.to),
    ); // solo las casillas que el rival puede capturar
  for (const [sq, p] of Object.entries(parseFen(fen))) {
    if (p[0] !== color || p[1] === 'p' || p[1] === 'k' || !hit.has(sq)) continue;
    const v = seeOn(g, sq);
    if (v >= 1) out.push({ sq, p, v });
  }
  return out;
}
// Sacrificio (como lo entiende Chess.com): después de tu jugada queda al menos una pieza tuya que
// el rival puede ganar,
// no salvaste ninguna de las que ya colgaban y lo que arriesgas vale más que lo que capturaste.
// Cuenta tanto entregar la pieza que mueves (Ab5+ con el peón de a6 atacando) como dejar otra
// colgada a propósito (g3 dejando el caballo de d4).
function isSacrifice(A, i, color) {
  const fb = A.fens[i],
    fa = A.fens[i + 1];
  if (new Chess(fb).in_check()) return false;
  const mv = new Chess(fb).move(uciObj(A.ucis[i]));
  if (!mv || mv.promotion) return false;
  const before = unsafePieces(fb, color),
    after = unsafePieces(fa, color);
  if (!after.length || after.length < before.length) return false;
  const captured = mv.captured ? VAL[mv.captured] : 0;
  const risk = Math.max(...after.map(x => x.v));
  if (risk - captured < 1) return false;
  // Contraataque, no sacrificio: si el rival toma la pieza y aun así tú ganas de vuelta lo mismo
  // o más con una amenaza
  // que ya tenías (…a6 contra el caballo de b5 mientras te atacan el de c4), es un cambio. Con
  // jaque no cuenta:
  // el rival no tuvo opción (Ab5+ que descubre el ataque a la dama sí es brillante).
  const ga = new Chess(fa),
    opp = color === 'w' ? 'b' : 'w';
  if (!ga.in_check()) {
    const top = after.reduce((a, b) => (b.v > a.v ? b : a));
    const caps = ga.moves({ verbose: true }).filter(m => m.to === top.sq && m.captured);
    if (caps.length) {
      let m = caps[0];
      for (const x of caps) if (SEE_ORDER[x.piece] < SEE_ORDER[m.piece]) m = x;
      ga.move(m);
      if (unsafePieces(ga.fen(), opp).some(x => x.v >= top.v - 1)) return false;
    }
  }
  // una pieza que ya colgaba y sigue colgando solo cuenta la primera vez (no en cada jugada
  // mientras siga ahí)
  const same = after.every(x => before.some(y => y.sq === x.sq && y.p === x.p));
  if (same && i >= 2 && A.cls[i - 2] === 'brilliant') return false;
  return true;
}

// Jugadas que son la única buena pero cualquiera las ve: salir de jaque, recapturar, salvar una
// pieza. No merecen "gran jugada".
function isTrivialOnlyMove(A, i, prevErr) {
  const u = A.ucis[i],
    g = new Chess(A.fens[i]);
  if (g.in_check()) return true;
  // recaptura: normal en un cambio, salvo que castigue un error del rival (Chess.com la marca
  // como "!")
  if (i > 0 && !prevErr) {
    const pu = A.ucis[i - 1];
    const pm = parseFen(A.fens[i - 1]);
    if (pm[pu.slice(2, 4)] && pu.slice(2, 4) === u.slice(2, 4)) return true;
  }
  const mb = parseFen(A.fens[i]);
  if (enPriseLoss(mb, u.slice(0, 2)) >= 2 && !mb[u.slice(2, 4)]) return true; // salvar una pieza atacada
  // capturar una pieza que ya colgaba es trivial, salvo que castigue un error del rival
  // (Chess.com lo marca como "!")
  if (!prevErr && mb[u.slice(2, 4)] && enPriseLoss(mb, u.slice(2, 4)) >= 2) return true;
  return false;
}

// Dibuja la pestaña Analizar según AZ.view (buscar, lista, partida, errores o diagnóstico).
function renderAnalyze() {
  const root = $('#view-analyze');
  root.textContent = '';
  root.dataset.v = AZ.view;
  $('#app').classList.toggle('wide', AZ.view === 'analysis' && !!AZ.analysis && !!AZ.analysis.done);
  $('#app').classList.toggle(
    'live',
    AZ.view === 'analysis' && !!AZ.analysis && !AZ.analysis.done && !AZ.analysis.error,
  );
  // al cambiar de pantalla dentro del Analizador se empieza arriba
  if (AZ.shown !== AZ.view) {
    if (AZ.shown) window.scrollTo(0, 0);
    AZ.shown = AZ.view;
  }
  if (AZ.view === 'analysis' && AZ.analysis) return renderAnalysis(root);
  if (AZ.view === 'search') return renderSearch(root);
  if (AZ.view === 'list') return renderGameList(root);
  if (AZ.view === 'mine') return renderMineView(root);
  if (AZ.view === 'diag') return renderDiag(root);
  if (AZ.view === 'diag-run') return renderDiagRun(root);
  // formulario
  const set = S.settings;
  const openSample = () => {
    const sg = JSON.parse($('#sample-game').textContent);
    openGame(Object.assign({ id: 'sample', label: 'Partida de ejemplo' }, sg));
  };
  root.append(
    h(
      'h2',
      { style: { fontSize: '28px', fontWeight: 800, marginBottom: '6px' } },
      'Analiza tus partidas',
    ),
    h(
      'p',
      { class: 'muted', style: { marginTop: 0 } },
      'Stockfish revisa cada jugada en tu navegador, la clasifica (de brillante a error grave) y convierte tus errores en puzzles para practicar.',
    ),
    h(
      'div',
      { class: 'row', style: { marginBottom: '16px' } },
      h('button', { class: 'btn small', onclick: openSample }, 'Ver un análisis de ejemplo'),
      h(
        'span',
        { class: 'muted', style: { fontSize: '14px' } },
        'Una partida simulada de nivel 650.',
      ),
    ),
  );
  const mc = mineCard();
  if (mc) root.append(mc);
  const plat = h('div', { class: 'seg', role: 'group', 'aria-label': 'Plataforma' });
  for (const [k, label] of [
    ['chesscom', 'Chess.com'],
    ['lichess', 'Lichess'],
  ])
    plat.append(
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': set.platform === k ? 'true' : 'false',
          onclick: () => {
            set.platform = k;
            save();
            renderAnalyze();
          },
        },
        label,
      ),
    );
  const user = h('input', {
    type: 'text',
    id: 'az-user',
    value: set.user,
    placeholder: 'Tu usuario',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
  });
  const form = h(
    'form',
    {
      class: 'card stack',
      onsubmit: e => {
        e.preventDefault();
        fetchGames(user.value.trim());
      },
    },
    h('div', { class: 'row' }, plat),
    h('label', { class: 'field', for: 'az-user' }, 'Usuario', user),
    h(
      'div',
      { class: 'row' },
      h('button', { class: 'btn primary', type: 'submit' }, 'Buscar mis partidas'),
    ),
    AZ.fetchErr ? h('div', { class: 'notice bad' }, AZ.fetchErr) : null,
  );
  root.append(form);
  const cuts = [2, root.children.length];
  root.append(diagCard(user));
  cuts.push(root.children.length);

  // PGN
  const ta = h('textarea', {
    id: 'az-pgn',
    placeholder: '[Event "Live Chess"]\n1. e4 e5 2. Nf3 …',
    'aria-label': 'PGN de la partida',
  });
  const col = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tu color' });
  for (const [k, label] of [
    ['auto', 'Detectar'],
    ['w', 'Blancas'],
    ['b', 'Negras'],
  ])
    col.append(
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': AZ.pasteColor === k ? 'true' : 'false',
          onclick: () => {
            AZ.pasteColor = k;
            $$('button', col).forEach(b =>
              b.setAttribute('aria-pressed', b.textContent === label ? 'true' : 'false'),
            );
          },
        },
        label,
      ),
    );
  const fileLbl = h('label', { class: 'btn small', for: 'az-file' }, 'Subir archivo .pgn');
  const fileIn = h('input', {
    type: 'file',
    accept: '.pgn,text/plain',
    id: 'az-file',
    class: 'visually-hidden',
    onchange: async e => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 1e6) {
        toast('Ese archivo pesa demasiado para ser un PGN.');
        e.target.value = '';
        return;
      }
      ta.value = await f.text();
      fileLbl.textContent = f.name;
    },
  });
  root.append(
    h('p', { class: 'section-title', style: { marginTop: '24px' } }, 'O pega el PGN'),
    h(
      'div',
      { class: 'card stack' },
      h(
        'div',
        { class: 'muted', style: { fontSize: '14px' } },
        'En Chess.com: abre la partida → Compartir → PGN → Copiar. En Lichess: Compartir y exportar → PGN.',
      ),
      ta,
      h('div', { class: 'row' }, fileIn, fileLbl),
      h(
        'div',
        { class: 'row' },
        h('span', { style: { fontWeight: 700, fontSize: '14px' } }, 'Jugaste con'),
        col,
      ),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          { class: 'btn primary', onclick: () => analyzePasted(ta.value) },
          'Analizar PGN',
        ),
      ),
    ),
  );

  // profundidad
  const dseg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Profundidad del análisis' });
  for (const [d, label] of DEPTHS)
    dseg.append(
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': set.depth === d ? 'true' : 'false',
          onclick: () => {
            set.depth = d;
            save();
            renderAnalyze();
          },
        },
        label,
      ),
    );
  cuts.push(root.children.length);
  root.append(
    h('p', { class: 'section-title', style: { marginTop: '24px' } }, 'Profundidad del motor'),
    h(
      'div',
      { class: 'row' },
      dseg,
      h(
        'span',
        { class: 'muted', style: { fontSize: '14px' } },
        set.depth >= 22
          ? 'El más preciso. Puede tardar varios minutos en el celular.'
          : set.depth <= 14
            ? 'Rápido, pero se le escapan algunos errores.'
            : 'Recomendado: casi igual de preciso que Stockfish completo.',
      ),
    ),
  );

  // historial
  const hist = S.games.filter(g => g.v === 2);
  if (hist.length) {
    root.append(
      h('p', { class: 'section-title', style: { marginTop: '24px' } }, 'Partidas analizadas'),
    );
    const box = h('div', { class: 'games' });
    for (const g of hist.slice().reverse()) {
      const c = g.counts[g.userColor] || {};
      box.append(
        gameRow(
          g,
          () => {
            AZ.analysis = hydrate(g);
            AZ.idx = 0;
            AZ.view = 'analysis';
            renderAnalyze();
          },
          `Precisión ${g.accuracy}%, ${c.blunder || 0} graves, ${c.mistake || 0} errores${c.brilliant ? ' y ' + c.brilliant + ' brillante' + (c.brilliant > 1 ? 's' : '') : ''}`,
        ),
      );
    }
    root.append(box);
  }
  colSplit(root, 'cols-az', cuts);
}

// Renglón de una partida en la lista, con rival, ritmo y resultado.
function gameRow(g, onOpen, metaText) {
  const res = g.userResult || 'draw';
  return h(
    'div',
    { class: 'card game' },
    h('span', { class: 'res ' + res, 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'info' },
      h('div', { class: 'vs' }, `vs ${g.opp || '?'}${g.oppRating ? ' (' + g.oppRating + ')' : ''}`),
      h(
        'div',
        { class: 'meta' },
        metaText ||
          [
            g.userResult === 'win' ? 'Ganaste' : g.userResult === 'loss' ? 'Perdiste' : 'Tablas',
            g.timeClass,
            g.date,
          ]
            .filter(Boolean)
            .join(', '),
      ),
    ),
    h('button', { class: 'btn small', onclick: onOpen }, metaText ? 'Ver' : 'Analizar'),
  );
}
const USER_RE = /^[A-Za-z0-9_-]{2,30}$/; // usuarios de Chess.com y Lichess
async function fetchGames(user) {
  user = (user || '').trim();
  if (!user) {
    AZ.fetchErr = 'Escribe tu usuario.';
    return renderAnalyze();
  }
  if (!USER_RE.test(user)) {
    AZ.fetchErr = 'Ese usuario no es válido: solo letras, números, guion y guion bajo.';
    return renderAnalyze();
  }
  S.settings.user = user;
  save();
  AZ.fetchErr = null;
  AZ.view = 'search';
  AZ.search = { user, platform: S.settings.platform, step: 0, n: 0, t0: Date.now() };
  const srch = AZ.search;
  renderAnalyze();
  const step = o => {
    if (AZ.search === srch) searchStep(o);
  };
  try {
    const list =
      S.settings.platform === 'lichess'
        ? await fetchLichess(user, 25, step)
        : await fetchChessCom(user, 25, step);
    if (AZ.search !== srch) return; // la persona canceló o buscó otra cosa
    AZ.list = list;
    if (!AZ.list.length)
      throw userErr('No encontramos partidas recientes de ajedrez estándar para ese usuario.');
    await searchFound(srch, list);
    if (AZ.search !== srch) return;
    AZ.view = 'list';
    AZ.freshList = true;
  } catch (e) {
    if (AZ.search !== srch) return;
    AZ.view = 'home';
    Sound.play('nope');
    AZ.fetchErr =
      e && e.userMsg
        ? e.userMsg
        : e instanceof TypeError
          ? 'No se pudo conectar con ' +
            (S.settings.platform === 'lichess' ? 'Lichess' : 'Chess.com') +
            '. Revisa tu internet o pega el PGN abajo.'
          : e.message || 'Algo falló al buscar tus partidas.';
  }
  AZ.search = null;
  if (currentTab === 'analyze') renderAnalyze();
}

function userErr(msg) {
  const e = new Error(msg);
  e.userMsg = msg;
  return e;
}
// max: cuántas partidas traer (25 para la lista; el diagnóstico de Karen pide más). Para más de 25
// se revisan
// más meses hacia atrás, hasta dos años.
async function fetchChessCom(user, max = 25, step = () => {}) {
  const u = user.toLowerCase();
  const a = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/archives`);
  if (a.status === 404) throw userErr(`No existe el usuario "${user}" en Chess.com.`);
  if (!a.ok) throw userErr('Chess.com no respondió. Intenta de nuevo en un momento.');
  const { archives = [] } = await a.json();
  const out = [];
  step({ step: 1, months: archives.length });
  // solo se siguen direcciones de la API de Chess.com
  for (const url of archives
    .filter(x => typeof x === 'string' && x.startsWith('https://api.chess.com/pub/player/'))
    .slice(max > 25 ? -24 : -3)
    .reverse()) {
    step({ step: 2, month: url.split('/').slice(-2).join('-'), n: out.length });
    const r = await fetch(url);
    if (!r.ok) continue;
    const j = await r.json();
    for (const g of (j.games || []).slice().reverse()) {
      if (g.rules !== 'chess' || !g.pgn || !g.white || !g.black) continue;
      const white = String(g.white.username).toLowerCase() === u;
      const me = white ? g.white : g.black,
        op = white ? g.black : g.white;
      out.push({
        id: g.url || hash(g.pgn),
        pgn: g.pgn,
        userColor: white ? 'w' : 'b',
        opp: op.username,
        oppRating: op.rating,
        userRating: me.rating,
        userResult:
          me.result === 'win'
            ? 'win'
            : [
                  'agreed',
                  'repetition',
                  'stalemate',
                  'insufficient',
                  '50move',
                  'timevsinsufficient',
                ].includes(me.result)
              ? 'draw'
              : 'loss',
        timeClass:
          { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rápida', daily: 'Diaria' }[g.time_class] ||
          g.time_class,
        ts: g.end_time ? g.end_time * 1000 : 0,
        date: g.end_time
          ? new Date(g.end_time * 1000).toLocaleDateString('es-MX', {
              day: 'numeric',
              month: 'short',
            })
          : '',
      });
      if (out.length >= max) return out;
    }
  }
  return out;
}

// Últimas partidas de un usuario de Lichess (responde un JSON por línea).
async function fetchLichess(user, max = 25, step = () => {}) {
  const r = await fetch(
    `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&pgnInJson=true&opening=true`,
    { headers: { Accept: 'application/x-ndjson' } },
  );
  if (r.status === 404) throw userErr(`No existe el usuario "${user}" en Lichess.`);
  if (!r.ok) throw userErr('Lichess no respondió. Intenta de nuevo en un momento.');
  step({ step: 2, n: 0 });
  const text = await r.text();
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let g;
    try {
      g = JSON.parse(line);
    } catch (e) {
      continue;
    }
    if (g.variant !== 'standard' || !g.pgn) continue;
    const wn = ((g.players.white.user && g.players.white.user.name) || '').toLowerCase();
    const white = wn === user.toLowerCase();
    const me = white ? g.players.white : g.players.black,
      op = white ? g.players.black : g.players.white;
    out.push({
      id: 'li-' + g.id,
      pgn: g.pgn,
      userColor: white ? 'w' : 'b',
      opp: op.user ? op.user.name : op.aiLevel ? 'Stockfish nivel ' + op.aiLevel : 'Anónimo',
      oppRating: op.rating,
      userRating: me.rating,
      userResult: !g.winner ? 'draw' : g.winner === (white ? 'white' : 'black') ? 'win' : 'loss',
      timeClass:
        {
          bullet: 'Bullet',
          blitz: 'Blitz',
          rapid: 'Rápida',
          classical: 'Clásica',
          correspondence: 'Correspondencia',
          ultraBullet: 'UltraBullet',
        }[g.speed] || g.speed,
      ts: +g.createdAt || 0,
      date: new Date(g.createdAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }),
    });
  }
  return out;
}

// Lista de partidas encontradas.
function renderGameList(root) {
  root.append(
    h(
      'div',
      { class: 'play-head' },
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Volver',
          onclick: () => {
            AZ.view = 'home';
            renderAnalyze();
          },
        },
        icon('i-close'),
      ),
      h(
        'div',
        { class: 't' },
        h('div', { class: 'k' }, S.settings.platform === 'lichess' ? 'Lichess' : 'Chess.com'),
        h('h2', null, 'Partidas de ' + S.settings.user),
      ),
    ),
  );
  root.append(diagCard(null));
  root.append(
    h(
      'p',
      { class: 'muted' },
      'O revisa una por una. Empieza por una derrota: ahí están los errores que más puntos te cuestan.',
    ),
  );
  const box = h('div', { class: 'games' + (AZ.freshList ? ' deal' : '') });
  AZ.freshList = false;
  AZ.list.forEach((g, i) => {
    const r = gameRow(g, () => openGame(g));
    r.style.setProperty('--i', Math.min(i, 12));
    box.append(r);
  });
  root.append(box);
}
const PGN_MAX = 200000;

// Valida un PGN pegado a mano, deduce de qué color jugaste y lo analiza.
function analyzePasted(pgn) {
  pgn = (pgn || '').trim();
  if (pgn.length > PGN_MAX) {
    toast('Ese PGN es demasiado largo. Pega una sola partida.');
    return;
  }
  const c = new Chess();
  if (!pgn || !c.load_pgn(pgn, { sloppy: true }) || !c.history().length) {
    toast('No pude leer ese PGN. Revisa que esté completo.');
    return;
  }
  const hd = c.header();
  let color = AZ.pasteColor;
  const u = (S.settings.user || '').toLowerCase();
  if (color === 'auto') color = u && (hd.Black || '').toLowerCase() === u ? 'b' : 'w';
  const opp = color === 'w' ? hd.Black : hd.White;
  const res =
    hd.Result === '1/2-1/2'
      ? 'draw'
      : hd.Result === '1-0'
        ? color === 'w'
          ? 'win'
          : 'loss'
        : hd.Result === '0-1'
          ? color === 'b'
            ? 'win'
            : 'loss'
          : 'draw';
  openGame({
    id: 'pgn-' + hash(pgn),
    pgn,
    userColor: color,
    opp: opp || 'Rival',
    oppRating: color === 'w' ? hd.BlackElo : hd.WhiteElo,
    userResult: res,
    date: hd.Date && hd.Date !== '????.??.??' ? hd.Date : '',
  });
}
// reconstruye jugadas y posiciones a partir del PGN
function hydrate(G) {
  const c = new Chess();
  if (!c.load_pgn(G.pgn, { sloppy: true })) return null;
  const hd = c.header();
  const hist = c.history({ verbose: true });
  const start = new Chess(hd.FEN || undefined);
  const fens = [start.fen()],
    ucis = [],
    sans = [];
  for (const m of hist) {
    start.move(m);
    fens.push(start.fen());
    ucis.push(m.from + m.to + (m.promotion || ''));
    sans.push(m.san);
  }
  return Object.assign({}, G, { fens, ucis, sans });
}

const stripComments = pgn =>
  pgn
    .replace(/\{[^}]*\}/g, '')
    .replace(/\$\d+/g, '')
    .replace(/[ \t]+/g, ' ');
// Las primeras jugadas de la línea del motor (para que Karen explique qué pasaba y qué era mejor)
const PV_KEEP = 8;

// Guarda solo el principio de la línea del motor, para no llenar el almacenamiento.
const pvStr = pv =>
  Array.isArray(pv)
    ? pv
        .slice(0, PV_KEEP)
        .filter(u => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))
        .join(' ')
    : '';

// Abre una partida. Si ya se analizó con la misma profundidad la muestra al instante; si no, la
// revisa posición por posición.
async function openGame(g) {
  AZ.back = null;
  // una partida que Karen acaba de revisar en el diagnóstico se abre al instante (queda en memoria)
  const mem = AZ.cache[g.id];
  if (mem && mem.done) {
    AZ.analysis = mem;
    AZ.idx = 0;
    AZ.view = 'analysis';
    return renderAnalyze();
  }
  const prev = S.games.find(
    x => x.v === 2 && x.av === AN_VER && x.id === g.id && x.depth >= S.settings.depth,
  );
  if (prev) {
    AZ.analysis = hydrate(prev);
    AZ.idx = 0;
    AZ.view = 'analysis';
    return renderAnalyze();
  }
  const base = hydrate({
    v: 2,
    av: AN_VER,
    id: g.id,
    pgn: stripComments(g.pgn),
    userColor: g.userColor,
    opp: g.opp,
    oppRating: g.oppRating,
    userResult: g.userResult,
    timeClass: g.timeClass,
    date: g.date,
    depth: S.settings.depth,
  });
  if (!base || !base.ucis.length) {
    toast('No pude leer esa partida.');
    return;
  }
  const A = Object.assign(base, { cps: [], best: [], cps2: [], pvs: [], pcs: [], done: false });
  AZ.analysis = A;
  AZ.idx = 0;
  AZ.view = 'analysis';
  const token = {};
  AZ.running = token;
  renderAnalyze();
  loadOpenings();
  try {
    await engine.init();
  } catch (e) {
    AZ.running = null;
    A.error =
      'No se pudo iniciar Stockfish en este navegador. Prueba con Chrome, Edge, Firefox o Safari actualizados.';
    return renderAnalyze();
  }
  const t0 = Date.now();
  const lines = [];
  for (let i = 0; i < A.fens.length; i++) {
    if (AZ.running !== token) return;
    const ev = await engine.analyze(A.fens[i], A.depth, 2);
    A.cps[i] = Math.round(ev.cp);
    A.best[i] = ev.best;
    A.cps2[i] = ev.cp2 == null ? null : Math.round(ev.cp2);
    A.pvs[i] = pvStr(ev.pv);
    lines[i] = ev.lines || [];
    // La jugada hecha se mide desde la misma posición que la mejor (si no salió entre las dos
    // primeras líneas del motor,
    // se busca solo esa jugada). Así una jugada casi igual de buena no pierde puntos por el
    // "ruido" entre dos búsquedas.
    if (i > 0) {
      const k = i - 1,
        u = A.ucis[k],
        sgn = A.fens[k].split(' ')[1] === 'w' ? 1 : -1;
      const hit = lines[k].find(l => l.pv && l.pv[0] === u);
      if (u === A.best[k]) A.pcs[k] = A.cps[k];
      else if (hit) A.pcs[k] = Math.round(hit.cp);
      else if (wp(sgn * A.cps[k]) - wp(sgn * A.cps[i]) > 1) {
        const r = await engine.analyze(A.fens[k], A.depth, 1, u);
        if (AZ.running !== token) return;
        A.pcs[k] = Math.round(r.cp);
      } else A.pcs[k] = null;
    }
    updateProgress(i + 1, A.fens.length, Date.now() - t0);
  }
  await loadOpenings();
  await liveFinish(A);
  if (AZ.running !== token) return;
  AZ.running = null;
  // Karen lo cuenta en su globo, junto al tablero (con los errores nuevos que quedaron para practicar)
  A.added = finalizeAnalysis(A) || 0;
  Sound.play('done');
  renderAnalyze();
}

function updateProgress(done, total, ms) {
  const bar = $('#az-progress');
  const txt = $('#az-progress-txt');
  if (bar) bar.style.width = (100 * done) / total + '%';
  if (txt) {
    const mv = Math.ceil(done / 2),
      all = Math.ceil((total - 1) / 2),
      left = done > 3 ? Math.round(((ms / done) * (total - done)) / 1000) : null;
    txt.textContent =
      `Jugada ${Math.min(mv, all)} de ${all}.` +
      (left ? ` Faltan unos ${left < 60 ? left + ' s' : Math.ceil(left / 60) + ' min'}.` : '');
  }
}

// Cierra el análisis: clasifica, manda tus errores a la práctica y guarda una copia ligera.
function finalizeAnalysis(A) {
  classifyAnalysis(A);
  if (A.id === 'sample') return;
  const added = pushMine(A);
  if ((A.counts[A.userColor] || {}).brilliant) cntAdd('brill');
  cntAdd('az');
  // se guarda sin posiciones (se reconstruyen del PGN) y solo con las líneas del motor que Karen
  // usa para explicar
  const slim = Object.assign({}, A);
  delete slim.fens;
  delete slim.ucis;
  delete slim.sans;
  delete slim.error;
  if (Array.isArray(A.pvs)) {
    const need = pvNeeded(A);
    slim.pvs = A.pvs.map((p, i) => (need.has(i) ? p || '' : ''));
  }
  S.games = S.games.filter(g => g.v === 2 && g.id !== A.id);
  S.games.push(slim);
  if (S.games.length > 12) S.games = S.games.slice(-12);
  save();
  return added;
}
const ERRISH = new Set(['inaccuracy', 'mistake', 'miss', 'blunder']);

// Posiciones cuya línea del motor sí hay que guardar: las de los errores y la respuesta a cada uno.
function pvNeeded(A) {
  const need = new Set();
  (A.cls || []).forEach((c, i) => {
    if (ERRISH.has(c)) {
      need.add(i);
      need.add(i + 1);
    }
  });
  return need;
}
// Cada error de tu partida se vuelve un puzzle personal, con lo necesario para que Karen te lo
// explique después.
// Si la lista crece mucho (más de MINE_MAX) salen primero los ya corregidos y luego los más viejos.
function pushMine(A) {
  let added = 0;
  A.ucis.forEach((u, i) => {
    if (A.fens[i].split(' ')[1] !== A.userColor || !TRAIN.has(A.cls[i]) || !A.best[i]) return;
    const id = A.id + '#' + i;
    if (S.mine.some(m => m.id === id)) return;
    const pv = A.pvs ? A.pvs[i] || '' : '',
      ref = A.pvs ? A.pvs[i + 1] || '' : '';
    S.mine.push({
      id,
      fen: A.fens[i],
      best: A.best[i],
      bestCp: A.cps[i],
      played: u,
      prev: i > 0 ? A.ucis[i - 1] : null,
      moveNo: Math.floor(i / 2) + 1,
      opp: A.opp,
      cat: A.cats[i],
      cls: A.cls[i],
      gameId: A.id,
      cpA: A.cps[i + 1],
      pv,
      ref,
      ps: i > 0 ? A.sans[i - 1] : '',
      ply: i,
      date: A.date || '',
    });
    added++;
  });
  if (S.mine.length > MINE_MAX) {
    const pend = S.mine.filter(m => !m.mastered),
      room = Math.max(0, MINE_MAX - pend.length);
    const keep = new Set(
      [...pend.slice(-MINE_MAX), ...(room ? S.mine.filter(m => m.mastered).slice(-room) : [])].map(
        m => m.id,
      ),
    );
    S.mine = S.mine.filter(m => keep.has(m.id));
  }
  return added;
}

// Pone la clase de cada jugada (brillante, mejor, error…) y calcula la precisión de los dos.
function classifyAnalysis(A) {
  const n = A.ucis.length;
  A.cls = [];
  A.cats = [];
  const accs = [];
  let inBook = !!OPENINGS;
  A.opening = null;
  for (let i = 0; i < n; i++) {
    const color = A.fens[i].split(' ')[1];
    const sgn = color === 'w' ? 1 : -1;
    const isBest = A.ucis[i] === A.best[i];
    const wb = wp(sgn * A.cps[i]);
    // la jugada hecha: lo que vale la posición después (búsqueda del rival) o, si es mejor, lo
    // que vale buscada desde la misma
    // posición que la mejor (A.pcs). Se queda la más favorable para no castigar el "ruido" del motor.
    const pc = A.pcs && A.pcs[i] != null ? wp(sgn * A.pcs[i]) : null;
    const wa = isBest
      ? Math.max(wb, wp(sgn * A.cps[i + 1]))
      : Math.max(wp(sgn * A.cps[i + 1]), pc == null ? -1 : pc);
    const prevErr = i > 0 && ['mistake', 'blunder', 'miss'].includes(A.cls[i - 1]);
    const drop = isBest ? 0 : Math.max(0, wb - wa);
    accs[i] = clamp(
      103.1668100711649 * Math.exp(-0.04354415386753951 * drop) - 3.166924740191411 + 1,
      0,
      100,
    );
    let c = null;
    if (inBook) {
      const k = posKey(A.fens[i + 1]);
      if (OPENINGS.book.has(k)) {
        c = 'book';
        if (OPENINGS.names[k]) A.opening = OPENINGS.names[k];
      } else inBook = false;
    }
    if (!c) {
      if (new Chess(A.fens[i]).moves().length === 1) c = 'forced';
      else if (drop >= 20) c = 'blunder';
      else if (drop >= 10) c = 'mistake';
      else if (drop >= 5) c = 'inaccuracy';
      // Oportunidad perdida: no aprovechaste el error del rival, pero quedaste más o menos
      // como antes de ese error.
      // Si además empeoraste la posición, cuenta como error o error grave (igual que Chess.com).
      if (
        c &&
        c !== 'forced' &&
        drop >= 10 &&
        prevErr &&
        wb >= 60 &&
        wa >= wp(sgn * A.cps[i - 1]) - 5
      )
        c = 'miss';
      if (!c) {
        if ((isBest || drop < 3) && wa >= 45 && wb <= 97 && isSacrifice(A, i, color))
          c = 'brilliant';
        else if (
          isBest &&
          A.cps2[i] != null &&
          wb - wp(sgn * A.cps2[i]) >= 15 &&
          wb > 8 &&
          wb <= 92 &&
          !isTrivialOnlyMove(A, i, prevErr)
        )
          c = 'great';
        else if (isBest || drop <= 1) c = 'best';
        else if (drop < 2.5) c = 'excellent';
        else c = 'good';
      }
    }
    A.cls[i] = c;
    A.cats[i] = TRAIN.has(c) ? categorize(A, i, color) : null;
  }
  // Precisión como la calcula Lichess: media ponderada por volatilidad + media armónica
  const wps = A.cps.map(cp => wp(cp));
  const win = clamp(Math.floor(wps.length / 10), 2, 8);
  const windows = [];
  for (let k = 0; k < win - 2; k++) windows.push(wps.slice(0, win));
  for (let k = 0; k + win <= wps.length; k++) windows.push(wps.slice(k, k + win));
  const sd = xs => {
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length);
  };
  const weights = windows.map(xs => clamp(sd(xs), 0.5, 12));
  const gameAcc = color => {
    const idx = [];
    for (let i = 0; i < n; i++) if (A.fens[i].split(' ')[1] === color) idx.push(i);
    if (!idx.length) return 0;
    let ws = 0,
      wsum = 0;
    for (const i of idx) {
      const wgt = weights[i] || 1;
      ws += accs[i] * wgt;
      wsum += wgt;
    }
    const harm = idx.length / idx.reduce((a, i) => a + 1 / Math.max(accs[i], 1), 0);
    return Math.round((ws / wsum + harm) / 2);
  };
  A.accuracy = gameAcc(A.userColor);
  A.oppAccuracy = gameAcc(A.userColor === 'w' ? 'b' : 'w');
  A.counts = { w: {}, b: {} };
  const cats = {};
  A.ucis.forEach((_, i) => {
    const color = A.fens[i].split(' ')[1];
    const c = A.cls[i];
    A.counts[color][c] = (A.counts[color][c] || 0) + 1;
    if (color === A.userColor && A.cats[i]) cats[A.cats[i]] = (cats[A.cats[i]] || 0) + 1;
  });
  A.catCounts = cats;
  A.done = true;
}

// Explica un error: pieza colgada, mate permitido, táctica que no viste…
function categorize(A, i, color) {
  const sgn = color === 'w' ? 1 : -1;
  const before = sgn * A.cps[i],
    after = sgn * A.cps[i + 1];
  if (after <= -9000 && before > -9000) return 'mate_allowed';
  if (before >= 9000 && after < 9000) return 'mate_missed';
  const reply = A.best[i + 1];
  if (reply) {
    const g = new Chess(A.fens[i + 1]);
    const r = g.move(uciObj(reply));
    if (r && r.captured && balanceFor(A.fens[i], color) - balanceFor(g.fen(), color) >= 2)
      return 'hanging';
  }
  if (A.best[i]) {
    const g2 = new Chess(A.fens[i]);
    const b = g2.move(uciObj(A.best[i]));
    if (
      b &&
      (/[+#]/.test(b.san) ||
        (b.captured && (VAL[b.captured] >= 3 || enPriseLoss(parseFen(A.fens[i]), b.to) >= 1)))
    )
      return 'missed_tactic';
  }
  if (reply) {
    const g3 = new Chess(A.fens[i + 1]);
    const r3 = g3.move(uciObj(reply));
    if (r3 && (r3.captured || /[+#]/.test(r3.san))) return 'allowed_tactic';
  }
  return 'plan';
}

function clsChip(c) {
  const k = CLS[c];
  return h('span', { class: 'cls-chip', style: { background: k.color } }, k.sym);
}
let azBoard = null;

// Pantalla de una partida revisada: tablero, barra, comentario, resumen, gráfica y lista de jugadas.
function renderAnalysis(root) {
  const A = AZ.analysis;
  const userName = A.userColor === 'w' ? 'blancas' : 'negras';
  root.append(
    h(
      'div',
      { class: 'play-head' },
      h(
        'button',
        {
          class: 'icon-btn',
          'aria-label': 'Volver',
          onclick: () => {
            AZ.running = null;
            AZ.line = null;
            AZ.view = AZ.back || (AZ.list.length ? 'list' : 'home');
            AZ.back = null;
            renderAnalyze();
          },
        },
        icon('i-close'),
      ),
      h(
        'div',
        { class: 't' },
        h('div', { class: 'k' }, `Tú con ${userName}${A.date ? ', ' + A.date : ''}`),
        h('h2', null, `vs ${A.opp || 'Rival'}`),
      ),
      A.done ? vistaBtn() : null,
    ),
  );
  if (A.error) {
    root.append(h('div', { class: 'notice bad' }, A.error));
    return;
  }
  if (!A.done) {
    renderLive(root, A);
    return;
  }
  const grid = h('div', { class: 'az-grid' });
  const left = h('div', { class: 'az-left' });
  const right = h('div', { class: 'az-right' });
  grid.append(left, azCoachBox(), right);
  root.append(grid);

  // izquierda: tablero y navegación; Karen comenta debajo (en pantallas anchas, junto al tablero)
  // barra de evaluación a la izquierda del tablero (las blancas del lado de las blancas)
  const host = h('div', { class: 'az-board' }),
    bh = h('div', { class: 'az-bh' });
  AZ.evalEl = h(
    'div',
    {
      class: 'evalbar' + (A.userColor === 'b' ? ' flip' : ''),
      role: 'img',
      'aria-label': 'Evaluación',
    },
    h('div', { class: 'fill' }),
    h('span', { class: 'lbl' }),
  );
  host.append(AZ.evalEl, bh);
  // franjas de jugadores (como en Chess.com): arriba tu rival, abajo tú, con lo que cada quien
  // ha capturado
  const oc = A.userColor === 'w' ? 'b' : 'w';
  AZ.strips = {
    [oc]: azStrip(A.opp || 'Rival', A.oppRating, oc),
    [A.userColor]: azStrip((S.profile && S.profile.name) || 'Tú', null, A.userColor, true),
  };
  left.append(AZ.strips[oc], host, AZ.strips[A.userColor]);
  azBoard = new Board(bh);
  azBoard.flip(A.userColor);
  azBoard.onMove = (f, t, pr, dr) => azVarMove(f, t, pr, dr);
  AZ.var = null;
  azBoard.noKeys = true; // las flechas del teclado recorren la partida
  azStop();
  AZ.playBtn = h(
    'button',
    {
      class: 'btn play',
      'aria-label': 'Reproducir la partida',
      title: 'Reproducir (espacio)',
      onclick: () => azTogglePlay(),
    },
    icon('i-play'),
  );
  left.append(
    h(
      'div',
      { class: 'navrow' },
      h(
        'button',
        { class: 'btn', 'aria-label': 'Inicio', title: 'Inicio', onclick: () => goto(0) },
        icon('i-first'),
      ),
      h(
        'button',
        {
          class: 'btn',
          'aria-label': 'Jugada anterior',
          title: 'Anterior (←)',
          onclick: () => goto(AZ.idx - 1),
        },
        icon('i-prev'),
      ),
      AZ.playBtn,
      h(
        'button',
        {
          class: 'btn',
          'aria-label': 'Jugada siguiente',
          title: 'Siguiente (→)',
          onclick: () => goto(AZ.idx + 1),
        },
        icon('i-next'),
      ),
      h(
        'button',
        { class: 'btn', 'aria-label': 'Final', title: 'Final', onclick: () => goto(A.ucis.length) },
        icon('i-last'),
      ),
    ),
    (AZ.varEl = h('div', { class: 'az-var', hidden: true, 'aria-live': 'polite' })),
    h(
      'p',
      { class: 'az-var-tip muted' },
      'Mueve las piezas en el tablero para probar otras jugadas: Stockfish te dice cómo queda.',
    ),
  );

  // derecha: resumen
  if (A.opening)
    right.append(
      h(
        'div',
        { class: 'opening' },
        h('span', { class: 'section-title' }, 'Apertura'),
        h('div', null, A.opening),
      ),
    );
  right.append(
    h(
      'div',
      { class: 'acc-row' },
      h(
        'div',
        { class: 'card' },
        h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Tu precisión'),
        h('div', { class: 'v' }, A.accuracy + '%'),
      ),
      h(
        'div',
        { class: 'card' },
        h(
          'div',
          { class: 'muted', style: { fontSize: '13px' } },
          `Precisión de ${A.opp || 'tu rival'}`,
        ),
        h('div', { class: 'v' }, A.oppAccuracy + '%'),
      ),
    ),
  );
  const me = A.counts[A.userColor] || {},
    op = A.counts[A.userColor === 'w' ? 'b' : 'w'] || {};
  const tbl = h(
    'div',
    { class: 'card cls-table', role: 'table', 'aria-label': 'Resumen de la revisión' },
    h(
      'div',
      { class: 'cls-row head', role: 'row' },
      h('span', null, ''),
      h('span', null, 'Tú'),
      h('span', null, 'Rival'),
    ),
  );
  for (const c of CLS_ORDER) {
    tbl.append(
      h(
        'div',
        { class: 'cls-row', role: 'row' },
        h('span', { class: 'cls-name' }, clsChip(c), CLS[c].name),
        h(
          'span',
          { class: 'mono' + (me[c] ? '' : ' zero'), style: me[c] ? { color: CLS[c].color } : null },
          String(me[c] || 0),
        ),
        h('span', { class: 'mono' + (op[c] ? '' : ' zero') }, String(op[c] || 0)),
      ),
    );
  }
  right.append(
    h('p', { class: 'section-title', style: { marginTop: '18px' } }, 'Resumen de la revisión'),
    tbl,
  );
  right.append(
    h('p', { class: 'section-title', style: { marginTop: '18px' } }, 'Ventaja durante la partida'),
    evalGraph(A),
  );

  // momentos
  const mine = i => A.fens[i].split(' ')[1] === A.userColor;
  const shines = A.ucis.map((u, i) => i).filter(i => mine(i) && SHINE.has(A.cls[i]));
  const errs = A.ucis.map((u, i) => i).filter(i => mine(i) && TRAIN.has(A.cls[i]));
  const moment = i => {
    const c = A.cls[i];
    return h(
      'button',
      {
        class: 'moment',
        'data-i': i,
        onclick: () => {
          goto(i, !SHINE.has(c));
          if (window.innerWidth < 960)
            azBoard.wrap.scrollIntoView({
              block: 'start',
              behavior: reduceMotion ? 'auto' : 'smooth',
            });
        },
      },
      h('span', { class: 'sym', style: { background: CLS[c].color } }, CLS[c].sym),
      h(
        'span',
        { class: 't1' },
        `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '…'} ${es(A.sans[i])} · ${CLS[c].name}`,
      ),
      h(
        'span',
        { class: 't2' },
        SHINE.has(c)
          ? c === 'brilliant'
            ? 'Sacrificaste material y era de las mejores jugadas.'
            : 'Era la única jugada buena en esa posición.'
          : `${reasonOf(A, i)}Mejor: ${es(sanOf(A.fens[i], A.best[i]))}`,
      ),
    );
  };
  const mbox = h('div', { class: 'stack', id: 'az-moments' });
  if (shines.length) {
    mbox.append(
      h(
        'p',
        { class: 'section-title', style: { margin: '12px 0 0' } },
        `Tus mejores jugadas (${shines.length})`,
      ),
    );
    shines.forEach(i => mbox.append(moment(i)));
  }
  mbox.append(
    h(
      'p',
      { class: 'section-title', style: { margin: '12px 0 0' } },
      `Tus errores (${errs.length})`,
    ),
  );
  if (!errs.length)
    mbox.append(
      h(
        'div',
        { class: 'notice good' },
        'Sin errores en esta partida. Revisa las imprecisiones en la lista de jugadas.',
      ),
    );
  errs.forEach(i => mbox.append(moment(i)));
  right.append(mbox);
  if (A.id === 'sample' && errs.length)
    right.append(
      h(
        'div',
        { class: 'notice', style: { marginTop: '12px' } },
        'Con tus partidas reales, cada uno de estos errores se convierte en un puzzle en "Tu entrenamiento".',
      ),
    );
  const pend = S.mine.filter(m => m.gameId === A.id && !m.mastered);
  if (pend.length)
    right.append(
      h(
        'div',
        { class: 'row', style: { marginTop: '12px' } },
        h(
          'button',
          { class: 'btn brass', onclick: () => startMine(shuffle(pend).slice(0, 5)) },
          `Entrenar estos errores (${pend.length})`,
        ),
        h(
          'span',
          { class: 'muted', style: { fontSize: '14px' } },
          'También quedan en "Tu entrenamiento".',
        ),
      ),
    );

  // jugadas
  const ml = h('div', { class: 'card movelist', id: 'az-moves' });
  A.sans.forEach((s, i) => {
    if (i % 2 === 0) ml.append(h('span', { class: 'mn' }, Math.floor(i / 2) + 1 + '.'));
    const c = A.cls[i];
    const mark = MARKED.has(c);
    ml.append(
      h(
        'button',
        {
          'data-i': i + 1,
          style: mark ? { color: CLS[c].color } : null,
          title: CLS[c].name,
          onclick: () => goto(i + 1),
        },
        es(s) + (mark ? CLS[c].sym : ''),
      ),
    );
  });
  right.append(
    h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Jugadas'),
    ml,
    h(
      'p',
      { class: 'credits' },
      `Analizado con ${engine.name || 'Stockfish'} a profundidad ${A.depth}. Categorías al estilo Chess.com; la precisión usa la fórmula de Lichess. Aperturas: base abierta de Lichess.`,
    ),
  );
  // Karen empieza por tu primer error (con un resumen) o, si no hubo, por el resumen de la partida
  const first = errs[0] != null ? errs[0] : null;
  if (first != null) {
    const n = c => errs.filter(i => A.cls[i] === c).length,
      bl = n('blunder'),
      mi = n('mistake'),
      ms = n('miss');
    AZ.coachIntro =
      'Encontré ' +
      cJoin(
        [
          bl && `${bl} ${bl > 1 ? 'errores graves' : 'error grave'}`,
          mi && `${mi} ${mi > 1 ? 'errores' : 'error'}`,
          ms && `${ms} ${ms > 1 ? 'oportunidades perdidas' : 'oportunidad perdida'}`,
        ].filter(Boolean),
      ) +
      (A.added ? `; ${A.added > 1 ? 'ya están' : 'ya está'} en tu práctica` : '') +
      (errs.length > 1 ? '. Empecemos por el primero.' : '. Míralo:');
    A.added = 0;
    goto(first, true);
  } else goto(0);
}

// Va a la posición i. Con showBefore enseña la posición previa con la jugada hecha y la mejor.
function goto(i, showBefore, auto) {
  const A = AZ.analysis;
  if (!A || !azBoard) return;
  if (!auto) azStop();
  if (AZ.var) azVarClear();
  azBoard.setInteractive(true); // desde cualquier posición puedes probar otra jugada
  if (AZ.line) AZ.line = null; // detiene una línea que se estaba mostrando
  if (showBefore) {
    // posición antes de la jugada i, con la jugada hecha (roja) y la mejor (verde)
    AZ.idx = i;
    AZ.before = true;
    azBoard.setPosition(A.fens[i], {
      last: i > 0 ? [A.ucis[i - 1].slice(0, 2), A.ucis[i - 1].slice(2, 4)] : null,
    });
    azEval(A, i);
    const arr = [{ from: A.ucis[i].slice(0, 2), to: A.ucis[i].slice(2, 4), color: 'var(--bad)' }];
    if (A.best[i] && A.best[i] !== A.ucis[i])
      arr.push({ from: A.best[i].slice(0, 2), to: A.best[i].slice(2, 4), color: 'var(--good)' });
    azBoard.arrows(arr);
    azCoach(i, true);
    markCurrent(i + 1, i);
    return;
  }
  i = clamp(i, 0, A.ucis.length);
  const prevIdx = AZ.idx;
  AZ.idx = i;
  AZ.before = false;
  const last = i > 0 ? [A.ucis[i - 1].slice(0, 2), A.ucis[i - 1].slice(2, 4)] : null;
  // un paso: se anima la pieza (hacia adelante o de regreso) y suena según la jugada
  let anim = null;
  if (i === prevIdx + 1) anim = [A.ucis[i - 1].slice(0, 2), A.ucis[i - 1].slice(2, 4)];
  else if (i === prevIdx - 1) anim = [A.ucis[i].slice(2, 4), A.ucis[i].slice(0, 2)];
  azBoard.setPosition(A.fens[i], { last, animate: anim });
  azEval(A, i);
  const step = i === prevIdx + 1;
  if (step) {
    Sound.play(sfxForSan(A.sans[i - 1]));
    const fx = CLS_SFX[A.cls[i - 1]];
    if (fx) Sound.play(fx, fx === 'brilliantFx' || fx === 'greatFx' ? 0.04 : 0.14);
  } else if (i !== prevIdx) Sound.play('move');
  if (i > 0) {
    const c = A.cls[i - 1];
    // un paso hacia adelante: la insignia llega con su animación (la de brillante aparece
    // grande y vuela a su casilla)
    if (step && c !== 'book' && c !== 'forced')
      azBoard.classFx(A.ucis[i - 1].slice(2, 4), c, CLS[c].sym, CLS[c].color);
    else azBoard.badge(A.ucis[i - 1].slice(2, 4), CLS[c].sym, CLS[c].color, 'cls-' + c);
    if (
      !SHINE.has(c) &&
      c !== 'best' &&
      c !== 'book' &&
      c !== 'forced' &&
      A.best[i - 1] &&
      A.best[i - 1] !== A.ucis[i - 1]
    ) {
      azBoard.arrows([
        { from: A.best[i - 1].slice(0, 2), to: A.best[i - 1].slice(2, 4), color: 'var(--good)' },
      ]);
    }
  }
  azCoach(i - 1, false);
  markCurrent(i, null);
  if (i === A.ucis.length && i > 0) azGameEnd(A, step);
}
// franja de un jugador: inicial, nombre, elo, piezas capturadas y ventaja de material
function azStrip(name, rating, color, me) {
  return h(
    'div',
    { class: 'az-pl' + (me ? ' me' : '') },
    h(
      'span',
      { class: 'av ' + color, 'aria-hidden': 'true' },
      String(name).trim().charAt(0).toUpperCase() || '?',
    ),
    h('b', null, String(name).slice(0, 30)),
    rating && /^\d{2,4}$/.test(String(rating))
      ? h('span', { class: 'rt' }, '(' + rating + ')')
      : null,
    h('span', { class: 'cap' }),
    h('span', { class: 'adv' }),
  );
}

// Franjas de los jugadores con lo que ha capturado cada uno.
function azStrips(fen) {
  if (!AZ.strips) return;
  const full = { p: 8, n: 2, b: 2, r: 2, q: 1 },
    have = { w: {}, b: {} };
  for (const pc of Object.values(parseFen(fen))) have[pc[0]][pc[1]] = (have[pc[0]][pc[1]] || 0) + 1;
  const bal = balanceFor(fen, 'w');
  for (const side of ['w', 'b']) {
    const el = AZ.strips[side];
    if (!el || !el.isConnected) continue;
    const opp = side === 'w' ? 'b' : 'w',
      cap = el.querySelector('.cap'),
      adv = el.querySelector('.adv');
    cap.textContent = '';
    for (const t of ['q', 'r', 'b', 'n', 'p'])
      for (let k = Math.max(0, full[t] - (have[opp][t] || 0)); k > 0; k--)
        cap.append(miniPiece(t, 'az-cap-pc', opp));
    const mine = side === 'w' ? bal : -bal;
    adv.textContent = mine > 0 ? '+' + mine : '';
  }
}
const CLS_SFX = {
  brilliant: 'brilliantFx',
  great: 'greatFx',
  blunder: 'blunderFx',
  mistake: 'mistakeFx',
  miss: 'missFx',
};
// barra de evaluación: cuánto de la barra es de las blancas (probabilidad de ganar) y el número
// del lado que va ganando
function azEval(A, i) {
  azStrips(A.fens[i]);
  const el = AZ.evalEl;
  if (!el || !el.isConnected) return;
  const cp = A.cps[i];
  if (cp == null) return;
  const g = new Chess(A.fens[i]);
  const mated = g.in_checkmate();
  const pct = mated ? (g.turn() === 'w' ? 0 : 100) : clamp(wp(cp), 3, 97);
  el.querySelector('.fill').style.height = pct + '%';
  const mate =
    Math.abs(cp) >= 9000 && !mated ? Math.max(1, Math.round((10000 - Math.abs(cp)) / 10)) : null;
  const txt = mated
    ? g.turn() === 'w'
      ? '0-1'
      : '1-0'
    : mate
      ? 'M' + mate
      : (Math.abs(cp) / 100).toFixed(Math.abs(cp) >= 1000 ? 0 : 1);
  const lbl = el.querySelector('.lbl');
  lbl.textContent = txt;
  const whiteAhead = mated ? g.turn() === 'b' : cp >= 0;
  el.classList.toggle('w-ahead', whiteAhead);
  el.setAttribute(
    'aria-label',
    'Evaluación: ' + (whiteAhead ? 'ventaja blancas ' : 'ventaja negras ') + txt,
  );
}
// final de la partida en el análisis: corona al que ganó, rey caído (mate) o bandera, y tablas
function azGameEnd(A, step) {
  const n = A.ucis.length,
    g = new Chess(A.fens[n]);
  let winner = null,
    reason = '';
  if (g.in_checkmate()) {
    winner = g.turn() === 'w' ? 'b' : 'w';
    reason = 'mate';
  } else if (g.in_stalemate() || g.insufficient_material() || g.in_threefold_repetition())
    winner = null;
  else if (A.userResult === 'win') winner = A.userColor;
  else if (A.userResult === 'loss') winner = A.userColor === 'w' ? 'b' : 'w';
  else if (A.userResult !== 'draw') return;
  const mine = A.userColor,
    won = winner === mine;
  const label = winner
    ? (reason === 'mate' ? 'Jaque mate. ' : '') +
      (won ? '¡Ganaste!' : 'Ganó ' + (A.opp || 'tu rival'))
    : 'Tablas';
  azBoard.gameEnd({ winner, reason, mine, label, quiet: !step });
  if (step && won)
    setTimeout(() => celebrate(['--brass', '#ffffff', '--c-brill', '--violet'], 70), 450);
}
// reproducir la partida sola (botón ▶ o la barra espaciadora); se detiene con cualquier otro control
function azStop() {
  if (AZ.playT) clearTimeout(AZ.playT);
  AZ.playT = null;
  AZ.playing = false;
  if (AZ.playBtn && AZ.playBtn.isConnected) {
    AZ.playBtn.textContent = '';
    AZ.playBtn.append(icon('i-play'));
    AZ.playBtn.classList.remove('on');
    AZ.playBtn.setAttribute('aria-label', 'Reproducir la partida');
  }
}

// Reproduce la partida sola; se detiene al final o si tocas algo.
function azTogglePlay() {
  const A = AZ.analysis;
  if (!A || !A.done || !azBoard) return;
  if (AZ.playing) return azStop();
  AZ.playing = true;
  AZ.playBtn.textContent = '';
  AZ.playBtn.append(icon('i-pause'));
  AZ.playBtn.classList.add('on');
  AZ.playBtn.setAttribute('aria-label', 'Pausar');
  if (AZ.idx >= A.ucis.length) goto(0, false, true);
  const tick = () => {
    if (!AZ.playing || AZ.analysis !== A || !azBoard || !azBoard.wrap.isConnected) return azStop();
    if (AZ.idx >= A.ucis.length) return azStop();
    goto(AZ.before ? AZ.idx + 1 : AZ.idx + 1, false, true);
    const c = A.cls[AZ.idx - 1];
    const wait =
      c === 'brilliant'
        ? 2500
        : c === 'great'
          ? 1900
          : TRAIN.has(c)
            ? 1700
            : c === 'book'
              ? 650
              : 1050;
    if (AZ.idx >= A.ucis.length) {
      AZ.playT = setTimeout(azStop, 400);
      return;
    }
    AZ.playT = setTimeout(tick, reduceMotion ? Math.max(700, wait - 400) : wait);
  };
  AZ.playT = setTimeout(tick, 260);
}

function reasonOf(A, i) {
  if (A.cls[i] === 'miss') return 'No aprovechaste el error de tu rival. ';
  const cat = A.cats[i];
  return cat && cat !== 'plan' ? CAT_ES[cat] + '. ' : '';
}

// Resalta la jugada actual en la lista y en la gráfica.
function markCurrent(posIdx, momentIdx) {
  for (const b of $$('#az-moves button'))
    b.setAttribute('aria-current', +b.dataset.i === posIdx ? 'true' : 'false');
  for (const b of $$('#az-moments .moment'))
    b.setAttribute('aria-current', +b.dataset.i === momentIdx ? 'true' : 'false');
  // desplaza solo la lista de jugadas, nunca la página
  const ml = $('#az-moves'),
    cur = $('#az-moves button[aria-current="true"]');
  if (ml && cur)
    ml.scrollTop = Math.max(0, cur.offsetTop - ml.clientHeight / 2 + cur.offsetHeight / 2);
  const dot = $('#eg-cursor');
  const A = AZ.analysis;
  if (dot && A) {
    const x = (posIdx / Math.max(1, A.fens.length - 1)) * 1000;
    dot.setAttribute('x1', x);
    dot.setAttribute('x2', x);
  }
}
document.addEventListener('keydown', e => {
  if (
    currentTab !== 'analyze' ||
    AZ.view !== 'analysis' ||
    !AZ.analysis ||
    !AZ.analysis.done ||
    session
  )
    return;
  if (e.target.closest && e.target.closest('input, textarea')) return;
  if (AZ.var) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      azVarStep(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      azVarStep(1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      azVarExit();
    }
    return;
  }
  if (e.key === ' ' && !(e.target.closest && e.target.closest('button'))) {
    e.preventDefault();
    azTogglePlay();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    goto(AZ.idx + 1);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    goto(AZ.idx - 1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    goto(0);
  } else if (e.key === 'End') {
    e.preventDefault();
    goto(AZ.analysis.ucis.length);
  }
});

// Gráfica de la ventaja durante la partida. Se puede tocar para ir a ese momento.
function evalGraph(A) {
  const W = 1000,
    H = 220,
    n = A.fens.length;
  const svg = svgEl('svg', {
    class: 'evalgraph',
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: 'none',
    role: 'img',
    'aria-label': 'Gráfica de ventaja: arriba blancas, abajo negras',
  });
  const x = i => (i / Math.max(1, n - 1)) * W;
  const y = cp => H - (wp(cp) / 100) * H;
  let d = `M0 ${H / 2}`;
  A.cps.forEach((cp, i) => {
    d += ` L${x(i)} ${y(cp)}`;
  });
  d += ` L${W} ${H / 2} Z`;
  svg.append(svgEl('rect', { x: 0, y: 0, width: W, height: H / 2, fill: 'var(--surface-2)' }));
  svg.append(svgEl('path', { d, fill: 'var(--sq-dark)', opacity: '.55' }));
  let line = '';
  A.cps.forEach((cp, i) => {
    line += (i ? ' L' : 'M') + x(i) + ' ' + y(cp);
  });
  svg.append(
    svgEl('path', {
      d: line,
      fill: 'none',
      stroke: 'var(--ink)',
      'stroke-width': '2.5',
      'vector-effect': 'non-scaling-stroke',
    }),
  );
  svg.append(
    svgEl('line', {
      x1: 0,
      x2: W,
      y1: H / 2,
      y2: H / 2,
      stroke: 'var(--muted)',
      'stroke-width': '1',
      'stroke-dasharray': '4 4',
      'vector-effect': 'non-scaling-stroke',
    }),
  );
  A.ucis.forEach((u, i) => {
    if (A.fens[i].split(' ')[1] !== A.userColor) return;
    const c = A.cls[i];
    if (TRAIN.has(c) || SHINE.has(c))
      svg.append(
        svgEl('line', {
          x1: x(i + 1),
          x2: x(i + 1),
          y1: 0,
          y2: H,
          stroke: CLS[c].color,
          'stroke-width': '2',
          opacity: '.85',
          'vector-effect': 'non-scaling-stroke',
        }),
      );
  });
  // puntos de color en las jugadas importantes (de los dos jugadores), como en Chess.com
  const dots = svgEl('g', { class: 'eg-dots' });
  A.ucis.forEach((u, i) => {
    const c = A.cls[i];
    if (!(TRAIN.has(c) || SHINE.has(c))) return;
    dots.append(
      svgEl('ellipse', {
        cx: x(i + 1),
        cy: y(A.cps[i + 1]),
        rx: 7,
        ry: 7,
        fill: CLS[c].color,
        stroke: 'var(--surface)',
        'stroke-width': '2',
        'vector-effect': 'non-scaling-stroke',
      }),
    );
  });
  svg.append(dots);
  svg.append(
    svgEl('line', {
      id: 'eg-cursor',
      x1: 0,
      x2: 0,
      y1: 0,
      y2: H,
      stroke: 'var(--brass)',
      'stroke-width': '3',
      'vector-effect': 'non-scaling-stroke',
    }),
  );
  svg.addEventListener('click', e => {
    const r = svg.getBoundingClientRect();
    goto(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
  });
  return svg;
}
