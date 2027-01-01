// Mascota.
// Personaje ilustrado por Karen. Se anima por capas: el cuerpo respira, salta y se inclina; encima
// va la cara
// (ojos y boca, hechos a partir de su dibujo), luego los accesorios (corona, lentes…) y las reacciones
// estilo manga (gota, brillos, "!", idea…). Ojos y boca son capas separadas: así parpadea y mueve
// la boca
// al hablar sin perder la expresión. Cada capa es un PNG transparente del mismo tamaño que base.png
// (assets/mascota/ojos-*.png y boca-*.png); null en una cara quiere decir "como en el dibujo original".
//
// Los gestos (brazos, manos y ropa) son poses de cuerpo completo hechas a partir del dibujo de
// Karen: cada una lleva
// la cabeza original de Karen en el mismo lugar que base.png, así que la cara (ojos, boca,
// parpadeo, lentes)
// encaja igual en todas. Al cambiar de gesto la pose nueva entra con un fundido corto, junto con
// el saltito o
// el balanceo del cuerpo que ya tiene cada ánimo. Las poses miden 620 x 1162 y empiezan en (-100,
// -60): los
// brazos y las manos pueden salirse del dibujo original.
const MASCOT = {
  name: 'Karen',
  w: 420,
  h: 1102, // tamaño del dibujo base en sus unidades (pixeles del PNG)
  base: 'mascota/base.png',
  glasses: 'mascota/lentes.png',
  eyes: ['cerrados', 'feliz', 'guino', 'sorprendida', 'pensando', 'preocupada'],
  mouths: ['sonrisa', 'abierta', 'grande', 'o', 'dormida', 'hmm', 'ondulada', 'habla'],
  faces: {
    // ánimo: [ojos, boca]
    idle: [null, null],
    point: [null, 'sonrisa'],
    happy: ['feliz', 'abierta'],
    cheer: ['feliz', 'grande'],
    wave: ['guino', null],
    think: ['pensando', 'hmm'],
    surprise: ['sorprendida', 'o'],
    worry: ['preocupada', 'ondulada'],
    angry: ['preocupada', 'ondulada'],
    sleepy: ['cerrados', 'dormida'],
  },
  blink: 'cerrados',
  talk: 'habla',
  openEyes: [null, 'sorprendida', 'pensando', 'preocupada', 'seria', 'orgullosa', 'concentrada'], // las que pueden parpadear
  // Karen maestra (duelo final): blazer, falda, lentes rectangulares y cara seria. Cada ánimo
  // "m-…" es una pose
  // famosa de ajedrecista con su cara. Al hablar usa una boca seria, sin la lengua de fuera.
  master: {
    'm-idle': { pose: 'maestra-reposo', face: ['seria', 'recta'] }, // de pie, esperando tu jugada
    'm-hello': { pose: 'maestra-saludo', face: ['seria', 'media-sonrisa'] }, // bienvenida al duelo
    'm-think': { pose: 'maestra-pensador', face: ['concentrada', 'recta'] }, // su turno: calcula
    'm-focus': { pose: 'maestra-concentracion', face: ['concentrada', 'recta'] }, // jugadas críticas
    'm-winning': { pose: 'maestra-brazos-cruzados', face: ['orgullosa', 'media-sonrisa'] }, // ella va ganando
    'm-shock': { pose: 'maestra-sienes', face: ['sorprendida', 'o'] }, // tu jugada brillante
    'm-respect': { pose: 'maestra-saludo-militar', face: ['seria', 'media-sonrisa'] }, // buena jugada tuya
    'm-offer': { pose: 'maestra-invita', face: ['seria', 'media-sonrisa'] }, // tablas, "tu turno"
    'm-win': { pose: 'maestra-puno-pecho', face: ['orgullosa', 'recta'] }, // Karen gana
    'm-lose': { pose: 'maestra-rey', face: ['orgullosa', 'media-sonrisa'] }, // Karen tumba su rey
  },
  masterTalk: 'habla-seria',
  masterGlasses: 'mascota/lentes-maestra.png',
  // Pose de cada ánimo (si hay varias, se turnan). Sin pose = brazos abajo, como en el dibujo original.
  // "Explica" (point) señala arriba o abajo según dónde esté lo que explica.
  poses: {
    point: ['explica-arriba'],
    happy: ['feliz', 'feliz-2', 'pulgar'], // puño arriba de un lado o del otro, o pulgar arriba
    cheer: ['bien'], // los dos puños arriba
    wave: ['saludo'], // ✌ junto a la cara (con guiño)
    think: ['pensando'], // el índice en la mejilla, un brazo cruzado
    surprise: ['sorpresa'], // las palmas arriba: "¡¿qué?!"
    worry: ['preocupada'], // las manos juntas bajo la barbilla
  },
  lupa: 'lupa', // la lupa en la mano (con el accesorio "magnifier")
  pointDown: 'explica-abajo',
  posebox: { x: -100, y: -60, width: 620, height: 1162 },
  src: (kind, name) => `mascota/${kind}-${name}.png`,
  poseSrc: name => `mascota/pose-${name}.png`,
  all() {
    const poses = new Set([...Object.values(this.poses).flat(), this.lupa, this.pointDown]);
    return [
      this.base,
      this.glasses,
      ...[...poses].map(this.poseSrc),
      ...this.eyes.map(n => this.src('ojos', n)),
      ...this.mouths.map(n => this.src('boca', n)),
    ];
  },
  // las capas de la maestra solo se cargan cuando el duelo ya está abierto
  allMaster() {
    const M = Object.values(this.master);
    return [
      this.masterGlasses,
      this.src('boca', this.masterTalk),
      ...new Set([
        ...M.map(m => this.poseSrc(m.pose)),
        ...M.map(m => this.src('ojos', m.face[0])),
        ...M.map(m => this.src('boca', m.face[1])),
      ]),
    ];
  },
};
// Se cargan una sola vez para que el primer parpadeo o el primer gesto no tarden.
let mascotLoaded = false,
  masterLoaded = false;
function preloadMascot() {
  if (mascotLoaded) return;
  mascotLoaded = true;
  for (const src of MASCOT.all()) {
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
  }
}

// Carga los dibujos de Karen maestra solo cuando hacen falta.
function preloadMaster() {
  if (masterLoaded) return Promise.resolve();
  masterLoaded = true;
  return Promise.all(
    MASCOT.allMaster().map(
      src =>
        new Promise(res => {
          const im = new Image();
          im.decoding = 'async';
          im.onload = im.onerror = res;
          im.src = src;
        }),
    ),
  );
}
const MV = { x: -90, y: -210, w: 620, h: 1312 }; // lienzo con espacio para reacciones arriba y a los lados
const KHEAD = { x: 30, y: -6, w: 310, h: 310 }; // solo la cara, para el circulito junto al tablero
const INK = '#1b1424',
  RED = '#e3141b';
