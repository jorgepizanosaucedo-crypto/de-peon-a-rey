// Pantallas de bienvenida, correo y perfil.
let gateState = {
  step: 'welcome',
  mode: 'login',
  email: '',
  busy: false,
  err: '',
  info: '',
  upgrade: false,
  edit: false,
};

// Abre la pantalla de entrada en un paso (bienvenida, correo, perfil…).
function gate(step, opts = {}) {
  gateState = Object.assign({}, gateState, { err: '', info: '', busy: false }, opts, { step });
  if (step !== 'profile') {
    gateState.platform = undefined;
    gateState.level = undefined;
  }
  document.body.classList.add('gated');
  if (tour) finishTour(false, true);
  if (LS) schClose(true);
  Mascot.hide(true);
  renderGate();
}

function closeGate() {
  document.body.classList.remove('gated');
  $('#gate').textContent = '';
  Object.assign(gateState, {
    upgrade: false,
    edit: false,
    _photo: undefined,
    _name: undefined,
    _user: undefined,
  });
}

// Avisos de la entrada, como el del navegador de Instagram, donde Google no deja iniciar sesión.
function gateNotices() {
  const inApp =
    IN_APP && Auth.available()
      ? h(
          'div',
          { class: 'notice warn-in-app', role: 'note' },
          h('strong', null, 'Estás en el navegador de Instagram o Facebook. '),
          'Ahí Google no deja iniciar sesión: entra con tu correo, o abre la app en Chrome o Safari (menú ⋯ → Abrir en el navegador).',
        )
      : null;
  return [
    inApp,
    gateState.err ? h('div', { class: 'notice bad', role: 'alert' }, gateState.err) : null,
    gateState.info ? h('div', { class: 'notice good', role: 'status' }, gateState.info) : null,
  ].filter(Boolean);
}

