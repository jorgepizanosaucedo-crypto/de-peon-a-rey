/* Inicio y Vista.
   Inicio reúne lo del día: seguir donde te quedaste, el plan, el reto diario, el modo infinito, los repasos y tu progreso.
   Vista deja que cada quien acomode la pantalla cuando hay un tablero: cuánto espacio ocupa Karen, de qué lado va el
   tablero y su tamaño. Se guarda en S.settings.view y se aplica con atributos en <html> (el acomodo está en estilos/25-vista.css). */

// Inicio.
function renderHome() {
  renderChips();
  const root = $('#view-home');
  root.textContent = '';
  const name = (S.profile && S.profile.name) || '';
  root.append(h('h2', { class: 'home-hi' }, name ? `Hola, ${name}` : 'Hola'));
  const cuts = [1];
  root.append(schoolGated() ? schoolCta() : homeGo());
  const out = livesNotice();
  if (out) root.append(out);
  root.append(planCard());
  cuts.push(root.children.length);
  root.append(homeDaily(), infCard());
  root.append(h('p', { class: 'section-title' }, 'Tu entrenamiento'), homeTrain());
  cuts.push(root.children.length);
  root.append(homeProgress());
  colSplit(root, 'cols-home', cuts);
  duelMaybeIntro();
}
// el siguiente paso, en grande: tu nivel actual del mapa (y la partida contra Karen que dejaste a medias)
function homeGo() {
  const ws = worldState(),
    w = ws.find(x => x.unlocked && x.current >= 0),
    cur = S.play.cur;
  const pending = cur
    ? h(
        'button',
        { class: 'btn small', onclick: () => plStart(cur.lvl, cur.color, cur.clock, cur) },
        'Seguir tu partida contra Karen',
      )
    : null;
  if (!w)
    return h(
      'div',
      { class: 'world-banner go-card', style: { '--wc': 'var(--violet)' } },
      miniPiece('k', 'wb-piece'),
      h('div', { class: 'wb-top' }, h('span', null, 'Mapa')),
      h('h2', null, 'Mundos completos'),
      h('p', null, 'Repite niveles para conseguir las 3 estrellas.'),
      h(
        'div',
        { class: 'wb-row' },
        h('button', { class: 'btn', onclick: () => setTab('map') }, 'Ver el mapa'),
        pending,
      ),
    );
  const meta = WORLD_META[w.key],
    lv = w.lv[w.current],
    avg = Math.round(lv.reduce((a, p) => a + p.rating, 0) / lv.length / 50) * 50;
  const n = w.stars.filter(s => s > 0).length;
  return h(
    'div',
    { class: 'world-banner go-card', style: { '--wc': meta.color } },
    miniPiece(meta.piece, 'wb-piece'),
    h(
      'div',
      { class: 'wb-top' },
      h('span', null, n || w !== ws[0] ? 'Sigue donde te quedaste' : 'Empieza aquí'),
      h('span', { class: 'wb-count' }, `Nivel ${w.current + 1} de ${w.lv.length}`),
    ),
    h('h2', null, meta.name),
    h('p', null, `Cinco puzzles de unos ${avg} de dificultad.`),
    h(
      'div',
      { class: 'wb-row' },
      h(
        'button',
        { class: 'btn go', onclick: () => startLevel(w.key, w.current) },
        icon('i-play'),
        'Jugar',
      ),
      h('button', { class: 'btn', onclick: () => setTab('map') }, 'Ver el mapa'),
      pending,
    ),
    h(
      'div',
      { class: 'wb-bar', 'aria-hidden': 'true' },
      h('i', { style: { width: (100 * n) / w.lv.length + '%' } }),
    ),
  );
}

