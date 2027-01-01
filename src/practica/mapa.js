// Mapa.
function renderMap(scroll) {
  renderChips();
  const root = $('#view-map');
  root.textContent = '';
  const ws = worldState(),
    gated = schoolGated();
  if (gated) root.append(schoolCta());
  const out = livesNotice();
  if (out) root.append(out);
  root.append(mapIndex(ws));
  const cutWorlds = root.children.length;
  let currentNode = null;
  ws.forEach((w, wi) => {
    const meta = WORLD_META[w.key];
    const sec = h('section', {
      class: 'world' + (w.unlocked ? '' : ' locked'),
      id: 'world-' + w.key,
      style: { '--wc': meta.color },
    });
    const doneCount = w.stars.filter(s => s > 0).length;
    const banner = h(
      'div',
      { class: 'world-banner' },
      miniPiece(meta.piece, 'wb-piece'),
      h(
        'div',
        { class: 'wb-top' },
        h('span', null, `Mundo ${wi + 1}`),
        h(
          'span',
          { class: 'wb-count', title: 'Niveles superados' },
          w.done
            ? w.stars.every(x => x === 3)
              ? '3 estrellas en todo'
              : 'Completo'
            : `${doneCount} de ${w.lv.length}`,
        ),
      ),
      h('h2', null, meta.name),
      h('p', null, meta.blurb),
    );
    const rowBtns = h('div', { class: 'wb-row' });
    const open = !!S.lessonsOpen[w.key];
    rowBtns.append(
      h(
        'button',
        {
          class: 'btn small',
          'aria-expanded': open ? 'true' : 'false',
          onclick: () => {
            S.lessonsOpen[w.key] = !open;
            save();
            renderMap();
          },
        },
        open ? 'Ocultar lección' : 'Ver lección',
      ),
    );
    if (w.unlocked && !w.done && w.current >= 0 && w.lv.length >= 3) {
      rowBtns.append(
        h('button', { class: 'btn small', onclick: () => startSkip(w.key) }, 'Examen para saltar'),
      );
    }
    if (!w.unlocked)
      rowBtns.append(
        h(
          'span',
          { class: 'prog' },
          gated
            ? 'Se abre al terminar lo básico en la Escuela'
            : 'Completa el mundo anterior para abrirlo',
        ),
      );
    banner.append(
      rowBtns,
      h(
        'div',
        {
          class: 'wb-bar',
          role: 'progressbar',
          'aria-label': 'Niveles superados',
          'aria-valuemin': 0,
          'aria-valuemax': w.lv.length,
          'aria-valuenow': doneCount,
        },
        h('i', { style: { width: (100 * doneCount) / w.lv.length + '%' } }),
      ),
    );
    sec.append(banner);
    if (open) {
      sec.append(
        h(
          'div',
          { class: 'card lesson' },
          h('h3', null, 'Cómo detectarla'),
          h(
            'ul',
            null,
            meta.lesson.map(t => h('li', null, t)),
          ),
        ),
      );
    }

    // sendero de niveles
    const ROW = 96,
      OFF = [0, 0.55, 0.85, 0.55, 0, -0.55, -0.85, -0.55];
    // con espacio, el sendero va y viene de cinco en cinco, como las filas de un tablero; en
    // teléfonos baja en zigzag
    const snake = wideTrail.matches,
      PER = 5,
      n = w.lv.length,
      H = (snake ? Math.ceil(n / PER) * 112 : n * ROW) + 10;
    const trail = h('div', {
      class: 'trail' + (snake ? ' snake' : ''),
      style: { height: H + 'px' },
    });
    const pts = w.lv.map((_, i) => {
      if (!snake) return [50 + OFF[i % 8] * 30, i * ROW + 36];
      const r = Math.floor(i / PER),
        c = i % PER;
      return [10 + 20 * (r % 2 ? PER - 1 - c : c), r * 112 + 40];
    });
    const leg = i => {
      const [x0, y0] = pts[i - 1],
        [x1, y1] = pts[i];
      if (!snake) return ` C${x0} ${y0 + ROW / 2} ${x1} ${y1 - ROW / 2} ${x1} ${y1}`;
      const b = x0 > 50 ? 9 : -9;
      return y0 === y1
        ? ` L${x1} ${y1}`
        : ` C${x0 + b} ${y0 + 12} ${x1 + b} ${y1 - 12} ${x1} ${y1}`;
    };
    const path = svgEl('svg', {
      class: 'path',
      viewBox: `0 0 100 ${H}`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
    });
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) d += leg(i);
    path.append(svgEl('path', { d, 'vector-effect': 'non-scaling-stroke' }));
    // el tramo ya recorrido se pinta con el color del mundo y sus puntitos avanzan hacia tu casilla
    const upto = w.done
      ? n - 1
      : w.current >= 0
        ? w.current
        : w.stars.reduce((m, s2, k) => (s2 ? k : m), 0);
    if (w.unlocked && upto > 0) {
      let dd = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i <= upto; i++) dd += leg(i);
      path.append(svgEl('path', { class: 'walked', d: dd, 'vector-effect': 'non-scaling-stroke' }));
    }
    trail.append(path);
    w.lv.forEach((lv, i) => {
      const stars = w.stars[i];
      const locked = !w.unlocked || (!stars && i !== w.current);
      const isCur = i === w.current;
      const avg = Math.round(lv.reduce((a, p) => a + p.rating, 0) / lv.length / 50) * 50;
      const node = h('button', {
        class:
          'node' + (stars ? ' done' : '') + (isCur ? ' current' : '') + (locked ? ' locked' : ''),
        style: { left: pts[i][0] + '%', top: pts[i][1] - (isCur ? 36 : 30) + 'px', '--i': i },
        'aria-label': `Nivel ${i + 1}${stars ? ', ' + stars + ' estrellas' : ''}${locked ? ', bloqueado' : ''}`,
        'aria-disabled': locked ? 'true' : null,
        onclick: () => (locked ? lockedNode(node, w, gated) : startLevel(w.key, i)),
      });
      node.append(
        h('span', { class: 'disc' }, locked ? icon('i-lock') : isCur ? '' : String(i + 1)),
      );
      const st = h('span', { class: 'stars' });
      if (stars)
        for (let k = 0; k < 3; k++) {
          const s = icon('i-star', k < stars ? 'lit' : null);
          s.style.color = k < stars ? 'var(--brass)' : 'var(--line)';
          st.append(s);
        }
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
  // nivel secreto: el duelo de Karen aparece al final del mapa cuando ya terminaste todo (y
  // viste la cinemática)
  const ready = allDone && duelReady();
  if (ready && S.duel.seen) root.append(duelSecretSection());
  else if (allDone)
    root.append(
      h(
        'div',
        { class: 'notice good' },
        h('strong', null, '¡Completaste todos los mundos! '),
        ready
          ? 'Lo lograste todo.'
          : 'Sigue con tus errores personales y repasa los niveles para conseguir 3 estrellas. Y si también terminas todas las lecciones de la Escuela… algo va a pasar.',
      ),
    );
  root.append(
    h(
      'p',
      { class: 'credits' },
      'Los números junto a cada nivel son la dificultad estimada (escala de rating). Pierdes una vida por cada puzzle fallado y si sales a la mitad de un nivel. Se recuperan solas: una cada 30 minutos.',
    ),
  );
  colSplit(root, 'cols-map', [0, cutWorlds]).firstChild.classList.add('stick');
  stickCol();
  revealOnScroll(root);
  duelMaybeIntro();
  if (tokenHopPending && currentNode) {
    const go = tokenHopPending;
    tokenHopPending = null;
    setTimeout(() => {
      if (Music.view !== 'map' || !currentNode.isConnected) return;
      currentNode.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(go, 520);
    }, 60);
  } else if (scroll && currentNode && Object.keys(S.levels).length)
    currentNode.scrollIntoView({ block: 'center' }); // el mapa se abre en tu nivel
  tokenHopPending = null;
}

// Casilla bloqueada: se sacude y explica qué falta (en vez de no hacer nada)
function lockedNode(node, w, gated) {
  const disc = node.querySelector('.disc');
  if (disc) {
    disc.classList.remove('nope');
    void disc.offsetWidth;
    disc.classList.add('nope');
  }
  Sound.play('nope');
  haptic(25);
  toast(
    gated
      ? 'Se abre al terminar lo básico en la Escuela.'
      : !w.unlocked
        ? 'Completa el mundo anterior para abrir este.'
        : `Primero supera el nivel ${w.current + 1}.`,
  );
}
// Los niveles y mundos aparecen con un saltito cuando entran a la pantalla
let revealIO = null;

// Los niveles aparecen conforme bajas.
function revealOnScroll(root) {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  if (revealIO) revealIO.disconnect();
  revealIO = new IntersectionObserver(
    entries => {
      let k = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.style.setProperty('--d', k++ * 55 + 'ms');
        e.target.classList.add('in');
        revealIO.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.12 },
  );
  for (const el of root.querySelectorAll('.node, .world-banner')) {
    el.classList.add('rv');
    revealIO.observe(el);
  }
}
// Tu pieza de rango se para en la casilla del siguiente nivel; cuando avanzas, salta hasta ella.
const TOKEN_AT = {};
let tokenHopPending = null;

// Pone tu pieza en el nivel actual; si avanzaste, salta desde el anterior.
function placeToken(trail, key, pts, cur) {
  const at = (i, el) => {
    el.style.left = pts[i][0] + '%';
    el.style.top = pts[i][1] - 30 + 'px';
  };
  const tok = h(
    'div',
    { class: 'token', 'aria-hidden': 'true' },
    h('div', { class: 'tk' }, miniPiece(rankOf().p, 'tk-pc')),
  );
  const from = TOKEN_AT[key];
  TOKEN_AT[key] = cur;
  trail.append(tok);
  if (from == null || reduceMotion) {
    at(cur, tok);
    if (from == null && !reduceMotion) tok.classList.add('drop');
    return;
  }
  if (from === cur) {
    at(cur, tok);
    return;
  }
  at(from, tok);
  tokenHopPending = () => {
    if (!tok.isConnected) return;
    tok.classList.add('hop');
    at(cur, tok);
    Sound.play('move');
    setTimeout(() => tok.classList.remove('hop'), 800);
  };
}

function startLevel(key, i) {
  if (!canPlayLevels()) {
    noLivesModal();
    return;
  }
  const meta = WORLD_META[key];
  startSession({
    kind: 'level',
    worldKey: key,
    levelIdx: i,
    kicker: `Nivel ${i + 1} de ${levelsOf(key).length}`,
    title: meta.name,
    puzzles: pickPuzzles(levelsOf(key)[i]),
    hideTheme: key === 'mix',
  });
}

function startSkip(key) {
  if (!canPlayLevels()) {
    noLivesModal();
    return;
  }
  const lv = levelsOf(key);
  const hard = pickPuzzles(lv.slice(-3).flat());
  startSession({
    kind: 'skip',
    worldKey: key,
    kicker: 'Examen para saltar',
    title: WORLD_META[key].name,
    puzzles: hard,
    hideTheme: key === 'mix',
  });
}

// Repaso de los puzzles que toca ver hoy.
function startReview() {
  // repaso espaciado: primero lo que toca hoy (lo más atrasado primero)
  const list = srsOrder(
    S.review.filter(id => PUZ[id]),
    id => 'p:' + id,
  )
    .slice(0, 5)
    .map(id => PUZ[id]);
  if (!list.length) return;
  startSession({
    kind: 'review',
    kicker: 'Repaso',
    title: 'Puzzles fallados',
    puzzles: list,
    hideTheme: true,
  });
}
// key: un tipo de error (piezas sin defensa, mates…) para practicar solo esos
function startMine(only, key) {
  const pool =
    only || srsOrder(shuffle(S.mine.filter(m => !m.mastered)), m => 'm:' + m.id).slice(0, 5);
  if (!pool.length) return;
  startSession({
    kind: 'mine',
    kicker: 'Tus partidas',
    title: key ? DG_NAME[key] : 'Corrige tus errores',
    mineKey: key || null,
    puzzles: pool.map(m => Object.assign({ personal: true }, m)),
    hideTheme: true,
  });
}
// Al terminar un error de tus partidas, Karen explica qué pasó (si está apagada, la explicación va
// en el texto).
function mineTell(p, solved, uci, title, fallback) {
  const r = mineExplain(p, solved, uci);
  if (Mascot.enabled()) {
    setStatus(solved ? 'ok' : 'ko', title, solved ? '' : null, st.solver);
    Mascot.sayInline(r.text, { mood: r.mood, prop: 'glasses' });
    // en pantallas bajas la explicación queda debajo del botón: se acerca para que se lea
    setTimeout(() => {
      const n = $('#view-play .k-note');
      if (n && n.getBoundingClientRect().bottom > innerHeight)
        n.scrollIntoView({ block: 'end', behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 350);
  } else setStatus(solved ? 'ok' : 'ko', title, r.text || fallback, st.solver);
}
