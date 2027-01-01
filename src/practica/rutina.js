/* Entrenamiento de todos los días: vidas y Pase de apoyo, repaso espaciado, el plan de hoy,
   la meta de la semana, la racha y los logros. */

// Vidas y Pase de apoyo.
// Cada puzzle fallado en un nivel o examen cuesta una vida, igual que salir a la mitad (también al
// cerrar la pestaña)
// o perder un nivel sin fallar ninguno. Empezar el modo infinito también usa una. Lo demás no
// gasta vidas:
// el repaso, tus errores, el reto diario, la Escuela, las partidas contra Karen y el duelo.
let PLUS = null; // { uid, until } del Pase de apoyo. Lo escribe el creador en la cuenta; la app solo lo lee.
const PLUS_KEY = 'peonarey.plus';
const DEV_KEY = 'peonarey.dev'; // identifica este navegador (para cobrar la vida de un nivel abandonado solo aquí)
function devId() {
  try {
    let d = localStorage.getItem(DEV_KEY);
    if (!d) {
      d = Math.random().toString(36).slice(2, 12);
      localStorage.setItem(DEV_KEY, d);
    }
    return d;
  } catch (e) {
    return 'x';
  }
}

function hasPlus() {
  return !!(PLUS && PLUS.until > Date.now() && (!S.owner || PLUS.uid === S.owner));
}

function plusFromCache() {
  try {
    const x = JSON.parse(localStorage.getItem(PLUS_KEY) || 'null');
    if (x && typeof x.uid === 'string' && Number.isFinite(+x.until))
      PLUS = { uid: x.uid, until: +x.until };
  } catch (e) {
    PLUS = null;
  }
}
// El documento supporters/{uid} solo lo puede leer su dueño y nadie lo puede escribir desde la app
// (reglas de Firestore).
async function loadPlus(uid) {
  try {
    const x = await Auth.fb.firestore().collection('supporters').doc(uid).get();
    const d = x.exists ? x.data() : null;
    const u =
      d && d.until ? (typeof d.until.toMillis === 'function' ? d.until.toMillis() : +d.until) : 0;
    const was = hasPlus();
    PLUS = u ? { uid, until: u } : null;
    try {
      if (PLUS) localStorage.setItem(PLUS_KEY, JSON.stringify(PLUS));
      else localStorage.removeItem(PLUS_KEY);
    } catch (e) {
      /* sin almacenamiento */
    }
    if (hasPlus() && !was) {
      renderChips();
      if (!session && currentTab === 'home') renderHome();
    }
    if (hasPlus() && !S.plusThanked) {
      S.plusThanked = true;
      save();
      setTimeout(
        () =>
          Mascot.say(
            '¡Gracias por apoyar De Peón a Rey! Tus vidas ya no tienen límite. Esto me ayuda muchísimo.',
            { mood: 'cheer', emote: 'heart', prop: 'crown', gap: 0 },
          ),
        1200,
      );
    }
  } catch (e) {
    /* sin conexión o sin permiso: se queda lo guardado */
  }
}

function canPlayLevels() {
  syncLives();
  return hasPlus() || S.lives > 0;
}
// Gasta una vida (con el corazón que se rompe). Devuelve false si tienes el Pase de apoyo.
function spendLife(quiet) {
  if (hasPlus()) return false;
  loseLife();
  if (!quiet) heartBreakFx();
  return true;
}

// Animación del corazón que se rompe.
function heartBreakFx() {
  Sound.play('heartbreak');
  haptic([40, 40, 80]);
  if (reduceMotion) return;
  const host = $('#board-host') || $('#chips');
  const r = host
    ? host.getBoundingClientRect()
    : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const half = d =>
    svgN(
      'svg',
      { viewBox: '0 0 100 90', class: 'hb-half ' + d },
      svgEl('path', {
        d: 'M50 86 C20 64 2 46 2 26 C2 12 13 2 27 2 C37 2 45 8 50 16 C55 8 63 2 73 2 C87 2 98 12 98 26 C98 46 80 64 50 86Z',
      }),
      svgEl('path', { class: 'hb-shine', d: 'M22 16 C14 18 10 26 12 34', fill: 'none' }),
    );
  const fx = h(
    'div',
    {
      class: 'hb-fx',
      'aria-hidden': 'true',
      style: { left: r.left + r.width / 2 + 'px', top: r.top + Math.min(r.height / 2, 220) + 'px' },
    },
    half('l'),
    half('r'),
    h('span', { class: 'hb-crack' }),
    h('span', { class: 'hb-n' }, '−1'),
  );
  for (let i = 0; i < 8; i++)
    fx.append(
      h('i', {
        class: 'hb-bit',
        style: {
          '--a': i * 45 + Math.random() * 20 + 'deg',
          '--d': 40 + Math.random() * 50 + 'px',
        },
      }),
    );
  document.body.append(fx);
  setTimeout(() => fx.remove(), 1500);
}

