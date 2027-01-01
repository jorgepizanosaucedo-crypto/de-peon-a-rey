/* Las canciones del Mapa, Jugar, Analizar y Progreso (las demás están en musica.js).
   Cada canción dice su velocidad, su volumen, qué tan brillante suena y qué toca en cada paso. Los números de las
   melodías son [paso, nota MIDI, duración en pasos]. */

// Jugar — "Club de ajedrez": blues con swing en Fa. Contrabajo caminando, platillo, piano a
// contratiempo y clarinete.
const SWING = (() => {
  const F7 = { v: [57, 60, 63, 67], r: 41 },
    B7 = { v: [56, 60, 62, 67], r: 46 },
    C7 = { v: [58, 62, 64, 69], r: 36 },
    Gm = { v: [58, 62, 65, 69], r: 43 },
    D7 = { v: [54, 60, 63, 65], r: 38 };
  const chords = [F7, B7, F7, F7, B7, B7, F7, D7, Gm, C7, F7, C7];
  // bajo caminando: cuatro negras por compás, cada una cerca de la siguiente
  const walk = [
    [41, 45, 48, 45],
    [46, 50, 53, 47],
    [48, 45, 41, 43],
    [45, 48, 51, 45],
    [46, 50, 53, 50],
    [46, 44, 43, 42],
    [41, 43, 45, 48],
    [38, 42, 45, 42],
    [43, 46, 50, 46],
    [36, 40, 43, 40],
    [41, 45, 48, 44],
    [43, 41, 40, 36],
  ];
  const m1 = [
    [
      [2, 72, 2],
      [4, 75, 2],
      [6, 77, 4],
      [14, 80, 2],
    ],
    [
      [0, 79, 2],
      [2, 77, 2],
      [6, 74, 6],
    ],
    [
      [2, 72, 2],
      [4, 75, 2],
      [6, 77, 6],
    ],
    [],
    [
      [2, 74, 2],
      [4, 77, 2],
      [6, 80, 4],
      [14, 82, 2],
    ],
    [
      [0, 80, 2],
      [2, 77, 2],
      [6, 74, 6],
    ],
    [
      [2, 72, 2],
      [4, 69, 2],
      [6, 72, 6],
    ],
    [
      [8, 78, 2],
      [10, 75, 2],
      [12, 72, 4],
    ],
    [
      [0, 74, 4],
      [6, 77, 2],
      [8, 81, 4],
      [14, 79, 2],
    ],
    [
      [2, 76, 2],
      [4, 74, 2],
      [6, 70, 6],
    ],
    [
      [0, 69, 2],
      [2, 72, 2],
      [4, 77, 6],
    ],
    [],
  ];
  const m2 = [
    [
      [0, 84, 6],
      [6, 81, 2],
      [8, 84, 4],
    ],
    [
      [0, 82, 6],
      [6, 80, 2],
      [8, 77, 4],
    ],
    [
      [2, 81, 2],
      [4, 79, 2],
      [6, 77, 2],
      [8, 75, 6],
    ],
    [
      [10, 75, 2],
      [12, 77, 2],
      [14, 81, 2],
    ],
    [
      [0, 82, 6],
      [6, 80, 2],
      [8, 82, 4],
    ],
    [
      [2, 80, 2],
      [4, 77, 2],
      [6, 74, 6],
    ],
    [
      [0, 77, 2],
      [2, 75, 2],
      [4, 72, 6],
    ],
    [
      [6, 69, 2],
      [8, 72, 2],
      [10, 75, 2],
      [12, 78, 4],
    ],
    [
      [0, 77, 4],
      [4, 74, 4],
      [8, 70, 4],
    ],
    [
      [0, 76, 4],
      [4, 74, 4],
      [8, 72, 4],
    ],
    [[0, 77, 8]],
    [
      [12, 72, 2],
      [14, 74, 2],
    ],
  ];
  return { chords, walk, form: [null, m1, m2, m1], bars: 48 };
})();
// Analizar — "La lupa": jazz de detective en La menor. Línea que baja por semitonos, golpecitos de
// madera y una trompeta con sordina que pregunta.
const NOIR = (() => {
  const A = [
    // Lam con la voz de en medio bajando: la, sol#, sol, fa#
    { v: [57, 60, 64, 69], b: 45 },
    { v: [57, 60, 64, 68], b: 45 },
    { v: [57, 60, 64, 67], b: 45 },
    { v: [57, 60, 64, 66], b: 45 },
    { v: [57, 60, 62, 65], b: 38 },
    { v: [57, 59, 62, 65], b: 47, f: 6 },
    { v: [56, 59, 62, 65], b: 40 },
    { v: [56, 60, 62, 64], b: 40 },
  ];
  const B = [
    { v: [60, 64, 65, 69], b: 41 },
    { v: [60, 64, 65, 69], b: 41 },
    { v: [59, 62, 64, 68], b: 40 },
    { v: [59, 62, 64, 68], b: 40 },
    { v: [60, 62, 65, 69], b: 38 },
    { v: [57, 60, 63, 66], b: 39, f: 6 },
    { v: [59, 62, 64, 68], b: 40 },
    { v: [59, 62, 65, 68], b: 40 },
  ];
  const m1 = [
    [
      [4, 76, 3],
      [8, 81, 6],
    ],
    [],
    [
      [4, 79, 2],
      [6, 78, 2],
      [8, 76, 6],
    ],
    [
      [12, 72, 2],
      [14, 74, 2],
    ],
    [
      [0, 77, 6],
      [8, 74, 6],
    ],
    [
      [4, 71, 2],
      [6, 74, 2],
      [8, 77, 6],
    ],
    [
      [0, 76, 4],
      [6, 74, 2],
      [8, 71, 6],
    ],
    [[8, 68, 6]],
  ];
  const m2 = [
    [
      [0, 84, 4],
      [6, 81, 2],
      [8, 77, 6],
    ],
    [
      [12, 76, 2],
      [14, 77, 2],
    ],
    [
      [0, 80, 6],
      [8, 76, 6],
    ],
    [],
    [
      [0, 77, 3],
      [4, 81, 3],
      [8, 86, 6],
    ],
    [
      [0, 84, 4],
      [6, 81, 2],
      [8, 78, 6],
    ],
    [[0, 80, 8]],
    [
      [4, 71, 2],
      [6, 74, 2],
      [8, 76, 6],
    ],
  ];
  return {
    form: [
      [A, null],
      [A, m1],
      [B, m2],
      [A, m1],
    ],
    bars: 32,
  };
})();
// Progreso — "Sala de trofeos": vals en Sol para caja de música, con cuerdas y bajo en el uno.
const WALTZ = (() => {
  const G = { v: [59, 62, 67], b: 43 },
    Em = { v: [59, 64, 67], b: 40 },
    C = { v: [60, 64, 67], b: 36 },
    Bm = { v: [59, 62, 66], b: 47 },
    Am = { v: [60, 64, 69], b: 45 },
    D7 = { v: [60, 62, 66], b: 38 },
    B7 = { v: [57, 63, 66], b: 47 };
  const P1 = [G, Bm, C, G, Am, Em, Am, D7],
    P2 = [G, Bm, C, G, Am, D7, G, G],
    P3 = [Em, Bm, C, G, Em, B7, C, D7];
  // 12 pasos por compás de tres tiempos
  const m1 = [
    [
      [0, 79, 4],
      [4, 83, 4],
      [8, 86, 4],
    ],
    [
      [0, 85, 6],
      [6, 83, 2],
      [8, 78, 4],
    ],
    [
      [0, 84, 4],
      [4, 83, 4],
      [8, 79, 4],
    ],
    [[0, 83, 10]],
    [
      [0, 81, 4],
      [4, 84, 4],
      [8, 88, 4],
    ],
    [
      [0, 86, 6],
      [6, 83, 2],
      [8, 79, 4],
    ],
    [
      [0, 81, 4],
      [4, 79, 4],
      [8, 76, 4],
    ],
    [
      [0, 78, 6],
      [8, 74, 4],
    ],
  ];
  const m2 = [
    [
      [0, 79, 4],
      [4, 83, 4],
      [8, 86, 4],
    ],
    [
      [0, 85, 6],
      [6, 83, 2],
      [8, 78, 4],
    ],
    [
      [0, 84, 4],
      [4, 88, 4],
      [8, 91, 4],
    ],
    [[0, 86, 10]],
    [
      [0, 84, 4],
      [4, 83, 4],
      [8, 81, 4],
    ],
    [
      [0, 78, 4],
      [4, 81, 4],
      [8, 84, 4],
    ],
    [
      [0, 83, 4],
      [4, 86, 4],
      [8, 83, 4],
    ],
    [[0, 79, 10]],
  ];
  const m3 = [
    [
      [0, 88, 8],
      [8, 86, 4],
    ],
    [
      [0, 83, 8],
      [8, 78, 4],
    ],
    [
      [0, 79, 4],
      [4, 84, 4],
      [8, 88, 4],
    ],
    [[0, 86, 10]],
    [
      [0, 88, 8],
      [8, 91, 4],
    ],
    [
      [0, 90, 8],
      [8, 87, 4],
    ],
    [
      [0, 88, 4],
      [4, 84, 4],
      [8, 79, 4],
    ],
    [
      [0, 81, 4],
      [4, 78, 4],
      [8, 74, 4],
    ],
  ];
  return {
    form: [
      [P1, m1],
      [P2, m2],
      [P3, m3],
      [P2, m2],
    ],
    bars: 32,
  };
})();
// Mapa — "Sendero": aire de caminata en Sol, en doce octavos. Arpa que camina, contrabajo,
// semillas y un clarinete que silba.
const TRAIL = (() => {
  const G = { v: [62, 67, 71, 74], b: 43 },
    D = { v: [62, 66, 69, 74], b: 42 },
    Em = { v: [64, 67, 71, 76], b: 40 },
    C = { v: [64, 67, 72, 76], b: 36 },
    Dd = { v: [62, 66, 69, 72], b: 38 },
    Am = { v: [64, 69, 72, 76], b: 45 };
  const A = [G, D, Em, C, G, D, C, Dd],
    B = [Em, C, G, D, Em, C, Am, Dd];
  const m1 = [
    [
      [0, 74, 3],
      [3, 71, 3],
      [6, 74, 2],
      [8, 76, 1],
      [9, 79, 3],
    ],
    [
      [0, 78, 5],
      [5, 76, 1],
      [6, 74, 6],
    ],
    [
      [0, 76, 3],
      [3, 71, 3],
      [6, 79, 2],
      [8, 78, 1],
      [9, 76, 3],
    ],
    [
      [0, 74, 2],
      [2, 72, 1],
      [3, 76, 8],
    ],
    [
      [0, 74, 3],
      [3, 71, 3],
      [6, 74, 2],
      [8, 76, 1],
      [9, 79, 3],
    ],
    [
      [0, 81, 5],
      [5, 79, 1],
      [6, 78, 6],
    ],
    [
      [0, 79, 3],
      [3, 76, 3],
      [6, 72, 2],
      [8, 74, 1],
      [9, 76, 3],
    ],
    [[0, 74, 9]],
  ];
  const m2 = [
    [
      [0, 83, 5],
      [5, 81, 1],
      [6, 79, 6],
    ],
    [
      [0, 79, 2],
      [2, 78, 1],
      [3, 76, 3],
      [6, 72, 6],
    ],
    [
      [0, 74, 3],
      [3, 79, 3],
      [6, 83, 6],
    ],
    [[0, 81, 9]],
    [
      [0, 83, 3],
      [3, 79, 3],
      [6, 76, 6],
    ],
    [
      [0, 76, 2],
      [2, 78, 1],
      [3, 79, 3],
      [6, 84, 6],
    ],
    [
      [0, 81, 3],
      [3, 76, 3],
      [6, 72, 3],
      [9, 76, 3],
    ],
    [
      [0, 78, 4],
      [6, 74, 6],
    ],
  ];
  return {
    form: [
      [A, null],
      [A, m1],
      [B, m2],
      [A, m1],
    ],
    bars: 32,
  };
})();
// de cada canción: bpm, pasos por compás, compases, volumen (medido en dBFS para que ninguna
// salte), filtro, siseo de disco,
// instrumento solista y las grabaciones que hay que tener listas antes de empezar
const SONGS = {
  sendero: {
    bpm: 68,
    spb: 12,
    bars: () => TRAIL.bars,
    gain: 1.7,
    tone: 7500,
    vin: 0,
    lead: 'clarinete',
    band: ['arpa', 'bajo', 'clarinete', 'shaker', 'bombo'],
  },
  bossa: {
    bpm: 84,
    spb: 16,
    bars: () => SONG.bars,
    gain: 1.19,
    tone: 7500,
    vin: 0,
    lead: 'flauta',
    band: ['piano', 'bajo', 'flauta', 'cuerdas', 'shaker', 'aro', 'bombo'],
  },
  lofi: {
    bpm: 72,
    spb: 16,
    bars: () => LOFI.bars,
    gain: 1.5,
    tone: 3200,
    vin: 0.09,
    lead: 'marimba',
    band: ['piano', 'bajo', 'marimba', 'cuerdas', 'shaker', 'tarola', 'bombo'],
  },
  duel: {
    bpm: 76,
    spb: 16,
    bars: () => DUEL.bars,
    gain: 1.33,
    tone: 6500,
    vin: 0,
    lead: 'arpa',
    band: ['piano', 'bajo', 'arpa', 'cuerdas', 'timbal', 'bombo'],
  },
  swing: {
    bpm: 126,
    spb: 16,
    bars: () => SWING.bars,
    gain: 1.23,
    tone: 7000,
    vin: 0,
    lead: 'clarinete',
    band: ['piano', 'bajo', 'clarinete', 'ride', 'tarola'],
  },
  noir: {
    bpm: 92,
    spb: 16,
    bars: () => NOIR.bars,
    gain: 1.75,
    tone: 5200,
    vin: 0.03,
    lead: 'sordina',
    band: ['piano', 'bajo', 'sordina', 'cuerdas', 'clave'],
  },
  vals: {
    bpm: 104,
    spb: 12,
    bars: () => WALTZ.bars,
    gain: 1.75,
    tone: 8000,
    vin: 0,
    lead: 'campana',
    band: ['piano', 'bajo', 'campana', 'cuerdas'],
  },
};

