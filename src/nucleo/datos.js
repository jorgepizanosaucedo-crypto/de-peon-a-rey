// Datos.
const DATA = JSON.parse($('#puzzle-data').textContent);
const PUZ = {}; // id -> puzzle
const WORLD_PUZ = {};
for (const key of DATA.order) {
  WORLD_PUZ[key] = DATA.worlds[key].map(r => {
    let p;
    if (r[4] === 'defense') {
      const [last, threat] = r[2].split(' ');
      p = {
        id: r[0],
        fen: r[1],
        type: 'threat',
        last,
        threat,
        moves: [last],
        ok: r[5].split(' '),
        mate: !!r[6],
        rating: r[3],
        themes: ['defense'],
        world: key,
      };
    } else
      p = {
        id: r[0],
        fen: r[1],
        moves: r[2].split(' '),
        rating: r[3],
        themes: r[4].split(' '),
        world: key,
      };
    PUZ[p.id] = p;
    return p;
  });
}
const PIECE_ES = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const THEME_ES = {
  defense: 'Ver la amenaza',
  mateIn1: 'Mate en 1',
  mateIn2: 'Mate en 2',
  mateIn3: 'Mate en 3',
  hangingPiece: 'Pieza colgada',
  fork: 'Horquilla',
  pin: 'Clavada',
  skewer: 'Enfilada',
  discoveredAttack: 'Ataque descubierto',
  backRankMate: 'Mate del pasillo',
  promotion: 'Coronación',
  advantage: 'Ganar material',
};
const WORLD_META = {
  mate1: {
    piece: 'k',
    name: 'Mate en 1',
    color: 'var(--w-mate1)',
    blurb: 'Encuentra el jaque que el rey ya no puede esquivar.',
    lesson: [
      'Revisa todos los jaques, incluso los que parecen absurdos o regalan una pieza.',
      'Hay mate cuando el rey está en jaque, no tiene casillas libres y no puedes capturar ni tapar la pieza que da jaque.',
      'Los reyes encerrados por sus propios peones son el blanco favorito.',
    ],
  },
  hanging: {
    piece: 'p',
    name: 'Piezas colgadas',
    color: 'var(--w-hanging)',
    blurb: 'Captura lo que el rival dejó sin defensa.',
    lesson: [
      'Una pieza cuelga cuando está atacada y nadie la defiende, o la defiende algo que vale más.',
      'Antes de cada jugada pregúntate: ¿qué atacó mi rival con su último movimiento?',
      'Y después: ¿qué dejo yo sin defensa con la jugada que voy a hacer?',
    ],
  },
  defense: {
    piece: 'r',
    name: 'Defensa',
    color: 'var(--w-defense)',
    blurb: '¿Qué amenaza tu rival? Encuéntralo y defiéndete a tiempo.',
    lesson: [
      'Después de cada jugada de tu rival pregúntate: ¿qué quiere hacer ahora?',
      'Mira qué ataca la pieza que se movió, y también qué quedó destapado detrás de ella.',
      'Para defenderte: mueve la pieza atacada, defiéndela, tapa la línea o captura al atacante.',
    ],
  },
  fork: {
    piece: 'n',
    name: 'Horquillas',
    color: 'var(--w-fork)',
    blurb: 'Una pieza ataca dos objetivos y el rival solo puede salvar uno.',
    lesson: [
      'El caballo es el rey de las horquillas: busca casillas desde donde toque rey y dama, o dos torres.',
      'Los jaques son la mejor horquilla: el rival está obligado a atender al rey.',
      'Peones y damas también hacen horquillas. Busca piezas sin defensa alineadas.',
    ],
  },
  mate2: {
    piece: 'q',
    name: 'Mate en 2',
    color: 'var(--w-mate2)',
    blurb: 'Fuerza primero, remata después.',
    lesson: [
      'Empieza por las jugadas forzadas: jaques, capturas y amenazas de mate.',
      'Si el primer jaque no es mate, mira qué casillas le quedan al rey y cómo quitárselas.',
      'A veces hay que sacrificar material para abrir el camino.',
    ],
  },
  pin: {
    piece: 'b',
    name: 'Clavadas y enfiladas',
    color: 'var(--w-pin)',
    blurb: 'Ataca en línea: lo de adelante no puede moverse sin perder lo de atrás.',
    lesson: [
      'Clavada: la pieza atacada no puede moverse porque detrás está el rey o algo más valioso.',
      'Enfilada: atacas una pieza valiosa y, al apartarse, queda expuesta la que estaba detrás.',
      'La señal: rey y dama en la misma línea, diagonal o columna que tus alfiles, torres o dama.',
    ],
  },
  discovered: {
    piece: 'r',
    name: 'Ataques descubiertos',
    color: 'var(--w-discovered)',
    blurb: 'Mueve una pieza y destapa el ataque de la que estaba detrás.',
    lesson: [
      'Si la pieza que mueves también amenaza algo, el rival no puede atender las dos cosas.',
      'El jaque descubierto es el más fuerte: la pieza que se mueve puede ir a donde quiera.',
      'Busca tus alfiles, torres y dama tapados por una pieza propia.',
    ],
  },
  mix: {
    piece: 'k',
    name: 'Táctica mixta',
    color: 'var(--w-mix)',
    blurb: 'Ya no te decimos el tema. Como en una partida real.',
    lesson: [
      'Haz el chequeo completo en orden: jaques, capturas y amenazas.',
      'Calcula la respuesta del rival antes de jugar. La mejor jugada suele ser forzante.',
      'Si nada funciona, busca qué pieza del rival está sin defensa.',
    ],
  },
};
const MAX_LEVELS = 20,
  POOL_MIN = 10; // hasta 20 niveles por mundo, cada uno con al menos 10 puzzles para rotar