// Vidas de la barra, con el tiempo para la siguiente.
function lifeChipEl() {
  if (hasPlus())
    return h(
      'button',
      {
        class: 'chip chip-btn plus-chip',
        type: 'button',
        title: 'Pase de apoyo: vidas sin límite',
        'aria-label': 'Vidas sin límite (Pase de apoyo)',
        onclick: () => openSupport(),
      },
      icon('i-heart', 'heart'),
      h('span', { class: 'inf-sym' }, '∞'),
    );
  const life = h(
    'button',
    {
      class: 'chip chip-btn life-chip',
      type: 'button',
      title: 'Vidas',
      'aria-label': `${S.lives} vidas${S.lives < MAX_LIVES ? ', la siguiente en ' + fmtMs(nextLifeIn()) : ''}`,
      onclick: () => (S.lives < MAX_LIVES ? livesInfo() : toast('Tienes todas tus vidas.')),
    },
    icon('i-heart', 'heart'),
    String(S.lives),
  );
  if (S.lives < MAX_LIVES) life.append(h('span', { class: 'sub' }, fmtMs(nextLifeIn())));
  return life;
}
// Cuando no quedan vidas: cuánto falta, qué puedes hacer gratis mientras tanto y el Pase de apoyo.
function noLivesModal() {
  syncLives();
  for (const old of $$('.modal')) old.remove();
  const fig = Mascot.enabled() ? new KarenFig(KHEAD) : null;
  if (fig) fig.pose({ mood: 'sleepy', prop: 'nightcap', emote: 'zzz' });
  const cd = h('strong', { class: 'mono nl-cd' }, fmtMs(nextLifeIn()));
  const t = setInterval(() => {
    if (!cd.isConnected) return clearInterval(t);
    syncLives();
    if (S.lives > 0) {
      clearInterval(t);
      close();
      toast('¡Recuperaste una vida!');
      refreshAll();
      return;
    }
    cd.textContent = fmtMs(nextLifeIn());
  }, 1000);
  const close = () => {
    ov.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = e => {
    if (e.key === 'Escape') close();
  };
  const go = fn => () => {
    close();
    fn();
  };
  const hearts = h(
    'div',
    { class: 'nl-hearts', 'aria-hidden': 'true' },
    Array.from({ length: MAX_LIVES }, () => icon('i-heart-o', 'nl-h')),
  );
  const dueN = srsDueCount('p') + minePending().filter(m => srsDue('m:' + m.id)).length;
  const ov = h(
    'div',
    {
      class: 'modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'nl-t',
      onclick: e => {
        if (e.target === ov) close();
      },
    },
    h(
      'div',
      { class: 'modal-card nl-card' },
      fig ? h('div', { class: 'nl-face', 'aria-hidden': 'true' }, fig.body) : null,
      hearts,
      h('h2', { id: 'nl-t' }, 'Te quedaste sin vidas'),
      h('p', { class: 'muted' }, 'Recuperas una cada 30 minutos. La siguiente llega en ', cd, '.'),
      h('p', { class: 'nl-free' }, 'Mientras tanto, esto no gasta vidas:'),
      h(
        'div',
        { class: 'stack' },
        dueN
          ? h(
              'button',
              {
                class: 'btn primary',
                onclick: go(() => (srsDueCount('p') ? startReview() : startMineKey(null))),
              },
              icon('i-target'),
              `Repasar tus errores (${dueN} para hoy)`,
            )
          : null,
        !(S.daily[todayStr()] && S.daily[todayStr()].done)
          ? h('button', { class: 'btn', onclick: go(() => startDaily()) }, 'Reto diario')
          : null,
        h(
          'button',
          { class: 'btn', onclick: go(() => setTab('arena')) },
          'Jugar una partida contra Karen',
        ),
        h(
          'button',
          { class: 'btn', onclick: go(() => setTab('school')) },
          'Una lección en la Escuela',
        ),
        h(
          'button',
          { class: 'btn brass', onclick: go(() => openSupport()) },
          icon('i-crown'),
          'Vidas sin límite con el Pase de apoyo',
        ),
      ),
    ),
  );
  document.body.append(ov);
  document.addEventListener('keydown', onKey);
  Sound.play('heartloss');
}

function livesInfo() {
  syncLives();
  if (S.lives <= 0) return noLivesModal();
  schModal(
    `Tienes ${S.lives} de ${MAX_LIVES} vidas`,
    `La siguiente llega en ${fmtMs(nextLifeIn())}. Pierdes una al fallar un puzzle de un nivel o un examen, al salir a la mitad de un nivel y al empezar el modo infinito. El repaso, tus errores, el reto diario, la Escuela y las partidas contra Karen no gastan vidas.`,
    [
      ['Entendido', null, 'primary'],
      ['Vidas sin límite', () => openSupport()],
    ],
  );
}
// El Pase de apoyo: una forma de apoyar a quien hace la app. Todo lo demás sigue gratis.
function openSupport() {
  for (const old of $$('.modal')) old.remove();
  const cfg = (typeof SITE === 'object' && SITE && SITE.support) || {};
  const signed = !!(Auth.user && S.account && S.account.provider === 'firebase');
  const close = () => {
    ov.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = e => {
    if (e.key === 'Escape') close();
  };
  const perks = [
    ['i-heart', 'Vidas sin límite en el mapa y en el modo infinito'],
    ['i-crown', 'Corona de apoyo junto a tu foto'],
    ['i-star', 'Ayudas a que la app siga gratis, sin anuncios y con cosas nuevas'],
  ];
  let action;
  if (hasPlus())
    action = h(
      'div',
      { class: 'notice good' },
      h('strong', null, '¡Ya tienes el Pase de apoyo! '),
      `Vigente hasta el ${new Date(PLUS.until).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}. Gracias de corazón.`,
    );
  else if (!cfg.url)
    action = h(
      'div',
      { class: 'stack' },
      h('button', { class: 'btn brass big', disabled: true }, 'Muy pronto'),
      h(
        'p',
        { class: 'muted', style: { fontSize: '14px', margin: 0 } },
        'Estoy preparando el pago. Mientras tanto, todo funciona gratis con vidas.',
      ),
    );
  else if (!signed)
    action = h(
      'div',
      { class: 'stack' },
      h(
        'p',
        { class: 'muted', style: { margin: 0 } },
        'El pase se guarda en tu cuenta, así lo tienes en todos tus dispositivos.',
      ),
      h(
        'button',
        {
          class: 'btn primary',
          onclick: () => {
            close();
            gate('welcome', { upgrade: true });
          },
        },
        'Crear cuenta o entrar',
      ),
    );
  else {
    let url = cfg.url;
    try {
      const u = new URL(cfg.url);
      if (u.protocol !== 'https:') throw 0;
      u.searchParams.set('client_reference_id', Auth.user.uid);
      if (Auth.user.email) u.searchParams.set('prefilled_email', Auth.user.email);
      url = u.href;
    } catch (e) {
      url = null;
    }
    action = url
      ? h(
          'div',
          { class: 'stack' },
          h(
            'a',
            { class: 'btn brass big', href: url, target: '_blank', rel: 'noopener noreferrer' },
            `Apoyar con ${cfg.price || '1 USD al mes'}`,
          ),
          h(
            'p',
            { class: 'muted', style: { fontSize: '13px', margin: 0 } },
            'El pago se hace en una página segura. Tu pase se activa en tu cuenta en cuanto se confirma (puede tardar un rato). Puedes cancelarlo cuando quieras.',
          ),
        )
      : h('div', { class: 'notice bad' }, 'El enlace de pago no es válido.');
  }
  const crown = svgN(
    'svg',
    { class: 'sp-crown', viewBox: '0 0 120 90', 'aria-hidden': 'true' },
    svgEl('path', { class: 'sp-c', d: 'M10 70 L18 22 L42 46 L60 12 L78 46 L102 22 L110 70 Z' }),
    svgEl('rect', { class: 'sp-b', x: 10, y: 70, width: 100, height: 12, rx: 4 }),
    svgEl('path', {
      class: 'sp-h',
      d: 'M60 66 C48 57 42 51 42 44 C42 39 46 36 50 36 C54 36 57 38 60 42 C63 38 66 36 70 36 C74 36 78 39 78 44 C78 51 72 57 60 66Z',
    }),
    ...[
      [18, 22],
      [60, 12],
      [102, 22],
    ].map(([x, y]) => svgEl('circle', { class: 'sp-g', cx: x, cy: y, r: 5 })),
  );
  const ov = h(
    'div',
    {
      class: 'modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'sp-t',
      onclick: e => {
        if (e.target === ov) close();
      },
    },
    h(
      'div',
      { class: 'modal-card sp-card' },
      h(
        'button',
        { class: 'icon-btn sp-x', 'aria-label': 'Cerrar', onclick: close },
        icon('i-close'),
      ),
      crown,
      h('h2', { id: 'sp-t' }, 'Pase de apoyo'),
      h(
        'p',
        { class: 'muted' },
        'De Peón a Rey es gratis y sin anuncios. Si te sirve, puedes apoyar a quien la hace.',
      ),
      h(
        'ul',
        { class: 'sp-perks' },
        perks.map(([ic, t], i) => h('li', { style: { '--i': i } }, icon(ic), h('span', null, t))),
      ),
      action,
    ),
  );
  document.body.append(ov);
  document.addEventListener('keydown', onKey);
  Sound.play('pop');
}

// Repaso espaciado.
// Cada puzzle fallado y cada error de tus partidas tiene una "caja": al resolverlo bien sube de
// caja y vuelve
// más tarde (1, 3 y 7 días); si lo fallas, regresa a la primera. Al resolverlo bien en la última
// caja, lo dominaste.
const SRS_DAYS = [0, 1, 3, 7];
const SRS_GRAD = 3; // al acertar estando en la caja 3, sale del repaso
const DAY_MS = 864e5;
function srsGet(key) {
  const x = S.srs[key];
  return Array.isArray(x) ? x : [0, 0];
}

function srsDue(key, now = Date.now()) {
  return srsGet(key)[1] <= now;
}
// ok: resuelto sin ayuda. Devuelve true si ya lo dominaste (sale del repaso).
function srsHit(key, ok) {
  const [box, due] = srsGet(key),
    now = Date.now();
  if (!ok) {
    S.srs[key] = [0, now + 3 * 36e5];
    return false;
  } // vuelve en unas horas
  if (box > 0 && due > now + 36e5) return false; // ya aprendido: repasarlo antes de su día no sube de caja
  if (box >= SRS_GRAD) {
    delete S.srs[key];
    return true;
  }
  const nb = box + 1;
  S.srs[key] = [nb, now + SRS_DAYS[Math.min(nb, SRS_DAYS.length - 1)] * DAY_MS - 2 * 36e5];
  return false;
}

function srsDueCount(kind) {
  const now = Date.now();
  if (kind === 'p') return S.review.filter(id => srsDue('p:' + id, now)).length;
  return minePending().filter(m => srsDue('m:' + m.id, now)).length;
}
// ordena: primero lo que toca hoy (lo más atrasado primero), luego lo que viene
function srsOrder(list, keyOf) {
  const now = Date.now();
  void now;
  return list
    .map(x => ({ x, d: srsGet(keyOf(x))[1] }))
    .sort((a, b) => a.d - b.d)
    .map(o => o.x); // lo más atrasado primero
}

// Revisa el repaso guardado.
function srsNormalize(x) {
  const out = {};
  if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) {
      if (!/^[pm]:[^\s]{1,220}$/.test(k) || !Array.isArray(v)) continue;
      out[k] = [
        clamp(Math.floor(+v[0] || 0), 0, SRS_GRAD),
        Number.isFinite(+v[1]) ? Math.max(0, +v[1]) : 0,
      ];
    }
  return out;
}

// Racha, meta de la semana y contadores.
function weekKey(d = new Date()) {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return todayStr(x);
}
const WEEK_GOALS = [25, 50, 100, 200];
function weekState() {
  const k = weekKey();
  if (!S.week || S.week.k !== k)
    S.week = { k, n: 0, goal: (S.week && S.week.goal) || 50, hit: false };
  return S.week;
}

function weekAdd(n = 1) {
  const W = weekState();
  W.n += n;
  if (!W.hit && W.n >= W.goal) {
    W.hit = true;
    cntAdd('weeks');
    setTimeout(() => goalFx(), 900);
  }
}

function cntAdd(k, n = 1) {
  S.cnt[k] = (S.cnt[k] || 0) + n;
}
// la flama de la racha: aparece al hacer lo primero del día (desde el segundo día seguido)
function streakFx(days) {
  if (days < 2) return;
  Sound.play('streak', 0.2);
  const el = h(
    'div',
    { class: 'streak-pop', role: 'status' },
    h('span', { class: 'sp-flame', 'aria-hidden': 'true' }, icon('i-flame')),
    h('strong', null, `¡${days} días seguidos!`),
    h('small', null, 'Tu racha sigue viva'),
  );
  document.body.append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3100);
}

