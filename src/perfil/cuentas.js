// Cuenta, bienvenida y tutorial.
// Cuentas reales con Firebase (Google o correo) cuando el sitio tiene configuración en firebase- config.js.
// Sin configuración, el perfil y el progreso viven en este navegador.
const Auth = {
  fb: null,
  user: null,
  loading: null,
  listening: false,
  available() {
    const c = window.FIREBASE_CONFIG;
    return !!(c && c.apiKey && c.projectId);
  },
  load() {
    if (!this.loading) {
      this.loading = (async () => {
        for (const m of ['app', 'auth', 'firestore'])
          await loadScript(`vendor/firebase/firebase-${m}-compat.js`); // versión 10.14.1, servida desde el sitio
        const fb = window.firebase;
        if (!fb.apps.length) fb.initializeApp(window.FIREBASE_CONFIG);
        fb.auth().languageCode = 'es';
        this.fb = fb;
        return fb;
      })();
      this.loading.catch(() => {
        this.loading = null;
      });
    }
    return this.loading;
  },
};

// Carga un script del propio sitio solo cuando se necesita.
function loadScript(src) {
  return new Promise((res, rej) => {
    const abs = new URL(src, location.href).href;
    if ([...document.scripts].some(x => x.src === abs)) return res();
    const el = document.createElement('script');
    el.src = src;
    el.onload = res;
    el.onerror = () => rej(new Error('No se pudo cargar ' + src));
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
  'auth/password-does-not-meet-requirements':
    'Esa contraseña no cumple los requisitos. Usa al menos 8 caracteres con letras y números.',
  'auth/popup-closed-by-user': 'Cerraste la ventana de Google antes de terminar.',
  'auth/cancelled-popup-request': 'Cerraste la ventana de Google antes de terminar.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet e intenta de nuevo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/unauthorized-domain':
    'Este sitio no está autorizado en Firebase. Agrégalo en Authentication → Configuración → Dominios autorizados.',
  'auth/operation-not-allowed': 'Ese método de acceso no está activado en Firebase.',
};

const authMsg = e => AUTH_ERR[e && e.code] || 'No se pudo entrar. Intenta de nuevo.';

// Vuelve a dibujar la pestaña actual cuando cambia el progreso. No interrumpe una partida ni
// una lección.
function refreshAll() {
  renderChips();
  if (session) return;
  if (LS) return;
  if (PL || DU) return;
  applyVista();
  if (currentTab === 'home') renderHome();
  else if (currentTab === 'map') renderMap(false);
  else if (currentTab === 'progress') renderProgress();
  else if (currentTab === 'school') renderSchool();
  else if (currentTab === 'arena') renderArena();
  else if (AZ.view === 'home') renderAnalyze();
}

function fbRef(uid) {
  const doc = Auth.fb.firestore().collection('users').doc(uid);
  return {
    set: o => doc.set(o),
    get: async () => {
      const x = await doc.get();
      return { exists: x.exists, data: () => x.data() };
    },
  };
}

// Escucha los cambios de sesión una sola vez.
function attachAuthListener(fb) {
  if (Auth.listening) return;
  Auth.listening = true;
  fb.auth().onAuthStateChanged(u => {
    onFbUser(u);
  });
  fb.auth()
    .getRedirectResult()
    .catch(e => {
      if (e && e.code) gate('welcome', { err: authMsg(e) });
    });
}

// Entró o salió una cuenta: une el progreso de la nube con el de este navegador.
async function onFbUser(user) {
  if (!user) {
    const had = Auth.user || (S.account && S.account.provider === 'firebase' && S.owner);
    Auth.user = null;
    if (cloud && cloud.kind === 'firebase') cloud = null;
    if (had && S.owner)
      gate('welcome', {
        info: 'Tu sesión terminó. Vuelve a entrar para seguir guardando tu progreso en tu cuenta.',
      });
    return;
  }
  if (Auth.user && Auth.user.uid === user.uid && cloud) return;
  Auth.user = user;
  const ref = fbRef(user.uid);
  let d = null;
  try {
    const x = await ref.get();
    d = x.exists ? x.data() : null;
  } catch (e) {
    toast('No se pudo leer tu cuenta. Por ahora tu progreso se guarda en este navegador.');
    return;
  }
  if (d && d.state) {
    // La cuenta ya tenía progreso: si este navegador ya era de esta cuenta, se unen las dos
    // copias y gana la que tiene más avance;
    // si no, manda la nube.
    const remote = normalizeState(safeParse(d.state));
    remote.savedAt = d.savedAt || remote.savedAt || 0;
    S = S.owner === user.uid ? mergeStates(S, remote) : remote;
    if (!session) S.run = null;
  } else if (S.owner && S.owner !== user.uid) {
    S = defaultState(); // progreso de otra cuenta en este navegador: no se mezcla
  } // cuenta nueva: se queda con el progreso de invitado de este navegador
  S.owner = user.uid;
  S.account = {
    provider: 'firebase',
    email: user.email || '',
    name: user.displayName || '',
    photo: user.photoURL || '',
  };
  cloud = { ref, busy: false, pending: false, kind: 'firebase' };
  save();
  loadPlus(user.uid);
  if (!S.profile) return gate('profile');
  if (document.body.classList.contains('gated')) closeGate();
  refreshAll();
  if (!S.profile.tutorialDone) setTimeout(startTour, 350);
}

// Entra con Google en ventana; si el navegador la bloquea, redirige.
async function signInGoogle() {
  gate(gateState.step, { busy: 'google' });
  try {
    const fb = await Auth.load();
    attachAuthListener(fb);
    const provider = new fb.auth.GoogleAuthProvider();
    try {
      await fb.auth().signInWithPopup(provider);
    } catch (e) {
      if (
        e &&
        (e.code === 'auth/popup-blocked' ||
          e.code === 'auth/operation-not-supported-in-this-environment')
      ) {
        await fb.auth().signInWithRedirect(provider);
        return;
      }
      throw e;
    }
  } catch (e) {
    gate(gateState.step, {
      err:
        e && e.code
          ? authMsg(e)
          : 'No se pudo conectar con el servicio de cuentas. Revisa tu internet.',
    });
  }
}

// Entra o crea la cuenta con correo y contraseña.
async function signInEmail(email, pass) {
  if (!email || !pass) return gate('email', { email, err: 'Escribe tu correo y tu contraseña.' });
  if (gateState.mode === 'signup' && pass.length < 8)
    return gate('email', { email, err: 'La contraseña necesita al menos 8 caracteres.' });
  gate('email', { email, busy: true });
  try {
    const fb = await Auth.load();
    attachAuthListener(fb);
    if (gateState.mode === 'signup') await fb.auth().createUserWithEmailAndPassword(email, pass);
    else await fb.auth().signInWithEmailAndPassword(email, pass);
  } catch (e) {
    gate('email', {
      email,
      err:
        e && e.code
          ? authMsg(e)
          : 'No se pudo conectar con el servicio de cuentas. Revisa tu internet.',
    });
  }
}

// Manda el correo para cambiar la contraseña.
async function resetPassword(email) {
  if (!email)
    return gate('email', {
      err: 'Escribe tu correo arriba y vuelve a tocar "Olvidé mi contraseña".',
    });
  try {
    const fb = await Auth.load();
    await fb.auth().sendPasswordResetEmail(email);
    gate('email', {
      email,
      info: `Si hay una cuenta con ${email}, te llegará un correo para cambiar tu contraseña.`,
    });
  } catch (e) {
    gate('email', { email, err: authMsg(e) });
  }
}
