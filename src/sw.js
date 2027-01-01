/* Service worker (lo genera tools/build.py a partir de src/sw.js; no editar docs/sw.js a mano).
   Abre la app sin conexión y permite avisar cuando hay una versión nueva. Solo maneja archivos del propio sitio:
   las llamadas a Chess.com, Lichess y Firebase pasan directo a la red. */
const VERSION = '{{VERSION}}';
const CORE = '{{CORE}}';
const CACHE = 'peonarey-' + VERSION;
const RUNTIME = 'peonarey-rt'; // el motor (nombres con huella) y lo que se guarda al usarse: no se borra en cada versión

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))),
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(k => k.startsWith('peonarey-') && k !== CACHE && k !== RUNTIME)
            .map(k => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
// la app pide activar la versión nueva cuando la persona toca "Actualizar"
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname.slice(self.registration.scope.length - self.location.origin.length);
  // la página: primero la red (para ver siempre lo último si hay conexión); sin conexión, la
  // guardada
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(r => {
          if (r.ok) {
            const c = r.clone();
            caches.open(CACHE).then(x => x.put('index.html', c));
          }
          return r;
        })
        .catch(() => caches.match('index.html', { ignoreSearch: true })),
    );
    return;
  }
  // la configuración de cuentas puede cambiar sin build: red primero
  if (path === 'firebase-config.js') {
    e.respondWith(
      fetch(req)
        .then(r => {
          const c = r.clone();
          caches.open(RUNTIME).then(x => x.put(req, c));
          return r;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }
  // el motor: lo guardado (su nombre cambia si cambia el archivo); si no está, de la red y se
  // guarda
  if (path.startsWith('engine/')) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(
        hit =>
          hit ||
          fetch(req).then(r => {
            if (r.ok && r.type === 'basic') {
              const c = r.clone();
              caches.open(RUNTIME).then(x => x.put(req, c));
            }
            return r;
          }),
      ),
    );
    return;
  }
  // lo demás: lo de esta versión; si no, lo guardado mientras se trae lo nuevo (aperturas y
  // Firebase)
  e.respondWith(
    caches
      .open(CACHE)
      .then(c => c.match(req, { ignoreSearch: true }))
      .then(hit => {
        if (hit) return hit;
        const net = fetch(req).then(r => {
          if (r.ok && r.type === 'basic') {
            const c = r.clone();
            caches.open(RUNTIME).then(x => x.put(req, c));
          }
          return r;
        });
        return caches
          .match(req, { ignoreSearch: true })
          .then(old => (old ? (net.catch(() => null), old) : net));
      }),
  );
});