function goalFx() {
  const W = weekState();
  Sound.play('planDone');
  celebrate(['--brass', '--good', '--violet', '#ffffff'], 110);
  toast(`¡Meta de la semana cumplida! ${W.n} puzzles.`);
}

// El plan de hoy.
// Tres o cuatro tareas cortas que cambian cada día según lo que más te ayuda: el reto diario, tu
// repaso, tu tema
// más débil, tus errores de partidas, la siguiente lección o una partida contra Karen.
const PLAN_NAME = {
  daily: 'Reto diario',
  review: 'Repaso del día',
  weak: 'Tu punto débil',
  mine: 'Corrige tus errores',
  lesson: 'Una lección',
  karen: 'Una partida contra Karen',
  rep: 'Repasa tu repertorio',
  vision: 'Visión de tablero',
};

// El tema en el que peor te va, para proponerlo en el plan.
function planWeakWorld() {
  // el mundo abierto con peor porcentaje (con al menos 8 intentos); si no hay datos, el
  // siguiente mundo sin terminar
  const ws = worldState().filter(w => w.unlocked);
  if (!ws.length) return null;
  let best = null,
    bestR = 2;
  for (const w of ws) {
    const themes =
      {
        mate1: ['mateIn1'],
        hanging: ['hangingPiece'],
        defense: ['defense'],
        fork: ['fork'],
        mate2: ['mateIn2'],
        pin: ['pin', 'skewer'],
        discovered: ['discoveredAttack'],
        mix: [],
      }[w.key] || [];
    let a = 0,
      b = 0;
    for (const t of themes) {
      const x = S.themeStats[t];
      if (x) {
        a += x[0];
        b += x[1];
      }
    }
    if (b >= 8 && a / b < bestR) {
      bestR = a / b;
      best = w.key;
    }
  }
  return best || (ws.find(w => !w.done) || ws[ws.length - 1]).key;
}

