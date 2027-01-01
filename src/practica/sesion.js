// Sesión de puzzles.
let session = null,
  board = null,
  game = null,
  st = null;

// Empieza una serie de puzzles. opts.kind dice de qué tipo es y si gasta vidas.
function startSession(opts) {
  session = Object.assign(
    {
      i: 0,
      results: [],
      ratingStart: S.rating,
      rankStart: rankShown(),
      rankProgress0: rankProgress(),
      t0: Date.now(),
      msBefore: 0,
    },
    opts,
  );
  if (session.kind === 'level' || session.kind === 'skip') currentTab = 'map'; // al terminar un nivel se regresa al mapa, donde salta tu pieza
  $('#app').classList.remove('wide');
  showView('play');
  const root = $('#view-play');
  root.textContent = '';
  const head = h(
    'div',
    { class: 'play-head' },
    h(
      'button',
      { class: 'icon-btn', 'aria-label': 'Salir', onclick: () => exitSession() },
      icon('i-close'),
    ),
    h(
      'div',
      { class: 't' },
      h('div', { class: 'k' }, session.kicker),
      h('h2', { id: 'play-title' }, session.title),
    ),
    session.kind === 'level' || session.kind === 'skip'
      ? h('span', { class: 'chip' }, icon('i-heart', 'heart'), String(S.lives))
      : session.kind === 'infinite'
        ? infHearts()
        : null,
    vistaBtn(),
  );
  const pips = h('div', { class: 'pips', id: 'pips' });
  const host = h('div', { id: 'board-host' });
  const status = h('div', { class: 'status', id: 'status', 'aria-live': 'polite' });
  const actions = h('div', { class: 'play-actions', id: 'actions' });
  root.append(head, pips, host, status, actions);
  board = new Board(host);
  board.onMove = (f, t, pr, dragged) => onUserMove(f, t, pr, dragged);
  loadPuzzle();
}
// Salir a la mitad de un nivel o examen cuesta una vida (si ya empezaste a jugar). after: lo que
// sigue al salir.
function exitSession(after) {
  if (
    session &&
    (session.kind === 'level' || session.kind === 'skip') &&
    S.run &&
    !hasPlus() &&
    !(st && st.over && session.i >= session.puzzles.length - 1)
  ) {
    const s0 = session;
    schModal(
      '¿Salir del nivel?',
      `Si sales a la mitad pierdes una vida. Te ${S.lives === 1 ? 'queda' : 'quedan'} ${S.lives}.`,
      [
        ['Seguir jugando', null, 'primary'],
        [
          'Salir y perder una vida',
          () => {
            if (session !== s0) return;
            S.run = null;
            spendLife();
            leaveSession(after);
          },
        ],
      ],
    );
    return;
  }
  S.run = null;
  leaveSession(after);
}
// marca que ya empezaste a jugar el nivel (desde aquí, salir o cerrar la pestaña cuesta una vida)
function sessRun() {
  if (!session || (session.kind !== 'level' && session.kind !== 'skip') || S.run) return;
  S.run = { dev: devId(), k: session.kind, at: Date.now() };
  save();
}

const backLabel = () =>
  currentTab === 'home'
    ? 'Volver a Inicio'
    : currentTab === 'arena'
      ? 'Volver a Jugar'
      : currentTab === 'analyze'
        ? 'Volver a Analizar'
        : 'Volver al mapa';

// Sale sin preguntar y vuelve a donde estabas.
function leaveSession(after) {
  Mascot.clearNote(true);
  if (session && session.kind === 'infinite' && session.inf.solved) {
    S.inf.total += session.inf.solved;
    save();
  }
  session = null;
  if (board) {
    board.setInteractive(false);
    board.setPick(null);
  }
  setTab(currentTab === 'play' ? 'map' : currentTab);
  if (typeof after === 'function') after();
}

// Puntos del avance de la serie.
function renderPips() {
  const el = $('#pips');
  if (!el) return;
  el.textContent = '';
  if (session.kind === 'infinite') {
    // modo infinito: los 5 del nivel actual, cuántos llevas y tu racha
    const inf = session.inf;
    const bumpN = inf.solved !== inf.shownN,
      bumpR = inf.run !== inf.shownRun && inf.run >= 2;
    inf.shownN = inf.solved;
    inf.shownRun = inf.run;
    el.classList.add('inf');
    el.append(
      h(
        'span',
        {
          class: 'inf-count' + (bumpN && inf.solved ? ' bump' : ''),
          title: 'Puzzles resueltos',
          'aria-label': `${inf.solved} resueltos`,
        },
        icon('i-target'),
        h('b', null, String(inf.solved)),
      ),
    );
    const row = h('span', { class: 'inf-pips' });
    for (let k = 0; k < INF_PER_LEVEL; k++) {
      const r = inf.lvlRes[k];
      row.append(
        h('span', {
          class:
            'pip' + (r === 1 ? ' ok' : r === 0.5 ? ' half' : k === inf.lvlRes.length ? ' on' : ''),
        }),
      );
    }
    el.append(row);
    el.append(
      h(
        'span',
        {
          class:
            'streak' +
            (inf.run >= 2 ? ' on' : '') +
            (inf.run >= 5 ? ' hot' : '') +
            (bumpR ? ' bump' : ''),
          title: 'Seguidos sin ayuda',
          'aria-label': `${inf.run} seguidos sin ayuda`,
        },
        icon('i-flame'),
        h('b', null, String(inf.run)),
      ),
    );
    if (inf.flashRecord) {
      inf.flashRecord = false;
      el.append(h('span', { class: 'rec-flash', role: 'status' }, '¡Nuevo récord!'));
      Sound.play('brilliant', 0.1);
    }
    return;
  }
  session.puzzles.forEach((_, i) => {
    const r = session.results[i];
    el.append(
      h('span', {
        class:
          'pip' +
          (r === 1 ? ' ok' : r === 0.5 ? ' half' : r === 0 ? ' ko' : i === session.i ? ' on' : ''),
      }),
    );
  });
}