const star4 = (x, y, r, fill, d = 0) =>
  `<path class="tw" style="animation-delay:${d}s" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
const zpath = (x, y, w) =>
  `<path d="M${x} ${y}h${w}l${-w} ${w}h${w}" fill="none" stroke="${INK}" stroke-width="${Math.max(7, w / 5)}" stroke-linecap="round" stroke-linejoin="round"/>`;
const note = (x, y, fill) =>
  `<g><ellipse cx="${x}" cy="${y}" rx="17" ry="12" transform="rotate(-20 ${x} ${y})" fill="${fill}" stroke="${INK}" stroke-width="5"/><path d="M${x + 14} ${y - 4}V${y - 70}q18 10 26 30" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g>`;
const EMOTES = {
  // todas del lado izquierdo y arriba de la cabeza (a la derecha va el globo), lejos de las
  // manos levantadas
  sparkle:
    star4(46, -44, 34, '#fff', 0) +
    star4(112, -150, 44, RED, 0.25) +
    star4(-30, 52, 22, '#fff', 0.5) +
    star4(240, -176, 26, '#fff', 0.7),
  sweat: `<g class="drip"><path d="M84 28C66 68 60 90 74 104c15 14 38 2 32-22-3-14-12-32-22-54z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M78 80c-2 7 0 13 5 16" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g>`,
  exclaim: `<g class="popin"><g transform="translate(96 0)"><path d="M42 -196h36l-10 86h-16z" fill="${RED}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cx="60" cy="-84" r="13" fill="${RED}" stroke="${INK}" stroke-width="6"/><path d="M118 -66l14-28M8 -84l-24-18M112 -140l26-14" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g></g>`,
  question: `<g class="popin"><g transform="translate(110 -20)"><path d="M30 -160c0-40 66-44 66-6 0 26-30 26-30 54" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path d="M30 -160c0-40 66-44 66-6 0 26-30 26-30 54" fill="none" stroke="${RED}" stroke-width="9" stroke-linecap="round"/><circle cx="66" cy="-76" r="12" fill="${RED}" stroke="${INK}" stroke-width="6"/></g></g>`,
  vein: `<g class="throb" fill="none" stroke-linecap="round"><g stroke="${INK}" stroke-width="16"><path d="M18 8q12 12 0 26"/><path d="M54 8q-12 12 0 26"/><path d="M22 2q14 12 28 0"/><path d="M22 40q14-12 28 0"/></g><g stroke="${RED}" stroke-width="8"><path d="M18 8q12 12 0 26"/><path d="M54 8q-12 12 0 26"/><path d="M22 2q14 12 28 0"/><path d="M22 40q14-12 28 0"/></g></g>`,
  think: `<g class="popin"><circle cx="196" cy="-22" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="178" cy="-62" r="16" fill="#fff" stroke="${INK}" stroke-width="6"/><g transform="translate(-214 -44)"><path d="M300 -112c-6-34 34-50 54-30 14-26 62-20 64 12 30 4 34 46 6 54-4 26-44 30-58 14-18 18-56 12-60-14-28-4-30-40-6-36z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><g class="dots"><circle cx="336" cy="-104" r="8" fill="${INK}"/><circle cx="364" cy="-104" r="8" fill="${INK}"/><circle cx="392" cy="-104" r="8" fill="${RED}"/></g></g></g>`,
  idea: `<g class="popin"><g transform="translate(-170 -16)"><path d="M300 -60c-34-16-40-70-6-90 30-18 72 4 70 40-1 22-14 30-20 48z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M302 -58h40l-4 22h-32z" fill="${INK}"/><path d="M318 -120q10 18 0 36" fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round"/><g stroke="${RED}" stroke-width="8" stroke-linecap="round" class="rays"><path d="M266 -152l-18-14"/><path d="M322 -182v-24"/><path d="M380 -152l18-14"/><path d="M392 -104h22"/></g></g></g>`,
  zzz: `<g class="float">${zpath(96, -72, 30)}${zpath(54, -142, 42)}${zpath(12, -204, 50)}</g>`, // a un lado del gorro de dormir
  heart: `<g class="beat"><g transform="translate(-150 -60)"><path d="M300 -40c-48-34-44-80-12-80 16 0 24 12 26 20 2-8 10-20 26-20 32 0 36 46-12 80l-14 10z" fill="${RED}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/></g></g>`,
  notes: `<g class="float">${note(170, -50, INK)}${note(96, -130, RED)}</g>`,
};
const PROPS = {
  crown: `<g class="prop-drop"><g transform="translate(180 18) rotate(-9)"><path d="M-70 0l-8-66 40 34 38-82 38 82 40-34-8 66z" fill="${RED}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><rect x="-72" y="-8" width="144" height="20" rx="4" fill="${INK}"/><circle cx="-36" cy="2" r="5" fill="#fff"/><circle cx="0" cy="2" r="5" fill="#fff"/><circle cx="36" cy="2" r="5" fill="#fff"/><circle cx="-78" cy="-66" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="0" cy="-82" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="78" cy="-66" r="10" fill="#fff" stroke="${INK}" stroke-width="5"/></g></g>`,
  partyhat: `<g class="prop-drop"><g transform="translate(196 14) rotate(16)"><path d="M-50 0L0 -128 50 0z" fill="#fff" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-30 -52L18 -36M-16 -88L10 -80M-42 -20L36 -2" stroke="${RED}" stroke-width="12" stroke-linecap="round"/><path d="M-52 0q52 18 104 0" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><circle cx="0" cy="-132" r="15" fill="${RED}" stroke="${INK}" stroke-width="6"/></g></g>`,
  nightcap: `<g class="prop-drop"><path d="M92 50C96 -30 210 -64 268 -6c30 30 50 74 74 120l-34 6c-16-40-30-62-46-74l-6 30C200 34 140 38 92 50z" fill="${RED}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M90 46q90-34 176-10l2 26q-90-22-176 10z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cx="330" cy="126" r="22" fill="#fff" stroke="${INK}" stroke-width="7"/></g>`,
};
// En modo oscuro las líneas de tinta se perderían contra el fondo: cada reacción lleva debajo una
// copia con
// contorno claro, como una estampa (la copia solo se ve en modo oscuro).
const halo = svg => `<g class="m-halo">${svg}</g>${svg}`;
const THEME_WORLD = t =>
  t.includes('defense')
    ? 'defense'
    : t.includes('mateIn1')
      ? 'mate1'
      : t.includes('mateIn2')
        ? 'mate2'
        : t.includes('fork')
          ? 'fork'
          : t.some(x => x === 'pin' || x === 'skewer')
            ? 'pin'
            : t.includes('discoveredAttack')
              ? 'discovered'
              : t.includes('hangingPiece')
                ? 'hanging'
                : 'mix';
