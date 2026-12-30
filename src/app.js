'use strict';
/* De Peón a Rey — entrenador táctico gratuito.
   Todo corre en el navegador: puzzles incluidos en la página, Stockfish en un Web Worker,
   progreso guardado en localStorage. */

// ---------------------------------------------------------------- utilidades
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const SVGNS = 'http://www.w3.org/2000/svg';
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}
// La app no funciona dentro de un iframe de otro sitio (evita que la "tapen" para engañar clics).
const FRAMED = (() => { try { return window.top !== window.self && window.top.location.origin !== window.location.origin; } catch (e) { return true; } })();
if (FRAMED) {
  document.documentElement.classList.add('framed');
  document.body.append(h('div', { class: 'framed-msg' }, h('p', null, 'Por seguridad, De Peón a Rey solo funciona en su propia pestaña.'),
    h('a', { class: 'btn primary', href: location.href, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir en una pestaña nueva')));
}
// elemento SVG con hijos
function svgN(tag, attrs, ...kids) { const e = svgEl(tag, attrs); e.append(...kids.filter(Boolean)); return e; }
function svgEl(tag, attrs) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  return el;
}
function icon(id, cls) {
  const s = svgEl('svg', { 'aria-hidden': 'true' });
  if (cls) s.setAttribute('class', cls);
  s.append(svgEl('use', { href: '#' + id }));
  return s;
}
function pieceSvg(code) {
  const s = svgEl('svg', { viewBox: '0 0 40 40', class: 'pc', fill: 'none', 'fill-rule': 'evenodd', stroke: 'none' });
  s.append(svgEl('use', { href: '#' + code }));
  return s;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const todayStr = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function hash(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const uciObj = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
function sanOf(fen, uci) { try { const g = new Chess(fen); const m = g.move(uciObj(uci)); return m ? m.san : uci; } catch (e) { return uci; } }
const SAN_ES = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };
const es = san => san ? san.replace(/[KQRBN]/g, c => SAN_ES[c]) : san; // notación en español
const colorName = c => c === 'w' ? 'blancas' : 'negras';

function parseFen(fen) {
  const map = {}; const rows = fen.split(' ')[0].split('/');
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const color = ch === ch.toUpperCase() ? 'w' : 'b';
      map['abcdefgh'[f] + (8 - r)] = color + ch.toLowerCase();
      f++;
    }
  }
  return map;
}
function checkSquare(fen) {
  const g = new Chess(fen);
  if (!g.in_check()) return null;
  const k = g.turn() + 'k'; const map = parseFen(fen);
  return Object.keys(map).find(s => map[s] === k) || null;
}
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function balanceFor(fen, color) {
  const map = parseFen(fen); let s = 0;
  for (const p of Object.values(map)) s += (p[0] === color ? 1 : -1) * VAL[p[1]];
  return s;
}
function nonPawnMaterial(fen) {
  return Object.values(parseFen(fen)).reduce((s, p) => s + (p[1] !== 'p' && p[1] !== 'k' ? VAL[p[1]] : 0), 0);
}

// ---------------------------------------------------------------- estado
const KEY = 'peonarey.v1';
const MAX_LIVES = 5, LIFE_MS = 30 * 60 * 1000; // 5 vidas; se recupera una cada 30 minutos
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
function rankIndex(r) { let k = 0; RANKS.forEach((x, i) => { if (r >= x.min) k = i; }); return k; }
function defaultState() {
  return { v: 1, lives: MAX_LIVES, livesTs: Date.now(), levels: {}, rating: 800, ratingN: 0, ratingHist: [],
    themeStats: {}, review: [], mine: [], games: [], streak: { last: null, days: 0 }, solved: 0,
    settings: { platform: 'chesscom', user: '', depth: 16 }, lessonsOpen: {}, savedAt: 0, rankMax: 0, daily: {},
    school: { done: {}, needBasics: false, skip: false, titles: [] },
    inf: { best: 0, bestLv: 0, bestRun: 0, runs: 0, total: 0 }, duel: duelDefault(), diag: null,
    srs: {}, plan: null, week: null, ach: {}, cnt: {}, play: playDefault(), vis: {}, rep: {}, run: null };
}
// Duelo de Karen (nivel secreto): si ya vio la cinemática, el escalón más alto que venció (-1 = ninguno), victorias,
// derrotas y tablas por escalón, derrotas seguidas, el escalón y color elegidos, la partida en curso y las últimas.
function duelDefault() { return { seen: false, best: -1, w: [0, 0, 0, 0, 0], l: [0, 0, 0, 0, 0], d: [0, 0, 0, 0, 0], lossRun: 0, tier: -1, color: 'w', cur: null, last: [] }; }
function normalizeDuel(x) {
  const D = duelDefault(); if (!x || typeof x !== 'object') return D;
  const int = (v, lo, hi, def) => (Number.isFinite(+v) ? clamp(Math.floor(+v), lo, hi) : def);
  const cnt = a => [0, 1, 2, 3, 4].map(i => (Array.isArray(a) ? int(a[i], 0, 1e5, 0) : 0));
  const UCIS = /^([a-h][1-8][a-h][1-8][qrbn]?)( [a-h][1-8][a-h][1-8][qrbn]?)*$/;
  D.seen = !!x.seen; D.best = int(x.best, -1, 4, -1); D.w = cnt(x.w); D.l = cnt(x.l); D.d = cnt(x.d);
  D.lossRun = int(x.lossRun, 0, 99, 0); D.tier = int(x.tier, -1, 4, -1); D.color = ['w', 'b', 'r'].includes(x.color) ? x.color : 'w';
  const c = x.cur;
  if (c && typeof c === 'object' && ['w', 'b'].includes(c.color) && (c.moves === '' || (typeof c.moves === 'string' && c.moves.length <= 6000 && UCIS.test(c.moves))))
    D.cur = { tier: int(c.tier, 0, 4, 0), color: c.color, moves: c.moves, t0: int(c.t0, 0, 9e15, 0), drawAt: int(c.drawAt, -99, 9999, -99) };
  if (Array.isArray(x.last)) D.last = x.last.filter(g => g && typeof g.pgn === 'string' && g.pgn.length <= 30000 && ['win', 'loss', 'draw'].includes(g.res))
    .slice(0, 3).map(g => ({ pgn: g.pgn, res: g.res, tier: int(g.tier, 0, 4, 0), color: g.color === 'b' ? 'b' : 'w', date: int(g.date, 0, 9e15, 0), why: typeof g.why === 'string' ? g.why.slice(0, 60) : '' }));
  return D;
}
function normalizeState(d) {
  const base = defaultState();
  const st = Object.assign(base, d, { settings: Object.assign(base.settings, d.settings || {}) });
  // profundidades del analizador (v2.9: 14/18/22; antes 12/16/18, se conserva la opción elegida)
  st.settings.depth = { 12: 14, 16: 18 }[st.settings.depth] || st.settings.depth;
  if (![14, 18, 22].includes(st.settings.depth)) st.settings.depth = 18;
  st.epoch = Number.isFinite(+st.epoch) && +st.epoch > 0 ? Math.min(1e6, Math.floor(+st.epoch)) : 0; // cuenta los reinicios hechos a propósito
  st.games = (st.games || []).filter(g => g.v === 2);
  st.daily = st.daily || {};
  // Escuela: lecciones terminadas (con sus estrellas), si empezó desde cero y los títulos ya celebrados
  const sc = st.school && typeof st.school === 'object' ? st.school : {};
  const done = {};
  if (sc.done && typeof sc.done === 'object') for (const [k, v] of Object.entries(sc.done)) if (/^[a-z0-9-]{1,40}$/.test(k) && v >= 1) done[k] = Math.min(3, Math.round(v));
  st.school = { done, needBasics: !!sc.needBasics, skip: !!sc.skip, titles: Array.isArray(sc.titles) ? sc.titles.filter(t => typeof t === 'string').slice(0, 40) : [], last: typeof sc.last === 'string' ? sc.last : null };
  // modo infinito: récord (puzzles y nivel), mejor racha, partidas y total resueltos
  const inf = st.inf && typeof st.inf === 'object' ? st.inf : {};
  const nat = (x, max) => (Number.isFinite(+x) && +x > 0 ? Math.min(max, Math.floor(+x)) : 0);
  st.inf = { best: nat(inf.best, 1e5), bestLv: nat(inf.bestLv, 1e4), bestRun: nat(inf.bestRun, 1e5), runs: nat(inf.runs, 1e6), total: nat(inf.total, 1e7) };
  st.duel = normalizeDuel(st.duel);
  st.diag = normalizeDiag(st.diag); // diagnóstico de Karen (resumen de tus partidas)
  st.mine = Array.isArray(st.mine) ? st.mine.filter(m => m && typeof m === 'object' && typeof m.id === 'string' && typeof m.fen === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.best) && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.played)).slice(-MINE_MAX) : [];
  st.review = Array.isArray(st.review) ? st.review.filter(id => typeof id === 'string').slice(-60) : [];
  st.lives = clamp(Math.floor(+st.lives || 0), 0, MAX_LIVES);
  // repaso espaciado: lo que ya estaba por repasar entra para hoy
  st.srs = srsNormalize(st.srs);
  for (const id of st.review) if (!st.srs['p:' + id]) st.srs['p:' + id] = [0, 0];
  for (const m of st.mine) if (!m.mastered && !st.srs['m:' + m.id]) st.srs['m:' + m.id] = [Math.min(2, m.wins || 0), 0];
  st.play = normalizePlay(st.play);
  const natObj = (o, keyRe, max) => { const out = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (keyRe.test(k) && Number.isFinite(+v) && +v > 0) out[k] = Math.min(max, Math.floor(+v)); return out; };
  st.cnt = natObj(st.cnt, /^[a-zA-Z]{1,12}$/, 1e9);
  st.ach = natObj(st.ach, /^[a-z0-9]{1,12}$/, 9e15);
  st.vis = natObj(st.vis, /^(c|cb|l|n)$/, 1e6);
  const rep = {};
  if (st.rep && typeof st.rep === 'object') for (const [k, v] of Object.entries(st.rep)) if (/^[a-z0-9-]{1,40}$/.test(k) && v && typeof v === 'object')
    rep[k] = { b: clamp(Math.floor(+v.b || 0), 0, SRS_GRAD), d: Number.isFinite(+v.d) ? Math.max(0, +v.d) : 0, n: clamp(Math.floor(+v.n || 0), 0, 1e6), m: !!v.m };
  st.rep = rep;
  const w = st.week;
  st.week = w && typeof w === 'object' && typeof w.k === 'string' ? { k: w.k.slice(0, 10), n: clamp(Math.floor(+w.n || 0), 0, 1e6), goal: WEEK_GOALS.includes(+w.goal) ? +w.goal : 50, hit: !!w.hit } : null;
  const pl = st.plan;
  st.plan = pl && typeof pl === 'object' && typeof pl.d === 'string' && Array.isArray(pl.t)
    ? { d: pl.d.slice(0, 10), all: !!pl.all, t: pl.t.filter(x => x && PLAN_NAME[x.k]).slice(0, 5).map(x => ({ k: x.k, done: !!x.done, w: typeof x.w === 'string' ? x.w.slice(0, 20) : undefined, id: typeof x.id === 'string' ? x.id.slice(0, 40) : undefined })) } : null;
  st.run = st.run && typeof st.run === 'object' && typeof st.run.dev === 'string' && Number.isFinite(+st.run.at) ? { dev: st.run.dev.slice(0, 20), k: st.run.k === 'skip' ? 'skip' : 'level', at: +st.run.at } : null;
  return st;
}
// JSON.parse que descarta claves peligrosas (__proto__, constructor, prototype) de datos guardados
const safeParse = txt => JSON.parse(txt, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v));
let S = loadState();
function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalizeState(safeParse(raw));
  } catch (e) { /* almacenamiento no disponible */ }
  return defaultState();
}
function localSave() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* sin almacenamiento local */ } }
function save() { S.savedAt = Date.now(); localSave(); scheduleCloud(); achCheck(); }

// Sincronización con la nube (solo con cuentas activadas). Sin cuenta basta con localStorage.
let cloud = null, cloudTimer = null;
function scheduleCloud() { if (!cloud) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudSave, 1200); }
// Cuánto avance tiene una copia. Sirve para que, al unir dispositivos, nunca gane la que tiene menos.
function progressScore(st) {
  const sum = o => Object.values(o || {}).reduce((a, v) => a + (+v || 0), 0);
  const inf = st.inf || {}, sc = st.school || {}, du = st.duel || {};
  const games = a => (Array.isArray(a) ? a.reduce((x, v) => x + (+v || 0), 0) : 0);
  return sum(st.levels) * 10 + sum(sc.done) * 10 + (st.solved || 0) + (st.ratingN || 0) + (inf.total || 0) + (inf.best || 0)
    + (st.mine || []).length * 2 + (st.games || []).length * 2 + Object.keys(st.daily || {}).length * 3
    + ((du.best == null ? -1 : du.best) + 1) * 40 + (games(du.w) + games(du.l) + games(du.d)) * 5
    + Object.keys(st.ach || {}).length * 5 + (st.play ? games(st.play.w) + games(st.play.l) + games(st.play.d) : 0) * 3 + (st.diag && st.diag.n ? st.diag.n : 0);
}
// Une dos copias del progreso de la misma cuenta (la de este dispositivo y la de la nube) sin perder avance.
// Un reinicio hecho a propósito (epoch más alto) manda. Si no, se queda la copia con más avance y de la otra
// se rescata lo que solo sube: estrellas, lecciones, títulos y récords. La fecha de guardado solo desempata,
// porque cualquier gesto (como el saludo de Karen) la actualiza aunque no haya avance.
function mergeStates(a, b) {
  const ea = a.epoch || 0, eb = b.epoch || 0;
  if (ea !== eb) return ea > eb ? a : b;
  const sa = progressScore(a), sb = progressScore(b);
  const win = sa !== sb ? (sa > sb ? a : b) : ((a.savedAt || 0) >= (b.savedAt || 0) ? a : b);
  const lose = win === a ? b : a;
  const up = (x, y) => { for (const [k, v] of Object.entries(y || {})) if ((+v || 0) > (+x[k] || 0)) x[k] = v; };
  up(win.levels, lose.levels);
  up(win.school.done, lose.school.done);
  win.school.titles = [...new Set([...(win.school.titles || []), ...(lose.school.titles || [])])].slice(0, 40);
  for (const k of ['best', 'bestLv', 'bestRun', 'runs', 'total']) win.inf[k] = Math.max(win.inf[k] || 0, lose.inf[k] || 0);
  win.rankMax = Math.max(win.rankMax || 0, lose.rankMax || 0);
  // duelo: lo que solo sube (escalón vencido, partidas por escalón y si ya vio la cinemática)
  const dw = win.duel = normalizeDuel(win.duel), dl = normalizeDuel(lose.duel);
  dw.seen = dw.seen || dl.seen; dw.best = Math.max(dw.best, dl.best);
  for (const k of ['w', 'l', 'd']) dw[k] = dw[k].map((v, i) => Math.max(v, dl[k][i]));
  // diagnóstico: se queda el que revisó más partidas (y si empatan, el más reciente)
  if (lose.diag && (!win.diag || (lose.diag.n || 0) > (win.diag.n || 0) || ((lose.diag.n || 0) === (win.diag.n || 0) && (lose.diag.at || 0) > (win.diag.at || 0)))) win.diag = lose.diag;
  // logros, contadores, partidas contra Karen, visión y repertorio: solo suben
  win.ach = win.ach || {}; for (const [k, v] of Object.entries(lose.ach || {})) if (!win.ach[k] || v < win.ach[k]) win.ach[k] = v;
  win.cnt = win.cnt || {}; up(win.cnt, lose.cnt);
  win.vis = win.vis || {}; up(win.vis, lose.vis);
  const pw = win.play = normalizePlay(win.play), plo = normalizePlay(lose.play);
  for (const k of ['w', 'l', 'd', 'cw']) pw[k] = pw[k].map((v, i) => Math.max(v, plo[k][i]));
  win.rep = win.rep || {};
  for (const [k, v] of Object.entries(lose.rep || {})) { const x = win.rep[k]; if (!x || (v.m && !x.m) || (!x.m && v.b > x.b)) win.rep[k] = v; }
  return win;
}
// Reemplaza el contenido de S sin cambiar el objeto, para que nada que lo tenga guardado quede apuntando a una copia vieja.
function adoptState(src) { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, src); }
// Lee la nube y la une con lo de este dispositivo. Devuelve true si la nube tenía más avance y se adoptó.
async function cloudMerge() {
  const x = await cloud.ref.get();
  if (!x.exists) return false;
  const d = x.data(); if (!d || !d.state) return false;
  const remote = normalizeState(safeParse(d.state)); remote.savedAt = d.savedAt || remote.savedAt || 0;
  const merged = mergeStates(S, remote);
  if (merged === S) return false;
  adoptState(merged); if (!session) S.run = null; S.savedAt = Date.now(); localSave();
  return true;
}
async function cloudSave() {
  if (!cloud) return;
  if (cloud.busy) { cloud.pending = true; return; }
  cloud.busy = true;
  try {
    // Antes de escribir, se revisa que la nube no tenga más avance (por ejemplo, de otro dispositivo): lo guardado nunca retrocede.
    if (cloud.kind === 'firebase' && Date.now() - (cloud.checked || 0) > 30000) {
      cloud.checked = Date.now();
      try { if (await cloudMerge()) { refreshAll(); toast('Tu progreso se actualizó con el de tu otro dispositivo.'); } }
      catch (e) { /* sin lectura: se guarda como antes */ }
    }
    await cloud.ref.set({ v: 1, savedAt: S.savedAt || Date.now(), state: JSON.stringify(S) });
  }
  catch (e) {
    if (e && ['permission-denied', 'unauthenticated', 'invalid-argument', 'resource-exhausted'].includes(e.code)) {
      cloud = null; toast('No se pudo guardar en tu cuenta. Tu progreso sigue en este navegador.'); return;
    }
  }
  cloud.busy = false;
  if (cloud.pending) { cloud.pending = false; cloudSave(); }
}
window.addEventListener('pagehide', () => { if (cloud) { clearTimeout(cloudTimer); cloudSave(); } });
document.addEventListener('visibilitychange', () => {
  if (!cloud) return;
  if (document.visibilityState === 'hidden') { clearTimeout(cloudTimer); cloudSave(); return; }
  // Al volver a la app, si no se está jugando, se trae lo que haya avanzado en otro dispositivo.
  if (cloud.kind !== 'firebase' || cloud.busy || session || LS || DU || tour || document.body.classList.contains('gated')) return;
  if (Date.now() - (cloud.checked || 0) < 20000) return;
  cloud.checked = Date.now();
  cloudMerge().then(adopted => { if (adopted && !session && !LS) { refreshAll(); toast('Tu progreso se actualizó con el de tu otro dispositivo.'); scheduleCloud(); } }).catch(() => { /* sin conexión */ });
});
function syncLives() {
  if (S.lives >= MAX_LIVES) { S.lives = MAX_LIVES; S.livesTs = Date.now(); return; }
  const n = Math.floor((Date.now() - S.livesTs) / LIFE_MS);
  if (n > 0) {
    S.lives = Math.min(MAX_LIVES, S.lives + n);
    S.livesTs = S.lives >= MAX_LIVES ? Date.now() : S.livesTs + n * LIFE_MS;
    save();
    // con la app abierta, la vida que llega se oye y el corazón da un saltito
    if (booted && !hasPlus()) { lifeGainAt = Date.now(); Sound.play('heartgain'); }
  }
}
let hurtAt = 0, lifeGainAt = 0, booted = false;
function loseLife() { syncLives(); if (S.lives >= MAX_LIVES) S.livesTs = Date.now(); S.lives = Math.max(0, S.lives - 1); hurtAt = Date.now(); save(); renderChips(); }
function nextLifeIn() { return Math.max(0, LIFE_MS - (Date.now() - S.livesTs)); }
function fmtMs(ms) { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function touchStreak() {
  const t = todayStr(); if (S.streak.last === t) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  S.streak.days = S.streak.last === todayStr(y) ? S.streak.days + 1 : 1;
  S.streak.last = t;
  setTimeout(() => streakFx(S.streak.days), 600);
}
function streakDays() {
  if (!S.streak.last) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  return (S.streak.last === todayStr() || S.streak.last === todayStr(y)) ? S.streak.days : 0;
}

// ---------------------------------------------------------------- datos
const DATA = JSON.parse($('#puzzle-data').textContent);
const PUZ = {}; // id -> puzzle
const WORLD_PUZ = {};
for (const key of DATA.order) {
  WORLD_PUZ[key] = DATA.worlds[key].map(r => {
    let p;
    if (r[4] === 'defense') {
      const [last, threat] = r[2].split(' ');
      p = { id: r[0], fen: r[1], type: 'threat', last, threat, moves: [last], ok: r[5].split(' '), mate: !!r[6], rating: r[3], themes: ['defense'], world: key };
    } else p = { id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' '), world: key };
    PUZ[p.id] = p; return p;
  });
}
const PIECE_ES = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const THEME_ES = { defense: 'Ver la amenaza', mateIn1: 'Mate en 1', mateIn2: 'Mate en 2', mateIn3: 'Mate en 3', hangingPiece: 'Pieza colgada', fork: 'Horquilla',
  pin: 'Clavada', skewer: 'Enfilada', discoveredAttack: 'Ataque descubierto', backRankMate: 'Mate del pasillo', promotion: 'Coronación', advantage: 'Ganar material' };
const WORLD_META = {
  mate1: { piece: 'k', name: 'Mate en 1', color: 'var(--w-mate1)', blurb: 'Encuentra el jaque que el rey ya no puede esquivar.',
    lesson: ['Revisa todos los jaques, incluso los que parecen absurdos o regalan una pieza.',
      'Hay mate cuando el rey está en jaque, no tiene casillas libres y no puedes capturar ni tapar la pieza que da jaque.',
      'Los reyes encerrados por sus propios peones son el blanco favorito.'] },
  hanging: { piece: 'p', name: 'Piezas colgadas', color: 'var(--w-hanging)', blurb: 'Captura lo que el rival dejó sin defensa.',
    lesson: ['Una pieza cuelga cuando está atacada y nadie la defiende, o la defiende algo que vale más.',
      'Antes de cada jugada pregúntate: ¿qué atacó mi rival con su último movimiento?',
      'Y después: ¿qué dejo yo sin defensa con la jugada que voy a hacer?'] },
  defense: { piece: 'r', name: 'Defensa', color: 'var(--w-defense)', blurb: '¿Qué amenaza tu rival? Encuéntralo y defiéndete a tiempo.',
    lesson: ['Después de cada jugada de tu rival pregúntate: ¿qué quiere hacer ahora?',
      'Mira qué ataca la pieza que se movió, y también qué quedó destapado detrás de ella.',
      'Para defenderte: mueve la pieza atacada, defiéndela, tapa la línea o captura al atacante.'] },
  fork: { piece: 'n', name: 'Horquillas', color: 'var(--w-fork)', blurb: 'Una pieza ataca dos objetivos y el rival solo puede salvar uno.',
    lesson: ['El caballo es el rey de las horquillas: busca casillas desde donde toque rey y dama, o dos torres.',
      'Los jaques son la mejor horquilla: el rival está obligado a atender al rey.',
      'Peones y damas también hacen horquillas. Busca piezas sin defensa alineadas.'] },
  mate2: { piece: 'q', name: 'Mate en 2', color: 'var(--w-mate2)', blurb: 'Fuerza primero, remata después.',
    lesson: ['Empieza por las jugadas forzadas: jaques, capturas y amenazas de mate.',
      'Si el primer jaque no es mate, mira qué casillas le quedan al rey y cómo quitárselas.',
      'A veces hay que sacrificar material para abrir el camino.'] },
  pin: { piece: 'b', name: 'Clavadas y enfiladas', color: 'var(--w-pin)', blurb: 'Ataca en línea: lo de adelante no puede moverse sin perder lo de atrás.',
    lesson: ['Clavada: la pieza atacada no puede moverse porque detrás está el rey o algo más valioso.',
      'Enfilada: atacas una pieza valiosa y, al apartarse, queda expuesta la que estaba detrás.',
      'La señal: rey y dama en la misma línea, diagonal o columna que tus alfiles, torres o dama.'] },
  discovered: { piece: 'r', name: 'Ataques descubiertos', color: 'var(--w-discovered)', blurb: 'Mueve una pieza y destapa el ataque de la que estaba detrás.',
    lesson: ['Si la pieza que mueves también amenaza algo, el rival no puede atender las dos cosas.',
      'El jaque descubierto es el más fuerte: la pieza que se mueve puede ir a donde quiera.',
      'Busca tus alfiles, torres y dama tapados por una pieza propia.'] },
  mix: { piece: 'k', name: 'Táctica mixta', color: 'var(--w-mix)', blurb: 'Ya no te decimos el tema. Como en una partida real.',
    lesson: ['Haz el chequeo completo en orden: jaques, capturas y amenazas.',
      'Calcula la respuesta del rival antes de jugar. La mejor jugada suele ser forzante.',
      'Si nada funciona, busca qué pieza del rival está sin defensa.'] },
};
const MAX_LEVELS = 20, POOL_MIN = 10; // hasta 20 niveles por mundo, cada uno con al menos 10 puzzles para rotar
const LEVEL_CACHE = {};
// Cada nivel es un banco de puzzles de dificultad parecida; cada intento toma 5 que no hayas visto.
function levelsOf(key) {
  if (LEVEL_CACHE[key]) return LEVEL_CACHE[key];
  const list = WORLD_PUZ[key] || [];
  let L = Math.min(MAX_LEVELS, Math.floor(list.length / POOL_MIN));
  if (!L && list.length >= 5) L = 1;
  const out = [];
  for (let i = 0; i < L; i++) out.push(list.slice(Math.floor(i * list.length / L), Math.floor((i + 1) * list.length / L)));
  return (LEVEL_CACHE[key] = out);
}
function pickPuzzles(pool, k = 5) {
  const seen = S.seen || {};
  const order = shuffle(pool).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  return order.slice(0, Math.min(k, order.length)).sort((a, b) => a.rating - b.rating);
}
function markSeen(p) {
  if (!p || p.personal) return;
  S.seen = S.seen || {}; S.seenN = (S.seenN || 0) + 1;
  st.seenBefore = !!S.seen[p.id];
  S.seen[p.id] = S.seenN;
}
const WORLDS = DATA.order.filter(k => levelsOf(k).length > 0);
function worldState() {
  // devuelve estado de cada mundo y el nivel actual
  let prevDone = !schoolGated(); const res = [];
  const hasProgress = k => !schoolGated() && levelsOf(k).some((_, i) => S.levels[k + '-' + i]);
  WORLDS.forEach((key, wi) => {
    const lv = levelsOf(key);
    const stars = lv.map((_, i) => S.levels[key + '-' + i] || 0);
    const unlocked = prevDone || WORLDS.slice(wi).some(hasProgress);
    const done = stars.every(s => s > 0);
    let current = -1;
    if (unlocked && !done) current = stars.findIndex(s => s === 0);
    res.push({ key, lv, stars, unlocked, done, current });
    prevDone = unlocked && done;
  });
  return res;
}
function totalStars() { return Object.values(S.levels).reduce((a, b) => a + b, 0); }

// ---------------------------------------------------------------- tablero
// Tablero: casillas con las piezas dentro, flechas del programa, flechas y círculos que dibujas tú (clic derecho o
// mantener presionado en el celular) y una capa de efectos (chispas, insignias de jugada, final de partida).
const ANN_COLORS = { o: '#f0a12e', g: '#3fb56f', r: '#e5493f', b: '#3d8ce0' };
class Board {
  constructor(host) {
    this.orient = 'w'; this.fen = '8/8/8/8/8/8/8/8 w - - 0 1'; this.interactive = false; this.sel = null; this.targets = []; this.onMove = null;
    this.ann = { arrows: [], circles: [] }; this.ptok = 0;
    this.wrap = h('div', { class: 'board-wrap' });
    this.el = h('div', { class: 'board', role: 'img', 'aria-label': 'Tablero de ajedrez' });
    this.svg = svgEl('svg', { class: 'arrows', viewBox: '0 0 8 8', 'aria-hidden': 'true' });
    this.usvg = svgEl('svg', { class: 'arrows user', viewBox: '0 0 8 8', 'aria-hidden': 'true' });
    this.fx = h('div', { class: 'board-fx', 'aria-hidden': 'true' });
    this.wrap.append(this.el, this.svg, this.usvg, this.fx); host.append(this.wrap);
    this.build();
    this.el.addEventListener('pointerdown', e => this.down(e));
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    // con teclado: flechas para moverte por las casillas, Enter o espacio para tomar y soltar, Escape para soltar
    this.el.tabIndex = 0; this.el.setAttribute('aria-roledescription', 'tablero'); this.kb = null;
    this.el.addEventListener('keydown', e => this.key(e));
    this.el.addEventListener('blur', () => { if (this.kb && this.sqs[this.kb]) this.sqs[this.kb].classList.remove('kb'); });
    this.el.addEventListener('focus', () => { if (this.kb && this.sqs[this.kb] && this.el.matches(':focus-visible')) this.sqs[this.kb].classList.add('kb'); });
    // al dibujar con el dedo la página no se desplaza
    this.el.addEventListener('touchmove', e => { if (this.annDrag && e.cancelable) e.preventDefault(); }, { passive: false });
  }
  build() {
    this.el.textContent = ''; this.sqs = {};
    if (this.kb) setTimeout(() => { if (this.sqs[this.kb] && document.activeElement === this.el) this.sqs[this.kb].classList.add('kb'); }, 0);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const file = this.orient === 'w' ? c : 7 - c, rank = this.orient === 'w' ? 7 - r : r;
      const name = 'abcdefgh'[file] + (rank + 1);
      const d = h('div', { class: 'sq' + ((file + rank) % 2 === 0 ? ' dk' : ''), 'data-sq': name });
      if (r === 7) d.append(h('span', { class: 'coord f' }, 'abcdefgh'[file]));
      if (c === 0) d.append(h('span', { class: 'coord r' }, String(rank + 1)));
      this.el.append(d); this.sqs[name] = d;
    }
  }
  setPick(fn) { this.pickMode = fn || null; this.el.classList.toggle('picking', !!fn); }
  key(e) {
    if (this.noKeys) return;
    const k = e.key, dirs = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (!dirs[k] && k !== 'Enter' && k !== ' ' && k !== 'Escape') return;
    if (!this.interactive && !this.pickMode && k !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    if (!this.kb) { const turn = this.fen.split(' ')[1]; this.kb = turn === 'b' ? 'e7' : 'e2'; }
    if (dirs[k]) {
      const s = this.orient === 'w' ? 1 : -1, f = 'abcdefgh'.indexOf(this.kb[0]) + dirs[k][0] * s, r = +this.kb[1] + dirs[k][1] * s;
      if (f < 0 || f > 7 || r < 1 || r > 8) return;
      if (this.sqs[this.kb]) this.sqs[this.kb].classList.remove('kb');
      this.kb = 'abcdefgh'[f] + r;
    } else if (k === 'Escape') { this.deselect(); }
    else if (this.pickMode) this.pickMode(this.kb);
    else if (this.sel && this.targets.includes(this.kb)) this.tryMove(this.sel, this.kb);
    else { const p = parseFen(this.fen)[this.kb], turn = this.fen.split(' ')[1]; if (p && p[0] === turn) { Sound.play('select'); this.select(this.kb); } else this.deselect(); }
    if (this.sqs[this.kb]) this.sqs[this.kb].classList.add('kb');
    const p = parseFen(this.fen)[this.kb];
    this.el.setAttribute('aria-label', `Tablero. ${this.kb}${p ? ': ' + PIECE_ES[p[1]] + (p[0] === 'w' ? ' de las blancas' : ' de las negras') : ', vacía'}${this.sel ? '. Seleccionada: ' + this.sel : ''}`);
  }
  setInteractive(on) { this.interactive = on; this.el.classList.toggle('interactive', on); if (!on) this.deselect(); }
  flip(color) { if (color === this.orient) return; this.orient = color; this.build(); this.setPosition(this.fen, { last: this.last }); this.drawAnn(); }
  pieceAt(sq) { return this.sqs[sq] && this.sqs[sq].querySelector('.pc:not(.cap-out)'); }
  setPosition(fen, { last = null, animate = null } = {}) {
    const prev = parseFen(this.fen), prevFen = this.fen;
    this.fen = fen; this.last = last; const map = parseFen(fen);
    this.ptok++; this.clearFx();
    if (prevFen.split(' ')[0] !== fen.split(' ')[0]) this.clearAnn();
    // jugada hacia adelante: la pieza capturada (también al paso) se desvanece debajo de la que llega
    let capSq = null, castle = null, fwd = false;
    if (last) {
      const [f, t] = last;
      if (prev[f] && map[t] && !map[f] && prev[f][0] === map[t][0]) {
        fwd = true;
        if (prev[t] && prev[t][0] !== map[t][0]) capSq = t;
        else if (prev[f][1] === 'p' && f[0] !== t[0] && !prev[t]) { const ep = t[0] + f[1]; if (prev[ep] && !map[ep]) capSq = ep; }
        if (prev[f][1] === 'k' && Math.abs(f.charCodeAt(0) - t.charCodeAt(0)) === 2) {
          const r = f[1], ks = t[0] === 'g';
          castle = [(ks ? 'h' : 'a') + r, (ks ? 'f' : 'd') + r];
        }
      }
    }
    const capCode = capSq ? prev[capSq] : null;
    const born = [];
    for (const [sq, d] of Object.entries(this.sqs)) {
      for (const old of d.querySelectorAll('.pc')) {
        if (sq === capSq && !reduceMotion && !old.classList.contains('cap-out')) { old.classList.add('cap-out'); old.style.animationDelay = animate ? '120ms' : '0ms'; setTimeout(() => old.remove(), 520); }
        else old.remove();
      }
      if (map[sq]) { const pc = pieceSvg(map[sq]); d.append(pc); if (!prev[sq] || prev[sq] !== map[sq]) born.push([sq, pc]); }
    }
    this.clearMarks(['last', 'check', 'sel', 'dot', 'cap', 'good', 'bad', 'hint', 'drop']);
    for (const b of this.el.querySelectorAll('.sqb, .sq-glow, .end-tag')) b.remove();
    this.sel = null; this.targets = [];
    if (last) { this.mark(last[0], 'last'); this.mark(last[1], 'last'); }
    const chk = checkSquare(fen); if (chk) this.mark(chk, 'check');
    if (animate && !reduceMotion) {
      const dur = this.animate(animate[0], animate[1]);
      if (castle && animate[1] === last[1]) this.animate(castle[0], castle[1]);
      if (capSq && capCode) setTimeout(() => { if (this.fen === fen) this.shards(capSq, capCode[0]); }, Math.max(60, dur - 90));
      if (chk) setTimeout(() => { const k = this.pieceAt(chk); if (k && this.fen === fen) k.animate([{ transform: 'none' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); }, dur);
      // al regresar en el análisis, lo que vuelve a aparecer (la pieza capturada) entra suave
      const moved = new Set([animate[1], castle ? castle[1] : null]);
      for (const [sq, pc] of born) if (!moved.has(sq) && !fwd) pc.classList.add('pc-back');
    } else if (capSq && capCode && !reduceMotion && fwd) this.shards(capSq, capCode[0]);
    this.arrows([]);
  }
  // la pieza vuela de una casilla a otra: se levanta un poco a medio camino y aterriza con un golpecito
  animate(from, to) {
    const pc = this.pieceAt(to); if (!pc || !this.sqs[from]) return 0;
    const a = this.sqs[from].getBoundingClientRect(), b = this.sqs[to].getBoundingClientRect();
    if (!b.width) return 0;
    const dx = a.left - b.left, dy = a.top - b.top, dist = Math.hypot(dx, dy) / b.width;
    const dur = Math.round(clamp(150 + dist * 32, 170, 330));
    if (!pc.animate) return 0;
    pc.classList.add('flying');
    const an = pc.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(1)` },
      { transform: `translate(${dx * .45}px, ${dy * .45}px) scale(1.09)`, offset: .5 },
      { transform: 'translate(0, 0) scale(1)' }], { duration: dur, easing: 'cubic-bezier(.3, .75, .35, 1)' });
    const tok = this.ptok;
    an.onfinish = () => {
      pc.classList.remove('flying');
      if (tok !== this.ptok) return;
      pc.animate([{ transform: 'scale(1.06, .94)' }, { transform: 'none' }], { duration: 140, easing: 'ease-out' });
      this.ripple(to);
    };
    return dur;
  }
  // las piezas entran en ola desde tu lado del tablero al cargar un puzzle nuevo
  intro() {
    if (reduceMotion) return;
    const sqs = [...this.el.children], pcs = [];
    sqs.forEach((d, k) => { const pc = d.querySelector('.pc'); if (!pc) return; pc.style.animationDelay = ((7 - Math.floor(k / 8)) * 24 + (k % 8) * 7) + 'ms'; pc.classList.add('pc-in'); pcs.push(pc); });
    clearTimeout(this._introT);
    this._introT = setTimeout(() => pcs.forEach(pc => { pc.classList.remove('pc-in'); pc.style.animationDelay = ''; }), 640);
  }
  // ---- efectos (capa encima de las piezas)
  rel(sq) { // centro y tamaño de una casilla, relativo al tablero
    const a = this.sqs[sq].getBoundingClientRect(), b = this.wrap.getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, s: a.width };
  }
  clearFx() { clearTimeout(this._endT); this.fx.textContent = ''; this.wrap.classList.remove('end-win', 'end-loss', 'end-draw', 'flash-brilliant', 'flash-great', 'flash-blunder'); }
  fxAdd(el, ms) { this.fx.append(el); setTimeout(() => { if (el.isConnected) el.remove(); }, ms); return el; }
  ripple(sq, color) {
    if (reduceMotion || !this.sqs[sq]) return;
    const r = this.rel(sq); if (!r.s) return;
    this.fxAdd(h('span', { class: 'fx-ripple', style: { left: r.x + 'px', top: r.y + 'px', width: r.s + 'px', height: r.s + 'px', '--c': color || 'rgba(255, 255, 255, .7)' } }), 520);
  }
  // pedacitos de la pieza capturada
  shards(sq, color) {
    if (reduceMotion || !this.sqs[sq]) return;
    const r = this.rel(sq); if (!r.s) return;
    const box = h('div', { class: 'fx-shards ' + (color === 'w' ? 'w' : 'b'), style: { left: r.x + 'px', top: r.y + 'px' } });
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * 360 + Math.random() * 30, d = r.s * (.45 + Math.random() * .4), sz = Math.max(3, r.s * (.07 + Math.random() * .06));
      box.append(h('i', { style: { '--a': ang + 'deg', '--r': d + 'px', width: sz + 'px', height: sz + 'px', '--rot': (Math.random() * 540 - 270) + 'deg' } }));
    }
    this.fxAdd(box, 700);
  }
  // chispas que salen de una casilla (acierto); big = puzzle resuelto
  burst(sq, big, cls) {
    if (reduceMotion || !this.sqs[sq]) return;
    const r = this.rel(sq); if (!r.s) return;
    const box = h('div', { class: 'burst' + (big ? ' big' : '') + (cls ? ' ' + cls : ''), style: { left: r.x + 'px', top: r.y + 'px' } });
    const n = big ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const d = r.s * (big ? 1.1 : .75) * (0.75 + Math.random() * 0.45);
      box.append(h('i', { style: { '--a': ((i / n) * 360 + Math.random() * 24) + 'deg', '--r': d + 'px', '--d': Math.round(Math.random() * 90) + 'ms' } }));
    }
    this.fxAdd(box, 1000);
  }
  mark(sq, cls) { if (this.sqs[sq]) this.sqs[sq].classList.add(cls); }
  badge(sq, text, color, cls) {
    if (!this.sqs[sq] || !text) return null;
    for (const b of this.sqs[sq].querySelectorAll('.sqb')) b.remove();
    const b = h('span', { class: 'sqb' + (cls ? ' ' + cls : ''), style: { background: color }, 'aria-hidden': 'true' }, text);
    this.sqs[sq].append(b); return b;
  }
  // Animación de la clase de una jugada del análisis. Brillante y gran jugada: la insignia aparece grande en medio del
  // tablero con rayos y destellos y vuela a su casilla. Errores: la insignia cae y la casilla late en rojo.
  classFx(sq, cls, sym, color) {
    if (!this.sqs[sq]) return;
    const tok = this.ptok;
    if (reduceMotion) { this.badge(sq, sym, color, 'cls-' + cls); return; }
    const glow = h('span', { class: 'sq-glow g-' + cls, style: { '--c': color } }); this.sqs[sq].append(glow);
    if (cls === 'brilliant' || cls === 'great') {
      const big = cls === 'brilliant', r = this.rel(sq), W = this.wrap.getBoundingClientRect().width;
      this.wrap.classList.remove('flash-brilliant', 'flash-great'); void this.wrap.offsetWidth; this.wrap.classList.add('flash-' + cls);
      const em = h('div', { class: 'cls-emblem e-' + cls, style: { '--c': color, '--tx': (r.x - W / 2) + 'px', '--ty': (r.y - W / 2) + 'px', '--s': String(Math.max(.18, (r.s * .4) / (W * (big ? .34 : .28)))) } },
        h('div', { class: 'rays' }), h('div', { class: 'disc' }, h('span', null, sym)), h('div', { class: 'shine' }));
      for (let i = 0; i < (big ? 10 : 6); i++) em.append(h('i', { class: 'spark', style: { '--a': (i * (360 / (big ? 10 : 6)) + Math.random() * 18) + 'deg', '--d': (120 + Math.random() * 160) + 'ms' } }));
      this.fxAdd(em, big ? 1700 : 1300);
      setTimeout(() => { if (tok === this.ptok) { this.burst(sq, big, 'b-' + cls); const b = this.badge(sq, sym, color, 'cls-' + cls + ' landed'); void b; } }, big ? 1250 : 900);
    } else {
      const b = this.badge(sq, sym, color, 'cls-' + cls + (['blunder', 'mistake', 'miss'].includes(cls) ? ' drop' : ''));
      if (cls === 'blunder' || cls === 'miss') { this.wrap.classList.remove('flash-blunder'); void this.wrap.offsetWidth; this.wrap.classList.add('flash-blunder'); }
      if (cls === 'best' || cls === 'excellent') this.burst(sq, false, 'b-best');
      void b;
    }
  }
  // Final de la partida: corona sobre el rey que gana; el que pierde se cae (mate) o levanta la bandera; tablas: ½ en ambos.
  // mine: tu color (para el sonido de victoria o derrota). quiet: sin sonido.
  gameEnd({ winner = null, reason = '', mine = null, quiet = false, label = '' } = {}) {
    const map = parseFen(this.fen), ks = {};
    for (const [sq, p] of Object.entries(map)) if (p[1] === 'k') ks[p[0]] = sq;
    if (!ks.w || !ks.b) return;
    const tok = this.ptok;
    this.clearFx(); this.ptok = tok;
    const tag = (sq, cls, svgId, text) => {
      const el = h('span', { class: 'end-tag ' + cls }, svgId ? icon(svgId) : null, text ? h('b', null, text) : null);
      this.sqs[sq].append(el); return el;
    };
    for (const old of this.el.querySelectorAll('.end-tag')) old.remove();
    const res = winner ? (mine ? (winner === mine ? 'win' : 'loss') : 'win') : 'draw';
    const delay = reduceMotion ? 0 : 160;
    this._endT = setTimeout(() => {
      if (tok !== this.ptok) return;
      if (winner) {
        const lose = winner === 'w' ? 'b' : 'w';
        tag(ks[winner], 'crown', 'i-crown');
        tag(ks[lose], 'fallen ' + (reason === 'mate' ? 'mate' : 'flag'), reason === 'mate' ? null : 'i-flag', reason === 'mate' ? '#' : null);
        const kpc = this.pieceAt(ks[lose]);
        if (kpc) kpc.classList.add(reason === 'mate' ? 'k-fall' : 'k-tilt');
        const wpc = this.pieceAt(ks[winner]); if (wpc) wpc.classList.add('k-win');
        if (!reduceMotion) { this.burst(ks[winner], true, 'b-crown'); }
      } else {
        tag(ks.w, 'half', null, '½'); tag(ks.b, 'half', null, '½');
      }
      this.wrap.classList.add('end-' + res);
      if (label) this.fxAdd(h('div', { class: 'end-banner ' + res }, label), 60000);
      if (!quiet) Sound.play(res === 'draw' ? 'gameDraw' : mine && res === 'loss' ? 'gameLose' : 'gameWin');
    }, delay);
  }
  clearMarks(list) { for (const d of Object.values(this.sqs)) d.classList.remove(...list); }
  shake() { this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); }
  // ---- casilla bajo el puntero (por geometría: sirve aunque el dedo esté sobre una flecha o un efecto)
  sqAt(x, y) {
    const r = this.el.getBoundingClientRect(); if (!r.width) return null;
    const c = Math.floor(((x - r.left) / r.width) * 8), rr = Math.floor(((y - r.top) / r.height) * 8);
    if (c < 0 || c > 7 || rr < 0 || rr > 7) return null;
    const file = this.orient === 'w' ? c : 7 - c, rank = this.orient === 'w' ? 7 - rr : rr;
    return 'abcdefgh'[file] + (rank + 1);
  }
  down(e) {
    // clic derecho: flechas y círculos
    if (e.button === 2 || (e.pointerType === 'mouse' && e.button !== 0)) { if (e.button === 2) { e.preventDefault(); this.annStart(e); } return; }
    clearTimeout(this._lp);
    // mantener presionado con el dedo (sin moverlo) también dibuja
    if (e.pointerType !== 'mouse') {
      const sx = e.clientX, sy = e.clientY, id = e.pointerId;
      const cancel = ev => {
        if (ev.pointerId !== id || (ev.type === 'pointermove' && Math.hypot(ev.clientX - sx, ev.clientY - sy) <= 9)) return;
        stop(); if (ev.type === 'pointerup' && !this.sel) this.clearAnn(); // un toque corto borra tus flechas
      };
      const stop = () => { clearTimeout(this._lp); window.removeEventListener('pointermove', cancel); window.removeEventListener('pointerup', cancel); window.removeEventListener('pointercancel', cancel); };
      window.addEventListener('pointermove', cancel); window.addEventListener('pointerup', cancel); window.addEventListener('pointercancel', cancel);
      this._lp = setTimeout(() => { stop(); if (this._dragCancel) this._dragCancel(); this.deselect(); haptic(12); this.annStart(e, true); }, 430);
    } else if (this.ann.arrows.length || this.ann.circles.length) this.clearAnn();
    if (this.pickMode) { const sq = this.sqAt(e.clientX, e.clientY); if (sq) { e.preventDefault(); this.pickMode(sq); } return; }
    if (!this.interactive) return;
    const sq = this.sqAt(e.clientX, e.clientY); if (!sq) return;
    const map = parseFen(this.fen); const p = map[sq]; const turn = this.fen.split(' ')[1];
    if (this.sel && this.targets.includes(sq)) { e.preventDefault(); clearTimeout(this._lp); if (e.pointerType !== 'mouse') this.clearAnn(); this.tryMove(this.sel, sq); return; }
    if (p && p[0] === turn) { e.preventDefault(); if (this.sel !== sq) Sound.play('select'); this.select(sq); this.startDrag(e, sq); }
    else this.deselect();
  }
  select(sq) {
    this.deselect(); this.sel = sq; this.mark(sq, 'sel');
    const pc = this.pieceAt(sq); if (pc) pc.classList.add('lift');
    const g = new Chess(this.fen);
    this.targets = [...new Set(g.moves({ square: sq, verbose: true }).map(m => m.to))];
    const map = parseFen(this.fen);
    for (const t of this.targets) this.mark(t, map[t] ? 'cap' : 'dot');
  }
  deselect() {
    if (this.sel) { const pc = this.pieceAt(this.sel); if (pc) pc.classList.remove('lift'); }
    this.sel = null; this.targets = []; this.clearMarks(['sel', 'dot', 'cap', 'drop']);
  }
  startDrag(e, sq) {
    const pc = this.pieceAt(sq); if (!pc) return;
    const size = this.sqs[sq].getBoundingClientRect().width;
    const sx = e.clientX, sy = e.clientY; let dragging = false, ghost = null, over = null;
    const move = ev => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
        dragging = true; clearTimeout(this._lp);
        ghost = pc.cloneNode(true); ghost.classList.remove('lift', 'flying'); ghost.classList.add('drag');
        Object.assign(ghost.style, { width: size + 'px', height: size + 'px', inset: 'auto' });
        document.body.append(ghost); pc.style.opacity = '.22';
      }
      if (dragging) {
        ghost.style.left = (ev.clientX - size / 2) + 'px'; ghost.style.top = (ev.clientY - size * .62) + 'px';
        const t = this.sqAt(ev.clientX, ev.clientY);
        if (t !== over) { if (over && this.sqs[over]) this.sqs[over].classList.remove('drop'); over = t; if (t && t !== sq && this.sqs[t]) this.sqs[t].classList.add('drop'); }
      }
    };
    const end = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); this._dragCancel = null; if (over && this.sqs[over]) this.sqs[over].classList.remove('drop'); };
    const up = ev => {
      end();
      if (!dragging) return;
      ghost.remove(); pc.style.opacity = '';
      const t = this.sqAt(ev.clientX, ev.clientY);
      if (t && t !== sq && this.targets.includes(t)) { pc.classList.remove('lift'); this.tryMove(sq, t, true); return; }
      // la pieza regresa a su casilla
      if (!reduceMotion && pc.animate) {
        const b = this.sqs[sq].getBoundingClientRect();
        pc.animate([{ transform: `translate(${ev.clientX - b.left - b.width / 2}px, ${ev.clientY - b.top - b.height / 2}px) scale(1.1)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3, .8, .3, 1)' });
      }
      if (t && t !== sq) Sound.play('nope');
    };
    this._dragCancel = () => { end(); if (ghost) ghost.remove(); pc.style.opacity = ''; dragging = false; };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  async tryMove(from, to, dragged) {
    const g = new Chess(this.fen); const p = g.get(from); let promo = null;
    if (p && p.type === 'p' && (to[1] === '8' || to[1] === '1')) {
      promo = await this.askPromotion(p.color);
      if (!promo) { this.deselect(); return; }
    }
    this.deselect();
    if (this.onMove) this.onMove(from, to, promo, dragged);
  }
  askPromotion(color) {
    return new Promise(res => {
      const box = h('div', { class: 'promo-box' });
      const ov = h('div', { class: 'promo', onclick: e => { if (e.target === ov) { ov.remove(); res(null); } } }, box);
      for (const t of ['q', 'r', 'b', 'n']) {
        const b = h('button', { 'aria-label': { q: 'Dama', r: 'Torre', b: 'Alfil', n: 'Caballo' }[t], onclick: () => { ov.remove(); res(t); } });
        const s = pieceSvg(color + t); s.style.position = 'static'; b.append(s); box.append(b);
      }
      this.wrap.append(ov);
    });
  }
  center(sq) {
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
    return this.orient === 'w' ? [f + .5, 7 - r + .5] : [7 - f + .5, r + .5];
  }
  // una flecha (las del caballo doblan en L), en coordenadas de casilla
  arrowEl(from, to, color, { width = .2, op = .82, cls = '' } = {}) {
    const [x1, y1] = this.center(from), [x2, y2] = this.center(to);
    const dx = x2 - x1, dy = y2 - y1, knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
    const pts = knight ? (Math.abs(dy) === 2 ? [[x1, y1], [x1, y2], [x2, y2]] : [[x1, y1], [x2, y1], [x2, y2]]) : [[x1, y1], [x2, y2]];
    const [px, py] = pts[pts.length - 2], len = Math.hypot(x2 - px, y2 - py) || 1, ux = (x2 - px) / len, uy = (y2 - py) / len;
    const hl = width * 2.3, hw = width * 1.45, ex = x2 - ux * .12, ey = y2 - uy * .12, bx = ex - ux * hl, by = ey - uy * hl;
    const [sx0, sy0] = pts[0], [nx, ny] = pts[1], l0 = Math.hypot(nx - sx0, ny - sy0) || 1, start = knight ? 0 : .18;
    const body = [[sx0 + (nx - sx0) / l0 * start, sy0 + (ny - sy0) / l0 * start], ...pts.slice(1, -1), [bx + ux * .02, by + uy * .02]];
    const g = svgEl('g', { opacity: String(op), class: 'arw' + (cls ? ' ' + cls : '') });
    g.append(svgEl('path', { d: 'M' + body.map(p => p.map(v => +v.toFixed(3)).join(' ')).join(' L'), stroke: color, 'stroke-width': String(width), 'stroke-linecap': knight ? 'round' : 'butt', 'stroke-linejoin': 'round', fill: 'none', pathLength: '1' }));
    g.append(svgEl('polygon', { points: `${ex},${ey} ${bx - uy * hw},${by + ux * hw} ${bx + uy * hw},${by - ux * hw}`, fill: color }));
    return g;
  }
  arrows(list) {
    this.svg.textContent = '';
    for (const a of list) if (a && a.from && a.to && a.from !== a.to) this.svg.append(this.arrowEl(a.from, a.to, a.color, { cls: reduceMotion ? '' : 'draw' }));
  }
  // ---- flechas y círculos tuyos (como en Chess.com): clic derecho y arrastrar; Mayús = verde, Ctrl = rojo, Alt = azul
  annColor(e) { return e.shiftKey ? 'g' : (e.ctrlKey || e.metaKey) ? 'r' : e.altKey ? 'b' : 'o'; }
  annStart(e, touch) {
    const from = this.sqAt(e.clientX, e.clientY); if (!from) return;
    const col = touch ? 'o' : this.annColor(e);
    this.annDrag = { from, to: from, col };
    const prevG = svgEl('g', { class: 'ann-prev' }); this.usvg.append(prevG);
    const ring = h('span', { class: 'ann-start' }); this.sqs[from].append(ring);
    const draw = () => {
      prevG.textContent = '';
      const d = this.annDrag; if (!d) return;
      if (d.to && d.to !== d.from) prevG.append(this.arrowEl(d.from, d.to, ANN_COLORS[d.col], { width: .19, op: .55 }));
    };
    const move = ev => { const t = this.sqAt(ev.clientX, ev.clientY); if (this.annDrag && t && t !== this.annDrag.to) { this.annDrag.to = t; draw(); } };
    const up = ev => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      prevG.remove(); ring.remove();
      const d = this.annDrag; this.annDrag = null; if (!d || ev.type === 'pointercancel') return;
      const to = this.sqAt(ev.clientX, ev.clientY) || d.to;
      if (to === d.from) {
        const k = this.ann.circles.findIndex(c => c.sq === to);
        if (k >= 0 && this.ann.circles[k].col === d.col) this.ann.circles.splice(k, 1);
        else { if (k >= 0) this.ann.circles.splice(k, 1); this.ann.circles.push({ sq: to, col: d.col }); }
      } else {
        const k = this.ann.arrows.findIndex(a => a.from === d.from && a.to === to);
        if (k >= 0 && this.ann.arrows[k].col === d.col) this.ann.arrows.splice(k, 1);
        else { if (k >= 0) this.ann.arrows.splice(k, 1); this.ann.arrows.push({ from: d.from, to, col: d.col }); }
      }
      Sound.play('arrow');
      this.drawAnn(true);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  drawAnn(fresh) {
    this.usvg.textContent = '';
    for (const c of this.ann.circles) {
      const [x, y] = this.center(c.sq);
      this.usvg.append(svgEl('circle', { cx: x, cy: y, r: .44, fill: 'none', stroke: ANN_COLORS[c.col], 'stroke-width': .075, opacity: .85, class: fresh ? 'ann-pop' : '' }));
    }
    for (const a of this.ann.arrows) this.usvg.append(this.arrowEl(a.from, a.to, ANN_COLORS[a.col], { width: .19, op: .8 }));
  }
  clearAnn() { if (!this.ann.arrows.length && !this.ann.circles.length) return; this.ann = { arrows: [], circles: [] }; this.drawAnn(); }
}

// ---------------------------------------------------------------- motor
class Engine {
  constructor() { this.onThink = null; this.w = null; this.ready = null; this.queue = Promise.resolve(); this.listeners = []; this.name = ''; }
  init() {
    if (!this.ready) {
      this.ready = this._start('engine/stockfish-17.1-lite-single-03e3232.js', 'Stockfish 17.1')
        .catch(() => this._start('engine/stockfish-10-asm.js', 'Stockfish 10'));
      this.ready.catch(() => { this.ready = null; });
    }
    return this.ready;
  }
  _start(url, name) {
    return new Promise((res, rej) => {
      let w;
      try { w = new Worker(url); } catch (e) { rej(e); return; }
      const t = setTimeout(() => { w.terminate(); rej(new Error('timeout')); }, 20000);
      w.onmessage = e => {
        const line = typeof e.data === 'string' ? e.data : '';
        if (line.startsWith('option name UCI_Elo ')) this.hasElo = true; // puede jugar con fuerza limitada (duelo de Karen)
        if (line === 'uciok') {
          clearTimeout(t); this.w = w; this.name = name;
          w.onmessage = ev => { const l = typeof ev.data === 'string' ? ev.data : ''; for (const fn of this.listeners.slice()) fn(l); };
          w.postMessage('setoption name Hash value 32'); w.postMessage('ucinewgame'); w.postMessage('isready');
          res(this);
        }
      };
      w.onerror = err => { clearTimeout(t); try { w.terminate(); } catch (e) { /* ya cerrado */ } rej(err); };
      w.postMessage('uci');
    });
  }
  analyze(fen, depth, multipv = 1, only = null) {
    const run = () => this._analyze(fen, depth, multipv, only);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
  // only: una jugada UCI; el motor busca solo esa jugada desde la misma posición (para medir la jugada hecha con la misma vara que la mejor)
  _analyze(fen, depth, multipv, only) {
    // posiciones terminales: sin motor
    const g = new Chess(fen);
    if (g.game_over()) {
      const white = g.turn() === 'w';
      const cp = g.in_checkmate() ? (white ? -10000 : 10000) : 0;
      return Promise.resolve({ cp, mate: g.in_checkmate() ? 0 : null, best: null, pv: [], cp2: null, lines: [] });
    }
    return new Promise(res => {
      const turnW = fen.split(' ')[1] === 'w'; const lines = {};
      const fn = line => {
        if (line.startsWith('info') && line.includes(' score ') && line.includes(' pv ') && !/ (lower|upper)bound/.test(line)) {
          const k = +((line.match(/ multipv (\d+)/) || [0, 1])[1]);
          const m = line.match(/score (cp|mate) (-?\d+)/); const pv = line.split(' pv ')[1].trim().split(/\s+/);
          if (m) {
            const v = +m[2];
            if (m[1] === 'cp') lines[k] = { cp: turnW ? v : -v, mate: null, pv };
            else { const mate = turnW ? v : -v; lines[k] = { cp: mate > 0 ? 10000 - Math.abs(mate) * 10 : -10000 + Math.abs(mate) * 10, mate, pv }; }
            if (k === 1 && !only && this.onThink) this.onThink(fen, lines[1]); // para ver en el tablero lo que va pensando
          }
        } else if (line.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(x => x !== fn);
          const best = line.split(/\s+/)[1]; const l1 = lines[1] || { cp: 0, mate: null, pv: [] };
          // lines: todas las variantes pedidas (MultiPV), en orden y con el puntaje desde las blancas
          res({ cp: l1.cp, mate: l1.mate, best: best && best !== '(none)' ? best : (l1.pv[0] || null), pv: l1.pv, cp2: lines[2] ? lines[2].cp : null,
            lines: Object.keys(lines).map(Number).sort((a, b) => a - b).map(k => lines[k]) });
        }
      };
      this.listeners.push(fn);
      this.w.postMessage('setoption name MultiPV value ' + multipv);
      this.w.postMessage('position fen ' + fen);
      this.w.postMessage('go depth ' + depth + (only && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(only) ? ' searchmoves ' + only : ''));
    });
  }
  // Juega con fuerza limitada (UCI_Elo) y vuelve a la fuerza completa en cuanto responde, para que el analizador
  // nunca quede debilitado. Devuelve la jugada y la evaluación de su búsqueda (desde las blancas).
  play(fen, elo, movetime) {
    const run = () => this._play(fen, elo, movetime);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
  _play(fen, elo, movetime) {
    return new Promise(res => {
      const turnW = fen.split(' ')[1] === 'w'; let cp = null;
      const fn = line => {
        if (line.startsWith('info') && line.includes(' score ') && !/ (lower|upper)bound/.test(line)) {
          const m = line.match(/score (cp|mate) (-?\d+)/);
          if (m) { const v = +m[2], s = m[1] === 'cp' ? v : (v > 0 ? 10000 - v * 10 : -10000 - v * 10); cp = turnW ? s : -s; }
        } else if (line.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(x => x !== fn);
          this.w.postMessage('setoption name UCI_LimitStrength value false');
          const best = line.split(/\s+/)[1];
          res({ best: best && best !== '(none)' ? best : null, cp });
        }
      };
      this.listeners.push(fn);
      this.w.postMessage('setoption name MultiPV value 1');
      this.w.postMessage('setoption name UCI_LimitStrength value true');
      this.w.postMessage('setoption name UCI_Elo value ' + Math.round(clamp(elo, 1320, 3190)));
      this.w.postMessage('position fen ' + fen);
      this.w.postMessage('go movetime ' + Math.round(movetime));
    });
  }
  newGame() { if (this.w) { this.w.postMessage('ucinewgame'); this.w.postMessage('isready'); } }
}
const engine = new Engine();
const APP_VERSION = '2.11';

// ---------------------------------------------------------------- sonido y celebraciones
// Sonidos sintetizados con Web Audio: no hay archivos que descargar y funcionan sin conexión.
const Sound = {
  ctx: null, noise: null,
  on() { return S.settings.sound !== false; },
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
        this.ctx = new AC();
        const len = Math.floor(this.ctx.sampleRate * 0.08), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
        this.noise = buf;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch (e) { return null; }
  },
  click(t, freq, gain) { // golpe de pieza sobre madera
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.3;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(bp); bp.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 0.08);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq / 8, t); o.frequency.exponentialRampToValueAtTime(freq / 13, t + 0.06);
    const g2 = c.createGain(); g2.gain.setValueAtTime(gain * 0.5, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g2); g2.connect(c.destination); o.start(t); o.stop(t + 0.09);
  },
  // ruido largo (2 s) para truenos, barridos y platillos de la cinemática del duelo
  longNoise() {
    if (this.lnoise) return this.lnoise;
    const c = this.ctx, len = Math.floor(c.sampleRate * 2), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return (this.lnoise = buf);
  },
  // metal tipo trompeta: dos sierras desafinadas con un filtro que se abre y se cierra
  brass(t, freq, dur, gain, open = 2600) {
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain();
    lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(open, t + 0.08); lp.frequency.exponentialRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.04); g.gain.setValueAtTime(gain, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(c.destination);
    for (const det of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
  },
  noiseSweep(t, dur, f0, f1, gain, type = 'bandpass', q = 1.2, rise = false) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.longNoise(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (rise) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08); }
    else { g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    src.connect(f); f.connect(g); g.connect(c.destination); src.start(t); src.stop(t + Math.min(2, dur + 0.1));
  },
  tone(t, freq, dur, gain, type, endFreq) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t); if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  play(kind, delay = 0, n = 0) {
    if (!this.on()) return; const c = this.ensure(); if (!c) return;
    const t = c.currentTime + 0.01 + delay;
    try {
      switch (kind) {
        case 'move': this.click(t, 1500, 0.55); break;
        case 'capture': this.click(t, 1150, 0.75); this.click(t + 0.045, 850, 0.5); break;
        case 'castle': this.click(t, 1500, 0.5); this.click(t + 0.11, 1300, 0.45); break;
        case 'check': this.click(t, 1500, 0.55); this.tone(t + 0.02, 1320, 0.18, 0.07, 'triangle', 990); break;
        case 'promote': this.click(t, 1500, 0.55); this.tone(t + 0.03, 880, 0.12, 0.07, 'triangle'); this.tone(t + 0.11, 1320, 0.16, 0.07, 'triangle'); break;
        case 'correct': this.tone(t, 784, 0.16, 0.11, 'triangle'); this.tone(t + 0.09, 1175, 0.3, 0.11, 'triangle'); break;
        case 'wrong': this.tone(t, 196, 0.24, 0.13, 'triangle', 140); this.tone(t, 98, 0.24, 0.08, 'sine'); break;
        case 'hint': this.tone(t, 1047, 0.22, 0.05, 'sine'); break;
        case 'star': this.tone(t, [988, 1319, 1760][n] || 1760, 0.32, 0.09, 'triangle'); this.tone(t, ([988, 1319, 1760][n] || 1760) * 2, 0.2, 0.025, 'sine'); break;
        case 'lose': this.tone(t, 392, 0.22, 0.08, 'triangle'); this.tone(t + 0.17, 294, 0.4, 0.08, 'triangle'); break;
        case 'done': this.tone(t, 659, 0.14, 0.07, 'triangle'); this.tone(t + 0.08, 988, 0.24, 0.07, 'triangle'); break;
        case 'brilliant': [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(t + i * 0.055, f, 0.26, 0.06, 'sine')); break;
        case 'voice': { // vocecita de la mascota: un pulso cuadrado cortito por letra
          const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
          o.type = 'square'; o.frequency.value = 560 * (0.95 + Math.random() * 0.1);
          f.type = 'lowpass'; f.frequency.value = 2400;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.024, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.034);
          o.connect(f); f.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.05); break;
        }
        case 'pop': this.tone(t, 520, 0.12, 0.05, 'sine', 990); break;
        // ---- tablero: tomar una pieza, dibujar una flecha
        case 'select': this.click(t, 2600, 0.12); break;
        case 'arrow': this.tone(t, 1250, 0.06, 0.03, 'sine', 1700); this.click(t, 3200, 0.05); break;
        // ---- análisis: la insignia de cada clase de jugada
        case 'brilliantFx': { // destello que sube, campanitas en mi mayor y un "ding" cuando la insignia llega a su casilla
          this.noiseSweep(t, 0.42, 900, 9500, 0.035, 'bandpass', 1.6, true);
          [164.8, 207.7, 246.9].forEach(f => this.tone(t + 0.05, f, 1.3, 0.022, 'triangle'));
          [1318.5, 1661.2, 1975.5, 2637].forEach((f, i) => { this.tone(t + 0.3 + i * 0.075, f, 0.55, 0.05, 'sine'); this.tone(t + 0.3 + i * 0.075, f * 2.01, 0.25, 0.012, 'sine'); });
          for (let k = 0; k < 9; k++) this.tone(t + 0.62 + k * 0.045 + Math.random() * 0.02, 3000 + Math.random() * 2600, 0.12, 0.012, 'sine');
          this.tone(t + 1.25, 2637, 0.6, 0.05, 'sine'); this.tone(t + 1.25, 3951, 0.35, 0.016, 'sine'); this.click(t + 1.24, 2400, 0.18);
          break;
        }
        case 'greatFx':
          this.noiseSweep(t, 0.3, 1200, 7000, 0.025, 'bandpass', 1.6, true);
          [1174.7, 1568].forEach((f, i) => { this.tone(t + 0.22 + i * 0.09, f, 0.4, 0.05, 'sine'); this.tone(t + 0.22 + i * 0.09, f * 2, 0.16, 0.012, 'sine'); });
          this.tone(t + 0.9, 2349, 0.45, 0.04, 'sine'); this.click(t + 0.89, 2400, 0.14);
          break;
        case 'blunderFx': this.click(t, 420, 0.28); this.tone(t + 0.04, 330, 0.26, 0.075, 'triangle', 262); this.tone(t + 0.27, 247, 0.5, 0.075, 'triangle', 175); this.tone(t + 0.27, 123, 0.5, 0.05, 'sine', 90); break;
        case 'mistakeFx': this.tone(t, 440, 0.28, 0.1, 'triangle', 330); break;
        case 'missFx': this.tone(t, 523, 0.16, 0.09, 'triangle', 466); this.tone(t + 0.14, 392, 0.3, 0.09, 'triangle', 349); break;
        case 'inaccFx': this.tone(t, 660, 0.16, 0.03, 'triangle', 600); break;
        // ---- final de la partida
        case 'gameWin':
          [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.brass(t + i * 0.085, f, 0.2, 0.032, 2800));
          [523.3, 659.3, 784, 1046.5].forEach(f => this.brass(t + 0.38, f, 1.1, 0.026, 3200));
          [2093, 2637, 3136].forEach((f, i) => this.tone(t + 0.42 + i * 0.06, f, 0.7, 0.016, 'sine'));
          this.noiseSweep(t + 0.36, 1.1, 9000, 6000, 0.03, 'highpass', 0.7);
          break;
        case 'gameLose':
          [392, 349.2, 311.1].forEach((f, i) => this.tone(t + i * 0.22, f, 0.3, 0.07, 'triangle'));
          this.tone(t + 0.66, 261.6, 0.9, 0.07, 'triangle', 247); this.tone(t + 0.66, 130.8, 0.9, 0.05, 'sine');
          break;
        case 'gameDraw':
          [523.3, 659.3].forEach(f => this.tone(t, f, 0.4, 0.045, 'triangle'));
          [493.9, 587.3].forEach(f => this.tone(t + 0.3, f, 0.7, 0.045, 'triangle'));
          break;
        // ---- vidas, logros, racha, plan y reloj
        case 'heartbreak':
          this.click(t, 700, 0.3); this.noiseSweep(t, 0.16, 3200, 900, 0.05, 'bandpass', 2);
          this.tone(t + 0.05, 587, 0.18, 0.07, 'triangle', 440); this.tone(t + 0.22, 392, 0.42, 0.07, 'triangle', 262); this.tone(t + 0.22, 196, 0.42, 0.04, 'sine', 131);
          break;
        case 'achieve':
          [784, 988, 1175, 1568].forEach((f, i) => { this.tone(t + i * 0.07, f, 0.3, 0.06, 'triangle'); this.tone(t + i * 0.07, f * 2, 0.18, 0.015, 'sine'); });
          this.tone(t + 0.32, 2093, 0.7, 0.035, 'sine'); this.noiseSweep(t + 0.28, 0.6, 9000, 6000, 0.02, 'highpass', 0.7);
          break;
        case 'streak': this.noiseSweep(t, 0.5, 300, 2600, 0.05, 'bandpass', 1.2, true); [523, 659, 880].forEach((f, i) => this.tone(t + 0.32 + i * 0.06, f, 0.3, 0.05, 'triangle')); break;
        case 'tick': this.click(t, 3800, 0.12); break;
        // ---- papeles de Karen: pasar una hoja, escribir una jugada con lápiz y poner un sello
        case 'page': this.noiseSweep(t, 0.16, 1800, 5200, 0.045, 'bandpass', 0.9); this.click(t + 0.12, 1400, 0.06); break;
        case 'pencil': this.noiseSweep(t, 0.05, 4200, 5600, 0.028, 'bandpass', 1.6); this.noiseSweep(t + 0.07, 0.06, 5200, 3900, 0.026, 'bandpass', 1.6); break;
        case 'stamp': this.click(t, 420, 0.34); this.tone(t, 130, 0.12, 0.09, 'sine', 70); break;
        case 'planDone':
          [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.08, f, 0.32, 0.06, 'triangle'));
          [1047, 1319, 1568].forEach(f => this.tone(t + 0.45, f, 0.9, 0.035, 'sine')); this.noiseSweep(t + 0.42, 0.9, 9000, 6000, 0.025, 'highpass', 0.7);
          break;
        case 'taskdone': this.tone(t, 880, 0.1, 0.05, 'triangle'); this.tone(t + 0.07, 1320, 0.22, 0.05, 'triangle'); break;
        case 'nope': this.tone(t, 300, 0.09, 0.05, 'triangle', 240); this.tone(t + 0.08, 240, 0.12, 0.045, 'triangle', 200); break;
        // modo infinito: perder y recuperar corazón, subir de nivel y la racha que sube de tono con cada acierto
        case 'heartloss': this.tone(t, 523, 0.16, 0.07, 'triangle', 392); this.tone(t + 0.12, 330, 0.3, 0.07, 'triangle', 247); break;
        case 'heartgain': this.tone(t, 659, 0.12, 0.06, 'triangle'); this.tone(t + 0.08, 988, 0.22, 0.06, 'triangle'); this.tone(t + 0.08, 1976, 0.16, 0.02, 'sine'); break;
        case 'levelup': [523, 659, 784, 1047].forEach((f, i) => { this.tone(t + i * 0.085, f, 0.24, 0.075, 'triangle'); this.tone(t + i * 0.085, f * 2, 0.14, 0.018, 'sine'); }); this.tone(t + 0.36, 1568, 0.5, 0.05, 'sine'); break;
        case 'combo': { const f = 880 * Math.pow(2, Math.min(n, 12) / 12); this.tone(t, f, 0.12, 0.05, 'sine'); this.tone(t + 0.06, f * 1.5, 0.2, 0.04, 'sine'); break; }
        // ---- duelo de Karen: cinemática y resultados
        case 'fanfare': { // ¡felicidades!: arpegio de metales y acorde final con brillo
          [392, 523, 659, 784].forEach((f, i) => this.brass(t + i * 0.11, f, 0.22, 0.045));
          [523, 659, 784, 1047].forEach(f => this.brass(t + 0.48, f, 1.5, 0.04, 3200));
          [1568, 2093, 2637].forEach((f, i) => this.tone(t + 0.5 + i * 0.07, f, 0.9, 0.025, 'sine'));
          this.noiseSweep(t + 0.46, 1.6, 9000, 6000, 0.05, 'highpass', 0.7);
          break;
        }
        case 'riser': this.noiseSweep(t, 1.5, 300, 7000, 0.07, 'bandpass', 1.4, true); this.tone(t, 180, 1.5, 0.03, 'sawtooth', 720); break;
        case 'drone': { // zumbido grave que crece: "pero…"
          const c2 = this.ctx, lp = c2.createBiquadFilter(), g = c2.createGain();
          lp.type = 'lowpass'; lp.frequency.setValueAtTime(160, t); lp.frequency.linearRampToValueAtTime(520, t + 2.6);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
          lp.connect(g); g.connect(c2.destination);
          for (const [f, det] of [[36.7, 0], [36.7, 9], [55, -6]]) { const o = c2.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + 3.3); }
          break;
        }
        case 'boom': { // trueno grave
          const c2 = this.ctx, o = c2.createOscillator(), g = c2.createGain();
          o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.1);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
          o.connect(g); g.connect(c2.destination); o.start(t); o.stop(t + 1.5);
          this.noiseSweep(t, 1.6, 900, 120, 0.22, 'lowpass', 0.8);
          break;
        }
        case 'whoosh': this.noiseSweep(t, 0.42, 500, 4200, 0.06, 'bandpass', 2, true); break;
        case 'reveal': { // aparece Karen maestra: golpe de re menor, trueno y platillo
          [146.8, 174.6, 220, 293.7].forEach(f => this.brass(t, f, 1.9, 0.05, 1800));
          [73.4].forEach(f => this.brass(t, f, 2.2, 0.06, 600));
          this.play('boom'); this.noiseSweep(t + 0.02, 2, 9000, 4000, 0.07, 'highpass', 0.6);
          break;
        }
        case 'gong': { // derrota: gong grave
          [[98, 0.09], [98 * 2.76, 0.04], [98 * 5.4, 0.02], [98 * 1.48, 0.03]].forEach(([f, gn]) => this.tone(t, f, 2.6, gn, 'sine', f * 0.985));
          break;
        }
        case 'victory': { // ganarle a Karen: fanfarria más larga
          this.play('fanfare');
          [587, 740, 880, 1175].forEach((f, i) => this.brass(t + 1.2 + i * 0.09, f, 0.24, 0.04));
          [587, 740, 880, 1175].forEach(f => this.brass(t + 1.6, f, 1.8, 0.035, 3400));
          break;
        }
      }
    } catch (e) { /* audio no disponible */ }
  },
};

// ---------------------------------------------------------------- música de fondo
// Bossa tranquila tipo "elevador" generada con Web Audio: piano eléctrico, vibráfono, bajo y escobillas.
// Solo suena en los menús, baja hasta apagarse en los puzzles y arranca con el primer toque (regla de los navegadores).
const SONG = (() => {
  // acordes por compás: voces del piano (sin fundamental) y bajo
  const A = [
    { v: [52, 55, 59, 62], b: 36 }, // Cmaj9
    { v: [55, 59, 60, 64], b: 45 }, // Am9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [53, 57, 59, 64], b: 43 }, // G13
    { v: [55, 59, 62, 66], b: 40 }, // Em9
    { v: [55, 59, 61, 64], b: 45 }, // A9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [53, 57, 60, 62], b: 43 }, // G9sus
  ];
  const B = [
    { v: [52, 55, 57, 60], b: 41 }, // Fmaj9
    { v: [51, 55, 56, 60], b: 41 }, // Fm9
    { v: [55, 59, 62, 64], b: 40 }, // Em7
    { v: [55, 58, 61, 64], b: 45 }, // A7b9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [53, 57, 59, 64], b: 43 }, // G13
    { v: [52, 55, 59, 62], b: 36 }, // Cmaj9
    { v: [53, 57, 60, 62], b: 43 }, // G9sus
  ];
  // melodía (vibráfono): [paso de semicorchea, nota MIDI, duración en pasos]
  const mA = [
    [[0, 76, 6], [6, 74, 2], [8, 76, 4], [12, 79, 4]],
    [[0, 81, 6], [6, 79, 2], [8, 76, 8]],
    [[0, 77, 4], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 69, 4]],
    [[0, 71, 6], [6, 72, 2], [8, 74, 8]],
    [[0, 79, 6], [6, 76, 2], [8, 74, 4], [12, 71, 4]],
    [[0, 73, 6], [6, 76, 2], [8, 79, 8]],
    [[0, 77, 4], [4, 81, 4], [8, 79, 2], [10, 77, 2], [12, 76, 4]],
    [[0, 74, 10], [12, 74, 2], [14, 74, 2]],
  ];
  const mB = [
    [[0, 81, 6], [6, 79, 2], [8, 76, 8]],
    [[0, 80, 6], [6, 79, 2], [8, 75, 8]],
    [[0, 79, 4], [4, 76, 4], [8, 74, 4], [12, 71, 4]],
    [[0, 73, 6], [6, 76, 2], [8, 79, 6], [14, 77, 2]],
    [[0, 76, 6], [6, 77, 2], [8, 81, 8]],
    [[0, 79, 4], [4, 77, 2], [6, 76, 2], [8, 74, 8]],
    [[0, 76, 12]],
    [[8, 72, 4], [12, 74, 4]],
  ];
  // forma: intro sin melodía, A, B, A (32 compases, ~1.5 min)
  return { form: [[A, null], [A, mA], [B, mB], [A, mA]], bars: 32 };
})();
// Lo-fi para estudiar en la Escuela: Rhodes, bajo redondo, batería suave con swing, kalimba y crujido de vinilo.
// Progresión en Do: Fmaj9, Em9, Dm9, Cmaj9 / Sibmaj9, Am9, Gm9, C9sus.
const LOFI = (() => {
  const C = [
    { v: [57, 60, 64, 67], b: 41 }, // Fmaj9
    { v: [55, 59, 62, 66], b: 40 }, // Em9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [52, 55, 59, 62], b: 36 }, // Cmaj9
    { v: [57, 60, 62, 65], b: 46 }, // Sibmaj9
    { v: [55, 59, 60, 64], b: 45 }, // Am9
    { v: [53, 57, 58, 62], b: 43 }, // Gm9
    { v: [53, 58, 62, 67], b: 36 }, // C9sus
  ];
  const m1 = [
    [[0, 76, 4], [4, 79, 2], [6, 81, 4], [12, 79, 4]],
    [[2, 76, 2], [4, 74, 4], [10, 72, 6]],
    [[0, 74, 4], [6, 76, 2], [8, 81, 4], [14, 79, 2]],
    [[0, 76, 8], [12, 72, 4]],
    [[0, 74, 2], [2, 77, 2], [4, 81, 4], [10, 79, 2], [12, 77, 4]],
    [[0, 76, 4], [6, 72, 2], [8, 74, 6]],
    [[2, 74, 2], [4, 77, 2], [6, 74, 2], [8, 70, 6]],
    [[0, 72, 4], [8, 74, 2], [10, 77, 2], [12, 79, 4]],
  ];
  const m2 = [
    [[0, 84, 4], [6, 81, 2], [8, 79, 4], [12, 76, 4]],
    [[0, 79, 6], [8, 76, 4], [12, 74, 4]],
    [[0, 77, 2], [2, 76, 2], [4, 74, 4], [8, 72, 8]],
    [[4, 79, 2], [6, 81, 2], [8, 84, 8]],
    [[0, 86, 4], [6, 84, 2], [8, 81, 4], [12, 77, 4]],
    [[0, 79, 8], [10, 76, 6]],
    [[0, 77, 4], [4, 74, 4], [8, 70, 4], [12, 74, 4]],
    [[0, 72, 12]],
  ];
  return { form: [[C, null], [C, m1], [C, m2], [C, m1]], bars: 32 };
})();
// Duelo de Karen: re menor, lento y tenso. Cuerdas, arpegio grave de piano, bajo largo, timbales y una campana.
const DUEL = (() => {
  const Dm = { v: [57, 62, 65, 69], b: 38 }, Bb = { v: [58, 62, 65, 70], b: 34 }, Gm = { v: [58, 62, 67, 70], b: 43 }, A = { v: [57, 61, 64, 69], b: 45 };
  const F = { v: [57, 60, 65, 69], b: 41 }, Cc = { v: [55, 60, 64, 67], b: 36 }, A7 = { v: [55, 61, 64, 67], b: 45 };
  const P1 = [Dm, Dm, Bb, Bb, Gm, Gm, A, A], P2 = [Dm, Bb, F, Cc, Gm, Dm, A7, A];
  const m1 = [
    [[0, 74, 6], [6, 77, 2], [8, 76, 8]], [[0, 74, 4], [4, 72, 4], [8, 73, 8]], [[0, 70, 6], [6, 72, 2], [8, 74, 8]], [[0, 77, 8], [8, 76, 4], [12, 74, 4]],
    [[0, 79, 6], [6, 77, 2], [8, 74, 8]], [[0, 70, 4], [4, 74, 4], [8, 79, 8]], [[0, 76, 6], [6, 73, 2], [8, 69, 8]], [[0, 73, 4], [4, 76, 4], [8, 81, 8]],
  ];
  const m2 = [
    [[0, 81, 8], [8, 77, 4], [12, 74, 4]], [[0, 82, 6], [6, 81, 2], [8, 77, 8]], [[0, 81, 4], [4, 77, 4], [8, 72, 8]], [[0, 79, 6], [6, 76, 2], [8, 72, 8]],
    [[0, 79, 4], [4, 82, 4], [8, 79, 8]], [[0, 77, 6], [6, 74, 2], [8, 69, 8]], [[0, 76, 4], [4, 73, 4], [8, 69, 4], [12, 73, 4]], [[0, 76, 12]],
  ];
  return { form: [[P1, null], [P1, m1], [P2, m2], [P1, m1]], bars: 32 };
})();
// cada lugar de la app tiene su canción
const SONG_OF = { map: 'bossa', school: 'lofi', lesson: 'lofi', duel: 'duel', arena: 'swing', game: 'swing', analyze: 'noir', progress: 'vals' };
const Music = {
  vol: 0.4, playing: false, gesture: false, view: 'map', timer: null, stopT: null, swapT: null, step: 0, nextT: 0, bus: null, song: 'bossa', vinyl: null,
  override: null, duck: 1, // override: una canción (o 'silence') que manda sobre la de la pantalla, como en la cinemática del duelo
  get bpm() { return SONGS[this.song].bpm; },
  // las canciones suenan igual de fuerte; duck la baja mientras se juega el duelo
  level() { return this.vol * SONGS[this.song].gain * this.duck; },
  enabled() { return S.settings.music !== false; },
  songFor(view) { return this.override && this.override !== 'silence' ? this.override : SONG_OF[view] || 'bossa'; },
  wanted() { return this.enabled() && this.gesture && !document.hidden && this.override !== 'silence' && (this.view !== 'play' || !!this.override); },
  setOverride(song) { this.override = song; this.update(); },
  setDuck(x) {
    this.duck = x; const c = Sound.ctx;
    if (!c || !this.bus || !this.playing || this.swapTo) return;
    const g = this.bus.master.gain, now = c.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(this.level(), now + 1.2);
  },
  update() {
    const w = this.wanted();
    if (w && !this.playing) this.start();
    else if (!w && this.playing) this.stop();
    else if (w && this.playing && this.songFor(this.view) !== (this.swapTo || this.song)) this.swap();
  },
  midi: n => 440 * Math.pow(2, (n - 69) / 12),
  build(c) {
    const master = c.createGain(); master.gain.value = 0;
    const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(tone); tone.connect(comp); comp.connect(c.destination);
    const len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const rev = c.createConvolver(); rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.32; rev.connect(wet); wet.connect(master);
    const trem = (rate, depth) => {
      const g = c.createGain(); g.gain.value = 1 - depth;
      const l = c.createOscillator(); l.frequency.value = rate; const lg = c.createGain(); lg.gain.value = depth;
      l.connect(lg); lg.connect(g.gain); l.start(); return g;
    };
    const ep = trem(4.2, 0.16), vib = trem(5.4, 0.28), pad = c.createGain(), bass = c.createGain(), perc = c.createGain(), kal = c.createGain(), vin = c.createGain();
    for (const g of [ep, vib, pad, kal]) { g.connect(master); g.connect(rev); }
    bass.connect(master); perc.connect(master); vin.connect(master); vin.gain.value = 0;
    const pr = c.createGain(); pr.gain.value = 0.25; perc.connect(pr); pr.connect(rev);
    this.bus = { master, tone, ep, vib, pad, bass, perc, kal, vin };
  },
  ep(c, t, n, dur, vel) { // piano eléctrico (FM)
    const f = this.midi(n), car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), a = c.createGain();
    car.frequency.value = f; mod.frequency.value = f;
    if (this.song === 'lofi') car.detune.value = (Math.random() - 0.5) * 14; // cinta un poco desafinada
    mg.gain.setValueAtTime(f * 1.3, t); mg.gain.exponentialRampToValueAtTime(f * 0.1, t + 0.8);
    mod.connect(mg); mg.connect(car.frequency);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vel, t + 0.008);
    a.gain.exponentialRampToValueAtTime(vel * 0.4, t + 0.45); a.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.45);
    car.connect(a); a.connect(this.bus.ep);
    const end = t + dur + 0.5; car.start(t); mod.start(t); car.stop(end); mod.stop(end);
  },
  vib(c, t, n, dur, vel) { // vibráfono
    const f = this.midi(n), o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), a2 = c.createGain();
    o.frequency.value = f; o2.frequency.value = f * 4;
    const rel = Math.max(1.1, dur * 1.3);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vel, t + 0.005); a.gain.exponentialRampToValueAtTime(0.0001, t + rel);
    a2.gain.setValueAtTime(0.0001, t); a2.gain.exponentialRampToValueAtTime(vel * 0.18, t + 0.004); a2.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(a); o2.connect(a2); a.connect(this.bus.vib); a2.connect(this.bus.vib);
    o.start(t); o2.start(t); o.stop(t + rel + 0.05); o2.stop(t + 0.3);
  },
  kalimba(c, t, n, vel) { // púa metálica: fundamental redonda y un parcial agudo que se apaga rápido
    const f = this.midi(n), o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), a2 = c.createGain();
    o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); o2.frequency.value = f * 5.95;
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vel, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    a2.gain.setValueAtTime(0.0001, t); a2.gain.exponentialRampToValueAtTime(vel * 0.22, t + 0.002); a2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(a); o2.connect(a2); a.connect(this.bus.kal); a2.connect(this.bus.kal);
    o.start(t); o2.start(t); o.stop(t + 1.15); o2.stop(t + 0.12);
  },
  bass(c, t, n, dur, vel) {
    const f = this.midi(n), o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), a = c.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 650;
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vel, t + 0.015);
    a.gain.exponentialRampToValueAtTime(vel * 0.55, t + dur * 0.8); a.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    o.connect(lp); o2.connect(lp); lp.connect(a); a.connect(this.bus.bass);
    o.start(t); o2.start(t); o.stop(t + dur + 0.12); o2.stop(t + dur + 0.12);
  },
  pad(c, t, notes, dur) { // colchón muy suave
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const a = c.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(0.018, t + 0.7); a.gain.setValueAtTime(0.018, t + dur - 0.3); a.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    lp.connect(a); a.connect(this.bus.pad);
    for (const n of notes) for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = this.midi(n + 12); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.7); }
  },
  noiseHit(c, t, type, freq, q, dur, vel) {
    const src = c.createBufferSource(); src.buffer = Sound.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const a = c.createGain(); a.gain.setValueAtTime(vel, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(a); a.connect(this.bus.perc); src.start(t); src.stop(t + dur + 0.02);
  },
  kick(c, t, vel, lo = 48, hi = 95, dur = 0.25) {
    const o = c.createOscillator(), a = c.createGain();
    o.frequency.setValueAtTime(hi, t); o.frequency.exponentialRampToValueAtTime(lo, t + 0.12);
    a.gain.setValueAtTime(vel, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a); a.connect(this.bus.perc); o.start(t); o.stop(t + dur + 0.02);
  },
  playStep(c, k, t) { if (this.song === 'lofi') this.playLofi(c, k, t); else if (this.song === 'duel') this.playDuel(c, k, t); else if (this.song === 'swing') playSwing(this, c, k, t); else if (this.song === 'noir') playNoir(this, c, k, t); else if (this.song === 'vals') playVals(this, c, k, t); else this.playBossa(c, k, t); },
  strings(c, t, notes, dur, vel) { // cuerdas: sierras desafinadas, filtro cerrado y ataque lento
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300;
    const a = c.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vel, t + 1.1); a.gain.setValueAtTime(vel, t + dur - 0.4); a.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
    lp.connect(a); a.connect(this.bus.pad);
    for (const n of notes) for (const det of [-9, 9]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = this.midi(n); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 1); }
  },
  playDuel(c, k, t) {
    const sp = 60 / this.bpm / 4, bar = Math.floor(k / 16), s = k % 16;
    const sec = Math.floor(bar / 8) % DUEL.form.length, [chords, mel] = DUEL.form[sec], bi = bar % 8, ch = chords[bi];
    const r = () => 0.88 + Math.random() * 0.24, hum = () => Math.random() * 0.006;
    // cuerdas: un acorde largo cada dos compases (o cada compás si cambia el acorde)
    if (s === 0 && (bi % 2 === 0 || chords[bi - 1] !== ch)) this.strings(c, t, ch.v.map(n => n - 12), sp * (chords[bi + 1] === ch ? 32 : 16), 0.016);
    // arpegio grave de piano en corcheas: fundamental, quinta, tercera, quinta…
    const arp = [0, 2, 1, 3, 0, 2, 1, 2];
    if (s % 2 === 0) { const n = ch.v[arp[s / 2]] - 12; this.ep(c, t + hum(), n, sp * 2.2, (s === 0 ? 0.05 : 0.032) * r()); }
    // bajo largo
    if (s === 0) this.bass(c, t, ch.b, sp * 14, 0.11 * r());
    if (s === 12 && bi % 2 === 1) this.bass(c, t, ch.b + 7 > 50 ? ch.b - 5 : ch.b + 7, sp * 3.5, 0.07 * r());
    // timbal al empezar cada frase y un latido suave en la introducción
    if (s === 0 && bi % 4 === 0) this.kick(c, t, 0.13, 38, 72, 0.9);
    if (!mel && (s === 8 || s === 10) && bi % 2 === 1) this.kick(c, t, s === 8 ? 0.07 : 0.05, 44, 80, 0.3);
    if (mel && s % 4 === 2) this.noiseHit(c, t + hum(), 'highpass', 8000, 0.7, 0.03, 0.022 * r());
    // campana
    if (mel) for (const [ms, n, len] of mel[bi]) if (ms === s) this.vib(c, t + hum(), n, len * sp, 0.085 * r());
  },
  playBossa(c, k, t) {
    const sp = 60 / this.bpm / 4, bar = Math.floor(k / 16), s = k % 16;
    const [chords, mel] = SONG.form[Math.floor(bar / 8) % SONG.form.length], bi = bar % 8, ch = chords[bi];
    const r = () => 0.85 + Math.random() * 0.3, hum = () => Math.random() * 0.008;
    // bajo de bossa: fundamental y quinta
    const fifth = ch.b + 7 > 50 ? ch.b - 5 : ch.b + 7;
    if (s === 0 || s === 8) this.bass(c, t, ch.b, sp * 5.5, 0.1 * r());
    if (s === 6 || s === 14) this.bass(c, t, fifth, sp * 1.8, 0.075 * r());
    // piano: ritmo sincopado que cambia cada compás
    const comp = bar % 2 ? { 2: 3, 6: 3, 12: 4 } : { 0: 5, 6: 3, 10: 4 };
    if (comp[s]) { const d = comp[s] * sp, v = (s === 0 ? 0.06 : 0.045) * r(); ch.v.forEach((n, i) => this.ep(c, t + hum() + i * 0.004, n, d, v)); }
    if (s === 0) this.pad(c, t, ch.v.slice(1), sp * 16);
    // escobillas, aro y bombo suave
    if (s % 2 === 0) this.noiseHit(c, t + hum(), 'highpass', 7000, 0.7, 0.05, (s % 4 === 2 ? 0.07 : 0.035) * r());
    const rim = bar % 2 ? [2, 6, 10] : [0, 3, 6, 10, 13];
    if (rim.includes(s)) this.noiseHit(c, t + hum(), 'bandpass', 1900, 5, 0.035, 0.11 * r());
    if (s === 0 || s === 8) this.kick(c, t, 0.06);
    // melodía
    if (mel) for (const [ms, n, len] of mel[bi]) if (ms === s) this.vib(c, t + hum(), n, len * sp, 0.095 * r());
  },
  playLofi(c, k, t) {
    const sp = 60 / this.bpm / 4, bar = Math.floor(k / 16), s = k % 16;
    const [chords, mel] = LOFI.form[Math.floor(bar / 8) % LOFI.form.length], bi = bar % 8, ch = chords[bi];
    const r = () => 0.85 + Math.random() * 0.3, hum = () => Math.random() * 0.012;
    const tt = t + (s % 2 ? sp * 0.3 : 0); // swing: las semicorcheas de contratiempo llegan tarde
    // Rhodes: acorde largo, rasgueado, y un toque suave en el "y" del tres
    if (s === 0) ch.v.forEach((n, i) => this.ep(c, tt + i * 0.018 + hum(), n, sp * 13, 0.062 * r()));
    if (s === 10 && bar % 2) ch.v.slice(1).forEach((n, i) => this.ep(c, tt + i * 0.014, n, sp * 4, 0.038 * r()));
    if (s === 0 && bar % 4 === 0) this.pad(c, t, ch.v.slice(1), sp * 16);
    // bajo redondo
    if (s === 0) this.bass(c, tt, ch.b, sp * 6, 0.08 * r());
    if (s === 7) this.bass(c, tt, ch.b + 12 > 52 ? ch.b + 7 : ch.b + 12, sp * 2, 0.06 * r());
    if (s === 10) this.bass(c, tt, ch.b, sp * 4, 0.065 * r());
    // batería: bombo, tarola apagada y hi-hats con swing
    if (s === 0 || s === 10 || (s === 7 && bar % 4 === 3)) this.kick(c, tt, 0.05, 60, 125, 0.24);
    if (s === 4 || s === 12) { this.noiseHit(c, tt + hum(), 'bandpass', 1700, 0.8, 0.16, 0.12 * r()); this.kick(c, tt, 0.035, 160, 210, 0.08); }
    if (s % 2 === 0) this.noiseHit(c, tt + hum(), 'highpass', 6800, 0.8, 0.028, (s % 4 === 2 ? 0.05 : 0.028) * r());
    if (s === 14 && bar % 2) this.noiseHit(c, tt, 'highpass', 6000, 0.7, 0.14, 0.03);
    // kalimba
    if (mel) for (const [ms, n] of mel[bi]) if (ms === s) this.kalimba(c, tt + hum(), n, 0.1 * r());
  },
  // crujido de disco: siseo muy bajito con chasquidos sueltos, en bucle
  startVinyl(c) {
    if (this.vinyl || !this.bus) return;
    const len = Math.floor(c.sampleRate * 3), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
    for (let k = 0; k < 26; k++) { const at = Math.floor(Math.random() * (len - 200)), amp = 0.3 + Math.random() * 0.7; for (let j = 0; j < 60; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.pow(1 - j / 60, 2); }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
    src.connect(hp); hp.connect(this.bus.vin); src.start();
    this.vinyl = src;
  },
  stopVinyl() { if (this.vinyl) { try { this.vinyl.stop(); } catch (e) { /* ya parado */ } this.vinyl = null; } },
  setSong(c, song) {
    this.song = song; this.step = 0; this.nextT = c.currentTime + 0.08;
    const Z = SONGS[song], now = c.currentTime;
    this.bus.tone.frequency.setTargetAtTime(Z.tone, now, 0.05);
    this.bus.vin.gain.setTargetAtTime(Z.vin, now, 0.1);
    if (Z.vin) this.startVinyl(c); else this.stopVinyl();
  },
  tick() {
    const c = Sound.ctx; if (!c) return;
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.35) {
      try { this.playStep(c, this.step, this.nextT); } catch (e) { /* nada */ }
      const Z = SONGS[this.song];
      this.nextT += 60 / this.bpm / 4; this.step = (this.step + 1) % (Z.bars() * Z.spb);
    }
  },
  start() {
    const c = Sound.ensure(); if (!c) return;
    if (!this.bus) this.build(c);
    clearTimeout(this.stopT); clearTimeout(this.swapT); this.swapTo = null;
    const want = this.songFor(this.view);
    if (want !== this.song) this.setSong(c, want);
    else if (!this.timer) { { const ph = SONGS[this.song].spb * 8; this.step = Math.floor(this.step / ph) * ph; } this.nextT = c.currentTime + 0.1; if (SONGS[want].vin) this.startVinyl(c); }
    if (!this.timer) this.timer = setInterval(() => this.tick(), 60);
    this.playing = true;
    const g = this.bus.master.gain, now = c.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(this.level(), now + 2.5);
    this.tick();
  },
  // cambio de canción: baja la que suena y sube la otra
  swap() {
    const c = Sound.ctx; if (!c || !this.bus) return;
    const to = this.songFor(this.view); this.swapTo = to;
    const g = this.bus.master.gain, now = c.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 0.7);
    clearTimeout(this.swapT);
    this.swapT = setTimeout(() => {
      this.swapTo = null;
      if (!this.playing) return;
      this.setSong(c, this.songFor(this.view));
      const t = c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(this.level(), t + 1.6);
    }, 720);
  },
  stop(fast) {
    this.playing = false;
    clearTimeout(this.swapT); this.swapTo = null;
    const c = Sound.ctx; if (!c || !this.bus) return;
    const g = this.bus.master.gain, now = c.currentTime, T = fast ? 0.3 : 1.2;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + T);
    clearTimeout(this.stopT);
    this.stopT = setTimeout(() => { if (!this.playing) { clearInterval(this.timer); this.timer = null; this.stopVinyl(); } }, T * 1000 + 400);
  },
};
{
  const unlock = () => {
    Music.gesture = true; Music.update();
    window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true); window.addEventListener('keydown', unlock, true);
  document.addEventListener('visibilitychange', () => Music.update());
}

// ---------------------------------------------------------------- mascota
// Personaje ilustrado por Karen. Se anima por capas: el cuerpo respira, salta y se inclina; encima va la cara
// (ojos y boca, hechos a partir de su dibujo), luego los accesorios (corona, lentes…) y las reacciones
// estilo manga (gota, brillos, "!", idea…). Ojos y boca son capas separadas: así parpadea y mueve la boca
// al hablar sin perder la expresión. Cada capa es un PNG transparente del mismo tamaño que base.png
// (assets/mascota/ojos-*.png y boca-*.png); null en una cara quiere decir "como en el dibujo original".
//
// Los gestos (brazos, manos y ropa) son poses de cuerpo completo hechas a partir del dibujo de Karen: cada una lleva
// la cabeza original de Karen en el mismo lugar que base.png, así que la cara (ojos, boca, parpadeo, lentes)
// encaja igual en todas. Al cambiar de gesto la pose nueva entra con un fundido corto, junto con el saltito o
// el balanceo del cuerpo que ya tiene cada ánimo. Las poses miden 620 x 1162 y empiezan en (-100, -60): los
// brazos y las manos pueden salirse del dibujo original.
const MASCOT = {
  name: 'Karen',
  w: 420, h: 1102, // tamaño del dibujo base en sus unidades (pixeles del PNG)
  base: 'mascota/base.png',
  glasses: 'mascota/lentes.png',
  eyes: ['cerrados', 'feliz', 'guino', 'sorprendida', 'pensando', 'preocupada'],
  mouths: ['sonrisa', 'abierta', 'grande', 'o', 'dormida', 'hmm', 'ondulada', 'habla'],
  faces: { // ánimo: [ojos, boca]
    idle: [null, null], point: [null, 'sonrisa'], happy: ['feliz', 'abierta'], cheer: ['feliz', 'grande'],
    wave: ['guino', null], think: ['pensando', 'hmm'], surprise: ['sorprendida', 'o'], worry: ['preocupada', 'ondulada'],
    angry: ['preocupada', 'ondulada'], sleepy: ['cerrados', 'dormida'],
  },
  blink: 'cerrados', talk: 'habla',
  openEyes: [null, 'sorprendida', 'pensando', 'preocupada', 'seria', 'orgullosa', 'concentrada'], // las que pueden parpadear
  // Karen maestra (duelo final): blazer, falda, lentes rectangulares y cara seria. Cada ánimo "m-…" es una pose
  // famosa de ajedrecista con su cara. Al hablar usa una boca seria, sin la lengua de fuera.
  master: {
    'm-idle': { pose: 'maestra-reposo', face: ['seria', 'recta'] },             // de pie, esperando tu jugada
    'm-hello': { pose: 'maestra-saludo', face: ['seria', 'media-sonrisa'] },    // bienvenida al duelo
    'm-think': { pose: 'maestra-pensador', face: ['concentrada', 'recta'] },    // su turno: calcula
    'm-focus': { pose: 'maestra-concentracion', face: ['concentrada', 'recta'] }, // jugadas críticas
    'm-winning': { pose: 'maestra-brazos-cruzados', face: ['orgullosa', 'media-sonrisa'] }, // ella va ganando
    'm-shock': { pose: 'maestra-sienes', face: ['sorprendida', 'o'] },          // tu jugada brillante
    'm-respect': { pose: 'maestra-saludo-militar', face: ['seria', 'media-sonrisa'] }, // buena jugada tuya
    'm-offer': { pose: 'maestra-invita', face: ['seria', 'media-sonrisa'] },    // tablas, "tu turno"
    'm-win': { pose: 'maestra-puno-pecho', face: ['orgullosa', 'recta'] },      // Karen gana
    'm-lose': { pose: 'maestra-rey', face: ['orgullosa', 'media-sonrisa'] },    // Karen tumba su rey
  },
  masterTalk: 'habla-seria', masterGlasses: 'mascota/lentes-maestra.png',
  // Pose de cada ánimo (si hay varias, se turnan). Sin pose = brazos abajo, como en el dibujo original.
  // "Explica" (point) señala arriba o abajo según dónde esté lo que explica.
  poses: {
    point: ['explica-arriba'],
    happy: ['feliz', 'feliz-2', 'pulgar'],   // puño arriba de un lado o del otro, o pulgar arriba
    cheer: ['bien'],                         // los dos puños arriba
    wave: ['saludo'],                        // ✌ junto a la cara (con guiño)
    think: ['pensando'],                     // el índice en la mejilla, un brazo cruzado
    surprise: ['sorpresa'],                  // las palmas arriba: "¡¿qué?!"
    worry: ['preocupada'],                   // las manos juntas bajo la barbilla
  },
  lupa: 'lupa',                              // la lupa en la mano (con el accesorio "magnifier")
  pointDown: 'explica-abajo',
  posebox: { x: -100, y: -60, width: 620, height: 1162 },
  src: (kind, name) => `mascota/${kind}-${name}.png`,
  poseSrc: name => `mascota/pose-${name}.png`,
  all() {
    const poses = new Set([...Object.values(this.poses).flat(), this.lupa, this.pointDown]);
    return [this.base, this.glasses, ...[...poses].map(this.poseSrc),
      ...this.eyes.map(n => this.src('ojos', n)), ...this.mouths.map(n => this.src('boca', n))];
  },
  // las capas de la maestra solo se cargan cuando el duelo ya está abierto
  allMaster() {
    const M = Object.values(this.master);
    return [this.masterGlasses, this.src('boca', this.masterTalk), ...new Set([...M.map(m => this.poseSrc(m.pose)),
      ...M.map(m => this.src('ojos', m.face[0])), ...M.map(m => this.src('boca', m.face[1]))])];
  },
};
// Se cargan una sola vez para que el primer parpadeo o el primer gesto no tarden.
let mascotLoaded = false, masterLoaded = false;
function preloadMascot() {
  if (mascotLoaded) return; mascotLoaded = true;
  for (const src of MASCOT.all()) { const im = new Image(); im.decoding = 'async'; im.src = src; }
}
function preloadMaster() {
  if (masterLoaded) return Promise.resolve(); masterLoaded = true;
  return Promise.all(MASCOT.allMaster().map(src => new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = im.onerror = res; im.src = src; })));
}
const MV = { x: -90, y: -210, w: 620, h: 1312 }; // lienzo con espacio para reacciones arriba y a los lados
const KHEAD = { x: 30, y: -6, w: 310, h: 310 };   // solo la cara, para el circulito junto al tablero
const INK = '#1b1424', RED = '#e3141b';
const star4 = (x, y, r, fill, d = 0) => `<path class="tw" style="animation-delay:${d}s" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
const zpath = (x, y, w) => `<path d="M${x} ${y}h${w}l${-w} ${w}h${w}" fill="none" stroke="${INK}" stroke-width="${Math.max(7, w / 5)}" stroke-linecap="round" stroke-linejoin="round"/>`;
const note = (x, y, fill) => `<g><ellipse cx="${x}" cy="${y}" rx="17" ry="12" transform="rotate(-20 ${x} ${y})" fill="${fill}" stroke="${INK}" stroke-width="5"/><path d="M${x + 14} ${y - 4}V${y - 70}q18 10 26 30" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g>`;
const EMOTES = { // todas del lado izquierdo y arriba de la cabeza (a la derecha va el globo), lejos de las manos levantadas
  sparkle: star4(46, -44, 34, '#fff', 0) + star4(112, -150, 44, RED, .25) + star4(-30, 52, 22, '#fff', .5) + star4(240, -176, 26, '#fff', .7),
  sweat: `<g class="drip"><path d="M84 28C66 68 60 90 74 104c15 14 38 2 32-22-3-14-12-32-22-54z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M78 80c-2 7 0 13 5 16" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g>`,
  exclaim: `<g class="popin"><g transform="translate(96 0)"><path d="M42 -196h36l-10 86h-16z" fill="${RED}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cx="60" cy="-84" r="13" fill="${RED}" stroke="${INK}" stroke-width="6"/><path d="M118 -66l14-28M8 -84l-24-18M112 -140l26-14" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g></g>`,
  question: `<g class="popin"><g transform="translate(110 -20)"><path d="M30 -160c0-40 66-44 66-6 0 26-30 26-30 54" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path d="M30 -160c0-40 66-44 66-6 0 26-30 26-30 54" fill="none" stroke="${RED}" stroke-width="9" stroke-linecap="round"/><circle cx="66" cy="-76" r="12" fill="${RED}" stroke="${INK}" stroke-width="6"/></g></g>`,
  vein: `<g class="throb" fill="none" stroke-linecap="round"><g stroke="${INK}" stroke-width="16"><path d="M18 8q12 12 0 26"/><path d="M54 8q-12 12 0 26"/><path d="M22 2q14 12 28 0"/><path d="M22 40q14-12 28 0"/></g><g stroke="${RED}" stroke-width="8"><path d="M18 8q12 12 0 26"/><path d="M54 8q-12 12 0 26"/><path d="M22 2q14 12 28 0"/><path d="M22 40q14-12 28 0"/></g></g>`,
  think: `<g class="popin"><circle cx="196" cy="-22" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="178" cy="-62" r="16" fill="#fff" stroke="${INK}" stroke-width="6"/><g transform="translate(-214 -44)"><path d="M300 -112c-6-34 34-50 54-30 14-26 62-20 64 12 30 4 34 46 6 54-4 26-44 30-58 14-18 18-56 12-60-14-28-4-30-40-6-36z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><g class="dots"><circle cx="336" cy="-104" r="8" fill="${INK}"/><circle cx="364" cy="-104" r="8" fill="${INK}"/><circle cx="392" cy="-104" r="8" fill="${RED}"/></g></g></g>`,
  idea: `<g class="popin"><g transform="translate(-170 -16)"><path d="M300 -60c-34-16-40-70-6-90 30-18 72 4 70 40-1 22-14 30-20 48z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M302 -58h40l-4 22h-32z" fill="${INK}"/><path d="M318 -120q10 18 0 36" fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round"/><g stroke="${RED}" stroke-width="8" stroke-linecap="round" class="rays"><path d="M266 -152l-18-14"/><path d="M322 -182v-24"/><path d="M380 -152l18-14"/><path d="M392 -104h22"/></g></g></g>`,
  zzz: `<g class="float">${zpath(96, -72, 30)}${zpath(54, -142, 42)}${zpath(12, -204, 50)}</g>`, // a un lado del gorro de dormir
  heart: `<g class="beat"><g transform="translate(-150 -60)"><path d="M300 -40c-48-34-44-80-12-80 16 0 24 12 26 20 2-8 10-20 26-20 32 0 36 46-12 80l-14 10z" fill="${RED}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/></g></g>`,
  notes: `<g class="float">${note(170, -50, INK)}${note(96, -130, RED)}</g>`,
};
const PROPS = {
  crown: `<g class="prop-drop"><g transform="translate(180 18) rotate(-9)"><path d="M-70 0l-8-66 40 34 38-82 38 82 40-34-8 66z" fill="${RED}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><rect x="-72" y="-8" width="144" height="20" rx="4" fill="${INK}"/><circle cx="-36" cy="2" r="5" fill="#fff"/><circle cx="0" cy="2" r="5" fill="#fff"/><circle cx="36" cy="2" r="5" fill="#fff"/><circle cx="-78" cy="-66" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="0" cy="-82" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="78" cy="-66" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/></g></g>`,
  partyhat: `<g class="prop-drop"><g transform="translate(196 14) rotate(16)"><path d="M-50 0L0 -128 50 0z" fill="#fff" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-30 -52L18 -36M-16 -88L10 -80M-42 -20L36 -2" stroke="${RED}" stroke-width="12" stroke-linecap="round"/><path d="M-52 0q52 18 104 0" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><circle cx="0" cy="-132" r="15" fill="${RED}" stroke="${INK}" stroke-width="6"/></g></g>`,
  nightcap: `<g class="prop-drop"><path d="M92 50C96 -30 210 -64 268 -6c30 30 50 74 74 120l-34 6c-16-40-30-62-46-74l-6 30C200 34 140 38 92 50z" fill="${RED}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M90 46q90-34 176-10l2 26q-90-22-176 10z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cx="330" cy="126" r="22" fill="#fff" stroke="${INK}" stroke-width="7"/></g>`,
};
// En modo oscuro las líneas de tinta se perderían contra el fondo: cada reacción lleva debajo una copia con
// contorno claro, como una estampa (la copia solo se ve en modo oscuro).
const halo = svg => `<g class="m-halo">${svg}</g>${svg}`;
const THEME_WORLD = t => t.includes('defense') ? 'defense' : t.includes('mateIn1') ? 'mate1' : t.includes('mateIn2') ? 'mate2' : t.includes('fork') ? 'fork'
  : t.some(x => x === 'pin' || x === 'skewer') ? 'pin' : t.includes('discoveredAttack') ? 'discovered' : t.includes('hangingPiece') ? 'hanging' : 'mix';
// Elige una frase de Karen sin repetir hasta agotar la lista, y nunca la misma dos veces seguidas.
// {name}, {n}, {rank}, {rating}, {lesson}, {move} y {streak} se cambian por sus valores.
const LINE_BAG = {};
function karenLine(pool, vars = {}) {
  const list = KAREN_LINES[pool]; if (!list || !list.length) return '';
  let bag = LINE_BAG[pool];
  if (!bag || !bag.left.length) {
    const last = bag ? bag.last : -1, idx = shuffle(list.map((_, i) => i));
    if (idx.length > 1 && idx[0] === last) idx.push(idx.shift());
    bag = LINE_BAG[pool] = { left: idx, last };
  }
  const i = bag.left.shift(); bag.last = i;
  const fill = t => t.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null && vars[k] !== '' ? String(vars[k]) : '').replace(/,\s*([!?.¡¿])/g, '$1').replace(/¡\s*!\s*/g, '').replace(/\s{2,}/g, ' ').trim();
  const item = list[i];
  return typeof item === 'string' ? fill(item) : Object.assign({}, item, { text: fill(item.text) });
}
// Un dibujo de Karen con sus capas: cuerpo que respira, ánimo, accesorios y reacciones.
// Lo usan la mascota flotante, la Escuela y las celebraciones; vb recorta el dibujo (MV = completo).
class KarenFig {
  constructor(vb = MV) {
    preloadMascot();
    this.timers = {}; this.mood = 'idle'; this.face = MASCOT.faces.idle; this.shown = [null, null]; this.talking = false; this.lastPose = {};
    this.svg = svgEl('svg', { viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`, preserveAspectRatio: 'xMidYMin meet', class: 'm-svg', 'aria-hidden': 'true' });
    const full = { x: 0, y: 0, width: MASCOT.w, height: MASCOT.h };
    const layer = () => svgEl('image', Object.assign({ display: 'none' }, full));
    // cuerpo (con el gesto) · pose que entra con fundido · ojos · boca · lentes · accesorios · reacciones
    this.img = svgEl('image', Object.assign({ href: MASCOT.base }, full));
    this.next = svgEl('image', Object.assign({ display: 'none' }, full));
    this.bodyPose = null;
    this.eyes = layer(); this.mouth = layer();
    this.lentes = svgEl('image', Object.assign({ href: MASCOT.glasses, class: 'm-lentes', display: 'none' }, full));
    this.lentesM = svgEl('image', Object.assign({ class: 'm-lentes', display: 'none' }, full)); // los de la maestra (se cargan al usarlos)
    this.props = svgEl('g', { class: 'm-props' }); this.emote = svgEl('g', { class: 'm-emote' });
    this.svg.append(this.img, this.next, this.eyes, this.mouth, this.lentes, this.lentesM, this.props, this.emote);
    this.body = h('div', { class: 'm-body' }); this.body.append(this.svg);
    // parpadea sola mientras esté en la página (la mascota flotante lo controla ella misma al mostrarse)
    const born = Date.now();
    this.startBlink(() => this.body.isConnected || Date.now() - born < 4000);
  }
  // pone una capa de la cara; si el nombre es null se ve la del dibujo original
  setLayer(i, name) {
    if (this.shown[i] === name) return;
    this.shown[i] = name;
    const el = i ? this.mouth : this.eyes;
    if (!name) { el.setAttribute('display', 'none'); return; }
    el.setAttribute('href', MASCOT.src(i ? 'boca' : 'ojos', name)); el.removeAttribute('display');
  }
  pose({ mood = 'idle', prop = null, emote = null, at = null } = {}, bigEmote = false) {
    const M = MASCOT.master[mood];
    this.mood = mood; this.face = M ? M.face : MASCOT.faces[mood] || MASCOT.faces.idle;
    clearTimeout(this.timers.unblink);
    this.setLayer(0, this.face[0]);
    if (!this.talking) this.setLayer(1, this.face[1]); // si está hablando, la boca nueva entra en el siguiente movimiento
    this.body.removeAttribute('data-mood'); void this.body.offsetWidth; this.body.setAttribute('data-mood', mood);
    const props = [].concat(prop || []);
    this.setPose(M ? M.pose : props.includes('magnifier') ? MASCOT.lupa : this.poseFor(mood, at));
    // la maestra siempre lleva sus lentes rectangulares; caen a la cara la primera vez
    if (!!M !== !this.lentesM.hasAttribute('display')) {
      if (M) { this.lentesM.setAttribute('href', MASCOT.masterGlasses); this.lentesM.removeAttribute('display'); this.lentesM.classList.remove('pop'); void this.lentesM.getBoundingClientRect(); this.lentesM.classList.add('pop'); }
      else this.lentesM.setAttribute('display', 'none');
    }
    const lentes = !M && props.includes('glasses');
    if (lentes !== !this.lentes.hasAttribute('display')) {
      if (lentes) { this.lentes.removeAttribute('display'); this.lentes.classList.remove('pop'); void this.lentes.getBoundingClientRect(); this.lentes.classList.add('pop'); }
      else this.lentes.setAttribute('display', 'none');
    }
    this.props.innerHTML = props.map(p => (PROPS[p] ? halo(PROPS[p]) : '')).join('');
    this.emote.innerHTML = emote && EMOTES[emote] ? halo(EMOTES[emote]) : '';
    // en pantallas chicas las reacciones se dibujan un poco más grandes para que se lean
    this.emote.setAttribute('transform', bigEmote ? 'translate(170 0) scale(1.3) translate(-170 0)' : '');
  }
  // Dónde queda en la pantalla un punto del dibujo. La mascota flotante lo cambia por su posición final (así no
  // cuenta la animación con la que entra desde abajo).
  toScreen(x, y) {
    const m = this.svg.getScreenCTM && this.svg.getScreenCTM();
    if (!m || !this.svg.isConnected) return null;
    const p = new DOMPoint(x, y).matrixTransform(m);
    return { x: p.x, y: p.y };
  }
  // Qué pose lleva un ánimo. Si tiene varias se turnan (nunca la misma dos veces seguidas). "Explica" señala hacia
  // abajo cuando lo que explica (lo resaltado del tutorial, el tablero, un botón) queda abajo del hombro.
  poseFor(mood, at) {
    const list = MASCOT.poses[mood];
    if (!list) return null;
    if (mood === 'point') {
      const target = typeof at === 'function' ? at() : at || (this.pointAt && this.pointAt());
      const S = target && this.toScreen(264, 300);
      if (S) {
        const r = target.getBoundingClientRect ? target.getBoundingClientRect() : { left: target.x, top: target.y, width: 0, height: 0 };
        if (r.top + r.height / 2 > S.y + 30) return MASCOT.pointDown;
      }
      return list[0];
    }
    if (list.length === 1) return list[0];
    const opts = list.filter(p => p !== this.lastPose[mood]);
    const p = opts[Math.floor(Math.random() * opts.length)];
    this.lastPose[mood] = p;
    return p;
  }
  // Cambia el dibujo del cuerpo. La pose nueva aparece encima de la anterior con un fundido rápido y luego se
  // desvanece lo que quedaba de la anterior (los brazos que ya no están): así nunca se ve el cuerpo transparente.
  setPose(name) {
    if (name === this.bodyPose) return;
    this.bodyPose = name;
    const href = name ? MASCOT.poseSrc(name) : MASCOT.base;
    const box = name ? MASCOT.posebox : { x: 0, y: 0, width: MASCOT.w, height: MASCOT.h };
    const apply = el => { el.setAttribute('href', href); for (const k in box) el.setAttribute(k, box[k]); };
    const { img, next } = this, st = (el, t, o) => { el.style.transition = t; el.style.opacity = o; };
    clearTimeout(this.timers.pose);
    if (this.pending) this.pending();     // termina el cambio anterior si todavía no acababa
    const finish = this.pending = () => {
      this.pending = null; clearTimeout(this.timers.pose);
      st(img, 'none', 1); apply(img); next.setAttribute('display', 'none');
    };
    if (reduceMotion || !this.body.isConnected) { finish(); return; }
    apply(next); st(next, 'none', 0); next.removeAttribute('display');
    void next.getBoundingClientRect();
    st(next, 'opacity .12s ease-out', 1);
    this.timers.pose = setTimeout(() => {
      st(img, 'opacity .1s ease-in', 0);
      this.timers.pose = setTimeout(finish, 110);
    }, 120);
  }
  // Al hablar la boca se abre y se cierra a un ritmo un poco irregular, como al decir sílabas.
  // Con movimiento reducido solo se queda abierta mientras escribe.
  talkMouth() { return MASCOT.master[this.mood] ? MASCOT.masterTalk : MASCOT.talk; }
  startTalk() {
    this.body.classList.add('talking'); this.talking = true;
    clearTimeout(this.timers.talk);
    if (reduceMotion) { this.setLayer(1, this.talkMouth()); return; }
    let open = false;
    const flap = () => {
      open = !open; this.setLayer(1, open ? this.talkMouth() : this.face[1]);
      this.timers.talk = setTimeout(flap, open ? 100 + Math.random() * 70 : 70 + Math.random() * 60);
    };
    flap();
  }
  // en comas y puntos la boca se cierra un momento, como al tomar aire
  rest(ms) {
    if (!this.talking || reduceMotion) return;
    clearTimeout(this.timers.talk); this.setLayer(1, this.face[1]);
    this.timers.talk = setTimeout(() => { if (this.talking) this.startTalk(); }, ms);
  }
  stopTalk() {
    this.body.classList.remove('talking'); this.talking = false;
    clearTimeout(this.timers.talk); this.setLayer(1, this.face[1]);
  }
  startBlink(alive) {
    clearTimeout(this.timers.blink);
    if (reduceMotion) return;
    const blink = then => {
      if (!MASCOT.openEyes.includes(this.face[0])) return;
      this.setLayer(0, MASCOT.blink);
      this.timers.unblink = setTimeout(() => { this.setLayer(0, this.face[0]); if (then) this.timers.unblink = setTimeout(then, 140); }, 120);
    };
    const go = () => {
      if (!alive()) return;
      blink(Math.random() < 0.18 ? () => blink() : null); // a veces parpadea dos veces seguidas
      this.timers.blink = setTimeout(go, 2600 + Math.random() * 3600);
    };
    this.timers.blink = setTimeout(go, 1400 + Math.random() * 1200);
  }
  stopBlink() { clearTimeout(this.timers.blink); clearTimeout(this.timers.unblink); this.setLayer(0, this.face[0]); }
}
// Escribe letra por letra con una vocecita por letra, como en los juegos de rol. Cada globo tarda 2.6 s como máximo:
// los textos largos van más rápido. El globo ya tiene su tamaño final desde el principio, así no "brinca".
class Typer {
  constructor() { this.cur = null; this.t = null; }
  type(el, text, fig, done) {
    this.stop();
    const shown = h('span', { class: 'ty-text', 'aria-hidden': 'true' });
    el.textContent = '';
    el.append(h('span', { class: 'ty-ghost', 'aria-hidden': 'true' }, text), shown, h('span', { class: 'visually-hidden' }, text));
    const pause = { '.': 4, '!': 4, '?': 4, ',': 2.5, ':': 2.5, ';': 2.5, '…': 4 };
    const chars = [...text], weight = chars.reduce((a, c) => a + (pause[c] || 1), 0);
    const step = clamp(2600 / weight, 8, 34);
    let i = 0, lastSnd = 0;
    const cur = this.cur = { text, shown, done, fig };
    if (fig) fig.startTalk();
    const tick = () => {
      if (this.cur !== cur) return;
      if (i >= chars.length) return this.finish();
      const c = chars[i++]; shown.textContent = chars.slice(0, i).join('');
      if (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(c)) { const now = performance.now(); if (now - lastSnd > 18) { lastSnd = now; Sound.play('voice'); } }
      else if (fig && (pause[c] || 1) >= 2.5 && i < chars.length) fig.rest(step * pause[c] + 40);
      this.t = setTimeout(tick, step * (pause[c] || 1));
    };
    tick();
  }
  finish() {
    const c = this.cur; if (!c) return;
    clearTimeout(this.t); this.cur = null;
    c.shown.textContent = c.text; if (c.fig) c.fig.stopTalk();
    if (c.done) c.done();
  }
  stop() { const c = this.cur; clearTimeout(this.t); this.cur = null; if (c && c.fig) c.fig.stopTalk(); }
}
const Mascot = {
  el: null, mode: null, shown: false, lastAt: 0, lastIdle: Date.now(), lastPuzzle: 0, timers: {}, ty: new Typer(),
  get typing() { return this.ty.cur; },
  enabled() { return S.settings.mascot !== false; },
  mount() {
    if (this.el) return;
    this.f = new KarenFig(MV);
    // para señalar: dónde queda un punto del dibujo cuando la mascota ya está en su lugar (sin la animación de entrada)
    this.f.toScreen = (x, y) => {
      const st = this.fig.style, w = parseFloat(st.width), hg = parseFloat(st.height);
      if (!w || !hg) return null;
      const top = innerHeight - parseFloat(st.bottom) - hg;
      return { x: parseFloat(st.left) + (x - MV.x) * w / MV.w, y: top + (y - MV.y) * hg / MV.h };
    };
    const hit = svgEl('rect', { class: 'm-hit', x: 30, y: 0, width: 300, height: 760, fill: 'transparent' });
    hit.addEventListener('click', () => this.tap());
    this.f.svg.append(hit);
    this.body = this.f.body;
    this.fig = h('div', { class: 'm-fig' }); this.fig.append(this.body);
    this.bub = h('div', { class: 'm-bubble speech', role: 'status', 'aria-live': 'polite', onclick: () => (this.ty.cur ? this.finishType() : this.hide()) });
    this.el = h('div', { class: 'mascot' }, this.fig, this.bub);
    document.body.append(this.el);
    window.addEventListener('resize', () => { if (this.shown) this.layout(this.mode); });
  },
  // tamaño y posición: 'tour' grande, 'tip' mediana, 'play' chica (para no tapar el tablero)
  layout(mode) {
    this.mount(); this.mode = mode;
    const W = innerWidth, Hv = innerHeight;
    const H = mode === 'tour' ? clamp(Hv * 0.5, 280, 480) : mode === 'play' ? clamp(Hv * 0.3, 200, 290) : clamp(Hv * 0.4, 240, 380);
    const vis = H * (mode === 'play' ? 0.5 : 0.6), s = H / MASCOT.h;
    const col = $('#app').classList.contains('wide') ? 1120 : 560, colLeft = (W - Math.min(W, col)) / 2;
    const L = W > 900 ? Math.max(8, colLeft - 12 - (MASCOT.w + 40) * s) : 2 + 62 * s; // espacio para las manos cuando levanta los brazos
    Object.assign(this.fig.style, { left: (L + MV.x * s) + 'px', bottom: -(MASCOT.h * s - vis) + 'px', width: MV.w * s + 'px', height: MV.h * s + 'px' });
    this.fig.style.setProperty('--out', (vis + 40 + 210 * s) + 'px');
    // globo a la derecha de la cara; si no cabe, arriba de la cabeza
    let left = L + 272 * s, bottom = Math.max(14, vis - 196 * s), above = false;
    if (W - left - 12 < 210) { left = 12; bottom = vis + 24; above = true; }
    const maxW = Math.min(360, W - left - 12);
    this.geo = { left, bottom, maxW, above, s, vis };
    Object.assign(this.bub.style, { left: left + 'px', bottom: bottom + 'px', maxWidth: maxW + 'px' });
    this.bub.classList.toggle('above', above);
    return this.geo;
  },
  pose(o = {}) {
    this.mount();
    this.mood = o.mood || 'idle';
    this.f.pose(o, !!(this.geo && this.geo.s < 0.36));
  },
  show() {
    this.mount();
    if (!this.shown) { this.shown = true; void this.fig.offsetWidth; Sound.play('pop'); }
    this.el.classList.add('show');
    this.f.startBlink(() => this.shown);
  },
  hide(now) {
    if (!this.el) return;
    clearTimeout(this.timers.auto); clearTimeout(this.timers.bub); this.stopType();
    this.bub.classList.remove('on');
    if (tour) return;
    this.shown = false; this.f.stopBlink();
    if (now) { this.el.classList.add('instant'); setTimeout(() => this.el && this.el.classList.remove('instant'), 60); }
    this.el.classList.remove('show');
  },
  tap() {
    if (this.ty.cur) return this.finishType();
    if (!tour) return this.hide();
    this.pose({ mood: 'happy', emote: 'heart' }); haptic(15);
    clearTimeout(this.timers.tap);
    this.timers.tap = setTimeout(() => { if (tour) this.pose(tour.steps[tour.i]); }, 1400);
  },
  type(el, text, done) { this.mount(); this.ty.type(el, text, this.f, done); },
  finishType() { this.ty.finish(); },
  stopType() { this.ty.stop(); },
  // consejo con globo; se cierra solo o al tocarlo
  say(text, o = {}) {
    if (tour || !text || DUEL_CINE) return false;
    if (!o.force && (!this.enabled() || document.body.classList.contains('gated'))) return false;
    if (!o.force && Date.now() - this.lastAt < (o.gap == null ? 15000 : o.gap)) return false;
    this.lastAt = Date.now();
    if (!o.mode && Music.view === 'play') return this.sayInline(text, o);
    const was = this.shown;
    this.layout(o.mode || 'tip');
    this.pose(o); this.show();
    const p = h('p'); this.bub.textContent = '';
    this.bub.append(h('span', { class: 'm-name' }, MASCOT.name), p, h('span', { class: 'm-close', 'aria-hidden': 'true' }, '×'));
    clearTimeout(this.timers.bub); this.bub.classList.remove('on');
    this.timers.bub = setTimeout(() => { this.bub.classList.add('on'); this.type(p, text); }, was ? 60 : 420);
    clearTimeout(this.timers.auto);
    this.timers.auto = setTimeout(() => this.hide(), o.ms || clamp(3200 + text.length * 55, 4500, 11000));
    return true;
  },
  // En los puzzles Karen no flota encima: aparece junto al tablero (o en el resultado) y empuja lo demás hacia abajo.
  noteTy: new Typer(),
  sayInline(text, o = {}) {
    const anchor = $('#view-play .result .stat-grid') || $('#view-play #status');
    if (!anchor || $('#view-play').hidden) return false;
    this.clearNote(true);
    const fig = new KarenFig(KHEAD), p = h('p');
    const close = () => { this.noteTy.stop(); note.classList.add('out'); setTimeout(() => note.remove(), 220); };
    const note = h('div', { class: 'k-note', role: 'status', 'aria-live': 'polite', onclick: () => (this.noteTy.cur ? this.noteTy.finish() : close()) },
      h('div', { class: 'k-face', 'aria-hidden': 'true' }, fig.body),
      h('div', { class: 'speech k-say' }, h('span', { class: 'm-name' }, MASCOT.name), p, h('span', { class: 'm-close', 'aria-hidden': 'true' }, '×')));
    const acts = $('#view-play #actions');
    if (anchor.id === 'status' && acts && innerHeight < 700 && !matchMedia('(orientation: landscape)').matches) acts.after(note);
    else if (anchor.id === 'status') anchor.after(note); else anchor.before(note);
    fig.pose(o); Sound.play('pop');
    this.noteTy.type(p, text, fig);
    return true;
  },
  clearNote(now) { this.noteTy.stop(); for (const n of $$('.k-note')) { if (now) n.remove(); else { n.classList.add('out'); setTimeout(() => n.remove(), 220); } } },
  react(kind, d = {}) {
    const name = (S.profile && S.profile.name) || '';
    const say = (text, o) => this.say(text, o);
    switch (kind) {
      case 'greet': {
        const day = todayStr(), rec = S.daily[day], hr = new Date().getHours(), sd = streakDays();
        const back = d.prevVisit && Date.now() - d.prevVisit > 3 * 864e5;
        const first = karenLine(back ? 'greetBack' : hr >= 5 && hr < 12 ? 'greetMorning' : hr >= 12 && hr < 19 ? 'greetAfternoon' : 'greetNight', { name });
        const second = sd >= 3 && Math.random() < 0.5 ? karenLine('greetStreak', { streak: sd })
          : schoolGated() ? 'Hoy toca seguir en mi escuela: ¡ya casi sabes jugar!'
            : rec && rec.done ? karenLine('greetDailyDone') : karenLine('greetDaily', { n: dailyNumber(day) });
        return say(first + ' ' + second, { mood: 'wave', emote: 'sparkle', gap: 0 });
      }
      case 'idle': { const t = karenLine('idle'); return say(t.text, t); }
      case 'puzzle-fail': {
        if (Date.now() - this.lastPuzzle < 90000) return false;
        const meta = WORLD_META[THEME_WORLD(d.themes || [])] || WORLD_META.mix;
        const text = Math.random() < 0.5 ? meta.lesson[Math.floor(Math.random() * meta.lesson.length)] : karenLine('puzzleFail');
        const ok = say(text, { mood: 'worry', emote: 'sweat', gap: 0, ms: 7000 });
        if (ok) this.lastPuzzle = Date.now(); return ok;
      }
      case 'streak': return say(karenLine('streak'), { mood: 'cheer', emote: Math.random() < 0.5 ? 'sparkle' : 'heart', gap: 0, ms: 3600 });
      case 'level-perfect': return say(karenLine('perfect', { name, rating: Math.round(S.rating) }), { mood: 'cheer', prop: 'partyhat', emote: 'sparkle', gap: 0 });
      case 'level-pass': return Math.random() < 0.5 && say(karenLine('pass'), { mood: 'happy', emote: 'sparkle', gap: 0 });
      case 'level-fail': return say(karenLine('fail'), { mood: 'worry', emote: 'sweat', gap: 0 });
      case 'no-lives': return say(karenLine('noLives'), { mood: 'sleepy', prop: 'nightcap', emote: 'zzz', gap: 0, ms: 9000 });
      case 'daily-done': return say(karenLine(d.perfect ? 'dailyPerfect' : 'daily'), { mood: 'cheer', emote: 'sparkle', prop: d.perfect ? 'partyhat' : null, gap: 0 });
      case 'inf-level': return say(karenLine('infLevel', { lv: d.lv }), { mood: Math.random() < 0.5 ? 'happy' : 'cheer', emote: 'sparkle', gap: 0, ms: 4200 });
      case 'inf-record': return say(karenLine('infRecord', { n: d.n }), { mood: 'cheer', prop: 'partyhat', emote: 'sparkle', gap: 0 });
      case 'inf-end': return say(karenLine('infEnd'), { mood: d.n >= 10 ? 'happy' : 'wave', emote: d.n >= 10 ? 'heart' : 'sparkle', gap: 0 });
      case 'rank-up': return say(d.k === RANKS.length - 1 ? karenLine('rankTop') : karenLine('rankUp', { rank: RANKS[d.k].name }), { mood: 'cheer', prop: 'crown', emote: 'sparkle', gap: 0, force: this.enabled() });
    }
    return false;
  },
};
// consejos cuando la persona se queda quieta en el mapa
let lastInput = Date.now();
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
setInterval(() => {
  if (Music.view !== 'map' || session || tour || document.hidden || document.body.classList.contains('gated')) return;
  if (Date.now() - lastInput > 25000 && Date.now() - Mascot.lastIdle > 240000) { Mascot.lastIdle = Date.now(); Mascot.react('idle'); }
}, 5000);
function miniPiece(code, cls, color = 'w') {
  const s = svgEl('svg', { viewBox: '0 0 40 40', class: cls || 'mini-pc', fill: 'none', 'fill-rule': 'evenodd', 'aria-hidden': 'true' });
  s.append(svgEl('use', { href: '#' + color + code })); return s;
}
const reqWorlds = R => R.worlds === 'all' ? WORLDS.length : Math.min(R.worlds, WORLDS.length);
function worldsCompleted() { return worldState().filter(w => w.done).length; }
function levelStarCounts() {
  let total = 0, three = 0;
  for (const k of WORLDS) levelsOf(k).forEach((_, i) => { total++; if ((S.levels[k + '-' + i] || 0) >= 3) three++; });
  return { total, three };
}
function rankEligible(rating = S.rating) {
  const done = worldsCompleted(), lv = levelStarCounts(); let k = 0;
  RANKS.forEach((R, i) => { if (rating >= R.min && done >= reqWorlds(R) && (!R.perfect || lv.three >= lv.total)) k = i; });
  return k;
}
function rankShown() {
  // las reglas cambiaron en la versión 0.6: el rango se recalcula una vez con las reglas nuevas
  if (S.rankRules !== 2) { S.rankMax = rankEligible(); S.rankRules = 2; }
  return Math.max(S.rankMax || 0, rankEligible());
}
function rankOf() { return RANKS[rankShown()]; }
// qué falta para el siguiente rango: lista de requisitos y un porcentaje global
function rankProgress(rating = S.rating) {
  const k = rankShown(), R = RANKS[k], next = RANKS[k + 1];
  if (!next) return { pct: 100, next: null, R, items: [], missing: [] };
  const done = worldsCompleted(), need = reqWorlds(next), lv = levelStarCounts();
  const rFrac = clamp((rating - R.min) / (next.min - R.min), 0, 1);
  const items = [
    { ok: rating >= next.min, label: `Rating táctico de ${next.min}`, have: String(Math.round(rating)), frac: rFrac, short: `${Math.max(0, Math.ceil(next.min - rating))} de rating` },
    { ok: done >= need, label: need >= WORLDS.length ? 'Completar todos los mundos' : `Completar ${need} mundos`, have: `${Math.min(done, need)}/${need}`, frac: need ? Math.min(1, done / need) : 1, short: `${need - done} mundo${need - done === 1 ? '' : 's'} más` },
  ];
  if (next.perfect) items.push({ ok: lv.three >= lv.total, label: 'Todos los niveles con 3 estrellas', have: `${lv.three}/${lv.total}`, frac: lv.total ? lv.three / lv.total : 1, short: `${lv.total - lv.three} niveles a 3 estrellas` });
  const pct = 100 * items.reduce((a, x) => a + x.frac, 0) / items.length;
  return { pct, next, R, items, missing: items.filter(x => !x.ok) };
}
function rankNeedsText(rp) {
  if (!rp.next) return 'Rango máximo';
  if (!rp.missing.length) return `Listo para ${rp.next.name}`;
  return `Para ${rp.next.name}: ${rp.missing.map(x => x.short).join(' y ')}`;
}
function ladder(k) {
  return h('div', { class: 'ladder', 'aria-hidden': 'true' }, RANKS.map((x, i) => h('span', { class: 'lad' + (i < k ? ' past' : '') + (i === k ? ' now' : ''), title: x.name }, miniPiece(x.p))));
}
function showAscension(k) {
  for (const old of $$('.ascend')) old.remove();
  const R = RANKS[k], next = RANKS[k + 1];
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); setTimeout(() => Mascot.react('rank-up', { k }), 300); };
  const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); } };
  const btn = h('button', { class: 'btn primary', onclick: close }, 'Seguir');
  const ov = h('div', { class: 'ascend', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'asc-t', onclick: e => { if (e.target === ov) close(); } },
    h('div', { class: 'ascend-card' },
      ladder(k),
      h('div', { class: 'ascend-piece' }, miniPiece(R.p, 'big-pc')),
      h('div', { class: 'section-title', style: { margin: 0 } }, k === RANKS.length - 1 ? '¡Coronado!' : '¡Ascendiste!'),
      h('h2', { id: 'asc-t' }, k === RANKS.length - 1 ? 'Llegaste a Rey' : `Ahora eres ${R.name}`),
      h('p', { class: 'muted' }, next ? `Lo lograste con ${Math.round(S.rating)} de rating táctico. Para ${next.name} necesitas ${next.min} de rating y ${reqWorlds(next) >= WORLDS.length ? 'todos los mundos completos' : reqWorlds(next) + ' mundos completos'}${next.perfect ? ', con 3 estrellas en todos los niveles' : ''}.` : `Rating táctico ${Math.round(S.rating)} y todos los niveles con 3 estrellas. Llegaste a lo más alto.`),
      btn));
  document.body.append(ov); document.addEventListener('keydown', onKey); btn.focus();
  Sound.play('promote'); Sound.play('brilliant', 0.3); haptic(40);
  setTimeout(() => celebrate(['--brass', '--sq-light', '--sq-dark', '--good']), 250);
}

// Reto diario: los mismos 5 puzzles para todos cada día (semilla = fecha).
const DAILY_EPOCH = '2026-10-14';
function dailyNumber(d = todayStr()) { return Math.round((new Date(d + 'T12:00:00') - new Date(DAILY_EPOCH + 'T12:00:00')) / 864e5) + 1; }
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function dailyPuzzles(d) {
  const rnd = mulberry32(parseInt(hash('reto:' + d), 36) >>> 0);
  const all = Object.values(PUZ);
  const tactic = all.filter(p => p.type !== 'threat'), threat = all.filter(p => p.type === 'threat');
  const plan = [[650, tactic], [850, tactic], [950, threat.length ? threat : tactic], [1100, tactic], [1300, tactic]];
  const used = new Set(), out = [];
  for (const [t, pool] of plan) {
    let c = pool.filter(p => Math.abs(p.rating - t) <= 120 && !used.has(p.id));
    if (c.length < 3) c = pool.filter(p => !used.has(p.id)).sort((a, b) => Math.abs(a.rating - t) - Math.abs(b.rating - t)).slice(0, 8);
    const pick = c[Math.floor(rnd() * c.length)]; used.add(pick.id); out.push(pick);
  }
  return out;
}
function dailyStreak() {
  let n = 0; const d = new Date();
  if (!(S.daily[todayStr(d)] && S.daily[todayStr(d)].done)) d.setDate(d.getDate() - 1);
  while (S.daily[todayStr(d)] && S.daily[todayStr(d)].done) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function fmtClock(ms) { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function untilMidnight() { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); const s = Math.max(0, Math.floor((m - n) / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x, i) => i ? String(x).padStart(2, '0') : String(x)).join(':'); }
const resEmoji = r => r === 1 ? '🟩' : r === .5 ? '🟨' : '🟥';
const resClass = r => r === 1 ? 'r1' : r === .5 ? 'r5' : r === 0 ? 'r0' : '';
function publicLink() {
  const hn = location.hostname;
  if (location.protocol === 'file:' || !hn || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(hn)) return null;
  return location.origin + location.pathname.replace(/index\.html$/, '');
}
function shareText(d) {
  const rec = S.daily[d]; if (!rec) return '';
  const pts = rec.res.reduce((a, b) => a + (b || 0), 0), R = rankOf(), streak = dailyStreak();
  let t = `De Peón a Rey · Reto #${rec.n}\n${rec.res.map(resEmoji).join('')}  ${pts}/5 · ${fmtClock(rec.ms || 0)}\n${R.sym} ${R.name}`;
  if (streak > 1) t += ` · 🔥 ${streak} días seguidos`;
  const link = publicLink(); if (link) t += `\n${link}`;
  return t;
}
function shareResult(d, boxHost, given) {
  const text = given || shareText(d);
  const showBox = () => {
    if (!boxHost) { toast('No se pudo copiar automáticamente.'); return; }
    boxHost.textContent = '';
    const ta = h('textarea', { class: 'share-box', readonly: true, rows: 4, 'aria-label': 'Resultado para copiar' }); ta.value = text;
    boxHost.append(h('div', { class: 'muted', style: { fontSize: '14px' } }, 'Selecciona el texto y cópialo:'), ta);
    ta.focus(); ta.select();
  };
  try {
    if (navigator.share && window.top === window && matchMedia('(pointer: coarse)').matches) { navigator.share({ text }).catch(() => {}); return; }
    navigator.clipboard.writeText(text).then(() => { toast('Resultado copiado. Pégalo donde quieras.'); Sound.play('hint'); }, showBox);
  } catch (e) { showBox(); }
}
function startDaily() {
  const d = todayStr(), rec = S.daily[d];
  if (rec && rec.done) return;
  const done = rec ? rec.res.length : 0;
  startSession({ kind: 'daily', date: d, kicker: `Reto diario #${dailyNumber(d)}`, title: 'Reto del día', puzzles: dailyPuzzles(d), hideTheme: true,
    i: Math.min(done, 4), results: rec ? rec.res.slice() : [], msBefore: rec ? rec.ms || 0 : 0 });
}
setInterval(() => {
  const el = $('#daily-cd'); if (el) el.textContent = untilMidnight();
  if (el && el.dataset.day && el.dataset.day !== todayStr() && !session && currentTab === 'map') renderMap(false);
}, 1000);
function sfxForSan(san) {
  if (!san) return 'move';
  if (/[+#]/.test(san)) return 'check';
  if (san.startsWith('O-O')) return 'castle';
  if (san.includes('=')) return 'promote';
  if (san.includes('x')) return 'capture';
  return 'move';
}
function haptic(ms) { try { if (S.settings.sound !== false && navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(ms); } catch (e) { /* sin vibración */ } }
function celebrate(colors, count = 90) {
  if (reduceMotion) return;
  const cv = h('canvas', { class: 'confetti', 'aria-hidden': 'true' }); document.body.append(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
  if (!ctx) { cv.remove(); return; }
  ctx.scale(dpr, dpr);
  const cs = getComputedStyle(document.documentElement);
  const pal = colors.map(c => c.startsWith('--') ? cs.getPropertyValue(c).trim() : c).filter(Boolean);
  const parts = Array.from({ length: count }, () => ({ x: W / 2 + (Math.random() - .5) * 140, y: H * .3, vx: (Math.random() - .5) * 10, vy: -Math.random() * 9 - 4, s: 6 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: pal[Math.floor(Math.random() * pal.length)] }));
  const t0 = performance.now();
  const step = now => {
    const t = now - t0; ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.28; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - t / 1900); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
    }
    if (t < 1900) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
function countUp(el, to, fmt, ms = 700) {
  if (!el) return; if (reduceMotion || !to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms); const e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(to * e)); if (k < 1) requestAnimationFrame(step); };
  el.textContent = fmt(0); requestAnimationFrame(step);
}
const wp = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamp(cp, -10000, 10000))) - 1);

// ---------------------------------------------------------------- interfaz general
let currentTab = 'map';
const PLACE_OF = { map: 'mapa', play: 'mapa', school: 'escuela', lesson: 'escuela', duel: 'escuela', arena: 'jugar', game: 'jugar', analyze: 'analizar', progress: 'progreso' };
function showView(name) {
  Music.view = name; Music.update();
  document.documentElement.dataset.place = PLACE_OF[name] || 'mapa'; // cada pestaña tiene su propio fondo
  if (SCH_TY && name !== 'school') SCH_TY.stop();
  if (!tour && Mascot.shown) Mascot.hide();
  for (const v of $$('.view')) v.hidden = v.dataset.view !== name;
  $('#tabbar').hidden = name === 'play' || name === 'lesson' || name === 'duel' || name === 'game';
  document.body.classList.toggle('in-school', name === 'school' || name === 'lesson');
  document.body.classList.toggle('in-lesson', name === 'lesson' || name === 'duel' || name === 'game'); // el duelo y las partidas usan el mismo acomodo que la lección
  document.body.classList.toggle('in-duel', name === 'duel');
  document.body.classList.toggle('in-game', name === 'game');
  document.body.classList.toggle('in-play', name === 'play');
  if (name === 'lesson' || name === 'duel' || name === 'game') $('#app').classList.add('wide');
  window.scrollTo({ top: 0 });
}
function setTab(name) {
  if (LS) schClose(true);
  if (DU) duelClose();
  if (PL) plClose();
  currentTab = name;
  $('#app').classList.remove('wide', 'live');
  for (const t of $$('.tab')) t.setAttribute('aria-selected', t.dataset.tab === name ? 'true' : 'false');
  const ti = TABS.indexOf(name);
  if (ti >= 0) $('.tabbar-inner').style.setProperty('--ti', ti);
  showView(name);
  if (name === 'map') renderMap(true);
  if (name === 'school') renderSchool();
  if (name === 'analyze') renderAnalyze();
  if (name === 'progress') renderProgress();
  if (name === 'arena') renderArena();
}
const TABS = ['map', 'school', 'arena', 'analyze', 'progress'];
for (const t of $$('.tab')) t.addEventListener('click', () => setTab(t.dataset.tab));

let shownChips = null;
function renderChips() {
  syncLives();
  const c = $('#chips'); c.textContent = '';
  // si cambiaron las estrellas o el rating desde la última vez, el chip da un saltito
  const now = { stars: totalStars(), rating: Math.round(S.rating), id: S.profile && S.profile.id };
  const prev = shownChips && shownChips.id === now.id ? shownChips : null; shownChips = now;
  const life = lifeChipEl();
  const since = Date.now() - hurtAt, gain = Date.now() - lifeGainAt;
  if (since < 700) { life.classList.add('hurt'); life.style.animationDelay = -since + 'ms'; life.firstChild.style.animationDelay = -since + 'ms'; }
  else if (gain < 700) { life.classList.add('gain'); life.style.animationDelay = -gain + 'ms'; }
  c.append(life,
    h('span', { class: 'chip' + (prev && now.stars > prev.stars ? ' bump' : ''), title: 'Estrellas' }, icon('i-star', 'star'), String(now.stars)),
    h('button', { class: 'chip chip-btn rank-chip' + (prev && now.rating !== prev.rating ? (now.rating > prev.rating ? ' bump up' : ' bump down') : ''), type: 'button', title: `Rango: ${rankOf().name} · rating táctico ${Math.round(S.rating)}`, 'aria-label': `Rango ${rankOf().name}, rating táctico ${Math.round(S.rating)}. Ver progreso`, onclick: () => { if (!session) setTab('progress'); } }, miniPiece(rankOf().p), String(Math.round(S.rating))),
    h('button', { class: 'chip chip-btn me-chip', type: 'button', id: 'me-chip', title: (S.profile && S.profile.name) || 'Tu perfil', 'aria-label': 'Tu perfil: sonido, consejos y cerrar sesión', 'aria-haspopup': 'dialog', onclick: e => toggleQuickMenu(e.currentTarget) },
      avatarEl('me-av'), hasPlus() ? icon('i-crown', 'me-crown') : null, S.settings.sound === false && S.settings.music === false ? icon('i-sound-off', 'me-mute') : null));
}
// Menú de tu foto: cuenta, efectos, música, consejos de la mascota y cerrar sesión.
function toggleQuickMenu(btn) {
  const old = $('.qmenu'); if (old) { old._off(); return; }
  const P = S.profile || {}, A = S.account || {}, signed = A.provider === 'firebase' && !!Auth.user;
  const row = (label, sub, on, apply) => {
    const inp = h('input', { type: 'checkbox', role: 'switch', class: 'switch' }); inp.checked = on;
    inp.addEventListener('change', () => { apply(inp.checked); save(); renderChips(); });
    return h('label', { class: 'qrow' }, h('span', null, h('strong', null, label), h('small', null, sub)), inp);
  };
  const go = fn => () => { m._off(); fn(); };
  const m = h('div', { class: 'qmenu', role: 'dialog', 'aria-label': 'Tu perfil' },
    h('div', { class: 'qhead' }, avatarEl(), h('div', { class: 'qwho' }, h('strong', null, P.name || 'Jugador'), h('small', null, signed ? (A.email || 'Cuenta conectada') : 'Perfil en este navegador'))),
    row('Efectos', 'Piezas, aciertos y errores', S.settings.sound !== false, v => { S.settings.sound = v; if (v) Sound.play('move'); }),
    row('Música', 'Una canción para cada pestaña', S.settings.music !== false, v => { S.settings.music = v; Music.gesture = true; Music.update(); }),
    row(`Consejos de ${MASCOT.name}`, 'Aparece de vez en cuando', S.settings.mascot !== false, v => {
      S.settings.mascot = v;
      if (!v) Mascot.hide(); else Mascot.say('¡Aquí sigo! Te daré un consejo de vez en cuando.', { mood: 'wave', emote: 'sparkle', force: true });
    }),
    h('div', { class: 'qacts' },
      h('button', { class: 'qbtn', type: 'button', onclick: go(() => (session ? exitSession(() => gate('profile', { edit: true })) : gate('profile', { edit: true }))) }, 'Editar perfil'),
      h('button', { class: 'qbtn', type: 'button', onclick: go(() => openSupport()) }, hasPlus() ? 'Tu Pase de apoyo' : 'Apoya el proyecto'),
      h('button', { class: 'qbtn', type: 'button', onclick: go(() => startTour()) }, 'Ver tutorial'),
      h('button', { class: 'qbtn danger', type: 'button', onclick: go(() => askLogout()) }, 'Cerrar sesión')));
  const close = e => { if (!m.contains(e.target) && !(e.target.closest && e.target.closest('#me-chip'))) m._off(); };
  const key = e => { if (e.key === 'Escape') { m._off(); const b = $('#me-chip'); if (b) b.focus(); } };
  m._off = () => { m.remove(); document.removeEventListener('pointerdown', close, true); document.removeEventListener('keydown', key); };
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = (r.bottom + 8) + 'px'; m.style.right = Math.max(12, innerWidth - r.right) + 'px';
  setTimeout(() => { document.addEventListener('pointerdown', close, true); document.addEventListener('keydown', key); }, 0);
  const first = $('input', m); if (first) first.focus({ preventScroll: true });
}
setInterval(() => { if (S.lives < MAX_LIVES && !hasPlus()) renderChips(); }, 1000);

let toastTimer = null;
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status', style: { position: 'fixed', left: '50%', bottom: 'calc(var(--tabbar) + 18px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%)', background: 'var(--ink)', color: 'var(--bg)', padding: '10px 16px', borderRadius: '12px', zIndex: 60, maxWidth: 'calc(100% - 32px)', boxShadow: 'var(--shadow)', fontWeight: 700 } }); document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

// ---------------------------------------------------------------- mapa
let mapScrolled = false;
function renderMap(scroll) {
  renderChips();
  const root = $('#view-map'); root.textContent = '';
  const ws = worldState(), gated = schoolGated();
  if (gated) root.append(schoolCta());
  root.append(planCard());

  // reto diario
  {
    const d = todayStr(), rec = S.daily[d], n = dailyNumber(d);
    const sq = h('div', { class: 'daily-sq', 'aria-hidden': 'true' });
    for (let i = 0; i < 5; i++) sq.append(h('span', { class: rec ? resClass(rec.res[i]) : '' }));
    const pts = rec ? rec.res.reduce((a, b) => a + (b || 0), 0) : 0;
    const shareHost = h('div', { class: 'share-host' });
    const card = h('div', { class: 'card daily' },
      h('div', { class: 'dl' },
        h('div', { class: 'section-title', style: { margin: 0 } }, `Reto diario #${n}`),
        h('h3', null, rec && rec.done ? `${pts}/5 en ${fmtClock(rec.ms || 0)}` : rec ? 'Te faltan ' + (5 - rec.res.length) : 'Cinco puzzles, los mismos para todos'),
        sq),
      rec && rec.done
        ? h('button', { class: 'btn small primary', onclick: () => shareResult(d, shareHost) }, 'Compartir')
        : h('button', { class: 'btn small primary', onclick: () => startDaily() }, rec ? 'Continuar' : 'Jugar'),
      h('div', { class: 'meta' }, rec && rec.done
        ? ['Siguiente reto en ', h('span', { id: 'daily-cd', class: 'mono', 'data-day': d }, untilMidnight()), dailyStreak() > 1 ? `. Racha de ${dailyStreak()} días.` : '']
        : 'No gasta vidas. Un intento por día.'),
      shareHost);
    root.append(card);
  }
  root.append(infCard());

  // entrenamiento personal: errores de tus partidas (se practican con la explicación de Karen) y puzzles fallados
  const pendMine = S.mine.filter(m => !m.mastered);
  const train = h('div', { class: 'train' });
  root.append(h('p', { class: 'section-title' }, 'Tu entrenamiento'), train);
  if (pendMine.length || S.review.length) {
    const dm = srsDueCount('m'), dp = srsDueCount('p');
    train.append(
      h('div', { class: 'card' + (dm ? ' due' : '') },
        h('div', { class: 'big', style: { color: 'var(--mine)' } }, String(dm || pendMine.length)),
        h('div', { class: 'lbl' }, dm ? `errores de tus partidas para hoy (de ${pendMine.length})` : 'errores de tus partidas por corregir'),
        h('button', { class: 'btn small' + (dm ? ' brass' : ''), disabled: !pendMine.length, onclick: () => { AZ.view = 'mine'; setTab('analyze'); } }, 'Practicar')),
      h('div', { class: 'card' + (dp ? ' due' : '') },
        h('div', { class: 'big' }, String(dp || S.review.length)),
        h('div', { class: 'lbl' }, dp ? `puzzles para repasar hoy (de ${S.review.length})` : S.review.length ? `puzzles fallados · el próximo vuelve ${repWhen(Math.min(...S.review.map(id => srsGet('p:' + id)[1])))}` : 'puzzles fallados para repasar'),
        h('button', { class: 'btn small' + (dp ? ' brass' : ''), disabled: !S.review.length, onclick: () => startReview() }, 'Repasar')));
  } else {
    train.append(h('div', { class: 'card train-empty' },
      h('strong', null, 'Convierte tus errores en puzzles'),
      h('div', { class: 'lbl' }, 'Analiza una de tus partidas y cada error grave aparecerá aquí para practicarlo. Repasar no gasta vidas.'),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => setTab('analyze') }, 'Analizar una partida'))));
  }
  if (S.lives === 0 && !hasPlus()) {
    root.append(h('div', { class: 'notice bad nl-notice', style: { marginBottom: '20px' } },
      h('div', null, h('strong', null, 'Sin vidas por ahora. '), `Recuperas una cada 30 minutos (la siguiente en ${fmtMs(nextLifeIn())}). Mientras tanto, repasa tus errores, juega contra Karen o haz el reto diario: no gastan vidas.`),
      h('button', { class: 'btn small brass', onclick: () => noLivesModal() }, 'Opciones')));
  }

  let currentNode = null;
  ws.forEach((w, wi) => {
    const meta = WORLD_META[w.key];
    const sec = h('section', { class: 'world' + (w.unlocked ? '' : ' locked'), id: 'world-' + w.key, style: { '--wc': meta.color } });
    const doneCount = w.stars.filter(s => s > 0).length;
    const banner = h('div', { class: 'world-banner' },
      miniPiece(meta.piece, 'wb-piece'),
      h('div', { class: 'wb-top' }, h('span', null, `Mundo ${wi + 1}`),
        h('span', { class: 'wb-count', title: 'Niveles superados' }, w.done ? (w.stars.every(x => x === 3) ? '3 estrellas en todo' : 'Completo') : `${doneCount} de ${w.lv.length}`)),
      h('h2', null, meta.name), h('p', null, meta.blurb));
    const rowBtns = h('div', { class: 'wb-row' });
    const open = !!S.lessonsOpen[w.key];
    rowBtns.append(h('button', { class: 'btn small', 'aria-expanded': open ? 'true' : 'false', onclick: () => { S.lessonsOpen[w.key] = !open; save(); renderMap(); } }, open ? 'Ocultar lección' : 'Ver lección'));
    if (w.unlocked && !w.done && w.current >= 0 && w.lv.length >= 3) {
      rowBtns.append(h('button', { class: 'btn small', onclick: () => startSkip(w.key) }, 'Examen para saltar'));
    }
    if (!w.unlocked) rowBtns.append(h('span', { class: 'prog' }, gated ? 'Se abre al terminar lo básico en la Escuela' : 'Completa el mundo anterior para abrirlo'));
    banner.append(rowBtns, h('div', { class: 'wb-bar', role: 'progressbar', 'aria-label': 'Niveles superados', 'aria-valuemin': 0, 'aria-valuemax': w.lv.length, 'aria-valuenow': doneCount },
      h('i', { style: { width: (100 * doneCount / w.lv.length) + '%' } })));
    sec.append(banner);
    if (open) {
      sec.append(h('div', { class: 'card lesson' }, h('h3', null, 'Cómo detectarla'),
        h('ul', null, meta.lesson.map(t => h('li', null, t)))));
    }

    // sendero de niveles
    const ROW = 96, OFF = [0, .55, .85, .55, 0, -.55, -.85, -.55];
    const n = w.lv.length; const H = n * ROW + 10;
    const trail = h('div', { class: 'trail', style: { height: H + 'px' } });
    const pts = w.lv.map((_, i) => [50 + OFF[i % 8] * 30, i * ROW + 36]);
    const path = svgEl('svg', { class: 'path', viewBox: `0 0 100 ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += ` C${x0} ${y0 + ROW / 2} ${x1} ${y1 - ROW / 2} ${x1} ${y1}`; }
    path.append(svgEl('path', { d, 'vector-effect': 'non-scaling-stroke' }));
    // el tramo ya recorrido se pinta con el color del mundo y sus puntitos avanzan hacia tu casilla
    const upto = w.done ? n - 1 : w.current >= 0 ? w.current : w.stars.reduce((m, s2, k) => (s2 ? k : m), 0);
    if (w.unlocked && upto > 0) {
      let dd = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i <= upto; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; dd += ` C${x0} ${y0 + ROW / 2} ${x1} ${y1 - ROW / 2} ${x1} ${y1}`; }
      path.append(svgEl('path', { class: 'walked', d: dd, 'vector-effect': 'non-scaling-stroke' }));
    }
    trail.append(path);
    w.lv.forEach((lv, i) => {
      const stars = w.stars[i];
      const locked = !w.unlocked || (!stars && i !== w.current);
      const isCur = i === w.current;
      const avg = Math.round(lv.reduce((a, p) => a + p.rating, 0) / lv.length / 50) * 50;
      const node = h('button', { class: 'node' + (stars ? ' done' : '') + (isCur ? ' current' : '') + (locked ? ' locked' : ''),
        style: { left: pts[i][0] + '%', top: (pts[i][1] - (isCur ? 36 : 30)) + 'px', '--i': i },
        'aria-label': `Nivel ${i + 1}${stars ? ', ' + stars + ' estrellas' : ''}${locked ? ', bloqueado' : ''}`,
        'aria-disabled': locked ? 'true' : null,
        onclick: () => locked ? lockedNode(node, w, gated) : startLevel(w.key, i) });
      node.append(h('span', { class: 'disc' }, locked ? icon('i-lock') : isCur ? '' : String(i + 1)));
      const st = h('span', { class: 'stars' });
      if (stars) for (let k = 0; k < 3; k++) { const s = icon('i-star', k < stars ? 'lit' : null); s.style.color = k < stars ? 'var(--brass)' : 'var(--line)'; st.append(s); }
      else if (!locked) st.append(h('span', { class: 'diff' }, '≈' + avg));
      node.append(st);
      trail.append(node);
      if (isCur) currentNode = node;
    });
    if (w.current >= 0) placeToken(trail, w.key, pts, w.current);
    sec.append(trail);
    root.append(sec);
  });
  const allDone = ws.length && ws.every(w => w.done);
  // nivel secreto: el duelo de Karen aparece al final del mapa cuando ya terminaste todo (y viste la cinemática)
  const ready = allDone && duelReady();
  if (ready && S.duel.seen) root.append(duelSecretSection());
  else if (allDone) root.append(h('div', { class: 'notice good' }, h('strong', null, '¡Completaste todos los mundos! '),
    ready ? 'Lo lograste todo.' : 'Sigue con tus errores personales y repasa los niveles para conseguir 3 estrellas. Y si también terminas todas las lecciones de la Escuela… algo va a pasar.'));
  root.append(h('p', { class: 'credits' }, 'Los números junto a cada nivel son la dificultad estimada (escala de rating). Pierdes una vida por cada puzzle fallado y si sales a la mitad de un nivel. Se recuperan solas: una cada 30 minutos.'));
  revealOnScroll(root);
  duelMaybeIntro();
  if (tokenHopPending && currentNode) {
    const go = tokenHopPending; tokenHopPending = null; mapScrolled = true;
    setTimeout(() => { if (Music.view !== 'map' || !currentNode.isConnected) return; currentNode.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(go, 520); }, 60);
  } else if (scroll && currentNode && !mapScrolled && Object.keys(S.levels).length) { mapScrolled = true; setTimeout(() => { if (Music.view === 'map' && currentNode.isConnected) currentNode.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }); }, 60); }
  tokenHopPending = null;
}

// Casilla bloqueada: se sacude y explica qué falta (en vez de no hacer nada)
function lockedNode(node, w, gated) {
  const disc = node.querySelector('.disc');
  if (disc) { disc.classList.remove('nope'); void disc.offsetWidth; disc.classList.add('nope'); }
  Sound.play('nope'); haptic(25);
  toast(gated ? 'Se abre al terminar lo básico en la Escuela.' : !w.unlocked ? 'Completa el mundo anterior para abrir este.' : `Primero supera el nivel ${w.current + 1}.`);
}
// Los niveles y mundos aparecen con un saltito cuando entran a la pantalla
let revealIO = null;
function revealOnScroll(root) {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  if (revealIO) revealIO.disconnect();
  revealIO = new IntersectionObserver(entries => {
    let k = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty('--d', (k++ * 55) + 'ms');
      e.target.classList.add('in'); revealIO.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
  for (const el of root.querySelectorAll('.node, .world-banner')) { el.classList.add('rv'); revealIO.observe(el); }
}
// Tu pieza de rango se para en la casilla del siguiente nivel; cuando avanzas, salta hasta ella.
const TOKEN_AT = {};
let tokenHopPending = null;
function placeToken(trail, key, pts, cur) {
  const at = (i, el) => { el.style.left = pts[i][0] + '%'; el.style.top = (pts[i][1] - 30) + 'px'; };
  const tok = h('div', { class: 'token', 'aria-hidden': 'true' }, h('div', { class: 'tk' }, miniPiece(rankOf().p, 'tk-pc')));
  const from = TOKEN_AT[key];
  TOKEN_AT[key] = cur;
  trail.append(tok);
  if (from == null || reduceMotion) { at(cur, tok); if (from == null && !reduceMotion) tok.classList.add('drop'); return; }
  if (from === cur) { at(cur, tok); return; }
  at(from, tok);
  tokenHopPending = () => {
    if (!tok.isConnected) return;
    tok.classList.add('hop'); at(cur, tok); Sound.play('move');
    setTimeout(() => tok.classList.remove('hop'), 800);
  };
}

function startLevel(key, i) {
  if (!canPlayLevels()) { noLivesModal(); return; }
  const meta = WORLD_META[key];
  startSession({ kind: 'level', worldKey: key, levelIdx: i, kicker: `Nivel ${i + 1} de ${levelsOf(key).length}`, title: meta.name, puzzles: pickPuzzles(levelsOf(key)[i]), hideTheme: key === 'mix' });
}
function startSkip(key) {
  if (!canPlayLevels()) { noLivesModal(); return; }
  const lv = levelsOf(key); const hard = pickPuzzles(lv.slice(-3).flat());
  startSession({ kind: 'skip', worldKey: key, kicker: 'Examen para saltar', title: WORLD_META[key].name, puzzles: hard, hideTheme: key === 'mix' });
}
function startReview() {
  // repaso espaciado: primero lo que toca hoy (lo más atrasado primero)
  const list = srsOrder(S.review.filter(id => PUZ[id]), id => 'p:' + id).slice(0, 5).map(id => PUZ[id]);
  if (!list.length) return;
  startSession({ kind: 'review', kicker: 'Repaso', title: 'Puzzles fallados', puzzles: list, hideTheme: true });
}
// key: un tipo de error (piezas sin defensa, mates…) para practicar solo esos
function startMine(only, key) {
  const pool = only || srsOrder(shuffle(S.mine.filter(m => !m.mastered)), m => 'm:' + m.id).slice(0, 5);
  if (!pool.length) return;
  startSession({ kind: 'mine', kicker: 'Tus partidas', title: key ? DG_NAME[key] : 'Corrige tus errores', mineKey: key || null, puzzles: pool.map(m => Object.assign({ personal: true }, m)), hideTheme: true });
}
// Al terminar un error de tus partidas, Karen explica qué pasó (si está apagada, la explicación va en el texto).
function mineTell(p, solved, uci, title, fallback) {
  const r = mineExplain(p, solved, uci);
  if (Mascot.enabled()) {
    setStatus(solved ? 'ok' : 'ko', title, solved ? '' : null, st.solver);
    Mascot.sayInline(r.text, { mood: r.mood, prop: 'glasses' });
    // en pantallas bajas la explicación queda debajo del botón: se acerca para que se lea
    setTimeout(() => { const n = $('#view-play .k-note'); if (n && n.getBoundingClientRect().bottom > innerHeight) n.scrollIntoView({ block: 'end', behavior: reduceMotion ? 'auto' : 'smooth' }); }, 350);
  } else setStatus(solved ? 'ok' : 'ko', title, r.text || fallback, st.solver);
}

// ---------------------------------------------------------------- modo infinito
// Puzzles sin fin de todos los mundos. La dificultad sube un poco con cada acierto; hay 3 corazones por partida
// (no gasta las vidas del mapa) y cada 5 resueltos subes de nivel y recuperas un corazón.
const INF_HEARTS = 3, INF_PER_LEVEL = 5, INF_STEP = 22;
let INF_ALL = null;
function infStartRating() { return clamp(Math.round(S.rating) - 250, 550, 1350); }
function infPick(inf) {
  INF_ALL = INF_ALL || Object.values(PUZ);
  const t = inf.base + inf.solved * INF_STEP, seen = S.seen || {};
  let c = [];
  for (const w of [80, 150, 260, 600]) { c = INF_ALL.filter(p => !inf.used.has(p.id) && Math.abs(p.rating - t) <= w); if (c.length >= 4) break; }
  if (!c.length) { inf.used.clear(); c = INF_ALL.slice(); }
  // variedad: nunca el mismo mundo dos veces seguidas y, si se puede, puzzles que no has visto
  const other = c.filter(p => p.world !== inf.lastWorld); if (other.length) c = other;
  const fresh = c.filter(p => !seen[p.id]); if (fresh.length >= 2) c = fresh;
  const p = c[Math.floor(Math.random() * c.length)];
  inf.used.add(p.id); inf.lastWorld = p.world;
  return p;
}
function startInfinite() {
  if (schoolGated()) { toast('El modo infinito se abre al terminar lo básico en la Escuela.'); return; }
  if (!canPlayLevels()) { noLivesModal(); return; }
  if (spendLife(true)) toast(`Usaste una vida para el modo infinito. Te ${S.lives === 1 ? 'queda' : 'quedan'} ${S.lives}.`);
  const inf = { hearts: INF_HEARTS, solved: 0, level: 1, base: infStartRating(), used: new Set(), lastWorld: null, run: 0, bestRun: 0, lvlRes: [],
    bestBefore: S.inf.best, bestLvBefore: S.inf.bestLv };
  S.inf.runs++; save();
  startSession({ kind: 'infinite', inf, kicker: 'Modo infinito', title: 'Nivel 1', puzzles: [infPick(inf)], hideTheme: true });
}
function infHearts(anim) {
  const inf = session && session.inf; if (!inf) return null;
  const el = h('span', { class: 'chip inf-hearts' + (anim === 'lose' ? ' hurt' : ''), id: 'inf-hearts', role: 'img', 'aria-label': `${inf.hearts} de ${INF_HEARTS} corazones` });
  for (let k = 0; k < INF_HEARTS; k++) {
    const full = k < inf.hearts;
    const ic = icon(full ? 'i-heart' : 'i-heart-o', 'heart' + (full ? '' : ' empty'));
    if (anim === 'lose' && k === inf.hearts) ic.classList.add('lost');
    if (anim === 'gain' && k === inf.hearts - 1) ic.classList.add('gained');
    el.append(ic);
  }
  return el;
}
function updateInfHearts(anim) { const old = $('#inf-hearts'), el = infHearts(anim); if (old && el) old.replaceWith(el); }
// lo que pasa al resolver o fallar: corazones, racha, nivel y récord
function infRecord(sc) {
  const inf = session.inf;
  if (sc > 0) {
    inf.solved++; inf.lvlRes.push(sc);
    inf.run = sc === 1 ? inf.run + 1 : 0; inf.bestRun = Math.max(inf.bestRun, inf.run);
    if (inf.run >= 2) Sound.play('combo', 0.32, inf.run - 2);
    if (inf.lvlRes.length >= INF_PER_LEVEL) {
      inf.level++; inf.lvlRes = []; inf.levelUp = true;
      inf.healed = inf.hearts < INF_HEARTS; if (inf.healed) inf.hearts++;
    }
    if (inf.run > 0 && inf.run % 5 === 0) session.cheerNext = true;
    if (inf.solved > S.inf.best) {
      if (inf.bestBefore > 0 && !inf.recordShown) { inf.recordShown = true; inf.flashRecord = true; }
      S.inf.best = inf.solved; S.inf.bestLv = inf.level;
    }
    S.inf.bestRun = Math.max(S.inf.bestRun, inf.bestRun);
  } else {
    inf.run = 0; inf.hearts = Math.max(0, inf.hearts - 1);
    updateInfHearts('lose'); haptic([40, 60, 40]); Sound.play('heartloss', 0.05);
  }
}
// pantalla breve de "¡Nivel N!" entre puzzles
function infLevelUp() {
  const inf = session.inf, s0 = session;
  const t = $('#play-title'); if (t) t.textContent = 'Nivel ' + inf.level;
  if (inf.healed) updateInfHearts('gain');
  const host = $('#board-host .board-wrap');
  if (reduceMotion || !host) { loadPuzzle(); return; }
  s0.leveling = true; setActions(); board.setInteractive(false);
  const ov = h('div', { class: 'lvl-up', 'aria-hidden': 'true' },
    h('div', { class: 'lu-k' }, 'Subiste al'), h('div', { class: 'lu-n' }, 'Nivel ' + inf.level),
    inf.healed ? h('div', { class: 'lu-h' }, icon('i-heart', 'heart'), '+1 corazón') : h('div', { class: 'lu-h muted-h' }, 'Más difícil…'));
  host.append(ov);
  Sound.play('levelup', 0.02); if (inf.healed) Sound.play('heartgain', 0.55);
  celebrate(['--brass', '--w-mate1', '--w-fork', '--w-hanging', '--w-mate2'], 46);
  if (Math.random() < 0.6) s0.sayNext = { kind: 'inf-level', lv: inf.level };
  setTimeout(() => { ov.classList.add('out'); }, 1250);
  setTimeout(() => { ov.remove(); if (session === s0) loadPuzzle(); }, 1500);
}
function infShareText(r) {
  const R = rankOf();
  let t = `De Peón a Rey · Modo infinito ∞\nNivel ${r.level} · ${r.solved} puzzle${r.solved === 1 ? '' : 's'}`;
  if (r.bestRun >= 3) t += ` · 🔥 ${r.bestRun} seguidos`;
  t += `\n${R.sym} ${R.name}`;
  const link = publicLink(); if (link) t += `\n${link}`;
  return t;
}
// tarjeta del mapa: ∞ animado con los colores de los mundos
function infinitySvg(cls, vb = '1.5 6.5 21 11') {
  const s = svgEl('svg', { class: cls || 'inf-svg', viewBox: vb, 'aria-hidden': 'true' });
  const d = 'M12 12C14 8.8 15.8 8 17.5 8A4 4 0 0 1 17.5 16C15.8 16 14 15.2 12 12C10 8.8 8.2 8 6.5 8A4 4 0 0 0 6.5 16C8.2 16 10 15.2 12 12Z';
  s.append(svgEl('path', { class: 'inf-base', d, pathLength: 100 }), svgEl('path', { class: 'inf-run', d, pathLength: 100 }), svgEl('path', { class: 'inf-run r2', d, pathLength: 100 }));
  return s;
}
function infCard() {
  const gated = schoolGated(), I = S.inf;
  return h('div', { class: 'card inf-card' + (gated ? ' locked' : '') },
    h('div', { class: 'inf-bg', 'aria-hidden': 'true' }),
    h('div', { class: 'inf-txt' },
      h('div', { class: 'inf-k' }, 'Modo infinito'),
      h('h3', null, 'Todos los mundos, sin final'),
      h('p', { class: 'inf-meta' }, gated ? 'Se abre al terminar lo básico en la Escuela.'
        : I.best ? ['Tu récord: ', h('strong', null, `${I.best} puzzle${I.best === 1 ? '' : 's'}`), ` (nivel ${I.bestLv})`]
          : 'Tres corazones. Cada 5 puzzles subes de nivel y se pone más difícil.'),
      h('button', { class: 'btn small inf-btn', disabled: gated, onclick: () => startInfinite() }, I.best ? 'Superar mi récord' : 'Jugar')),
    infinitySvg('inf-svg'));
}

// ---------------------------------------------------------------- sesión de puzzles
let session = null, board = null, game = null, st = null;
function startSession(opts) {
  session = Object.assign({ i: 0, results: [], ratingStart: S.rating, rankStart: rankShown(), rankProgress0: rankProgress(), t0: Date.now(), msBefore: 0 }, opts);
  $('#app').classList.remove('wide');
  showView('play');
  const root = $('#view-play'); root.textContent = '';
  const head = h('div', { class: 'play-head' },
    h('button', { class: 'icon-btn', 'aria-label': 'Salir', onclick: () => exitSession() }, icon('i-close')),
    h('div', { class: 't' }, h('div', { class: 'k' }, session.kicker), h('h2', { id: 'play-title' }, session.title)),
    session.kind === 'level' || session.kind === 'skip' ? h('span', { class: 'chip' }, icon('i-heart', 'heart'), String(S.lives))
      : session.kind === 'infinite' ? infHearts() : null);
  const pips = h('div', { class: 'pips', id: 'pips' });
  const host = h('div', { id: 'board-host' });
  const status = h('div', { class: 'status', id: 'status', 'aria-live': 'polite' });
  const actions = h('div', { class: 'play-actions', id: 'actions' });
  root.append(head, pips, host, status, actions);
  board = new Board(host);
  board.onMove = (f, t, pr, dragged) => onUserMove(f, t, pr, dragged);
  loadPuzzle();
}
// Salir a la mitad de un nivel o examen cuesta una vida (si ya empezaste a jugar). after: lo que sigue al salir.
function exitSession(after) {
  if (session && (session.kind === 'level' || session.kind === 'skip') && S.run && !hasPlus() && !(st && st.over && session.i >= session.puzzles.length - 1)) {
    const s0 = session;
    schModal('¿Salir del nivel?', `Si sales a la mitad pierdes una vida. Te ${S.lives === 1 ? 'queda' : 'quedan'} ${S.lives}.`,
      [['Seguir jugando', null, 'primary'], ['Salir y perder una vida', () => { if (session !== s0) return; S.run = null; spendLife(); leaveSession(after); }]]);
    return;
  }
  S.run = null;
  leaveSession(after);
}
// marca que ya empezaste a jugar el nivel (desde aquí, salir o cerrar la pestaña cuesta una vida)
function sessRun() {
  if (!session || (session.kind !== 'level' && session.kind !== 'skip') || S.run) return;
  S.run = { dev: devId(), k: session.kind, at: Date.now() }; save();
}
function leaveSession(after) {
  Mascot.clearNote(true);
  if (session && session.kind === 'infinite' && session.inf.solved) { S.inf.total += session.inf.solved; save(); }
  session = null; if (board) { board.setInteractive(false); board.setPick(null); }
  setTab(currentTab === 'play' ? 'map' : currentTab);
  if (typeof after === 'function') after();
}
function renderPips() {
  const el = $('#pips'); if (!el) return; el.textContent = '';
  if (session.kind === 'infinite') {
    // modo infinito: los 5 del nivel actual, cuántos llevas y tu racha
    const inf = session.inf;
    const bumpN = inf.solved !== inf.shownN, bumpR = inf.run !== inf.shownRun && inf.run >= 2;
    inf.shownN = inf.solved; inf.shownRun = inf.run;
    el.classList.add('inf');
    el.append(h('span', { class: 'inf-count' + (bumpN && inf.solved ? ' bump' : ''), title: 'Puzzles resueltos', 'aria-label': `${inf.solved} resueltos` }, icon('i-target'), h('b', null, String(inf.solved))));
    const row = h('span', { class: 'inf-pips' });
    for (let k = 0; k < INF_PER_LEVEL; k++) { const r = inf.lvlRes[k]; row.append(h('span', { class: 'pip' + (r === 1 ? ' ok' : r === .5 ? ' half' : k === inf.lvlRes.length ? ' on' : '') })); }
    el.append(row);
    el.append(h('span', { class: 'streak' + (inf.run >= 2 ? ' on' : '') + (inf.run >= 5 ? ' hot' : '') + (bumpR ? ' bump' : ''), title: 'Seguidos sin ayuda', 'aria-label': `${inf.run} seguidos sin ayuda` }, icon('i-flame'), h('b', null, String(inf.run))));
    if (inf.flashRecord) { inf.flashRecord = false; el.append(h('span', { class: 'rec-flash', role: 'status' }, '¡Nuevo récord!')); Sound.play('brilliant', 0.1); }
    return;
  }
  session.puzzles.forEach((_, i) => {
    const r = session.results[i];
    el.append(h('span', { class: 'pip' + (r === 1 ? ' ok' : r === .5 ? ' half' : r === 0 ? ' ko' : i === session.i ? ' on' : '') }));
  });
}
function setStatus(kind, title, sub, color) {
  const el = $('#status'); el.className = 'status' + (kind ? ' ' + kind : ''); el.textContent = '';
  el.append(h('span', { class: 'who', title: colorName(color || 'w') }, miniPiece('k', null, color || 'w')), h('div', { class: 'msg' }, h('strong', null, title), sub ? h('span', null, sub) : null));
}
function setActions(...btns) { const el = $('#actions'); el.textContent = ''; el.append(...btns.filter(Boolean)); }

function loadPuzzle() {
  session.leveling = false;
  const p = session.puzzles[session.i];
  Mascot.clearNote(true);
  if (session.cheerNext) { session.cheerNext = false; const s0 = session; setTimeout(() => { if (session === s0 && st && st.p === p) Mascot.react('streak'); }, 1200); }
  else if (session.sayNext) { const s0 = session, sn = session.sayNext; session.sayNext = null; setTimeout(() => { if (session === s0 && st && st.p === p) Mascot.react(sn.kind, sn); }, 1300); }
  st = { p, step: 0, mistakes: 0, hint: false, over: false, busy: false };
  markSeen(p);
  renderPips();
  game = new Chess(p.fen);
  board.setPick(null);
  if (p.type === 'threat') return loadThreat(p);
  if (p.personal) {
    st.solver = game.turn();
    board.flip(st.solver); board.setPosition(p.fen, { last: p.prev ? [p.prev.slice(0, 2), p.prev.slice(2, 4)] : null }); board.intro();
    setStatus('', `Juegan ${colorName(st.solver)}`, minePrompt(p), st.solver);
    board.setInteractive(true);
    setActions(hintBtn());
    return;
  }
  st.solver = game.turn() === 'w' ? 'b' : 'w';
  board.flip(st.solver); board.setPosition(p.fen); board.setInteractive(false); board.intro();
  setStatus('', `Juegan ${colorName(st.solver)}`, 'Mira la jugada de tu rival…', st.solver);
  setActions();
  const me = st; // si el mismo puzzle se vuelve a cargar, este temporizador ya no cuenta
  setTimeout(() => {
    if (!session || st !== me) return;
    const m = game.move(uciObj(p.moves[0]));
    board.setPosition(game.fen(), { last: [m.from, m.to], animate: [m.from, m.to] });
    Sound.play(sfxForSan(m.san));
    st.step = 1; board.setInteractive(true);
    setStatus('', `Juegan ${colorName(st.solver)}`, 'Encuentra la mejor jugada.', st.solver);
    setActions(hintBtn(), themeTag());
  }, reduceMotion ? 250 : 820);
}
function themeTag() {
  if (session.hideTheme) return null;
  const t = [...new Set(st.p.themes.map(x => THEME_ES[x]).filter(Boolean))];
  return t.length ? h('span', { class: 'theme-tags', 'aria-label': 'Tema: ' + t.join(', ') }, t.map(x => h('span', { class: 'theme-tag' }, x))) : null;
}
function hintBtn() {
  return h('button', { class: 'btn', onclick: () => {
    if (st.over) return; st.hint = true; sessRun();
    const spot = st.p.type === 'threat' && st.phase === 'spot';
    const target = st.p.personal ? st.p.best : st.p.type === 'threat' ? (spot ? st.p.threat : st.p.ok[0]) : st.p.moves[st.step];
    board.clearMarks(['hint']); board.mark(target.slice(0, 2), 'hint'); Sound.play('hint');
    setStatus('', 'Pista', spot ? 'La amenaza viene de esta pieza. ¿Qué puede capturar?' : 'Esta es la pieza que tienes que mover.', st.solver);
  } }, icon('i-bulb'), 'Pista');
}

// ---------- puzzles de defensa: 1) ver la amenaza, 2) defenderse
function loadThreat(p) {
  st.solver = game.turn() === 'w' ? 'b' : 'w'; st.phase = 'wait'; st.spotMiss = 0; st.defMiss = 0;
  board.flip(st.solver); board.setPosition(p.fen); board.setInteractive(false); board.intro();
  setStatus('', `Juegan ${colorName(st.solver)}`, 'Mira la jugada de tu rival…', st.solver);
  setActions();
  const me = st;
  setTimeout(() => {
    if (!session || st !== me) return;
    const m = game.move(uciObj(p.last));
    board.setPosition(game.fen(), { last: [m.from, m.to], animate: [m.from, m.to] });
    Sound.play(sfxForSan(m.san));
    const parts = game.fen().split(' '); parts[1] = parts[1] === 'w' ? 'b' : 'w'; parts[3] = '-';
    const ng = new Chess(parts.join(' ')); const tm = ng.move(uciObj(p.threat));
    st.threatSan = tm ? tm.san : p.threat; st.threatCap = tm ? tm.captured : null;
    st.threatMate = p.mate || ng.in_checkmate(); st.threatCheck = tm ? /[+#]/.test(tm.san) : false;
    const map = parseFen(game.fen()); st.kingSq = Object.keys(map).find(s => map[s] === st.solver + 'k');
    st.lastSan = m.san; st.phase = 'spot';
    board.setPick(sq => onPick(sq));
    setStatus('', '¿Qué amenaza tu rival?', `Jugó ${es(m.san)}. Toca tu pieza que está en peligro, o la pieza con la que te amenaza.`, st.solver);
    setActions(hintBtn(), themeTag());
  }, reduceMotion ? 250 : 820);
}
function threatWhat() {
  if (st.threatMate) return 'darte mate';
  if (st.threatCap) return `ganar tu ${PIECE_ES[st.threatCap]}`;
  return 'ganar material';
}
function onPick(sq) {
  if (!session || st.phase !== 'spot' || st.over) return;
  sessRun();
  const t = st.p.threat, okSq = [t.slice(0, 2), t.slice(2, 4)];
  if (st.threatMate || st.threatCheck) okSq.push(st.kingSq);
  if (okSq.includes(sq)) return spotted(true);
  st.mistakes++; st.spotMiss++;
  board.shake(); board.mark(sq, 'bad'); setTimeout(() => board.clearMarks(['bad']), 650);
  Sound.play('wrong'); haptic(60);
  if (st.spotMiss >= 2) return spotted(false);
  setStatus('ko', 'No es eso', 'Fíjate en la pieza que se acaba de mover: ¿qué ataca ahora? ¿Y qué quedó destapado detrás de ella?', st.solver);
}
function spotted(found) {
  st.phase = 'defend'; board.setPick(null); board.clearMarks(['hint']);
  const t = st.p.threat;
  st.threatArrow = [{ from: t.slice(0, 2), to: t.slice(2, 4), color: 'var(--bad)' }];
  board.arrows(st.threatArrow);
  if (found) { Sound.play('correct'); board.mark(t.slice(2, 4), 'bad'); setTimeout(() => board.clearMarks(['bad']), 900); }
  setStatus(found ? 'ok' : 'ko', found ? '¡Eso es!' : 'Esta era la amenaza',
    `Tu rival amenaza ${es(st.threatSan)} para ${threatWhat()}. Ahora defiéndete: haz una jugada que lo evite.`, st.solver);
  board.setInteractive(true);
}
async function onThreatMove(from, to, promo, dragged) {
  if (st.phase !== 'defend') return;
  const p = st.p, before = game.fen();
  const mv = game.move({ from, to, promotion: promo || 'q' }); if (!mv) return;
  const uci = from + to + (mv.promotion || '');
  board.setPosition(game.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
  Sound.play(sfxForSan(mv.san));
  if (p.ok.includes(uci)) { board.mark(to, 'good'); return puzzleSolved(uci === p.ok[0] ? 'Era la mejor defensa.' : `La defensa del motor era ${es(sanOf(before, p.ok[0]))}.`); }
  const still = (() => { const g2 = new Chess(game.fen()); const r = g2.move(uciObj(p.threat)); return r ? r.san : null; })();
  game.undo();
  board.setInteractive(false);
  await sleep(reduceMotion ? 120 : 380);
  if (!session || st.p !== p) return;
  board.setPosition(before, { last: [p.last.slice(0, 2), p.last.slice(2, 4)] }); board.arrows(st.threatArrow);
  st.mistakes++; st.defMiss++;
  board.shake(); board.mark(from, 'bad'); board.mark(to, 'bad'); setTimeout(() => board.clearMarks(['bad']), 700);
  Sound.play('wrong'); haptic(70);
  if (st.defMiss >= 2) return failPuzzle();
  board.setInteractive(true);
  setStatus('ko', 'Eso no lo evita', (still ? `Tu rival seguiría con ${es(still)}. ` : 'Tu rival ganaría material de otra forma. ') + 'Mueve la pieza atacada, defiéndela, tapa la línea o captura al atacante.', st.solver);
}

async function onUserMove(from, to, promo, dragged) {
  if (!session || st.over || st.busy) return;
  sessRun();
  if (st.p.type === 'threat') return onThreatMove(from, to, promo, dragged);
  const p = st.p; const before = game.fen();
  const mv = game.move({ from, to, promotion: promo || 'q' });
  if (!mv) return;
  const uci = from + to + (mv.promotion || '');
  if (p.personal) {
    board.setPosition(game.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
    Sound.play(sfxForSan(mv.san));
    board.setInteractive(false);
    let good = uci === p.best;
    if (!good && uci !== p.played) {
      st.busy = true;
      setStatus('', 'Comprobando…', 'El motor está revisando tu jugada.', st.solver);
      try {
        await engine.init();
        const ev = await engine.analyze(game.fen(), 11);
        const mover = st.solver === 'w' ? 1 : -1;
        good = wp(mover * p.bestCp) - wp(mover * ev.cp) <= 6;
      } catch (e) { good = false; }
      st.busy = false;
    }
    if (!session || st.p !== p) return;
    st.used = uci;
    if (good) return puzzleSolved(uci === p.best ? null : `También vale. El motor prefería ${es(sanOf(before, p.best))}.`);
    game.undo(); board.setPosition(before, { last: p.prev ? [p.prev.slice(0, 2), p.prev.slice(2, 4)] : null });
    return wrongMove(from, to);
  }
  const expected = p.moves[st.step];
  if (uci === expected || game.in_checkmate()) {
    board.setPosition(game.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
    Sound.play(sfxForSan(mv.san)); board.mark(to, 'good');
    st.step++;
    if (st.step < p.moves.length && !game.in_checkmate()) board.burst(to);
    if (st.step >= p.moves.length || game.in_checkmate()) return puzzleSolved();
    board.setInteractive(false);
    setStatus('ok', '¡Bien!', 'Sigue así…', st.solver);
    await sleep(reduceMotion ? 200 : 520);
    if (!session || st.p !== p) return;
    const r = game.move(uciObj(p.moves[st.step]));
    board.setPosition(game.fen(), { last: [r.from, r.to], animate: [r.from, r.to] });
    Sound.play(sfxForSan(r.san));
    st.step++; board.setInteractive(true);
    setStatus('', 'Tu turno otra vez', 'Remata la idea.', st.solver);
  } else {
    game.undo();
    board.setPosition(before, { last: board.last });
    wrongMove(from, to);
  }
}
function wrongMove(from, to) {
  st.mistakes++;
  board.shake(); board.mark(from, 'bad'); board.mark(to, 'bad');
  Sound.play('wrong'); haptic(70);
  setTimeout(() => board.clearMarks(['bad']), 700);
  if (st.mistakes === 1) {
    board.setInteractive(true);
    setStatus('ko', 'No es eso', 'Te queda un intento. Revisa jaques, capturas y amenazas.', st.solver);
  } else {
    failPuzzle();
  }
}
async function failPuzzle() {
  st.over = true; board.setInteractive(false); board.setPick(null);
  const p = st.p;
  if (!p.personal) setTimeout(() => { if (session && st && st.p === p) Mascot.react('puzzle-fail', { themes: p.themes || [] }); }, 1100);
  if (p.type === 'threat') {
    const best = p.ok[0];
    board.arrows([...(st.threatArrow || []), { from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' }]);
    setStatus('ko', `Una defensa era ${es(sanOf(game.fen(), best))}`, `Tu rival amenazaba ${es(st.threatSan)} para ${threatWhat()}. Lo verás de nuevo en Repaso.`, st.solver);
  } else if (p.personal) {
    const san = es(sanOf(game.fen(), p.best));
    board.arrows([{ from: p.best.slice(0, 2), to: p.best.slice(2, 4), color: 'var(--good)' }]);
    mineTell(p, false, null, Mascot.enabled() ? 'Así se resolvía' : `La mejor era ${san}`, `En la partida jugaste ${es(sanOf(p.fen, p.played))}. Volverá a salir en tu próxima práctica.`);
  } else {
    setStatus('ko', 'Así se resolvía', 'Mira la solución completa.', st.solver);
    const sans = [];
    while (st.step < p.moves.length) {
      await sleep(reduceMotion ? 150 : 600);
      if (!session || st.p !== p) return;
      const m = game.move(uciObj(p.moves[st.step]));
      if (st.step % 2 === 1) sans.push(es(m.san));
      board.setPosition(game.fen(), { last: [m.from, m.to], animate: [m.from, m.to] });
      Sound.play(sfxForSan(m.san));
      st.step++;
    }
    setStatus('ko', 'Así se resolvía', `Solución: ${sans.join(', ')}. Lo verás de nuevo en Repaso.`, st.solver);
  }
  record(0);
  setActions(nextBtn());
}
function puzzleSolved(extra) {
  st.over = true; board.setInteractive(false);
  const clean = st.mistakes === 0 && !st.hint;
  const sc = clean ? 1 : .5;
  const p = st.p;
  if (p.personal) mineTell(p, true, st.used, clean ? '¡Correcto!' : 'Resuelto', (extra ? extra + ' ' : '') + `En tu partida jugaste ${es(sanOf(p.fen, p.played))}.`);
  else {
    let sub = clean ? 'Resuelto a la primera.' : 'Resuelto con ayuda: cuenta como medio punto.';
    if (p.type === 'threat') sub = (clean ? 'Viste la amenaza y te defendiste. ' : 'Resuelto con ayuda: cuenta como medio punto. ') + (extra || '');
    else if (session.hideTheme) sub += ' Tema: ' + p.themes.map(x => THEME_ES[x]).filter(Boolean).join(', ') + '.';
    setStatus('ok', clean ? '¡Correcto!' : 'Resuelto', sub, st.solver);
  }
  // si la solución termina en mate, el rey rival se cae y el tuyo se lleva la corona
  if (game && p.type !== 'threat' && game.in_checkmate()) board.gameEnd({ winner: st.solver, reason: 'mate', mine: st.solver, quiet: true });
  if (board.last) { board.mark(board.last[1], 'good'); board.burst(board.last[1], true); }
  Sound.play('correct', 0.12); haptic(18);
  record(sc);
  setActions(nextBtn());
  if (clean && !p.personal && !reduceMotion) setTimeout(() => { if (session && st.p === p && st.over) nextPuzzle(); }, p.type === 'threat' ? 2400 : 1500);
}
function nextBtn() {
  const last = session.kind === 'infinite' ? session.inf.hearts <= 0 : session.outOfLives || session.i >= session.puzzles.length - 1;
  return h('button', { class: 'btn primary', onclick: () => nextPuzzle() }, last ? 'Ver resultado' : 'Siguiente');
}
function nextPuzzle() {
  if (!session || !st.over) return;
  if (session.kind === 'infinite') {
    const inf = session.inf;
    if (session.leveling) return; // la pantalla de "¡Nivel N!" ya va a cargar el siguiente
    if (inf.hearts <= 0) return finishSession();
    session.puzzles.push(infPick(inf)); session.i++;
    if (inf.levelUp) { inf.levelUp = false; return infLevelUp(); }
    return loadPuzzle();
  }
  if (session.outOfLives || session.i >= session.puzzles.length - 1) return finishSession();
  session.i++; loadPuzzle();
}
function record(sc) {
  const p = st.p;
  session.results[session.i] = sc;
  if (!p.personal) {
    // Elo con K bajo. Con pista o con un error cuenta como fallo para el rating.
    // Puzzles repetidos o de repaso no mueven el rating (no se puede subir memorizando).
    const K = S.ratingN < 20 ? 24 : 12;
    const exp = 1 / (1 + Math.pow(10, (p.rating - S.rating) / 400));
    const wgt = session.kind === 'review' || session.kind === 'reto' || st.seenBefore ? 0 : 1; // el reto entre amigos tampoco mueve el rating
    if (wgt) { S.rating = clamp(S.rating + K * ((sc === 1 ? 1 : 0) - exp), 100, 3000); S.ratingN++; }
    for (const t of p.themes) { const ts = S.themeStats[t] || [0, 0]; ts[0] += sc; ts[1] += 1; S.themeStats[t] = ts; }
    // repaso espaciado: lo fallado (o con ayuda) entra al repaso; al acertarlo en su día sube de caja y al final sale
    if (session.kind === 'review') { if (srsHit('p:' + p.id, sc === 1)) { S.review = S.review.filter(id => id !== p.id); session.graduated = (session.graduated || 0) + 1; } }
    else if (sc < 1) { if (!S.review.includes(p.id)) S.review.push(p.id); S.srs['p:' + p.id] = [0, Date.now()]; }
    if (S.review.length > 60) { for (const id of S.review.slice(0, S.review.length - 60)) delete S.srs['p:' + id]; S.review = S.review.slice(-60); }
  } else {
    const m = S.mine.find(x => x.id === p.id);
    if (m) {
      m.seen = (m.seen || 0) + 1; m.wins = sc === 1 ? (m.wins || 0) + 1 : 0;
      if (srsHit('m:' + m.id, sc === 1)) { m.mastered = true; cntAdd('fixed'); session.graduated = (session.graduated || 0) + 1; }
    }
  }
  if (sc > 0) { S.solved++; touchStreak(); weekAdd(1); }
  // en un nivel o examen, cada puzzle fallado cuesta una vida; sin vidas, el nivel termina aquí
  if (sc === 0 && (session.kind === 'level' || session.kind === 'skip')) {
    session.lost = (session.lost || 0) + 1;
    if (spendLife() && S.lives <= 0 && session.i < session.puzzles.length - 1) session.outOfLives = true;
  }
  if (session.kind === 'infinite') infRecord(sc);
  // tres seguidos sin ayuda: Karen festeja (una vez por sesión)
  session.run = sc === 1 ? (session.run || 0) + 1 : 0;
  // aciertos seguidos: una campanita que sube de tono (en el modo infinito la toca infRecord)
  if (session.kind !== 'infinite' && session.run >= 2) Sound.play('combo', 0.32, session.run - 2);
  if (session.run === 3 && !session.cheered && session.i < session.puzzles.length - 1) { session.cheered = true; session.cheerNext = true; }
  if (session.kind === 'daily') {
    S.daily[session.date] = { n: dailyNumber(session.date), res: session.results.slice(0, session.i + 1), ms: session.msBefore + (Date.now() - session.t0), done: false };
    const keys = Object.keys(S.daily).sort(); while (keys.length > 60) delete S.daily[keys.shift()];
  }
  save(); renderPips();
}
// 3 estrellas: 5 de 5 sin ayuda. 2: 4.5 puntos. 1 (pasar): 4 puntos. Con ayuda un puzzle vale 0.5.
function starsFor(pts) { return pts >= 5 ? 3 : pts >= 4.5 ? 2 : pts >= 4 ? 1 : 0; }
function finishSession() {
  if (session.kind === 'infinite') return finishInfinite();
  S.run = null;
  const pts = session.results.reduce((a, b) => a + (b || 0), 0);
  const n = session.puzzles.length;
  let stars = 0, passed = true, headline = '', note = '';
  // perder un nivel sin fallar ningún puzzle (solo con ayudas) también cuesta una vida
  const lostNote = () => (hasPlus() ? '' : session.lost ? ` Perdiste ${session.lost} ${session.lost === 1 ? 'vida' : 'vidas'}.` : (spendLife(true), ' Perdiste una vida.'));
  if (session.outOfLives) {
    passed = false; stars = 0;
    headline = 'Te quedaste sin vidas';
    note = `El nivel terminó aquí. Recuperas una vida cada 30 minutos (la siguiente en ${fmtMs(nextLifeIn())}). Mientras tanto, repasa los puzzles que fallaste: no gasta vidas.`;
  } else if (session.kind === 'level' || session.kind === 'skip') {
    stars = starsFor(pts);
    if (session.kind === 'skip') {
      passed = pts >= 4.5;
      if (passed) { levelsOf(session.worldKey).forEach((_, i) => { const k = session.worldKey + '-' + i; S.levels[k] = Math.max(S.levels[k] || 0, 1); }); headline = '¡Mundo superado!'; note = 'Desbloqueaste el siguiente mundo. Puedes volver por las 3 estrellas cuando quieras.'; }
      else { headline = 'Todavía no'; note = 'Para saltar el mundo necesitas 4.5 puntos. Juega sus niveles: ahí se aprende el patrón.' + lostNote(); stars = 0; }
    } else {
      passed = stars > 0;
      const k = session.worldKey + '-' + session.levelIdx;
      if (passed) { S.levels[k] = Math.max(S.levels[k] || 0, stars); headline = stars === 3 ? '¡Perfecto!' : '¡Nivel superado!'; note = (stars === 3 ? 'Cinco de cinco sin ayuda.' : 'Para 3 estrellas necesitas 5 de 5 sin pistas ni errores. Si repites, te tocan puzzles nuevos.') + (session.lost && !hasPlus() ? ` Perdiste ${session.lost} ${session.lost === 1 ? 'vida' : 'vidas'}.` : ''); }
      else { headline = 'Casi'; note = 'Para pasar necesitas 4 puntos (cada puzzle sin ayuda vale 1, con ayuda 0.5). Al repetir te tocan puzzles nuevos.' + lostNote(); }
    }
  } else if (session.kind === 'daily') {
    const rec = S.daily[session.date]; rec.done = true;
    headline = pts >= 5 ? '¡Reto perfecto!' : `Reto #${rec.n} completado`;
    note = 'Comparte tu resultado y vuelve mañana por un reto nuevo.';
    stars = starsFor(pts); planMark('daily');
  } else if (session.kind === 'reto') {
    stars = starsFor(pts); // el título y la nota los pone el reto (abajo)
  } else {
    const gr = session.graduated || 0;
    headline = session.kind === 'mine' ? 'Práctica terminada' : session.kind === 'focus' ? 'Práctica terminada' : 'Repaso terminado';
    note = session.kind === 'focus' ? 'Parte de tu plan de hoy: no gasta vidas.'
      : (gr ? `¡${gr} ${gr === 1 ? 'salió' : 'salieron'} de tu lista para siempre! ` : '') + 'Lo que resuelves sin ayuda vuelve en 1, 3 y 7 días; al acertarlo la última vez, sale de la lista. Lo que fallas vuelve pronto.';
    stars = starsFor(pts);
    planMark(session.kind === 'mine' ? 'mine' : session.kind === 'focus' ? 'weak' : 'review');
  }
  S.ratingHist.push([Date.now(), Math.round(S.rating)]); if (S.ratingHist.length > 200) S.ratingHist = S.ratingHist.slice(-200);
  save();
  const delta = Math.round(S.rating - session.ratingStart);
  const rankBefore = Math.max(session.rankStart || 0, S.rankMax || 0), rankNow = rankEligible(), rankUp = rankNow > rankBefore;
  const rp0 = session.rankProgress0 || rankProgress();
  if (rankUp) { S.rankMax = rankNow; save(); }
  const rp = rankProgress();
  const root = $('#view-play'); root.textContent = '';
  const starRow = h('div', { class: 'big-stars', 'aria-label': `${stars} de 3 estrellas` });
  for (let i = 0; i < 3; i++) starRow.append(icon('i-star', i < stars ? 'on' : 'off'));
  const btns = h('div', { class: 'stack' });
  const shareHost = h('div', { class: 'share-host' });
  const s0 = session;
  let verdict = null;
  if (s0.kind === 'reto') { const r = retoResult(s0, pts, Date.now() - s0.t0, btns, shareHost); headline = r.headline; note = r.note; verdict = r.verdict; }
  const noLives = (s0.kind === 'level' || s0.kind === 'skip') && !hasPlus() && S.lives <= 0;
  if (noLives) btns.append(h('button', { class: 'btn brass', onclick: () => noLivesModal() }, icon('i-heart'), 'Sin vidas: ver opciones'));
  if (s0.kind === 'level' && !noLives) {
    const lvCount = levelsOf(s0.worldKey).length;
    const ws = worldState();
    if (passed) {
      let nk = s0.worldKey, ni = s0.levelIdx + 1;
      if (ni >= lvCount) { const wi = WORLDS.indexOf(s0.worldKey); nk = WORLDS[wi + 1]; ni = 0; }
      const nextW = ws.find(w => w.key === nk);
      if (nk && nextW && nextW.unlocked) btns.append(h('button', { class: 'btn primary', onclick: () => startLevel(nk, ni) }, nk === s0.worldKey ? `Siguiente nivel` : `Empezar ${WORLD_META[nk].name}`));
    }
    btns.append(h('button', { class: 'btn', onclick: () => startLevel(s0.worldKey, s0.levelIdx) }, 'Repetir nivel'));
  } else if (s0.kind === 'level') {
    if (S.review.length) btns.append(h('button', { class: 'btn primary', onclick: () => startReview() }, 'Repasar lo que fallaste'));
  } else if (s0.kind === 'daily') {
    btns.append(h('button', { class: 'btn primary', onclick: () => shareResult(s0.date, shareHost) }, 'Compartir resultado'), shareHost);
  } else if (s0.kind === 'mine' && S.mine.some(m => !m.mastered)) {
    const more = s0.mineKey && minePending(s0.mineKey).length;
    btns.append(h('button', { class: 'btn primary', onclick: () => (more ? startMineKey(s0.mineKey) : startMine()) }, 'Otra ronda'));
  } else if (s0.kind === 'review' && S.review.length) {
    btns.append(h('button', { class: 'btn primary', onclick: () => startReview() }, 'Seguir repasando'));
  }
  btns.append(h('button', { class: 'btn', onclick: () => exitSession() }, 'Volver al mapa'));
  root.append(h('div', { class: 'result' },
    h('div', { class: 'section-title' }, s0.kind === 'level' ? `${s0.title}, nivel ${s0.levelIdx + 1}` : s0.kicker), starRow, h('h2', null, headline), h('p', { class: 'muted' }, note),
    h('div', { class: 'stat-grid' },
      h('div', { class: 'card' }, h('div', { class: 'v' }, `${pts}/${n}`), h('div', { class: 'l' }, 'Puntos')),
      h('div', { class: 'card' }, h('div', { class: 'v', id: 'rating-delta', style: { color: delta > 0 ? 'var(--good)' : delta < 0 ? 'var(--bad)' : 'var(--ink)' } }, delta ? (delta > 0 ? '+' : '') + delta : '0'), h('div', { class: 'l' }, 'Rating táctico')),
      s0.kind === 'daily'
        ? h('div', { class: 'card' }, h('div', { class: 'v' }, fmtClock(S.daily[s0.date].ms || 0)), h('div', { class: 'l' }, 'Tiempo'))
        : s0.kind === 'reto' ? h('div', { class: 'card' }, h('div', { class: 'v' }, fmtClock(Date.now() - s0.t0)), h('div', { class: 'l' }, 'Tiempo'))
          : h('div', { class: 'card' + (noLives ? ' empty-lives' : '') }, h('div', { class: 'v' }, hasPlus() ? '∞' : String(S.lives)), h('div', { class: 'l' }, 'Vidas'))),
    s0.kind === 'daily' ? h('div', { class: 'daily-sq big', 'aria-label': 'Resultado: ' + s0.results.map(r => r === 1 ? 'bien' : r === .5 ? 'con ayuda' : 'fallado').join(', ') }, s0.results.map(r => h('span', { class: resClass(r) }))) : null,
    h('div', { class: 'rank-line' }, miniPiece(rp.R.p),
      h('div', { class: 'track' }, h('div', { class: 'fill', id: 'rank-fill', style: { width: (rankUp ? 0 : rp0.pct) + '%' } })),
      h('span', null, rankNeedsText(rp))),
    btns));
  requestAnimationFrame(() => requestAnimationFrame(() => { const f = $('#rank-fill'); if (f) f.style.width = rp.pct + '%'; }));
  if (rankUp) setTimeout(() => showAscension(rankNow), 1100);
  else setTimeout(() => {
    if (session || Music.view !== 'play' || !$('#view-play .result')) return; // ya salió de la pantalla de resultado
    if (s0.kind === 'daily') Mascot.react('daily-done', { perfect: pts >= 5 });
    else if (s0.kind === 'level' || s0.kind === 'skip') Mascot.react(!passed ? (S.lives === 0 && !hasPlus() ? 'no-lives' : 'level-fail') : stars === 3 ? 'level-perfect' : 'level-pass');
  }, 1700);
  if (verdict === 'win') { setTimeout(() => celebrate(['--brass', '--violet', '--good', '#ffffff'], 110), 350); Sound.play('gameWin', 0.2); }
  else if (verdict === 'loss') Sound.play('gameLose', 0.2);
  if (delta) countUp($('#rating-delta'), delta, v => (delta > 0 ? '+' : '−') + Math.abs(v));
  if (stars > 0 && passed) {
    for (let i = 0; i < stars; i++) Sound.play('star', 0.08 + i * 0.15, i);
    if (stars === 3 || (s0.kind === 'skip' && passed)) { setTimeout(() => celebrate(['--brass', '--sq-light', '--sq-dark', s0.worldKey ? WORLD_META[s0.worldKey].color.slice(4, -1) : '--good']), 420); Sound.play('brilliant', 0.55); }
  } else if (s0.kind === 'level' || s0.kind === 'skip') Sound.play('lose', 0.1);
  else Sound.play('done', 0.1);
  session = null;
  renderChips();
}
// fin de una partida del modo infinito: récord, nivel alcanzado y racha
function finishInfinite() {
  const s0 = session, inf = s0.inf, I = S.inf;
  I.total += inf.solved;
  S.ratingHist.push([Date.now(), Math.round(S.rating)]); if (S.ratingHist.length > 200) S.ratingHist = S.ratingHist.slice(-200);
  save();
  const record = inf.solved > inf.bestBefore && inf.solved > 0;
  const delta = Math.round(S.rating - s0.ratingStart);
  const rankBefore = Math.max(s0.rankStart || 0, S.rankMax || 0), rankNow = rankEligible(), rankUp = rankNow > rankBefore;
  const rp0 = s0.rankProgress0 || rankProgress();
  if (rankUp) { S.rankMax = rankNow; save(); }
  const rp = rankProgress();
  const res = { solved: inf.solved, level: inf.level, bestRun: inf.bestRun };
  const root = $('#view-play'); root.textContent = '';
  const shareHost = h('div', { class: 'share-host' });
  const headline = record ? '¡Nuevo récord!' : inf.solved ? `Llegaste al nivel ${inf.level}` : 'Se acabaron los corazones';
  const note = record && inf.bestBefore ? `Tu marca anterior era de ${inf.bestBefore} puzzle${inf.bestBefore === 1 ? '' : 's'}.`
    : record ? 'Tu primera marca. Ahora a superarla.'
      : I.best ? `Tu récord sigue en ${I.best} puzzle${I.best === 1 ? '' : 's'} (nivel ${I.bestLv}). Los que fallaste ya están en Repaso.`
        : 'Los que fallaste ya están en Repaso para practicarlos sin prisa.';
  const btns = h('div', { class: 'stack' },
    h('button', { class: 'btn primary', onclick: () => startInfinite() }, 'Jugar otra vez'),
    inf.solved ? h('button', { class: 'btn', onclick: () => shareResult(null, shareHost, infShareText(res)) }, 'Compartir') : null, shareHost,
    h('button', { class: 'btn', onclick: () => exitSession() }, 'Volver al mapa'));
  root.append(h('div', { class: 'result inf-result' + (record ? ' record' : '') },
    h('div', { class: 'section-title' }, 'Modo infinito'),
    h('div', { class: 'inf-score' }, infinitySvg('inf-svg big'), h('div', { class: 'n', id: 'inf-n' }, String(inf.solved)),
      h('div', { class: 'l' }, inf.solved === 1 ? 'puzzle resuelto' : 'puzzles resueltos')),
    h('h2', null, headline), h('p', { class: 'muted' }, note),
    h('div', { class: 'stat-grid' },
      h('div', { class: 'card' }, h('div', { class: 'v' }, String(inf.level)), h('div', { class: 'l' }, 'Nivel')),
      h('div', { class: 'card' }, h('div', { class: 'v', id: 'rating-delta', style: { color: delta > 0 ? 'var(--good)' : delta < 0 ? 'var(--bad)' : 'var(--ink)' } }, delta ? (delta > 0 ? '+' : '') + delta : '0'), h('div', { class: 'l' }, 'Rating táctico')),
      h('div', { class: 'card' }, h('div', { class: 'v' }, String(inf.bestRun)), h('div', { class: 'l' }, 'Mejor racha'))),
    h('div', { class: 'rank-line' }, miniPiece(rp.R.p),
      h('div', { class: 'track' }, h('div', { class: 'fill', id: 'rank-fill', style: { width: (rankUp ? 0 : rp0.pct) + '%' } })),
      h('span', null, rankNeedsText(rp))),
    btns));
  requestAnimationFrame(() => requestAnimationFrame(() => { const f = $('#rank-fill'); if (f) f.style.width = rp.pct + '%'; }));
  countUp($('#inf-n'), inf.solved, v => String(v), 900);
  if (delta) countUp($('#rating-delta'), delta, v => (delta > 0 ? '+' : '−') + Math.abs(v));
  if (record) { setTimeout(() => celebrate(['--brass', '--w-mate1', '--w-fork', '--w-hanging', '--w-mate2', '--w-pin']), 380); Sound.play('brilliant', 0.4); }
  else Sound.play(inf.solved ? 'done' : 'lose', 0.1);
  if (rankUp) setTimeout(() => showAscension(rankNow), 1300);
  else setTimeout(() => {
    if (session || Music.view !== 'play' || !$('#view-play .result')) return;
    Mascot.react(record ? 'inf-record' : 'inf-end', { n: inf.solved });
  }, 1700);
  session = null;
  renderChips();
}

// ---------------------------------------------------------------- analizador
let AZ = { view: 'home', list: [], fetchErr: null, loading: false, analysis: null, idx: 0, running: null, pasteColor: 'auto', cache: {} };
const DEPTHS = [[14, 'Rápido'], [18, 'Normal'], [22, 'Profundo']];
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
const CLS_ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
const TRAIN = new Set(['mistake', 'miss', 'blunder']);
const SHINE = new Set(['brilliant', 'great']);
const MARKED = new Set(['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder']);
const CAT_ES = { hanging: 'Dejaste una pieza sin defensa', mate_allowed: 'Permitiste un mate', mate_missed: 'No viste un mate', missed_tactic: 'Se te pasó una táctica', allowed_tactic: 'Le diste una táctica a tu rival', plan: 'Había una jugada mejor' };

// libro de aperturas (lichess-org/chess-openings, CC0), cargado cuando hace falta
let OPENINGS = null, openingsP = null;
const posKey = fen => hash(fen.split(' ').slice(0, 3).join(' '));
function loadOpenings() {
  if (!openingsP) openingsP = (async () => {
    try {
      const r = await fetch('data/openings.json'); if (!r.ok) return null; const d = await r.json();
      let book;
      if (d.keys) { book = new Set(); for (let i = 0; i < d.keys.length; i += 7) book.add(d.keys.slice(i, i + 7).replace(/^0+(?=.)/, '')); }
      else book = new Set(d.book);
      OPENINGS = { book, names: d.names }; return OPENINGS;
    }
    catch (e) { return null; }
  })();
  return openingsP;
}

// casillas desde las que `color` ataca `sq` (sin tener en cuenta clavadas)
function attackers(map, sq, color) {
  const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, out = [];
  const at = (ff, rr) => (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) ? 'abcdefgh'[ff] + (rr + 1) : null;
  const pawnDir = color === 'w' ? -1 : 1;
  for (const df of [-1, 1]) { const s = at(f + df, r + pawnDir); if (s && map[s] === color + 'p') out.push(s); }
  for (const [df, dr] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const s = at(f + df, r + dr); if (s && map[s] === color + 'n') out.push(s); }
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) { if (!df && !dr) continue; const s = at(f + df, r + dr); if (s && map[s] === color + 'k') out.push(s); }
  for (const [df, dr, kinds] of [[1, 0, 'rq'], [-1, 0, 'rq'], [0, 1, 'rq'], [0, -1, 'rq'], [1, 1, 'bq'], [1, -1, 'bq'], [-1, 1, 'bq'], [-1, -1, 'bq']]) {
    let ff = f + df, rr = r + dr;
    while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
      const s = 'abcdefgh'[ff] + (rr + 1), p = map[s];
      if (p) { if (p[0] === color && kinds.includes(p[1])) out.push(s); break; }
      ff += df; rr += dr;
    }
  }
  return out;
}
// material que se puede perder en `sq` de inmediato
function enPriseLoss(map, sq) {
  const p = map[sq]; if (!p || p[1] === 'k') return 0;
  const me = p[0], opp = me === 'w' ? 'b' : 'w', v = VAL[p[1]];
  let atk = attackers(map, sq, opp); if (!atk.length) return 0;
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
function seeOn(g, sq, depth = 0) {
  if (depth > 14) return 0;
  const caps = g.moves({ verbose: true }).filter(m => m.to === sq && m.captured && m.captured !== 'k');
  if (!caps.length) return 0;
  let m = caps[0]; for (const x of caps) if (SEE_ORDER[x.piece] < SEE_ORDER[m.piece]) m = x;
  const gain = VAL[m.captured] + (m.promotion ? VAL[m.promotion] - 1 : 0);
  g.move(m); const back = seeOn(g, sq, depth + 1); g.undo();
  return Math.max(0, gain - back);
}
// piezas (no peones ni rey) de `color` que el rival podría ganar ahora mismo
function unsafePieces(fen, color) {
  const f = fen.split(' '), opp = color === 'w' ? 'b' : 'w';
  if (f[1] !== opp) { f[1] = opp; f[3] = '-'; }
  let g; try { g = new Chess(f.join(' ')); } catch (e) { return []; }
  const out = [], hit = new Set(g.moves({ verbose: true }).filter(m => m.captured).map(m => m.to)); // solo las casillas que el rival puede capturar
  for (const [sq, p] of Object.entries(parseFen(fen))) {
    if (p[0] !== color || p[1] === 'p' || p[1] === 'k' || !hit.has(sq)) continue;
    const v = seeOn(g, sq); if (v >= 1) out.push({ sq, p, v });
  }
  return out;
}
// Sacrificio (como lo entiende Chess.com): después de tu jugada queda al menos una pieza tuya que el rival puede ganar,
// no salvaste ninguna de las que ya colgaban y lo que arriesgas vale más que lo que capturaste.
// Cuenta tanto entregar la pieza que mueves (Ab5+ con el peón de a6 atacando) como dejar otra colgada a propósito (g3 dejando el caballo de d4).
function isSacrifice(A, i, color) {
  const fb = A.fens[i], fa = A.fens[i + 1];
  if (new Chess(fb).in_check()) return false;
  const mv = new Chess(fb).move(uciObj(A.ucis[i])); if (!mv || mv.promotion) return false;
  const before = unsafePieces(fb, color), after = unsafePieces(fa, color);
  if (!after.length || after.length < before.length) return false;
  const captured = mv.captured ? VAL[mv.captured] : 0;
  const risk = Math.max(...after.map(x => x.v));
  if (risk - captured < 1) return false;
  // Contraataque, no sacrificio: si el rival toma la pieza y aun así tú ganas de vuelta lo mismo o más con una amenaza
  // que ya tenías (…a6 contra el caballo de b5 mientras te atacan el de c4), es un cambio. Con jaque no cuenta:
  // el rival no tuvo opción (Ab5+ que descubre el ataque a la dama sí es brillante).
  const ga = new Chess(fa), opp = color === 'w' ? 'b' : 'w';
  if (!ga.in_check()) {
    const top = after.reduce((a, b) => (b.v > a.v ? b : a));
    const caps = ga.moves({ verbose: true }).filter(m => m.to === top.sq && m.captured);
    if (caps.length) {
      let m = caps[0]; for (const x of caps) if (SEE_ORDER[x.piece] < SEE_ORDER[m.piece]) m = x;
      ga.move(m);
      if (unsafePieces(ga.fen(), opp).some(x => x.v >= top.v - 1)) return false;
    }
  }
  // una pieza que ya colgaba y sigue colgando solo cuenta la primera vez (no en cada jugada mientras siga ahí)
  const same = after.every(x => before.some(y => y.sq === x.sq && y.p === x.p));
  if (same && i >= 2 && A.cls[i - 2] === 'brilliant') return false;
  return true;
}
function isTrivialOnlyMove(A, i, prevErr) {
  const u = A.ucis[i], g = new Chess(A.fens[i]);
  if (g.in_check()) return true;
  // recaptura: normal en un cambio, salvo que castigue un error del rival (Chess.com la marca como "!")
  if (i > 0 && !prevErr) { const pu = A.ucis[i - 1]; const pm = parseFen(A.fens[i - 1]); if (pm[pu.slice(2, 4)] && pu.slice(2, 4) === u.slice(2, 4)) return true; }
  const mb = parseFen(A.fens[i]); if (enPriseLoss(mb, u.slice(0, 2)) >= 2 && !mb[u.slice(2, 4)]) return true; // salvar una pieza atacada
  // capturar una pieza que ya colgaba es trivial, salvo que castigue un error del rival (Chess.com lo marca como "!")
  if (!prevErr && mb[u.slice(2, 4)] && enPriseLoss(mb, u.slice(2, 4)) >= 2) return true;
  return false;
}

function renderAnalyze() {
  const root = $('#view-analyze'); root.textContent = '';
  $('#app').classList.toggle('wide', AZ.view === 'analysis' && !!AZ.analysis && !!AZ.analysis.done);
  $('#app').classList.toggle('live', AZ.view === 'analysis' && !!AZ.analysis && !AZ.analysis.done && !AZ.analysis.error);
  // al cambiar de pantalla dentro del Analizador se empieza arriba
  if (AZ.shown !== AZ.view) { if (AZ.shown) window.scrollTo(0, 0); AZ.shown = AZ.view; }
  if (AZ.view === 'analysis' && AZ.analysis) return renderAnalysis(root);
  if (AZ.view === 'search') return renderSearch(root);
  if (AZ.view === 'list') return renderGameList(root);
  if (AZ.view === 'mine') return renderMineView(root);
  if (AZ.view === 'diag') return renderDiag(root);
  if (AZ.view === 'diag-run') return renderDiagRun(root);
  // formulario
  const set = S.settings;
  const openSample = () => { const sg = JSON.parse($('#sample-game').textContent); openGame(Object.assign({ id: 'sample', label: 'Partida de ejemplo' }, sg)); };
  root.append(h('h2', { style: { fontSize: '28px', fontWeight: 800, marginBottom: '6px' } }, 'Analiza tus partidas'),
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'Stockfish revisa cada jugada en tu navegador, la clasifica (de brillante a error grave) y convierte tus errores en puzzles para practicar.'),
    h('div', { class: 'row', style: { marginBottom: '16px' } }, h('button', { class: 'btn small', onclick: openSample }, 'Ver un análisis de ejemplo'), h('span', { class: 'muted', style: { fontSize: '14px' } }, 'Una partida simulada de nivel 650.')));
  const mc = mineCard(); if (mc) root.append(mc);
  const plat = h('div', { class: 'seg', role: 'group', 'aria-label': 'Plataforma' });
  for (const [k, label] of [['chesscom', 'Chess.com'], ['lichess', 'Lichess']]) plat.append(h('button', { type: 'button', 'aria-pressed': set.platform === k ? 'true' : 'false', onclick: () => { set.platform = k; save(); renderAnalyze(); } }, label));
  const user = h('input', { type: 'text', id: 'az-user', value: set.user, placeholder: 'Tu usuario', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const form = h('form', { class: 'card stack', onsubmit: e => { e.preventDefault(); fetchGames(user.value.trim()); } },
    h('div', { class: 'row' }, plat),
    h('label', { class: 'field', for: 'az-user' }, 'Usuario', user),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'submit', }, 'Buscar mis partidas')),
    AZ.fetchErr ? h('div', { class: 'notice bad' }, AZ.fetchErr) : null);
  root.append(form, diagCard(user));

  // PGN
  const ta = h('textarea', { id: 'az-pgn', placeholder: '[Event "Live Chess"]\n1. e4 e5 2. Nf3 …', 'aria-label': 'PGN de la partida' });
  const col = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tu color' });
  for (const [k, label] of [['auto', 'Detectar'], ['w', 'Blancas'], ['b', 'Negras']]) col.append(h('button', { type: 'button', 'aria-pressed': AZ.pasteColor === k ? 'true' : 'false', onclick: () => { AZ.pasteColor = k; $$('button', col).forEach(b => b.setAttribute('aria-pressed', b.textContent === label ? 'true' : 'false')); } }, label));
  const fileLbl = h('label', { class: 'btn small', for: 'az-file' }, 'Subir archivo .pgn');
  const fileIn = h('input', { type: 'file', accept: '.pgn,text/plain', id: 'az-file', class: 'visually-hidden', onchange: async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 1e6) { toast('Ese archivo pesa demasiado para ser un PGN.'); e.target.value = ''; return; } ta.value = await f.text(); fileLbl.textContent = f.name; } });
  root.append(h('p', { class: 'section-title', style: { marginTop: '24px' } }, 'O pega el PGN'),
    h('div', { class: 'card stack' },
      h('div', { class: 'muted', style: { fontSize: '14px' } }, 'En Chess.com: abre la partida → Compartir → PGN → Copiar. En Lichess: Compartir y exportar → PGN.'),
      ta, h('div', { class: 'row' }, fileIn, fileLbl),
      h('div', { class: 'row' }, h('span', { style: { fontWeight: 700, fontSize: '14px' } }, 'Jugaste con'), col),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => analyzePasted(ta.value) }, 'Analizar PGN'))));

  // profundidad
  const dseg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Profundidad del análisis' });
  for (const [d, label] of DEPTHS) dseg.append(h('button', { type: 'button', 'aria-pressed': set.depth === d ? 'true' : 'false', onclick: () => { set.depth = d; save(); renderAnalyze(); } }, label));
  root.append(h('p', { class: 'section-title', style: { marginTop: '24px' } }, 'Profundidad del motor'),
    h('div', { class: 'row' }, dseg, h('span', { class: 'muted', style: { fontSize: '14px' } },
      set.depth >= 22 ? 'El más preciso. Puede tardar varios minutos en el celular.' : set.depth <= 14 ? 'Rápido, pero se le escapan algunos errores.' : 'Recomendado: casi igual de preciso que Stockfish completo.')));

  // historial
  const hist = S.games.filter(g => g.v === 2);
  if (hist.length) {
    root.append(h('p', { class: 'section-title', style: { marginTop: '24px' } }, 'Partidas analizadas'));
    const box = h('div', { class: 'games' });
    for (const g of hist.slice().reverse()) {
      const c = g.counts[g.userColor] || {};
      box.append(gameRow(g, () => { AZ.analysis = hydrate(g); AZ.idx = 0; AZ.view = 'analysis'; renderAnalyze(); }, `Precisión ${g.accuracy}%, ${c.blunder || 0} graves, ${c.mistake || 0} errores${c.brilliant ? ' y ' + c.brilliant + ' brillante' + (c.brilliant > 1 ? 's' : '') : ''}`));
    }
    root.append(box);
  }
}
function gameRow(g, onOpen, metaText) {
  const res = g.userResult || 'draw';
  return h('div', { class: 'card game' },
    h('span', { class: 'res ' + res, 'aria-hidden': 'true' }),
    h('div', { class: 'info' },
      h('div', { class: 'vs' }, `vs ${g.opp || '?'}${g.oppRating ? ' (' + g.oppRating + ')' : ''}`),
      h('div', { class: 'meta' }, metaText || [g.userResult === 'win' ? 'Ganaste' : g.userResult === 'loss' ? 'Perdiste' : 'Tablas', g.timeClass, g.date].filter(Boolean).join(', '))),
    h('button', { class: 'btn small', onclick: onOpen }, metaText ? 'Ver' : 'Analizar'));
}
const USER_RE = /^[A-Za-z0-9_-]{2,30}$/; // usuarios de Chess.com y Lichess
async function fetchGames(user) {
  user = (user || '').trim();
  if (!user) { AZ.fetchErr = 'Escribe tu usuario.'; return renderAnalyze(); }
  if (!USER_RE.test(user)) { AZ.fetchErr = 'Ese usuario no es válido: solo letras, números, guion y guion bajo.'; return renderAnalyze(); }
  S.settings.user = user; save();
  AZ.fetchErr = null; AZ.view = 'search'; AZ.search = { user, platform: S.settings.platform, step: 0, n: 0, t0: Date.now() };
  const srch = AZ.search; renderAnalyze();
  const step = o => { if (AZ.search === srch) searchStep(o); };
  try {
    const list = S.settings.platform === 'lichess' ? await fetchLichess(user, 25, step) : await fetchChessCom(user, 25, step);
    if (AZ.search !== srch) return; // la persona canceló o buscó otra cosa
    AZ.list = list;
    if (!AZ.list.length) throw userErr('No encontramos partidas recientes de ajedrez estándar para ese usuario.');
    await searchFound(srch, list);
    if (AZ.search !== srch) return;
    AZ.view = 'list'; AZ.freshList = true;
  } catch (e) {
    if (AZ.search !== srch) return;
    AZ.view = 'home'; Sound.play('nope');
    AZ.fetchErr = e && e.userMsg ? e.userMsg : (e instanceof TypeError ? 'No se pudo conectar con ' + (S.settings.platform === 'lichess' ? 'Lichess' : 'Chess.com') + '. Revisa tu internet o pega el PGN abajo.' : (e.message || 'Algo falló al buscar tus partidas.'));
  }
  AZ.search = null;
  if (currentTab === 'analyze') renderAnalyze();
}
function userErr(msg) { const e = new Error(msg); e.userMsg = msg; return e; }
// max: cuántas partidas traer (25 para la lista; el diagnóstico de Karen pide más). Para más de 25 se revisan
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
  for (const url of archives.filter(x => typeof x === 'string' && x.startsWith('https://api.chess.com/pub/player/')).slice(max > 25 ? -24 : -3).reverse()) {
    step({ step: 2, month: url.split('/').slice(-2).join('-'), n: out.length });
    const r = await fetch(url); if (!r.ok) continue;
    const j = await r.json();
    for (const g of (j.games || []).slice().reverse()) {
      if (g.rules !== 'chess' || !g.pgn || !g.white || !g.black) continue;
      const white = String(g.white.username).toLowerCase() === u;
      const me = white ? g.white : g.black, op = white ? g.black : g.white;
      out.push({ id: g.url || hash(g.pgn), pgn: g.pgn, userColor: white ? 'w' : 'b', opp: op.username, oppRating: op.rating, userRating: me.rating,
        userResult: me.result === 'win' ? 'win' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result) ? 'draw' : 'loss',
        timeClass: { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rápida', daily: 'Diaria' }[g.time_class] || g.time_class,
        ts: g.end_time ? g.end_time * 1000 : 0,
        date: g.end_time ? new Date(g.end_time * 1000).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : '' });
      if (out.length >= max) return out;
    }
  }
  return out;
}
async function fetchLichess(user, max = 25, step = () => {}) {
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&pgnInJson=true&opening=true`, { headers: { Accept: 'application/x-ndjson' } });
  if (r.status === 404) throw userErr(`No existe el usuario "${user}" en Lichess.`);
  if (!r.ok) throw userErr('Lichess no respondió. Intenta de nuevo en un momento.');
  step({ step: 2, n: 0 });
  const text = await r.text(); const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let g; try { g = JSON.parse(line); } catch (e) { continue; }
    if (g.variant !== 'standard' || !g.pgn) continue;
    const wn = (g.players.white.user && g.players.white.user.name || '').toLowerCase();
    const white = wn === user.toLowerCase(); const me = white ? g.players.white : g.players.black, op = white ? g.players.black : g.players.white;
    out.push({ id: 'li-' + g.id, pgn: g.pgn, userColor: white ? 'w' : 'b', opp: op.user ? op.user.name : (op.aiLevel ? 'Stockfish nivel ' + op.aiLevel : 'Anónimo'), oppRating: op.rating, userRating: me.rating,
      userResult: !g.winner ? 'draw' : (g.winner === (white ? 'white' : 'black') ? 'win' : 'loss'),
      timeClass: { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rápida', classical: 'Clásica', correspondence: 'Correspondencia', ultraBullet: 'UltraBullet' }[g.speed] || g.speed,
      ts: +g.createdAt || 0,
      date: new Date(g.createdAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) });
  }
  return out;
}
function renderGameList(root) {
  root.append(h('div', { class: 'play-head' },
    h('button', { class: 'icon-btn', 'aria-label': 'Volver', onclick: () => { AZ.view = 'home'; renderAnalyze(); } }, icon('i-close')),
    h('div', { class: 't' }, h('div', { class: 'k' }, S.settings.platform === 'lichess' ? 'Lichess' : 'Chess.com'), h('h2', null, 'Partidas de ' + S.settings.user))));
  root.append(diagCard(null));
  root.append(h('p', { class: 'muted' }, 'O revisa una por una. Empieza por una derrota: ahí están los errores que más puntos te cuestan.'));
  const box = h('div', { class: 'games' + (AZ.freshList ? ' deal' : '') }); AZ.freshList = false;
  AZ.list.forEach((g, i) => { const r = gameRow(g, () => openGame(g)); r.style.setProperty('--i', Math.min(i, 12)); box.append(r); });
  root.append(box);
}
const PGN_MAX = 200000;
function analyzePasted(pgn) {
  pgn = (pgn || '').trim();
  if (pgn.length > PGN_MAX) { toast('Ese PGN es demasiado largo. Pega una sola partida.'); return; }
  const c = new Chess();
  if (!pgn || !c.load_pgn(pgn, { sloppy: true }) || !c.history().length) { toast('No pude leer ese PGN. Revisa que esté completo.'); return; }
  const hd = c.header();
  let color = AZ.pasteColor;
  const u = (S.settings.user || '').toLowerCase();
  if (color === 'auto') color = u && (hd.Black || '').toLowerCase() === u ? 'b' : 'w';
  const opp = color === 'w' ? hd.Black : hd.White;
  const res = hd.Result === '1/2-1/2' ? 'draw' : hd.Result === '1-0' ? (color === 'w' ? 'win' : 'loss') : hd.Result === '0-1' ? (color === 'b' ? 'win' : 'loss') : 'draw';
  openGame({ id: 'pgn-' + hash(pgn), pgn, userColor: color, opp: opp || 'Rival', oppRating: color === 'w' ? hd.BlackElo : hd.WhiteElo, userResult: res, date: hd.Date && hd.Date !== '????.??.??' ? hd.Date : '' });
}
// reconstruye jugadas y posiciones a partir del PGN
function hydrate(G) {
  const c = new Chess();
  if (!c.load_pgn(G.pgn, { sloppy: true })) return null;
  const hd = c.header(); const hist = c.history({ verbose: true });
  const start = new Chess(hd.FEN || undefined);
  const fens = [start.fen()], ucis = [], sans = [];
  for (const m of hist) { start.move(m); fens.push(start.fen()); ucis.push(m.from + m.to + (m.promotion || '')); sans.push(m.san); }
  return Object.assign({}, G, { fens, ucis, sans });
}
const stripComments = pgn => pgn.replace(/\{[^}]*\}/g, '').replace(/\$\d+/g, '').replace(/[ \t]+/g, ' ');
// Las primeras jugadas de la línea del motor (para que Karen explique qué pasaba y qué era mejor)
const PV_KEEP = 8;
const pvStr = pv => (Array.isArray(pv) ? pv.slice(0, PV_KEEP).filter(u => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)).join(' ') : '');
async function openGame(g) {
  AZ.back = null;
  // una partida que Karen acaba de revisar en el diagnóstico se abre al instante (queda en memoria)
  const mem = AZ.cache[g.id];
  if (mem && mem.done) { AZ.analysis = mem; AZ.idx = 0; AZ.view = 'analysis'; return renderAnalyze(); }
  const prev = S.games.find(x => x.v === 2 && x.av === AN_VER && x.id === g.id && x.depth >= S.settings.depth);
  if (prev) { AZ.analysis = hydrate(prev); AZ.idx = 0; AZ.view = 'analysis'; return renderAnalyze(); }
  const base = hydrate({ v: 2, av: AN_VER, id: g.id, pgn: stripComments(g.pgn), userColor: g.userColor, opp: g.opp, oppRating: g.oppRating, userResult: g.userResult, timeClass: g.timeClass, date: g.date, depth: S.settings.depth });
  if (!base || !base.ucis.length) { toast('No pude leer esa partida.'); return; }
  const A = Object.assign(base, { cps: [], best: [], cps2: [], pvs: [], pcs: [], done: false });
  AZ.analysis = A; AZ.idx = 0; AZ.view = 'analysis';
  const token = {}; AZ.running = token;
  renderAnalyze();
  loadOpenings();
  try { await engine.init(); }
  catch (e) { AZ.running = null; A.error = 'No se pudo iniciar Stockfish en este navegador. Prueba con Chrome, Edge, Firefox o Safari actualizados.'; return renderAnalyze(); }
  const t0 = Date.now();
  const lines = [];
  for (let i = 0; i < A.fens.length; i++) {
    if (AZ.running !== token) return;
    const ev = await engine.analyze(A.fens[i], A.depth, 2);
    A.cps[i] = Math.round(ev.cp); A.best[i] = ev.best; A.cps2[i] = ev.cp2 == null ? null : Math.round(ev.cp2); A.pvs[i] = pvStr(ev.pv); lines[i] = ev.lines || [];
    // La jugada hecha se mide desde la misma posición que la mejor (si no salió entre las dos primeras líneas del motor,
    // se busca solo esa jugada). Así una jugada casi igual de buena no pierde puntos por el "ruido" entre dos búsquedas.
    if (i > 0) {
      const k = i - 1, u = A.ucis[k], sgn = A.fens[k].split(' ')[1] === 'w' ? 1 : -1;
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
  const bar = $('#az-progress'); const txt = $('#az-progress-txt');
  if (bar) bar.style.width = (100 * done / total) + '%';
  if (txt) {
    const mv = Math.ceil(done / 2), all = Math.ceil((total - 1) / 2), left = done > 3 ? Math.round((ms / done) * (total - done) / 1000) : null;
    txt.textContent = `Jugada ${Math.min(mv, all)} de ${all}.` + (left ? ` Faltan unos ${left < 60 ? left + ' s' : Math.ceil(left / 60) + ' min'}.` : '');
  }
}
function finalizeAnalysis(A) {
  classifyAnalysis(A);
  if (A.id === 'sample') return;
  const added = pushMine(A);
  if ((A.counts[A.userColor] || {}).brilliant) cntAdd('brill');
  cntAdd('az');
  // se guarda sin posiciones (se reconstruyen del PGN) y solo con las líneas del motor que Karen usa para explicar
  const slim = Object.assign({}, A); delete slim.fens; delete slim.ucis; delete slim.sans; delete slim.error;
  if (Array.isArray(A.pvs)) { const need = pvNeeded(A); slim.pvs = A.pvs.map((p, i) => (need.has(i) ? p || '' : '')); }
  S.games = S.games.filter(g => g.v === 2 && g.id !== A.id); S.games.push(slim);
  if (S.games.length > 12) S.games = S.games.slice(-12);
  save();
  return added;
}
const ERRISH = new Set(['inaccuracy', 'mistake', 'miss', 'blunder']);
function pvNeeded(A) { const need = new Set(); (A.cls || []).forEach((c, i) => { if (ERRISH.has(c)) { need.add(i); need.add(i + 1); } }); return need; }
// Cada error de tu partida se vuelve un puzzle personal, con lo necesario para que Karen te lo explique después.
// Si la lista crece mucho (más de MINE_MAX) salen primero los ya corregidos y luego los más viejos.
function pushMine(A) {
  let added = 0;
  A.ucis.forEach((u, i) => {
    if (A.fens[i].split(' ')[1] !== A.userColor || !TRAIN.has(A.cls[i]) || !A.best[i]) return;
    const id = A.id + '#' + i;
    if (S.mine.some(m => m.id === id)) return;
    const pv = A.pvs ? A.pvs[i] || '' : '', ref = A.pvs ? A.pvs[i + 1] || '' : '';
    S.mine.push({ id, fen: A.fens[i], best: A.best[i], bestCp: A.cps[i], played: u, prev: i > 0 ? A.ucis[i - 1] : null, moveNo: Math.floor(i / 2) + 1, opp: A.opp, cat: A.cats[i], cls: A.cls[i], gameId: A.id,
      cpA: A.cps[i + 1], pv, ref, ps: i > 0 ? A.sans[i - 1] : '', ply: i, date: A.date || '' });
    added++;
  });
  if (S.mine.length > MINE_MAX) {
    const pend = S.mine.filter(m => !m.mastered), room = Math.max(0, MINE_MAX - pend.length);
    const keep = new Set([...pend.slice(-MINE_MAX), ...(room ? S.mine.filter(m => m.mastered).slice(-room) : [])].map(m => m.id));
    S.mine = S.mine.filter(m => keep.has(m.id));
  }
  return added;
}
function classifyAnalysis(A) {
  const n = A.ucis.length; A.cls = []; A.cats = [];
  const accs = [];
  let inBook = !!OPENINGS; A.opening = null;
  for (let i = 0; i < n; i++) {
    const color = A.fens[i].split(' ')[1]; const sgn = color === 'w' ? 1 : -1;
    const isBest = A.ucis[i] === A.best[i];
    const wb = wp(sgn * A.cps[i]);
    // la jugada hecha: lo que vale la posición después (búsqueda del rival) o, si es mejor, lo que vale buscada desde la misma
    // posición que la mejor (A.pcs). Se queda la más favorable para no castigar el "ruido" del motor.
    const pc = A.pcs && A.pcs[i] != null ? wp(sgn * A.pcs[i]) : null;
    const wa = isBest ? Math.max(wb, wp(sgn * A.cps[i + 1])) : Math.max(wp(sgn * A.cps[i + 1]), pc == null ? -1 : pc);
    const prevErr = i > 0 && ['mistake', 'blunder', 'miss'].includes(A.cls[i - 1]);
    const drop = isBest ? 0 : Math.max(0, wb - wa);
    accs[i] = clamp(103.1668100711649 * Math.exp(-0.04354415386753951 * drop) - 3.166924740191411 + 1, 0, 100);
    let c = null;
    if (inBook) {
      const k = posKey(A.fens[i + 1]);
      if (OPENINGS.book.has(k)) { c = 'book'; if (OPENINGS.names[k]) A.opening = OPENINGS.names[k]; } else inBook = false;
    }
    if (!c) {
      if (new Chess(A.fens[i]).moves().length === 1) c = 'forced';
      else if (drop >= 20) c = 'blunder';
      else if (drop >= 10) c = 'mistake';
      else if (drop >= 5) c = 'inaccuracy';
      // Oportunidad perdida: no aprovechaste el error del rival, pero quedaste más o menos como antes de ese error.
      // Si además empeoraste la posición, cuenta como error o error grave (igual que Chess.com).
      if (c && c !== 'forced' && drop >= 10 && prevErr && wb >= 60 && wa >= wp(sgn * A.cps[i - 1]) - 5) c = 'miss';
      if (!c) {
        if ((isBest || drop < 3) && wa >= 45 && wb <= 97 && isSacrifice(A, i, color)) c = 'brilliant';
        else if (isBest && A.cps2[i] != null && wb - wp(sgn * A.cps2[i]) >= 15 && wb > 8 && wb <= 92 && !isTrivialOnlyMove(A, i, prevErr)) c = 'great';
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
  const sd = xs => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length); };
  const weights = windows.map(xs => clamp(sd(xs), .5, 12));
  const gameAcc = color => {
    const idx = []; for (let i = 0; i < n; i++) if (A.fens[i].split(' ')[1] === color) idx.push(i);
    if (!idx.length) return 0;
    let ws = 0, wsum = 0; for (const i of idx) { const wgt = weights[i] || 1; ws += accs[i] * wgt; wsum += wgt; }
    const harm = idx.length / idx.reduce((a, i) => a + 1 / Math.max(accs[i], 1), 0);
    return Math.round((ws / wsum + harm) / 2);
  };
  A.accuracy = gameAcc(A.userColor); A.oppAccuracy = gameAcc(A.userColor === 'w' ? 'b' : 'w');
  A.counts = { w: {}, b: {} }; const cats = {};
  A.ucis.forEach((_, i) => {
    const color = A.fens[i].split(' ')[1]; const c = A.cls[i];
    A.counts[color][c] = (A.counts[color][c] || 0) + 1;
    if (color === A.userColor && A.cats[i]) cats[A.cats[i]] = (cats[A.cats[i]] || 0) + 1;
  });
  A.catCounts = cats; A.done = true;
}
function categorize(A, i, color) {
  const sgn = color === 'w' ? 1 : -1;
  const before = sgn * A.cps[i], after = sgn * A.cps[i + 1];
  if (after <= -9000 && before > -9000) return 'mate_allowed';
  if (before >= 9000 && after < 9000) return 'mate_missed';
  const reply = A.best[i + 1];
  if (reply) {
    const g = new Chess(A.fens[i + 1]); const r = g.move(uciObj(reply));
    if (r && r.captured && balanceFor(A.fens[i], color) - balanceFor(g.fen(), color) >= 2) return 'hanging';
  }
  if (A.best[i]) {
    const g2 = new Chess(A.fens[i]); const b = g2.move(uciObj(A.best[i]));
    if (b && (/[+#]/.test(b.san) || (b.captured && (VAL[b.captured] >= 3 || enPriseLoss(parseFen(A.fens[i]), b.to) >= 1)))) return 'missed_tactic';
  }
  if (reply) { const g3 = new Chess(A.fens[i + 1]); const r3 = g3.move(uciObj(reply)); if (r3 && (r3.captured || /[+#]/.test(r3.san))) return 'allowed_tactic'; }
  return 'plan';
}
function clsChip(c) { const k = CLS[c]; return h('span', { class: 'cls-chip', style: { background: k.color } }, k.sym); }
let azBoard = null;
function renderAnalysis(root) {
  const A = AZ.analysis;
  const userName = A.userColor === 'w' ? 'blancas' : 'negras';
  root.append(h('div', { class: 'play-head' },
    h('button', { class: 'icon-btn', 'aria-label': 'Volver', onclick: () => { AZ.running = null; AZ.line = null; AZ.view = AZ.back || (AZ.list.length ? 'list' : 'home'); AZ.back = null; renderAnalyze(); } }, icon('i-close')),
    h('div', { class: 't' }, h('div', { class: 'k' }, `Tú con ${userName}${A.date ? ', ' + A.date : ''}`), h('h2', null, `vs ${A.opp || 'Rival'}`))));
  if (A.error) { root.append(h('div', { class: 'notice bad' }, A.error)); return; }
  if (!A.done) {
    renderLive(root, A);
    return;
  }
  const grid = h('div', { class: 'az-grid' });
  const left = h('div', { class: 'az-left' });
  const right = h('div', { class: 'az-right' });
  grid.append(left, azCoachBox(), right); root.append(grid);

  // izquierda: tablero y navegación; Karen comenta debajo (en pantallas anchas, junto al tablero)
  // barra de evaluación a la izquierda del tablero (las blancas del lado de las blancas)
  const host = h('div', { class: 'az-board' }), bh = h('div', { class: 'az-bh' });
  AZ.evalEl = h('div', { class: 'evalbar' + (A.userColor === 'b' ? ' flip' : ''), role: 'img', 'aria-label': 'Evaluación' }, h('div', { class: 'fill' }), h('span', { class: 'lbl' }));
  host.append(AZ.evalEl, bh);
  // franjas de jugadores (como en Chess.com): arriba tu rival, abajo tú, con lo que cada quien ha capturado
  const oc = A.userColor === 'w' ? 'b' : 'w';
  AZ.strips = { [oc]: azStrip(A.opp || 'Rival', A.oppRating, oc), [A.userColor]: azStrip((S.profile && S.profile.name) || 'Tú', null, A.userColor, true) };
  left.append(AZ.strips[oc], host, AZ.strips[A.userColor]);
  azBoard = new Board(bh); azBoard.flip(A.userColor);
  azBoard.onMove = (f, t, pr, dr) => azVarMove(f, t, pr, dr); AZ.var = null; azBoard.noKeys = true; // las flechas del teclado recorren la partida
  azStop();
  AZ.playBtn = h('button', { class: 'btn play', 'aria-label': 'Reproducir la partida', title: 'Reproducir (espacio)', onclick: () => azTogglePlay() }, icon('i-play'));
  left.append(h('div', { class: 'navrow' },
    h('button', { class: 'btn', 'aria-label': 'Inicio', title: 'Inicio', onclick: () => goto(0) }, icon('i-first')),
    h('button', { class: 'btn', 'aria-label': 'Jugada anterior', title: 'Anterior (←)', onclick: () => goto(AZ.idx - 1) }, icon('i-prev')),
    AZ.playBtn,
    h('button', { class: 'btn', 'aria-label': 'Jugada siguiente', title: 'Siguiente (→)', onclick: () => goto(AZ.idx + 1) }, icon('i-next')),
    h('button', { class: 'btn', 'aria-label': 'Final', title: 'Final', onclick: () => goto(A.ucis.length) }, icon('i-last'))),
    AZ.varEl = h('div', { class: 'az-var', hidden: true, 'aria-live': 'polite' }),
    h('p', { class: 'az-var-tip muted' }, 'Mueve las piezas en el tablero para probar otras jugadas: Stockfish te dice cómo queda.'));

  // derecha: resumen
  if (A.opening) right.append(h('div', { class: 'opening' }, h('span', { class: 'section-title' }, 'Apertura'), h('div', null, A.opening)));
  right.append(h('div', { class: 'acc-row' },
    h('div', { class: 'card' }, h('div', { class: 'muted', style: { fontSize: '13px' } }, 'Tu precisión'), h('div', { class: 'v' }, A.accuracy + '%')),
    h('div', { class: 'card' }, h('div', { class: 'muted', style: { fontSize: '13px' } }, `Precisión de ${A.opp || 'tu rival'}`), h('div', { class: 'v' }, A.oppAccuracy + '%'))));
  const me = A.counts[A.userColor] || {}, op = A.counts[A.userColor === 'w' ? 'b' : 'w'] || {};
  const tbl = h('div', { class: 'card cls-table', role: 'table', 'aria-label': 'Resumen de la revisión' },
    h('div', { class: 'cls-row head', role: 'row' }, h('span', null, ''), h('span', null, 'Tú'), h('span', null, 'Rival')));
  for (const c of CLS_ORDER) {
    tbl.append(h('div', { class: 'cls-row', role: 'row' },
      h('span', { class: 'cls-name' }, clsChip(c), CLS[c].name),
      h('span', { class: 'mono' + (me[c] ? '' : ' zero'), style: me[c] ? { color: CLS[c].color } : null }, String(me[c] || 0)),
      h('span', { class: 'mono' + (op[c] ? '' : ' zero') }, String(op[c] || 0))));
  }
  right.append(h('p', { class: 'section-title', style: { marginTop: '18px' } }, 'Resumen de la revisión'), tbl);
  right.append(h('p', { class: 'section-title', style: { marginTop: '18px' } }, 'Ventaja durante la partida'), evalGraph(A));

  // momentos
  const mine = i => A.fens[i].split(' ')[1] === A.userColor;
  const shines = A.ucis.map((u, i) => i).filter(i => mine(i) && SHINE.has(A.cls[i]));
  const errs = A.ucis.map((u, i) => i).filter(i => mine(i) && TRAIN.has(A.cls[i]));
  const moment = i => {
    const c = A.cls[i];
    return h('button', { class: 'moment', 'data-i': i, onclick: () => { goto(i, !SHINE.has(c)); if (window.innerWidth < 960) azBoard.wrap.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }); } },
      h('span', { class: 'sym', style: { background: CLS[c].color } }, CLS[c].sym),
      h('span', { class: 't1' }, `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '…'} ${es(A.sans[i])} · ${CLS[c].name}`),
      h('span', { class: 't2' }, SHINE.has(c) ? (c === 'brilliant' ? 'Sacrificaste material y era de las mejores jugadas.' : 'Era la única jugada buena en esa posición.') : `${reasonOf(A, i)}Mejor: ${es(sanOf(A.fens[i], A.best[i]))}`));
  };
  const mbox = h('div', { class: 'stack', id: 'az-moments' });
  if (shines.length) { mbox.append(h('p', { class: 'section-title', style: { margin: '12px 0 0' } }, `Tus mejores jugadas (${shines.length})`)); shines.forEach(i => mbox.append(moment(i))); }
  mbox.append(h('p', { class: 'section-title', style: { margin: '12px 0 0' } }, `Tus errores (${errs.length})`));
  if (!errs.length) mbox.append(h('div', { class: 'notice good' }, 'Sin errores en esta partida. Revisa las imprecisiones en la lista de jugadas.'));
  errs.forEach(i => mbox.append(moment(i)));
  right.append(mbox);
  if (A.id === 'sample' && errs.length) right.append(h('div', { class: 'notice', style: { marginTop: '12px' } }, 'Con tus partidas reales, cada uno de estos errores se convierte en un puzzle en "Tu entrenamiento".'));
  const pend = S.mine.filter(m => m.gameId === A.id && !m.mastered);
  if (pend.length) right.append(h('div', { class: 'row', style: { marginTop: '12px' } },
    h('button', { class: 'btn brass', onclick: () => startMine(shuffle(pend).slice(0, 5)) }, `Entrenar estos errores (${pend.length})`),
    h('span', { class: 'muted', style: { fontSize: '14px' } }, 'También quedan en "Tu entrenamiento".')));

  // jugadas
  const ml = h('div', { class: 'card movelist', id: 'az-moves' });
  A.sans.forEach((s, i) => {
    if (i % 2 === 0) ml.append(h('span', { class: 'mn' }, (Math.floor(i / 2) + 1) + '.'));
    const c = A.cls[i]; const mark = MARKED.has(c);
    ml.append(h('button', { 'data-i': i + 1, style: mark ? { color: CLS[c].color } : null, title: CLS[c].name, onclick: () => goto(i + 1) }, es(s) + (mark ? CLS[c].sym : '')));
  });
  right.append(h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Jugadas'), ml,
    h('p', { class: 'credits' }, `Analizado con ${engine.name || 'Stockfish'} a profundidad ${A.depth}. Categorías al estilo Chess.com; la precisión usa la fórmula de Lichess. Aperturas: base abierta de Lichess.`));
  // Karen empieza por tu primer error (con un resumen) o, si no hubo, por el resumen de la partida
  const first = errs[0] != null ? errs[0] : null;
  if (first != null) {
    const n = c => errs.filter(i => A.cls[i] === c).length, bl = n('blunder'), mi = n('mistake'), ms = n('miss');
    AZ.coachIntro = 'Encontré ' + cJoin([bl && `${bl} ${bl > 1 ? 'errores graves' : 'error grave'}`, mi && `${mi} ${mi > 1 ? 'errores' : 'error'}`, ms && `${ms} ${ms > 1 ? 'oportunidades perdidas' : 'oportunidad perdida'}`].filter(Boolean))
      + (A.added ? `; ${A.added > 1 ? 'ya están' : 'ya está'} en tu práctica` : '') + (errs.length > 1 ? '. Empecemos por el primero.' : '. Míralo:');
    A.added = 0;
    goto(first, true);
  } else goto(0);
}
function goto(i, showBefore, auto) {
  const A = AZ.analysis; if (!A || !azBoard) return;
  if (!auto) azStop();
  if (AZ.var) azVarClear();
  azBoard.setInteractive(true); // desde cualquier posición puedes probar otra jugada
  if (AZ.line) AZ.line = null; // detiene una línea que se estaba mostrando
  if (showBefore) {
    // posición antes de la jugada i, con la jugada hecha (roja) y la mejor (verde)
    AZ.idx = i; AZ.before = true;
    azBoard.setPosition(A.fens[i], { last: i > 0 ? [A.ucis[i - 1].slice(0, 2), A.ucis[i - 1].slice(2, 4)] : null });
    azEval(A, i);
    const arr = [{ from: A.ucis[i].slice(0, 2), to: A.ucis[i].slice(2, 4), color: 'var(--bad)' }];
    if (A.best[i] && A.best[i] !== A.ucis[i]) arr.push({ from: A.best[i].slice(0, 2), to: A.best[i].slice(2, 4), color: 'var(--good)' });
    azBoard.arrows(arr);
    azCoach(i, true);
    markCurrent(i + 1, i);
    return;
  }
  i = clamp(i, 0, A.ucis.length);
  const prevIdx = AZ.idx; AZ.idx = i; AZ.before = false;
  const last = i > 0 ? [A.ucis[i - 1].slice(0, 2), A.ucis[i - 1].slice(2, 4)] : null;
  // un paso: se anima la pieza (hacia adelante o de regreso) y suena según la jugada
  let anim = null;
  if (i === prevIdx + 1) anim = [A.ucis[i - 1].slice(0, 2), A.ucis[i - 1].slice(2, 4)];
  else if (i === prevIdx - 1) anim = [A.ucis[i].slice(2, 4), A.ucis[i].slice(0, 2)];
  azBoard.setPosition(A.fens[i], { last, animate: anim });
  azEval(A, i);
  const step = i === prevIdx + 1;
  if (step) { Sound.play(sfxForSan(A.sans[i - 1])); const fx = CLS_SFX[A.cls[i - 1]]; if (fx) Sound.play(fx, fx === 'brilliantFx' || fx === 'greatFx' ? 0.04 : 0.14); }
  else if (i !== prevIdx) Sound.play('move');
  if (i > 0) {
    const c = A.cls[i - 1];
    // un paso hacia adelante: la insignia llega con su animación (la de brillante aparece grande y vuela a su casilla)
    if (step && c !== 'book' && c !== 'forced') azBoard.classFx(A.ucis[i - 1].slice(2, 4), c, CLS[c].sym, CLS[c].color);
    else azBoard.badge(A.ucis[i - 1].slice(2, 4), CLS[c].sym, CLS[c].color, 'cls-' + c);
    if (!SHINE.has(c) && c !== 'best' && c !== 'book' && c !== 'forced' && A.best[i - 1] && A.best[i - 1] !== A.ucis[i - 1]) {
      azBoard.arrows([{ from: A.best[i - 1].slice(0, 2), to: A.best[i - 1].slice(2, 4), color: 'var(--good)' }]);
    }
  }
  azCoach(i - 1, false);
  markCurrent(i, null);
  if (i === A.ucis.length && i > 0) azGameEnd(A, step);
}
// franja de un jugador: inicial, nombre, elo, piezas capturadas y ventaja de material
function azStrip(name, rating, color, me) {
  return h('div', { class: 'az-pl' + (me ? ' me' : '') },
    h('span', { class: 'av ' + color, 'aria-hidden': 'true' }, String(name).trim().charAt(0).toUpperCase() || '?'),
    h('b', null, String(name).slice(0, 30)), rating && /^\d{2,4}$/.test(String(rating)) ? h('span', { class: 'rt' }, '(' + rating + ')') : null,
    h('span', { class: 'cap' }), h('span', { class: 'adv' }));
}
function azStrips(fen) {
  if (!AZ.strips) return;
  const full = { p: 8, n: 2, b: 2, r: 2, q: 1 }, have = { w: {}, b: {} };
  for (const pc of Object.values(parseFen(fen))) have[pc[0]][pc[1]] = (have[pc[0]][pc[1]] || 0) + 1;
  const bal = balanceFor(fen, 'w');
  for (const side of ['w', 'b']) {
    const el = AZ.strips[side]; if (!el || !el.isConnected) continue;
    const opp = side === 'w' ? 'b' : 'w', cap = el.querySelector('.cap'), adv = el.querySelector('.adv');
    cap.textContent = '';
    for (const t of ['q', 'r', 'b', 'n', 'p']) for (let k = Math.max(0, full[t] - (have[opp][t] || 0)); k > 0; k--) cap.append(miniPiece(t, 'az-cap-pc', opp));
    const mine = side === 'w' ? bal : -bal;
    adv.textContent = mine > 0 ? '+' + mine : '';
  }
}
const CLS_SFX = { brilliant: 'brilliantFx', great: 'greatFx', blunder: 'blunderFx', mistake: 'mistakeFx', miss: 'missFx' };
// barra de evaluación: cuánto de la barra es de las blancas (probabilidad de ganar) y el número del lado que va ganando
function azEval(A, i) {
  azStrips(A.fens[i]);
  const el = AZ.evalEl; if (!el || !el.isConnected) return;
  const cp = A.cps[i]; if (cp == null) return;
  const g = new Chess(A.fens[i]); const mated = g.in_checkmate();
  const pct = mated ? (g.turn() === 'w' ? 0 : 100) : clamp(wp(cp), 3, 97);
  el.querySelector('.fill').style.height = pct + '%';
  const mate = Math.abs(cp) >= 9000 && !mated ? Math.max(1, Math.round((10000 - Math.abs(cp)) / 10)) : null;
  const txt = mated ? (g.turn() === 'w' ? '0-1' : '1-0') : mate ? 'M' + mate : (Math.abs(cp) / 100).toFixed(Math.abs(cp) >= 1000 ? 0 : 1);
  const lbl = el.querySelector('.lbl'); lbl.textContent = txt;
  const whiteAhead = mated ? g.turn() === 'b' : cp >= 0;
  el.classList.toggle('w-ahead', whiteAhead);
  el.setAttribute('aria-label', 'Evaluación: ' + (whiteAhead ? 'ventaja blancas ' : 'ventaja negras ') + txt);
}
// final de la partida en el análisis: corona al que ganó, rey caído (mate) o bandera, y tablas
function azGameEnd(A, step) {
  const n = A.ucis.length, g = new Chess(A.fens[n]);
  let winner = null, reason = '';
  if (g.in_checkmate()) { winner = g.turn() === 'w' ? 'b' : 'w'; reason = 'mate'; }
  else if (g.in_stalemate() || g.insufficient_material() || g.in_threefold_repetition()) winner = null;
  else if (A.userResult === 'win') winner = A.userColor;
  else if (A.userResult === 'loss') winner = A.userColor === 'w' ? 'b' : 'w';
  else if (A.userResult !== 'draw') return;
  const mine = A.userColor, won = winner === mine;
  const label = winner ? (reason === 'mate' ? 'Jaque mate. ' : '') + (won ? '¡Ganaste!' : 'Ganó ' + (A.opp || 'tu rival')) : 'Tablas';
  azBoard.gameEnd({ winner, reason, mine, label, quiet: !step });
  if (step && won) setTimeout(() => celebrate(['--brass', '#ffffff', '--c-brill', '--violet'], 70), 450);
}
// reproducir la partida sola (botón ▶ o la barra espaciadora); se detiene con cualquier otro control
function azStop() {
  if (AZ.playT) clearTimeout(AZ.playT); AZ.playT = null; AZ.playing = false;
  if (AZ.playBtn && AZ.playBtn.isConnected) { AZ.playBtn.textContent = ''; AZ.playBtn.append(icon('i-play')); AZ.playBtn.classList.remove('on'); AZ.playBtn.setAttribute('aria-label', 'Reproducir la partida'); }
}
function azTogglePlay() {
  const A = AZ.analysis; if (!A || !A.done || !azBoard) return;
  if (AZ.playing) return azStop();
  AZ.playing = true;
  AZ.playBtn.textContent = ''; AZ.playBtn.append(icon('i-pause')); AZ.playBtn.classList.add('on'); AZ.playBtn.setAttribute('aria-label', 'Pausar');
  if (AZ.idx >= A.ucis.length) goto(0, false, true);
  const tick = () => {
    if (!AZ.playing || AZ.analysis !== A || !azBoard || !azBoard.wrap.isConnected) return azStop();
    if (AZ.idx >= A.ucis.length) return azStop();
    goto(AZ.before ? AZ.idx + 1 : AZ.idx + 1, false, true);
    const c = A.cls[AZ.idx - 1];
    const wait = c === 'brilliant' ? 2500 : c === 'great' ? 1900 : TRAIN.has(c) ? 1700 : c === 'book' ? 650 : 1050;
    if (AZ.idx >= A.ucis.length) { AZ.playT = setTimeout(azStop, 400); return; }
    AZ.playT = setTimeout(tick, reduceMotion ? Math.max(700, wait - 400) : wait);
  };
  AZ.playT = setTimeout(tick, 260);
}
function reasonOf(A, i) {
  if (A.cls[i] === 'miss') return 'No aprovechaste el error de tu rival. ';
  const cat = A.cats[i];
  return cat && cat !== 'plan' ? CAT_ES[cat] + '. ' : '';
}
function markCurrent(posIdx, momentIdx) {
  for (const b of $$('#az-moves button')) b.setAttribute('aria-current', +b.dataset.i === posIdx ? 'true' : 'false');
  for (const b of $$('#az-moments .moment')) b.setAttribute('aria-current', +b.dataset.i === momentIdx ? 'true' : 'false');
  // desplaza solo la lista de jugadas, nunca la página
  const ml = $('#az-moves'), cur = $('#az-moves button[aria-current="true"]');
  if (ml && cur) ml.scrollTop = Math.max(0, cur.offsetTop - ml.clientHeight / 2 + cur.offsetHeight / 2);
  const dot = $('#eg-cursor'); const A = AZ.analysis;
  if (dot && A) { const x = (posIdx / Math.max(1, A.fens.length - 1)) * 1000; dot.setAttribute('x1', x); dot.setAttribute('x2', x); }
}
document.addEventListener('keydown', e => {
  if (currentTab !== 'analyze' || AZ.view !== 'analysis' || !AZ.analysis || !AZ.analysis.done || session) return;
  if (e.target.closest && e.target.closest('input, textarea')) return;
  if (AZ.var) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); azVarStep(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); azVarStep(1); } else if (e.key === 'Escape') { e.preventDefault(); azVarExit(); }
    return;
  }
  if (e.key === ' ' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); azTogglePlay(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); goto(AZ.idx + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goto(AZ.idx - 1); }
  else if (e.key === 'Home') { e.preventDefault(); goto(0); }
  else if (e.key === 'End') { e.preventDefault(); goto(AZ.analysis.ucis.length); }
});
function evalGraph(A) {
  const W = 1000, H = 220, n = A.fens.length;
  const svg = svgEl('svg', { class: 'evalgraph', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Gráfica de ventaja: arriba blancas, abajo negras' });
  const x = i => (i / Math.max(1, n - 1)) * W;
  const y = cp => H - (wp(cp) / 100) * H;
  let d = `M0 ${H / 2}`;
  A.cps.forEach((cp, i) => { d += ` L${x(i)} ${y(cp)}`; });
  d += ` L${W} ${H / 2} Z`;
  svg.append(svgEl('rect', { x: 0, y: 0, width: W, height: H / 2, fill: 'var(--surface-2)' }));
  svg.append(svgEl('path', { d, fill: 'var(--sq-dark)', opacity: '.55' }));
  let line = ''; A.cps.forEach((cp, i) => { line += (i ? ' L' : 'M') + x(i) + ' ' + y(cp); });
  svg.append(svgEl('path', { d: line, fill: 'none', stroke: 'var(--ink)', 'stroke-width': '2.5', 'vector-effect': 'non-scaling-stroke' }));
  svg.append(svgEl('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, stroke: 'var(--muted)', 'stroke-width': '1', 'stroke-dasharray': '4 4', 'vector-effect': 'non-scaling-stroke' }));
  A.ucis.forEach((u, i) => {
    if (A.fens[i].split(' ')[1] !== A.userColor) return;
    const c = A.cls[i];
    if (TRAIN.has(c) || SHINE.has(c)) svg.append(svgEl('line', { x1: x(i + 1), x2: x(i + 1), y1: 0, y2: H, stroke: CLS[c].color, 'stroke-width': '2', opacity: '.85', 'vector-effect': 'non-scaling-stroke' }));
  });
  // puntos de color en las jugadas importantes (de los dos jugadores), como en Chess.com
  const dots = svgEl('g', { class: 'eg-dots' });
  A.ucis.forEach((u, i) => {
    const c = A.cls[i]; if (!(TRAIN.has(c) || SHINE.has(c))) return;
    dots.append(svgEl('ellipse', { cx: x(i + 1), cy: y(A.cps[i + 1]), rx: 7, ry: 7, fill: CLS[c].color, stroke: 'var(--surface)', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
  });
  svg.append(dots);
  svg.append(svgEl('line', { id: 'eg-cursor', x1: 0, x2: 0, y1: 0, y2: H, stroke: 'var(--brass)', 'stroke-width': '3', 'vector-effect': 'non-scaling-stroke' }));
  svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(); goto(Math.round(((e.clientX - r.left) / r.width) * (n - 1))); });
  return svg;
}

// ---------------------------------------------------------------- progreso
function renderProgress() {
  renderChips();
  const root = $('#view-progress'); root.textContent = '';
  root.append(h('h2', { style: { fontSize: '28px', fontWeight: 800, marginBottom: '14px' } }, 'Tu progreso'), accountCard());
  {
    const k = rankShown(), rp = rankProgress();
    root.append(h('div', { class: 'card rank-card' },
      h('div', { class: 'piece' }, miniPiece(RANKS[k].p, 'big-pc')),
      h('div', { style: { minWidth: 0 } },
        h('div', { class: 'section-title', style: { margin: 0 } }, 'Tu rango'),
        h('h3', null, RANKS[k].name),
        h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: rp.pct + '%' } })),
        h('div', { class: 'muted', style: { fontSize: '14px', marginTop: '6px' } }, rp.next ? `Para ascender a ${rp.next.name}:` : 'Llegaste al rango más alto.')),
      rp.next ? h('ul', { class: 'req-list' }, rp.items.map(x => h('li', { class: x.ok ? 'ok' : '' },
        h('span', { class: 'req-mark', 'aria-hidden': 'true' }, x.ok ? '✓' : ''), h('span', null, x.label), h('span', { class: 'mono req-have' }, x.have)))) : null,
      h('div', { class: 'rank-foot' }, ladder(k), h('span', { class: 'muted' }, 'Tu rango nunca baja. Rey pide 1500 de rating y todos los niveles con 3 estrellas.'))));
  }
  root.append(schoolProgressCard());
  root.append(h('div', { class: 'kpi' },
    h('div', { class: 'card' }, h('div', { class: 'v' }, String(Math.round(S.rating))), h('div', { class: 'l' }, 'Rating táctico estimado')),
    h('div', { class: 'card' }, h('div', { class: 'v' }, String(S.solved)), h('div', { class: 'l' }, 'Puzzles resueltos')),
    h('div', { class: 'card' }, h('div', { class: 'v', style: { display: 'flex', alignItems: 'center', gap: '4px' } }, icon('i-flame'), String(streakDays())), h('div', { class: 'l' }, 'Días seguidos'))));
  $('.kpi svg', root) && Object.assign($('.kpi svg', root).style, { width: '22px', height: '22px', color: 'var(--w-mate2)' });
  // modo infinito
  {
    const I = S.inf;
    root.append(h('div', { class: 'card inf-prog' }, infinitySvg('inf-svg'),
      h('div', { style: { minWidth: 0 } },
        h('div', { class: 'section-title', style: { margin: 0 } }, 'Modo infinito'),
        I.runs ? h('div', null, h('strong', null, `Récord: ${I.best} puzzle${I.best === 1 ? '' : 's'}`), I.best ? ` (nivel ${I.bestLv})` : '')
          : h('div', null, 'Todavía no lo juegas.'),
        I.runs ? h('div', { class: 'muted', style: { fontSize: '14px' } }, `Mejor racha: ${I.bestRun}. ${I.runs} partida${I.runs === 1 ? '' : 's'}, ${I.total} resueltos.`) : null),
      schoolGated() ? null : h('button', { class: 'btn small', onclick: () => startInfinite() }, 'Jugar')));
  }

  // evolución
  const hist = S.ratingHist.slice(-60);
  const card = h('div', { class: 'card', style: { marginTop: '12px' } }, h('div', { class: 'section-title' }, 'Evolución del rating táctico'));
  if (hist.length >= 2) card.append(sparkline(hist.map(x => x[1])));
  else card.append(h('div', { class: 'muted' }, 'Termina un par de niveles y aquí verás tu curva.'));
  card.append(h('div', { class: 'muted', style: { fontSize: '13px', marginTop: '6px' } }, 'Se calcula como en el ajedrez: sube más al resolver puzzles difíciles. Es una estimación de tu fuerza en táctica, no tu elo oficial.'));
  root.append(card);

  // temas
  const themes = Object.entries(S.themeStats).filter(([, v]) => v[1] > 0);
  root.append(h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Precisión por tema'));
  if (!themes.length) root.append(h('div', { class: 'notice' }, 'Todavía no hay datos. Juega algunos niveles.'));
  else {
    const weakest = themes.filter(([, v]) => v[1] >= 5).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0];
    const box = h('div', { class: 'card bars' });
    for (const [t, v] of themes.sort((a, b) => b[1][1] - a[1][1])) {
      const pct = Math.round(100 * v[0] / v[1]);
      box.append(h('div', { class: 'bar-row' }, h('span', null, THEME_ES[t] || t),
        h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: pct + '%', background: pct >= 75 ? 'var(--good)' : pct >= 50 ? 'var(--warn)' : 'var(--bad)' } })),
        h('span', { class: 'pct' }, pct + '% · ' + v[1])));
    }
    root.append(box);
    if (weakest) {
      const wk = { defense: 'defense', mateIn1: 'mate1', hangingPiece: 'hanging', fork: 'fork', mateIn2: 'mate2', pin: 'pin', skewer: 'pin', discoveredAttack: 'discovered' }[weakest[0]];
      root.append(h('div', { class: 'card weak', style: { marginTop: '10px' } },
        h('strong', null, `Tu punto débil: ${THEME_ES[weakest[0]]}`),
        h('div', { class: 'muted', style: { fontSize: '15px', margin: '4px 0 10px' } }, `Aciertas ${Math.round(100 * weakest[1][0] / weakest[1][1])}% de estos puzzles. Repasa la lección de ese mundo y repite sus niveles.`),
        wk && WORLDS.includes(wk) ? h('button', { class: 'btn small', onclick: () => { S.lessonsOpen[wk] = true; save(); setTab('map'); setTimeout(() => { const el = $('#world-' + wk); if (el) el.scrollIntoView({ block: 'start' }); }, 80); } }, 'Ir a ese mundo') : null));
    }
  }

  // partidas
  root.append(h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Lo que dicen tus partidas'));
  const games = S.games.filter(g => g.done && g.id !== 'sample');
  if (!games.length) root.append(h('div', { class: 'notice' }, 'Analiza tus partidas para ver qué tipo de error te cuesta más puntos.'));
  else {
    const tot = {}; let n = 0;
    for (const g of games) for (const [k, v] of Object.entries(g.catCounts || {})) { tot[k] = (tot[k] || 0) + v; n += v; }
    const avg = Math.round(games.reduce((a, g) => a + g.accuracy, 0) / games.length);
    const box = h('div', { class: 'card bars' }, h('div', { class: 'muted', style: { fontSize: '14px' } }, `${games.length} partida${games.length > 1 ? 's' : ''} · precisión media ${avg}% · ${n} errores graves o normales`));
    for (const [k, v] of Object.entries(tot).sort((a, b) => b[1] - a[1])) {
      const pct = Math.round(100 * v / n);
      box.append(h('div', { class: 'bar-row' }, h('span', null, CAT_ES[k]), h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: pct + '%', background: 'var(--bad)' } })), h('span', { class: 'pct' }, v + '')));
    }
    root.append(box);
    const top = Object.entries(tot).sort((a, b) => b[1] - a[1])[0];
    if (top) {
      const advice = {
        hanging: 'Antes de soltar la pieza, revisa: ¿qué queda sin defensa después de mi jugada? Juega el mundo "Piezas colgadas" para entrenar el ojo.',
        mate_allowed: 'Antes de mover, mira todos los jaques que tendría tu rival. Los mundos de mate te enseñan a verlos desde el otro lado.',
        mate_missed: 'Revisa siempre tus jaques primero, aunque parezcan raros. Practica "Mate en 1" y "Mate en 2".',
        missed_tactic: 'Tu rival te dejó oportunidades. Haz el chequeo: jaques, capturas y amenazas. Las horquillas y clavadas son las más comunes.',
        allowed_tactic: 'Antes de mover, ponte en el lugar de tu rival: ¿qué jaques y capturas tendría después de mi jugada? Los mundos de horquillas y clavadas entrenan ese ojo.',
        plan: 'Tus errores son más de plan que de táctica: juega partidas más lentas (15+10) y revisa tus aperturas.',
      }[top[0]];
      root.append(h('div', { class: 'card weak', style: { marginTop: '10px' } }, h('strong', null, 'Recomendación'), h('div', { style: { fontSize: '15px', marginTop: '4px' } }, advice)));
    }
  }

  progressExtras(root);
  // reinicio
  const resetBox = h('div', { class: 'confirm', style: { marginTop: '26px' } });
  const askReset = () => {
    resetBox.textContent = '';
    resetBox.append(h('span', { style: { fontWeight: 700 } }, '¿Borrar todo tu progreso?'),
      h('button', { class: 'btn small', style: { borderColor: 'var(--bad)', color: 'var(--bad)' }, onclick: () => { const keep = { profile: S.profile, account: S.account, owner: S.owner, settings: S.settings, epoch: (S.epoch || 0) + 1 }; S = Object.assign(defaultState(), keep); save(); mapScrolled = false; renderProgress(); toast('Progreso reiniciado.'); } }, 'Sí, borrar'),
      h('button', { class: 'btn small', onclick: () => { resetBox.textContent = ''; resetBox.append(resetBtn); } }, 'Cancelar'));
  };
  const resetBtn = h('button', { class: 'btn small', onclick: askReset }, 'Reiniciar progreso');
  resetBox.append(resetBtn);
  root.append(resetBox);
  root.append(h('p', { class: 'credits' },
    'Hecho por Jorge Luis Pizano Saucedo. Karen, la mascota, fue ilustrada por Karen. ',
    `Versión ${APP_VERSION}. `, cloud ? 'Tu progreso se guarda en tu cuenta. ' : 'Tu progreso se guarda en este navegador. ',
    'Puzzles generados con Stockfish a partir de partidas simuladas. Motor: ', h('a', { href: 'https://github.com/nmrugg/stockfish.js', target: '_blank', rel: 'noopener noreferrer' }, 'Stockfish.js'), ' (GPLv3). ',
    'Reglas: ', h('a', { href: 'https://github.com/jhlywa/chess.js', target: '_blank', rel: 'noopener noreferrer' }, 'chess.js'), ' (BSD). ',
    'Piezas: Cburnett vía cm-chessboard (CC BY-SA 3.0).'));
}
function sparkline(vals) {
  const W = 600, H = 120, pad = 8;
  const lo = Math.min(...vals) - 10, hi = Math.max(...vals) + 10;
  const x = i => pad + (i / (vals.length - 1)) * (W - 2 * pad), y = v => H - pad - ((v - lo) / (hi - lo)) * (H - 2 * pad);
  const svg = svgEl('svg', { class: 'spark', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `Rating de ${vals[0]} a ${vals[vals.length - 1]}` });
  for (let k = 1; k < 4; k++) svg.append(svgEl('line', { x1: 0, x2: W, y1: (H / 4) * k, y2: (H / 4) * k, stroke: 'var(--line)', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' }));
  let d = ''; vals.forEach((v, i) => { d += (i ? ' L' : 'M') + x(i) + ' ' + y(v); });
  svg.append(svgEl('path', { d: d + ` L${x(vals.length - 1)} ${H} L${x(0)} ${H} Z`, fill: 'var(--brass)', opacity: '.15' }));
  svg.append(svgEl('path', { d, fill: 'none', stroke: 'var(--brass)', 'stroke-width': '2.5', 'vector-effect': 'non-scaling-stroke' }));
  svg.append(svgEl('circle', { cx: x(vals.length - 1), cy: y(vals[vals.length - 1]), r: '5', fill: 'var(--brass)' }));
  const wrap = h('div', { style: { position: 'relative' } }, svg,
    h('div', { class: 'mono', style: { display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--muted)' } }, h('span', null, String(vals[0])), h('span', null, 'ahora: ' + vals[vals.length - 1])));
  return wrap;
}

// ---------------------------------------------------------------- cuenta, bienvenida y tutorial
// Cuentas reales con Firebase (Google o correo) cuando el sitio tiene configuración en firebase-config.js.
// Sin configuración, el perfil y el progreso viven en este navegador.
const FB_VER = '10.14.1';
const Auth = {
  fb: null, user: null, loading: null, listening: false,
  available() { const c = window.FIREBASE_CONFIG; return !!(c && c.apiKey && c.projectId); },
  load() {
    if (!this.loading) {
      this.loading = (async () => {
        for (const m of ['app', 'auth', 'firestore']) await loadScript(`vendor/firebase/firebase-${m}-compat.js`); // v${FB_VER}, servido desde el sitio
        const fb = window.firebase; if (!fb.apps.length) fb.initializeApp(window.FIREBASE_CONFIG);
        fb.auth().languageCode = 'es';
        this.fb = fb; return fb;
      })();
      this.loading.catch(() => { this.loading = null; });
    }
    return this.loading;
  },
};
function loadScript(src) {
  return new Promise((res, rej) => {
    const abs = new URL(src, location.href).href;
    if ([...document.scripts].some(x => x.src === abs)) return res();
    const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = () => rej(new Error('No se pudo cargar ' + src));
    document.head.append(el);
  });
}
const AUTH_ERR = {
  'auth/invalid-email': 'Ese correo no es válido.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Entra con tu contraseña.',
  'auth/weak-password': 'Esa contraseña es muy débil. Usa al menos 8 caracteres.',
  'auth/password-does-not-meet-requirements': 'Esa contraseña no cumple los requisitos. Usa al menos 8 caracteres con letras y números.',
  'auth/popup-closed-by-user': 'Cerraste la ventana de Google antes de terminar.',
  'auth/cancelled-popup-request': 'Cerraste la ventana de Google antes de terminar.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet e intenta de nuevo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/unauthorized-domain': 'Este sitio no está autorizado en Firebase. Agrégalo en Authentication → Configuración → Dominios autorizados.',
  'auth/operation-not-allowed': 'Ese método de acceso no está activado en Firebase.',
};
const authMsg = e => AUTH_ERR[e && e.code] || 'No se pudo entrar. Intenta de nuevo.';
function refreshAll() {
  renderChips();
  if (session) return;
  if (LS) return;
  if (PL || DU) return;
  if (currentTab === 'map') renderMap(false); else if (currentTab === 'progress') renderProgress(); else if (currentTab === 'school') renderSchool(); else if (currentTab === 'arena') renderArena(); else if (AZ.view === 'home') renderAnalyze();
}
function fbRef(uid) {
  const doc = Auth.fb.firestore().collection('users').doc(uid);
  return { set: o => doc.set(o), get: async () => { const x = await doc.get(); return { exists: x.exists, data: () => x.data() }; } };
}
function attachAuthListener(fb) {
  if (Auth.listening) return; Auth.listening = true;
  fb.auth().onAuthStateChanged(u => { onFbUser(u); });
  fb.auth().getRedirectResult().catch(e => { if (e && e.code) gate('welcome', { err: authMsg(e) }); });
}
async function onFbUser(user) {
  if (!user) {
    const had = Auth.user || (S.account && S.account.provider === 'firebase' && S.owner);
    Auth.user = null; if (cloud && cloud.kind === 'firebase') cloud = null;
    if (had && S.owner) gate('welcome', { info: 'Tu sesión terminó. Vuelve a entrar para seguir guardando tu progreso en tu cuenta.' });
    return;
  }
  if (Auth.user && Auth.user.uid === user.uid && cloud) return;
  Auth.user = user;
  const ref = fbRef(user.uid);
  let d = null;
  try { const x = await ref.get(); d = x.exists ? x.data() : null; }
  catch (e) { toast('No se pudo leer tu cuenta. Por ahora tu progreso se guarda en este navegador.'); return; }
  if (d && d.state) {
    // La cuenta ya tenía progreso: si este navegador ya era de esta cuenta, se unen las dos copias y gana la que tiene más avance;
    // si no, manda la nube.
    const remote = normalizeState(safeParse(d.state)); remote.savedAt = d.savedAt || remote.savedAt || 0;
    S = S.owner === user.uid ? mergeStates(S, remote) : remote;
    if (!session) S.run = null;
  } else if (S.owner && S.owner !== user.uid) {
    S = defaultState(); // progreso de otra cuenta en este navegador: no se mezcla
  } // cuenta nueva: se queda con el progreso de invitado de este navegador
  S.owner = user.uid;
  S.account = { provider: 'firebase', email: user.email || '', name: user.displayName || '', photo: user.photoURL || '' };
  cloud = { ref, busy: false, pending: false, kind: 'firebase' };
  save();
  loadPlus(user.uid);
  if (!S.profile) return gate('profile');
  if (document.body.classList.contains('gated')) closeGate();
  refreshAll();
  if (!S.profile.tutorialDone) setTimeout(startTour, 350);
}
async function signInGoogle() {
  gate(gateState.step, { busy: 'google' });
  try {
    const fb = await Auth.load(); attachAuthListener(fb);
    const provider = new fb.auth.GoogleAuthProvider();
    try { await fb.auth().signInWithPopup(provider); }
    catch (e) {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { await fb.auth().signInWithRedirect(provider); return; }
      throw e;
    }
  } catch (e) { gate(gateState.step, { err: e && e.code ? authMsg(e) : 'No se pudo conectar con el servicio de cuentas. Revisa tu internet.' }); }
}
async function signInEmail(email, pass) {
  if (!email || !pass) return gate('email', { email, err: 'Escribe tu correo y tu contraseña.' });
  if (gateState.mode === 'signup' && pass.length < 8) return gate('email', { email, err: 'La contraseña necesita al menos 8 caracteres.' });
  gate('email', { email, busy: true });
  try {
    const fb = await Auth.load(); attachAuthListener(fb);
    if (gateState.mode === 'signup') await fb.auth().createUserWithEmailAndPassword(email, pass);
    else await fb.auth().signInWithEmailAndPassword(email, pass);
  } catch (e) { gate('email', { email, err: e && e.code ? authMsg(e) : 'No se pudo conectar con el servicio de cuentas. Revisa tu internet.' }); }
}
async function resetPassword(email) {
  if (!email) return gate('email', { err: 'Escribe tu correo arriba y vuelve a tocar "Olvidé mi contraseña".' });
  try { const fb = await Auth.load(); await fb.auth().sendPasswordResetEmail(email); gate('email', { email, info: `Si hay una cuenta con ${email}, te llegará un correo para cambiar tu contraseña.` }); }
  catch (e) { gate('email', { email, err: authMsg(e) }); }
}
// ---------- perfiles de este navegador: varias personas pueden usar la misma computadora.
// Al cerrar sesión, el progreso se guarda aparte y el perfil aparece en la pantalla de inicio para volver a entrar.
const PKEY = 'peonarey.profiles', pslot = id => 'peonarey.p.' + id;
const Profiles = {
  list() {
    try { const l = safeParse(localStorage.getItem(PKEY) || '[]'); return Array.isArray(l) ? l.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string') : []; }
    catch (e) { return []; }
  },
  saveList(l) { try { localStorage.setItem(PKEY, JSON.stringify(l)); } catch (e) { /* sin almacenamiento */ } },
  logout(wipe) {
    if (S.profile) {
      const id = S.profile.id || (S.profile.id = Math.random().toString(36).slice(2, 10));
      const l = this.list().filter(p => p.id !== id);
      try {
        if (wipe) localStorage.removeItem(pslot(id));
        else {
          localStorage.setItem(pslot(id), JSON.stringify(S));
          l.unshift({ id, name: S.profile.name || 'Jugador', photo: S.profile.photo || '', rating: Math.round(S.rating), rank: rankShown(), at: Date.now() });
        }
      } catch (e) { toast('No hay espacio en este navegador para guardar tu perfil. No se cerró la sesión.'); return; }
      this.saveList(l.slice(0, 8));
    }
    if (session) { session = null; if (board) { board.setInteractive(false); board.setPick(null); } }
    if (LS) schClose(true);
    S = defaultState(); localSave(); mapScrolled = false; Mascot.hide(true); Music.update();
    gate('welcome', { info: wipe ? 'Cerraste sesión y se borraron tus datos de este navegador.' : 'Cerraste sesión. Tu perfil quedó guardado en este navegador.' });
  },
  enter(id) {
    let st = null;
    try { const raw = localStorage.getItem(pslot(id)); if (raw) st = normalizeState(safeParse(raw)); } catch (e) { /* dañado */ }
    if (!st || !st.profile) { this.remove(id); gate('welcome', { err: 'Ese perfil ya no está en este navegador.' }); return; }
    S = st; S.profile.id = id; localSave(); mapScrolled = false;
    closeGate(); setTab('map'); renderChips(); toast(`¡Hola de nuevo, ${S.profile.name}!`);
  },
  remove(id) { try { localStorage.removeItem(pslot(id)); } catch (e) { /* nada */ } this.saveList(this.list().filter(p => p.id !== id)); },
};
function askLogout() {
  for (const old of $$('.modal')) old.remove();
  const signed = S.account && S.account.provider === 'firebase' && !!Auth.user;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  let armed = false;
  const wipeBtn = signed ? null : h('button', { class: 'btn danger-btn', onclick: () => {
    if (!armed) { armed = true; wipeBtn.textContent = 'Sí, borrar mis datos de aquí'; return; }
    close(); Profiles.logout(true);
  } }, 'Salir y borrar mis datos');
  const ov = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lo-t', onclick: e => { if (e.target === ov) close(); } },
    h('div', { class: 'modal-card' },
      h('h2', { id: 'lo-t' }, '¿Cerrar sesión?'),
      h('p', { class: 'muted' }, signed
        ? 'Tu progreso está guardado en tu cuenta. Para volver, entra otra vez con Google o con tu correo.'
        : 'Tu perfil y tu progreso se quedan guardados en este navegador; para volver, elígelo en la pantalla de inicio. Si esta computadora no es tuya, mejor borra tus datos.'),
      h('div', { class: 'stack' },
        h('button', { class: 'btn primary', onclick: () => { close(); if (signed) logout(); else Profiles.logout(false); } }, 'Cerrar sesión'),
        wipeBtn,
        h('button', { class: 'btn ghost', onclick: close }, 'Cancelar'))));
  document.body.append(ov); document.addEventListener('keydown', onKey);
  setTimeout(() => { const b = $('.modal .btn.primary'); if (b) b.focus(); }, 30);
}
async function logout() {
  try { if (Auth.fb) await Auth.fb.auth().signOut(); } catch (e) { /* sin conexión: se cierra igual en este navegador */ }
  cloud = null; Auth.user = null; S = defaultState(); localSave(); mapScrolled = false;
  PLUS = null; try { localStorage.removeItem(PLUS_KEY); } catch (e) { /* sin almacenamiento */ }
  gate('welcome', { info: 'Cerraste sesión. Tu progreso quedó guardado en tu cuenta.' });
}

// ---------- pantallas de bienvenida, correo y perfil
let gateState = { step: 'welcome', mode: 'login', email: '', busy: false, err: '', info: '', upgrade: false, edit: false };
function gate(step, opts = {}) {
  gateState = Object.assign({}, gateState, { err: '', info: '', busy: false }, opts, { step });
  if (step !== 'profile') { gateState.platform = undefined; gateState.level = undefined; }
  document.body.classList.add('gated');
  if (tour) finishTour(false, true);
  if (LS) schClose(true);
  Mascot.hide(true);
  renderGate();
}
function closeGate() { document.body.classList.remove('gated'); $('#gate').textContent = ''; Object.assign(gateState, { upgrade: false, edit: false, _photo: undefined, _name: undefined, _user: undefined }); }
function gateNotices() {
  const inApp = IN_APP && Auth.available() ? h('div', { class: 'notice warn-in-app', role: 'note' }, h('strong', null, 'Estás en el navegador de Instagram o Facebook. '),
    'Ahí Google no deja iniciar sesión: entra con tu correo, o abre la app en Chrome o Safari (menú ⋯ → Abrir en el navegador).') : null;
  return [inApp, gateState.err ? h('div', { class: 'notice bad', role: 'alert' }, gateState.err) : null, gateState.info ? h('div', { class: 'notice good', role: 'status' }, gateState.info) : null].filter(Boolean);
}
function renderGate() {
  const g = $('#gate'); g.textContent = ''; window.scrollTo(0, 0);
  const G = gateState, box = h('div', { class: 'gate' });
  g.append(box);
  if (G.step === 'welcome') {
    box.append(
      h('div', { class: 'hero-steps', 'aria-hidden': 'true' }, RANKS.map((r, i) => h('div', { class: 'hstep', style: { '--i': i } }, miniPiece(r.p, 'hpc'), h('span', { class: 'hblock' + (i % 2 ? ' dk' : '') })))),
      h('div', null,
        h('div', { class: 'section-title', style: { margin: 0 } }, 'Entrenador de ajedrez gratuito'),
        h('h1', { class: 'gate-title' }, 'De Peón a Rey'),
        h('p', { class: 'gate-lead' }, 'Aprende desde cero con Karen, entrena táctica por niveles y revisa tus partidas con Stockfish. Tus errores se vuelven tus próximos ejercicios.')),
      ...gateNotices());
    const saved = G.upgrade ? [] : Profiles.list();
    if (saved.length) {
      const list = h('div', { class: 'who-list' });
      for (const p of saved) {
        const R = RANKS[p.rank] || RANKS[0];
        const row = h('div', { class: 'who-row' });
        const fill = () => {
          row.textContent = '';
          row.append(
            h('button', { class: 'who-btn', type: 'button', onclick: () => Profiles.enter(p.id) },
              avatarEl('avatar', p.photo || '', p.name), h('span', { class: 'who-txt' }, h('strong', null, p.name), h('small', null, `${R.name}, ${p.rating} de rating`)), icon('i-back', 'who-go')),
            h('button', { class: 'icon-btn who-del', type: 'button', 'aria-label': `Borrar el perfil de ${p.name}`, onclick: () => {
              row.textContent = '';
              row.append(h('div', { class: 'who-confirm' }, h('span', null, `¿Borrar a ${p.name} de este navegador?`),
                h('button', { class: 'btn small danger-btn', onclick: () => { Profiles.remove(p.id); renderGate(); } }, 'Borrar'),
                h('button', { class: 'btn small', onclick: fill }, 'Cancelar')));
            } }, icon('i-close')));
        };
        fill(); list.append(row);
      }
      box.append(h('div', { class: 'stack' }, h('div', { class: 'gate-kicker' }, '¿Quién va a jugar?'), list));
    }
    const acts = h('div', { class: 'stack' });
    if (Auth.available()) {
      acts.append(
        h('button', { class: 'btn primary big', disabled: !!G.busy, onclick: signInGoogle }, G.busy === 'google' ? 'Abriendo Google…' : 'Continuar con Google'),
        h('button', { class: 'btn big', disabled: !!G.busy, onclick: () => gate('email', { mode: 'login' }) }, 'Entrar con correo'));
      if (G.upgrade) acts.append(h('button', { class: 'btn ghost', onclick: () => { closeGate(); refreshAll(); } }, 'Volver'),
        h('p', { class: 'gate-note' }, 'Al crear tu cuenta, el progreso de este navegador pasa a tu cuenta.'));
      else acts.append(h('div', { class: 'or' }, 'o'),
        h('button', { class: 'btn ghost', onclick: () => gate('profile', { guest: true }) }, 'Probar sin cuenta'),
        h('p', { class: 'gate-note' }, 'Sin cuenta, tu progreso se guarda solo en este navegador. Puedes crear tu cuenta después.'));
    } else {
      acts.append(h('button', { class: saved.length ? 'btn big' : 'btn primary big', onclick: () => gate('profile') }, saved.length ? 'Crear perfil nuevo' : 'Empezar'),
        h('p', { class: 'gate-note' }, 'Tu progreso se guarda en este navegador.'));
    }
    box.append(acts);
    return;
  }
  if (G.step === 'email') {
    const isNew = G.mode === 'signup';
    const email = h('input', { type: 'email', id: 'gate-email', autocomplete: 'email', value: G.email || '', required: true, inputmode: 'email' });
    const pass = h('input', { type: 'password', id: 'gate-pass', autocomplete: isNew ? 'new-password' : 'current-password', minlength: isNew ? '8' : '6', required: true });
    box.append(
      h('div', { class: 'gate-head' },
        h('button', { class: 'icon-btn', 'aria-label': 'Volver', onclick: () => gate('welcome') }, icon('i-back')),
        h('div', null, h('div', { class: 'section-title', style: { margin: 0 } }, 'Tu cuenta'), h('h2', null, isNew ? 'Crea tu cuenta' : 'Entra con tu correo'))),
      h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); signInEmail(email.value.trim(), pass.value); } },
        h('label', { class: 'field', for: 'gate-email' }, 'Correo', email),
        h('label', { class: 'field', for: 'gate-pass' }, isNew ? 'Crea una contraseña (mínimo 8 caracteres)' : 'Contraseña', pass),
        ...gateNotices(),
        h('button', { class: 'btn primary big', type: 'submit', disabled: !!G.busy }, G.busy ? (isNew ? 'Creando tu cuenta…' : 'Entrando…') : (isNew ? 'Crear cuenta' : 'Entrar')),
        h('div', { class: 'row', style: { justifyContent: 'space-between' } },
          h('button', { type: 'button', class: 'linkbtn', onclick: () => gate('email', { email: email.value, mode: isNew ? 'login' : 'signup' }) }, isNew ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'),
          isNew ? null : h('button', { type: 'button', class: 'linkbtn', onclick: () => resetPassword(email.value.trim()) }, 'Olvidé mi contraseña'))));
    setTimeout(() => (G.email ? pass : email).focus({ preventScroll: true }), 50);
    return;
  }
  // perfil
  const P = S.profile || {};
  if (G.platform === undefined) G.platform = P.platform || (S.settings.user ? S.settings.platform : 'chesscom');
  if (G.level === undefined) G.level = P.level || null;
  const name = h('input', { type: 'text', id: 'pf-name', autocomplete: 'nickname', maxlength: '24', value: P.name || (S.account && S.account.name ? S.account.name.split(' ')[0] : ''), placeholder: 'Tu nombre o apodo' });
  const user = h('input', { type: 'text', id: 'pf-user', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', value: P.chessUser || S.settings.user || '', placeholder: 'Tu usuario' });
  const plat = h('div', { class: 'seg', role: 'group', 'aria-label': 'Dónde juegas' });
  for (const [k, label] of [['chesscom', 'Chess.com'], ['lichess', 'Lichess'], ['none', 'En ningún lado']]) {
    plat.append(h('button', { type: 'button', 'aria-pressed': G.platform === k ? 'true' : 'false', onclick: () => { G.platform = k; G._name = name.value; G._user = user.value; renderGate(); } }, label));
  }
  if (G._name !== undefined) { name.value = G._name; user.value = G._user; }
  const keep = () => { G._name = name.value; G._user = user.value; };
  const curPhoto = G._photo !== undefined ? G._photo : P.photo !== undefined ? P.photo : ((S.account && S.account.photo) || '');
  const photoField = h('div', { class: 'field' }, h('span', null, 'Tu foto (opcional)'),
    h('div', { class: 'photo-row' }, avatarEl('avatar', curPhoto),
      h('button', { type: 'button', class: 'btn small', onclick: async () => { const d = await pickPhoto(); if (d) { keep(); G._photo = d; renderGate(); } } }, curPhoto ? 'Cambiar foto' : 'Elegir foto'),
      curPhoto ? h('button', { type: 'button', class: 'linkbtn', onclick: () => { keep(); G._photo = ''; renderGate(); } }, 'Quitar') : null));
  const LEVELS = [['new', 'Todavía no sé jugar', 'Karen te enseña desde cero, pieza por pieza'], ['lt600', 'Empezando', 'menos de 600'], ['600', 'Intermedio', '600 a 1000'], ['1000', 'Avanzado', '1000 a 1400'], ['1400', 'Fuerte', 'más de 1400']];
  const lv = h('div', { class: 'choice-grid', role: 'group', 'aria-label': 'Tu nivel' },
    LEVELS.map(([k, t, sub]) => h('button', { type: 'button', class: 'choice' + (k === 'new' ? ' wide' : ''), 'aria-pressed': G.level === k ? 'true' : 'false', onclick: () => { G.level = k; G._name = name.value; G._user = user.value; renderGate(); } }, t, h('small', null, sub))));
  box.append(
    h('div', { class: 'gate-head' },
      G.edit ? h('button', { class: 'icon-btn', 'aria-label': 'Cancelar', onclick: () => { closeGate(); refreshAll(); } }, icon('i-close')) : null,
      h('div', null, h('div', { class: 'section-title', style: { margin: 0 } }, G.edit ? 'Tu perfil' : 'Paso 1 de 2'), h('h2', null, G.edit ? 'Edita tu perfil' : 'Cuéntanos de ti'))),
    h('p', { class: 'muted', style: { margin: 0 } }, 'Con esto ajustamos los puzzles a tu nivel y traemos tus partidas.'),
    h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); saveProfile(name.value.trim(), G.platform, user.value.trim(), G.level); } },
      h('label', { class: 'field', for: 'pf-name' }, '¿Cómo te llamamos?', name),
      photoField,
      h('div', { class: 'field' }, h('span', null, '¿Dónde juegas?'), plat),
      G.platform === 'none' ? null : h('label', { class: 'field', for: 'pf-user' }, `Tu usuario de ${G.platform === 'lichess' ? 'Lichess' : 'Chess.com'} (opcional)`, user),
      h('div', { class: 'field' }, h('span', null, '¿Cuál es tu nivel?'), lv),
      ...gateNotices(),
      h('button', { class: 'btn primary big', type: 'submit' }, G.edit ? 'Guardar' : 'Continuar')));
  if (!name.value) setTimeout(() => name.focus({ preventScroll: true }), 50);
}
function saveProfile(name, platform, chessUser, level) {
  name = (name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
  chessUser = (chessUser || '').trim();
  if (!name) return gate('profile', { err: 'Escribe cómo te llamamos.', platform, level, _name: name, _user: chessUser, edit: gateState.edit });
  if (platform !== 'none' && chessUser && !USER_RE.test(chessUser)) return gate('profile', { err: 'Ese usuario no es válido: solo letras, números, guion y guion bajo.', platform, level, _name: name, _user: chessUser, edit: gateState.edit });
  const isNew = !S.profile;
  S.profile = Object.assign({}, S.profile, { name, platform, chessUser: platform === 'none' ? '' : chessUser, level: level || '600', createdAt: (S.profile && S.profile.createdAt) || Date.now() });
  if (gateState._photo !== undefined) S.profile.photo = gateState._photo;
  if (platform !== 'none' && chessUser) { S.settings.platform = platform; S.settings.user = chessUser; }
  if (isNew && !S.ratingN) {
    S.rating = { new: 600, lt600: 700, '600': 800, '1000': 1000, '1400': 1200 }[S.profile.level] || 800;
    S.rankMax = 0; S.rankRules = 2;
  }
  // quien todavía no sabe jugar empieza por lo básico en la Escuela; los mundos de táctica esperan
  schState().needBasics = S.profile.level === 'new';
  if (!S.account) S.account = { provider: 'local' };
  save();
  const wasEdit = gateState.edit;
  closeGate(); mapScrolled = false;
  if (wasEdit) { refreshAll(); toast('Perfil guardado.'); return; }
  setTab('map');
  if (!S.profile.tutorialDone) setTimeout(startTour, 350);
}

// ---------- tutorial guiado sobre el mapa
let tour = null;
function tourSteps() {
  const name = (S.profile && S.profile.name) || '', N = MASCOT.name, gated = schoolGated();
  return [
    { sel: null, title: name ? `¡Hola, ${name}!` : '¡Hola!', text: `Soy ${N} y voy a acompañarte de peón a rey. Te enseño cómo funciona todo en menos de un minuto.`, mood: 'wave', emote: 'sparkle' },
    { sel: '.plan', title: 'Tu plan de hoy', text: 'Cada día te preparo tres o cuatro tareas cortas según lo que más te ayuda. Complétalas para mantener tu racha y cumplir tu meta de la semana.', mood: 'point', emote: 'sparkle' },
    { sel: '.daily', title: 'Reto diario', text: 'Cinco puzzles al día, los mismos para todos. No gasta vidas y al terminar puedes compartir tu resultado.', mood: 'point', emote: 'sparkle' },
    gated ? null : { sel: '.inf-card', title: 'Modo infinito', text: 'Puzzles sin fin de todos los mundos, cada vez más difíciles. Tienes tres corazones y no gasta tus vidas. ¿Hasta qué nivel llegas?', mood: 'happy', emote: 'sparkle' },
    { sel: '.world-banner', title: 'Mundos', text: 'Cada mundo entrena un tipo de táctica. Toca "Ver lección" para aprender el patrón antes de jugar.', mood: 'think', prop: 'glasses', emote: 'idea' },
    gated
      ? { sel: '.school-cta', title: 'Primero, lo básico', text: 'Los mundos de táctica se abren cuando sepas mover las piezas. Para eso está mi escuela: empezamos desde cero, sin prisa.', mood: 'point', emote: 'exclaim' }
      : { sel: '.node.current', title: 'Niveles', text: 'Cada intento son 5 puzzles. Pasas con 4 puntos y ganas 3 estrellas con 5 de 5 sin pistas. Si repites, te tocan puzzles nuevos. Cada puzzle fallado cuesta una vida, igual que salir a la mitad; se recuperan cada 30 minutos.', mood: 'point', emote: 'exclaim' },
    { sel: '.rank-chip', fixed: true, title: 'Tu rango', text: 'Tu pieza asciende de Peón a Rey juntando rating táctico y mundos completados. Para Rey necesitas 1500 y todos los niveles con 3 estrellas. El rango nunca baja.', mood: 'cheer', prop: 'crown', emote: 'sparkle' },
    { sel: '.tab[data-tab="school"]', fixed: true, title: 'Mi escuela', text: 'Aquí te enseño de todo: desde mover las piezas hasta aperturas, finales y planes, con prácticas contra mí. Cada bloque te da un título.', mood: 'happy', prop: 'glasses', emote: 'idea' },
    { sel: '.tab[data-tab="arena"]', fixed: true, title: 'Juega contra mí', text: 'Partidas completas contra mí en 8 niveles, con o sin reloj: puedes deshacer y pedirme pistas. También hay repertorio, visión de tablero y retos para tus amigos.', mood: 'cheer', emote: 'heart' },
    { sel: '.tab[data-tab="analyze"]', fixed: true, title: 'Analiza tus partidas', text: 'Trae tus partidas de Chess.com o Lichess. Stockfish revisa cada jugada y tus errores se vuelven puzzles en "Tu entrenamiento".', mood: 'think', prop: ['glasses', 'magnifier'] },
    { sel: '.tab[data-tab="progress"]', fixed: true, title: 'Tu progreso', text: `Aquí ves tu rango, tus temas débiles y tu cuenta. También puedes repetir este tutorial. Tocando tu foto, arriba a la derecha, apagas la música o mis consejos y cierras sesión.`, mood: 'happy', emote: 'heart' },
    gated
      ? { sel: '.tab[data-tab="school"]', fixed: true, title: '¡Listo!', text: 'Vamos a tu primera lección: el tablero. Te explico todo y luego practicas. ¡Yo te echo porras!', mood: 'cheer', prop: 'partyhat', emote: 'sparkle', cta: 'Ir a la primera lección' }
      : { sel: '.node.current', title: '¡Listo!', text: 'Empieza por el primer nivel. Cada puzzle que resuelves te acerca al siguiente rango. ¡Yo te echo porras!', mood: 'cheer', prop: 'partyhat', emote: 'sparkle', cta: 'Jugar el primer nivel' },
  ].filter(Boolean);
}
// Mientras el tutorial está abierto la página no se mueve: ni rueda, ni dedo, ni teclado.
let scrollLock = null;
function lockScroll(on) {
  const de = document.documentElement;
  if (on && !scrollLock) {
    const stop = e => { e.preventDefault(); };
    const keys = e => {
      const t = e.target, isBtn = t && t.closest && t.closest('button');
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key) || (e.key === ' ' && !isBtn)) e.preventDefault();
    };
    // Solo el <html>: si también se bloquea <body>, éste se vuelve el contenedor de la barra "sticky"
    // de arriba y la barra se va con el contenido (por eso el tutorial no encontraba el chip de rango).
    scrollLock = { stop, keys, de: de.style.overflow, ob: de.style.overscrollBehavior };
    de.style.overflow = 'hidden'; de.style.overscrollBehavior = 'none';
    window.addEventListener('wheel', stop, { passive: false });
    window.addEventListener('touchmove', stop, { passive: false });
    window.addEventListener('keydown', keys, { passive: false });
  } else if (!on && scrollLock) {
    de.style.overflow = scrollLock.de; de.style.overscrollBehavior = scrollLock.ob;
    window.removeEventListener('wheel', scrollLock.stop); window.removeEventListener('touchmove', scrollLock.stop); window.removeEventListener('keydown', scrollLock.keys);
    scrollLock = null;
  }
}
function startTour() {
  if (tour) finishTour(false, true);
  if (document.body.classList.contains('gated')) return;
  if (session) { session = null; S.run = null; Mascot.clearNote(true); if (board) { board.setInteractive(false); board.setPick(null); } }
  setTab('map'); window.scrollTo(0, 0);
  Mascot.hide(true);
  const ov = h('div', { class: 'tour', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tutorial' });
  const hole = h('div', { class: 'tour-hole none' }), bub = h('div', { class: 'tour-bubble speech first', 'aria-live': 'polite' });
  ov.append(hole); document.body.append(ov, bub);
  lockScroll(true);
  tour = { i: 0, steps: tourSteps(), ov, hole, bub };
  // la mascota sube desde abajo de la pantalla y saluda
  Mascot.layout('tour'); Mascot.el.classList.add('in-tour'); Mascot.pose({ mood: 'idle' });
  requestAnimationFrame(() => requestAnimationFrame(() => { Mascot.show(); setTimeout(() => { if (tour && tour.i === 0) Mascot.pose(tour.steps[0]); }, 520); }));
  tour.onKey = e => {
    if (!tour) return;
    if (e.key === 'Escape') finishTour(false);
    else if (e.key === 'ArrowRight') { e.preventDefault(); tourNext(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); tourGo(tour.i - 1); }
  };
  tour.onResize = () => { Mascot.layout('tour'); placeTour(); };
  document.addEventListener('keydown', tour.onKey); window.addEventListener('resize', tour.onResize);
  tourGo(0);
}
function tourGo(i) {
  if (!tour) return;
  tour.i = clamp(i, 0, tour.steps.length - 1);
  const st0 = tour.steps[tour.i], el = st0.sel ? $(st0.sel) : null;
  // lo señalado queda en la parte de arriba; abajo están la mascota y su globo
  if (el && !st0.fixed) { const r = el.getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.top - Math.max(76, innerHeight * 0.14)); }
  renderTourBubble();
  if (tour.i > 0 || Mascot.shown) Mascot.pose(Object.assign({ at: st0.sel ? $(st0.sel) : null }, st0));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    placeTour();
    // pantallas bajitas: si el globo alcanza lo señalado, se sube un poco la página
    if (!tour || !el || st0.fixed) return;
    const r = el.getBoundingClientRect(), b = tour.bub.getBoundingClientRect(), over = r.bottom + 10 - b.top;
    if (over > 0) { const room = Math.max(0, r.top - 58); if (room > 0) { window.scrollTo(0, window.scrollY + Math.min(over, room)); placeTour(); } }
  }));
  if (tour.i > 0) Sound.play('hint');
}
function renderTourBubble() {
  const { i, steps, bub } = tour, st0 = steps[i], last = i === steps.length - 1;
  const p = h('p');
  bub.textContent = '';
  if (i > 0) bub.classList.remove('first');
  bub.append(
    h('div', { class: 'tour-top' }, h('span', { class: 'm-name' }, MASCOT.name),
      h('div', { class: 'tour-dots', 'aria-hidden': 'true' }, steps.map((_, k) => h('i', { class: k === i ? 'on' : '' })))),
    h('h3', null, st0.title), p,
    h('div', { class: 'tour-actions' },
      last ? h('span') : h('button', { class: 'linkbtn', onclick: () => finishTour(false) }, 'Saltar'),
      h('div', { class: 'row', style: { gap: '8px' } },
        i > 0 ? h('button', { class: 'btn small', onclick: () => tourGo(i - 1) }, 'Atrás') : null,
        h('button', { class: 'btn small primary', id: 'tour-next', onclick: tourNext }, last ? st0.cta || 'Empezar' : i === 0 ? 'Empezar' : 'Siguiente'))));
  p.addEventListener('click', () => Mascot.finishType());
  setTimeout(() => { if (tour && tour.bub === bub && bub.contains(p)) Mascot.type(p, st0.text); }, i === 0 ? 650 : 0);
  setTimeout(() => { const b = $('#tour-next'); if (b) b.focus({ preventScroll: true }); }, 30);
}
function placeTour() {
  if (!tour) return;
  const st0 = tour.steps[tour.i], el = st0.sel ? $(st0.sel) : null, { hole, bub } = tour, pad = 6;
  const g = Mascot.geo || Mascot.layout('tour');
  Object.assign(bub.style, { left: g.left + 'px', bottom: g.bottom + 'px', width: Math.min(360, g.maxW) + 'px' });
  bub.classList.toggle('above', g.above);
  // pantallas chicas: si el globo alcanza lo señalado, baja (sin salirse de la pantalla)
  if (el && !g.above) {
    const r = el.getBoundingClientRect(), b = bub.getBoundingClientRect(), over = r.bottom + 10 - b.top;
    if (over > 0 && r.top < b.top) bub.style.bottom = Math.max(8, g.bottom - over) + 'px';
  }
  if (!el) {
    hole.classList.add('none');
    Object.assign(hole.style, { left: innerWidth / 2 + 'px', top: innerHeight / 2 + 'px', width: '0px', height: '0px' });
    return;
  }
  hole.classList.remove('none');
  const r = el.getBoundingClientRect();
  // el recuadro no se sale de la pantalla (las pestañas de abajo quedan pegadas al borde)
  const top = Math.max(2, r.top - pad), bottom = Math.min(innerHeight - 2, r.bottom + pad), left = Math.max(2, r.left - pad), right = Math.min(innerWidth - 2, r.right + pad);
  Object.assign(hole.style, { left: left + 'px', top: top + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' });
}
function tourNext() { if (!tour) return; if (tour.i >= tour.steps.length - 1) finishTour(true); else tourGo(tour.i + 1); }
function finishTour(play, silent) {
  if (!tour) return;
  document.removeEventListener('keydown', tour.onKey); window.removeEventListener('resize', tour.onResize);
  tour.ov.remove(); tour.bub.remove(); tour = null; lockScroll(false);
  Mascot.hide(!!silent); if (Mascot.el) Mascot.el.classList.remove('in-tour');
  if (S.profile && !S.profile.tutorialDone) { S.profile.tutorialDone = true; save(); }
  if (silent) return;
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  if (play) {
    if (schoolGated()) { const r = schRecommended(); if (r) schOpen(r.l.id); return; }
    const w = worldState().find(x => x.unlocked && x.current >= 0); if (w) startLevel(w.key, w.current);
  }
}

// ---------- foto de perfil: se recorta cuadrada y se guarda pequeña (unos 10 KB) junto con el progreso
function pickPhoto() {
  return new Promise(res => {
    const inp = h('input', { type: 'file', accept: 'image/*', style: { position: 'fixed', left: '-9999px' } });
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; inp.remove();
      if (!f) return res(null);
      try { res(await shrinkPhoto(f)); } catch (e) { toast(e && e.message === 'grande' ? 'Esa imagen pesa más de 15 MB. Prueba con otra.' : 'No pude leer esa imagen. Prueba con una foto JPG o PNG.'); res(null); }
    });
    document.body.append(inp); inp.click();
  });
}
async function shrinkPhoto(file, size = 192) {
  if (!/^image\//.test(file.type || 'image/')) throw new Error('tipo');
  if (file.size > 15e6) throw new Error('grande');
  // se vuelve a dibujar en un canvas: la foto guardada no conserva metadatos (EXIF, ubicación GPS)
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    let d = cv.toDataURL('image/webp', 0.82);
    if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', 0.85);
    return d;
  } finally { URL.revokeObjectURL(url); }
}
// photo: undefined = la del perfil (o la de Google), '' = sin foto
function avatarEl(cls = 'avatar', photo, name) {
  const P = S.profile || {}, A = S.account || {};
  const src = photo !== undefined ? photo : P.photo !== undefined ? P.photo : (A.photo || '');
  const initial = ((name || P.name || A.name || '?').trim().charAt(0) || '?').toUpperCase();
  const el = h('span', { class: cls, 'aria-hidden': 'true' });
  if (src) {
    const im = h('img', { src, alt: '', referrerpolicy: 'no-referrer', decoding: 'async' });
    im.addEventListener('error', () => { im.remove(); el.textContent = initial; });
    el.append(im);
  } else el.textContent = initial;
  return el;
}
async function changePhoto() {
  const d = await pickPhoto(); if (!d) return;
  S.profile = Object.assign({}, S.profile, { photo: d }); save();
  renderProgress(); toast('Foto actualizada.');
}

// ---------- tarjeta de cuenta (en Progreso)
function accountCard() {
  const P = S.profile || {}, A = S.account || {};
  const signed = A.provider === 'firebase' && !!Auth.user;
  const sub = signed ? (A.email || 'Cuenta conectada')
    : A.provider === 'firebase' ? 'Conectando con tu cuenta…'
        : 'Sin cuenta: tu progreso se guarda en este navegador';
  const acts = h('div', { class: 'acc-actions' },
    h('button', { class: 'btn small', onclick: () => gate('profile', { edit: true }) }, 'Editar perfil'),
    h('button', { class: 'btn small', onclick: () => startTour() }, 'Ver tutorial'));
  if (signed) {
    const out = h('button', { class: 'btn small', onclick: () => {
      out.replaceWith(h('span', { class: 'confirm' }, h('span', { style: { fontWeight: 700 } }, '¿Cerrar sesión?'),
        h('button', { class: 'btn small', style: { borderColor: 'var(--bad)', color: 'var(--bad)' }, onclick: logout }, 'Sí, salir'),
        h('button', { class: 'btn small', onclick: () => renderProgress() }, 'Cancelar')));
    } }, 'Cerrar sesión');
    acts.append(out);
  } else {
    if (Auth.available()) acts.append(h('button', { class: 'btn small primary', onclick: () => gate('welcome', { upgrade: true }) }, 'Crear cuenta'));
    acts.append(h('button', { class: 'btn small', onclick: askLogout }, 'Cerrar sesión'));
  }
  return h('div', { class: 'card account' },
    h('button', { class: 'avatar-btn', type: 'button', 'aria-label': 'Cambiar foto de perfil', title: 'Cambiar foto', onclick: changePhoto }, avatarEl(), h('span', { class: 'cam' }, icon('i-camera'))),
    h('div', { class: 'acc-info' }, h('strong', null, P.name || 'Jugador'), h('span', { class: 'muted' }, sub)),
    acts);
}
function initAccount() {
  if (!S.profile) gate('welcome');
  if (Auth.available()) {
    const returning = S.account && S.account.provider === 'firebase';
    setTimeout(() => Auth.load().then(fb => attachAuthListener(fb)).catch(() => {
      if (returning) toast('No se pudo conectar con tu cuenta. Tu progreso se guarda en este navegador.');
    }), returning ? 0 : 1500);
  }
}


// ---------------------------------------------------------------- análisis: probar otras jugadas (variantes)
// Desde cualquier posición del análisis puedes mover las piezas: si sigues la partida, avanza normal; si no, se abre
// una variante con la evaluación de Stockfish en vivo y la flecha de su mejor jugada.
let azVarTok = 0;
function azVarMove(from, to, promo, dragged) {
  const A = AZ.analysis; if (!A || !azBoard) return;
  azStop();
  const V = AZ.var || { base: AZ.idx, before: AZ.before, fens: [azBoard.fen], sans: [], ucis: [], i: 0 };
  const g = new Chess(V.fens[V.i]); const mv = g.move({ from, to, promotion: promo || 'q' }); if (!mv) return;
  const uci = from + to + (mv.promotion || '');
  if (!AZ.var && A.ucis[AZ.idx] === uci && A.fens[AZ.idx] === V.fens[0]) return goto(AZ.idx + 1); // la jugada de la partida
  V.fens = V.fens.slice(0, V.i + 1); V.sans = V.sans.slice(0, V.i); V.ucis = V.ucis.slice(0, V.i);
  V.fens.push(g.fen()); V.sans.push(mv.san); V.ucis.push(uci); V.i++;
  AZ.var = V;
  azBoard.arrows([]);
  azBoard.setPosition(g.fen(), { last: [from, to], animate: dragged ? null : [from, to] }); Sound.play(sfxForSan(mv.san));
  azBoard.setInteractive(true);
  azVarShow(); azVarEval();
}
function azVarStep(d) {
  const V = AZ.var; if (!V) return;
  const ni = V.i + d;
  if (ni <= 0) return azVarExit();
  if (ni >= V.fens.length) return;
  const back = d < 0, u = back ? V.ucis[V.i - 1] : V.ucis[ni - 1];
  V.i = ni;
  azBoard.setPosition(V.fens[ni], { last: [V.ucis[ni - 1].slice(0, 2), V.ucis[ni - 1].slice(2, 4)], animate: back ? [u.slice(2, 4), u.slice(0, 2)] : [u.slice(0, 2), u.slice(2, 4)] });
  Sound.play(back ? 'move' : sfxForSan(V.sans[ni - 1]));
  azBoard.setInteractive(true);
  azVarShow(); azVarEval();
}
function azVarClear() { AZ.var = null; azVarTok++; if (AZ.varEl) { AZ.varEl.hidden = true; AZ.varEl.textContent = ''; } }
function azVarExit() { const V = AZ.var; if (!V) return; azVarClear(); goto(V.base, V.before); }
function azVarBest() {
  const V = AZ.var; if (!V || !V.best) return;
  azVarMove(V.best.slice(0, 2), V.best.slice(2, 4), V.best[4] || null, false);
}
function azVarShow() {
  const V = AZ.var, el = AZ.varEl; if (!V || !el) return;
  el.hidden = false; el.textContent = '';
  const startPly = V.base; // jugada (medio movimiento) desde la que empieza la variante
  const moves = h('div', { class: 'az-var-moves' });
  V.sans.forEach((san, k) => {
    const ply = startPly + k, white = ply % 2 === 0;
    if (white || k === 0) moves.append(h('span', { class: 'mn' }, `${Math.floor(ply / 2) + 1}${white ? '.' : '…'}`));
    moves.append(h('button', { 'aria-current': k + 1 === V.i ? 'true' : 'false', onclick: () => { azVarStep(k + 1 - V.i); } }, es(san)));
  });
  V.evalEl = h('span', { class: 'az-var-ev mono' }, V.evTxt || '…');
  el.append(h('div', { class: 'az-var-top' }, h('strong', null, 'Variante'), V.evalEl), moves,
    h('div', { class: 'az-var-acts' },
      h('button', { class: 'btn small', 'aria-label': 'Jugada anterior de la variante', onclick: () => azVarStep(-1) }, icon('i-prev')),
      h('button', { class: 'btn small', 'aria-label': 'Jugada siguiente de la variante', disabled: V.i >= V.fens.length - 1 ? true : null, onclick: () => azVarStep(1) }, icon('i-next')),
      h('button', { class: 'btn small', id: 'az-var-best', disabled: V.best ? null : true, onclick: () => azVarBest() }, 'Jugar la mejor'),
      h('button', { class: 'btn small primary', onclick: () => azVarExit() }, 'Volver a la partida')));
}
async function azVarEval() {
  const V = AZ.var; if (!V) return;
  const tok = ++azVarTok, fen = V.fens[V.i], g = new Chess(fen);
  V.best = null; V.evTxt = '…';
  if (V.evalEl) V.evalEl.textContent = 'Stockfish piensa…';
  if (g.game_over()) {
    const txt = g.in_checkmate() ? (g.turn() === 'w' ? 'Mate: ganan negras' : 'Mate: ganan blancas') : 'Tablas';
    V.evTxt = txt; if (V.evalEl) V.evalEl.textContent = txt;
    azEvalSet(g.in_checkmate() ? (g.turn() === 'w' ? -10000 : 10000) : 0, fen);
    return;
  }
  let ev = null;
  try { await engine.init(); ev = await engine.analyze(fen, 16); } catch (e) { ev = null; }
  if (tok !== azVarTok || AZ.var !== V || !ev) { if (!ev && V.evalEl) V.evalEl.textContent = 'Sin motor'; return; }
  V.best = ev.best;
  const cp = ev.cp, mate = Math.abs(cp) >= 9000 ? Math.max(1, Math.round((10000 - Math.abs(cp)) / 10)) : null;
  V.evTxt = (mate ? `M${mate}` : (cp > 0 ? '+' : '') + (cp / 100).toFixed(1)) + (ev.best ? ` · mejor: ${es(sanOf(fen, ev.best))}` : '');
  if (V.evalEl) V.evalEl.textContent = V.evTxt;
  const b = $('#az-var-best'); if (b) b.disabled = !ev.best;
  azEvalSet(cp, fen);
  if (ev.best) azBoard.arrows([{ from: ev.best.slice(0, 2), to: ev.best.slice(2, 4), color: 'var(--c-great)' }]);
}
function azEvalSet(cp, fen) {
  azStrips(fen);
  const el = AZ.evalEl; if (!el || !el.isConnected) return;
  const pct = clamp(wp(cp), 3, 97);
  el.querySelector('.fill').style.height = pct + '%';
  const mate = Math.abs(cp) >= 9000 ? Math.max(1, Math.round((10000 - Math.abs(cp)) / 10)) : null;
  el.querySelector('.lbl').textContent = mate ? 'M' + mate : (Math.abs(cp) / 100).toFixed(Math.abs(cp) >= 1000 ? 0 : 1);
  el.classList.toggle('w-ahead', cp >= 0);
}

// ---------------------------------------------------------------- progreso: meta semanal, logros, tablero y apoyo
const BOARD_THEMES = [['violeta', 'Violeta', '#d6e8c8', '#8a6fb4'], ['madera', 'Madera', '#efd9b4', '#b58863'], ['verde', 'Torneo', '#eeeed2', '#769656'], ['azul', 'Hielo', '#dee3e6', '#8ca2ad'], ['coral', 'Coral', '#f3e2d4', '#c97b63']];
function applyBoardTheme() { const t = S.settings.board; document.documentElement.dataset.board = BOARD_THEMES.some(x => x[0] === t) && t !== 'violeta' ? t : ''; }
function progressExtras(root) {
  const W = weekState();
  const r = 40, c = 2 * Math.PI * r, k = Math.min(1, W.n / W.goal);
  const ring = svgN('svg', { class: 'wk-ring', viewBox: '0 0 100 100', 'aria-hidden': 'true' },
    svgEl('circle', { cx: 50, cy: 50, r, class: 'pl-ring-bg' }), svgEl('circle', { cx: 50, cy: 50, r, class: 'pl-ring-fg', 'stroke-dasharray': c, 'stroke-dashoffset': c * (1 - k), style: `--c:${c}` }));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Meta de la semana' }, WEEK_GOALS.map(g => h('button', { type: 'button', 'aria-pressed': W.goal === g ? 'true' : 'false',
    onclick: () => { W.goal = g; W.hit = W.n >= g; save(); Sound.play('select'); renderProgress(); } }, String(g))));
  root.append(h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Tu semana'),
    h('div', { class: 'card wk-card' + (W.hit ? ' hit' : '') }, h('div', { class: 'wk-ring-box' }, ring, h('div', { class: 'wk-n' }, h('b', null, String(W.n)), h('small', null, 'de ' + W.goal))),
      h('div', null, h('strong', null, W.hit ? '¡Meta cumplida!' : `Te faltan ${Math.max(0, W.goal - W.n)} puzzles`), h('p', { class: 'muted', style: { margin: '2px 0 10px', fontSize: '14px' } }, 'Puzzles resueltos de lunes a domingo. Elige tu meta:'), seg)));
  root.append(...achSection());
  // tablero
  const sw = h('div', { class: 'bt-row', role: 'radiogroup', 'aria-label': 'Colores del tablero' });
  const cur = S.settings.board || 'violeta';
  for (const [id, name, lt, dk] of BOARD_THEMES) sw.append(h('button', { type: 'button', role: 'radio', class: 'bt' + (cur === id ? ' on' : ''), 'aria-checked': cur === id ? 'true' : 'false', 'aria-label': name,
    onclick: () => { S.settings.board = id; save(); applyBoardTheme(); Sound.play('move'); renderProgress(); } },
    h('span', { class: 'bt-sw', style: { background: `conic-gradient(${dk} 25%, ${lt} 0 50%, ${dk} 0 75%, ${lt} 0) 0 0 / 50% 50%` } }), h('small', null, name)));
  root.append(h('p', { class: 'section-title', style: { marginTop: '22px' } }, 'Tu tablero'), h('div', { class: 'card' }, sw,
    h('p', { class: 'muted', style: { fontSize: '13px', margin: '10px 0 0' } }, 'También puedes jugar con el teclado: Tab hasta el tablero, flechas para moverte y Enter para tomar y soltar.')));
  // apoyo
  root.append(h('div', { class: 'card sp-mini' + (hasPlus() ? ' on' : ''), style: { marginTop: '22px' } }, icon('i-crown', 'sp-mini-ic'),
    h('div', null, h('strong', null, hasPlus() ? 'Tienes el Pase de apoyo' : 'Pase de apoyo'), h('div', { class: 'muted', style: { fontSize: '14px' } }, hasPlus() ? 'Vidas sin límite. ¡Gracias por apoyar!' : 'Vidas sin límite y apoyas a que la app siga gratis.')),
    h('button', { class: 'btn small brass', onclick: () => openSupport() }, hasPlus() ? 'Ver' : 'Conocer')));
}

// ---------------------------------------------------------------- funciona sin conexión y avisa cuando hay versión nueva
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ask = w => { if (!w) return; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) updateBanner(w); }); };
    if (reg.waiting && navigator.serviceWorker.controller) updateBanner(reg.waiting);
    reg.addEventListener('updatefound', () => ask(reg.installing));
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch(() => { /* sin service worker: la app funciona igual con conexión */ });
  // en la primera visita el service worker toma la página sin recargarla; solo se recarga al actualizar de versión
  let first = !navigator.serviceWorker.controller, reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (first) { first = false; return; } if (reloading) return; reloading = true; location.reload(); });
}
function updateBanner(w) {
  if ($('.upd-bar')) return;
  const bar = h('div', { class: 'upd-bar', role: 'status' }, icon('i-star'), h('span', null, h('strong', null, 'Hay una versión nueva. '), 'Actualiza cuando termines lo que estás haciendo.'),
    h('button', { class: 'btn small brass', onclick: () => { if (session || LS || DU || (PL && PL.kind === 'game')) { toast('Termina primero lo que estás jugando: se guarda tu avance.'); return; } bar.remove(); w.postMessage('skipWaiting'); } }, 'Actualizar'),
    h('button', { class: 'icon-btn', 'aria-label': 'Después', onclick: () => bar.remove() }, icon('i-close')));
  document.body.append(bar); Sound.play('pop');
}
// navegador interno de Instagram o Facebook: Google no deja entrar desde ahí
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Snapchat/i.test(navigator.userAgent || '');

// ---------------------------------------------------------------- inicio
plusFromCache();
syncLives();
// ¿se cerró la app a mitad de un nivel? Cuenta como salir: se pierde una vida (solo en este navegador).
const quitRun = S.run && S.run.dev === devId() && Date.now() - S.run.at < 12 * 36e5 ? S.run : null;
if (S.run) { S.run = null; if (quitRun) spendLife(true); else localSave(); }
booted = true;
applyBoardTheme();
document.documentElement.dataset.place = 'mapa';
renderChips();
renderMap(true);
initAccount();
if (quitRun && S.profile) setTimeout(() => { if (!session && !hasPlus()) Mascot.say(karenLine('quitLevel', { n: S.lives }), { mood: 'worry', emote: 'sweat', gap: 0, force: Mascot.enabled() }) || toast('Saliste a mitad de un nivel: perdiste una vida.'); }, 1400);
// enlace de un reto entre amigos (#reto=…)
{ const R = retoParse(location.hash); if (R) { const go = () => (S.profile && !document.body.classList.contains('gated') ? retoInvite(R) : setTimeout(go, 800)); setTimeout(go, 900); } }
registerSW();
const prevVisit = S.lastVisit || 0;
if (S.profile) { S.lastVisit = Date.now(); localSave(); }
setTimeout(() => {
  if (!S.profile || !S.profile.tutorialDone || S.mascotDay === todayStr() || session || tour || Music.view !== 'map') return;
  if (Mascot.react('greet', { prevVisit })) { S.mascotDay = todayStr(); save(); }
}, 2600);
console.info('De Peón a Rey ' + APP_VERSION);