function playSwing(M, c, k, t) {
  const sp = 60 / M.bpm / 4,
    bar = Math.floor(k / 16),
    s = k % 16,
    bi = bar % 12,
    ch = SWING.chords[bi],
    mel = SWING.form[Math.floor(bar / 12) % SWING.form.length];
  const r = () => 0.85 + Math.random() * 0.3,
    hum = () => Math.random() * 0.007,
    tt = t + (s % 4 === 2 ? sp * 0.62 : 0); // la corchea de atrás llega tarde: eso es el swing
  if (s % 4 === 0) M.bass(c, t + hum(), SWING.walk[bi][s / 4], sp * 3.3, 0.105 * r());
  // platillo: "ting, ting-ga, ting, ting-ga"; el contratiempo se cierra en dos y cuatro
  if ([0, 4, 6, 8, 12, 14].includes(s))
    M.hit('ride', tt + hum(), (s % 8 === 4 ? 0.13 : 0.085) * r());
  if (s === 4 || s === 12) M.hit('tarola', t + hum(), 0.07 * r(), 1.3);
  const comp = [[6, 14], [2], [6], [2, 10]][bar % 4];
  if (comp.includes(s)) ch.v.forEach((n, i) => M.ep(c, tt + i * 0.004, n, sp * 1.3, 0.04 * r()));
  if (mel)
    for (const [ms, n, len] of mel[bi])
      if (ms === s) M.vib(c, tt + hum(), n, len * sp * 0.8, 0.088 * r());
}

