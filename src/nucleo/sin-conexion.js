// Funciona sin conexión y avisa cuando hay versión nueva.
function registerSW() {
  if (
    !('serviceWorker' in navigator) ||
    (location.protocol !== 'https:' &&
      location.hostname !== 'localhost' &&
      location.hostname !== '127.0.0.1')
  )
    return;
  navigator.serviceWorker
    .register('sw.js')
    .then(reg => {
      const ask = w => {
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) updateBanner(w);
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) updateBanner(reg.waiting);
      reg.addEventListener('updatefound', () => ask(reg.installing));
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    })
    .catch(() => {
      /* sin service worker: la app funciona igual con conexión */
    });
  // en la primera visita el service worker toma la página sin recargarla; solo se recarga al
  // actualizar de versión
  let first = !navigator.serviceWorker.controller,
    reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (first) {
      first = false;
      return;
    }
    if (reloading) return;
    reloading = true;
    location.reload();
  });
}

// Aviso de versión nueva. Espera a que termines de jugar.
function updateBanner(w) {
  if ($('.upd-bar')) return;
  const bar = h(
    'div',
    { class: 'upd-bar', role: 'status' },
    icon('i-star'),
    h(
      'span',
      null,
      h('strong', null, 'Hay una versión nueva. '),
      'Actualiza cuando termines lo que estás haciendo.',
    ),
    h(
      'button',
      {
        class: 'btn small brass',
        onclick: () => {
          if (session || LS || DU || (PL && PL.kind === 'game')) {
            toast('Termina primero lo que estás jugando: se guarda tu avance.');
            return;
          }
          bar.remove();
          w.postMessage('skipWaiting');
        },
      },
      'Actualizar',
    ),
    h(
      'button',
      { class: 'icon-btn', 'aria-label': 'Después', onclick: () => bar.remove() },
      icon('i-close'),
    ),
  );
  document.body.append(bar);
  Sound.play('pop');
}
// navegador interno de Instagram o Facebook: Google no deja entrar desde ahí
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Snapchat/i.test(
  navigator.userAgent || '',
);