// Arma el plan del día con tres o cuatro tareas.
function planMake() {
  const t = [];
  if (!(S.daily[todayStr()] && S.daily[todayStr()].done)) t.push({ k: 'daily' });
  if (srsDueCount('p') > 0) t.push({ k: 'review' });
  if (!schoolGated()) {
    const w = planWeakWorld();
    if (w) t.push({ k: 'weak', w });
  }
  if (srsDueCount('m') > 0) t.push({ k: 'mine' });
  else if (repDue().length) t.push({ k: 'rep' });
  const rec = typeof schRecommended === 'function' ? schRecommended() : null;
  if (t.length < 4 && rec && !lessonDone(rec.l.id)) t.push({ k: 'lesson', id: rec.l.id });
  if (t.length < 4) t.push({ k: 'karen' });
  if (t.length < 3) t.push({ k: 'vision' });
  return t.slice(0, 4).map(x => Object.assign(x, { done: false }));
}

// El plan de hoy. Se arma una vez y no cambia durante el día.
function planToday() {
  const d = todayStr();
  if (!S.plan || S.plan.d !== d) {
    S.plan = { d, t: planMake(), all: false };
    save();
  }
  return S.plan;
}

// Marca una tarea como hecha y celebra si era la última.
function planMark(k) {
  const P = planToday(),
    t = P.t.find(x => x.k === k && !x.done);
  if (!t) return;
  t.done = true;
  t.at = Date.now();
  if (!P.all && P.t.every(x => x.done)) {
    P.all = true;
    cntAdd('plans');
    setTimeout(() => planDoneFx(), 1300);
  }
  save();
}

