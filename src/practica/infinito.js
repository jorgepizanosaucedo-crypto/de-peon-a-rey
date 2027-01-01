// Modo infinito.
// Puzzles sin fin de todos los mundos. La dificultad sube un poco con cada acierto; hay 3
// corazones por partida
// (no gasta las vidas del mapa) y cada 5 resueltos subes de nivel y recuperas un corazón.
const INF_HEARTS = 3,
  INF_PER_LEVEL = 5,
  INF_STEP = 22;
let INF_ALL = null;
function infStartRating() {
  return clamp(Math.round(S.rating) - 250, 550, 1350);
}

// Siguiente puzzle del modo infinito: cerca de la dificultad actual y sin repetir mundo.
function infPick(inf) {
  INF_ALL = INF_ALL || Object.values(PUZ);
  const t = inf.base + inf.solved * INF_STEP,
    seen = S.seen || {};
  let c = [];
  for (const w of [80, 150, 260, 600]) {
    c = INF_ALL.filter(p => !inf.used.has(p.id) && Math.abs(p.rating - t) <= w);
    if (c.length >= 4) break;
  }
  if (!c.length) {
    inf.used.clear();
    c = INF_ALL.slice();
  }
  // variedad: nunca el mismo mundo dos veces seguidas y, si se puede, puzzles que no has visto
  const other = c.filter(p => p.world !== inf.lastWorld);
  if (other.length) c = other;
  const fresh = c.filter(p => !seen[p.id]);
  if (fresh.length >= 2) c = fresh;
  const p = c[Math.floor(Math.random() * c.length)];
  inf.used.add(p.id);
  inf.lastWorld = p.world;
  return p;
}

// Empieza el modo infinito. Gasta una vida.
function startInfinite() {
  if (schoolGated()) {
    toast('El modo infinito se abre al terminar lo básico en la Escuela.');
    return;
  }
  if (!canPlayLevels()) {
    noLivesModal();
    return;
  }
  if (spendLife(true))
    toast(
      `Usaste una vida para el modo infinito. Te ${S.lives === 1 ? 'queda' : 'quedan'} ${S.lives}.`,
    );
  const inf = {
    hearts: INF_HEARTS,
    solved: 0,
    level: 1,
    base: infStartRating(),
    used: new Set(),
    lastWorld: null,
    run: 0,
    bestRun: 0,
    lvlRes: [],
    bestBefore: S.inf.best,
    bestLvBefore: S.inf.bestLv,
  };
  S.inf.runs++;
  save();
  startSession({
    kind: 'infinite',
    inf,
    kicker: 'Modo infinito',
    title: 'Nivel 1',
    puzzles: [infPick(inf)],
    hideTheme: true,
  });
}

function infHearts(anim) {
  const inf = session && session.inf;
  if (!inf) return null;
  const el = h('span', {
    class: 'chip inf-hearts' + (anim === 'lose' ? ' hurt' : ''),
    id: 'inf-hearts',
    role: 'img',
    'aria-label': `${inf.hearts} de ${INF_HEARTS} corazones`,
  });
  for (let k = 0; k < INF_HEARTS; k++) {
    const full = k < inf.hearts;
    const ic = icon(full ? 'i-heart' : 'i-heart-o', 'heart' + (full ? '' : ' empty'));
    if (anim === 'lose' && k === inf.hearts) ic.classList.add('lost');
    if (anim === 'gain' && k === inf.hearts - 1) ic.classList.add('gained');
    el.append(ic);
  }
  return el;
}

