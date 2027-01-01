// Estado.
const KEY = 'peonarey.v1';
const MAX_LIVES = 5,
  LIFE_MS = 30 * 60 * 1000; // 5 vidas; se recupera una cada 30 minutos
// Rangos: la pieza asciende con el rating táctico. El rango alcanzado nunca baja.
// Cada rango pide rating Y mundos completados; Rey además pide todos los niveles con 3 estrellas.
const RANKS = [
  { p: 'p', name: 'Peón', sym: '♟', min: 0, worlds: 0 },
  { p: 'n', name: 'Caballo', sym: '♞', min: 900, worlds: 2 },
  { p: 'b', name: 'Alfil', sym: '♝', min: 1050, worlds: 3 },
  { p: 'r', name: 'Torre', sym: '♜', min: 1200, worlds: 5 },
  { p: 'q', name: 'Dama', sym: '♛', min: 1350, worlds: 'all' },
  { p: 'k', name: 'Rey', sym: '♚', min: 1500, worlds: 'all', perfect: true },
];

// Progreso de una persona nueva. Cada campo que se agregue aquí se valida en normalizeState.
function defaultState() {
  return {
    v: 1,
    lives: MAX_LIVES,
    livesTs: Date.now(),
    levels: {},
    rating: 800,
    ratingN: 0,
    ratingHist: [],
    themeStats: {},
    review: [],
    mine: [],
    games: [],
    streak: { last: null, days: 0 },
    solved: 0,
    settings: { platform: 'chesscom', user: '', depth: 16 },
    lessonsOpen: {},
    savedAt: 0,
    rankMax: 0,
    daily: {},
    school: { done: {}, needBasics: false, skip: false, titles: [] },
    inf: { best: 0, bestLv: 0, bestRun: 0, runs: 0, total: 0 },
    duel: duelDefault(),
    diag: null,
    srs: {},
    plan: null,
    week: null,
    ach: {},
    cnt: {},
    play: playDefault(),
    vis: {},
    rep: {},
    run: null,
  };
}
// Duelo de Karen (nivel secreto): si ya vio la cinemática, el escalón más alto que venció (-1 =
// ninguno), victorias,
// derrotas y tablas por escalón, derrotas seguidas, el escalón y color elegidos, la partida en
// curso y las últimas.
function duelDefault() {
  return {
    seen: false,
    best: -1,
    w: [0, 0, 0, 0, 0],
    l: [0, 0, 0, 0, 0],
    d: [0, 0, 0, 0, 0],
    lossRun: 0,
    tier: -1,
    color: 'w',
    cur: null,
    last: [],
  };
}