// Abre la actividad de una tarea.
function planStart(x) {
  Sound.play('pop');
  if (x.k === 'daily') return startDaily();
  if (x.k === 'review') return startReview();
  if (x.k === 'mine') return startMineKey(null);
  if (x.k === 'lesson') return schOpen(x.id);
  if (x.k === 'karen') return setTab('arena');
  if (x.k === 'rep') {
    setTab('arena');
    return repOpen();
  }
  if (x.k === 'vision') {
    setTab('arena');
    return visOpen('coords');
  }
  if (x.k === 'weak') return startFocus(x.w);
}

function planSub(x) {
  if (x.k === 'review') return `${srsDueCount('p')} puzzles fallados te esperan hoy`;
  if (x.k === 'mine') return `${srsDueCount('m')} errores de tus partidas para hoy`;
  if (x.k === 'weak')
    return WORLD_META[x.w]
      ? `5 puzzles de ${WORLD_META[x.w].name.toLowerCase()}, sin gastar vidas`
      : '';
  if (x.k === 'lesson') {
    const f = schAll().find(o => o.l.id === x.id);
    return f ? f.l.name : '';
  }
  if (x.k === 'daily') return 'Los mismos 5 puzzles para todos';
  if (x.k === 'karen') return 'Sin presión: puedes deshacer y pedir pistas';
  if (x.k === 'rep')
    return `${repDue().length} ${repDue().length === 1 ? 'línea toca' : 'líneas tocan'} hoy`;
  if (x.k === 'vision') return '30 segundos para encontrar casillas';
  return '';
}
// Sesión de 5 puzzles de un mundo, cerca de tu rating (parte del plan: no gasta vidas)
function startFocus(wk) {
  const pool = (WORLD_PUZ[wk] || []).filter(p => Math.abs(p.rating - S.rating) <= 250);
  const src = pool.length >= 10 ? pool : WORLD_PUZ[wk] || [];
  if (!src.length) return;
  const fresh = src.filter(p => !(S.seen && S.seen[p.id]));
  startSession({
    kind: 'focus',
    worldKey: wk,
    kicker: 'Tu plan de hoy',
    title: WORLD_META[wk].name,
    puzzles: shuffle(fresh.length >= 5 ? fresh : src).slice(0, 5),
    hideTheme: wk === 'mix',
  });
}

