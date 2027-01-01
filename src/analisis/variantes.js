// Análisis: probar otras jugadas (variantes).
// Desde cualquier posición del análisis puedes mover las piezas: si sigues la partida, avanza
// normal; si no, se abre
// una variante con la evaluación de Stockfish en vivo y la flecha de su mejor jugada.
let azVarTok = 0;

// Mueves en el análisis: si es la jugada de la partida avanza; si no, abre una variante.
function azVarMove(from, to, promo, dragged) {
  const A = AZ.analysis;
  if (!A || !azBoard) return;
  azStop();
  const V = AZ.var || {
    base: AZ.idx,
    before: AZ.before,
    fens: [azBoard.fen],
    sans: [],
    ucis: [],
    i: 0,
  };
  const g = new Chess(V.fens[V.i]);
  const mv = g.move({ from, to, promotion: promo || 'q' });
  if (!mv) return;
  const uci = from + to + (mv.promotion || '');
  if (!AZ.var && A.ucis[AZ.idx] === uci && A.fens[AZ.idx] === V.fens[0]) return goto(AZ.idx + 1); // la jugada de la partida
  V.fens = V.fens.slice(0, V.i + 1);
  V.sans = V.sans.slice(0, V.i);
  V.ucis = V.ucis.slice(0, V.i);
  V.fens.push(g.fen());
  V.sans.push(mv.san);
  V.ucis.push(uci);
  V.i++;
  AZ.var = V;
  azBoard.arrows([]);
  azBoard.setPosition(g.fen(), { last: [from, to], animate: dragged ? null : [from, to] });
  Sound.play(sfxForSan(mv.san));
  azBoard.setInteractive(true);
  azVarShow();
  azVarEval();
}

// Avanza o retrocede dentro de la variante.
function azVarStep(d) {
  const V = AZ.var;
  if (!V) return;
  const ni = V.i + d;
  if (ni <= 0) return azVarExit();
  if (ni >= V.fens.length) return;
  const back = d < 0,
    u = back ? V.ucis[V.i - 1] : V.ucis[ni - 1];
  V.i = ni;
  azBoard.setPosition(V.fens[ni], {
    last: [V.ucis[ni - 1].slice(0, 2), V.ucis[ni - 1].slice(2, 4)],
    animate: back ? [u.slice(2, 4), u.slice(0, 2)] : [u.slice(0, 2), u.slice(2, 4)],
  });
  Sound.play(back ? 'move' : sfxForSan(V.sans[ni - 1]));
  azBoard.setInteractive(true);
  azVarShow();
  azVarEval();
}

function azVarClear() {
  AZ.var = null;
  azVarTok++;
  if (AZ.varEl) {
    AZ.varEl.hidden = true;
    AZ.varEl.textContent = '';
  }
}

function azVarExit() {
  const V = AZ.var;
  if (!V) return;
  azVarClear();
  goto(V.base, V.before);
}

function azVarBest() {
  const V = AZ.var;
  if (!V || !V.best) return;
  azVarMove(V.best.slice(0, 2), V.best.slice(2, 4), V.best[4] || null, false);
}