// Elige una frase de Karen sin repetir hasta agotar la lista, y nunca la misma dos veces seguidas.
// {name}, {n}, {rank}, {rating}, {lesson}, {move} y {streak} se cambian por sus valores.
const LINE_BAG = {};

// Frase de una lista sin repetir hasta agotarla. vars llena los {huecos}.
function karenLine(pool, vars = {}) {
  const list = KAREN_LINES[pool];
  if (!list || !list.length) return '';
  let bag = LINE_BAG[pool];
  if (!bag || !bag.left.length) {
    const last = bag ? bag.last : -1,
      idx = shuffle(list.map((_, i) => i));
    if (idx.length > 1 && idx[0] === last) idx.push(idx.shift());
    bag = LINE_BAG[pool] = { left: idx, last };
  }
  const i = bag.left.shift();
  bag.last = i;
  const fill = t =>
    t
      .replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null && vars[k] !== '' ? String(vars[k]) : ''))
      .replace(/,\s*([!?.¡¿])/g, '$1')
      .replace(/¡\s*!\s*/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  const item = list[i];
  return typeof item === 'string' ? fill(item) : Object.assign({}, item, { text: fill(item.text) });
}
// Un dibujo de Karen con sus capas: cuerpo que respira, ánimo, accesorios y reacciones.
// Lo usan la mascota flotante, la Escuela y las celebraciones; vb recorta el dibujo (MV = completo).
class KarenFig {
  constructor(vb = MV) {
    preloadMascot();
    this.timers = {};
    this.mood = 'idle';
    this.face = MASCOT.faces.idle;
    this.shown = [null, null];
    this.talking = false;
    this.lastPose = {};
    this.svg = svgEl('svg', {
      viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
      preserveAspectRatio: 'xMidYMin meet',
      class: 'm-svg',
      'aria-hidden': 'true',
    });
    const full = { x: 0, y: 0, width: MASCOT.w, height: MASCOT.h };
    const layer = () => svgEl('image', Object.assign({ display: 'none' }, full));
    // cuerpo (con el gesto) · pose que entra con fundido · ojos · boca · lentes · accesorios · reacciones
    this.img = svgEl('image', Object.assign({ href: MASCOT.base }, full));
    this.next = svgEl('image', Object.assign({ display: 'none' }, full));
    this.bodyPose = null;
    this.eyes = layer();
    this.mouth = layer();
    this.lentes = svgEl(
      'image',
      Object.assign({ href: MASCOT.glasses, class: 'm-lentes', display: 'none' }, full),
    );
    this.lentesM = svgEl('image', Object.assign({ class: 'm-lentes', display: 'none' }, full)); // los de la maestra (se cargan al usarlos)
    this.props = svgEl('g', { class: 'm-props' });
    this.emote = svgEl('g', { class: 'm-emote' });
    this.svg.append(
      this.img,
      this.next,
      this.eyes,
      this.mouth,
      this.lentes,
      this.lentesM,
      this.props,
      this.emote,
    );
    this.body = h('div', { class: 'm-body' });
    this.body.append(this.svg);
    // parpadea sola mientras esté en la página (la mascota flotante lo controla ella misma al mostrarse)
    const born = Date.now();
    this.startBlink(() => this.body.isConnected || Date.now() - born < 4000);
  }
  // pone una capa de la cara; si el nombre es null se ve la del dibujo original
  setLayer(i, name) {
    if (this.shown[i] === name) return;
    this.shown[i] = name;
    const el = i ? this.mouth : this.eyes;
    if (!name) {
      el.setAttribute('display', 'none');
      return;
    }
    el.setAttribute('href', MASCOT.src(i ? 'boca' : 'ojos', name));
    el.removeAttribute('display');
  }
  pose({ mood = 'idle', prop = null, emote = null, at = null } = {}, bigEmote = false) {
    const M = MASCOT.master[mood];
    this.mood = mood;
    this.face = M ? M.face : MASCOT.faces[mood] || MASCOT.faces.idle;
    clearTimeout(this.timers.unblink);
    this.setLayer(0, this.face[0]);
    if (!this.talking) this.setLayer(1, this.face[1]); // si está hablando, la boca nueva entra en el siguiente movimiento
    this.body.removeAttribute('data-mood');
    void this.body.offsetWidth;
    this.body.setAttribute('data-mood', mood);
    const props = [].concat(prop || []);
    this.setPose(M ? M.pose : props.includes('magnifier') ? MASCOT.lupa : this.poseFor(mood, at));
    // la maestra siempre lleva sus lentes rectangulares; caen a la cara la primera vez
    if (!!M !== !this.lentesM.hasAttribute('display')) {
      if (M) {
        this.lentesM.setAttribute('href', MASCOT.masterGlasses);
        this.lentesM.removeAttribute('display');
        this.lentesM.classList.remove('pop');
        void this.lentesM.getBoundingClientRect();
        this.lentesM.classList.add('pop');
      } else this.lentesM.setAttribute('display', 'none');
    }
    const lentes = !M && props.includes('glasses');
    if (lentes !== !this.lentes.hasAttribute('display')) {
      if (lentes) {
        this.lentes.removeAttribute('display');
        this.lentes.classList.remove('pop');
        void this.lentes.getBoundingClientRect();
        this.lentes.classList.add('pop');
      } else this.lentes.setAttribute('display', 'none');
    }
    this.props.innerHTML = props.map(p => (PROPS[p] ? halo(PROPS[p]) : '')).join('');
    this.emote.innerHTML = emote && EMOTES[emote] ? halo(EMOTES[emote]) : '';
    // en pantallas chicas las reacciones se dibujan un poco más grandes para que se lean
    this.emote.setAttribute(
      'transform',
      bigEmote ? 'translate(170 0) scale(1.3) translate(-170 0)' : '',
    );
  }
  // Dónde queda en la pantalla un punto del dibujo. La mascota flotante lo cambia por su
  // posición final (así no
  // cuenta la animación con la que entra desde abajo).
  toScreen(x, y) {
    const m = this.svg.getScreenCTM && this.svg.getScreenCTM();
    if (!m || !this.svg.isConnected) return null;
    const p = new DOMPoint(x, y).matrixTransform(m);
    return { x: p.x, y: p.y };
  }
  // Qué pose lleva un ánimo. Si tiene varias se turnan (nunca la misma dos veces seguidas).
  // "Explica" señala hacia
  // abajo cuando lo que explica (lo resaltado del tutorial, el tablero, un botón) queda abajo
  // del hombro.
  poseFor(mood, at) {
    const list = MASCOT.poses[mood];
    if (!list) return null;
    if (mood === 'point') {
      const target = typeof at === 'function' ? at() : at || (this.pointAt && this.pointAt());
      const S = target && this.toScreen(264, 300);
      if (S) {
        const r = target.getBoundingClientRect
          ? target.getBoundingClientRect()
          : { left: target.x, top: target.y, width: 0, height: 0 };
        if (r.top + r.height / 2 > S.y + 30) return MASCOT.pointDown;
      }
      return list[0];
    }
    if (list.length === 1) return list[0];
    const opts = list.filter(p => p !== this.lastPose[mood]);
    const p = opts[Math.floor(Math.random() * opts.length)];
    this.lastPose[mood] = p;
    return p;
  }
  // Cambia el dibujo del cuerpo. La pose nueva aparece encima de la anterior con un fundido
  // rápido y luego se
  // desvanece lo que quedaba de la anterior (los brazos que ya no están): así nunca se ve el
  // cuerpo transparente.
  setPose(name) {
    if (name === this.bodyPose) return;
    this.bodyPose = name;
    const href = name ? MASCOT.poseSrc(name) : MASCOT.base;
    const box = name ? MASCOT.posebox : { x: 0, y: 0, width: MASCOT.w, height: MASCOT.h };
    const apply = el => {
      el.setAttribute('href', href);
      for (const k in box) el.setAttribute(k, box[k]);
    };
    const { img, next } = this,
      st = (el, t, o) => {
        el.style.transition = t;
        el.style.opacity = o;
      };
    clearTimeout(this.timers.pose);
    if (this.pending) this.pending(); // termina el cambio anterior si todavía no acababa
    const finish = (this.pending = () => {
      this.pending = null;
      clearTimeout(this.timers.pose);
      st(img, 'none', 1);
      apply(img);
      next.setAttribute('display', 'none');
    });
    if (reduceMotion || !this.body.isConnected) {
      finish();
      return;
    }
    apply(next);
    st(next, 'none', 0);
    next.removeAttribute('display');
    void next.getBoundingClientRect();
    st(next, 'opacity .12s ease-out', 1);
    this.timers.pose = setTimeout(() => {
      st(img, 'opacity .1s ease-in', 0);
      this.timers.pose = setTimeout(finish, 110);
    }, 120);
  }
  // Al hablar la boca se abre y se cierra a un ritmo un poco irregular, como al decir sílabas.
  // Con movimiento reducido solo se queda abierta mientras escribe.
  talkMouth() {
    return MASCOT.master[this.mood] ? MASCOT.masterTalk : MASCOT.talk;
  }
  startTalk() {
    this.body.classList.add('talking');
    this.talking = true;
    clearTimeout(this.timers.talk);
    if (reduceMotion) {
      this.setLayer(1, this.talkMouth());
      return;
    }
    let open = false;
    const flap = () => {
      open = !open;
      this.setLayer(1, open ? this.talkMouth() : this.face[1]);
      this.timers.talk = setTimeout(
        flap,
        open ? 100 + Math.random() * 70 : 70 + Math.random() * 60,
      );
    };
    flap();
  }
  // en comas y puntos la boca se cierra un momento, como al tomar aire
  rest(ms) {
    if (!this.talking || reduceMotion) return;
    clearTimeout(this.timers.talk);
    this.setLayer(1, this.face[1]);
    this.timers.talk = setTimeout(() => {
      if (this.talking) this.startTalk();
    }, ms);
  }
  stopTalk() {
    this.body.classList.remove('talking');
    this.talking = false;
    clearTimeout(this.timers.talk);
    this.setLayer(1, this.face[1]);
  }
  startBlink(alive) {
    clearTimeout(this.timers.blink);
    if (reduceMotion) return;
    const blink = then => {
      if (!MASCOT.openEyes.includes(this.face[0])) return;
      this.setLayer(0, MASCOT.blink);
      this.timers.unblink = setTimeout(() => {
        this.setLayer(0, this.face[0]);
        if (then) this.timers.unblink = setTimeout(then, 140);
      }, 120);
    };
    const go = () => {
      if (!alive()) return;
      blink(Math.random() < 0.18 ? () => blink() : null); // a veces parpadea dos veces seguidas
      this.timers.blink = setTimeout(go, 2600 + Math.random() * 3600);
    };
    this.timers.blink = setTimeout(go, 1400 + Math.random() * 1200);
  }
  stopBlink() {
    clearTimeout(this.timers.blink);
    clearTimeout(this.timers.unblink);
    this.setLayer(0, this.face[0]);
  }
}
// Escribe letra por letra con una vocecita por letra, como en los juegos de rol. Cada globo tarda
// 2.6 s como máximo:
// los textos largos van más rápido. El globo ya tiene su tamaño final desde el principio, así no "brinca".
class Typer {
  constructor() {
    this.cur = null;
    this.t = null;
  }
  type(el, text, fig, done) {
    this.stop();
    const hidden = !el.offsetParent; // con Karen oculta no se escribe ni suena: el texto queda listo de una vez
    const shown = h('span', { class: 'ty-text', 'aria-hidden': 'true' });
    el.textContent = '';
    el.append(
      h('span', { class: 'ty-ghost', 'aria-hidden': 'true' }, text),
      shown,
      h('span', { class: 'visually-hidden' }, text),
    );
    const pause = { '.': 4, '!': 4, '?': 4, ',': 2.5, ':': 2.5, ';': 2.5, '…': 4 };
    const chars = [...text],
      weight = chars.reduce((a, c) => a + (pause[c] || 1), 0);
    const step = clamp(2600 / weight, 8, 34);
    let i = 0,
      lastSnd = 0;
    const cur = (this.cur = { text, shown, done, fig });
    if (hidden) return this.finish();
    if (fig) fig.startTalk();
    const tick = () => {
      if (this.cur !== cur) return;
      if (i >= chars.length) return this.finish();
      const c = chars[i++];
      shown.textContent = chars.slice(0, i).join('');
      if (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(c)) {
        const now = performance.now();
        if (now - lastSnd > 18) {
          lastSnd = now;
          Sound.play('voice');
        }
      } else if (fig && (pause[c] || 1) >= 2.5 && i < chars.length) fig.rest(step * pause[c] + 40);
      this.t = setTimeout(tick, step * (pause[c] || 1));
    };
    tick();
  }
  finish() {
    const c = this.cur;
    if (!c) return;
    clearTimeout(this.t);
    this.cur = null;
    c.shown.textContent = c.text;
    if (c.fig) c.fig.stopTalk();
    if (c.done) c.done();
  }
  stop() {
    const c = this.cur;
    clearTimeout(this.t);
    this.cur = null;
    if (c && c.fig) c.fig.stopTalk();
  }
}
const Mascot = {
  el: null,
  mode: null,
  shown: false,
  lastAt: 0,
  lastIdle: Date.now(),
  lastPuzzle: 0,
  timers: {},
  ty: new Typer(),
  get typing() {
    return this.ty.cur;
  },
  enabled() {
    return S.settings.mascot !== false;
  },
  mount() {
    if (this.el) return;
    this.f = new KarenFig(MV);
    // para señalar: dónde queda un punto del dibujo cuando la mascota ya está en su lugar (sin
    // la animación de entrada)
    this.f.toScreen = (x, y) => {
      const st = this.fig.style,
        w = parseFloat(st.width),
        hg = parseFloat(st.height);
      if (!w || !hg) return null;
      const top = innerHeight - parseFloat(st.bottom) - hg;
      return {
        x: parseFloat(st.left) + ((x - MV.x) * w) / MV.w,
        y: top + ((y - MV.y) * hg) / MV.h,
      };
    };
    const hit = svgEl('rect', {
      class: 'm-hit',
      x: 30,
      y: 0,
      width: 300,
      height: 760,
      fill: 'transparent',
    });
    hit.addEventListener('click', () => this.tap());
    this.f.svg.append(hit);
    this.body = this.f.body;
    this.fig = h('div', { class: 'm-fig' });
    this.fig.append(this.body);
    this.bub = h('div', {
      class: 'm-bubble speech',
      role: 'status',
      'aria-live': 'polite',
      onclick: () => (this.ty.cur ? this.finishType() : this.hide()),
    });
    this.el = h('div', { class: 'mascot' }, this.fig, this.bub);
    document.body.append(this.el);
    window.addEventListener('resize', () => {
      if (this.shown) this.layout(this.mode);
    });
  },
  // tamaño y posición: 'tour' grande, 'tip' mediana, 'play' chica (para no tapar el tablero)
  layout(mode) {
    this.mount();
    this.mode = mode;
    const W = innerWidth,
      Hv = innerHeight;
    const H =
      mode === 'tour'
        ? clamp(Hv * 0.5, 280, 480)
        : mode === 'play'
          ? clamp(Hv * 0.3, 200, 290)
          : clamp(Hv * 0.4, 240, 380);
    const vis = H * (mode === 'play' ? 0.5 : 0.6),
      s = H / MASCOT.h;
    const col = $('#app').getBoundingClientRect().width || 560,
      colLeft = (W - Math.min(W, col)) / 2;
    const L =
      mode === 'tour' && W >= 1024
        ? Math.min(colLeft + 440 + 62 * s, W - 380 - 272 * s)
        : W > 900
          ? Math.max(8, colLeft - 12 - (MASCOT.w + 40) * s)
          : 2 + 62 * s; // espacio para las manos cuando levanta los brazos
    Object.assign(this.fig.style, {
      left: L + MV.x * s + 'px',
      bottom: -(MASCOT.h * s - vis) + 'px',
      width: MV.w * s + 'px',
      height: MV.h * s + 'px',
    });
    this.fig.style.setProperty('--out', vis + 40 + 210 * s + 'px');
    // globo a la derecha de la cara; si no cabe, arriba de la cabeza
    let left = L + 272 * s,
      bottom = Math.max(14, vis - 196 * s),
      above = false;
    if (W - left - 12 < 210) {
      left = 12;
      bottom = vis + 24;
      above = true;
    }
    const maxW = Math.min(360, W - left - 12);
    this.geo = { left, bottom, maxW, above, s, vis };
    Object.assign(this.bub.style, {
      left: left + 'px',
      bottom: bottom + 'px',
      maxWidth: maxW + 'px',
    });
    this.bub.classList.toggle('above', above);
    return this.geo;
  },
  pose(o = {}) {
    this.mount();
    this.mood = o.mood || 'idle';
    this.f.pose(o, !!(this.geo && this.geo.s < 0.36));
  },
  show() {
    this.mount();
    if (!this.shown) {
      this.shown = true;
      void this.fig.offsetWidth;
      Sound.play('pop');
    }
    this.el.classList.add('show');
    this.f.startBlink(() => this.shown);
  },
  hide(now) {
    if (!this.el) return;
    clearTimeout(this.timers.auto);
    clearTimeout(this.timers.bub);
    this.stopType();
    this.bub.classList.remove('on');
    if (tour) return;
    this.shown = false;
    this.f.stopBlink();
    if (now) {
      this.el.classList.add('instant');
      setTimeout(() => this.el && this.el.classList.remove('instant'), 60);
    }
    this.el.classList.remove('show');
  },
  tap() {
    if (this.ty.cur) return this.finishType();
    if (!tour) return this.hide();
    this.pose({ mood: 'happy', emote: 'heart' });
    haptic(15);
    clearTimeout(this.timers.tap);
    this.timers.tap = setTimeout(() => {
      if (tour) this.pose(tour.steps[tour.i]);
    }, 1400);
  },
  type(el, text, done) {
    this.mount();
    this.ty.type(el, text, this.f, done);
  },
  finishType() {
    this.ty.finish();
  },
  stopType() {
    this.ty.stop();
  },
  // consejo con globo; se cierra solo o al tocarlo
  say(text, o = {}) {
    if (tour || !text || DUEL_CINE) return false;
    if (!o.force && (!this.enabled() || document.body.classList.contains('gated'))) return false;
    if (!o.force && Date.now() - this.lastAt < (o.gap == null ? 15000 : o.gap)) return false;
    this.lastAt = Date.now();
    if (!o.mode && Music.view === 'play') return this.sayInline(text, o);
    const was = this.shown;
    this.layout(o.mode || 'tip');
    this.pose(o);
    this.show();
    const p = h('p');
    this.bub.textContent = '';
    this.bub.append(
      h('span', { class: 'm-name' }, MASCOT.name),
      p,
      h('span', { class: 'm-close', 'aria-hidden': 'true' }, '×'),
    );
    clearTimeout(this.timers.bub);
    this.bub.classList.remove('on');
    this.timers.bub = setTimeout(
      () => {
        this.bub.classList.add('on');
        this.type(p, text);
      },
      was ? 60 : 420,
    );
    clearTimeout(this.timers.auto);
    this.timers.auto = setTimeout(
      () => this.hide(),
      o.ms || clamp(3200 + text.length * 55, 4500, 11000),
    );
    return true;
  },
  // En los puzzles Karen no flota encima: aparece junto al tablero (o en el resultado) y empuja
  // lo demás hacia abajo.
  noteTy: new Typer(),
  sayInline(text, o = {}) {
    const anchor = $('#view-play .result .stat-grid') || $('#view-play #status');
    if (!anchor || $('#view-play').hidden) return false;
    if (karenHidden() && !(session && session.kind === 'mine')) return true; // en tus errores la explicación siempre se muestra
    this.clearNote(true);
    const fig = new KarenFig(KHEAD),
      p = h('p');
    const close = () => {
      this.noteTy.stop();
      note.classList.add('out');
      setTimeout(() => note.remove(), 220);
    };
    const note = h(
      'div',
      {
        class: 'k-note',
        role: 'status',
        'aria-live': 'polite',
        onclick: () => (this.noteTy.cur ? this.noteTy.finish() : close()),
      },
      h('div', { class: 'k-face', 'aria-hidden': 'true' }, fig.body),
      h(
        'div',
        { class: 'speech k-say' },
        h('span', { class: 'm-name' }, MASCOT.name),
        p,
        h('span', { class: 'm-close', 'aria-hidden': 'true' }, '×'),
      ),
    );
    const acts = $('#view-play #actions');
    if (
      anchor.id === 'status' &&
      acts &&
      innerHeight < 700 &&
      !matchMedia('(orientation: landscape)').matches
    )
      acts.after(note);
    else if (anchor.id === 'status') anchor.after(note);
    else anchor.before(note);
    fig.pose(o);
    Sound.play('pop');
    this.noteTy.type(p, text, fig);
    return true;
  },
  clearNote(now) {
    this.noteTy.stop();
    for (const n of $$('.k-note')) {
      if (now) n.remove();
      else {
        n.classList.add('out');
        setTimeout(() => n.remove(), 220);
      }
    }
  },
  react(kind, d = {}) {
    const name = (S.profile && S.profile.name) || '';
    const say = (text, o) => this.say(text, o);
    switch (kind) {
      case 'greet': {
        const day = todayStr(),
          rec = S.daily[day],
          hr = new Date().getHours(),
          sd = streakDays();
        const back = d.prevVisit && Date.now() - d.prevVisit > 3 * 864e5;
        const first = karenLine(
          back
            ? 'greetBack'
            : hr >= 5 && hr < 12
              ? 'greetMorning'
              : hr >= 12 && hr < 19
                ? 'greetAfternoon'
                : 'greetNight',
          { name },
        );
        const second =
          sd >= 3 && Math.random() < 0.5
            ? karenLine('greetStreak', { streak: sd })
            : schoolGated()
              ? 'Hoy toca seguir en mi escuela: ¡ya casi sabes jugar!'
              : rec && rec.done
                ? karenLine('greetDailyDone')
                : karenLine('greetDaily', { n: dailyNumber(day) });
        return say(first + ' ' + second, { mood: 'wave', emote: 'sparkle', gap: 0 });
      }
      case 'idle': {
        const t = karenLine('idle');
        return say(t.text, t);
      }
      case 'puzzle-fail': {
        if (Date.now() - this.lastPuzzle < 90000) return false;
        const meta = WORLD_META[THEME_WORLD(d.themes || [])] || WORLD_META.mix;
        const text =
          Math.random() < 0.5
            ? meta.lesson[Math.floor(Math.random() * meta.lesson.length)]
            : karenLine('puzzleFail');
        const ok = say(text, { mood: 'worry', emote: 'sweat', gap: 0, ms: 7000 });
        if (ok) this.lastPuzzle = Date.now();
        return ok;
      }
      case 'streak':
        return say(karenLine('streak'), {
          mood: 'cheer',
          emote: Math.random() < 0.5 ? 'sparkle' : 'heart',
          gap: 0,
          ms: 3600,
        });
      case 'level-perfect':
        return say(karenLine('perfect', { name, rating: Math.round(S.rating) }), {
          mood: 'cheer',
          prop: 'partyhat',
          emote: 'sparkle',
          gap: 0,
        });
      case 'level-pass':
        return (
          Math.random() < 0.5 && say(karenLine('pass'), { mood: 'happy', emote: 'sparkle', gap: 0 })
        );
      case 'level-fail':
        return say(karenLine('fail'), { mood: 'worry', emote: 'sweat', gap: 0 });
      case 'no-lives':
        return say(karenLine('noLives'), {
          mood: 'sleepy',
          prop: 'nightcap',
          emote: 'zzz',
          gap: 0,
          ms: 9000,
        });
      case 'daily-done':
        return say(karenLine(d.perfect ? 'dailyPerfect' : 'daily'), {
          mood: 'cheer',
          emote: 'sparkle',
          prop: d.perfect ? 'partyhat' : null,
          gap: 0,
        });
      case 'inf-level':
        return say(karenLine('infLevel', { lv: d.lv }), {
          mood: Math.random() < 0.5 ? 'happy' : 'cheer',
          emote: 'sparkle',
          gap: 0,
          ms: 4200,
        });
      case 'inf-record':
        return say(karenLine('infRecord', { n: d.n }), {
          mood: 'cheer',
          prop: 'partyhat',
          emote: 'sparkle',
          gap: 0,
        });
      case 'inf-end':
        return say(karenLine('infEnd'), {
          mood: d.n >= 10 ? 'happy' : 'wave',
          emote: d.n >= 10 ? 'heart' : 'sparkle',
          gap: 0,
        });
      case 'rank-up':
        return say(
          d.k === RANKS.length - 1
            ? karenLine('rankTop')
            : karenLine('rankUp', { rank: RANKS[d.k].name }),
          { mood: 'cheer', prop: 'crown', emote: 'sparkle', gap: 0, force: this.enabled() },
        );
    }
    return false;
  },
};
// consejos cuando la persona se queda quieta en el mapa
let lastInput = Date.now();
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
  window.addEventListener(
    ev,
    () => {
      lastInput = Date.now();
    },
    { passive: true, capture: true },
  );