function setStatus(kind, title, sub, color) {
  const el = $('#status');
  el.className = 'status' + (kind ? ' ' + kind : '');
  el.textContent = '';
  el.append(
    h('span', { class: 'who', title: colorName(color || 'w') }, miniPiece('k', null, color || 'w')),
    h('div', { class: 'msg' }, h('strong', null, title), sub ? h('span', null, sub) : null),
  );
}

function setActions(...btns) {
  const el = $('#actions');
  el.textContent = '';
  el.append(...btns.filter(Boolean));
}

// Prepara el puzzle actual y juega la jugada del rival que lo plantea.
function loadPuzzle() {
  session.leveling = false;
  const p = session.puzzles[session.i];
  Mascot.clearNote(true);
  if (session.cheerNext) {
    session.cheerNext = false;
    const s0 = session;
    setTimeout(() => {
      if (session === s0 && st && st.p === p) Mascot.react('streak');
    }, 1200);
  } else if (session.sayNext) {
    const s0 = session,
      sn = session.sayNext;
    session.sayNext = null;
    setTimeout(() => {
      if (session === s0 && st && st.p === p) Mascot.react(sn.kind, sn);
    }, 1300);
  }
  st = { p, step: 0, mistakes: 0, hint: false, over: false, busy: false };
  markSeen(p);
  renderPips();
  game = new Chess(p.fen);
  board.setPick(null);
  if (p.type === 'threat') return loadThreat(p);
  if (p.personal) {
    st.solver = game.turn();
    board.flip(st.solver);
    board.setPosition(p.fen, { last: p.prev ? [p.prev.slice(0, 2), p.prev.slice(2, 4)] : null });
    board.intro();
    setStatus('', `Juegan ${colorName(st.solver)}`, minePrompt(p), st.solver);
    board.setInteractive(true);
    setActions(hintBtn());
    return;
  }
  st.solver = game.turn() === 'w' ? 'b' : 'w';
  board.flip(st.solver);
  board.setPosition(p.fen);
  board.setInteractive(false);
  board.intro();
  setStatus('', `Juegan ${colorName(st.solver)}`, 'Mira la jugada de tu rival…', st.solver);
  setActions();
  const me = st; // si el mismo puzzle se vuelve a cargar, este temporizador ya no cuenta
  setTimeout(
    () => {
      if (!session || st !== me) return;
      const m = game.move(uciObj(p.moves[0]));
      board.setPosition(game.fen(), { last: [m.from, m.to], animate: [m.from, m.to] });
      Sound.play(sfxForSan(m.san));
      st.step = 1;
      board.setInteractive(true);
      setStatus('', `Juegan ${colorName(st.solver)}`, 'Encuentra la mejor jugada.', st.solver);
      setActions(hintBtn(), themeTag());
    },
    reduceMotion ? 250 : 820,
  );
}

function themeTag() {
  if (session.hideTheme) return null;
  const t = [...new Set(st.p.themes.map(x => THEME_ES[x]).filter(Boolean))];
  return t.length
    ? h(
        'span',
        { class: 'theme-tags', 'aria-label': 'Tema: ' + t.join(', ') },
        t.map(x => h('span', { class: 'theme-tag' }, x)),
      )
    : null;
}

// Botón de pista: primero señala la pieza y luego la jugada.
function hintBtn() {
  return h(
    'button',
    {
      class: 'btn',
      onclick: () => {
        if (st.over) return;
        st.hint = true;
        sessRun();
        const spot = st.p.type === 'threat' && st.phase === 'spot';
        const target = st.p.personal
          ? st.p.best
          : st.p.type === 'threat'
            ? spot
              ? st.p.threat
              : st.p.ok[0]
            : st.p.moves[st.step];
        board.clearMarks(['hint']);
        board.mark(target.slice(0, 2), 'hint');
        Sound.play('hint');
        setStatus(
          '',
          'Pista',
          spot
            ? 'La amenaza viene de esta pieza. ¿Qué puede capturar?'
            : 'Esta es la pieza que tienes que mover.',
          st.solver,
        );
      },
    },
    icon('i-bulb'),
    'Pista',
  );
}