// Dibuja la posición de la variante con sus botones.
function azVarShow() {
  const V = AZ.var,
    el = AZ.varEl;
  if (!V || !el) return;
  el.hidden = false;
  el.textContent = '';
  const startPly = V.base; // jugada (medio movimiento) desde la que empieza la variante
  const moves = h('div', { class: 'az-var-moves' });
  V.sans.forEach((san, k) => {
    const ply = startPly + k,
      white = ply % 2 === 0;
    if (white || k === 0)
      moves.append(h('span', { class: 'mn' }, `${Math.floor(ply / 2) + 1}${white ? '.' : '…'}`));
    moves.append(
      h(
        'button',
        {
          'aria-current': k + 1 === V.i ? 'true' : 'false',
          onclick: () => {
            azVarStep(k + 1 - V.i);
          },
        },
        es(san),
      ),
    );
  });
  V.evalEl = h('span', { class: 'az-var-ev mono' }, V.evTxt || '…');
  el.append(
    h('div', { class: 'az-var-top' }, h('strong', null, 'Variante'), V.evalEl),
    moves,
    h(
      'div',
      { class: 'az-var-acts' },
      h(
        'button',
        {
          class: 'btn small',
          'aria-label': 'Jugada anterior de la variante',
          onclick: () => azVarStep(-1),
        },
        icon('i-prev'),
      ),
      h(
        'button',
        {
          class: 'btn small',
          'aria-label': 'Jugada siguiente de la variante',
          disabled: V.i >= V.fens.length - 1 ? true : null,
          onclick: () => azVarStep(1),
        },
        icon('i-next'),
      ),
      h(
        'button',
        {
          class: 'btn small',
          id: 'az-var-best',
          disabled: V.best ? null : true,
          onclick: () => azVarBest(),
        },
        'Jugar la mejor',
      ),
      h(
        'button',
        { class: 'btn small primary', onclick: () => azVarExit() },
        'Volver a la partida',
      ),
    ),
  );
}

// Evalúa la variante con Stockfish. azVarTok descarta respuestas de una posición que ya dejaste.
async function azVarEval() {
  const V = AZ.var;
  if (!V) return;
  const tok = ++azVarTok,
    fen = V.fens[V.i],
    g = new Chess(fen);
  V.best = null;
  V.evTxt = '…';
  if (V.evalEl) V.evalEl.textContent = 'Stockfish piensa…';
  if (g.game_over()) {
    const txt = g.in_checkmate()
      ? g.turn() === 'w'
        ? 'Mate: ganan negras'
        : 'Mate: ganan blancas'
      : 'Tablas';
    V.evTxt = txt;
    if (V.evalEl) V.evalEl.textContent = txt;
    azEvalSet(g.in_checkmate() ? (g.turn() === 'w' ? -10000 : 10000) : 0, fen);
    return;
  }
  let ev = null;
  try {
    await engine.init();
    ev = await engine.analyze(fen, 16);
  } catch (e) {
    ev = null;
  }
  if (tok !== azVarTok || AZ.var !== V || !ev) {
    if (!ev && V.evalEl) V.evalEl.textContent = 'Sin motor';
    return;
  }
  V.best = ev.best;
  const cp = ev.cp,
    mate = Math.abs(cp) >= 9000 ? Math.max(1, Math.round((10000 - Math.abs(cp)) / 10)) : null;
  V.evTxt =
    (mate ? `M${mate}` : (cp > 0 ? '+' : '') + (cp / 100).toFixed(1)) +
    (ev.best ? ` · mejor: ${es(sanOf(fen, ev.best))}` : '');
  if (V.evalEl) V.evalEl.textContent = V.evTxt;
  const b = $('#az-var-best');
  if (b) b.disabled = !ev.best;
  azEvalSet(cp, fen);
  if (ev.best)
    azBoard.arrows([
      { from: ev.best.slice(0, 2), to: ev.best.slice(2, 4), color: 'var(--c-great)' },
    ]);
}

// Pone la barra de ventaja en un valor suelto, fuera de la partida.
function azEvalSet(cp, fen) {
  azStrips(fen);
  const el = AZ.evalEl;
  if (!el || !el.isConnected) return;
  const pct = clamp(wp(cp), 3, 97);
  el.querySelector('.fill').style.height = pct + '%';
  const mate = Math.abs(cp) >= 9000 ? Math.max(1, Math.round((10000 - Math.abs(cp)) / 10)) : null;
  el.querySelector('.lbl').textContent = mate
    ? 'M' + mate
    : (Math.abs(cp) / 100).toFixed(Math.abs(cp) >= 1000 ? 0 : 1);
  el.classList.toggle('w-ahead', cp >= 0);
}