setInterval(() => {
  if (
    !['home', 'map'].includes(Music.view) ||
    session ||
    tour ||
    document.hidden ||
    document.body.classList.contains('gated')
  )
    return;
  if (Date.now() - lastInput > 25000 && Date.now() - Mascot.lastIdle > 240000) {
    Mascot.lastIdle = Date.now();
    Mascot.react('idle');
  }
}, 5000);

// Una pieza en SVG para usarla fuera del tablero.
function miniPiece(code, cls, color = 'w') {
  const s = svgEl('svg', {
    viewBox: '0 0 40 40',
    class: cls || 'mini-pc',
    fill: 'none',
    'fill-rule': 'evenodd',
    'aria-hidden': 'true',
  });
  s.append(svgEl('use', { href: '#' + color + code }));
  return s;
}

const reqWorlds = R => (R.worlds === 'all' ? WORLDS.length : Math.min(R.worlds, WORLDS.length));
function worldsCompleted() {
  return worldState().filter(w => w.done).length;
}

function levelStarCounts() {
  let total = 0,
    three = 0;
  for (const k of WORLDS)
    levelsOf(k).forEach((_, i) => {
      total++;
      if ((S.levels[k + '-' + i] || 0) >= 3) three++;
    });
  return { total, three };
}

// El rango más alto que cumples hoy por rating y mundos.
function rankEligible(rating = S.rating) {
  const done = worldsCompleted(),
    lv = levelStarCounts();
  let k = 0;
  RANKS.forEach((R, i) => {
    if (rating >= R.min && done >= reqWorlds(R) && (!R.perfect || lv.three >= lv.total)) k = i;
  });
  return k;
}