// Revisa lo guardado del duelo.
function normalizeDuel(x) {
  const D = duelDefault();
  if (!x || typeof x !== 'object') return D;
  const int = (v, lo, hi, def) => (Number.isFinite(+v) ? clamp(Math.floor(+v), lo, hi) : def);
  const cnt = a => [0, 1, 2, 3, 4].map(i => (Array.isArray(a) ? int(a[i], 0, 1e5, 0) : 0));
  const UCIS = /^([a-h][1-8][a-h][1-8][qrbn]?)( [a-h][1-8][a-h][1-8][qrbn]?)*$/;
  D.seen = !!x.seen;
  D.best = int(x.best, -1, 4, -1);
  D.w = cnt(x.w);
  D.l = cnt(x.l);
  D.d = cnt(x.d);
  D.lossRun = int(x.lossRun, 0, 99, 0);
  D.tier = int(x.tier, -1, 4, -1);
  D.color = ['w', 'b', 'r'].includes(x.color) ? x.color : 'w';
  const c = x.cur;
  if (
    c &&
    typeof c === 'object' &&
    ['w', 'b'].includes(c.color) &&
    (c.moves === '' ||
      (typeof c.moves === 'string' && c.moves.length <= 6000 && UCIS.test(c.moves)))
  )
    D.cur = {
      tier: int(c.tier, 0, 4, 0),
      color: c.color,
      moves: c.moves,
      t0: int(c.t0, 0, 9e15, 0),
      drawAt: int(c.drawAt, -99, 9999, -99),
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
      .slice(0, 3)
      .map(g => ({
        pgn: g.pgn,
        res: g.res,
        tier: int(g.tier, 0, 4, 0),
        color: g.color === 'b' ? 'b' : 'w',
        date: int(g.date, 0, 9e15, 0),
        why: typeof g.why === 'string' ? g.why.slice(0, 60) : '',
      }));
  return D;
}

// Revisa todo lo que viene de fuera (navegador, nube o copia vieja). Nada entra a S sin pasar
// por aquí.
function normalizeState(d) {
  const base = defaultState();
  const st = Object.assign(base, d, { settings: Object.assign(base.settings, d.settings || {}) });
  // profundidades del analizador (antes eran 12/16/18: se conserva la opción elegida)
  st.settings.depth = { 12: 14, 16: 18 }[st.settings.depth] || st.settings.depth;
  if (![14, 18, 22].includes(st.settings.depth)) st.settings.depth = 18;
  st.epoch = Number.isFinite(+st.epoch) && +st.epoch > 0 ? Math.min(1e6, Math.floor(+st.epoch)) : 0; // cuenta los reinicios hechos a propósito
  st.games = (st.games || []).filter(g => g.v === 2);
  st.daily = st.daily || {};
  // Escuela: lecciones terminadas (con sus estrellas), si empezó desde cero y los títulos ya celebrados
  const sc = st.school && typeof st.school === 'object' ? st.school : {};
  const done = {};
  if (sc.done && typeof sc.done === 'object')
    for (const [k, v] of Object.entries(sc.done))
      if (/^[a-z0-9-]{1,40}$/.test(k) && v >= 1) done[k] = Math.min(3, Math.round(v));
  st.school = {
    done,
    needBasics: !!sc.needBasics,
    skip: !!sc.skip,
    titles: Array.isArray(sc.titles)
      ? sc.titles.filter(t => typeof t === 'string').slice(0, 40)
      : [],
    last: typeof sc.last === 'string' ? sc.last : null,
  };
  // modo infinito: récord (puzzles y nivel), mejor racha, partidas y total resueltos
  const inf = st.inf && typeof st.inf === 'object' ? st.inf : {};
  const nat = (x, max) => (Number.isFinite(+x) && +x > 0 ? Math.min(max, Math.floor(+x)) : 0);
  st.inf = {
    best: nat(inf.best, 1e5),
    bestLv: nat(inf.bestLv, 1e4),
    bestRun: nat(inf.bestRun, 1e5),
    runs: nat(inf.runs, 1e6),
    total: nat(inf.total, 1e7),
  };
  st.duel = normalizeDuel(st.duel);
  st.diag = normalizeDiag(st.diag); // diagnóstico de Karen (resumen de tus partidas)
  st.mine = Array.isArray(st.mine)
    ? st.mine
        .filter(
          m =>
            m &&
            typeof m === 'object' &&
            typeof m.id === 'string' &&
            typeof m.fen === 'string' &&
            /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.best) &&
            /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.played),
        )
        .slice(-MINE_MAX)
    : [];
  st.review = Array.isArray(st.review)
    ? st.review.filter(id => typeof id === 'string').slice(-60)
    : [];
  st.lives = clamp(Math.floor(+st.lives || 0), 0, MAX_LIVES);
  // repaso espaciado: lo que ya estaba por repasar entra para hoy
  st.srs = srsNormalize(st.srs);
  for (const id of st.review) if (!st.srs['p:' + id]) st.srs['p:' + id] = [0, 0];
  for (const m of st.mine)
    if (!m.mastered && !st.srs['m:' + m.id]) st.srs['m:' + m.id] = [Math.min(2, m.wins || 0), 0];
  st.play = normalizePlay(st.play);
  const natObj = (o, keyRe, max) => {
    const out = {};
    if (o && typeof o === 'object')
      for (const [k, v] of Object.entries(o))
        if (keyRe.test(k) && Number.isFinite(+v) && +v > 0) out[k] = Math.min(max, Math.floor(+v));
    return out;
  };
  st.cnt = natObj(st.cnt, /^[a-zA-Z]{1,12}$/, 1e9);
  st.ach = natObj(st.ach, /^[a-z0-9]{1,12}$/, 9e15);
  st.vis = natObj(st.vis, /^(c|cb|l|n)$/, 1e6);
  const rep = {};
  if (st.rep && typeof st.rep === 'object')
    for (const [k, v] of Object.entries(st.rep))
      if (/^[a-z0-9-]{1,40}$/.test(k) && v && typeof v === 'object')
        rep[k] = {
          b: clamp(Math.floor(+v.b || 0), 0, SRS_GRAD),
          d: Number.isFinite(+v.d) ? Math.max(0, +v.d) : 0,
          n: clamp(Math.floor(+v.n || 0), 0, 1e6),
          m: !!v.m,
        };
  st.rep = rep;
  const w = st.week;
  st.week =
    w && typeof w === 'object' && typeof w.k === 'string'
      ? {
          k: w.k.slice(0, 10),
          n: clamp(Math.floor(+w.n || 0), 0, 1e6),
          goal: WEEK_GOALS.includes(+w.goal) ? +w.goal : 50,
          hit: !!w.hit,
        }
      : null;
  const pl = st.plan;
  st.plan =
    pl && typeof pl === 'object' && typeof pl.d === 'string' && Array.isArray(pl.t)
      ? {
          d: pl.d.slice(0, 10),
          all: !!pl.all,
          t: pl.t
            .filter(x => x && PLAN_NAME[x.k])
            .slice(0, 5)
            .map(x => ({
              k: x.k,
              done: !!x.done,
              w: typeof x.w === 'string' ? x.w.slice(0, 20) : undefined,
              id: typeof x.id === 'string' ? x.id.slice(0, 40) : undefined,
            })),
        }
      : null;
  st.run =
    st.run &&
    typeof st.run === 'object' &&
    typeof st.run.dev === 'string' &&
    Number.isFinite(+st.run.at)
      ? { dev: st.run.dev.slice(0, 20), k: st.run.k === 'skip' ? 'skip' : 'level', at: +st.run.at }
      : null;
  return st;
}
// JSON.parse que descarta claves peligrosas (__proto__, constructor, prototype) de datos guardados
const safeParse = txt =>
  JSON.parse(txt, (k, v) =>
    k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v,
  );