const LEVEL_CACHE = {};
// Cada nivel es un banco de puzzles de dificultad parecida; cada intento toma 5 que no hayas visto.
function levelsOf(key) {
  if (LEVEL_CACHE[key]) return LEVEL_CACHE[key];
  const list = WORLD_PUZ[key] || [];
  let L = Math.min(MAX_LEVELS, Math.floor(list.length / POOL_MIN));
  if (!L && list.length >= 5) L = 1;
  const out = [];
  for (let i = 0; i < L; i++)
    out.push(
      list.slice(Math.floor((i * list.length) / L), Math.floor(((i + 1) * list.length) / L)),
    );
  return (LEVEL_CACHE[key] = out);
}

// Elige k puzzles del nivel: primero los que no has visto y ordenados por dificultad.
function pickPuzzles(pool, k = 5) {
  const seen = S.seen || {};
  const order = shuffle(pool).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  return order.slice(0, Math.min(k, order.length)).sort((a, b) => a.rating - b.rating);
}

// Anota que ya viste un puzzle, para que la próxima vez salgan otros.
function markSeen(p) {
  if (!p || p.personal) return;
  S.seen = S.seen || {};
  S.seenN = (S.seenN || 0) + 1;
  st.seenBefore = !!S.seen[p.id];
  S.seen[p.id] = S.seenN;
}
const WORLDS = DATA.order.filter(k => levelsOf(k).length > 0);

// Estado de los mundos: estrellas, cuál está abierto y en qué nivel vas.
function worldState() {
  // devuelve estado de cada mundo y el nivel actual
  let prevDone = !schoolGated();
  const res = [];
  const hasProgress = k => !schoolGated() && levelsOf(k).some((_, i) => S.levels[k + '-' + i]);
  WORLDS.forEach((key, wi) => {
    const lv = levelsOf(key);
    const stars = lv.map((_, i) => S.levels[key + '-' + i] || 0);
    const unlocked = prevDone || WORLDS.slice(wi).some(hasProgress);
    const done = stars.every(s => s > 0);
    let current = -1;
    if (unlocked && !done) current = stars.findIndex(s => s === 0);
    res.push({ key, lv, stars, unlocked, done, current });
    prevDone = unlocked && done;
  });
  return res;
}

function totalStars() {
  return Object.values(S.levels).reduce((a, b) => a + b, 0);
}