function rankShown() {
  // las reglas cambiaron en la versión 0.6: el rango se recalcula una vez con las reglas nuevas
  if (S.rankRules !== 2) {
    S.rankMax = rankEligible();
    S.rankRules = 2;
  }
  return Math.max(S.rankMax || 0, rankEligible());
}

function rankOf() {
  return RANKS[rankShown()];
}
// qué falta para el siguiente rango: lista de requisitos y un porcentaje global
function rankProgress(rating = S.rating) {
  const k = rankShown(),
    R = RANKS[k],
    next = RANKS[k + 1];
  if (!next) return { pct: 100, next: null, R, items: [], missing: [] };
  const done = worldsCompleted(),
    need = reqWorlds(next),
    lv = levelStarCounts();
  const rFrac = clamp((rating - R.min) / (next.min - R.min), 0, 1);
  const items = [
    {
      ok: rating >= next.min,
      label: `Rating táctico de ${next.min}`,
      have: String(Math.round(rating)),
      frac: rFrac,
      short: `${Math.max(0, Math.ceil(next.min - rating))} de rating`,
    },
    {
      ok: done >= need,
      label: need >= WORLDS.length ? 'Completar todos los mundos' : `Completar ${need} mundos`,
      have: `${Math.min(done, need)}/${need}`,
      frac: need ? Math.min(1, done / need) : 1,
      short: `${need - done} mundo${need - done === 1 ? '' : 's'} más`,
    },
  ];
  if (next.perfect)
    items.push({
      ok: lv.three >= lv.total,
      label: 'Todos los niveles con 3 estrellas',
      have: `${lv.three}/${lv.total}`,
      frac: lv.total ? lv.three / lv.total : 1,
      short: `${lv.total - lv.three} niveles a 3 estrellas`,
    });
  const pct = (100 * items.reduce((a, x) => a + x.frac, 0)) / items.length;
  return { pct, next, R, items, missing: items.filter(x => !x.ok) };
}