// Tarjeta del reto diario.
function homeDaily() {
  const d = todayStr(),
    rec = S.daily[d],
    n = dailyNumber(d);
  const sq = h('div', { class: 'daily-sq', 'aria-hidden': 'true' });
  for (let i = 0; i < 5; i++) sq.append(h('span', { class: rec ? resClass(rec.res[i]) : '' }));
  const pts = rec ? rec.res.reduce((a, b) => a + (b || 0), 0) : 0;
  const shareHost = h('div', { class: 'share-host' });
  return h(
    'div',
    { class: 'card daily' },
    h(
      'div',
      { class: 'dl' },
      h('div', { class: 'section-title', style: { margin: 0 } }, `Reto diario #${n}`),
      h(
        'h3',
        null,
        rec && rec.done
          ? `${pts}/5 en ${fmtClock(rec.ms || 0)}`
          : rec
            ? 'Te faltan ' + (5 - rec.res.length)
            : 'Cinco puzzles, los mismos para todos',
      ),
      sq,
    ),
    rec && rec.done
      ? h(
          'button',
          { class: 'btn small primary', onclick: () => shareResult(d, shareHost) },
          'Compartir',
        )
      : h(
          'button',
          { class: 'btn small primary', onclick: () => startDaily() },
          rec ? 'Continuar' : 'Jugar',
        ),
    h(
      'div',
      { class: 'meta' },
      rec && rec.done
        ? [
            'Siguiente reto en ',
            h('span', { id: 'daily-cd', class: 'mono', 'data-day': d }, untilMidnight()),
            dailyStreak() > 1 ? `. Racha de ${dailyStreak()} días.` : '',
          ]
        : 'No gasta vidas. Un intento por día.',
    ),
    shareHost,
  );
}
// entrenamiento personal: errores de tus partidas (se practican con la explicación de Karen) y
// puzzles fallados
function homeTrain() {
  const pendMine = S.mine.filter(m => !m.mastered),
    train = h('div', { class: 'train' });
  if (pendMine.length || S.review.length) {
    const dm = srsDueCount('m'),
      dp = srsDueCount('p');
    train.append(
      h(
        'div',
        { class: 'card' + (dm ? ' due' : '') },
        h('div', { class: 'big', style: { color: 'var(--mine)' } }, String(dm || pendMine.length)),
        h(
          'div',
          { class: 'lbl' },
          dm
            ? `errores de tus partidas para hoy (de ${pendMine.length})`
            : 'errores de tus partidas por corregir',
        ),
        h(
          'button',
          {
            class: 'btn small' + (dm ? ' brass' : ''),
            disabled: !pendMine.length,
            onclick: () => {
              AZ.view = 'mine';
              setTab('analyze');
            },
          },
          'Practicar',
        ),
      ),
      h(
        'div',
        { class: 'card' + (dp ? ' due' : '') },
        h('div', { class: 'big' }, String(dp || S.review.length)),
        h(
          'div',
          { class: 'lbl' },
          dp
            ? `puzzles para repasar hoy (de ${S.review.length})`
            : S.review.length
              ? `puzzles fallados; el próximo vuelve ${repWhen(Math.min(...S.review.map(id => srsGet('p:' + id)[1])))}`
              : 'puzzles fallados para repasar',
        ),
        h(
          'button',
          {
            class: 'btn small' + (dp ? ' brass' : ''),
            disabled: !S.review.length,
            onclick: () => startReview(),
          },
          'Repasar',
        ),
      ),
    );
  } else {
    train.append(
      h(
        'div',
        { class: 'card train-empty' },
        h('strong', null, 'Convierte tus errores en puzzles'),
        h(
          'div',
          { class: 'lbl' },
          'Analiza una de tus partidas y cada error grave aparecerá aquí para practicarlo. Repasar no gasta vidas.',
        ),
        h(
          'div',
          { class: 'row' },
          h(
            'button',
            { class: 'btn small', onclick: () => setTab('analyze') },
            'Analizar una partida',
          ),
        ),
      ),
    );
  }
  return train;
}
// tu progreso en chico; la pantalla completa se abre desde aquí
function homeProgress() {
  const R = RANKS[rankShown()],
    rp = rankProgress(),
    got = ACH.filter(a => S.ach[a[0]]).length,
    T = schTitle();
  const kpi = (v, l) => h('div', null, h('b', null, v), h('span', null, l));
  return h(
    'div',
    { class: 'card home-prog' },
    h(
      'div',
      { class: 'hp-top' },
      h('div', { class: 'piece' }, miniPiece(R.p, 'big-pc')),
      h(
        'div',
        null,
        h('div', { class: 'section-title', style: { margin: 0 } }, 'Tu progreso'),
        h('h3', null, R.name),
        h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: rp.pct + '%' } })),
      ),
    ),
    h(
      'p',
      { class: 'muted' },
      rp.next
        ? `Para ${rp.next.name} te falta: ${cJoin(rp.items.filter(x => !x.ok).map(x => x.short))}.`
        : 'Llegaste al rango más alto.',
    ),
    h(
      'div',
      { class: 'hp-kpi' },
      kpi(String(Math.round(S.rating)), 'rating táctico'),
      kpi(String(S.solved), 'puzzles'),
      kpi(`${got}/${ACH.length}`, 'logros'),
    ),
    h(
      'p',
      { class: 'hp-school' },
      miniPiece(T.piece, 'hp-pc'),
      h('span', null, 'Tu título en la Escuela: ', h('strong', null, T.name)),
    ),
    h(
      'button',
      { class: 'btn', onclick: () => setTab('progress') },
      icon('i-chart'),
      'Ver todo mi progreso',
    ),
  );
}

