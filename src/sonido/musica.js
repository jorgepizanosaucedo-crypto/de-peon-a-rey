// Música de fondo.
// Bossa tranquila: piano vertical, flauta, contrabajo y percusión de mano. La partitura está aquí;
// los instrumentos son
// grabaciones reales (assets/sonidos, las carga efectos.js).
// Solo suena en los menús, baja hasta apagarse en los puzzles y arranca con el primer toque (regla
// de los navegadores).
const SONG = (() => {
  // acordes por compás: voces del piano (sin fundamental) y bajo
  const A = [
    { v: [52, 55, 59, 62], b: 36 }, // Cmaj9
    { v: [55, 59, 60, 64], b: 45 }, // Am9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [53, 57, 59, 64], b: 43 }, // G13
    { v: [55, 59, 62, 66], b: 40 }, // Em9
    { v: [55, 59, 61, 64], b: 45 }, // A9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [53, 57, 60, 62], b: 43 }, // G9sus
  ];
  const B = [
    { v: [52, 55, 57, 60], b: 41 }, // Fmaj9
    { v: [51, 55, 56, 60], b: 41 }, // Fm9
    { v: [55, 59, 62, 64], b: 40 }, // Em7
    { v: [55, 58, 61, 64], b: 45 }, // A7b9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [53, 57, 59, 64], b: 43 }, // G13
    { v: [52, 55, 59, 62], b: 36 }, // Cmaj9
    { v: [53, 57, 60, 62], b: 43 }, // G9sus
  ];
  // melodía (flauta): [paso de semicorchea, nota MIDI, duración en pasos]
  const mA = [
    [
      [0, 76, 6],
      [6, 74, 2],
      [8, 76, 4],
      [12, 79, 4],
    ],
    [
      [0, 81, 6],
      [6, 79, 2],
      [8, 76, 8],
    ],
    [
      [0, 77, 4],
      [4, 76, 2],
      [6, 74, 2],
      [8, 72, 4],
      [12, 69, 4],
    ],
    [
      [0, 71, 6],
      [6, 72, 2],
      [8, 74, 8],
    ],
    [
      [0, 79, 6],
      [6, 76, 2],
      [8, 74, 4],
      [12, 71, 4],
    ],
    [
      [0, 73, 6],
      [6, 76, 2],
      [8, 79, 8],
    ],
    [
      [0, 77, 4],
      [4, 81, 4],
      [8, 79, 2],
      [10, 77, 2],
      [12, 76, 4],
    ],
    [
      [0, 74, 10],
      [12, 74, 2],
      [14, 74, 2],
    ],
  ];
  const mB = [
    [
      [0, 81, 6],
      [6, 79, 2],
      [8, 76, 8],
    ],
    [
      [0, 80, 6],
      [6, 79, 2],
      [8, 75, 8],
    ],
    [
      [0, 79, 4],
      [4, 76, 4],
      [8, 74, 4],
      [12, 71, 4],
    ],
    [
      [0, 73, 6],
      [6, 76, 2],
      [8, 79, 6],
      [14, 77, 2],
    ],
    [
      [0, 76, 6],
      [6, 77, 2],
      [8, 81, 8],
    ],
    [
      [0, 79, 4],
      [4, 77, 2],
      [6, 76, 2],
      [8, 74, 8],
    ],
    [[0, 76, 12]],
    [
      [8, 72, 4],
      [12, 74, 4],
    ],
  ];
  // forma: intro sin melodía, A, B, A (32 compases, ~1.5 min)
  return {
    form: [
      [A, null],
      [A, mA],
      [B, mB],
      [A, mA],
    ],
    bars: 32,
  };
})();
// Lo-fi para estudiar en la Escuela: piano, contrabajo, batería suave con swing, marimba y crujido
// de vinilo.
// Progresión en Do: Fmaj9, Em9, Dm9, Cmaj9 / Sibmaj9, Am9, Gm9, C9sus.
const LOFI = (() => {
  const C = [
    { v: [57, 60, 64, 67], b: 41 }, // Fmaj9
    { v: [55, 59, 62, 66], b: 40 }, // Em9
    { v: [53, 57, 60, 64], b: 38 }, // Dm9
    { v: [52, 55, 59, 62], b: 36 }, // Cmaj9
    { v: [57, 60, 62, 65], b: 46 }, // Sibmaj9
    { v: [55, 59, 60, 64], b: 45 }, // Am9
    { v: [53, 57, 58, 62], b: 43 }, // Gm9
    { v: [53, 58, 62, 67], b: 36 }, // C9sus
  ];
  const m1 = [
    [
      [0, 76, 4],
      [4, 79, 2],
      [6, 81, 4],
      [12, 79, 4],
    ],
    [
      [2, 76, 2],
      [4, 74, 4],
      [10, 72, 6],
    ],
    [
      [0, 74, 4],
      [6, 76, 2],
      [8, 81, 4],
      [14, 79, 2],
    ],
    [
      [0, 76, 8],
      [12, 72, 4],
    ],
    [
      [0, 74, 2],
      [2, 77, 2],
      [4, 81, 4],
      [10, 79, 2],
      [12, 77, 4],
    ],
    [
      [0, 76, 4],
      [6, 72, 2],
      [8, 74, 6],
    ],
    [
      [2, 74, 2],
      [4, 77, 2],
      [6, 74, 2],
      [8, 70, 6],
    ],
    [
      [0, 72, 4],
      [8, 74, 2],
      [10, 77, 2],
      [12, 79, 4],
    ],
  ];
  const m2 = [
    [
      [0, 84, 4],
      [6, 81, 2],
      [8, 79, 4],
      [12, 76, 4],
    ],
    [
      [0, 79, 6],
      [8, 76, 4],
      [12, 74, 4],
    ],
    [
      [0, 77, 2],
      [2, 76, 2],
      [4, 74, 4],
      [8, 72, 8],
    ],
    [
      [4, 79, 2],
      [6, 81, 2],
      [8, 84, 8],
    ],
    [
      [0, 86, 4],
      [6, 84, 2],
      [8, 81, 4],
      [12, 77, 4],
    ],
    [
      [0, 79, 8],
      [10, 76, 6],
    ],
    [
      [0, 77, 4],
      [4, 74, 4],
      [8, 70, 4],
      [12, 74, 4],
    ],
    [[0, 72, 12]],
  ];
  return {
    form: [
      [C, null],
      [C, m1],
      [C, m2],
      [C, m1],
    ],
    bars: 32,
  };
})();
// Duelo de Karen: re menor, lento y tenso. Cuerdas, arpegio grave de piano, contrabajo, timbales y
// un arpa.
const DUEL = (() => {
  const Dm = { v: [57, 62, 65, 69], b: 38 },
    Bb = { v: [58, 62, 65, 70], b: 34 },
    Gm = { v: [58, 62, 67, 70], b: 43 },
    A = { v: [57, 61, 64, 69], b: 45 };
  const F = { v: [57, 60, 65, 69], b: 41 },
    Cc = { v: [55, 60, 64, 67], b: 36 },
    A7 = { v: [55, 61, 64, 67], b: 45 };
  const P1 = [Dm, Dm, Bb, Bb, Gm, Gm, A, A],
    P2 = [Dm, Bb, F, Cc, Gm, Dm, A7, A];
  const m1 = [
    [
      [0, 74, 6],
      [6, 77, 2],
      [8, 76, 8],
    ],
    [
      [0, 74, 4],
      [4, 72, 4],
      [8, 73, 8],
    ],
    [
      [0, 70, 6],
      [6, 72, 2],
      [8, 74, 8],
    ],
    [
      [0, 77, 8],
      [8, 76, 4],
      [12, 74, 4],
    ],
    [
      [0, 79, 6],
      [6, 77, 2],
      [8, 74, 8],
    ],
    [
      [0, 70, 4],
      [4, 74, 4],
      [8, 79, 8],
    ],
    [
      [0, 76, 6],
      [6, 73, 2],
      [8, 69, 8],
    ],
    [
      [0, 73, 4],
      [4, 76, 4],
      [8, 81, 8],
    ],
  ];
  const m2 = [
    [
      [0, 81, 8],
      [8, 77, 4],
      [12, 74, 4],
    ],
    [
      [0, 82, 6],
      [6, 81, 2],
      [8, 77, 8],
    ],
    [
      [0, 81, 4],
      [4, 77, 4],
      [8, 72, 8],
    ],
    [
      [0, 79, 6],
      [6, 76, 2],
      [8, 72, 8],
    ],
    [
      [0, 79, 4],
      [4, 82, 4],
      [8, 79, 8],
    ],
    [
      [0, 77, 6],
      [6, 74, 2],
      [8, 69, 8],
    ],
    [
      [0, 76, 4],
      [4, 73, 4],
      [8, 69, 4],
      [12, 73, 4],
    ],
    [[0, 76, 12]],
  ];
  return {
    form: [
      [P1, null],
      [P1, m1],
      [P2, m2],
      [P1, m1],
    ],
    bars: 32,
  };
})();
// cada lugar de la app tiene su canción
const SONG_OF = {
  home: 'bossa',
  map: 'sendero',
  school: 'lofi',
  lesson: 'lofi',
  duel: 'duel',
  arena: 'swing',
  game: 'swing',
  analyze: 'noir',
  progress: 'vals',
};
const Music = {
  vol: 0.4,
  playing: false,
  gesture: false,
  view: 'map',
  timer: null,
  stopT: null,
  swapT: null,
  step: 0,
  nextT: 0,
  bus: null,
  song: 'bossa',
  vinyl: null,
  override: null,
  duck: 1, // override: una canción (o 'silence') que manda sobre la de la pantalla, como en la cinemática del duelo
  get bpm() {
    return SONGS[this.song].bpm;
  },
  // las canciones suenan igual de fuerte; duck la baja mientras se juega el duelo
  level() {
    return this.vol * SONGS[this.song].gain * this.duck;
  },
  enabled() {
    return S.settings.music !== false;
  },
  songFor(view) {
    return this.override && this.override !== 'silence' ? this.override : SONG_OF[view] || 'bossa';
  },
  wanted() {
    return (
      this.enabled() &&
      this.gesture &&
      !document.hidden &&
      this.override !== 'silence' &&
      (this.view !== 'play' || !!this.override)
    );
  },
  setOverride(song) {
    this.override = song;
    this.update();
  },
  setDuck(x) {
    this.duck = x;
    const c = Sound.ctx;
    if (!c || !this.bus || !this.playing || this.swapTo) return;
    const g = this.bus.master.gain,
      now = c.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(this.level(), now + 1.2);
  },
  update() {
    const w = this.wanted();
    if (w && !this.playing) this.start();
    else if (!w && this.playing) this.stop();
    else if (w && this.playing && this.songFor(this.view) !== (this.swapTo || this.song))
      this.swap();
  },
  midi: n => 440 * Math.pow(2, (n - 69) / 12),
  build(c) {
    const master = c.createGain();
    master.gain.value = 0;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 5200;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.3;
    master.connect(tone);
    tone.connect(comp);
    comp.connect(c.destination);
    const len = Math.floor(c.sampleRate * 1.5),
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const x = i / len;
        y += (Math.random() * 2 - 1 - y) * (0.75 - 0.62 * x);
        d[i] = y * Math.pow(1 - x, 3.2);
      }
    }
    const rev = c.createConvolver();
    rev.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.32;
    rev.connect(wet);
    wet.connect(master);
    const lead = c.createGain(),
      keys = c.createGain(),
      pad = c.createGain(),
      bass = c.createGain(),
      perc = c.createGain(),
      vin = c.createGain();
    for (const g of [lead, keys, pad]) {
      g.connect(master);
      g.connect(rev);
    }
    bass.connect(master);
    perc.connect(master);
    vin.connect(master);
    vin.gain.value = 0;
    const pr = c.createGain();
    pr.gain.value = 0.3;
    perc.connect(pr);
    pr.connect(rev);
    this.bus = { master, tone, lead, keys, pad, bass, perc, vin };
  },
  // cada voz toca una grabación; los números de volumen vienen de la partitura
  ep(c, t, n, dur, vel) {
    Snd.note('piano', t, n, vel * 4.2, dur + 0.25, this.bus.keys);
  },
  vib(c, t, n, dur, vel) {
    // la melodía: el instrumento solista de cada canción
    const L = SONGS[this.song].lead,
      wind = L === 'flauta' || L === 'clarinete' || L === 'sordina';
    Snd.note(
      L,
      t,
      n,
      vel * (wind ? 2.6 : 5),
      wind ? Math.max(0.16, dur * 0.96) : dur + 1.2,
      this.bus.lead,
    );
  },
  kalimba(c, t, n, vel) {
    Snd.note(SONGS[this.song].lead, t, n, vel * 4, 1.6, this.bus.lead);
  },
  bass(c, t, n, dur, vel) {
    Snd.note('bajo', t, n, vel * 4.4, dur + 0.05, this.bus.bass);
  },
  pad(c, t, notes, dur) {
    for (const n of notes) Snd.note('cuerdas', t, n, 0.09, Math.min(dur, 4.6), this.bus.pad, 0.6);
  },
  strings(c, t, notes, dur, vel) {
    // las cuerdas graban un arco de cinco segundos: si el acorde dura más, vuelven a entrar
    for (let at = 0; at < dur - 1; at += 4.2)
      for (const n of notes)
        Snd.note(
          'cuerdas',
          t + at,
          n,
          vel * 14,
          Math.min(dur - at, 4.9),
          this.bus.pad,
          at ? 0.9 : 0.5,
        );
  },
  hit(name, t, vel, rate = 1) {
    Snd.at(name, t, vel, rate * (0.98 + Math.random() * 0.04), this.bus.perc);
  },
  playStep(c, k, t) {
    if (this.song === 'lofi') this.playLofi(c, k, t);
    else if (this.song === 'duel') this.playDuel(c, k, t);
    else if (this.song === 'swing') playSwing(this, c, k, t);
    else if (this.song === 'noir') playNoir(this, c, k, t);
    else if (this.song === 'vals') playVals(this, c, k, t);
    else if (this.song === 'sendero') playSendero(this, c, k, t);
    else this.playBossa(c, k, t);
  },
  playDuel(c, k, t) {
    const sp = 60 / this.bpm / 4,
      bar = Math.floor(k / 16),
      s = k % 16;
    const sec = Math.floor(bar / 8) % DUEL.form.length,
      [chords, mel] = DUEL.form[sec],
      bi = bar % 8,
      ch = chords[bi];
    const r = () => 0.88 + Math.random() * 0.24,
      hum = () => Math.random() * 0.006;
    // cuerdas: un acorde largo cada dos compases (o cada compás si cambia el acorde)
    if (s === 0 && (bi % 2 === 0 || chords[bi - 1] !== ch))
      this.strings(
        c,
        t,
        ch.v.map(n => n - 12),
        sp * (chords[bi + 1] === ch ? 32 : 16),
        0.016,
      );
    // arpegio grave de piano en corcheas: fundamental, quinta, tercera, quinta…
    const arp = [0, 2, 1, 3, 0, 2, 1, 2];
    if (s % 2 === 0) {
      const n = ch.v[arp[s / 2]] - 12;
      this.ep(c, t + hum(), n, sp * 2.2, (s === 0 ? 0.05 : 0.032) * r());
    }
    // bajo largo
    if (s === 0) this.bass(c, t, ch.b, sp * 14, 0.11 * r());
    if (s === 12 && bi % 2 === 1)
      this.bass(c, t, ch.b + 7 > 50 ? ch.b - 5 : ch.b + 7, sp * 3.5, 0.07 * r());
    // timbal al empezar cada frase y un latido suave en la introducción
    if (s === 0 && bi % 4 === 0) this.hit('timbal', t, 0.34);
    if (!mel && (s === 8 || s === 10) && bi % 2 === 1) this.hit('bombo', t, s === 8 ? 0.3 : 0.2);
    // arpa
    if (mel)
      for (const [ms, n, len] of mel[bi])
        if (ms === s) this.vib(c, t + hum(), n, len * sp, 0.085 * r());
  },
  playBossa(c, k, t) {
    const sp = 60 / this.bpm / 4,
      bar = Math.floor(k / 16),
      s = k % 16;
    const [chords, mel] = SONG.form[Math.floor(bar / 8) % SONG.form.length],
      bi = bar % 8,
      ch = chords[bi];
    const r = () => 0.85 + Math.random() * 0.3,
      hum = () => Math.random() * 0.008;
    // bajo de bossa: fundamental y quinta
    const fifth = ch.b + 7 > 50 ? ch.b - 5 : ch.b + 7;
    if (s === 0 || s === 8) this.bass(c, t, ch.b, sp * 5.5, 0.1 * r());
    if (s === 6 || s === 14) this.bass(c, t, fifth, sp * 1.8, 0.075 * r());
    // piano: ritmo sincopado que cambia cada compás
    const comp = bar % 2 ? { 2: 3, 6: 3, 12: 4 } : { 0: 5, 6: 3, 10: 4 };
    if (comp[s]) {
      const d = comp[s] * sp,
        v = (s === 0 ? 0.06 : 0.045) * r();
      ch.v.forEach((n, i) => this.ep(c, t + hum() + i * 0.004, n, d, v));
    }
    if (s === 0) this.pad(c, t, ch.v.slice(1), sp * 16);
    // semillas, aro y bombo suave
    if (s % 2 === 0)
      this.hit(s % 4 === 2 ? 'shaker1' : 'shaker2', t + hum(), (s % 4 === 2 ? 0.1 : 0.055) * r());
    const rim = bar % 2 ? [2, 6, 10] : [0, 3, 6, 10, 13];
    if (rim.includes(s)) this.hit('aro', t + hum(), 0.12 * r());
    if (s === 0 || s === 8) this.hit('bombo', t, 0.2 * r());
    // melodía
    if (mel)
      for (const [ms, n, len] of mel[bi])
        if (ms === s) this.vib(c, t + hum(), n, len * sp, 0.095 * r());
  },
  playLofi(c, k, t) {
    const sp = 60 / this.bpm / 4,
      bar = Math.floor(k / 16),
      s = k % 16;
    const [chords, mel] = LOFI.form[Math.floor(bar / 8) % LOFI.form.length],
      bi = bar % 8,
      ch = chords[bi];
    const r = () => 0.85 + Math.random() * 0.3,
      hum = () => Math.random() * 0.012;
    const tt = t + (s % 2 ? sp * 0.3 : 0); // swing: las semicorcheas de contratiempo llegan tarde
    // piano: acorde largo, rasgueado, y un toque suave en el "y" del tres
    if (s === 0)
      ch.v.forEach((n, i) => this.ep(c, tt + i * 0.018 + hum(), n, sp * 13, 0.062 * r()));
    if (s === 10 && bar % 2)
      ch.v.slice(1).forEach((n, i) => this.ep(c, tt + i * 0.014, n, sp * 4, 0.038 * r()));
    if (s === 0 && bar % 4 === 0) this.pad(c, t, ch.v.slice(1), sp * 16);
    // bajo redondo
    if (s === 0) this.bass(c, tt, ch.b, sp * 6, 0.08 * r());
    if (s === 7) this.bass(c, tt, ch.b + 12 > 52 ? ch.b + 7 : ch.b + 12, sp * 2, 0.06 * r());
    if (s === 10) this.bass(c, tt, ch.b, sp * 4, 0.065 * r());
    // batería: bombo, tarola apagada y hi-hats con swing
    if (s === 0 || s === 10 || (s === 7 && bar % 4 === 3)) this.hit('bombo', tt, 0.26 * r());
    if (s === 4 || s === 12) this.hit('tarola', tt + hum(), 0.24 * r(), 0.86);
    if (s % 2 === 0) this.hit('shaker2', tt + hum(), (s % 4 === 2 ? 0.09 : 0.05) * r());
    if (s === 14 && bar % 2) this.hit('shaker1', tt, 0.05);
    // marimba
    if (mel) for (const [ms, n] of mel[bi]) if (ms === s) this.kalimba(c, tt + hum(), n, 0.1 * r());
  },
  // crujido de disco: siseo muy bajito con chasquidos sueltos, en bucle
  startVinyl(c) {
    if (this.vinyl || !this.bus) return;
    const len = Math.floor(c.sampleRate * 3),
      buf = c.createBuffer(1, len, c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
    for (let k = 0; k < 26; k++) {
      const at = Math.floor(Math.random() * (len - 200)),
        amp = 0.3 + Math.random() * 0.7;
      for (let j = 0; j < 60; j++)
        d[at + j] += (Math.random() * 2 - 1) * amp * Math.pow(1 - j / 60, 2);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    src.connect(hp);
    hp.connect(this.bus.vin);
    src.start();
    this.vinyl = src;
  },
  stopVinyl() {
    if (this.vinyl) {
      try {
        this.vinyl.stop();
      } catch (e) {
        /* ya parado */
      }
      this.vinyl = null;
    }
  },
  setSong(c, song) {
    Snd.load(SONGS[song].band);
    this.song = song;
    this.step = 0;
    this.nextT = c.currentTime + 0.08;
    const Z = SONGS[song],
      now = c.currentTime;
    this.bus.tone.frequency.setTargetAtTime(Z.tone, now, 0.05);
    this.bus.vin.gain.setTargetAtTime(Z.vin, now, 0.1);
    if (Z.vin) this.startVinyl(c);
    else this.stopVinyl();
  },
  tick() {
    const c = Sound.ctx;
    if (!c) return;
    if (!Snd.ready(SONGS[this.song].band)) {
      this.nextT = c.currentTime + 0.1;
      return;
    } // la banda todavía va llegando
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.35) {
      try {
        this.playStep(c, this.step, this.nextT);
      } catch (e) {
        /* nada */
      }
      const Z = SONGS[this.song];
      this.nextT += 60 / this.bpm / 4;
      this.step = (this.step + 1) % (Z.bars() * Z.spb);
    }
  },
  start() {
    const c = Sound.ensure();
    if (!c) return;
    if (!this.bus) this.build(c);
    clearTimeout(this.stopT);
    clearTimeout(this.swapT);
    this.swapTo = null;
    const want = this.songFor(this.view);
    Snd.load(SONGS[want].band);
    if (want !== this.song) this.setSong(c, want);
    else if (!this.timer) {
      {
        const ph = SONGS[this.song].spb * 8;
        this.step = Math.floor(this.step / ph) * ph;
      }
      this.nextT = c.currentTime + 0.1;
      if (SONGS[want].vin) this.startVinyl(c);
    }
    if (!this.timer) this.timer = setInterval(() => this.tick(), 60);
    this.playing = true;
    const g = this.bus.master.gain,
      now = c.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(this.level(), now + 2.5);
    this.tick();
  },
  // cambio de canción: baja la que suena y sube la otra
  swap() {
    const c = Sound.ctx;
    if (!c || !this.bus) return;
    const to = this.songFor(this.view);
    this.swapTo = to;
    const g = this.bus.master.gain,
      now = c.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + 0.7);
    clearTimeout(this.swapT);
    this.swapT = setTimeout(() => {
      this.swapTo = null;
      if (!this.playing) return;
      this.setSong(c, this.songFor(this.view));
      const t = c.currentTime;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(this.level(), t + 1.6);
    }, 720);
  },
  stop(fast) {
    this.playing = false;
    clearTimeout(this.swapT);
    this.swapTo = null;
    const c = Sound.ctx;
    if (!c || !this.bus) return;
    const g = this.bus.master.gain,
      now = c.currentTime,
      T = fast ? 0.3 : 1.2;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + T);
    clearTimeout(this.stopT);
    this.stopT = setTimeout(
      () => {
        if (!this.playing) {
          clearInterval(this.timer);
          this.timer = null;
          this.stopVinyl();
        }
      },
      T * 1000 + 400,
    );
  },
};
{
  const unlock = () => {
    Music.gesture = true;
    Music.update();
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  document.addEventListener('visibilitychange', () => Music.update());
}
