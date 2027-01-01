// Perfiles de este navegador: varias personas pueden usar la misma computadora.
// Al cerrar sesión, el progreso se guarda aparte y el perfil aparece en la pantalla de inicio para
// volver a entrar.
const PKEY = 'peonarey.profiles',
  pslot = id => 'peonarey.p.' + id;
const Profiles = {
  list() {
    try {
      const l = safeParse(localStorage.getItem(PKEY) || '[]');
      return Array.isArray(l)
        ? l.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string')
        : [];
    } catch (e) {
      return [];
    }
  },
  saveList(l) {
    try {
      localStorage.setItem(PKEY, JSON.stringify(l));
    } catch (e) {
      /* sin almacenamiento */
    }
  },
  logout(wipe) {
    if (S.profile) {
      const id = S.profile.id || (S.profile.id = Math.random().toString(36).slice(2, 10));
      const l = this.list().filter(p => p.id !== id);
      try {
        if (wipe) localStorage.removeItem(pslot(id));
        else {
          localStorage.setItem(pslot(id), JSON.stringify(S));
          l.unshift({
            id,
            name: S.profile.name || 'Jugador',
            photo: S.profile.photo || '',
            rating: Math.round(S.rating),
            rank: rankShown(),
            at: Date.now(),
          });
        }
      } catch (e) {
        toast('No hay espacio en este navegador para guardar tu perfil. No se cerró la sesión.');
        return;
      }
      this.saveList(l.slice(0, 8));
    }
    if (session) {
      session = null;
      if (board) {
        board.setInteractive(false);
        board.setPick(null);
      }
    }
    if (LS) schClose(true);
    S = defaultState();
    localSave();
    Mascot.hide(true);
    Music.update();
    gate('welcome', {
      info: wipe
        ? 'Cerraste sesión y se borraron tus datos de este navegador.'
        : 'Cerraste sesión. Tu perfil quedó guardado en este navegador.',
    });
  },
  enter(id) {
    let st = null;
    try {
      const raw = localStorage.getItem(pslot(id));
      if (raw) st = normalizeState(safeParse(raw));
    } catch (e) {
      /* dañado */
    }
    if (!st || !st.profile) {
      this.remove(id);
      gate('welcome', { err: 'Ese perfil ya no está en este navegador.' });
      return;
    }
    S = st;
    S.profile.id = id;
    localSave();
    closeGate();
    setTab('home');
    renderChips();
    toast(`¡Hola de nuevo, ${S.profile.name}!`);
  },
  remove(id) {
    try {
      localStorage.removeItem(pslot(id));
    } catch (e) {
      /* nada */
    }
    this.saveList(this.list().filter(p => p.id !== id));
  },
};

// Antes de salir ofrece guardar el perfil en este navegador.
function askLogout() {
  for (const old of $$('.modal')) old.remove();
  const signed = S.account && S.account.provider === 'firebase' && !!Auth.user;
  const close = () => {
    ov.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = e => {
    if (e.key === 'Escape') close();
  };
  let armed = false;
  const wipeBtn = signed
    ? null
    : h(
        'button',
        {
          class: 'btn danger-btn',
          onclick: () => {
            if (!armed) {
              armed = true;
              wipeBtn.textContent = 'Sí, borrar mis datos de aquí';
              return;
            }
            close();
            Profiles.logout(true);
          },
        },
        'Salir y borrar mis datos',
      );
  const ov = h(
    'div',
    {
      class: 'modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'lo-t',
      onclick: e => {
        if (e.target === ov) close();
      },
    },
    h(
      'div',
      { class: 'modal-card' },
      h('h2', { id: 'lo-t' }, '¿Cerrar sesión?'),
      h(
        'p',
        { class: 'muted' },
        signed
          ? 'Tu progreso está guardado en tu cuenta. Para volver, entra otra vez con Google o con tu correo.'
          : 'Tu perfil y tu progreso se quedan guardados en este navegador; para volver, elígelo en la pantalla de inicio. Si esta computadora no es tuya, mejor borra tus datos.',
      ),
      h(
        'div',
        { class: 'stack' },
        h(
          'button',
          {
            class: 'btn primary',
            onclick: () => {
              close();
              if (signed) logout();
              else Profiles.logout(false);
            },
          },
          'Cerrar sesión',
        ),
        wipeBtn,
        h('button', { class: 'btn ghost', onclick: close }, 'Cancelar'),
      ),
    ),
  );
  document.body.append(ov);
  document.addEventListener('keydown', onKey);
  setTimeout(() => {
    const b = $('.modal .btn.primary');
    if (b) b.focus();
  }, 30);
}

// Guarda el perfil aparte y vuelve a la entrada.
async function logout() {
  try {
    if (Auth.fb) await Auth.fb.auth().signOut();
  } catch (e) {
    /* sin conexión: se cierra igual en este navegador */
  }
  cloud = null;
  Auth.user = null;
  S = defaultState();
  localSave();
  PLUS = null;
  try {
    localStorage.removeItem(PLUS_KEY);
  } catch (e) {
    /* sin almacenamiento */
  }
  gate('welcome', { info: 'Cerraste sesión. Tu progreso quedó guardado en tu cuenta.' });
}