// Tarjeta del plan, la racha y la meta de la semana.
function planCard() {
  const P = planToday(),
    W = weekState(),
    sd = streakDays();
  const done = P.t.filter(x => x.done).length;
  const ring = (v, max) => {
    const r = 15,
      c = 2 * Math.PI * r,
      k = Math.min(1, v / Math.max(1, max));
    return svgN(
      'svg',
      { class: 'pl-ring', viewBox: '0 0 40 40', 'aria-hidden': 'true' },
      svgEl('circle', { cx: 20, cy: 20, r, class: 'pl-ring-bg' }),
      svgEl('circle', {
        cx: 20,
        cy: 20,
        r,
        class: 'pl-ring-fg',
        'stroke-dasharray': c,
        'stroke-dashoffset': c * (1 - k),
        style: `--c:${c}`,
      }),
    );
  };
  const rows = h('div', { class: 'pl-tasks' });
  let freshN = 0;
  P.t.forEach((x, i) => {
    const fresh = x.done && x.at && Date.now() - x.at < 15000 && !x.shown; // recién completada: la palomita se dibuja con sonido
    if (fresh) {
      x.shown = true;
      setTimeout(() => Sound.play('taskdone'), 450 + 250 * freshN++);
    }
    rows.append(
      h(
        'button',
        {
          class: 'pl-task' + (x.done ? ' done' : '') + (fresh ? ' fresh' : ''),
          style: { '--i': i },
          onclick: () =>
            x.done && (x.k === 'weak' || x.k === 'daily')
              ? toast('¡Listo por hoy! Mañana te preparo otro plan.')
              : planStart(x),
        },
        h(
          'span',
          { class: 'pl-check', 'aria-hidden': 'true' },
          svgN('svg', { viewBox: '0 0 24 24' }, svgEl('path', { d: 'M5 12.5 L10 17 L19 7' })),
        ),
        h(
          'span',
          { class: 'pl-t' },
          h('strong', null, PLAN_NAME[x.k]),
          h('small', null, planSub(x)),
        ),
        x.done ? null : icon('i-next', 'pl-go'),
      ),
    );
  });
  return h(
    'div',
    { class: 'card plan' + (P.all ? ' all' : '') },
    h(
      'div',
      { class: 'pl-head' },
      h(
        'div',
        null,
        h('div', { class: 'section-title', style: { margin: 0 } }, 'Tu plan de hoy'),
        h('h3', null, P.all ? '¡Plan completado!' : `${done} de ${P.t.length} listas`),
      ),
      h(
        'div',
        { class: 'pl-badges' },
        h(
          'span',
          {
            class: 'pl-streak' + (sd >= 2 ? ' on' : ''),
            title: 'Días seguidos',
            'aria-label': `${sd} días seguidos`,
          },
          icon('i-flame'),
          h('b', null, String(sd)),
        ),
        h(
          'button',
          {
            class: 'pl-week',
            type: 'button',
            title: 'Meta de la semana',
            'aria-label': `Meta de la semana: ${W.n} de ${W.goal} puzzles`,
            onclick: () => setTab('progress'),
          },
          ring(W.n, W.goal),
          h('span', null, h('b', null, String(Math.min(W.n, 999))), h('small', null, '/' + W.goal)),
        ),
      ),
    ),
    h('div', { class: 'pl-bar' }, h('i', { style: { width: (100 * done) / P.t.length + '%' } })),
    rows,
  );
}