// Dibuja el paso actual de la entrada.
function renderGate() {
  const g = $('#gate');
  g.textContent = '';
  window.scrollTo(0, 0);
  const G = gateState,
    box = h('div', { class: 'gate' });
  g.append(box);
  if (G.step === 'welcome') {
    box.append(
      h(
        'div',
        { class: 'hero-steps', 'aria-hidden': 'true' },
        RANKS.map((r, i) =>
          h(
            'div',
            { class: 'hstep', style: { '--i': i } },
            miniPiece(r.p, 'hpc'),
            h('span', { class: 'hblock' + (i % 2 ? ' dk' : '') }),
          ),
        ),
      ),
      h(
        'div',
        null,
        h(
          'div',
          { class: 'section-title', style: { margin: 0 } },
          'Entrenador de ajedrez gratuito',
        ),
        h('h1', { class: 'gate-title' }, 'De Peón a Rey'),
        h(
          'p',
          { class: 'gate-lead' },
          'Aprende desde cero con Karen, entrena táctica por niveles y revisa tus partidas con Stockfish. Tus errores se vuelven tus próximos ejercicios.',
        ),
      ),
      ...gateNotices(),
    );
    const saved = G.upgrade ? [] : Profiles.list();
    if (saved.length) {
      const list = h('div', { class: 'who-list' });
      for (const p of saved) {
        const R = RANKS[p.rank] || RANKS[0];
        const row = h('div', { class: 'who-row' });
        const fill = () => {
          row.textContent = '';
          row.append(
            h(
              'button',
              { class: 'who-btn', type: 'button', onclick: () => Profiles.enter(p.id) },
              avatarEl('avatar', p.photo || '', p.name),
              h(
                'span',
                { class: 'who-txt' },
                h('strong', null, p.name),
                h('small', null, `${R.name}, ${p.rating} de rating`),
              ),
              icon('i-back', 'who-go'),
            ),
            h(
              'button',
              {
                class: 'icon-btn who-del',
                type: 'button',
                'aria-label': `Borrar el perfil de ${p.name}`,
                onclick: () => {
                  row.textContent = '';
                  row.append(
                    h(
                      'div',
                      { class: 'who-confirm' },
                      h('span', null, `¿Borrar a ${p.name} de este navegador?`),
                      h(
                        'button',
                        {
                          class: 'btn small danger-btn',
                          onclick: () => {
                            Profiles.remove(p.id);
                            renderGate();
                          },
                        },
                        'Borrar',
                      ),
                      h('button', { class: 'btn small', onclick: fill }, 'Cancelar'),
                    ),
                  );
                },
              },
              icon('i-close'),
            ),
          );
        };
        fill();
        list.append(row);
      }
      box.append(
        h(
          'div',
          { class: 'stack' },
          h('div', { class: 'gate-kicker' }, '¿Quién va a jugar?'),
          list,
        ),
      );
    }
    const acts = h('div', { class: 'stack' });
    if (Auth.available()) {
      acts.append(
        h(
          'button',
          { class: 'btn primary big', disabled: !!G.busy, onclick: signInGoogle },
          G.busy === 'google' ? 'Abriendo Google…' : 'Continuar con Google',
        ),
        h(
          'button',
          { class: 'btn big', disabled: !!G.busy, onclick: () => gate('email', { mode: 'login' }) },
          'Entrar con correo',
        ),
      );
      if (G.upgrade)
        acts.append(
          h(
            'button',
            {
              class: 'btn ghost',
              onclick: () => {
                closeGate();
                refreshAll();
              },
            },
            'Volver',
          ),
          h(
            'p',
            { class: 'gate-note' },
            'Al crear tu cuenta, el progreso de este navegador pasa a tu cuenta.',
          ),
        );
      else
        acts.append(
          h('div', { class: 'or' }, 'o'),
          h(
            'button',
            { class: 'btn ghost', onclick: () => gate('profile', { guest: true }) },
            'Probar sin cuenta',
          ),
          h(
            'p',
            { class: 'gate-note' },
            'Sin cuenta, tu progreso se guarda solo en este navegador. Puedes crear tu cuenta después.',
          ),
        );
    } else {
      acts.append(
        h(
          'button',
          { class: saved.length ? 'btn big' : 'btn primary big', onclick: () => gate('profile') },
          saved.length ? 'Crear perfil nuevo' : 'Empezar',
        ),
        h('p', { class: 'gate-note' }, 'Tu progreso se guarda en este navegador.'),
      );
    }
    box.append(acts);
    return;
  }
  if (G.step === 'email') {
    const isNew = G.mode === 'signup';
    const email = h('input', {
      type: 'email',
      id: 'gate-email',
      autocomplete: 'email',
      value: G.email || '',
      required: true,
      inputmode: 'email',
    });
    const pass = h('input', {
      type: 'password',
      id: 'gate-pass',
      autocomplete: isNew ? 'new-password' : 'current-password',
      minlength: isNew ? '8' : '6',
      required: true,
    });
    box.append(
      h(
        'div',
        { class: 'gate-head' },
        h(
          'button',
          { class: 'icon-btn', 'aria-label': 'Volver', onclick: () => gate('welcome') },
          icon('i-back'),
        ),
        h(
          'div',
          null,
          h('div', { class: 'section-title', style: { margin: 0 } }, 'Tu cuenta'),
          h('h2', null, isNew ? 'Crea tu cuenta' : 'Entra con tu correo'),
        ),
      ),
      h(
        'form',
        {
          class: 'stack',
          onsubmit: e => {
            e.preventDefault();
            signInEmail(email.value.trim(), pass.value);
          },
        },
        h('label', { class: 'field', for: 'gate-email' }, 'Correo', email),
        h(
          'label',
          { class: 'field', for: 'gate-pass' },
          isNew ? 'Crea una contraseña (mínimo 8 caracteres)' : 'Contraseña',
          pass,
        ),
        ...gateNotices(),
        h(
          'button',
          { class: 'btn primary big', type: 'submit', disabled: !!G.busy },
          G.busy ? (isNew ? 'Creando tu cuenta…' : 'Entrando…') : isNew ? 'Crear cuenta' : 'Entrar',
        ),
        h(
          'div',
          { class: 'row', style: { justifyContent: 'space-between' } },
          h(
            'button',
            {
              type: 'button',
              class: 'linkbtn',
              onclick: () =>
                gate('email', { email: email.value, mode: isNew ? 'login' : 'signup' }),
            },
            isNew ? 'Ya tengo cuenta' : 'Crear una cuenta nueva',
          ),
          isNew
            ? null
            : h(
                'button',
                {
                  type: 'button',
                  class: 'linkbtn',
                  onclick: () => resetPassword(email.value.trim()),
                },
                'Olvidé mi contraseña',
              ),
        ),
      ),
    );
    setTimeout(() => (G.email ? pass : email).focus({ preventScroll: true }), 50);
    return;
  }
  // perfil
  const P = S.profile || {};
  if (G.platform === undefined)
    G.platform = P.platform || (S.settings.user ? S.settings.platform : 'chesscom');
  if (G.level === undefined) G.level = P.level || null;
  const name = h('input', {
    type: 'text',
    id: 'pf-name',
    autocomplete: 'nickname',
    maxlength: '24',
    value: P.name || (S.account && S.account.name ? S.account.name.split(' ')[0] : ''),
    placeholder: 'Tu nombre o apodo',
  });
  const user = h('input', {
    type: 'text',
    id: 'pf-user',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    value: P.chessUser || S.settings.user || '',
    placeholder: 'Tu usuario',
  });
  const plat = h('div', { class: 'seg', role: 'group', 'aria-label': 'Dónde juegas' });
  for (const [k, label] of [
    ['chesscom', 'Chess.com'],
    ['lichess', 'Lichess'],
    ['none', 'En ningún lado'],
  ]) {
    plat.append(
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': G.platform === k ? 'true' : 'false',
          onclick: () => {
            G.platform = k;
            G._name = name.value;
            G._user = user.value;
            renderGate();
          },
        },
        label,
      ),
    );
  }
  if (G._name !== undefined) {
    name.value = G._name;
    user.value = G._user;
  }
  const keep = () => {
    G._name = name.value;
    G._user = user.value;
  };
  const curPhoto =
    G._photo !== undefined
      ? G._photo
      : P.photo !== undefined
        ? P.photo
        : (S.account && S.account.photo) || '';
  const photoField = h(
    'div',
    { class: 'field' },
    h('span', null, 'Tu foto (opcional)'),
    h(
      'div',
      { class: 'photo-row' },
      avatarEl('avatar', curPhoto),
      h(
        'button',
        {
          type: 'button',
          class: 'btn small',
          onclick: async () => {
            const d = await pickPhoto();
            if (d) {
              keep();
              G._photo = d;
              renderGate();
            }
          },
        },
        curPhoto ? 'Cambiar foto' : 'Elegir foto',
      ),
      curPhoto
        ? h(
            'button',
            {
              type: 'button',
              class: 'linkbtn',
              onclick: () => {
                keep();
                G._photo = '';
                renderGate();
              },
            },
            'Quitar',
          )
        : null,
    ),
  );
  const LEVELS = [
    ['new', 'Todavía no sé jugar', 'Karen te enseña desde cero, pieza por pieza'],
    ['lt600', 'Empezando', 'menos de 600'],
    ['600', 'Intermedio', '600 a 1000'],
    ['1000', 'Avanzado', '1000 a 1400'],
    ['1400', 'Fuerte', 'más de 1400'],
  ];
  const lv = h(
    'div',
    { class: 'choice-grid', role: 'group', 'aria-label': 'Tu nivel' },
    LEVELS.map(([k, t, sub]) =>
      h(
        'button',
        {
          type: 'button',
          class: 'choice' + (k === 'new' ? ' wide' : ''),
          'aria-pressed': G.level === k ? 'true' : 'false',
          onclick: () => {
            G.level = k;
            G._name = name.value;
            G._user = user.value;
            renderGate();
          },
        },
        t,
        h('small', null, sub),
      ),
    ),
  );
  box.append(
    h(
      'div',
      { class: 'gate-head' },
      G.edit
        ? h(
            'button',
            {
              class: 'icon-btn',
              'aria-label': 'Cancelar',
              onclick: () => {
                closeGate();
                refreshAll();
              },
            },
            icon('i-close'),
          )
        : null,
      h(
        'div',
        null,
        h(
          'div',
          { class: 'section-title', style: { margin: 0 } },
          G.edit ? 'Tu perfil' : 'Paso 1 de 2',
        ),
        h('h2', null, G.edit ? 'Edita tu perfil' : 'Cuéntanos de ti'),
      ),
    ),
    h(
      'p',
      { class: 'muted', style: { margin: 0 } },
      'Con esto ajustamos los puzzles a tu nivel y traemos tus partidas.',
    ),
    h(
      'form',
      {
        class: 'stack',
        onsubmit: e => {
          e.preventDefault();
          saveProfile(name.value.trim(), G.platform, user.value.trim(), G.level);
        },
      },
      h('label', { class: 'field', for: 'pf-name' }, '¿Cómo te llamamos?', name),
      photoField,
      h('div', { class: 'field' }, h('span', null, '¿Dónde juegas?'), plat),
      G.platform === 'none'
        ? null
        : h(
            'label',
            { class: 'field', for: 'pf-user' },
            `Tu usuario de ${G.platform === 'lichess' ? 'Lichess' : 'Chess.com'} (opcional)`,
            user,
          ),
      h('div', { class: 'field' }, h('span', null, '¿Cuál es tu nivel?'), lv),
      ...gateNotices(),
      h('button', { class: 'btn primary big', type: 'submit' }, G.edit ? 'Guardar' : 'Continuar'),
    ),
  );
  if (!name.value) setTimeout(() => name.focus({ preventScroll: true }), 50);
}

