'use strict';
/* Entrenador táctico gratuito.
   Todo corre en el navegador: puzzles incluidos en la página, Stockfish en un Web Worker,
   progreso guardado en localStorage. */

// Utilidades.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const SVGNS = 'http://www.w3.org/2000/svg';
const reduceMotion =
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Crea un elemento: h('p', { class: 'x', onclick: f }, 'texto', otroElemento). El texto nunca
// se lee como HTML.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs)
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv);
          else el.style[sk] = sv;
        }
      } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}
// La app no funciona dentro de un iframe de otro sitio (evita que la "tapen" para engañar clics).
const FRAMED = (() => {
  try {
    return window.top !== window.self && window.top.location.origin !== window.location.origin;
  } catch (e) {
    return true;
  }
})();
if (FRAMED) {
  document.documentElement.classList.add('framed');
  document.body.append(
    h(
      'div',
      { class: 'framed-msg' },
      h('p', null, 'Por seguridad, De Peón a Rey solo funciona en su propia pestaña.'),
      h(
        'a',
        { class: 'btn primary', href: location.href, target: '_blank', rel: 'noopener noreferrer' },
        'Abrir en una pestaña nueva',
      ),
    ),
  );
}
// elemento SVG con hijos
function svgN(tag, attrs, ...kids) {
  const e = svgEl(tag, attrs);
  e.append(...kids.filter(Boolean));
  return e;
}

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

// Dibujo de una pieza a partir del sprite de la página.
function pieceSvg(code) {
  const s = svgEl('svg', {
    viewBox: '0 0 40 40',
    class: 'pc',
    fill: 'none',
    'fill-rule': 'evenodd',
    stroke: 'none',
  });
  s.append(svgEl('use', { href: '#' + code }));
  return s;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const todayStr = (d = new Date()) =>
  d.getFullYear() +
  '-' +
  String(d.getMonth() + 1).padStart(2, '0') +
  '-' +
  String(d.getDate()).padStart(2, '0');

// Huella corta FNV-1a. El libro de aperturas usa la misma (tools/build_openings.py).
function hash(str) {
  let x = 2166136261;
  for (let i = 0; i < str.length; i++) {
    x ^= str.charCodeAt(i);
    x = Math.imul(x, 16777619);
  }
  return (x >>> 0).toString(36);
}

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const uciObj = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });

// Notación de una jugada a partir de la posición.
function sanOf(fen, uci) {
  try {
    const g = new Chess(fen);
    const m = g.move(uciObj(uci));
    return m ? m.san : uci;
  } catch (e) {
    return uci;
  }
}
const SAN_ES = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };
const es = san => (san ? san.replace(/[KQRBN]/g, c => SAN_ES[c]) : san); // notación en español
const colorName = c => (c === 'w' ? 'blancas' : 'negras');

// Posición como { casilla: 'wp' }.
function parseFen(fen) {
  const map = {};
  const rows = fen.split(' ')[0].split('/');
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        f += +ch;
        continue;
      }
      const color = ch === ch.toUpperCase() ? 'w' : 'b';
      map['abcdefgh'[f] + (8 - r)] = color + ch.toLowerCase();
      f++;
    }
  }
  return map;
}

// Casilla del rey en jaque, o null.
function checkSquare(fen) {
  const g = new Chess(fen);
  if (!g.in_check()) return null;
  const k = g.turn() + 'k';
  const map = parseFen(fen);
  return Object.keys(map).find(s => map[s] === k) || null;
}
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Ventaja de material de un color, en peones.
function balanceFor(fen, color) {
  const map = parseFen(fen);
  let s = 0;
  for (const p of Object.values(map)) s += (p[0] === color ? 1 : -1) * VAL[p[1]];
  return s;
}

// Material sin peones ni reyes: sirve para saber si ya es un final.
function nonPawnMaterial(fen) {
  return Object.values(parseFen(fen)).reduce(
    (s, p) => s + (p[1] !== 'p' && p[1] !== 'k' ? VAL[p[1]] : 0),
    0,
  );
}
