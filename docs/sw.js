/* Service worker (lo genera tools/build.py a partir de src/sw.js; no editar docs/sw.js a mano).
   Abre la app sin conexión y permite avisar cuando hay una versión nueva. Solo maneja archivos del propio sitio:
   las llamadas a Chess.com, Lichess y Firebase pasan directo a la red. */
const VERSION = "7a08cc1d8225";
const CORE = ["./", "index.html", "apple-touch-icon.png", "favicon.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest", "og.png", "fondos/analizar.svg", "fondos/inicio.svg", "fondos/jugar.svg", "fondos/mapa.svg", "fondos/progreso.svg", "fonts/atkinson-hyperlegible-latin-400-normal.woff2", "fonts/atkinson-hyperlegible-latin-700-normal.woff2", "fonts/ibm-plex-mono-latin-500-normal.woff2", "fonts/shantell-sans-latin-700-normal.woff2", "fonts/shantell-sans-latin-800-normal.woff2", "mascota/base.png", "mascota/boca-abierta.png", "mascota/boca-dormida.png", "mascota/boca-grande.png", "mascota/boca-habla-seria.png", "mascota/boca-habla.png", "mascota/boca-hmm.png", "mascota/boca-media-sonrisa.png", "mascota/boca-o.png", "mascota/boca-ondulada.png", "mascota/boca-recta.png", "mascota/boca-sonrisa.png", "mascota/lentes-maestra.png", "mascota/lentes.png", "mascota/ojos-cerrados.png", "mascota/ojos-concentrada.png", "mascota/ojos-feliz.png", "mascota/ojos-guino.png", "mascota/ojos-orgullosa.png", "mascota/ojos-pensando.png", "mascota/ojos-preocupada.png", "mascota/ojos-seria.png", "mascota/ojos-sorprendida.png", "mascota/pose-bien.png", "mascota/pose-explica-abajo.png", "mascota/pose-explica-arriba.png", "mascota/pose-feliz-2.png", "mascota/pose-feliz.png", "mascota/pose-lupa.png", "mascota/pose-maestra-brazos-cruzados.png", "mascota/pose-maestra-concentracion.png", "mascota/pose-maestra-invita.png", "mascota/pose-maestra-pensador.png", "mascota/pose-maestra-puno-pecho.png", "mascota/pose-maestra-reposo.png", "mascota/pose-maestra-rey.png", "mascota/pose-maestra-saludo-militar.png", "mascota/pose-maestra-saludo.png", "mascota/pose-maestra-sienes.png", "mascota/pose-pensando.png", "mascota/pose-preocupada.png", "mascota/pose-pulgar.png", "mascota/pose-saludo.png", "mascota/pose-sorpresa.png", "sonidos/aro.mp3", "sonidos/arpa-62.mp3", "sonidos/arpa-69.mp3", "sonidos/arpa-76.mp3", "sonidos/arpa-83.mp3", "sonidos/arpa-89.mp3", "sonidos/bajo-34.mp3", "sonidos/bajo-38.mp3", "sonidos/bajo-42.mp3", "sonidos/bajo-45.mp3", "sonidos/bajo-49.mp3", "sonidos/bajo-52.mp3", "sonidos/bombo.mp3", "sonidos/campana-79.mp3", "sonidos/campana-84.mp3", "sonidos/campana-91.mp3", "sonidos/campana-96.mp3", "sonidos/clarinete-65.mp3", "sonidos/clarinete-70.mp3", "sonidos/clarinete-74.mp3", "sonidos/clarinete-77.mp3", "sonidos/clarinete-82.mp3", "sonidos/clave.mp3", "sonidos/comer1.mp3", "sonidos/comer2.mp3", "sonidos/comer3.mp3", "sonidos/corcho.mp3", "sonidos/crece.mp3", "sonidos/cuerdas-48.mp3", "sonidos/cuerdas-53.mp3", "sonidos/cuerdas-57.mp3", "sonidos/cuerdas-60.mp3", "sonidos/cuerdas-64.mp3", "sonidos/cuerdas-67.mp3", "sonidos/flauta-69.mp3", "sonidos/flauta-76.mp3", "sonidos/flauta-84.mp3", "sonidos/fosforo.mp3", "sonidos/golpe.mp3", "sonidos/gong.mp3", "sonidos/hoja1.mp3", "sonidos/hoja2.mp3", "sonidos/lapiz1.mp3", "sonidos/lapiz2.mp3", "sonidos/lapiz3.mp3", "sonidos/lapiz4.mp3", "sonidos/marimba-55.mp3", "sonidos/marimba-65.mp3", "sonidos/marimba-72.mp3", "sonidos/marimba-79.mp3", "sonidos/marimba-89.mp3", "sonidos/piano-48.mp3", "sonidos/piano-55.mp3", "sonidos/piano-60.mp3", "sonidos/piano-67.mp3", "sonidos/piano-72.mp3", "sonidos/piano-79.mp3", "sonidos/piano-84.mp3", "sonidos/pieza1.mp3", "sonidos/pieza2.mp3", "sonidos/pieza3.mp3", "sonidos/pieza4.mp3", "sonidos/platillo.mp3", "sonidos/rama.mp3", "sonidos/redoble.mp3", "sonidos/ride.mp3", "sonidos/sello.mp3", "sonidos/shaker1.mp3", "sonidos/shaker2.mp3", "sonidos/sordina-68.mp3", "sonidos/sordina-74.mp3", "sonidos/sordina-77.mp3", "sonidos/sordina-81.mp3", "sonidos/tarola.mp3", "sonidos/tic.mp3", "sonidos/timbal.mp3", "sonidos/tomar1.mp3", "sonidos/tomar2.mp3", "sonidos/triangulo.mp3", "sonidos/trompeta-60.mp3", "sonidos/trompeta-67.mp3", "sonidos/trompeta-74.mp3", "sonidos/trompeta-81.mp3", "vendor/chess.js"];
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
