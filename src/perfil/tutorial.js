// Tutorial guiado sobre el mapa.
let tour = null;

// Pasos del tutorial. Cambian según si la persona ya sabe jugar.
function tourSteps() {
  const name = (S.profile && S.profile.name) || '',
    N = MASCOT.name,
    gated = schoolGated();
  return [
    {
      sel: null,
      title: name ? `¡Hola, ${name}!` : '¡Hola!',
      text: `Soy ${N} y voy a acompañarte de peón a rey. Te enseño cómo funciona todo en menos de un minuto.`,
      mood: 'wave',
      emote: 'sparkle',
    },
    {
      sel: '.plan',
      title: 'Tu plan de hoy',
      text: 'Cada día te preparo tres o cuatro tareas cortas según lo que más te ayuda. Complétalas para mantener tu racha y cumplir tu meta de la semana.',
      mood: 'point',
      emote: 'sparkle',
    },
    {
      sel: '.daily',
      title: 'Reto diario',
      text: 'Cinco puzzles al día, los mismos para todos. No gasta vidas y al terminar puedes compartir tu resultado.',
      mood: 'point',
      emote: 'sparkle',
    },
    gated
      ? null
      : {
          sel: '.inf-card',
          title: 'Modo infinito',
          text: 'Puzzles sin fin de todos los mundos, cada vez más difíciles. Tienes tres corazones y no gasta tus vidas. ¿Hasta qué nivel llegas?',
          mood: 'happy',
          emote: 'sparkle',
        },
    {
      sel: '.map-idx',
      tab: 'map',
      title: 'El mapa',
      text: 'Aquí están los ocho mundos. Toca uno para ir directo. El mapa siempre se abre en tu nivel.',
      mood: 'point',
      emote: 'sparkle',
    },
    {
      sel: '.world-banner:not(.go-card)',
      tab: 'map',
      title: 'Mundos',
      text: 'Cada mundo entrena un tipo de táctica. Toca "Ver lección" para aprender el patrón antes de jugar.',
      mood: 'think',
      prop: 'glasses',
      emote: 'idea',
    },
    gated
      ? {
          sel: '#view-map .school-cta',
          tab: 'map',
          title: 'Primero, lo básico',
          text: 'Los mundos de táctica se abren cuando sepas mover las piezas. Para eso está mi escuela: empezamos desde cero, sin prisa.',
          mood: 'point',
          emote: 'exclaim',
        }
      : {
          sel: '.node.current',
          tab: 'map',
          title: 'Niveles',
          text: 'Cada intento son 5 puzzles. Pasas con 4 puntos y ganas 3 estrellas con 5 de 5 sin pistas. Si repites, te tocan puzzles nuevos. Cada puzzle fallado cuesta una vida, igual que salir a la mitad; se recuperan cada 30 minutos.',
          mood: 'point',
          emote: 'exclaim',
        },
    {
      sel: '.rank-chip',
      fixed: true,
      title: 'Tu rango',
      text: 'Tu pieza asciende de Peón a Rey juntando rating táctico y mundos completados. Para Rey necesitas 1500 y todos los niveles con 3 estrellas. El rango nunca baja.',
      mood: 'cheer',
      prop: 'crown',
      emote: 'sparkle',
    },
    {
      sel: '.tab[data-tab="school"]',
      fixed: true,
      title: 'Mi escuela',
      text: 'Aquí te enseño de todo: desde mover las piezas hasta aperturas, finales y planes, con prácticas contra mí. Cada bloque te da un título.',
      mood: 'happy',
      prop: 'glasses',
      emote: 'idea',
    },
    {
      sel: '.tab[data-tab="arena"]',
      fixed: true,
      title: 'Juega contra mí',
      text: 'Partidas completas contra mí en 8 niveles, con o sin reloj: puedes deshacer y pedirme pistas. También hay repertorio, visión de tablero y retos para tus amigos.',
      mood: 'cheer',
      emote: 'heart',
    },
    {
      sel: '.tab[data-tab="analyze"]',
      fixed: true,
      title: 'Analiza tus partidas',
      text: 'Trae tus partidas de Chess.com o Lichess. Stockfish revisa cada jugada y tus errores se vuelven puzzles en "Tu entrenamiento".',
      mood: 'think',
      prop: ['glasses', 'magnifier'],
    },
    {
      sel: '.home-prog',
      title: 'Tu progreso',
      text: `En Inicio ves cómo vas. Al abrirlo completo están tu rango, tus temas débiles y tu cuenta. También puedes repetir este tutorial. Tocando tu foto, arriba a la derecha, apagas la música o mis consejos y cierras sesión.`,
      mood: 'happy',
      emote: 'heart',
    },
    gated
      ? {
          sel: '.tab[data-tab="school"]',
          fixed: true,
          title: '¡Listo!',
          text: 'Vamos a tu primera lección: el tablero. Te explico todo y luego practicas. ¡Yo te echo porras!',
          mood: 'cheer',
          prop: 'partyhat',
          emote: 'sparkle',
          cta: 'Ir a la primera lección',
        }
      : {
          sel: '.go-card',
          title: '¡Listo!',
          text: 'Empieza por el primer nivel. Cada puzzle que resuelves te acerca al siguiente rango. ¡Yo te echo porras!',
          mood: 'cheer',
          prop: 'partyhat',
          emote: 'sparkle',
          cta: 'Jugar el primer nivel',
        },
  ].filter(Boolean);
}
// Mientras el tutorial está abierto la página no se mueve: ni rueda, ni dedo, ni teclado.
let scrollLock = null;