let S = loadState();
function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalizeState(safeParse(raw));
  } catch (e) {
    /* almacenamiento no disponible */
  }
  return defaultState();
}

function localSave() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    /* sin almacenamiento local */
  }
}

// Guarda en el navegador, programa la nube y revisa si se ganó un logro.
function save() {
  S.savedAt = Date.now();
  localSave();
  scheduleCloud();
  achCheck();
}

// Sincronización con la nube (solo con cuentas activadas). Sin cuenta basta con localStorage.
let cloud = null,
  cloudTimer = null;

// Junta varios cambios seguidos en una sola escritura a la nube.
function scheduleCloud() {
  if (!cloud) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(cloudSave, 1200);
}
// Cuánto avance tiene una copia. Sirve para que, al unir dispositivos, nunca gane la que tiene menos.
function progressScore(st) {
  const sum = o => Object.values(o || {}).reduce((a, v) => a + (+v || 0), 0);
  const inf = st.inf || {},
    sc = st.school || {},
    du = st.duel || {};
  const games = a => (Array.isArray(a) ? a.reduce((x, v) => x + (+v || 0), 0) : 0);
  return (
    sum(st.levels) * 10 +
    sum(sc.done) * 10 +
    (st.solved || 0) +
    (st.ratingN || 0) +
    (inf.total || 0) +
    (inf.best || 0) +
    (st.mine || []).length * 2 +
    (st.games || []).length * 2 +
    Object.keys(st.daily || {}).length * 3 +
    ((du.best == null ? -1 : du.best) + 1) * 40 +
    (games(du.w) + games(du.l) + games(du.d)) * 5 +
    Object.keys(st.ach || {}).length * 5 +
    (st.play ? games(st.play.w) + games(st.play.l) + games(st.play.d) : 0) * 3 +
    (st.diag && st.diag.n ? st.diag.n : 0)
  );
}
// Une dos copias del progreso de la misma cuenta (la de este dispositivo y la de la nube) sin
// perder avance.
// Un reinicio hecho a propósito (epoch más alto) manda. Si no, se queda la copia con más avance y
// de la otra
// se rescata lo que solo sube: estrellas, lecciones, títulos y récords. La fecha de guardado solo desempata,
// porque cualquier gesto (como el saludo de Karen) la actualiza aunque no haya avance.
function mergeStates(a, b) {
  const ea = a.epoch || 0,
    eb = b.epoch || 0;
  if (ea !== eb) return ea > eb ? a : b;
  const sa = progressScore(a),
    sb = progressScore(b);
  const win = sa !== sb ? (sa > sb ? a : b) : (a.savedAt || 0) >= (b.savedAt || 0) ? a : b;
  const lose = win === a ? b : a;
  const up = (x, y) => {
    for (const [k, v] of Object.entries(y || {})) if ((+v || 0) > (+x[k] || 0)) x[k] = v;
  };
  up(win.levels, lose.levels);
  up(win.school.done, lose.school.done);
  win.school.titles = [
    ...new Set([...(win.school.titles || []), ...(lose.school.titles || [])]),
  ].slice(0, 40);
  for (const k of ['best', 'bestLv', 'bestRun', 'runs', 'total'])
    win.inf[k] = Math.max(win.inf[k] || 0, lose.inf[k] || 0);
  win.rankMax = Math.max(win.rankMax || 0, lose.rankMax || 0);
  // duelo: lo que solo sube (escalón vencido, partidas por escalón y si ya vio la cinemática)
  const dw = (win.duel = normalizeDuel(win.duel)),
    dl = normalizeDuel(lose.duel);
  dw.seen = dw.seen || dl.seen;
  dw.best = Math.max(dw.best, dl.best);
  for (const k of ['w', 'l', 'd']) dw[k] = dw[k].map((v, i) => Math.max(v, dl[k][i]));
  // diagnóstico: se queda el que revisó más partidas (y si empatan, el más reciente)
  if (
    lose.diag &&
    (!win.diag ||
      (lose.diag.n || 0) > (win.diag.n || 0) ||
      ((lose.diag.n || 0) === (win.diag.n || 0) && (lose.diag.at || 0) > (win.diag.at || 0)))
  )
    win.diag = lose.diag;
  // logros, contadores, partidas contra Karen, visión y repertorio: solo suben
  win.ach = win.ach || {};
  for (const [k, v] of Object.entries(lose.ach || {}))
    if (!win.ach[k] || v < win.ach[k]) win.ach[k] = v;
  win.cnt = win.cnt || {};
  up(win.cnt, lose.cnt);
  win.vis = win.vis || {};
  up(win.vis, lose.vis);
  const pw = (win.play = normalizePlay(win.play)),
    plo = normalizePlay(lose.play);
  for (const k of ['w', 'l', 'd', 'cw']) pw[k] = pw[k].map((v, i) => Math.max(v, plo[k][i]));
  win.rep = win.rep || {};
  for (const [k, v] of Object.entries(lose.rep || {})) {
    const x = win.rep[k];
    if (!x || (v.m && !x.m) || (!x.m && v.b > x.b)) win.rep[k] = v;
  }
  return win;
}
// Reemplaza el contenido de S sin cambiar el objeto, para que nada que lo tenga guardado quede
// apuntando a una copia vieja.
function adoptState(src) {
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, src);
}
// Lee la nube y la une con lo de este dispositivo. Devuelve true si la nube tenía más avance y se adoptó.
async function cloudMerge() {
  const x = await cloud.ref.get();
  if (!x.exists) return false;
  const d = x.data();
  if (!d || !d.state) return false;
  const remote = normalizeState(safeParse(d.state));
  remote.savedAt = d.savedAt || remote.savedAt || 0;
  const merged = mergeStates(S, remote);
  if (merged === S) return false;
  adoptState(merged);
  if (!session) S.run = null;
  S.savedAt = Date.now();
  localSave();
  return true;
}