function planDoneFx() {
  Sound.play('planDone');
  celebrate(['--brass', '--good', '--violet', '--sq-light'], 120);
  if (!session && currentTab === 'home') renderHome();
  Mascot.say(karenLine('planDone'), { mood: 'cheer', emote: 'sparkle', prop: 'partyhat', gap: 0 });
}

// Logros.
// [id, nombre, cómo se gana, ícono, ¿lo tienes?]
const ACH = [
  ['p1', 'Primer puzzle', 'Resuelve tu primer puzzle.', 'i-target', () => S.solved >= 1],
  ['p100', 'Cien puzzles', 'Resuelve 100 puzzles.', 'i-target', () => S.solved >= 100],
  ['p500', 'Quinientos', 'Resuelve 500 puzzles.', 'i-target', () => S.solved >= 500],
  ['p1000', 'Mil puzzles', 'Resuelve 1000 puzzles.', 'i-target', () => S.solved >= 1000],
  ['s3', 'Calentando', 'Entrena 3 días seguidos.', 'i-flame', () => (S.streak.days || 0) >= 3],
  ['s7', 'Una semana', 'Entrena 7 días seguidos.', 'i-flame', () => (S.streak.days || 0) >= 7],
  ['s30', 'Imparable', 'Entrena 30 días seguidos.', 'i-flame', () => (S.streak.days || 0) >= 30],
  [
    'lv3',
    'Perfecto',
    'Gana un nivel con 3 estrellas.',
    'i-star',
    () => Object.values(S.levels).some(v => v >= 3),
  ],
  ['w1', 'Mundo superado', 'Completa un mundo del mapa.', 'i-map', () => worldsCompleted() >= 1],
  [
    'wall',
    'Explorador',
    'Completa todos los mundos.',
    'i-map',
    () => {
      const ws = worldState();
      return ws.length > 0 && ws.every(w => w.done);
    },
  ],
  ['r1000', 'Mil de rating', 'Llega a 1000 de rating táctico.', 'i-chart', () => S.rating >= 1000],
  ['r1200', 'Táctico', 'Llega a 1200 de rating táctico.', 'i-chart', () => S.rating >= 1200],
  ['r1500', 'Meta 1500', 'Llega a 1500 de rating táctico.', 'i-crown', () => S.rating >= 1500],
  [
    'inf25',
    'Sin fin',
    'Resuelve 25 en una partida del modo infinito.',
    'i-target',
    () => (S.inf.best || 0) >= 25,
  ],
  [
    'dperf',
    'Reto perfecto',
    'Haz 5 de 5 en el reto diario.',
    'i-star',
    () =>
      Object.values(S.daily).some(
        r => r && r.done && r.res && r.res.length === 5 && r.res.every(x => x === 1),
      ),
  ],
  [
    'plan7',
    'Disciplina',
    'Completa el plan del día 7 veces.',
    'i-flame',
    () => (S.cnt.plans || 0) >= 7,
  ],
  [
    'week',
    'Meta cumplida',
    'Cumple tu meta de la semana.',
    'i-star',
    () => !!(S.week && S.week.hit) || (S.cnt.weeks || 0) > 0,
  ],
  [
    'l10',
    'Estudiante',
    'Termina 10 lecciones de la Escuela.',
    'i-book',
    () => Object.keys(schState().done).length >= 10,
  ],
  [
    'lall',
    'Rey de la teoría',
    'Termina todas las lecciones.',
    'i-book',
    () => SCHOOL.blocks.every(blockDone),
  ],
  [
    'az1',
    'Primera revisión',
    'Analiza una partida tuya.',
    'i-scan',
    () => S.games.length > 0 || (S.cnt.az || 0) > 0,
  ],
  [
    'brill',
    '¡Brillante!',
    'Juega un brillante en una de tus partidas.',
    'i-star',
    () => (S.cnt.brill || 0) > 0,
  ],
  ['diag', 'Conócete', 'Haz tu diagnóstico con Karen.', 'i-scan', () => !!(S.diag && S.diag.n)],
  [
    'fix10',
    'Corrector',
    'Domina 10 errores de tus partidas.',
    'i-bulb',
    () => (S.cnt.fixed || 0) >= 10,
  ],
  [
    'k4',
    'Le ganaste a Karen',
    'Gana a Karen en el nivel 4 sin deshacer.',
    'i-play',
    () =>
      (S.play.cw[3] || 0) +
        (S.play.cw[4] || 0) +
        (S.play.cw[5] || 0) +
        (S.play.cw[6] || 0) +
        (S.play.cw[7] || 0) >
      0,
  ],
  [
    'k8',
    'Mítica',
    'Gana a Karen en el nivel 8 sin deshacer.',
    'i-crown',
    () => (S.play.cw[7] || 0) > 0,
  ],
  [
    'du',
    'Frente a la maestra',
    'Vence a Karen maestra en el duelo.',
    'i-crown',
    () => S.duel.best >= 0,
  ],
  ['dutop', 'Leyenda', 'Vence a Karen Maestra (2000).', 'i-crown', () => S.duel.best >= 4],
  [
    'vis',
    'Ojo de halcón',
    'Haz 25 en visión de tablero.',
    'i-target',
    () => Math.max(S.vis.c || 0, S.vis.cb || 0) >= 25,
  ],
  [
    'rep',
    'Repertorio',
    'Domina una línea de apertura.',
    'i-book',
    () => Object.values(S.rep).some(r => r && r.m),
  ],
  ['reto', 'Retador', 'Reta a un amigo.', 'i-flag', () => (S.cnt.retos || 0) > 0],
];
let achT = null,
  achQ = [];