// Congela el desplazamiento durante el tutorial.
function lockScroll(on) {
  const de = document.documentElement;
  if (on && !scrollLock) {
    const stop = e => {
      e.preventDefault();
    };
    const keys = e => {
      const t = e.target,
        isBtn = t && t.closest && t.closest('button');
      if (
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key) ||
        (e.key === ' ' && !isBtn)
      )
        e.preventDefault();
    };
    // Solo el <html>: si también se bloquea <body>, éste se vuelve el contenedor de la barra "sticky"
    // de arriba y la barra se va con el contenido (por eso el tutorial no encontraba el chip
    // de rango).
    scrollLock = { stop, keys, de: de.style.overflow, ob: de.style.overscrollBehavior };
    de.style.overflow = 'hidden';
    de.style.overscrollBehavior = 'none';
    window.addEventListener('wheel', stop, { passive: false });
    window.addEventListener('touchmove', stop, { passive: false });
    window.addEventListener('keydown', keys, { passive: false });
  } else if (!on && scrollLock) {
    de.style.overflow = scrollLock.de;
    de.style.overscrollBehavior = scrollLock.ob;
    window.removeEventListener('wheel', scrollLock.stop);
    window.removeEventListener('touchmove', scrollLock.stop);
    window.removeEventListener('keydown', scrollLock.keys);
    scrollLock = null;
  }
}

// Empieza el tutorial.
function startTour() {
  if (tour) finishTour(false, true);
  if (document.body.classList.contains('gated')) return;
  if (session) {
    session = null;
    S.run = null;
    Mascot.clearNote(true);
    if (board) {
      board.setInteractive(false);
      board.setPick(null);
    }
  }
  setTab('home');
  window.scrollTo(0, 0);
  Mascot.hide(true);
  const ov = h('div', {
    class: 'tour',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Tutorial',
  });
  const hole = h('div', { class: 'tour-hole none' }),
    bub = h('div', { class: 'tour-bubble speech first', 'aria-live': 'polite' });
  ov.append(hole);
  document.body.append(ov, bub);
  lockScroll(true);
  tour = { i: 0, steps: tourSteps(), ov, hole, bub };
  // la mascota sube desde abajo de la pantalla y saluda
  Mascot.layout('tour');
  Mascot.el.classList.add('in-tour');
  Mascot.pose({ mood: 'idle' });
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      Mascot.show();
      setTimeout(() => {
        if (tour && tour.i === 0) Mascot.pose(tour.steps[0]);
      }, 520);
    }),
  );
  tour.onKey = e => {
    if (!tour) return;
    if (e.key === 'Escape') finishTour(false);
    else if (e.key === 'ArrowRight') {
      e.preventDefault();
      tourNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      tourGo(tour.i - 1);
    }
  };
  tour.onResize = () => {
    Mascot.layout('tour');
    placeTour();
  };
  document.addEventListener('keydown', tour.onKey);
  window.addEventListener('resize', tour.onResize);
  tourGo(0);
}

// Va a un paso: cambia de pestaña si hace falta y busca lo que señala.
function tourGo(i) {
  if (!tour) return;
  tour.i = clamp(i, 0, tour.steps.length - 1);
  const st0 = tour.steps[tour.i];
  if (!st0.fixed && currentTab !== (st0.tab || 'home')) setTab(st0.tab || 'home');
  const el = st0.sel ? $(st0.sel) : null;
  // lo señalado queda en la parte de arriba; abajo están la mascota y su globo
  if (el && !st0.fixed) {
    const r = el.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top - Math.max(76, innerHeight * 0.14));
  }
  renderTourBubble();
  if (tour.i > 0 || Mascot.shown)
    Mascot.pose(Object.assign({ at: st0.sel ? $(st0.sel) : null }, st0));
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      placeTour();
      // pantallas bajitas: si el globo alcanza lo señalado, se sube un poco la página
      if (!tour || !el || st0.fixed) return;
      const r = el.getBoundingClientRect(),
        b = tour.bub.getBoundingClientRect(),
        over = r.bottom + 10 - b.top;
      if (over > 0) {
        const room = Math.max(0, r.top - 58);
        if (room > 0) {
          window.scrollTo(0, window.scrollY + Math.min(over, room));
          placeTour();
        }
      }
    }),
  );
  if (tour.i > 0) Sound.play('hint');
}