function playNoir(M, c, k, t) {
  const sp = 60 / M.bpm / 4,
    bar = Math.floor(k / 16),
    s = k % 16,
    [chords, mel] = NOIR.form[Math.floor(bar / 8) % NOIR.form.length],
    bi = bar % 8,
    ch = chords[bi];
  const r = () => 0.85 + Math.random() * 0.3,
    hum = () => Math.random() * 0.01,
    tt = t + (s % 4 === 2 ? sp * 0.6 : 0);
  // contrabajo en puntas de pie
  const steps = {
    0: ch.b,
    6: ch.b + (ch.f || 7),
    8: ch.b + 12 > 53 ? ch.b + 3 : ch.b + 12,
    14: ch.b + (ch.f || 7),
  };
  if (steps[s] != null)
    M.bass(c, tt, steps[s], sp * (s === 0 ? 4 : 1.6), (s === 0 ? 0.11 : 0.075) * r());
  if (s === 4 || s === 12) M.hit('clave', t + hum(), 0.16 * r()); // un golpecito de madera, como el segundero de un caso
  if (s === 0) M.ep(c, t, ch.v[3], sp * 14, 0.05 * r()); // la voz que baja
  if (s === 10 && bar % 2)
    ch.v.slice(0, 3).forEach((n, i) => M.ep(c, tt + i * 0.012, n, sp * 2.4, 0.032 * r()));
  if (s === 0 && bar % 4 === 0) M.strings(c, t, ch.v.map(n => n - 12).slice(0, 3), sp * 60, 0.007);
  if (mel)
    for (const [ms, n, len] of mel[bi]) if (ms === s) M.vib(c, tt + hum(), n, len * sp, 0.08 * r());
}