function rankNeedsText(rp) {
  if (!rp.next) return 'Rango máximo';
  if (!rp.missing.length) return `Listo para ${rp.next.name}`;
  return `Para ${rp.next.name}: ${rp.missing.map(x => x.short).join(' y ')}`;
}

function ladder(k) {
  return h(
    'div',
    { class: 'ladder', 'aria-hidden': 'true' },
    RANKS.map((x, i) =>
      h(
        'span',
        { class: 'lad' + (i < k ? ' past' : '') + (i === k ? ' now' : ''), title: x.name },
        miniPiece(x.p),
      ),
    ),
  );
}

// Ceremonia al subir de rango.
function showAscension(k) {
  for (const old of $$('.ascend')) old.remove();
  const R = RANKS[k],
    next = RANKS[k + 1];
  const close = () => {
    ov.remove();
    document.removeEventListener('keydown', onKey);
    setTimeout(() => Mascot.react('rank-up', { k }), 300);
  };
  const onKey = e => {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      close();
    }
  };
  const btn = h('button', { class: 'btn primary', onclick: close }, 'Seguir');
  const ov = h(
    'div',
    {
      class: 'ascend',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'asc-t',
      onclick: e => {
        if (e.target === ov) close();
      },
    },
    h(
      'div',
      { class: 'ascend-card' },
      ladder(k),
      h('div', { class: 'ascend-piece' }, miniPiece(R.p, 'big-pc')),
      h(
        'div',
        { class: 'section-title', style: { margin: 0 } },
        k === RANKS.length - 1 ? '¡Coronado!' : '¡Ascendiste!',
      ),
      h('h2', { id: 'asc-t' }, k === RANKS.length - 1 ? 'Llegaste a Rey' : `Ahora eres ${R.name}`),
      h(
        'p',
        { class: 'muted' },
        next
          ? `Lo lograste con ${Math.round(S.rating)} de rating táctico. Para ${next.name} necesitas ${next.min} de rating y ${reqWorlds(next) >= WORLDS.length ? 'todos los mundos completos' : reqWorlds(next) + ' mundos completos'}${next.perfect ? ', con 3 estrellas en todos los niveles' : ''}.`
          : `Rating táctico ${Math.round(S.rating)} y todos los niveles con 3 estrellas. Llegaste a lo más alto.`,
      ),
      btn,
    ),
  );
  document.body.append(ov);
  document.addEventListener('keydown', onKey);
  btn.focus();
  Sound.play('promote');
  Sound.play('brilliant', 0.3);
  haptic(40);
  setTimeout(() => celebrate(['--brass', '--sq-light', '--sq-dark', '--good']), 250);
}