// Globo de Karen en el tutorial.
function renderTourBubble() {
  const { i, steps, bub } = tour,
    st0 = steps[i],
    last = i === steps.length - 1;
  const p = h('p');
  bub.textContent = '';
  if (i > 0) bub.classList.remove('first');
  bub.append(
    h(
      'div',
      { class: 'tour-top' },
      h('span', { class: 'm-name' }, MASCOT.name),
      h(
        'div',
        { class: 'tour-dots', 'aria-hidden': 'true' },
        steps.map((_, k) => h('i', { class: k === i ? 'on' : '' })),
      ),
    ),
    h('h3', null, st0.title),
    p,
    h(
      'div',
      { class: 'tour-actions' },
      last
        ? h('span')
        : h('button', { class: 'linkbtn', onclick: () => finishTour(false) }, 'Saltar'),
      h(
        'div',
        { class: 'row', style: { gap: '8px' } },
        i > 0 ? h('button', { class: 'btn small', onclick: () => tourGo(i - 1) }, 'Atrás') : null,
        h(
          'button',
          { class: 'btn small primary', id: 'tour-next', onclick: tourNext },
          last ? st0.cta || 'Empezar' : i === 0 ? 'Empezar' : 'Siguiente',
        ),
      ),
    ),
  );
  p.addEventListener('click', () => Mascot.finishType());
  setTimeout(
    () => {
      if (tour && tour.bub === bub && bub.contains(p)) Mascot.type(p, st0.text);
    },
    i === 0 ? 650 : 0,
  );
  setTimeout(() => {
    const b = $('#tour-next');
    if (b) b.focus({ preventScroll: true });
  }, 30);
}

// Acomoda el globo y el marco junto a lo señalado, sin salirse de la pantalla.
function placeTour() {
  if (!tour) return;
  const st0 = tour.steps[tour.i],
    el = st0.sel ? $(st0.sel) : null,
    { hole, bub } = tour,
    pad = 6;
  const g = Mascot.geo || Mascot.layout('tour');
  Object.assign(bub.style, {
    left: g.left + 'px',
    bottom: g.bottom + 'px',
    width: Math.min(360, g.maxW) + 'px',
  });
  bub.classList.toggle('above', g.above);
  // pantallas chicas: si el globo alcanza lo señalado, baja (sin salirse de la pantalla)
  if (el && !g.above) {
    const r = el.getBoundingClientRect(),
      b = bub.getBoundingClientRect(),
      over = r.bottom + 10 - b.top;
    if (over > 0 && r.top < b.top) bub.style.bottom = Math.max(8, g.bottom - over) + 'px';
  }
  if (!el) {
    hole.classList.add('none');
    Object.assign(hole.style, {
      left: innerWidth / 2 + 'px',
      top: innerHeight / 2 + 'px',
      width: '0px',
      height: '0px',
    });
    return;
  }
  hole.classList.remove('none');
  const r = el.getBoundingClientRect();
  // el recuadro no se sale de la pantalla (las pestañas de abajo quedan pegadas al borde)
  const top = Math.max(2, r.top - pad),
    bottom = Math.min(innerHeight - 2, r.bottom + pad),
    left = Math.max(2, r.left - pad),
    right = Math.min(innerWidth - 2, r.right + pad);
  Object.assign(hole.style, {
    left: left + 'px',
    top: top + 'px',
    width: right - left + 'px',
    height: bottom - top + 'px',
  });
}

function tourNext() {
  if (!tour) return;
  if (tour.i >= tour.steps.length - 1) finishTour(true);
  else tourGo(tour.i + 1);
}

// Termina el tutorial, completo o saltado.
function finishTour(play, silent) {
  if (!tour) return;
  document.removeEventListener('keydown', tour.onKey);
  window.removeEventListener('resize', tour.onResize);
  tour.ov.remove();
  tour.bub.remove();
  tour = null;
  lockScroll(false);
  Mascot.hide(!!silent);
  if (Mascot.el) Mascot.el.classList.remove('in-tour');
  if (S.profile && !S.profile.tutorialDone) {
    S.profile.tutorialDone = true;
    save();
  }
  if (silent) return;
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  if (play) {
    if (schoolGated()) {
      const r = schRecommended();
      if (r) schOpen(r.l.id);
      return;
    }
    const w = worldState().find(x => x.unlocked && x.current >= 0);
    if (w) startLevel(w.key, w.current);
  }
}