// Aviso de que no quedan vidas, con opciones que no las gastan.
function livesNotice() {
  if (S.lives !== 0 || hasPlus()) return null;
  return h(
    'div',
    { class: 'notice bad nl-notice', style: { marginBottom: '20px' } },
    h(
      'div',
      null,
      h('strong', null, 'Sin vidas por ahora. '),
      `Recuperas una cada 30 minutos (la siguiente en ${fmtMs(nextLifeIn())}). Mientras tanto, repasa tus errores, juega contra Karen o haz el reto diario: no gastan vidas.`,
    ),
    h('button', { class: 'btn small brass', onclick: () => noLivesModal() }, 'Opciones'),
  );
}
// índice de mundos: en teléfono es una tira arriba del mapa; en computadora, una lista que
// acompaña al bajar
// ir a un mundo: si queda lejos se salta de una vez, porque deslizar tanto marea
function mapIndex(ws) {
  const cur = ws.find(w => w.unlocked && w.current >= 0);
  requestAnimationFrame(() => {
    const l = $('.mi-list'),
      c = l && $('.mi.cur', l);
    if (c && l.scrollWidth > l.clientWidth) l.scrollLeft = c.offsetLeft - l.offsetLeft - 16;
  }); // en teléfonos, tu mundo queda a la vista
  return h(
    'nav',
    { class: 'map-idx', 'aria-label': 'Ir a un mundo' },
    h('p', { class: 'section-title' }, 'Los mundos'),
    h(
      'div',
      { class: 'mi-list' },
      ws.map(w => {
        const m = WORLD_META[w.key],
          n = w.stars.filter(s => s > 0).length;
        return h(
          'button',
          {
            type: 'button',
            class: 'mi' + (w === cur ? ' cur' : '') + (w.unlocked ? '' : ' locked'),
            style: { '--wc': m.color },
            'aria-label': `${m.name}: ${n} de ${w.lv.length} niveles`,
            onclick: () => {
              const el = $('#world-' + w.key);
              if (el) {
                const far = Math.abs(el.getBoundingClientRect().top) > innerHeight * 3;
                el.scrollIntoView({
                  block: 'start',
                  behavior: far || reduceMotion ? 'auto' : 'smooth',
                });
              }
            },
          },
          h(
            'span',
            { class: 'mi-pc', 'aria-hidden': 'true' },
            w.unlocked ? miniPiece(m.piece, 'mi-svg') : icon('i-lock'),
          ),
          h(
            'span',
            { class: 'mi-t' },
            h('strong', null, m.name),
            h(
              'span',
              { class: 'mi-bar', 'aria-hidden': 'true' },
              h('i', { style: { width: (100 * n) / w.lv.length + '%' } }),
            ),
          ),
          h('small', null, `${n}/${w.lv.length}`),
        );
      }),
    ),
  );
}

// Vista.
const VISTA = {
  karen: [
    ['full', 'Completa'],
    ['mini', 'Compacta'],
    ['off', 'Oculta'],
  ],
  board: [
    ['left', 'Izquierda'],
    ['center', 'Centro'],
    ['right', 'Derecha'],
  ],
  size: [
    ['normal', 'Normal'],
    ['big', 'Grande'],
  ],
};
const VISTA_DEF = { karen: 'full', board: 'center', size: 'normal' };

// Preferencias de pantalla, completas aunque falte alguna.
function vista() {
  const v = S.settings.view && typeof S.settings.view === 'object' ? S.settings.view : {},
    out = {};
  for (const k of Object.keys(VISTA_DEF))
    out[k] = VISTA[k].some(x => x[0] === v[k]) ? v[k] : VISTA_DEF[k];
  return out;
}