// Puzzles de defensa: 1) ver la amenaza, 2) defenderse.
function loadThreat(p) {
  st.solver = game.turn() === 'w' ? 'b' : 'w';
  st.phase = 'wait';
  st.spotMiss = 0;
  st.defMiss = 0;
  board.flip(st.solver);
  board.setPosition(p.fen);
  board.setInteractive(false);
  board.intro();
  setStatus('', `Juegan ${colorName(st.solver)}`, 'Mira la jugada de tu rival…', st.solver);
  setActions();
  const me = st;
  setTimeout(
    () => {
      if (!session || st !== me) return;
      const m = game.move(uciObj(p.last));
      board.setPosition(game.fen(), { last: [m.from, m.to], animate: [m.from, m.to] });
      Sound.play(sfxForSan(m.san));
      const parts = game.fen().split(' ');
      parts[1] = parts[1] === 'w' ? 'b' : 'w';
      parts[3] = '-';
      const ng = new Chess(parts.join(' '));
      const tm = ng.move(uciObj(p.threat));
      st.threatSan = tm ? tm.san : p.threat;
      st.threatCap = tm ? tm.captured : null;
      st.threatMate = p.mate || ng.in_checkmate();
      st.threatCheck = tm ? /[+#]/.test(tm.san) : false;
      const map = parseFen(game.fen());
      st.kingSq = Object.keys(map).find(s => map[s] === st.solver + 'k');
      st.lastSan = m.san;
      st.phase = 'spot';
      board.setPick(sq => onPick(sq));
      setStatus(
        '',
        '¿Qué amenaza tu rival?',
        `Jugó ${es(m.san)}. Toca tu pieza que está en peligro, o la pieza con la que te amenaza.`,
        st.solver,
      );
      setActions(hintBtn(), themeTag());
    },
    reduceMotion ? 250 : 820,
  );
}

function threatWhat() {
  if (st.threatMate) return 'darte mate';
  if (st.threatCap) return `ganar tu ${PIECE_ES[st.threatCap]}`;
  return 'ganar material';
}

// En defensa, tocaste la pieza que crees amenazada.
function onPick(sq) {
  if (!session || st.phase !== 'spot' || st.over) return;
  sessRun();
  const t = st.p.threat,
    okSq = [t.slice(0, 2), t.slice(2, 4)];
  if (st.threatMate || st.threatCheck) okSq.push(st.kingSq);
  if (okSq.includes(sq)) return spotted(true);
  st.mistakes++;
  st.spotMiss++;
  board.shake();
  board.mark(sq, 'bad');
  setTimeout(() => board.clearMarks(['bad']), 650);
  Sound.play('wrong');
  haptic(60);
  if (st.spotMiss >= 2) return spotted(false);
  setStatus(
    'ko',
    'No es eso',
    'Fíjate en la pieza que se acaba de mover: ¿qué ataca ahora? ¿Y qué quedó destapado detrás de ella?',
    st.solver,
  );
}

// Ya se vio la amenaza: ahora toca defenderse.
function spotted(found) {
  st.phase = 'defend';
  board.setPick(null);
  board.clearMarks(['hint']);
  const t = st.p.threat;
  st.threatArrow = [{ from: t.slice(0, 2), to: t.slice(2, 4), color: 'var(--bad)' }];
  board.arrows(st.threatArrow);
  if (found) {
    Sound.play('correct');
    board.mark(t.slice(2, 4), 'bad');
    setTimeout(() => board.clearMarks(['bad']), 900);
  }
  setStatus(
    found ? 'ok' : 'ko',
    found ? '¡Eso es!' : 'Esta era la amenaza',
    `Tu rival amenaza ${es(st.threatSan)} para ${threatWhat()}. Ahora defiéndete: haz una jugada que lo evite.`,
    st.solver,
  );
  board.setInteractive(true);
}

// Tu defensa. Vale cualquiera de las jugadas buenas, no solo la mejor.
async function onThreatMove(from, to, promo, dragged) {
  if (st.phase !== 'defend') return;
  const p = st.p,
    before = game.fen();
  const mv = game.move({ from, to, promotion: promo || 'q' });
  if (!mv) return;
  const uci = from + to + (mv.promotion || '');
  board.setPosition(game.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
  Sound.play(sfxForSan(mv.san));
  if (p.ok.includes(uci)) {
    board.mark(to, 'good');
    return puzzleSolved(
      uci === p.ok[0]
        ? 'Era la mejor defensa.'
        : `La defensa del motor era ${es(sanOf(before, p.ok[0]))}.`,
    );
  }
  const still = (() => {
    const g2 = new Chess(game.fen());
    const r = g2.move(uciObj(p.threat));
    return r ? r.san : null;
  })();
  game.undo();
  board.setInteractive(false);
  await sleep(reduceMotion ? 120 : 380);
  if (!session || st.p !== p) return;
  board.setPosition(before, { last: [p.last.slice(0, 2), p.last.slice(2, 4)] });
  board.arrows(st.threatArrow);
  st.mistakes++;
  st.defMiss++;
  board.shake();
  board.mark(from, 'bad');
  board.mark(to, 'bad');
  setTimeout(() => board.clearMarks(['bad']), 700);
  Sound.play('wrong');
  haptic(70);
  if (st.defMiss >= 2) return failPuzzle();
  board.setInteractive(true);
  setStatus(
    'ko',
    'Eso no lo evita',
    (still ? `Tu rival seguiría con ${es(still)}. ` : 'Tu rival ganaría material de otra forma. ') +
      'Mueve la pieza atacada, defiéndela, tapa la línea o captura al atacante.',
    st.solver,
  );
}

// Tu jugada en un puzzle. Un mate distinto al de la solución también cuenta.
async function onUserMove(from, to, promo, dragged) {
  if (!session || st.over || st.busy) return;
  sessRun();
  if (st.p.type === 'threat') return onThreatMove(from, to, promo, dragged);
  const p = st.p;
  const before = game.fen();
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
      } catch (e) {
        good = false;
      }
      st.busy = false;
    }
    if (!session || st.p !== p) return;
    st.used = uci;
    if (good)
      return puzzleSolved(
        uci === p.best ? null : `También vale. El motor prefería ${es(sanOf(before, p.best))}.`,
      );
    game.undo();
    board.setPosition(before, { last: p.prev ? [p.prev.slice(0, 2), p.prev.slice(2, 4)] : null });
    return wrongMove(from, to);
  }
  const expected = p.moves[st.step];
  if (uci === expected || game.in_checkmate()) {
    board.setPosition(game.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
    Sound.play(sfxForSan(mv.san));
    board.mark(to, 'good');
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
    st.step++;
    board.setInteractive(true);
    setStatus('', 'Tu turno otra vez', 'Remata la idea.', st.solver);
  } else {
    game.undo();
    board.setPosition(before, { last: board.last });
    wrongMove(from, to);
  }
}

