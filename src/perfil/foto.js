// Foto de perfil: se recorta cuadrada y se guarda pequeña (unos 10 KB) junto con el progreso.
function pickPhoto() {
  return new Promise(res => {
    const inp = h('input', {
      type: 'file',
      accept: 'image/*',
      style: { position: 'fixed', left: '-9999px' },
    });
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if (!f) return res(null);
      try {
        res(await shrinkPhoto(f));
      } catch (e) {
        toast(
          e && e.message === 'grande'
            ? 'Esa imagen pesa más de 15 MB. Prueba con otra.'
            : 'No pude leer esa imagen. Prueba con una foto JPG o PNG.',
        );
        res(null);
      }
    });
    document.body.append(inp);
    inp.click();
  });
}

// Recorta la foto cuadrada y la comprime.
async function shrinkPhoto(file, size = 192) {
  if (!/^image\//.test(file.type || 'image/')) throw new Error('tipo');
  if (file.size > 15e6) throw new Error('grande');
  // se vuelve a dibujar en un canvas: la foto guardada no conserva metadatos (EXIF, ubicación GPS)
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    let d = cv.toDataURL('image/webp', 0.82);
    if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', 0.85);
    return d;
  } finally {
    URL.revokeObjectURL(url);
  }
}
// photo: undefined = la del perfil (o la de Google), '' = sin foto
function avatarEl(cls = 'avatar', photo, name) {
  const P = S.profile || {},
    A = S.account || {};
  const src = photo !== undefined ? photo : P.photo !== undefined ? P.photo : A.photo || '';
  const initial = ((name || P.name || A.name || '?').trim().charAt(0) || '?').toUpperCase();
  const el = h('span', { class: cls, 'aria-hidden': 'true' });
  if (src) {
    const im = h('img', { src, alt: '', referrerpolicy: 'no-referrer', decoding: 'async' });
    im.addEventListener('error', () => {
      im.remove();
      el.textContent = initial;
    });
    el.append(im);
  } else el.textContent = initial;
  return el;
}

async function changePhoto() {
  const d = await pickPhoto();
  if (!d) return;
  S.profile = Object.assign({}, S.profile, { photo: d });
  save();
  renderProgress();
  toast('Foto actualizada.');
}

// Tarjeta de cuenta (en Progreso).
function accountCard() {
  const P = S.profile || {},
    A = S.account || {};
  const signed = A.provider === 'firebase' && !!Auth.user;
  const sub = signed
    ? A.email || 'Cuenta conectada'
    : A.provider === 'firebase'
      ? 'Conectando con tu cuenta…'
      : 'Sin cuenta: tu progreso se guarda en este navegador';
  const acts = h(
    'div',
    { class: 'acc-actions' },
    h(
      'button',
      { class: 'btn small', onclick: () => gate('profile', { edit: true }) },
      'Editar perfil',
    ),
    h('button', { class: 'btn small', onclick: () => startTour() }, 'Ver tutorial'),
  );
  if (signed) {
    const out = h(
      'button',
      {
        class: 'btn small',
        onclick: () => {
          out.replaceWith(
            h(
              'span',
              { class: 'confirm' },
              h('span', { style: { fontWeight: 700 } }, '¿Cerrar sesión?'),
              h(
                'button',
                {
                  class: 'btn small',
                  style: { borderColor: 'var(--bad)', color: 'var(--bad)' },
                  onclick: logout,
                },
                'Sí, salir',
              ),
              h('button', { class: 'btn small', onclick: () => renderProgress() }, 'Cancelar'),
            ),
          );
        },
      },
      'Cerrar sesión',
    );
    acts.append(out);
  } else {
    if (Auth.available())
      acts.append(
        h(
          'button',
          { class: 'btn small primary', onclick: () => gate('welcome', { upgrade: true }) },
          'Crear cuenta',
        ),
      );
    acts.append(h('button', { class: 'btn small', onclick: askLogout }, 'Cerrar sesión'));
  }
  return h(
    'div',
    { class: 'card account' },
    h(
      'button',
      {
        class: 'avatar-btn',
        type: 'button',
        'aria-label': 'Cambiar foto de perfil',
        title: 'Cambiar foto',
        onclick: changePhoto,
      },
      avatarEl(),
      h('span', { class: 'cam' }, icon('i-camera')),
    ),
    h(
      'div',
      { class: 'acc-info' },
      h('strong', null, P.name || 'Jugador'),
      h('span', { class: 'muted' }, sub),
    ),
    acts,
  );
}

// Muestra la entrada si no hay perfil y conecta la cuenta sin frenar el arranque.
function initAccount() {
  if (!S.profile) gate('welcome');
  if (Auth.available()) {
    const returning = S.account && S.account.provider === 'firebase';
    setTimeout(
      () =>
        Auth.load()
          .then(fb => attachAuthListener(fb))
          .catch(() => {
            if (returning)
              toast('No se pudo conectar con tu cuenta. Tu progreso se guarda en este navegador.');
          }),
      returning ? 0 : 1500,
    );
  }
}