function updateInfHearts(anim) {
  const old = $('#inf-hearts'),
    el = infHearts(anim);
  if (old && el) old.replaceWith(el);
}
// lo que pasa al resolver o fallar: corazones, racha, nivel y récord
function infRecord(sc) {
  const inf = session.inf;
  if (sc > 0) {
    inf.solved++;
    inf.lvlRes.push(sc);
    inf.run = sc === 1 ? inf.run + 1 : 0;
    inf.bestRun = Math.max(inf.bestRun, inf.run);
    if (inf.run >= 2) Sound.play('combo', 0.32, inf.run - 2);
    if (inf.lvlRes.length >= INF_PER_LEVEL) {
      inf.level++;
      inf.lvlRes = [];
      inf.levelUp = true;
      inf.healed = inf.hearts < INF_HEARTS;
      if (inf.healed) inf.hearts++;
    }
    if (inf.run > 0 && inf.run % 5 === 0) session.cheerNext = true;
    if (inf.solved > S.inf.best) {
      if (inf.bestBefore > 0 && !inf.recordShown) {
        inf.recordShown = true;
        inf.flashRecord = true;
      }
      S.inf.best = inf.solved;
      S.inf.bestLv = inf.level;
    }
    S.inf.bestRun = Math.max(S.inf.bestRun, inf.bestRun);
  } else {
    inf.run = 0;
    inf.hearts = Math.max(0, inf.hearts - 1);
    updateInfHearts('lose');
    haptic([40, 60, 40]);
    Sound.play('heartloss', 0.05);
  }
}
// pantalla breve de "¡Nivel N!" entre puzzles
function infLevelUp() {
  const inf = session.inf,
    s0 = session;
  const t = $('#play-title');
  if (t) t.textContent = 'Nivel ' + inf.level;
  if (inf.healed) updateInfHearts('gain');
  const host = $('#board-host .board-wrap');
  if (reduceMotion || !host) {
    loadPuzzle();
    return;
  }
  s0.leveling = true;
  setActions();
  board.setInteractive(false);
  const ov = h(
    'div',
    { class: 'lvl-up', 'aria-hidden': 'true' },
    h('div', { class: 'lu-k' }, 'Subiste al'),
    h('div', { class: 'lu-n' }, 'Nivel ' + inf.level),
    inf.healed
      ? h('div', { class: 'lu-h' }, icon('i-heart', 'heart'), '+1 corazón')
      : h('div', { class: 'lu-h muted-h' }, 'Más difícil…'),
  );
  host.append(ov);
  Sound.play('levelup', 0.02);
  if (inf.healed) Sound.play('heartgain', 0.55);
  celebrate(['--brass', '--w-mate1', '--w-fork', '--w-hanging', '--w-mate2'], 46);
  if (Math.random() < 0.6) s0.sayNext = { kind: 'inf-level', lv: inf.level };
  setTimeout(() => {
    ov.classList.add('out');
  }, 1250);
  setTimeout(() => {
    ov.remove();
    if (session === s0) loadPuzzle();
  }, 1500);
}

function infShareText(r) {
  const R = rankOf();
  let t = `De Peón a Rey · Modo infinito ∞\nNivel ${r.level} · ${r.solved} puzzle${r.solved === 1 ? '' : 's'}`;
  if (r.bestRun >= 3) t += ` · 🔥 ${r.bestRun} seguidos`;
  t += `\n${R.sym} ${R.name}`;
  const link = publicLink();
  if (link) t += `\n${link}`;
  return t;
}
// tarjeta del mapa: ∞ animado con los colores de los mundos
function infinitySvg(cls, vb = '1.5 6.5 21 11') {
  const s = svgEl('svg', { class: cls || 'inf-svg', viewBox: vb, 'aria-hidden': 'true' });
  const d =
    'M12 12C14 8.8 15.8 8 17.5 8A4 4 0 0 1 17.5 16C15.8 16 14 15.2 12 12C10 8.8 8.2 8 6.5 8A4 4 0 0 0 6.5 16C8.2 16 10 15.2 12 12Z';
  s.append(
    svgEl('path', { class: 'inf-base', d, pathLength: 100 }),
    svgEl('path', { class: 'inf-run', d, pathLength: 100 }),
    svgEl('path', { class: 'inf-run r2', d, pathLength: 100 }),
  );
  return s;
}

// Tarjeta del modo infinito con tu récord.
function infCard() {
  const gated = schoolGated(),
    I = S.inf;
  return h(
    'div',
    { class: 'card inf-card' + (gated ? ' locked' : '') },
    h('div', { class: 'inf-bg', 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'inf-txt' },
      h('div', { class: 'inf-k' }, 'Modo infinito'),
      h('h3', null, 'Todos los mundos, sin final'),
      h(
        'p',
        { class: 'inf-meta' },
        gated
          ? 'Se abre al terminar lo básico en la Escuela.'
          : I.best
            ? [
                'Tu récord: ',
                h('strong', null, `${I.best} puzzle${I.best === 1 ? '' : 's'}`),
                ` (nivel ${I.bestLv})`,
              ]
            : 'Tres corazones. Cada 5 puzzles subes de nivel y se pone más difícil.',
      ),
      h(
        'button',
        { class: 'btn small inf-btn', disabled: gated, onclick: () => startInfinite() },
        I.best ? 'Superar mi récord' : 'Jugar',
      ),
    ),
    infinitySvg('inf-svg'),
  );
}