// Pasa las preferencias a <html>; el CSS hace el acomodo.
function applyVista() {
  const v = vista(),
    d = document.documentElement.dataset;
  d.vk = v.karen;
  d.vb = v.board;
  d.vs = v.size;
}

const karenHidden = () => vista().karen === 'off';

// Controles de la vista. Se usan en el menú y en Progreso.
function vistaControls(compact) {
  const seg = (k, label, cls) => {
    const row = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    const draw = () => {
      row.textContent = '';
      for (const [id, t] of VISTA[k])
        row.append(
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': vista()[k] === id ? 'true' : 'false',
              onclick: () => {
                S.settings.view = Object.assign(vista(), { [k]: id });
                save();
                applyVista();
                Sound.play('select');
                draw();
              },
            },
            t,
          ),
        );
    };
    draw();
    return h('div', { class: 'vm-row' + (cls ? ' ' + cls : '') }, h('strong', null, label), row);
  };
  return h(
    'div',
    { class: 'vm' },
    seg('karen', 'Mensajes de Karen'),
    seg('board', 'Lugar del tablero', 'vm-pc'),
    seg('size', 'Tamaño del tablero', 'vm-pc'),
    h(
      'p',
      { class: 'muted' },
      compact
        ? 'Compacta es una línea que se abre al tocarla. En la Escuela solo se quita su dibujo: ella da la lección.'
        : 'Compacta es una línea que se abre al tocarla. En la Escuela solo se quita su dibujo: ella da la lección. El lugar y el tamaño del tablero cambian en pantallas anchas.',
    ),
  );
}

function vistaBtn() {
  return h(
    'button',
    {
      class: 'icon-btn vista-btn',
      type: 'button',
      'aria-label': 'Acomodar la pantalla',
      title: 'Vista',
      'aria-haspopup': 'dialog',
      onclick: e => vistaMenu(e.currentTarget),
    },
    icon('i-view'),
  );
}

// Menú de la vista junto al botón.
function vistaMenu(btn) {
  const old = $('.vmenu');
  if (old) {
    old._off();
    return;
  }
  const m = h(
    'div',
    { class: 'qmenu vmenu', role: 'dialog', 'aria-label': 'Vista' },
    vistaControls(true),
  );
  const close = e => {
    if (!btn.isConnected || (!m.contains(e.target) && !btn.contains(e.target))) m._off();
  };
  const key = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      m._off();
      btn.focus();
    }
  }; // Escape cierra el menú, no la partida
  m._off = () => {
    m.remove();
    document.removeEventListener('pointerdown', close, true);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', place);
  };
  const place = () => {
    if (!btn.isConnected) return m._off();
    const r = btn.getBoundingClientRect();
    m.style.top = Math.min(r.bottom + 8, Math.max(8, innerHeight - m.offsetHeight - 8)) + 'px';
    m.style.left = clamp(r.right - m.offsetWidth, 12, innerWidth - m.offsetWidth - 12) + 'px';
  };
  document.body.append(m);
  place();
  setTimeout(() => {
    document.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', place);
  }, 0);
  const f = $('button', m);
  if (f) f.focus({ preventScroll: true });
}
// Karen compacta: el renglón se abre y se cierra al tocarlo
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.ls-say, .rep-note .k-say, .az-coach .k-say');
  if (b && document.documentElement.dataset.vk !== 'full' && !e.target.closest('button'))
    b.classList.toggle('open');
});
// las jugadas de la partida, junto al tablero en pantallas anchas
function drawMoves(G) {
  if (!G || !G.moves) return;
  const sans = G.g.history();
  G.moves.textContent = '';
  if (!sans.length) {
    G.moves.append(h('p', { class: 'muted' }, 'Aquí se anotan las jugadas.'));
    return;
  }
  const ol = h('ol');
  for (let i = 0; i < sans.length; i += 2)
    ol.append(
      h(
        'li',
        null,
        h('span', { class: 'n' }, String(i / 2 + 1)),
        h('span', { class: i === sans.length - 1 ? 'now' : '' }, es(sans[i])),
        h(
          'span',
          { class: i + 1 === sans.length - 1 ? 'now' : '' },
          sans[i + 1] ? es(sans[i + 1]) : '',
        ),
      ),
    );
  G.moves.append(ol);
  G.moves.scrollTop = G.moves.scrollHeight;
}