// Valida y guarda el perfil.
function saveProfile(name, platform, chessUser, level) {
  name = (name || '')
    // eslint-disable-next-line no-control-regex -- aquí sí se quieren quitar
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 24);
  chessUser = (chessUser || '').trim();
  if (!name)
    return gate('profile', {
      err: 'Escribe cómo te llamamos.',
      platform,
      level,
      _name: name,
      _user: chessUser,
      edit: gateState.edit,
    });
  if (platform !== 'none' && chessUser && !USER_RE.test(chessUser))
    return gate('profile', {
      err: 'Ese usuario no es válido: solo letras, números, guion y guion bajo.',
      platform,
      level,
      _name: name,
      _user: chessUser,
      edit: gateState.edit,
    });
  const isNew = !S.profile;
  S.profile = Object.assign({}, S.profile, {
    name,
    platform,
    chessUser: platform === 'none' ? '' : chessUser,
    level: level || '600',
    createdAt: (S.profile && S.profile.createdAt) || Date.now(),
  });
  if (gateState._photo !== undefined) S.profile.photo = gateState._photo;
  if (platform !== 'none' && chessUser) {
    S.settings.platform = platform;
    S.settings.user = chessUser;
  }
  if (isNew && !S.ratingN) {
    S.rating = { new: 600, lt600: 700, 600: 800, 1000: 1000, 1400: 1200 }[S.profile.level] || 800;
    S.rankMax = 0;
    S.rankRules = 2;
  }
  // quien todavía no sabe jugar empieza por lo básico en la Escuela; los mundos de táctica esperan
  schState().needBasics = S.profile.level === 'new';
  if (!S.account) S.account = { provider: 'local' };
  save();
  const wasEdit = gateState.edit;
  closeGate();
  if (wasEdit) {
    refreshAll();
    toast('Perfil guardado.');
    return;
  }
  setTab('map');
  if (!S.profile.tutorialDone) setTimeout(startTour, 350);
}
