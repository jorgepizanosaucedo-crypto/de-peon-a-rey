// Interfaz general.
let currentTab = 'home';
const PLACE_OF = {
  home: 'inicio',
  map: 'mapa',
  play: 'mapa',
  school: 'escuela',
  lesson: 'escuela',
  duel: 'escuela',
  arena: 'jugar',
  game: 'jugar',
  analyze: 'analizar',
  progress: 'progreso',
};

// Cambia de pantalla, con su fondo y su música.
function showView(name) {
  Music.view = name;
  Music.update();
  document.documentElement.dataset.place = PLACE_OF[name] || 'mapa'; // cada pestaña tiene su propio fondo
  if (SCH_TY && name !== 'school') SCH_TY.stop();
  if (!tour && Mascot.shown) Mascot.hide();
  for (const v of $$('.view')) v.hidden = v.dataset.view !== name;
  $('#tabbar').hidden = name === 'play' || name === 'lesson' || name === 'duel' || name === 'game';
  document.body.classList.toggle('in-school', name === 'school' || name === 'lesson');
  document.body.classList.toggle(
    'in-lesson',
    name === 'lesson' || name === 'duel' || name === 'game',
  ); // el duelo y las partidas usan el mismo acomodo que la lección
  document.body.classList.toggle('in-duel', name === 'duel');
  document.body.classList.toggle('in-game', name === 'game');
  document.body.classList.toggle('in-play', name === 'play');
  if (name === 'lesson' || name === 'duel' || name === 'game') $('#app').classList.add('wide');
  window.scrollTo({ top: 0 });
}

// Cambia de pestaña y cierra lo que estuviera abierto.
function setTab(name) {
  if (LS) schClose(true);
  if (DU) duelClose();
  if (PL) plClose();
  currentTab = name;
  const tab = name === 'progress' ? 'home' : name; // tu progreso se abre desde Inicio
  $('#app').classList.remove('wide', 'live');
  for (const t of $$('.tab'))
    t.setAttribute('aria-selected', t.dataset.tab === tab ? 'true' : 'false');
  const ti = TABS.indexOf(tab);
  if (ti >= 0) $('.tabbar-inner').style.setProperty('--ti', ti);
  showView(name);
  if (name === 'home') renderHome();
  if (name === 'map') renderMap(true);
  if (name === 'school') renderSchool();
  if (name === 'analyze') renderAnalyze();
  if (name === 'progress') renderProgress();
  if (name === 'arena') renderArena();
}
const TABS = ['home', 'map', 'school', 'arena', 'analyze'];
for (const t of $$('.tab')) t.addEventListener('click', () => setTab(t.dataset.tab));

let shownChips = null;