// Reto diario: los mismos 5 puzzles para todos cada día (semilla = fecha).
const DAILY_EPOCH = '2026-10-14';
function dailyNumber(d = todayStr()) {
  return Math.round((new Date(d + 'T12:00:00') - new Date(DAILY_EPOCH + 'T12:00:00')) / 864e5) + 1;
}

// Números al azar con semilla: con la misma fecha salen los mismos puzzles para todos.
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Los cinco puzzles del día, de fácil a difícil.
function dailyPuzzles(d) {
  const rnd = mulberry32(parseInt(hash('reto:' + d), 36) >>> 0);
  const all = Object.values(PUZ);
  const tactic = all.filter(p => p.type !== 'threat'),
    threat = all.filter(p => p.type === 'threat');
  const plan = [
    [650, tactic],
    [850, tactic],
    [950, threat.length ? threat : tactic],
    [1100, tactic],
    [1300, tactic],
  ];
  const used = new Set(),
    out = [];
  for (const [t, pool] of plan) {
    let c = pool.filter(p => Math.abs(p.rating - t) <= 120 && !used.has(p.id));
    if (c.length < 3)
      c = pool
        .filter(p => !used.has(p.id))
        .sort((a, b) => Math.abs(a.rating - t) - Math.abs(b.rating - t))
        .slice(0, 8);
    const pick = c[Math.floor(rnd() * c.length)];
    used.add(pick.id);
    out.push(pick);
  }
  return out;
}

