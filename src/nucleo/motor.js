// Motor.
class Engine {
  constructor() {
    this.onThink = null;
    this.w = null;
    this.ready = null;
    this.queue = Promise.resolve();
    this.listeners = [];
    this.name = '';
  }
  init() {
    if (!this.ready) {
      this.ready = this._start(
        'engine/stockfish-17.1-lite-single-03e3232.js',
        'Stockfish 17.1',
      ).catch(() => this._start('engine/stockfish-10-asm.js', 'Stockfish 10'));
      this.ready.catch(() => {
        this.ready = null;
      });
    }
    return this.ready;
  }
  _start(url, name) {
    return new Promise((res, rej) => {
      let w;
      try {
        w = new Worker(url);
      } catch (e) {
        rej(e);
        return;
      }
      const t = setTimeout(() => {
        w.terminate();
        rej(new Error('timeout'));
      }, 20000);
      w.onmessage = e => {
        const line = typeof e.data === 'string' ? e.data : '';
        if (line.startsWith('option name UCI_Elo ')) this.hasElo = true; // puede jugar con fuerza limitada (duelo de Karen)
        if (line === 'uciok') {
          clearTimeout(t);
          this.w = w;
          this.name = name;
          w.onmessage = ev => {
            const l = typeof ev.data === 'string' ? ev.data : '';
            for (const fn of this.listeners.slice()) fn(l);
          };
          w.postMessage('setoption name Hash value 32');
          w.postMessage('ucinewgame');
          w.postMessage('isready');
          res(this);
        }
      };
      w.onerror = err => {
        clearTimeout(t);
        try {
          w.terminate();
        } catch (e) {
          /* ya cerrado */
        }
        rej(err);
      };
      w.postMessage('uci');
    });
  }
  analyze(fen, depth, multipv = 1, only = null) {
    const run = () => this._analyze(fen, depth, multipv, only);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
  // only: una jugada UCI; el motor busca solo esa jugada desde la misma posición (para medir la
  // jugada hecha con la misma vara que la mejor)
  _analyze(fen, depth, multipv, only) {
    // posiciones terminales: sin motor
    const g = new Chess(fen);
    if (g.game_over()) {
      const white = g.turn() === 'w';
      const cp = g.in_checkmate() ? (white ? -10000 : 10000) : 0;
      return Promise.resolve({
        cp,
        mate: g.in_checkmate() ? 0 : null,
        best: null,
        pv: [],
        cp2: null,
        lines: [],
      });
    }
    return new Promise(res => {
      const turnW = fen.split(' ')[1] === 'w';
      const lines = {};
      const fn = line => {
        if (
          line.startsWith('info') &&
          line.includes(' score ') &&
          line.includes(' pv ') &&
          !/ (lower|upper)bound/.test(line)
        ) {
          const k = +(line.match(/ multipv (\d+)/) || [0, 1])[1];
          const m = line.match(/score (cp|mate) (-?\d+)/);
          const pv = line.split(' pv ')[1].trim().split(/\s+/);
          if (m) {
            const v = +m[2];
            if (m[1] === 'cp') lines[k] = { cp: turnW ? v : -v, mate: null, pv };
            else {
              const mate = turnW ? v : -v;
              lines[k] = {
                cp: mate > 0 ? 10000 - Math.abs(mate) * 10 : -10000 + Math.abs(mate) * 10,
                mate,
                pv,
              };
            }
            if (k === 1 && !only && this.onThink) this.onThink(fen, lines[1]); // para ver en el tablero lo que va pensando
          }
        } else if (line.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(x => x !== fn);
          const best = line.split(/\s+/)[1];
          const l1 = lines[1] || { cp: 0, mate: null, pv: [] };
          // lines: todas las variantes pedidas (MultiPV), en orden y con el puntaje
          // desde las blancas
          res({
            cp: l1.cp,
            mate: l1.mate,
            best: best && best !== '(none)' ? best : l1.pv[0] || null,
            pv: l1.pv,
            cp2: lines[2] ? lines[2].cp : null,
            lines: Object.keys(lines)
              .map(Number)
              .sort((a, b) => a - b)
              .map(k => lines[k]),
          });
        }
      };
      this.listeners.push(fn);
      this.w.postMessage('setoption name MultiPV value ' + multipv);
      this.w.postMessage('position fen ' + fen);
      this.w.postMessage(
        'go depth ' +
          depth +
          (only && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(only) ? ' searchmoves ' + only : ''),
      );
    });
  }
  // Juega con fuerza limitada (UCI_Elo) y vuelve a la fuerza completa en cuanto responde, para
  // que el analizador
  // nunca quede debilitado. Devuelve la jugada y la evaluación de su búsqueda (desde las blancas).
  play(fen, elo, movetime) {
    const run = () => this._play(fen, elo, movetime);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
  _play(fen, elo, movetime) {
    return new Promise(res => {
      const turnW = fen.split(' ')[1] === 'w';
      let cp = null;
      const fn = line => {
        if (
          line.startsWith('info') &&
          line.includes(' score ') &&
          !/ (lower|upper)bound/.test(line)
        ) {
          const m = line.match(/score (cp|mate) (-?\d+)/);
          if (m) {
            const v = +m[2],
              s = m[1] === 'cp' ? v : v > 0 ? 10000 - v * 10 : -10000 - v * 10;
            cp = turnW ? s : -s;
          }
        } else if (line.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(x => x !== fn);
          this.w.postMessage('setoption name UCI_LimitStrength value false');
          const best = line.split(/\s+/)[1];
          res({ best: best && best !== '(none)' ? best : null, cp });
        }
      };
      this.listeners.push(fn);
      this.w.postMessage('setoption name MultiPV value 1');
      this.w.postMessage('setoption name UCI_LimitStrength value true');
      this.w.postMessage('setoption name UCI_Elo value ' + Math.round(clamp(elo, 1320, 3190)));
      this.w.postMessage('position fen ' + fen);
      this.w.postMessage('go movetime ' + Math.round(movetime));
    });
  }
  newGame() {
    if (this.w) {
      this.w.postMessage('ucinewgame');
      this.w.postMessage('isready');
    }
  }
}
const engine = new Engine();
const APP_VERSION = '2.13';
