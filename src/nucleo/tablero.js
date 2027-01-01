// Tablero.
// Tablero: casillas con las piezas dentro, flechas del programa, flechas y círculos que dibujas tú
// (clic derecho o
// mantener presionado en el celular) y una capa de efectos (chispas, insignias de jugada, final de partida).
const ANN_COLORS = { o: '#f0a12e', g: '#3fb56f', r: '#e5493f', b: '#3d8ce0' };

// Tablero con toque, arrastre, teclado, flechas y efectos. Solo dibuja: las reglas las revisa
// quien lo usa.
class Board {
  constructor(host) {
    this.orient = 'w';
    this.fen = '8/8/8/8/8/8/8/8 w - - 0 1';
    this.interactive = false;
    this.sel = null;
    this.targets = [];
    this.onMove = null;
    this.ann = { arrows: [], circles: [] };
    this.ptok = 0;
    this.wrap = h('div', { class: 'board-wrap' });
    this.el = h('div', { class: 'board', role: 'img', 'aria-label': 'Tablero de ajedrez' });
    this.svg = svgEl('svg', { class: 'arrows', viewBox: '0 0 8 8', 'aria-hidden': 'true' });
    this.usvg = svgEl('svg', { class: 'arrows user', viewBox: '0 0 8 8', 'aria-hidden': 'true' });
    this.fx = h('div', { class: 'board-fx', 'aria-hidden': 'true' });
    this.wrap.append(this.el, this.svg, this.usvg, this.fx);
    host.append(this.wrap);
    this.build();
    this.el.addEventListener('pointerdown', e => this.down(e));
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    // con teclado: flechas para moverte por las casillas, Enter o espacio para tomar y soltar,
    // Escape para soltar
    this.el.tabIndex = 0;
    this.el.setAttribute('aria-roledescription', 'tablero');
    this.kb = null;
    this.el.addEventListener('keydown', e => this.key(e));
    this.el.addEventListener('blur', () => {
      if (this.kb && this.sqs[this.kb]) this.sqs[this.kb].classList.remove('kb');
    });
    this.el.addEventListener('focus', () => {
      if (this.kb && this.sqs[this.kb] && this.el.matches(':focus-visible'))
        this.sqs[this.kb].classList.add('kb');
    });
    // al dibujar con el dedo la página no se desplaza
    this.el.addEventListener(
      'touchmove',
      e => {
        if (this.annDrag && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
  }
  build() {
    this.el.textContent = '';
    this.sqs = {};
    if (this.kb)
      setTimeout(() => {
        if (this.sqs[this.kb] && document.activeElement === this.el)
          this.sqs[this.kb].classList.add('kb');
      }, 0);
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const file = this.orient === 'w' ? c : 7 - c,
          rank = this.orient === 'w' ? 7 - r : r;
        const name = 'abcdefgh'[file] + (rank + 1);
        const d = h('div', {
          class: 'sq' + ((file + rank) % 2 === 0 ? ' dk' : ''),
          'data-sq': name,
        });
        if (r === 7) d.append(h('span', { class: 'coord f' }, 'abcdefgh'[file]));
        if (c === 0) d.append(h('span', { class: 'coord r' }, String(rank + 1)));
        this.el.append(d);
        this.sqs[name] = d;
      }
  }
  setPick(fn) {
    this.pickMode = fn || null;
    this.el.classList.toggle('picking', !!fn);
  }
  key(e) {
    if (this.noKeys) return;
    const k = e.key,
      dirs = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (!dirs[k] && k !== 'Enter' && k !== ' ' && k !== 'Escape') return;
    if (!this.interactive && !this.pickMode && k !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (!this.kb) {
      const turn = this.fen.split(' ')[1];
      this.kb = turn === 'b' ? 'e7' : 'e2';
    }
    if (dirs[k]) {
      const s = this.orient === 'w' ? 1 : -1,
        f = 'abcdefgh'.indexOf(this.kb[0]) + dirs[k][0] * s,
        r = +this.kb[1] + dirs[k][1] * s;
      if (f < 0 || f > 7 || r < 1 || r > 8) return;
      if (this.sqs[this.kb]) this.sqs[this.kb].classList.remove('kb');
      this.kb = 'abcdefgh'[f] + r;
    } else if (k === 'Escape') {
      this.deselect();
    } else if (this.pickMode) this.pickMode(this.kb);
    else if (this.sel && this.targets.includes(this.kb)) this.tryMove(this.sel, this.kb);
    else {
      const p = parseFen(this.fen)[this.kb],
        turn = this.fen.split(' ')[1];
      if (p && p[0] === turn) {
        Sound.play('select');
        this.select(this.kb);
      } else this.deselect();
    }
    if (this.sqs[this.kb]) this.sqs[this.kb].classList.add('kb');
    const p = parseFen(this.fen)[this.kb];
    this.el.setAttribute(
      'aria-label',
      `Tablero. ${this.kb}${p ? ': ' + PIECE_ES[p[1]] + (p[0] === 'w' ? ' de las blancas' : ' de las negras') : ', vacía'}${this.sel ? '. Seleccionada: ' + this.sel : ''}`,
    );
  }
  setInteractive(on) {
    this.interactive = on;
    this.el.classList.toggle('interactive', on);
    if (!on) this.deselect();
  }
  flip(color) {
    if (color === this.orient) return;
    this.orient = color;
    this.build();
    this.setPosition(this.fen, { last: this.last });
    this.drawAnn();
  }
  pieceAt(sq) {
    return this.sqs[sq] && this.sqs[sq].querySelector('.pc:not(.cap-out)');
  }
  setPosition(fen, { last = null, animate = null } = {}) {
    const prev = parseFen(this.fen),
      prevFen = this.fen;
    this.fen = fen;
    this.last = last;
    const map = parseFen(fen);
    this.ptok++;
    this.clearFx();
    if (prevFen.split(' ')[0] !== fen.split(' ')[0]) this.clearAnn();
    // jugada hacia adelante: la pieza capturada (también al paso) se desvanece debajo de la
    // que llega
    let capSq = null,
      castle = null,
      fwd = false;
    if (last) {
      const [f, t] = last;
      if (prev[f] && map[t] && !map[f] && prev[f][0] === map[t][0]) {
        fwd = true;
        if (prev[t] && prev[t][0] !== map[t][0]) capSq = t;
        else if (prev[f][1] === 'p' && f[0] !== t[0] && !prev[t]) {
          const ep = t[0] + f[1];
          if (prev[ep] && !map[ep]) capSq = ep;
        }
        if (prev[f][1] === 'k' && Math.abs(f.charCodeAt(0) - t.charCodeAt(0)) === 2) {
          const r = f[1],
            ks = t[0] === 'g';
          castle = [(ks ? 'h' : 'a') + r, (ks ? 'f' : 'd') + r];
        }
      }
    }
    const capCode = capSq ? prev[capSq] : null;
    const born = [];
    for (const [sq, d] of Object.entries(this.sqs)) {
      for (const old of d.querySelectorAll('.pc')) {
        if (sq === capSq && !reduceMotion && !old.classList.contains('cap-out')) {
          old.classList.add('cap-out');
          old.style.animationDelay = animate ? '120ms' : '0ms';
          setTimeout(() => old.remove(), 520);
        } else old.remove();
      }
      if (map[sq]) {
        const pc = pieceSvg(map[sq]);
        d.append(pc);
        if (!prev[sq] || prev[sq] !== map[sq]) born.push([sq, pc]);
      }
    }
    this.clearMarks(['last', 'check', 'sel', 'dot', 'cap', 'good', 'bad', 'hint', 'drop']);
    for (const b of this.el.querySelectorAll('.sqb, .sq-glow, .end-tag')) b.remove();
    this.sel = null;
    this.targets = [];
    if (last) {
      this.mark(last[0], 'last');
      this.mark(last[1], 'last');
    }
    const chk = checkSquare(fen);
    if (chk) this.mark(chk, 'check');
    if (animate && !reduceMotion) {
      const dur = this.animate(animate[0], animate[1]);
      if (castle && animate[1] === last[1]) this.animate(castle[0], castle[1]);
      if (capSq && capCode)
        setTimeout(
          () => {
            if (this.fen === fen) this.shards(capSq, capCode[0]);
          },
          Math.max(60, dur - 90),
        );
      if (chk)
        setTimeout(() => {
          const k = this.pieceAt(chk);
          if (k && this.fen === fen)
            k.animate(
              [
                { transform: 'none' },
                { transform: 'rotate(-9deg)' },
                { transform: 'rotate(7deg)' },
                { transform: 'rotate(-4deg)' },
                { transform: 'none' },
              ],
              { duration: 380, easing: 'ease-out' },
            );
        }, dur);
      // al regresar en el análisis, lo que vuelve a aparecer (la pieza capturada) entra suave
      const moved = new Set([animate[1], castle ? castle[1] : null]);
      for (const [sq, pc] of born) if (!moved.has(sq) && !fwd) pc.classList.add('pc-back');
    } else if (capSq && capCode && !reduceMotion && fwd) this.shards(capSq, capCode[0]);
    this.arrows([]);
  }
  // la pieza vuela de una casilla a otra: se levanta un poco a medio camino y aterriza con un golpecito
  animate(from, to) {
    const pc = this.pieceAt(to);
    if (!pc || !this.sqs[from]) return 0;
    const a = this.sqs[from].getBoundingClientRect(),
      b = this.sqs[to].getBoundingClientRect();
    if (!b.width) return 0;
    const dx = a.left - b.left,
      dy = a.top - b.top,
      dist = Math.hypot(dx, dy) / b.width;
    const dur = Math.round(clamp(150 + dist * 32, 170, 330));
    if (!pc.animate) return 0;
    pc.classList.add('flying');
    const an = pc.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1)` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45}px) scale(1.09)`, offset: 0.5 },
        { transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: dur, easing: 'cubic-bezier(.3, .75, .35, 1)' },
    );
    const tok = this.ptok;
    an.onfinish = () => {
      pc.classList.remove('flying');
      if (tok !== this.ptok) return;
      pc.animate([{ transform: 'scale(1.06, .94)' }, { transform: 'none' }], {
        duration: 140,
        easing: 'ease-out',
      });
      this.ripple(to);
    };
    return dur;
  }
  // las piezas entran en ola desde tu lado del tablero al cargar un puzzle nuevo
  intro() {
    if (reduceMotion) return;
    const sqs = [...this.el.children],
      pcs = [];
    sqs.forEach((d, k) => {
      const pc = d.querySelector('.pc');
      if (!pc) return;
      pc.style.animationDelay = (7 - Math.floor(k / 8)) * 24 + (k % 8) * 7 + 'ms';
      pc.classList.add('pc-in');
      pcs.push(pc);
    });
    clearTimeout(this._introT);
    this._introT = setTimeout(
      () =>
        pcs.forEach(pc => {
          pc.classList.remove('pc-in');
          pc.style.animationDelay = '';
        }),
      640,
    );
  }
  // Efectos (capa encima de las piezas)
  rel(sq) {
    // centro y tamaño de una casilla, relativo al tablero
    const a = this.sqs[sq].getBoundingClientRect(),
      b = this.wrap.getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, s: a.width };
  }
  clearFx() {
    clearTimeout(this._endT);
    this.fx.textContent = '';
    this.wrap.classList.remove(
      'end-win',
      'end-loss',
      'end-draw',
      'flash-brilliant',
      'flash-great',
      'flash-blunder',
    );
  }
  fxAdd(el, ms) {
    this.fx.append(el);
    setTimeout(() => {
      if (el.isConnected) el.remove();
    }, ms);
    return el;
  }
  ripple(sq, color) {
    if (reduceMotion || !this.sqs[sq]) return;
    const r = this.rel(sq);
    if (!r.s) return;
    this.fxAdd(
      h('span', {
        class: 'fx-ripple',
        style: {
          left: r.x + 'px',
          top: r.y + 'px',
          width: r.s + 'px',
          height: r.s + 'px',
          '--c': color || 'rgba(255, 255, 255, .7)',
        },
      }),
      520,
    );
  }
  // pedacitos de la pieza capturada
  shards(sq, color) {
    if (reduceMotion || !this.sqs[sq]) return;
    const r = this.rel(sq);
    if (!r.s) return;
    const box = h('div', {
      class: 'fx-shards ' + (color === 'w' ? 'w' : 'b'),
      style: { left: r.x + 'px', top: r.y + 'px' },
    });
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * 360 + Math.random() * 30,
        d = r.s * (0.45 + Math.random() * 0.4),
        sz = Math.max(3, r.s * (0.07 + Math.random() * 0.06));
      box.append(
        h('i', {
          style: {
            '--a': ang + 'deg',
            '--r': d + 'px',
            width: sz + 'px',
            height: sz + 'px',
            '--rot': Math.random() * 540 - 270 + 'deg',
          },
        }),
      );
    }
    this.fxAdd(box, 700);
  }
  // chispas que salen de una casilla (acierto); big = puzzle resuelto
  burst(sq, big, cls) {
    if (reduceMotion || !this.sqs[sq]) return;
    const r = this.rel(sq);
    if (!r.s) return;
    const box = h('div', {
      class: 'burst' + (big ? ' big' : '') + (cls ? ' ' + cls : ''),
      style: { left: r.x + 'px', top: r.y + 'px' },
    });
    const n = big ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const d = r.s * (big ? 1.1 : 0.75) * (0.75 + Math.random() * 0.45);
      box.append(
        h('i', {
          style: {
            '--a': (i / n) * 360 + Math.random() * 24 + 'deg',
            '--r': d + 'px',
            '--d': Math.round(Math.random() * 90) + 'ms',
          },
        }),
      );
    }
    this.fxAdd(box, 1000);
  }
  mark(sq, cls) {
    if (this.sqs[sq]) this.sqs[sq].classList.add(cls);
  }
  badge(sq, text, color, cls) {
    if (!this.sqs[sq] || !text) return null;
    for (const b of this.sqs[sq].querySelectorAll('.sqb')) b.remove();
    const b = h(
      'span',
      {
        class: 'sqb' + (cls ? ' ' + cls : ''),
        style: { background: color },
        'aria-hidden': 'true',
      },
      text,
    );
    this.sqs[sq].append(b);
    return b;
  }
  // Animación de la clase de una jugada del análisis. Brillante y gran jugada: la insignia
  // aparece grande en medio del
  // tablero con rayos y destellos y vuela a su casilla. Errores: la insignia cae y la casilla
  // late en rojo.
  classFx(sq, cls, sym, color) {
    if (!this.sqs[sq]) return;
    const tok = this.ptok;
    if (reduceMotion) {
      this.badge(sq, sym, color, 'cls-' + cls);
      return;
    }
    const glow = h('span', { class: 'sq-glow g-' + cls, style: { '--c': color } });
    this.sqs[sq].append(glow);
    if (cls === 'brilliant' || cls === 'great') {
      const big = cls === 'brilliant',
        r = this.rel(sq),
        W = this.wrap.getBoundingClientRect().width;
      this.wrap.classList.remove('flash-brilliant', 'flash-great');
      void this.wrap.offsetWidth;
      this.wrap.classList.add('flash-' + cls);
      const em = h(
        'div',
        {
          class: 'cls-emblem e-' + cls,
          style: {
            '--c': color,
            '--tx': r.x - W / 2 + 'px',
            '--ty': r.y - W / 2 + 'px',
            '--s': String(Math.max(0.18, (r.s * 0.4) / (W * (big ? 0.34 : 0.28)))),
          },
        },
        h('div', { class: 'rays' }),
        h('div', { class: 'disc' }, h('span', null, sym)),
        h('div', { class: 'shine' }),
      );
      for (let i = 0; i < (big ? 10 : 6); i++)
        em.append(
          h('i', {
            class: 'spark',
            style: {
              '--a': i * (360 / (big ? 10 : 6)) + Math.random() * 18 + 'deg',
              '--d': 120 + Math.random() * 160 + 'ms',
            },
          }),
        );
      this.fxAdd(em, big ? 1700 : 1300);
      setTimeout(
        () => {
          if (tok === this.ptok) {
            this.burst(sq, big, 'b-' + cls);
            const b = this.badge(sq, sym, color, 'cls-' + cls + ' landed');
            void b;
          }
        },
        big ? 1250 : 900,
      );
    } else {
      const b = this.badge(
        sq,
        sym,
        color,
        'cls-' + cls + (['blunder', 'mistake', 'miss'].includes(cls) ? ' drop' : ''),
      );
      if (cls === 'blunder' || cls === 'miss') {
        this.wrap.classList.remove('flash-blunder');
        void this.wrap.offsetWidth;
        this.wrap.classList.add('flash-blunder');
      }
      if (cls === 'best' || cls === 'excellent') this.burst(sq, false, 'b-best');
      void b;
    }
  }
  // Final de la partida: corona sobre el rey que gana; el que pierde se cae (mate) o levanta la
  // bandera; tablas: ½ en ambos.
  // mine: tu color (para el sonido de victoria o derrota). quiet: sin sonido.
  gameEnd({ winner = null, reason = '', mine = null, quiet = false, label = '' } = {}) {
    const map = parseFen(this.fen),
      ks = {};
    for (const [sq, p] of Object.entries(map)) if (p[1] === 'k') ks[p[0]] = sq;
    if (!ks.w || !ks.b) return;
    const tok = this.ptok;
    this.clearFx();
    this.ptok = tok;
    const tag = (sq, cls, svgId, text) => {
      const el = h(
        'span',
        { class: 'end-tag ' + cls },
        svgId ? icon(svgId) : null,
        text ? h('b', null, text) : null,
      );
      this.sqs[sq].append(el);
      return el;
    };
    for (const old of this.el.querySelectorAll('.end-tag')) old.remove();
    const res = winner ? (mine ? (winner === mine ? 'win' : 'loss') : 'win') : 'draw';
    const delay = reduceMotion ? 0 : 160;
    this._endT = setTimeout(() => {
      if (tok !== this.ptok) return;
      if (winner) {
        const lose = winner === 'w' ? 'b' : 'w';
        tag(ks[winner], 'crown', 'i-crown');
        tag(
          ks[lose],
          'fallen ' + (reason === 'mate' ? 'mate' : 'flag'),
          reason === 'mate' ? null : 'i-flag',
          reason === 'mate' ? '#' : null,
        );
        const kpc = this.pieceAt(ks[lose]);
        if (kpc) kpc.classList.add(reason === 'mate' ? 'k-fall' : 'k-tilt');
        const wpc = this.pieceAt(ks[winner]);
        if (wpc) wpc.classList.add('k-win');
        if (!reduceMotion) {
          this.burst(ks[winner], true, 'b-crown');
        }
      } else {
        tag(ks.w, 'half', null, '½');
        tag(ks.b, 'half', null, '½');
      }
      this.wrap.classList.add('end-' + res);
      if (label) this.fxAdd(h('div', { class: 'end-banner ' + res }, label), 60000);
      if (!quiet)
        Sound.play(res === 'draw' ? 'gameDraw' : mine && res === 'loss' ? 'gameLose' : 'gameWin');
    }, delay);
  }
  clearMarks(list) {
    for (const d of Object.values(this.sqs)) d.classList.remove(...list);
  }
  shake() {
    this.el.classList.remove('shake');
    void this.el.offsetWidth;
    this.el.classList.add('shake');
  }
  // Casilla bajo el puntero (por geometría: sirve aunque el dedo esté sobre una flecha o un efecto)
  sqAt(x, y) {
    const r = this.el.getBoundingClientRect();
    if (!r.width) return null;
    const c = Math.floor(((x - r.left) / r.width) * 8),
      rr = Math.floor(((y - r.top) / r.height) * 8);
    if (c < 0 || c > 7 || rr < 0 || rr > 7) return null;
    const file = this.orient === 'w' ? c : 7 - c,
      rank = this.orient === 'w' ? 7 - rr : rr;
    return 'abcdefgh'[file] + (rank + 1);
  }
  down(e) {
    // clic derecho: flechas y círculos
    if (e.button === 2 || (e.pointerType === 'mouse' && e.button !== 0)) {
      if (e.button === 2) {
        e.preventDefault();
        this.annStart(e);
      }
      return;
    }
    clearTimeout(this._lp);
    // mantener presionado con el dedo (sin moverlo) también dibuja
    if (e.pointerType !== 'mouse') {
      const sx = e.clientX,
        sy = e.clientY,
        id = e.pointerId;
      const cancel = ev => {
        if (
          ev.pointerId !== id ||
          (ev.type === 'pointermove' && Math.hypot(ev.clientX - sx, ev.clientY - sy) <= 9)
        )
          return;
        stop();
        if (ev.type === 'pointerup' && !this.sel) this.clearAnn(); // un toque corto borra tus flechas
      };
      const stop = () => {
        clearTimeout(this._lp);
        window.removeEventListener('pointermove', cancel);
        window.removeEventListener('pointerup', cancel);
        window.removeEventListener('pointercancel', cancel);
      };
      window.addEventListener('pointermove', cancel);
      window.addEventListener('pointerup', cancel);
      window.addEventListener('pointercancel', cancel);
      this._lp = setTimeout(() => {
        stop();
        if (this._dragCancel) this._dragCancel();
        this.deselect();
        haptic(12);
        this.annStart(e, true);
      }, 430);
    } else if (this.ann.arrows.length || this.ann.circles.length) this.clearAnn();
    if (this.pickMode) {
      const sq = this.sqAt(e.clientX, e.clientY);
      if (sq) {
        e.preventDefault();
        this.pickMode(sq);
      }
      return;
    }
    if (!this.interactive) return;
    const sq = this.sqAt(e.clientX, e.clientY);
    if (!sq) return;
    const map = parseFen(this.fen);
    const p = map[sq];
    const turn = this.fen.split(' ')[1];
    if (this.sel && this.targets.includes(sq)) {
      e.preventDefault();
      clearTimeout(this._lp);
      if (e.pointerType !== 'mouse') this.clearAnn();
      this.tryMove(this.sel, sq);
      return;
    }
    if (p && p[0] === turn) {
      e.preventDefault();
      if (this.sel !== sq) Sound.play('select');
      this.select(sq);
      this.startDrag(e, sq);
    } else this.deselect();
  }
  select(sq) {
    this.deselect();
    this.sel = sq;
    this.mark(sq, 'sel');
    const pc = this.pieceAt(sq);
    if (pc) pc.classList.add('lift');
    const g = new Chess(this.fen);
    this.targets = [...new Set(g.moves({ square: sq, verbose: true }).map(m => m.to))];
    const map = parseFen(this.fen);
    for (const t of this.targets) this.mark(t, map[t] ? 'cap' : 'dot');
  }
  deselect() {
    if (this.sel) {
      const pc = this.pieceAt(this.sel);
      if (pc) pc.classList.remove('lift');
    }
    this.sel = null;
    this.targets = [];
    this.clearMarks(['sel', 'dot', 'cap', 'drop']);
  }
  startDrag(e, sq) {
    const pc = this.pieceAt(sq);
    if (!pc) return;
    const size = this.sqs[sq].getBoundingClientRect().width;
    const sx = e.clientX,
      sy = e.clientY;
    let dragging = false,
      ghost = null,
      over = null;
    const move = ev => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
        dragging = true;
        clearTimeout(this._lp);
        ghost = pc.cloneNode(true);
        ghost.classList.remove('lift', 'flying');
        ghost.classList.add('drag');
        Object.assign(ghost.style, { width: size + 'px', height: size + 'px', inset: 'auto' });
        document.body.append(ghost);
        pc.style.opacity = '.22';
      }
      if (dragging) {
        ghost.style.left = ev.clientX - size / 2 + 'px';
        ghost.style.top = ev.clientY - size * 0.62 + 'px';
        const t = this.sqAt(ev.clientX, ev.clientY);
        if (t !== over) {
          if (over && this.sqs[over]) this.sqs[over].classList.remove('drop');
          over = t;
          if (t && t !== sq && this.sqs[t]) this.sqs[t].classList.add('drop');
        }
      }
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this._dragCancel = null;
      if (over && this.sqs[over]) this.sqs[over].classList.remove('drop');
    };
    const up = ev => {
      end();
      if (!dragging) return;
      ghost.remove();
      pc.style.opacity = '';
      const t = this.sqAt(ev.clientX, ev.clientY);
      if (t && t !== sq && this.targets.includes(t)) {
        pc.classList.remove('lift');
        this.tryMove(sq, t, true);
        return;
      }
      // la pieza regresa a su casilla
      if (!reduceMotion && pc.animate) {
        const b = this.sqs[sq].getBoundingClientRect();
        pc.animate(
          [
            {
              transform: `translate(${ev.clientX - b.left - b.width / 2}px, ${ev.clientY - b.top - b.height / 2}px) scale(1.1)`,
            },
            { transform: 'none' },
          ],
          { duration: 200, easing: 'cubic-bezier(.3, .8, .3, 1)' },
        );
      }
      if (t && t !== sq) Sound.play('nope');
    };
    this._dragCancel = () => {
      end();
      if (ghost) ghost.remove();
      pc.style.opacity = '';
      dragging = false;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  async tryMove(from, to, dragged) {
    const g = new Chess(this.fen);
    const p = g.get(from);
    let promo = null;
    if (p && p.type === 'p' && (to[1] === '8' || to[1] === '1')) {
      promo = await this.askPromotion(p.color);
      if (!promo) {
        this.deselect();
        return;
      }
    }
    this.deselect();
    if (this.onMove) this.onMove(from, to, promo, dragged);
  }
  askPromotion(color) {
    return new Promise(res => {
      const box = h('div', { class: 'promo-box' });
      const ov = h(
        'div',
        {
          class: 'promo',
          onclick: e => {
            if (e.target === ov) {
              ov.remove();
              res(null);
            }
          },
        },
        box,
      );
      for (const t of ['q', 'r', 'b', 'n']) {
        const b = h('button', {
          'aria-label': { q: 'Dama', r: 'Torre', b: 'Alfil', n: 'Caballo' }[t],
          onclick: () => {
            ov.remove();
            res(t);
          },
        });
        const s = pieceSvg(color + t);
        s.style.position = 'static';
        b.append(s);
        box.append(b);
      }
      this.wrap.append(ov);
    });
  }
  center(sq) {
    const f = sq.charCodeAt(0) - 97,
      r = +sq[1] - 1;
    return this.orient === 'w' ? [f + 0.5, 7 - r + 0.5] : [7 - f + 0.5, r + 0.5];
  }
  // una flecha (las del caballo doblan en L), en coordenadas de casilla
  arrowEl(from, to, color, { width = 0.2, op = 0.82, cls = '' } = {}) {
    const [x1, y1] = this.center(from),
      [x2, y2] = this.center(to);
    const dx = x2 - x1,
      dy = y2 - y1,
      knight =
        (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
    const pts = knight
      ? Math.abs(dy) === 2
        ? [
            [x1, y1],
            [x1, y2],
            [x2, y2],
          ]
        : [
            [x1, y1],
            [x2, y1],
            [x2, y2],
          ]
      : [
          [x1, y1],
          [x2, y2],
        ];
    const [px, py] = pts[pts.length - 2],
      len = Math.hypot(x2 - px, y2 - py) || 1,
      ux = (x2 - px) / len,
      uy = (y2 - py) / len;
    const hl = width * 2.3,
      hw = width * 1.45,
      ex = x2 - ux * 0.12,
      ey = y2 - uy * 0.12,
      bx = ex - ux * hl,
      by = ey - uy * hl;
    const [sx0, sy0] = pts[0],
      [nx, ny] = pts[1],
      l0 = Math.hypot(nx - sx0, ny - sy0) || 1,
      start = knight ? 0 : 0.18;
    const body = [
      [sx0 + ((nx - sx0) / l0) * start, sy0 + ((ny - sy0) / l0) * start],
      ...pts.slice(1, -1),
      [bx + ux * 0.02, by + uy * 0.02],
    ];
    const g = svgEl('g', { opacity: String(op), class: 'arw' + (cls ? ' ' + cls : '') });
    g.append(
      svgEl('path', {
        d: 'M' + body.map(p => p.map(v => +v.toFixed(3)).join(' ')).join(' L'),
        stroke: color,
        'stroke-width': String(width),
        'stroke-linecap': knight ? 'round' : 'butt',
        'stroke-linejoin': 'round',
        fill: 'none',
        pathLength: '1',
      }),
    );
    g.append(
      svgEl('polygon', {
        points: `${ex},${ey} ${bx - uy * hw},${by + ux * hw} ${bx + uy * hw},${by - ux * hw}`,
        fill: color,
      }),
    );
    return g;
  }
  arrows(list) {
    this.svg.textContent = '';
    for (const a of list)
      if (a && a.from && a.to && a.from !== a.to)
        this.svg.append(this.arrowEl(a.from, a.to, a.color, { cls: reduceMotion ? '' : 'draw' }));
  }
  // Flechas y círculos tuyos (como en Chess.com): clic derecho y arrastrar; Mayús = verde,
  // Ctrl = rojo, Alt = azul
  annColor(e) {
    return e.shiftKey ? 'g' : e.ctrlKey || e.metaKey ? 'r' : e.altKey ? 'b' : 'o';
  }
  annStart(e, touch) {
    const from = this.sqAt(e.clientX, e.clientY);
    if (!from) return;
    const col = touch ? 'o' : this.annColor(e);
    this.annDrag = { from, to: from, col };
    const prevG = svgEl('g', { class: 'ann-prev' });
    this.usvg.append(prevG);
    const ring = h('span', { class: 'ann-start' });
    this.sqs[from].append(ring);
    const draw = () => {
      prevG.textContent = '';
      const d = this.annDrag;
      if (!d) return;
      if (d.to && d.to !== d.from)
        prevG.append(this.arrowEl(d.from, d.to, ANN_COLORS[d.col], { width: 0.19, op: 0.55 }));
    };
    const move = ev => {
      const t = this.sqAt(ev.clientX, ev.clientY);
      if (this.annDrag && t && t !== this.annDrag.to) {
        this.annDrag.to = t;
        draw();
      }
    };
    const up = ev => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      prevG.remove();
      ring.remove();
      const d = this.annDrag;
      this.annDrag = null;
      if (!d || ev.type === 'pointercancel') return;
      const to = this.sqAt(ev.clientX, ev.clientY) || d.to;
      if (to === d.from) {
        const k = this.ann.circles.findIndex(c => c.sq === to);
        if (k >= 0 && this.ann.circles[k].col === d.col) this.ann.circles.splice(k, 1);
        else {
          if (k >= 0) this.ann.circles.splice(k, 1);
          this.ann.circles.push({ sq: to, col: d.col });
        }
      } else {
        const k = this.ann.arrows.findIndex(a => a.from === d.from && a.to === to);
        if (k >= 0 && this.ann.arrows[k].col === d.col) this.ann.arrows.splice(k, 1);
        else {
          if (k >= 0) this.ann.arrows.splice(k, 1);
          this.ann.arrows.push({ from: d.from, to, col: d.col });
        }
      }
      Sound.play('arrow');
      this.drawAnn(true);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  drawAnn(fresh) {
    this.usvg.textContent = '';
    for (const c of this.ann.circles) {
      const [x, y] = this.center(c.sq);
      this.usvg.append(
        svgEl('circle', {
          cx: x,
          cy: y,
          r: 0.44,
          fill: 'none',
          stroke: ANN_COLORS[c.col],
          'stroke-width': 0.075,
          opacity: 0.85,
          class: fresh ? 'ann-pop' : '',
        }),
      );
    }
    for (const a of this.ann.arrows)
      this.usvg.append(this.arrowEl(a.from, a.to, ANN_COLORS[a.col], { width: 0.19, op: 0.8 }));
  }
  clearAnn() {
    if (!this.ann.arrows.length && !this.ann.circles.length) return;
    this.ann = { arrows: [], circles: [] };
    this.drawAnn();
  }
}