// Vidas, estrellas, rating y foto de la barra de arriba.
function renderChips() {
  syncLives();
  const c = $('#chips');
  c.textContent = '';
  // si cambiaron las estrellas o el rating desde la última vez, el chip da un saltito
  const now = { stars: totalStars(), rating: Math.round(S.rating), id: S.profile && S.profile.id };
  const prev = shownChips && shownChips.id === now.id ? shownChips : null;
  shownChips = now;
  const life = lifeChipEl();
  const since = Date.now() - hurtAt,
    gain = Date.now() - lifeGainAt;
  if (since < 700) {
    life.classList.add('hurt');
    life.style.animationDelay = -since + 'ms';
    life.firstChild.style.animationDelay = -since + 'ms';
  } else if (gain < 700) {
    life.classList.add('gain');
    life.style.animationDelay = -gain + 'ms';
  }
  c.append(
    life,
    h(
      'span',
      { class: 'chip' + (prev && now.stars > prev.stars ? ' bump' : ''), title: 'Estrellas' },
      icon('i-star', 'star'),
      String(now.stars),
    ),
    h(
      'button',
      {
        class:
          'chip chip-btn rank-chip' +
          (prev && now.rating !== prev.rating
            ? now.rating > prev.rating
              ? ' bump up'
              : ' bump down'
            : ''),
        type: 'button',
        title: `Rango: ${rankOf().name} · rating táctico ${Math.round(S.rating)}`,
        'aria-label': `Rango ${rankOf().name}, rating táctico ${Math.round(S.rating)}. Ver progreso`,
        onclick: () => {
          if (!session) setTab('progress');
        },
      },
      miniPiece(rankOf().p),
      String(Math.round(S.rating)),
    ),
    h(
      'button',
      {
        class: 'chip chip-btn me-chip',
        type: 'button',
        id: 'me-chip',
        title: (S.profile && S.profile.name) || 'Tu perfil',
        'aria-label': 'Tu perfil: sonido, consejos y cerrar sesión',
        'aria-haspopup': 'dialog',
        onclick: e => toggleQuickMenu(e.currentTarget),
      },
      avatarEl('me-av'),
      hasPlus() ? icon('i-crown', 'me-crown') : null,
      S.settings.sound === false && S.settings.music === false
        ? icon('i-sound-off', 'me-mute')
        : null,
    ),
  );
}
// Menú de tu foto: cuenta, efectos, música, consejos de la mascota y cerrar sesión.
function toggleQuickMenu(btn) {
  const old = $('.qmenu');
  if (old) {
    old._off();
    return;
  }
  const P = S.profile || {},
    A = S.account || {},
    signed = A.provider === 'firebase' && !!Auth.user;
  const row = (label, sub, on, apply) => {
    const inp = h('input', { type: 'checkbox', role: 'switch', class: 'switch' });
    inp.checked = on;
    inp.addEventListener('change', () => {
      apply(inp.checked);
      save();
      renderChips();
    });
    return h(
      'label',
      { class: 'qrow' },
      h('span', null, h('strong', null, label), h('small', null, sub)),
      inp,
    );
  };
  const go = fn => () => {
    m._off();
    fn();
  };
  const m = h(
    'div',
    { class: 'qmenu', role: 'dialog', 'aria-label': 'Tu perfil' },
    h(
      'div',
      { class: 'qhead' },
      avatarEl(),
      h(
        'div',
        { class: 'qwho' },
        h('strong', null, P.name || 'Jugador'),
        h('small', null, signed ? A.email || 'Cuenta conectada' : 'Perfil en este navegador'),
      ),
    ),
    row('Efectos', 'Piezas, aciertos y errores', S.settings.sound !== false, v => {
      S.settings.sound = v;
      if (v) Sound.play('move');
    }),
    row('Música', 'Una canción para cada pestaña', S.settings.music !== false, v => {
      S.settings.music = v;
      Music.gesture = true;
      Music.update();
    }),
    row(
      `Consejos de ${MASCOT.name}`,
      'Aparece de vez en cuando',
      S.settings.mascot !== false,
      v => {
        S.settings.mascot = v;
        if (!v) Mascot.hide();
        else
          Mascot.say('¡Aquí sigo! Te daré un consejo de vez en cuando.', {
            mood: 'wave',
            emote: 'sparkle',
            force: true,
          });
      },
    ),
    h(
      'div',
      { class: 'qacts' },
      h(
        'button',
        {
          class: 'qbtn',
          type: 'button',
          onclick: go(() =>
            session
              ? exitSession(() => gate('profile', { edit: true }))
              : gate('profile', { edit: true }),
          ),
        },
        'Editar perfil',
      ),
      h(
        'button',
        { class: 'qbtn', type: 'button', onclick: go(() => openSupport()) },
        hasPlus() ? 'Tu Pase de apoyo' : 'Apoya el proyecto',
      ),
      h(
        'button',
        { class: 'qbtn', type: 'button', onclick: go(() => startTour()) },
        'Ver tutorial',
      ),
      h(
        'button',
        { class: 'qbtn danger', type: 'button', onclick: go(() => askLogout()) },
        'Cerrar sesión',
      ),
    ),
  );
  const close = e => {
    if (!m.contains(e.target) && !(e.target.closest && e.target.closest('#me-chip'))) m._off();
  };
  const key = e => {
    if (e.key === 'Escape') {
      m._off();
      const b = $('#me-chip');
      if (b) b.focus();
    }
  };
  m._off = () => {
    m.remove();
    document.removeEventListener('pointerdown', close, true);
    document.removeEventListener('keydown', key);
  };
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = r.bottom + 8 + 'px';
  m.style.right = Math.max(12, innerWidth - r.right) + 'px';
  setTimeout(() => {
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', key);
  }, 0);
  const first = $('input', m);
  if (first) first.focus({ preventScroll: true });
}
setInterval(() => {
  if (S.lives < MAX_LIVES && !hasPlus()) renderChips();
}, 1000);

let toastTimer = null;

// Aviso corto abajo de la pantalla.
function toast(msg) {
  let t = $('#toast');
  if (!t) {
    t = h('div', {
      id: 'toast',
      role: 'status',
      style: {
        position: 'fixed',
        left: '50%',
        bottom: 'calc(var(--tabbar) + 18px + env(safe-area-inset-bottom, 0px))',
        transform: 'translateX(-50%)',
        background: 'var(--ink)',
        color: 'var(--bg)',
        padding: '10px 16px',
        borderRadius: '12px',
        zIndex: 60,
        width: 'max-content',
        maxWidth: 'min(520px, calc(100% - 32px))',
        boxShadow: 'var(--shadow)',
        fontWeight: 700,
        lineHeight: 1.35,
        textAlign: 'center',
      },
    });
    document.body.append(t);
  }
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.hidden = true;
  }, 3200);
}

// En pantallas anchas cada pestaña se reparte en columnas; en teléfonos los grupos quedan uno
// debajo de otro, en el mismo orden.
// cuts: en qué hijo empieza cada columna (lo anterior al primero queda arriba, a todo lo ancho).
function colSplit(root, cls, cuts) {
  const kids = [...root.children],
    box = h('div', { class: 'cols ' + cls });
  cuts.forEach((from, i) =>
    box.append(h('div', { class: 'col c' + i }, kids.slice(from, cuts[i + 1]))),
  );
  root.append(box);
  return box;
}
// La columna de apoyo acompaña al bajar; si es más alta que la pantalla, se detiene cuando se ve
// su final.
function stickCol() {
  for (const el of $$('.col.stick'))
    if (el.offsetParent) el.style.top = Math.min(84, innerHeight - el.offsetHeight - 24) + 'px';
}
window.addEventListener('resize', stickCol);
const wideTrail = matchMedia('(min-width: 700px)');
wideTrail.addEventListener('change', () => {
  if (currentTab === 'map' && !session && !LS && !PL && !DU) renderMap(false);
});