// Jugada equivocada: la regresa y te deja intentar otra vez.
function wrongMove(from, to) {
  st.mistakes++;
  board.shake();
  board.mark(from, 'bad');
  board.mark(to, 'bad');
  Sound.play('wrong');
  haptic(70);
  setTimeout(() => board.clearMarks(['bad']), 700);
  if (st.mistakes === 1) {
    board.setInteractive(true);
    setStatus(
      'ko',
      'No es eso',
      'Te queda un intento. Revisa jaques, capturas y amenazas.',
      st.solver,
    );
  } else {
    failPuzzle();
  }
}

// Se acabaron los intentos: muestra la solución.
async function failPuzzle() {
  st.over = true;
  board.setInteractive(false);
  board.setPick(null);
  const p = st.p;
  if (!p.personal)
    setTimeout(() => {
      if (session && st && st.p === p) Mascot.react('puzzle-fail', { themes: p.themes || [] });
    }, 1100);
  if (p.type === 'threat') {
    const best = p.ok[0];
    board.arrows([
      ...(st.threatArrow || []),
      { from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' },
    ]);
    setStatus(
      'ko',
      `Una defensa era ${es(sanOf(game.fen(), best))}`,
      `Tu rival amenazaba ${es(st.threatSan)} para ${threatWhat()}. Lo verás de nuevo en Repaso.`,
      st.solver,
    );
  } else if (p.personal) {
    const san = es(sanOf(game.fen(), p.best));
    board.arrows([{ from: p.best.slice(0, 2), to: p.best.slice(2, 4), color: 'var(--good)' }]);
    mineTell(
      p,
      false,
      null,
      Mascot.enabled() ? 'Así se resolvía' : `La mejor era ${san}`,
      `En la partida jugaste ${es(sanOf(p.fen, p.played))}. Volverá a salir en tu próxima práctica.`,
    );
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
    setStatus(
      'ko',
      'Así se resolvía',
      `Solución: ${sans.join(', ')}. Lo verás de nuevo en Repaso.`,
      st.solver,
    );
  }
  record(0);
  setActions(nextBtn());
}

// Puzzle resuelto: un punto limpio, medio con ayuda.
function puzzleSolved(extra) {
  st.over = true;
  board.setInteractive(false);
  const clean = st.mistakes === 0 && !st.hint;
  const sc = clean ? 1 : 0.5;
  const p = st.p;
  if (p.personal)
    mineTell(
      p,
      true,
      st.used,
      clean ? '¡Correcto!' : 'Resuelto',
      (extra ? extra + ' ' : '') + `En tu partida jugaste ${es(sanOf(p.fen, p.played))}.`,
    );
  else {
    let sub = clean ? 'Resuelto a la primera.' : 'Resuelto con ayuda: cuenta como medio punto.';
    if (p.type === 'threat')
      sub =
        (clean
          ? 'Viste la amenaza y te defendiste. '
          : 'Resuelto con ayuda: cuenta como medio punto. ') + (extra || '');
    else if (session.hideTheme)
      sub +=
        ' Tema: ' +
        p.themes
          .map(x => THEME_ES[x])
          .filter(Boolean)
          .join(', ') +
        '.';
    setStatus('ok', clean ? '¡Correcto!' : 'Resuelto', sub, st.solver);
  }
  // si la solución termina en mate, el rey rival se cae y el tuyo se lleva la corona
  if (game && p.type !== 'threat' && game.in_checkmate())
    board.gameEnd({ winner: st.solver, reason: 'mate', mine: st.solver, quiet: true });
  if (board.last) {
    board.mark(board.last[1], 'good');
    board.burst(board.last[1], true);
  }
  Sound.play('correct', 0.12);
  haptic(18);
  record(sc);
  setActions(nextBtn());
  if (clean && !p.personal && !reduceMotion)
    setTimeout(
      () => {
        if (session && st.p === p && st.over) nextPuzzle();
      },
      p.type === 'threat' ? 2400 : 1500,
    );
}

function nextBtn() {
  const last =
    session.kind === 'infinite'
      ? session.inf.hearts <= 0
      : session.outOfLives || session.i >= session.puzzles.length - 1;
  return h(
    'button',
    { class: 'btn primary', onclick: () => nextPuzzle() },
    last ? 'Ver resultado' : 'Siguiente',
  );
}

function nextPuzzle() {
  if (!session || !st.over) return;
  if (session.kind === 'infinite') {
    const inf = session.inf;
    if (session.leveling) return; // la pantalla de "¡Nivel N!" ya va a cargar el siguiente
    if (inf.hearts <= 0) return finishSession();
    session.puzzles.push(infPick(inf));
    session.i++;
    if (inf.levelUp) {
      inf.levelUp = false;
      return infLevelUp();
    }
    return loadPuzzle();
  }
  if (session.outOfLives || session.i >= session.puzzles.length - 1) return finishSession();
  session.i++;
  loadPuzzle();
}

// Guarda el resultado de un puzzle: rating, repaso, racha, meta y vidas.
function record(sc) {
  const p = st.p;
  session.results[session.i] = sc;
  if (!p.personal) {
    // Elo con K bajo. Con pista o con un error cuenta como fallo para el rating.
    // Puzzles repetidos o de repaso no mueven el rating (no se puede subir memorizando).
    const K = S.ratingN < 20 ? 24 : 12;
    const exp = 1 / (1 + Math.pow(10, (p.rating - S.rating) / 400));
    const wgt = session.kind === 'review' || session.kind === 'reto' || st.seenBefore ? 0 : 1; // el reto entre amigos tampoco mueve el rating
    if (wgt) {
      S.rating = clamp(S.rating + K * ((sc === 1 ? 1 : 0) - exp), 100, 3000);
      S.ratingN++;
    }
    for (const t of p.themes) {
      const ts = S.themeStats[t] || [0, 0];
      ts[0] += sc;
      ts[1] += 1;
      S.themeStats[t] = ts;
    }
    // repaso espaciado: lo fallado (o con ayuda) entra al repaso; al acertarlo en su día sube
    // de caja y al final sale
    if (session.kind === 'review') {
      if (srsHit('p:' + p.id, sc === 1)) {
        S.review = S.review.filter(id => id !== p.id);
        session.graduated = (session.graduated || 0) + 1;
      }
    } else if (sc < 1) {
      if (!S.review.includes(p.id)) S.review.push(p.id);
      S.srs['p:' + p.id] = [0, Date.now()];
    }
    if (S.review.length > 60) {
      for (const id of S.review.slice(0, S.review.length - 60)) delete S.srs['p:' + id];
      S.review = S.review.slice(-60);
    }
  } else {
    const m = S.mine.find(x => x.id === p.id);
    if (m) {
      m.seen = (m.seen || 0) + 1;
      m.wins = sc === 1 ? (m.wins || 0) + 1 : 0;
      if (srsHit('m:' + m.id, sc === 1)) {
        m.mastered = true;
        cntAdd('fixed');
        session.graduated = (session.graduated || 0) + 1;
      }
    }
  }
  if (sc > 0) {
    S.solved++;
    touchStreak();
    weekAdd(1);
  }
  // en un nivel o examen, cada puzzle fallado cuesta una vida; sin vidas, el nivel termina aquí
  if (sc === 0 && (session.kind === 'level' || session.kind === 'skip')) {
    session.lost = (session.lost || 0) + 1;
    if (spendLife() && S.lives <= 0 && session.i < session.puzzles.length - 1)
      session.outOfLives = true;
  }
  if (session.kind === 'infinite') infRecord(sc);
  // tres seguidos sin ayuda: Karen festeja (una vez por sesión)
  session.run = sc === 1 ? (session.run || 0) + 1 : 0;
  // aciertos seguidos: una campanita que sube de tono (en el modo infinito la toca infRecord)
  if (session.kind !== 'infinite' && session.run >= 2) Sound.play('combo', 0.32, session.run - 2);
  if (session.run === 3 && !session.cheered && session.i < session.puzzles.length - 1) {
    session.cheered = true;
    session.cheerNext = true;
  }
  if (session.kind === 'daily') {
    S.daily[session.date] = {
      n: dailyNumber(session.date),
      res: session.results.slice(0, session.i + 1),
      ms: session.msBefore + (Date.now() - session.t0),
      done: false,
    };
    const keys = Object.keys(S.daily).sort();
    while (keys.length > 60) delete S.daily[keys.shift()];
  }
  save();
  renderPips();
}
// 3 estrellas: 5 de 5 sin ayuda. 2: 4.5 puntos. 1 (pasar): 4 puntos. Con ayuda un puzzle vale 0.5.
function starsFor(pts) {
  return pts >= 5 ? 3 : pts >= 4.5 ? 2 : pts >= 4 ? 1 : 0;
}

// Resultado de la serie: estrellas, nivel nuevo, rango y lo que sigue.
function finishSession() {
  if (session.kind === 'infinite') return finishInfinite();
  S.run = null;
  const pts = session.results.reduce((a, b) => a + (b || 0), 0);
  const n = session.puzzles.length;
  let stars = 0,
    passed = true,
    headline = '',
    note = '';
  // perder un nivel sin fallar ningún puzzle (solo con ayudas) también cuesta una vida
  const lostNote = () =>
    hasPlus()
      ? ''
      : session.lost
        ? ` Perdiste ${session.lost} ${session.lost === 1 ? 'vida' : 'vidas'}.`
        : (spendLife(true), ' Perdiste una vida.');
  if (session.outOfLives) {
    passed = false;
    stars = 0;
    headline = 'Te quedaste sin vidas';
    note = `El nivel terminó aquí. Recuperas una vida cada 30 minutos (la siguiente en ${fmtMs(nextLifeIn())}). Mientras tanto, repasa los puzzles que fallaste: no gasta vidas.`;
  } else if (session.kind === 'level' || session.kind === 'skip') {
    stars = starsFor(pts);
    if (session.kind === 'skip') {
      passed = pts >= 4.5;
      if (passed) {
        levelsOf(session.worldKey).forEach((_, i) => {
          const k = session.worldKey + '-' + i;
          S.levels[k] = Math.max(S.levels[k] || 0, 1);
        });
        headline = '¡Mundo superado!';
        note =
          'Desbloqueaste el siguiente mundo. Puedes volver por las 3 estrellas cuando quieras.';
      } else {
        headline = 'Todavía no';
        note =
          'Para saltar el mundo necesitas 4.5 puntos. Juega sus niveles: ahí se aprende el patrón.' +
          lostNote();
        stars = 0;
      }
    } else {
      passed = stars > 0;
      const k = session.worldKey + '-' + session.levelIdx;
      if (passed) {
        S.levels[k] = Math.max(S.levels[k] || 0, stars);
        headline = stars === 3 ? '¡Perfecto!' : '¡Nivel superado!';
        note =
          (stars === 3
            ? 'Cinco de cinco sin ayuda.'
            : 'Para 3 estrellas necesitas 5 de 5 sin pistas ni errores. Si repites, te tocan puzzles nuevos.') +
          (session.lost && !hasPlus()
            ? ` Perdiste ${session.lost} ${session.lost === 1 ? 'vida' : 'vidas'}.`
            : '');
      } else {
        headline = 'Casi';
        note =
          'Para pasar necesitas 4 puntos (cada puzzle sin ayuda vale 1, con ayuda 0.5). Al repetir te tocan puzzles nuevos.' +
          lostNote();
      }
    }
  } else if (session.kind === 'daily') {
    const rec = S.daily[session.date];
    rec.done = true;
    headline = pts >= 5 ? '¡Reto perfecto!' : `Reto #${rec.n} completado`;
    note = 'Comparte tu resultado y vuelve mañana por un reto nuevo.';
    stars = starsFor(pts);
    planMark('daily');
  } else if (session.kind === 'reto') {
    stars = starsFor(pts); // el título y la nota los pone el reto (abajo)
  } else {
    const gr = session.graduated || 0;
    headline =
      session.kind === 'mine'
        ? 'Práctica terminada'
        : session.kind === 'focus'
          ? 'Práctica terminada'
          : 'Repaso terminado';
    note =
      session.kind === 'focus'
        ? 'Parte de tu plan de hoy: no gasta vidas.'
        : (gr ? `¡${gr} ${gr === 1 ? 'salió' : 'salieron'} de tu lista para siempre! ` : '') +
          'Lo que resuelves sin ayuda vuelve en 1, 3 y 7 días; al acertarlo la última vez, sale de la lista. Lo que fallas vuelve pronto.';
    stars = starsFor(pts);
    planMark(session.kind === 'mine' ? 'mine' : session.kind === 'focus' ? 'weak' : 'review');
  }
  S.ratingHist.push([Date.now(), Math.round(S.rating)]);
  if (S.ratingHist.length > 200) S.ratingHist = S.ratingHist.slice(-200);
  save();
  const delta = Math.round(S.rating - session.ratingStart);
  const rankBefore = Math.max(session.rankStart || 0, S.rankMax || 0),
    rankNow = rankEligible(),
    rankUp = rankNow > rankBefore;
  const rp0 = session.rankProgress0 || rankProgress();
  if (rankUp) {
    S.rankMax = rankNow;
    save();
  }
  const rp = rankProgress();
  const root = $('#view-play');
  root.textContent = '';
  const starRow = h('div', { class: 'big-stars', 'aria-label': `${stars} de 3 estrellas` });
  for (let i = 0; i < 3; i++) starRow.append(icon('i-star', i < stars ? 'on' : 'off'));
  const btns = h('div', { class: 'stack' });
  const shareHost = h('div', { class: 'share-host' });
  const s0 = session;
  let verdict = null;
  if (s0.kind === 'reto') {
    const r = retoResult(s0, pts, Date.now() - s0.t0, btns, shareHost);
    headline = r.headline;
    note = r.note;
    verdict = r.verdict;
  }
  const noLives = (s0.kind === 'level' || s0.kind === 'skip') && !hasPlus() && S.lives <= 0;
  if (noLives)
    btns.append(
      h(
        'button',
        { class: 'btn brass', onclick: () => noLivesModal() },
        icon('i-heart'),
        'Sin vidas: ver opciones',
      ),
    );
  if (s0.kind === 'level' && !noLives) {
    const lvCount = levelsOf(s0.worldKey).length;
    const ws = worldState();
    if (passed) {
      let nk = s0.worldKey,
        ni = s0.levelIdx + 1;
      if (ni >= lvCount) {
        const wi = WORLDS.indexOf(s0.worldKey);
        nk = WORLDS[wi + 1];
        ni = 0;
      }
      const nextW = ws.find(w => w.key === nk);
      if (nk && nextW && nextW.unlocked)
        btns.append(
          h(
            'button',
            { class: 'btn primary', onclick: () => startLevel(nk, ni) },
            nk === s0.worldKey ? `Siguiente nivel` : `Empezar ${WORLD_META[nk].name}`,
          ),
        );
    }
    btns.append(
      h(
        'button',
        { class: 'btn', onclick: () => startLevel(s0.worldKey, s0.levelIdx) },
        'Repetir nivel',
      ),
    );
  } else if (s0.kind === 'level') {
    if (S.review.length)
      btns.append(
        h(
          'button',
          { class: 'btn primary', onclick: () => startReview() },
          'Repasar lo que fallaste',
        ),
      );
  } else if (s0.kind === 'daily') {
    btns.append(
      h(
        'button',
        { class: 'btn primary', onclick: () => shareResult(s0.date, shareHost) },
        'Compartir resultado',
      ),
      shareHost,
    );
  } else if (s0.kind === 'mine' && S.mine.some(m => !m.mastered)) {
    const more = s0.mineKey && minePending(s0.mineKey).length;
    btns.append(
      h(
        'button',
        { class: 'btn primary', onclick: () => (more ? startMineKey(s0.mineKey) : startMine()) },
        'Otra ronda',
      ),
    );
  } else if (s0.kind === 'review' && S.review.length) {
    btns.append(
      h('button', { class: 'btn primary', onclick: () => startReview() }, 'Seguir repasando'),
    );
  }
  btns.append(h('button', { class: 'btn', onclick: () => exitSession() }, backLabel()));
  root.append(
    h(
      'div',
      { class: 'result' },
      h(
        'div',
        { class: 'section-title' },
        s0.kind === 'level' ? `${s0.title}, nivel ${s0.levelIdx + 1}` : s0.kicker,
      ),
      starRow,
      h('h2', null, headline),
      h('p', { class: 'muted' }, note),
      h(
        'div',
        { class: 'stat-grid' },
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'v' }, `${pts}/${n}`),
          h('div', { class: 'l' }, 'Puntos'),
        ),
        h(
          'div',
          { class: 'card' },
          h(
            'div',
            {
              class: 'v',
              id: 'rating-delta',
              style: { color: delta > 0 ? 'var(--good)' : delta < 0 ? 'var(--bad)' : 'var(--ink)' },
            },
            delta ? (delta > 0 ? '+' : '') + delta : '0',
          ),
          h('div', { class: 'l' }, 'Rating táctico'),
        ),
        s0.kind === 'daily'
          ? h(
              'div',
              { class: 'card' },
              h('div', { class: 'v' }, fmtClock(S.daily[s0.date].ms || 0)),
              h('div', { class: 'l' }, 'Tiempo'),
            )
          : s0.kind === 'reto'
            ? h(
                'div',
                { class: 'card' },
                h('div', { class: 'v' }, fmtClock(Date.now() - s0.t0)),
                h('div', { class: 'l' }, 'Tiempo'),
              )
            : h(
                'div',
                { class: 'card' + (noLives ? ' empty-lives' : '') },
                h('div', { class: 'v' }, hasPlus() ? '∞' : String(S.lives)),
                h('div', { class: 'l' }, 'Vidas'),
              ),
      ),
      s0.kind === 'daily'
        ? h(
            'div',
            {
              class: 'daily-sq big',
              'aria-label':
                'Resultado: ' +
                s0.results
                  .map(r => (r === 1 ? 'bien' : r === 0.5 ? 'con ayuda' : 'fallado'))
                  .join(', '),
            },
            s0.results.map(r => h('span', { class: resClass(r) })),
          )
        : null,
      h(
        'div',
        { class: 'rank-line' },
        miniPiece(rp.R.p),
        h(
          'div',
          { class: 'track' },
          h('div', {
            class: 'fill',
            id: 'rank-fill',
            style: { width: (rankUp ? 0 : rp0.pct) + '%' },
          }),
        ),
        h('span', null, rankNeedsText(rp)),
      ),
      btns,
    ),
  );
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const f = $('#rank-fill');
      if (f) f.style.width = rp.pct + '%';
    }),
  );
  if (rankUp) setTimeout(() => showAscension(rankNow), 1100);
  else
    setTimeout(() => {
      if (session || Music.view !== 'play' || !$('#view-play .result')) return; // ya salió de la pantalla de resultado
      if (s0.kind === 'daily') Mascot.react('daily-done', { perfect: pts >= 5 });
      else if (s0.kind === 'level' || s0.kind === 'skip')
        Mascot.react(
          !passed
            ? S.lives === 0 && !hasPlus()
              ? 'no-lives'
              : 'level-fail'
            : stars === 3
              ? 'level-perfect'
              : 'level-pass',
        );
    }, 1700);
  if (verdict === 'win') {
    setTimeout(() => celebrate(['--brass', '--violet', '--good', '#ffffff'], 110), 350);
    Sound.play('gameWin', 0.2);
  } else if (verdict === 'loss') Sound.play('gameLose', 0.2);
  if (delta) countUp($('#rating-delta'), delta, v => (delta > 0 ? '+' : '−') + Math.abs(v));
  if (stars > 0 && passed) {
    for (let i = 0; i < stars; i++) Sound.play('star', 0.08 + i * 0.15, i);
    if (stars === 3 || (s0.kind === 'skip' && passed)) {
      setTimeout(
        () =>
          celebrate([
            '--brass',
            '--sq-light',
            '--sq-dark',
            s0.worldKey ? WORLD_META[s0.worldKey].color.slice(4, -1) : '--good',
          ]),
        420,
      );
      Sound.play('brilliant', 0.55);
    }
  } else if (s0.kind === 'level' || s0.kind === 'skip') Sound.play('lose', 0.1);
  else Sound.play('done', 0.1);
  session = null;
  renderChips();
}
// fin de una partida del modo infinito: récord, nivel alcanzado y racha
function finishInfinite() {
  const s0 = session,
    inf = s0.inf,
    I = S.inf;
  I.total += inf.solved;
  S.ratingHist.push([Date.now(), Math.round(S.rating)]);
  if (S.ratingHist.length > 200) S.ratingHist = S.ratingHist.slice(-200);
  save();
  const record = inf.solved > inf.bestBefore && inf.solved > 0;
  const delta = Math.round(S.rating - s0.ratingStart);
  const rankBefore = Math.max(s0.rankStart || 0, S.rankMax || 0),
    rankNow = rankEligible(),
    rankUp = rankNow > rankBefore;
  const rp0 = s0.rankProgress0 || rankProgress();
  if (rankUp) {
    S.rankMax = rankNow;
    save();
  }
  const rp = rankProgress();
  const res = { solved: inf.solved, level: inf.level, bestRun: inf.bestRun };
  const root = $('#view-play');
  root.textContent = '';
  const shareHost = h('div', { class: 'share-host' });
  const headline = record
    ? '¡Nuevo récord!'
    : inf.solved
      ? `Llegaste al nivel ${inf.level}`
      : 'Se acabaron los corazones';
  const note =
    record && inf.bestBefore
      ? `Tu marca anterior era de ${inf.bestBefore} puzzle${inf.bestBefore === 1 ? '' : 's'}.`
      : record
        ? 'Tu primera marca. Ahora a superarla.'
        : I.best
          ? `Tu récord sigue en ${I.best} puzzle${I.best === 1 ? '' : 's'} (nivel ${I.bestLv}). Los que fallaste ya están en Repaso.`
          : 'Los que fallaste ya están en Repaso para practicarlos sin prisa.';
  const btns = h(
    'div',
    { class: 'stack' },
    h('button', { class: 'btn primary', onclick: () => startInfinite() }, 'Jugar otra vez'),
    inf.solved
      ? h(
          'button',
          { class: 'btn', onclick: () => shareResult(null, shareHost, infShareText(res)) },
          'Compartir',
        )
      : null,
    shareHost,
    h('button', { class: 'btn', onclick: () => exitSession() }, backLabel()),
  );
  root.append(
    h(
      'div',
      { class: 'result inf-result' + (record ? ' record' : '') },
      h('div', { class: 'section-title' }, 'Modo infinito'),
      h(
        'div',
        { class: 'inf-score' },
        infinitySvg('inf-svg big'),
        h('div', { class: 'n', id: 'inf-n' }, String(inf.solved)),
        h('div', { class: 'l' }, inf.solved === 1 ? 'puzzle resuelto' : 'puzzles resueltos'),
      ),
      h('h2', null, headline),
      h('p', { class: 'muted' }, note),
      h(
        'div',
        { class: 'stat-grid' },
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'v' }, String(inf.level)),
          h('div', { class: 'l' }, 'Nivel'),
        ),
        h(
          'div',
          { class: 'card' },
          h(
            'div',
            {
              class: 'v',
              id: 'rating-delta',
              style: { color: delta > 0 ? 'var(--good)' : delta < 0 ? 'var(--bad)' : 'var(--ink)' },
            },
            delta ? (delta > 0 ? '+' : '') + delta : '0',
          ),
          h('div', { class: 'l' }, 'Rating táctico'),
        ),
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'v' }, String(inf.bestRun)),
          h('div', { class: 'l' }, 'Mejor racha'),
        ),
      ),
      h(
        'div',
        { class: 'rank-line' },
        miniPiece(rp.R.p),
        h(
          'div',
          { class: 'track' },
          h('div', {
            class: 'fill',
            id: 'rank-fill',
            style: { width: (rankUp ? 0 : rp0.pct) + '%' },
          }),
        ),
        h('span', null, rankNeedsText(rp)),
      ),
      btns,
    ),
  );
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const f = $('#rank-fill');
      if (f) f.style.width = rp.pct + '%';
    }),
  );
  countUp($('#inf-n'), inf.solved, v => String(v), 900);
  if (delta) countUp($('#rating-delta'), delta, v => (delta > 0 ? '+' : '−') + Math.abs(v));
  if (record) {
    setTimeout(
      () => celebrate(['--brass', '--w-mate1', '--w-fork', '--w-hanging', '--w-mate2', '--w-pin']),
      380,
    );
    Sound.play('brilliant', 0.4);
  } else Sound.play(inf.solved ? 'done' : 'lose', 0.1);
  if (rankUp) setTimeout(() => showAscension(rankNow), 1300);
  else
    setTimeout(() => {
      if (session || Music.view !== 'play' || !$('#view-play .result')) return;
      Mascot.react(record ? 'inf-record' : 'inf-end', { n: inf.solved });
    }, 1700);
  session = null;
  renderChips();
}