function playVals(M, c, k, t) {
  const sp = 60 / M.bpm / 4,
    bar = Math.floor(k / 12),
    s = k % 12,
    [chords, mel] = WALTZ.form[Math.floor(bar / 8) % WALTZ.form.length],
    bi = bar % 8,
    ch = chords[bi];
  const r = () => 0.88 + Math.random() * 0.24,
    hum = () => Math.random() * 0.008;
  if (s === 0) {
    M.bass(c, t, ch.b, sp * 7, 0.09 * r());
    M.strings(c, t, ch.v, sp * 11, 0.006);
  }
  if (s === 4 || s === 8)
    ch.v.forEach((n, i) => M.ep(c, t + i * 0.006 + hum(), n, sp * 2.2, 0.026 * r()));
  if (mel)
    for (const [ms, n] of mel[bi])
      if (ms === s) {
        M.kalimba(c, t + hum(), n, 0.095 * r());
        if (ms === 0) M.kalimba(c, t + 0.012, n + 12, 0.022);
      }
  if (bi === 7 && s >= 8) M.kalimba(c, t, ch.v[(s - 8) % 3] + 24, 0.03); // la cuerda de la cajita
}

function playSendero(M, c, k, t) {
  const sp = 60 / M.bpm / 4,
    bar = Math.floor(k / 12),
    s = k % 12,
    [chords, mel] = TRAIL.form[Math.floor(bar / 8) % TRAIL.form.length],
    bi = bar % 8,
    ch = chords[bi];
  const r = () => 0.85 + Math.random() * 0.3,
    hum = () => Math.random() * 0.01;
  // el arpa camina: largo, corto, largo, corto
  const walk = { 0: 0, 2: 2, 3: 1, 5: 3, 6: 2, 8: 1, 9: 3, 11: 2 };
  if (walk[s] != null)
    Snd.note('arpa', t + hum(), ch.v[walk[s]], (s % 6 === 0 ? 0.24 : 0.16) * r(), 1.4, M.bus.keys);
  if (s === 0) M.bass(c, t, ch.b, sp * 5, 0.1 * r());
  if (s === 6) M.bass(c, t, ch.b + 7 > 50 ? ch.b - 5 : ch.b + 7, sp * 4, 0.07 * r());
  if (s % 3 === 0) M.hit(s % 6 ? 'shaker1' : 'shaker2', t + hum(), (s % 6 ? 0.08 : 0.05) * r());
  if (s === 0) M.hit('bombo', t, 0.16 * r());
  if (mel)
    for (const [ms, n, len] of mel[bi]) if (ms === s) M.vib(c, t + hum(), n, len * sp, 0.08 * r());
}