function achCheck() {
  clearTimeout(achT);
  achT = setTimeout(achRun, 500);
}

// Revisa qué logros se cumplieron. Si son muchos de golpe (progreso viejo), sale un solo aviso.
function achRun() {
  if (!S.profile) return;
  const fresh = [];
  for (const [id, , , , test] of ACH) {
    if (S.ach[id]) continue;
    let ok = false;
    try {
      ok = !!test();
    } catch (e) {
      ok = false;
    }
    if (ok) {
      S.ach[id] = Date.now();
      fresh.push(id);
    }
  }
  if (!fresh.length) return;
  // con mucho progreso viejo (la primera vez) no se llena la pantalla: se avisa una sola vez
  if (fresh.length > 3 && !S.achSeen) {
    S.achSeen = true;
    localSave();
    scheduleCloud();
    toast(`Ya tenías ${fresh.length} logros. Míralos en Progreso.`);
    return;
  }
  S.achSeen = true;
  localSave();
  scheduleCloud();
  achQ.push(...fresh);
  achShowNext();
}

// Enseña los logros uno por uno.
function achShowNext() {
  if ($('.ach-pop') || !achQ.length) return;
  const id = achQ.shift(),
    a = ACH.find(x => x[0] === id);
  if (!a) return achShowNext();
  const el = h(
    'div',
    { class: 'ach-pop', role: 'status' },
    achMedal(a, true),
    h(
      'div',
      { class: 'ap-t' },
      h('small', null, 'Logro desbloqueado'),
      h('strong', null, a[1]),
      h('span', null, a[2]),
    ),
  );
  document.body.append(el);
  Sound.play('achieve');
  haptic(30);
  setTimeout(() => el.classList.add('out'), 3300);
  setTimeout(() => {
    el.remove();
    achShowNext();
  }, 3800);
}

function achMedal(a, on) {
  return h(
    'span',
    { class: 'medal' + (on ? ' on' : ''), 'aria-hidden': 'true' },
    h('span', { class: 'md-rib' }),
    h('span', { class: 'md-disc' }, icon(a[3])),
  );
}

// Cuadrícula de logros.
function achSection() {
  const got = ACH.filter(a => S.ach[a[0]]).length;
  const grid = h('div', { class: 'ach-grid' });
  ACH.forEach((a, i) => {
    const on = !!S.ach[a[0]];
    grid.append(
      h(
        'button',
        {
          class: 'ach' + (on ? ' on' : ''),
          style: { '--i': i },
          type: 'button',
          'aria-label': `${a[1]}: ${a[2]}${on ? ' (conseguido)' : ''}`,
          onclick: e => {
            Sound.play(on ? 'star' : 'nope', 0, 1);
            toast(`${a[1]}: ${a[2]}${on ? ' ¡Conseguido!' : ''}`);
            const m = e.currentTarget.querySelector('.medal');
            m.classList.remove('wig');
            void m.offsetWidth;
            m.classList.add('wig');
          },
        },
        achMedal(a, on),
        h('span', { class: 'ach-n' }, a[1]),
      ),
    );
  });
  return [
    h(
      'p',
      { class: 'section-title', style: { marginTop: '22px' } },
      `Logros: ${got} de ${ACH.length}`,
    ),
    h(
      'div',
      { class: 'card' },
      h(
        'div',
        { class: 'ach-track' },
        h('i', { style: { width: (100 * got) / ACH.length + '%' } }),
      ),
      grid,
    ),
  ];
}