// Sube el progreso. Antes revisa si otro dispositivo avanzó más, para no pisarlo.
async function cloudSave() {
  if (!cloud) return;
  if (cloud.busy) {
    cloud.pending = true;
    return;
  }
  cloud.busy = true;
  try {
    // Antes de escribir, se revisa que la nube no tenga más avance (por ejemplo, de otro
    // dispositivo): lo guardado nunca retrocede.
    if (cloud.kind === 'firebase' && Date.now() - (cloud.checked || 0) > 30000) {
      cloud.checked = Date.now();
      try {
        if (await cloudMerge()) {
          refreshAll();
          toast('Tu progreso se actualizó con el de tu otro dispositivo.');
        }
      } catch (e) {
        /* sin lectura: se guarda como antes */
      }
    }
    await cloud.ref.set({ v: 1, savedAt: S.savedAt || Date.now(), state: JSON.stringify(S) });
  } catch (e) {
    if (
      e &&
      ['permission-denied', 'unauthenticated', 'invalid-argument', 'resource-exhausted'].includes(
        e.code,
      )
    ) {
      cloud = null;
      toast('No se pudo guardar en tu cuenta. Tu progreso sigue en este navegador.');
      return;
    }
  }
  cloud.busy = false;
  if (cloud.pending) {
    cloud.pending = false;
    cloudSave();
  }
}
window.addEventListener('pagehide', () => {
  if (cloud) {
    clearTimeout(cloudTimer);
    cloudSave();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!cloud) return;
  if (document.visibilityState === 'hidden') {
    clearTimeout(cloudTimer);
    cloudSave();
    return;
  }
  // Al volver a la app, si no se está jugando, se trae lo que haya avanzado en otro dispositivo.
  if (
    cloud.kind !== 'firebase' ||
    cloud.busy ||
    session ||
    LS ||
    DU ||
    tour ||
    document.body.classList.contains('gated')
  )
    return;
  if (Date.now() - (cloud.checked || 0) < 20000) return;
  cloud.checked = Date.now();
  cloudMerge()
    .then(adopted => {
      if (adopted && !session && !LS) {
        refreshAll();
        toast('Tu progreso se actualizó con el de tu otro dispositivo.');
        scheduleCloud();
      }
    })
    .catch(() => {
      /* sin conexión */
    });
});

