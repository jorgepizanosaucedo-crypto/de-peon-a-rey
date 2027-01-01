/* Sonidos. Menos la vocecita de Karen, todo lo que se oye son grabaciones reales con licencia libre (CC0): golpes de madera, papel,
   lápiz e instrumentos de una orquesta de cámara. Están en assets/sonidos (créditos en LICENSE.txt de esa carpeta) y las
   prepara tools/make_sonidos.py. SND_FILES es la lista de archivos: la pone tools/build.py.
   Los instrumentos se llaman nombre-NOTA (nota MIDI): para tocar otra nota se usa la grabación más cercana, más rápida o
   más lenta. Los golpes con varias tomas (pieza1, pieza2…) se turnan para que nunca suenen dos iguales seguidos. */
const Snd = {
  buf: {},
  on0: {},
  wait: {},
  last: {},
  dec: null,
  inst: (() => {
    const m = {};
    for (const f of SND_FILES) {
      const x = /^(.+)-(\d+)$/.exec(f);
      if (x) (m[x[1]] = m[x[1]] || []).push(+x[2]);
    }
    return m;
  })(),
  takes: (() => {
    const m = {};
    for (const f of SND_FILES) {
      const x = /^([a-z]+)(\d)$/.exec(f);
      if (x) (m[x[1]] = m[x[1]] || []).push(f);
    }
    return m;
  })(),
  files(name) {
    return this.inst[name] ? this.inst[name].map(n => name + '-' + n) : this.takes[name] || [name];
  },
  // se decodifica sin encender el audio, así todo está listo antes del primer toque
  load(names) {
    const all = [];
    for (const n of names)
      for (const f of this.files(n)) {
        if (!this.wait[f]) {
          this.wait[f] = fetch('sonidos/' + f + '.mp3')
            .then(r => {
              if (!r.ok) throw new Error(f);
              return r.arrayBuffer();
            })
            .then(
              a =>
                new Promise((ok, no) => {
                  if (!this.dec) {
                    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
                    this.dec = new OC(1, 1, 44100);
                  }
                  const p = this.dec.decodeAudioData(a, ok, no);
                  if (p && p.catch) p.catch(no);
                }),
            )
            .then(b => {
              // el mp3 agrega un silencio al inicio: se salta para que el golpe
              // caiga justo al soltar la pieza
              const d = b.getChannelData(0),
                end = Math.min(d.length, 8000);
              let i = 0;
              while (i < end && Math.abs(d[i]) < 0.012) i++;
              this.buf[f] = b;
              this.on0[f] = i >= end ? 0 : Math.max(0, i - 24) / b.sampleRate;
              return b;
            })
            .catch(() => {
              delete this.wait[f];
            });
        }
        all.push(this.wait[f]);
      }
    return Promise.all(all);
  },
  ready(names) {
    return names.every(n => this.files(n).every(f => this.buf[f]));
  },
  at(name, t, gain = 1, rate = 1, out, dur) {
    const fs = this.files(name);
    let f = fs[0];
    if (fs.length > 1) {
      let i = Math.floor(Math.random() * fs.length);
      if (i === this.last[name]) i = (i + 1) % fs.length;
      this.last[name] = i;
      f = fs[i];
    }
    this.fire(f, t, gain, rate, out, dur);
  },
  note(inst, t, midi, gain, dur, out, attack) {
    const ns = this.inst[inst];
    let best = ns[0];
    for (const n of ns) if (Math.abs(n - midi) < Math.abs(best - midi)) best = n;
    this.fire(inst + '-' + best, t, gain, Math.pow(2, (midi - best) / 12), out, dur, attack);
  },
  fire(f, t, gain, rate, out, dur, attack) {
    const b = this.buf[f],
      c = Sound.ctx;
    if (!b || !c) return;
    const src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = b;
    src.playbackRate.value = rate;
    if (attack) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + attack);
    } else g.gain.setValueAtTime(gain, t);
    src.connect(g);
    g.connect(out || c.destination);
    src.start(t, this.on0[f]);
    if (dur) {
      g.gain.setTargetAtTime(0.0001, t + dur, 0.07);
      src.stop(t + dur + 0.5);
    }
  },
};
const FX_BAND = [
  'pieza',
  'comer',
  'tomar',
  'golpe',
  'hoja',
  'lapiz',
  'sello',
  'tic',
  'rama',
  'corcho',
  'fosforo',
  'marimba',
  'campana',
];
const FX_BIG = [
  'arpa',
  'trompeta',
  'piano',
  'bajo',
  'cuerdas',
  'timbal',
  'platillo',
  'triangulo',
  'redoble',
  'crece',
  'gong',
];
const Sound = {
  ctx: null,
  on() {
    return S.settings.sound !== false;
  },
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch (e) {
      return null;
    }
  },
  // Lo que pasa en el tablero suena a madera; lo que Karen anota, a lápiz y papel; lo que se
  // gana, a marimba y campanas;
  // los finales de partida, a banda.
  play(kind, delay = 0, n = 0) {
    if (!this.on()) return;
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + 0.005 + delay,
      near = 0.97 + Math.random() * 0.06;
    const at = (name, dt, g, r = 1, dur) => Snd.at(name, t + dt, g, r, null, dur);
    const mar = (m, dt, g = 0.5) => Snd.note('marimba', t + dt, m, g, 1.2),
      bell = (m, dt, g = 0.3) => Snd.note('campana', t + dt, m, g, 1.8);
    const pno = (m, dt, g = 0.4, d = 1.4) => Snd.note('piano', t + dt, m, g, d),
      trp = (m, dt, g = 0.3, d = 0.2) => Snd.note('trompeta', t + dt, m, g, d);
    switch (kind) {
      // El tablero
      case 'move':
        at('pieza', 0, 0.62, near);
        break;
      case 'capture':
        at('comer', 0, 0.72, near);
        break;
      case 'castle':
        at('pieza', 0, 0.55, near);
        at('pieza', 0.13, 0.62, near * 0.94);
        break;
      case 'check':
        at('pieza', 0, 0.62, near);
        at('golpe', 0.075, 0.42, 1.25);
        break;
      case 'promote':
        at('pieza', 0, 0.62, near);
        mar(79, 0.08, 0.4);
        mar(84, 0.18, 0.45);
        break;
      case 'select':
        at('tomar', 0, 0.26, near);
        break;
      case 'arrow':
        at('lapiz', 0, 0.5, 1.15);
        break;
      case 'nope':
        at('golpe', 0, 0.3, 1.5);
        at('golpe', 0.1, 0.24, 1.35);
        break;
      case 'tick':
        at('tic', 0, 0.3);
        break;
      // Aciertos y errores
      case 'correct':
        mar(79, 0, 0.5);
        mar(86, 0.1, 0.55);
        break;
      case 'wrong':
        at('golpe', 0, 0.6, 0.85);
        mar(55, 0.02, 0.45);
        mar(54, 0.16, 0.4);
        break;
      case 'hint':
        mar(84, 0, 0.28);
        break;
      case 'star':
        bell([84, 88, 91][n] || 91, 0, 0.34);
        mar([72, 76, 79][n] || 79, 0, 0.4);
        break;
      case 'combo':
        mar(74 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(n, 7)], 0, 0.4);
        break;
      case 'lose':
        mar(67, 0, 0.45);
        mar(60, 0.2, 0.45);
        break;
      case 'done':
        mar(76, 0, 0.42);
        mar(83, 0.1, 0.45);
        break;
      case 'brilliant':
        [72, 76, 79, 84].forEach((m, i) => mar(m, i * 0.065, 0.4));
        bell(96, 0.26, 0.2);
        break;
      case 'levelup':
        [67, 71, 74, 79].forEach((m, i) => mar(m, i * 0.09, 0.48));
        bell(91, 0.36, 0.26);
        break;
      // Karen y sus papeles
      case 'voice': {
        // la vocecita de Karen: un pulso cortito por letra (es suya desde el principio, no
        // es una grabación)
        const o = c.createOscillator(),
          f = c.createBiquadFilter(),
          g = c.createGain(),
          v = c.currentTime + 0.01 + delay;
        o.type = 'square';
        o.frequency.value = 560 * (0.95 + Math.random() * 0.1);
        f.type = 'lowpass';
        f.frequency.value = 2400;
        g.gain.setValueAtTime(0.0001, v);
        g.gain.exponentialRampToValueAtTime(0.024, v + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, v + 0.034);
        o.connect(f);
        f.connect(g);
        g.connect(c.destination);
        o.start(v);
        o.stop(v + 0.05);
        break;
      }
      case 'pop':
        at('corcho', 0, 0.3, near);
        break;
      case 'page':
        at('hoja', 0, 0.4, near);
        break;
      case 'pencil':
        at('lapiz', 0, 0.6, near);
        at('lapiz', 0.09, 0.5, near);
        break;
      case 'stamp':
        at('sello', 0, 0.8);
        break;
      // Análisis: la insignia de cada clase de jugada
      case 'brilliantFx':
        [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) =>
          Snd.note('arpa', t + i * 0.055, m, 0.42, 1.8),
        );
        at('triangulo', 0.5, 0.22);
        bell(98, 1.25, 0.24);
        at('pieza', 1.25, 0.3, 1.1);
        break;
      case 'greatFx':
        [67, 71, 74, 79].forEach((m, i) => Snd.note('arpa', t + i * 0.07, m, 0.4, 1.5));
        bell(91, 0.85, 0.22);
        break;
      case 'blunderFx':
        at('golpe', 0, 0.75, 0.7);
        Snd.note('bajo', t + 0.12, 45, 0.6, 0.3);
        Snd.note('bajo', t + 0.4, 38, 0.65, 1.1);
        break;
      case 'mistakeFx':
        Snd.note('bajo', t, 48, 0.5, 0.25);
        Snd.note('bajo', t + 0.2, 43, 0.5, 0.7);
        break;
      case 'missFx':
        mar(69, 0, 0.4);
        mar(65, 0.16, 0.4);
        break;
      case 'inaccFx':
        mar(67, 0, 0.26);
        break;
      // Final de la partida
      case 'gameWin':
        trp(67, 0, 0.3, 0.09);
        trp(67, 0.13, 0.3, 0.09);
        trp(72, 0.26, 0.34, 0.16);
        [72, 76, 79].forEach(m => trp(m, 0.5, 0.25, 1));
        [48, 55, 60].forEach(m => pno(m, 0.5, 0.4, 1.6));
        at('timbal', 0.5, 0.35, 0.9);
        at('platillo', 0.5, 0.2);
        break;
      case 'gameLose':
        [67, 63, 60].forEach((m, i) => pno(m, i * 0.28, 0.42, 1));
        [48, 55, 63].forEach(m => pno(m, 0.9, 0.4, 2.2));
        break;
      case 'gameDraw':
        [60, 65, 69].forEach(m => pno(m, 0, 0.36, 0.7));
        [60, 64, 67].forEach(m => pno(m, 0.5, 0.36, 1.8));
        break;
      // Vidas, logros, racha y plan
      case 'heartbreak':
        at('rama', 0, 0.6);
        at('golpe', 0.02, 0.4, 0.8);
        Snd.note('bajo', t + 0.16, 43, 0.5, 0.25);
        Snd.note('bajo', t + 0.38, 38, 0.5, 0.9);
        break;
      case 'heartloss':
        at('rama', 0, 0.4);
        mar(65, 0.06, 0.4);
        mar(60, 0.2, 0.4);
        break;
      case 'heartgain':
        mar(72, 0, 0.38);
        mar(79, 0.1, 0.42);
        break;
      case 'achieve':
        at('sello', 0, 0.55);
        [79, 83, 86, 91].forEach((m, i) => bell(m, 0.12 + i * 0.08, 0.26));
        at('triangulo', 0.42, 0.16);
        break;
      case 'streak':
        at('fosforo', 0, 0.5);
        [67, 72, 76].forEach((m, i) => mar(m, 0.34 + i * 0.08, 0.42));
        break;
      case 'taskdone':
        at('lapiz', 0, 0.7);
        mar(79, 0.09, 0.36);
        break;
      case 'planDone':
        at('sello', 0, 0.6);
        [67, 72, 76, 79, 84].forEach((m, i) => mar(m, 0.12 + i * 0.085, 0.45));
        [84, 88, 91].forEach(m => bell(m, 0.58, 0.2));
        break;
      // Duelo de Karen: cinemática y resultados
      case 'fanfare':
        [67, 67, 72, 76].forEach((m, i) => trp(m, i * 0.13, 0.32, 0.1));
        [67, 72, 76, 79].forEach(m => trp(m, 0.56, 0.24, 1.4));
        [36, 48, 60].forEach(m => pno(m, 0.56, 0.4, 1.8));
        at('timbal', 0.56, 0.45, 0.9);
        at('platillo', 0.56, 0.3);
        break;
      case 'victory':
        this.play('fanfare', delay);
        [69, 74, 78].forEach((m, i) => trp(m, 1.7 + i * 0.12, 0.3, 0.1));
        [69, 74, 78, 81].forEach(m => trp(m, 2.1, 0.24, 1.7));
        at('timbal', 2.1, 0.5);
        at('platillo', 2.1, 0.32);
        break;
      case 'riser':
        at('crece', 0, 0.5);
        break;
      case 'drone':
        at('redoble', 0, 0.45);
        [38, 45].forEach(m => Snd.note('cuerdas', t, m, 0.6, 2.8, null, 1.6));
        break;
      case 'boom':
        at('timbal', 0, 0.6, 0.8);
        at('gong', 0, 0.24);
        break;
      case 'whoosh':
        at('hoja', 0, 0.5, 0.75);
        break;
      case 'reveal':
        [50, 57, 62, 65].forEach(m => Snd.note('cuerdas', t, m, 0.7, 2.6, null, 0.02));
        [62, 65, 69].forEach(m => trp(m, 0, 0.2, 1.7));
        at('timbal', 0, 0.6);
        at('gong', 0, 0.34);
        at('platillo', 0, 0.28);
        break;
      case 'gong':
        at('gong', 0, 0.55);
        break;
    }
  },
};
// los efectos del tablero se piden en cuanto la página descansa; la banda grande, un poco después
{
  const idle = window.requestIdleCallback || (f => setTimeout(f, 400));
  idle(() => {
    if (Sound.on()) Snd.load(FX_BAND).then(() => idle(() => Snd.load(FX_BIG)));
  });
}