// Días seguidos con el reto hecho. Si el de hoy falta, la racha de ayer sigue viva.
function dailyStreak() {
  let n = 0;
  const d = new Date();
  if (!(S.daily[todayStr(d)] && S.daily[todayStr(d)].done)) d.setDate(d.getDate() - 1);
  while (S.daily[todayStr(d)] && S.daily[todayStr(d)].done) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function fmtClock(ms) {
  const s = Math.round(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function untilMidnight() {
  const n = new Date(),
    m = new Date(n);
  m.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((m - n) / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((x, i) => (i ? String(x).padStart(2, '0') : String(x)))
    .join(':');
}

const resEmoji = r => (r === 1 ? '🟩' : r === 0.5 ? '🟨' : '🟥');
const resClass = r => (r === 1 ? 'r1' : r === 0.5 ? 'r5' : r === 0 ? 'r0' : '');
function publicLink() {
  const hn = location.hostname;
  if (location.protocol === 'file:' || !hn || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(hn))
    return null;
  return location.origin + location.pathname.replace(/index\.html$/, '');
}

function shareText(d) {
  const rec = S.daily[d];
  if (!rec) return '';
  const pts = rec.res.reduce((a, b) => a + (b || 0), 0),
    R = rankOf(),
    streak = dailyStreak();
  let t = `De Peón a Rey · Reto #${rec.n}\n${rec.res.map(resEmoji).join('')}  ${pts}/5 · ${fmtClock(rec.ms || 0)}\n${R.sym} ${R.name}`;
  if (streak > 1) t += ` · 🔥 ${streak} días seguidos`;
  const link = publicLink();
  if (link) t += `\n${link}`;
  return t;
}

// Comparte con el menú del teléfono; si no hay, copia, y si tampoco, muestra el texto.
function shareResult(d, boxHost, given) {
  const text = given || shareText(d);
  const showBox = () => {
    if (!boxHost) {
      toast('No se pudo copiar automáticamente.');
      return;
    }
    boxHost.textContent = '';
    const ta = h('textarea', {
      class: 'share-box',
      readonly: true,
      rows: 4,
      'aria-label': 'Resultado para copiar',
    });
    ta.value = text;
    boxHost.append(
      h('div', { class: 'muted', style: { fontSize: '14px' } }, 'Selecciona el texto y cópialo:'),
      ta,
    );
    ta.focus();
    ta.select();
  };
  try {
    if (navigator.share && window.top === window && matchMedia('(pointer: coarse)').matches) {
      navigator.share({ text }).catch(() => {});
      return;
    }
    navigator.clipboard.writeText(text).then(() => {
      toast('Resultado copiado. Pégalo donde quieras.');
      Sound.play('hint');
    }, showBox);
  } catch (e) {
    showBox();
  }
}

// Empieza el reto de hoy. Solo cuenta el primer intento.
function startDaily() {
  const d = todayStr(),
    rec = S.daily[d];
  if (rec && rec.done) return;
  const done = rec ? rec.res.length : 0;
  startSession({
    kind: 'daily',
    date: d,
    kicker: `Reto diario #${dailyNumber(d)}`,
    title: 'Reto del día',
    puzzles: dailyPuzzles(d),
    hideTheme: true,
    i: Math.min(done, 4),
    results: rec ? rec.res.slice() : [],
    msBefore: rec ? rec.ms || 0 : 0,
  });
}
setInterval(() => {
  const el = $('#daily-cd');
  if (el) el.textContent = untilMidnight();
  if (el && el.dataset.day && el.dataset.day !== todayStr() && !session && currentTab === 'home')
    renderHome();
}, 1000);
function sfxForSan(san) {
  if (!san) return 'move';
  if (/[+#]/.test(san)) return 'check';
  if (san.startsWith('O-O')) return 'castle';
  if (san.includes('=')) return 'promote';
  if (san.includes('x')) return 'capture';
  return 'move';
}

function haptic(ms) {
  try {
    if (S.settings.sound !== false && navigator.vibrate && matchMedia('(pointer: coarse)').matches)
      navigator.vibrate(ms);
  } catch (e) {
    /* sin vibración */
  }
}

// Confeti desde arriba. No sale si la persona pidió menos movimiento.
function celebrate(colors, count = 90) {
  if (reduceMotion) return;
  const cv = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1),
    W = innerWidth,
    H = innerHeight;
  cv.width = W * dpr;
  cv.height = H * dpr;
  let ctx = null;
  try {
    ctx = cv.getContext('2d');
  } catch (e) {
    ctx = null;
  }
  if (!ctx) {
    cv.remove();
    return;
  }
  ctx.scale(dpr, dpr);
  const cs = getComputedStyle(document.documentElement);
  const pal = colors
    .map(c => (c.startsWith('--') ? cs.getPropertyValue(c).trim() : c))
    .filter(Boolean);
  const parts = Array.from({ length: count }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 140,
    y: H * 0.3,
    vx: (Math.random() - 0.5) * 10,
    vy: -Math.random() * 9 - 4,
    s: 6 + Math.random() * 7,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.3,
    c: pal[Math.floor(Math.random() * pal.length)],
  }));
  const t0 = performance.now();
  const step = now => {
    const t = now - t0;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.28;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - t / 1900);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
      ctx.restore();
    }
    if (t < 1900) requestAnimationFrame(step);
    else cv.remove();
  };
  requestAnimationFrame(step);
}

// Cuenta un número poco a poco hasta su valor.
function countUp(el, to, fmt, ms = 700) {
  if (!el) return;
  if (reduceMotion || !to) {
    el.textContent = fmt(to);
    return;
  }
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round(to * e));
    if (k < 1) requestAnimationFrame(step);
  };
  el.textContent = fmt(0);
  requestAnimationFrame(step);
}

const wp = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamp(cp, -10000, 10000))) - 1);