// Suma las vidas recuperadas desde la última vez.
function syncLives() {
  if (S.lives >= MAX_LIVES) {
    S.lives = MAX_LIVES;
    S.livesTs = Date.now();
    return;
  }
  const n = Math.floor((Date.now() - S.livesTs) / LIFE_MS);
  if (n > 0) {
    S.lives = Math.min(MAX_LIVES, S.lives + n);
    S.livesTs = S.lives >= MAX_LIVES ? Date.now() : S.livesTs + n * LIFE_MS;
    save();
    // con la app abierta, la vida que llega se oye y el corazón da un saltito
    if (booted && !hasPlus()) {
      lifeGainAt = Date.now();
      Sound.play('heartgain');
    }
  }
}
let hurtAt = 0,
  lifeGainAt = 0,
  booted = false;
function loseLife() {
  syncLives();
  if (S.lives >= MAX_LIVES) S.livesTs = Date.now();
  S.lives = Math.max(0, S.lives - 1);
  hurtAt = Date.now();
  save();
  renderChips();
}

function nextLifeIn() {
  return Math.max(0, LIFE_MS - (Date.now() - S.livesTs));
}

function fmtMs(ms) {
  const s = Math.ceil(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// Cuenta el día en la racha. Solo la primera vez de cada día.
function touchStreak() {
  const t = todayStr();
  if (S.streak.last === t) return;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  S.streak.days = S.streak.last === todayStr(y) ? S.streak.days + 1 : 1;
  S.streak.last = t;
  setTimeout(() => streakFx(S.streak.days), 600);
}

function streakDays() {
  if (!S.streak.last) return 0;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return S.streak.last === todayStr() || S.streak.last === todayStr(y) ? S.streak.days : 0;
}
