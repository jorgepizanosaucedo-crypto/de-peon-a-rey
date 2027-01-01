'use strict';
/* Contenido de la Escuela de Karen y diálogos de Karen.
   Este archivo es solo datos. Las jugadas van en notación inglesa (la que entiende chess.js);
   los textos para la persona van en notación española (R rey, D dama, T torre, A alfil, C caballo).

   Pasos de una lección:
     say    Karen explica. Puede ser un texto o una lista (un globo por texto). fen/from: posición; play: jugadas
            que se animan antes de hablar; marks: casillas resaltadas; arrows: flechas 'e2e4'.
     tap    hay que tocar una casilla.
     stars  recoger estrellas (goal) o capturar todas las piezas negras (eat) moviendo tus piezas; el rival no mueve.
     move   encontrar la jugada: ans = jugadas aceptadas; reply = respuesta de Karen.
     line   jugar una apertura: tú haces las jugadas de tu color (side), Karen las del otro; notes por jugada.
     quiz   pregunta con opciones.
     play   práctica contra Karen: goal = mate | promote | hold | opening | principles | game.
     recap  resumen final. */
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const COL = f => [1, 2, 3, 4, 5, 6, 7, 8].map(r => f + r);
const ROW = r => [...'abcdefgh'].map(f => f + r);

const SCHOOL = {
  start: { name: 'Aprendiz', piece: 'p' },
  final: {
    name: 'Rey de la teoría',
    piece: 'k',
    lines: [
      '¡Terminaste toda la Escuela! Ya no eres aprendiz: eres el Rey de la teoría. Me siento muy orgullosa.',
      'Ahora a usarlo en tus partidas. Y cuando quieras repasar, aquí sigo.',
    ],
  },
  blocks: [
    // LO BÁSICO
    {
      id: 'piezas',
      kind: 'basic',
      name: 'El tablero y las piezas',
      blurb: 'Cómo es el tablero y cómo se mueve cada pieza.',
      title: 'Peón curioso',
      piece: 'p',
      titleLines: [
        '¡Ya conoces todas las piezas! Te ganaste tu primer título: Peón curioso.',
        'Los peones curiosos llegan lejos. Literalmente: si llegan al final, se coronan.',
      ],
      lessons: [
        {
          id: 'tablero',
          name: 'El tablero',
          piece: 'p',
          steps: [
            {
              say: [
                '¡Hola! Te doy la bienvenida a mi escuela. Aquí aprendes ajedrez desde cero: yo te explico y tú practicas.',
                'Empecemos por el campo de batalla: el tablero.',
              ],
              fen: '8/8/8/8/8/8/8/8 w - - 0 1',
              mood: 'wave',
              emote: 'sparkle',
            },
            {
              say: 'Tiene 64 casillas, 8 por lado, alternando claras y oscuras. Siempre se acomoda con una casilla clara en la esquina de abajo a la derecha.',
              marks: ['h1'],
              mood: 'point',
            },
            {
              say: 'Las líneas que van de abajo hacia arriba se llaman columnas. Cada una tiene una letra, de la a a la h.',
              marks: COL('e'),
            },
            {
              say: 'Las líneas que van de lado a lado se llaman filas, y tienen números del 1 al 8. Las blancas empiezan abajo.',
              marks: ROW(4),
            },
            {
              say: 'Cada casilla se nombra con su letra y su número. Esta es e4: columna e, fila 4.',
              marks: ['e4'],
              mood: 'think',
              emote: 'idea',
            },
            { tap: 'd5', say: 'Tu turno: toca la casilla d5.' },
            { tap: 'g2', say: 'Ahora toca la casilla g2.' },
            { tap: 'a8', say: 'Y la última: la esquina a8.' },
            {
              say: 'Las diagonales son líneas inclinadas de casillas del mismo color. Algunas piezas viajan por ellas.',
              marks: ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8'],
            },
            {
              say: [
                'Así se acomodan las piezas al empezar. Las blancas siempre mueven primero.',
                'Atrás van las piezas: torres en las esquinas, luego caballos, luego alfiles. En medio, la dama y el rey.',
                'Y adelante, una fila completa de peones.',
              ],
              fen: START,
              mood: 'point',
            },
            {
              say: 'Un truco para no equivocarte: la dama empieza en la casilla de su color. La blanca en casilla clara, la negra en casilla oscura.',
              fen: START,
              marks: ['d1', 'd8'],
              emote: 'idea',
            },
            {
              quiz: '¿En qué casilla empieza el rey blanco?',
              fen: START,
              opts: ['d1', 'e1', 'f1'],
              ans: 1,
              why: 'El rey blanco empieza en e1, junto a su dama.',
            },
            {
              recap: [
                'El tablero tiene 64 casillas y va con la casilla clara abajo a la derecha.',
                'Columnas con letras (a a h), filas con números (1 a 8).',
                'Cada casilla se llama por su letra y su número, como e4.',
              ],
            },
          ],
        },
        {
          id: 'torre',
          name: 'La torre',
          piece: 'r',
          steps: [
            {
              say: [
                'Esta es la torre. Se mueve en línea recta: hacia adelante, hacia atrás y hacia los lados.',
                'Puede avanzar todas las casillas que quiera, mientras el camino esté libre.',
              ],
              fen: '8/8/8/8/3R4/8/8/8 w - - 0 1',
              arrows: ['d4d8', 'd4d1', 'd4a4', 'd4h4'],
            },
            {
              stars: 'R7/8/8/8/8/8/8/8 w - - 0 1',
              goal: ['a1', 'h1', 'h8'],
              say: 'Recoge las estrellas con la torre. Puedes arrastrarla, o tocarla y luego tocar a dónde va.',
            },
            {
              say: 'La torre no salta. Si una pieza tuya está en el camino, hay que darle la vuelta.',
              fen: '8/8/8/8/8/8/R2P4/8 w - - 0 1',
              marks: ['d2'],
            },
            {
              stars: '8/8/8/8/8/8/R2P4/8 w - - 0 1',
              goal: ['h2', 'h8'],
              say: 'Llega a las estrellas sin brincar a tu peón.',
            },
            {
              say: 'Para capturar, la torre se pone en la casilla de la pieza enemiga y la saca del tablero.',
              fen: '8/3p4/8/8/3R4/8/8/8 w - - 0 1',
              arrows: ['d4d7'],
            },
            {
              stars: '8/1p4p1/8/8/1R4p1/8/8/8 w - - 0 1',
              eat: true,
              say: 'Captura todos los peones negros con la torre.',
            },
            {
              quiz: '¿Puede la torre llegar a h8 en una sola jugada?',
              fen: '8/8/8/8/3R4/8/8/8 w - - 0 1',
              marks: ['h8'],
              opts: ['Sí', 'No, necesita dos jugadas'],
              ans: 1,
              why: 'h8 no está ni en su columna ni en su fila. Primero va a d8 o a h4, y luego a h8.',
            },
            {
              recap: [
                'La torre se mueve en línea recta, todas las casillas que quiera.',
                'No salta piezas.',
                'Captura poniéndose en la casilla del enemigo. Vale 5 puntos.',
              ],
            },
          ],
        },
        {
          id: 'alfil',
          name: 'El alfil',
          piece: 'b',
          steps: [
            {
              say: 'El alfil se mueve en diagonal, todas las casillas que quiera. Tampoco salta piezas.',
              fen: '8/8/8/8/3B4/8/8/8 w - - 0 1',
              arrows: ['d4a7', 'd4h8', 'd4a1', 'd4g1'],
            },
            {
              say: [
                'Como siempre va en diagonal, nunca cambia de color. Este alfil vive en casillas oscuras para siempre.',
                'Por eso cada bando tiene dos: uno de casillas claras y otro de casillas oscuras.',
              ],
              fen: START,
              marks: ['c1', 'f1'],
              mood: 'think',
              emote: 'idea',
            },
            {
              stars: '8/8/8/8/8/8/8/2B5 w - - 0 1',
              goal: ['h6', 'f8', 'a3'],
              say: 'Recoge las estrellas con el alfil.',
            },
            {
              quiz: 'Este alfil está en c1. ¿Podrá llegar algún día a la casilla e4?',
              fen: '8/8/8/8/8/8/8/2B5 w - - 0 1',
              marks: ['e4'],
              opts: ['Sí', 'No, e4 es de otro color'],
              ans: 1,
              why: 'c1 es oscura y e4 es clara. Un alfil nunca cambia de color.',
            },
            {
              stars: '8/1p6/p7/8/4p3/8/6B1/8 w - - 0 1',
              eat: true,
              say: 'Ahora captura los tres peones.',
            },
            {
              recap: [
                'El alfil se mueve en diagonal, todas las casillas que quiera.',
                'Nunca cambia de color de casilla.',
                'Vale 3 puntos, como el caballo.',
              ],
            },
          ],
        },
        {
          id: 'dama',
          name: 'La dama',
          piece: 'q',
          steps: [
            {
              say: [
                'La dama es la pieza más poderosa: se mueve como torre y como alfil juntos.',
                'En línea recta y en diagonal, todas las casillas que quiera.',
              ],
              fen: '8/8/8/8/3Q4/8/8/8 w - - 0 1',
              arrows: ['d4d8', 'd4h8', 'd4h4', 'd4g1', 'd4d1', 'd4a1', 'd4a4', 'd4a7'],
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              stars: 'Q7/8/8/8/8/8/8/8 w - - 0 1',
              goal: ['h1', 'h8', 'a1'],
              say: 'Recoge las estrellas con la dama. ¡Se puede en tres jugadas!',
            },
            {
              stars: '4p3/8/8/7p/p7/8/8/3Q4 w - - 0 1',
              eat: true,
              say: 'Captura los tres peones con la dama.',
            },
            {
              quiz: 'En un tablero vacío y desde d4, ¿a cuántas casillas puede ir la dama?',
              fen: '8/8/8/8/3Q4/8/8/8 w - - 0 1',
              opts: ['14', '27', '8'],
              ans: 1,
              why: '14 como torre más 13 como alfil: 27. ¡Por eso vale tanto!',
            },
            {
              say: 'La dama vale 9 puntos. No la pongas donde la puedan capturar: perderla casi siempre es perder la partida.',
              mood: 'worry',
              emote: 'sweat',
            },
            {
              recap: [
                'La dama se mueve como torre y alfil juntos.',
                'Es la pieza más fuerte: vale 9.',
                'Cuídala: no la pongas donde la puedan capturar.',
              ],
            },
          ],
        },
        {
          id: 'rey',
          name: 'El rey',
          piece: 'k',
          steps: [
            {
              say: [
                'El rey es la pieza más importante. Si lo atrapan, pierdes la partida.',
                'Se mueve una sola casilla, en cualquier dirección.',
              ],
              fen: '8/8/8/8/3K4/8/8/8 w - - 0 1',
              marks: ['c3', 'c4', 'c5', 'd3', 'd5', 'e3', 'e4', 'e5'],
            },
            {
              stars: '8/8/8/8/8/8/8/4K3 w - - 0 1',
              goal: ['e3', 'g4', 'f6'],
              say: 'Lleva al rey por las estrellas, paso a paso.',
            },
            {
              say: 'Regla de oro: el rey nunca puede ir a una casilla atacada por una pieza enemiga. Eso lo verás en la lección del jaque.',
              mood: 'point',
              emote: 'exclaim',
            },
            {
              stars: '8/8/6p1/2p5/8/3K4/8/8 w - - 0 1',
              eat: true,
              say: 'El rey también captura. Atrapa a los dos peones.',
            },
            {
              say: 'En la apertura el rey se esconde, pero en el final de la partida se vuelve un luchador valiente.',
              mood: 'happy',
            },
            {
              recap: [
                'El rey se mueve una casilla en cualquier dirección.',
                'Nunca puede ir a una casilla atacada.',
                'Si lo atrapan, se acaba la partida.',
              ],
            },
          ],
        },
        {
          id: 'caballo',
          name: 'El caballo',
          piece: 'n',
          steps: [
            {
              say: 'El caballo se mueve en forma de L: dos casillas en una dirección y una hacia un lado.',
              fen: '8/8/8/8/3N4/8/8/8 w - - 0 1',
              arrows: ['d4c6', 'd4e6', 'd4f5', 'd4f3', 'd4e2', 'd4c2', 'd4b3', 'd4b5'],
            },
            {
              say: '¡Y es la única pieza que salta! No le importa si hay piezas en medio.',
              fen: '8/8/8/2PPP3/2PNP3/2PPP3/8/8 w - - 0 1',
              arrows: ['d4e6', 'd4b3'],
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              say: 'Un truco: el caballo siempre cae en una casilla de color distinto al que salió.',
              fen: '8/8/8/8/3N4/8/8/8 w - - 0 1',
              marks: ['d4', 'c6', 'e6', 'f5', 'f3', 'e2', 'c2', 'b3', 'b5'],
              emote: 'idea',
            },
            {
              stars: '8/8/8/8/8/8/8/1N6 w - - 0 1',
              goal: ['c3', 'e4', 'f6'],
              say: 'Salta por las estrellas.',
            },
            {
              stars: '8/8/8/8/8/8/8/6N1 w - - 0 1',
              goal: ['h3', 'g5', 'e6', 'c7'],
              say: 'Otra ruta, un poco más larga.',
            },
            {
              quiz: 'Un caballo en la esquina (a1), ¿a cuántas casillas puede saltar?',
              fen: '8/8/8/8/8/8/8/N7 w - - 0 1',
              opts: ['2', '4', '8'],
              ans: 0,
              why: 'Solo a b3 y c2. En las orillas el caballo pierde fuerza: mejor ponerlo hacia el centro.',
            },
            { stars: '8/8/4p3/8/3N4/1p6/8/8 w - - 0 1', eat: true, say: 'Captura los dos peones.' },
            {
              recap: [
                'El caballo se mueve en L y salta piezas.',
                'Siempre cambia de color de casilla.',
                'Vale 3 puntos y es más fuerte en el centro.',
              ],
            },
          ],
        },
        {
          id: 'peon',
          name: 'El peón',
          piece: 'p',
          steps: [
            {
              say: [
                'El peón avanza solo hacia adelante, una casilla.',
                'Pero en su primera jugada puede avanzar dos, si quiere.',
              ],
              fen: '8/8/8/8/8/8/4P3/8 w - - 0 1',
              arrows: ['e2e3', 'e2e4'],
            },
            {
              say: 'Nunca retrocede. Y si tiene una pieza justo enfrente, se queda bloqueado.',
              fen: '8/8/8/4p3/4P3/8/8/8 w - - 0 1',
              mood: 'worry',
            },
            {
              say: 'Lo curioso: el peón no captura hacia adelante, sino en diagonal, una casilla.',
              fen: '8/8/8/3p1p2/4P3/8/8/8 w - - 0 1',
              arrows: ['e4d5', 'e4f5'],
              emote: 'idea',
            },
            { move: '8/8/8/3p4/4P3/8/8/8 w - - 0 1', ans: ['exd5'], say: 'Captura el peón negro.' },
            {
              quiz: 'El peón blanco de e4, ¿puede avanzar?',
              fen: '8/8/8/4p3/4P3/8/8/8 w - - 0 1',
              opts: ['Sí, a e5', 'No, está bloqueado'],
              ans: 1,
              why: 'Hay un peón negro justo enfrente. El peón no captura hacia adelante.',
            },
            {
              stars: '8/8/5p2/4p3/8/8/3P4/8 w - - 0 1',
              eat: true,
              say: 'Avanza y captura los dos peones negros.',
            },
            {
              say: 'Y su gran sueño: si un peón llega a la última fila, se convierte en otra pieza. Eso lo verás en la lección de coronación.',
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              recap: [
                'El peón avanza una casilla (dos en su primera jugada).',
                'Captura en diagonal, nunca hacia adelante.',
                'No retrocede. Vale 1 punto, pero puede coronar.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'reglas',
      kind: 'basic',
      name: 'Las reglas del juego',
      blurb: 'Jaque, jaque mate, ahogado y las jugadas especiales.',
      title: 'Peón coronado',
      piece: 'q',
      titleLines: [
        '¡Ya sabes todas las reglas! Ahora eres Peón coronado.',
        'Ya puedes jugar una partida de verdad. Bueno… casi: falta aprender a dar mate.',
      ],
      lessons: [
        {
          id: 'jaque',
          name: 'El jaque',
          piece: 'k',
          steps: [
            {
              say: [
                'Cuando una pieza ataca al rey, se dice que el rey está en jaque.',
                'Estar en jaque es una emergencia: hay que salir de él en la siguiente jugada, sí o sí.',
              ],
              fen: 'k3r3/8/8/8/8/8/8/4K3 w - - 0 1',
              arrows: [{ a: 'e8e1', c: 'bad' }],
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              say: 'Hay tres formas de salir del jaque: mover el rey, tapar el ataque con otra pieza o capturar a la pieza que da jaque.',
              mood: 'point',
            },
            {
              move: 'k3r3/8/8/8/8/8/8/4K3 w - - 0 1',
              ans: ['Kd1', 'Kd2', 'Kf1', 'Kf2'],
              say: 'La torre negra te da jaque. Mueve el rey a una casilla segura.',
            },
            {
              move: 'k3r3/8/8/8/8/8/8/4KB2 w - - 0 1',
              ans: ['Be2'],
              say: 'Ahora tapa el jaque con tu alfil.',
              no: 'Pon el alfil entre la torre y tu rey, en la columna e. Ahí lo protege tu rey.',
            },
            {
              move: 'k7/8/8/8/8/2N5/4r3/4K3 w - - 0 1',
              ans: ['Nxe2', 'Kxe2'],
              say: 'La torre se acercó demasiado. ¡Captúrala!',
            },
            {
              quiz: '¿Está el rey blanco en jaque?',
              fen: 'k7/8/8/8/1b6/8/8/4K3 w - - 0 1',
              opts: ['Sí', 'No'],
              ans: 0,
              why: 'El alfil de b4 ataca e1 por la diagonal b4-c3-d2-e1.',
            },
            {
              say: 'Ojo: nunca puedes hacer una jugada que deje a tu propio rey en jaque. El juego no te deja.',
              mood: 'think',
            },
            {
              recap: [
                'Jaque es cuando atacan a tu rey.',
                'Para salir: mueve el rey, tapa o captura al atacante.',
                'Nunca puedes dejar a tu rey en jaque.',
              ],
            },
          ],
        },
        {
          id: 'mate',
          name: 'Jaque mate',
          piece: 'q',
          steps: [
            {
              say: [
                'Jaque mate es cuando el rey está en jaque y no tiene ninguna forma de salir.',
                'Ese es el objetivo del ajedrez: ¡quien da jaque mate gana!',
              ],
              fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              say: 'Mira: la torre da jaque, el rey no puede moverse porque sus propios peones le tapan la salida, y nadie puede tapar ni capturar. ¡Mate!',
              fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
              anim: 'Ra8#',
            },
            {
              move: '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1',
              ans: ['Rd8#'],
              mate: true,
              say: 'Tu turno: da jaque mate con la torre.',
            },
            {
              move: 'k7/8/1K6/8/8/8/8/3Q4 w - - 0 1',
              ans: ['Qd8#'],
              mate: true,
              say: 'Da mate con la dama. Tu rey vigila las casillas de escape.',
            },
            {
              move: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
              ans: ['Rh8#'],
              mate: true,
              say: 'Y ahora con la torre, con ayuda de tu rey.',
            },
            {
              quiz: 'Juegan negras. ¿Es jaque mate?',
              fen: 'R5k1/5pp1/7p/8/8/8/8/6K1 b - - 0 1',
              opts: ['Sí', 'No, el rey escapa'],
              ans: 1,
              why: 'Como el peón de h está en h6, el rey puede ir a h7. A eso se le llama «hacer luft»: darle aire al rey.',
            },
            {
              recap: [
                'Jaque mate: jaque sin escapatoria. Gana quien lo da.',
                'Los reyes encerrados por sus propios peones son blanco fácil.',
                'Un peón avanzado frente al rey le da una salida.',
              ],
            },
          ],
        },
        {
          id: 'ahogado',
          name: 'El ahogado',
          piece: 'k',
          steps: [
            {
              say: [
                'Cuidado con esta trampa: si al rival le toca mover, no está en jaque y no tiene ninguna jugada legal, es ahogado.',
                'Y el ahogado es tablas, o sea, empate. ¡Aunque tengas muchísima ventaja!',
              ],
              fen: 'k7/2Q5/8/8/8/8/8/K7 b - - 0 1',
              marks: ['a7', 'b7', 'b8'],
              mood: 'worry',
              emote: 'sweat',
            },
            {
              quiz: 'Juegan negras. ¿Qué pasa?',
              fen: 'k7/2Q5/8/8/8/8/8/K7 b - - 0 1',
              opts: [
                'Ganan blancas por jaque mate',
                'Es ahogado: tablas',
                'Las negras mueven su rey',
              ],
              ans: 1,
              why: 'El rey negro no está en jaque, pero a7, b7 y b8 están atacadas. No tiene jugadas: ahogado.',
            },
            {
              move: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',
              ans: ['Qc8#'],
              say: 'Aquí una jugada da mate y otra ahoga. Encuentra el mate.',
              no: 'Busca un jaque por la fila de arriba.',
            },
            {
              say: 'Consejo: cuando el rey enemigo tenga pocas casillas, revisa siempre si le dejas al menos una jugada… hasta el golpe final.',
              emote: 'idea',
            },
            {
              recap: [
                'Ahogado: no hay jaque y no hay jugadas legales.',
                'El ahogado es tablas.',
                'Con mucha ventaja, revisa que el rival tenga jugadas antes de dar mate.',
              ],
            },
          ],
        },
        {
          id: 'enroque',
          name: 'El enroque',
          piece: 'r',
          steps: [
            {
              say: [
                'El enroque es una jugada especial para poner a salvo al rey y sacar a la torre al mismo tiempo.',
                'El rey se mueve dos casillas hacia una torre, y la torre salta al otro lado del rey.',
              ],
              fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
              arrows: ['e1g1', 'h1f1'],
            },
            {
              say: 'Hay dos: el enroque corto, hacia el lado del rey (se escribe O-O), y el enroque largo, hacia el lado de la dama (O-O-O).',
              fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
              arrows: ['e1c1', 'a1d1'],
            },
            {
              say: 'Para enrocar: ni el rey ni esa torre se han movido, no hay piezas en medio, y el rey no está en jaque ni pasa por una casilla atacada.',
              mood: 'think',
              emote: 'idea',
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
              ans: ['O-O'],
              say: 'Enroca corto: arrastra tu rey dos casillas hacia la derecha.',
            },
            {
              quiz: '¿Puede enrocar el blanco?',
              fen: 'r3k2r/8/8/8/1b6/8/8/R3K2R w KQkq - 0 1',
              opts: ['Sí, corto', 'Sí, largo', 'No: está en jaque'],
              ans: 2,
              why: 'El alfil de b4 da jaque. Estando en jaque no se puede enrocar.',
            },
            {
              quiz: 'Y aquí, ¿cuál enroque puede hacer el blanco?',
              fen: 'r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1',
              opts: ['Solo el corto', 'Solo el largo', 'Ninguno'],
              ans: 1,
              why: 'El alfil de c4 ataca f1. El rey pasaría por ahí en el enroque corto, así que solo puede enrocar largo.',
            },
            {
              recap: [
                'El enroque pone a salvo al rey y activa la torre.',
                'El rey va dos casillas hacia la torre, y la torre salta al otro lado.',
                'No se puede si el rey está en jaque o pasa por una casilla atacada.',
              ],
            },
          ],
        },
        {
          id: 'alpaso',
          name: 'Captura al paso',
          piece: 'p',
          steps: [
            {
              say: 'La captura al paso es la regla más rara del ajedrez. Mira lo que hace el peón negro:',
              fen: '7k/3p4/8/4P3/8/8/8/K7 b - - 0 1',
              mood: 'think',
            },
            {
              say: 'Avanzó dos casillas y quedó junto a tu peón. Puedes capturarlo como si solo hubiera avanzado una: tu peón va a d6 y el negro desaparece.',
              fen: '7k/3p4/8/4P3/8/8/8/K7 b - - 0 1',
              anim: 'd5',
              arrows: ['e5d6'],
              mood: 'surprise',
              emote: 'exclaim',
            },
            { move: '7k/8/8/3pP3/8/8/8/K7 w - d6 0 2', ans: ['exd6'], say: 'Captúralo al paso.' },
            {
              quiz: '¿Cuándo se puede capturar al paso?',
              opts: [
                'En cualquier momento',
                'Solo justo después de que el peón rival avance dos casillas y quede a tu lado',
                'Solo con la dama',
              ],
              ans: 1,
              why: 'Si esperas una jugada, pierdes el derecho.',
            },
            {
              recap: [
                'Si un peón rival avanza dos casillas y queda junto al tuyo, puedes capturarlo al paso.',
                'Tu peón va a la casilla que el otro saltó.',
                'Solo en la jugada inmediata.',
              ],
            },
          ],
        },
        {
          id: 'coronar',
          name: 'La coronación',
          piece: 'q',
          steps: [
            {
              say: [
                'Cuando un peón llega a la última fila, se corona: se convierte en dama, torre, alfil o caballo.',
                'Casi siempre se elige dama, porque es la más fuerte.',
              ],
              fen: 'k7/4P3/8/8/8/8/8/K7 w - - 0 1',
              arrows: ['e7e8'],
              mood: 'cheer',
              prop: 'crown',
            },
            {
              move: 'k7/4P3/8/8/8/8/8/K7 w - - 0 1',
              ans: ['e8=Q+'],
              say: 'Avanza el peón y corónalo en dama.',
            },
            {
              quiz: '¿Puede haber dos damas blancas en el tablero?',
              opts: ['Sí, si un peón corona', 'No, nunca'],
              ans: 0,
              why: 'Puedes tener varias damas. ¡Hasta nueve, en teoría!',
            },
            {
              say: 'Por eso los peones que nadie puede frenar son peligrosísimos. Cuídalos… y frena los del rival.',
              emote: 'idea',
            },
            {
              recap: [
                'Un peón que llega al final se corona.',
                'Casi siempre en dama.',
                'Un peón libre puede decidir la partida.',
              ],
            },
          ],
        },
        {
          id: 'tablas',
          name: 'Tablas y valor de las piezas',
          piece: 'n',
          steps: [
            {
              say: [
                'Una partida también puede terminar en tablas: empate.',
                'Pasa por ahogado, por acuerdo, si se repite la misma posición tres veces, si en 50 jugadas nadie captura ni mueve un peón, o si no queda material para dar mate.',
              ],
              fen: 'k7/8/8/8/8/8/8/K7 w - - 0 1',
              mood: 'think',
            },
            {
              quiz: '¿Se puede dar mate con rey y caballo contra rey solo?',
              fen: 'k7/8/8/8/8/8/8/KN6 w - - 0 1',
              opts: ['Sí', 'No, es tablas'],
              ans: 1,
              why: 'Con un solo caballo (o un solo alfil) no se puede dar mate.',
            },
            {
              say: [
                'Para saber qué cambios te convienen, cada pieza tiene un valor aproximado.',
                'Peón 1, caballo 3, alfil 3, torre 5 y dama 9. El rey no tiene precio: sin él se acaba la partida.',
              ],
              fen: START,
              emote: 'idea',
            },
            {
              quiz: 'Cambias tu alfil por la torre del rival. ¿Cómo te fue?',
              opts: ['Gané 2 puntos', 'Perdí 2 puntos', 'Quedamos igual'],
              ans: 0,
              why: 'Diste 3 y recibiste 5. A eso se le llama «ganar la calidad».',
            },
            {
              move: 'k7/8/4r3/1p6/3N4/8/8/7K w - - 0 1',
              ans: ['Nxe6'],
              say: 'Tu caballo puede capturar dos cosas. Captura la que más vale.',
            },
            {
              recap: [
                'Tablas: ahogado, acuerdo, repetición, 50 jugadas o material insuficiente.',
                'Peón 1, caballo 3, alfil 3, torre 5, dama 9.',
                'Antes de cambiar, cuenta los puntos.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'mates',
      kind: 'basic',
      name: 'Tus primeros mates',
      blurb: 'Cómo ganar con ventaja y tu primera partida contra mí.',
      title: 'Matemático',
      piece: 'r',
      titleLines: [
        '¡Terminaste lo básico! Ya eres Matemático: sabes sumar piezas y restar reyes.',
        'Se abre la teoría: aperturas, finales y planes. Y también los mundos de táctica del mapa.',
      ],
      lessons: [
        {
          id: 'mate-dama',
          name: 'Mate con dama',
          piece: 'q',
          steps: [
            {
              say: [
                'Con rey y dama contra rey solo, ganas seguro… si sabes cómo.',
                'La idea: la dama encierra al rey enemigo en una caja que se hace cada vez más chica.',
              ],
              fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
              mood: 'point',
            },
            {
              say: 'Truco: pon tu dama a un salto de caballo del rey enemigo. Así le quitas casillas sin darle jaque.',
              fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
              anim: 'Qd3',
              emote: 'idea',
            },
            {
              say: [
                'Cuando el rey enemigo llegue a la orilla, acerca tu rey para que proteja a la dama.',
                'Y cuidado con el ahogado: hasta el golpe final, déjale al menos una casilla libre.',
              ],
              mood: 'worry',
              emote: 'sweat',
            },
            {
              play: {
                fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
                side: 'w',
                goal: 'mate',
                n: 30,
                level: 4,
              },
              say: 'Tu turno: dale mate en menos de 30 jugadas. Si te atoras, usa la pista.',
            },
            {
              recap: [
                'La dama encierra al rey en una caja cada vez más chica.',
                'Ponla a un salto de caballo del rey enemigo.',
                'Acerca tu rey y cuidado con el ahogado.',
              ],
            },
          ],
        },
        {
          id: 'mate-torre',
          name: 'Mate con torre',
          piece: 'r',
          steps: [
            {
              say: [
                'Con torre también se gana, pero tu rey tiene que trabajar más.',
                'La torre corta al rey enemigo en una fila o columna, y tu rey se acerca para quitarle casillas.',
              ],
              fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
              arrows: ['a1a4'],
            },
            {
              say: 'El golpe final llega cuando los dos reyes quedan frente a frente y tu torre da jaque por la orilla.',
              fen: '4k3/R7/4K3/8/8/8/8/8 w - - 0 1',
              anim: 'Ra8#',
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              play: {
                fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
                side: 'w',
                goal: 'mate',
                n: 50,
                level: 4,
              },
              say: 'Dale mate en menos de 50 jugadas. Paciencia: es un final largo.',
            },
            {
              recap: [
                'La torre corta al rey enemigo; tu rey se acerca.',
                'El mate llega con los reyes frente a frente.',
                'Si el rey enemigo amenaza tu torre, aléjala por la orilla contraria.',
              ],
            },
          ],
        },
        {
          id: 'escalera',
          name: 'Mate de la escalera',
          piece: 'r',
          steps: [
            {
              say: [
                'Con dos torres es facilísimo, y no necesitas a tu rey.',
                'Una torre corta una fila y la otra da jaque en la siguiente. Así suben como por una escalera.',
              ],
              fen: '8/8/8/6k1/8/R7/8/1R2K3 w - - 0 1',
              anim: 'Rb4 Kf5 Ra5+ Kg6 Rb6+ Kh7 Ra7+ Kg8 Rb8#',
              mood: 'point',
            },
            {
              play: {
                fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1',
                side: 'w',
                goal: 'mate',
                n: 15,
                level: 4,
              },
              say: 'Ahora tú: mate de la escalera en menos de 15 jugadas.',
            },
            {
              recap: [
                'Una torre corta, la otra da jaque, y se van turnando.',
                'Si el rey se acerca a una torre, mándala al otro lado.',
              ],
            },
          ],
        },
        {
          id: 'primera',
          name: 'Tu primera partida',
          piece: 'k',
          steps: [
            {
              say: [
                '¡Llegó el momento! Vas a jugar una partida completa contra mí.',
                'Recuerda: saca tus piezas, cuida las que te pueden capturar y busca jaques y capturas.',
                'Yo jugaré suavecito… al principio.',
              ],
              fen: START,
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              play: { fen: START, side: 'w', goal: 'game', level: 0 },
              say: '¡Juegas con blancas! Gana dando jaque mate.',
            },
            {
              recap: [
                'Ya sabes jugar una partida completa.',
                'Ahora toca aprender a jugar bien: táctica en el mapa y teoría aquí.',
                '¡El ajedrez ya es tuyo!',
              ],
            },
          ],
        },
      ],
    },
    // TEORÍA
    {
      id: 'principios',
      kind: 'theory',
      name: 'Principios de apertura',
      blurb: 'Antes de memorizar aperturas, las ideas que las explican todas.',
      title: 'Caballo de batalla',
      piece: 'n',
      titleLines: [
        '¡Dominas los principios! Ahora eres Caballo de batalla.',
        'Con estas ideas ya juegas cualquier apertura con sentido. Las que siguen te van a resultar mucho más fáciles.',
      ],
      lessons: [
        {
          id: 'centro',
          name: 'Controla el centro',
          piece: 'p',
          steps: [
            {
              say: [
                'Antes de aprender aperturas, los grandes maestros recomiendan entender por qué se juegan.',
                'La primera idea: las cuatro casillas del centro (d4, e4, d5 y e5) son las más valiosas.',
              ],
              fen: START,
              marks: ['d4', 'e4', 'd5', 'e5'],
              mood: 'point',
            },
            {
              say: 'Una pieza en el centro llega a todos lados. Compara: el caballo del centro ataca 8 casillas; el de la esquina, solo 2.',
              fen: '8/8/8/8/3N4/8/8/N7 w - - 0 1',
              arrows: [
                'd4c6',
                'd4e6',
                'd4f5',
                'd4f3',
                'd4e2',
                'd4c2',
                'd4b3',
                'd4b5',
                'a1b3',
                'a1c2',
              ],
              emote: 'idea',
            },
            {
              move: START,
              ans: ['e4', 'd4'],
              say: 'Empieza la partida ocupando el centro con un peón.',
              ok: 'Así se empieza: el peón al centro y abres paso a tus piezas.',
            },
            {
              move: '',
              from: 'e4 e5',
              ans: ['Nf3', 'd4'],
              say: 'Tu rival también tomó el centro. Ataca su peón de e5 sacando una pieza o con un peón.',
              ok: 'Cf3 ataca e5 y desarrolla. Las mejores jugadas hacen dos cosas a la vez.',
            },
            {
              quiz: 'Después de 1.e4 e5, ¿cuál jugada ayuda más al centro?',
              from: 'e4 e5',
              opts: ['2.a4', '2.Cf3', '2.h3'],
              ans: 1,
              why: '2.Cf3 desarrolla una pieza y ataca e5. Las jugadas de orilla no hacen nada por el centro.',
            },
            {
              recap: [
                'El centro (d4, e4, d5, e5) es lo más valioso.',
                'Ocúpalo con peones y apúntale con tus piezas.',
                'Las mejores jugadas hacen dos cosas a la vez.',
              ],
            },
          ],
        },
        {
          id: 'desarrollo',
          name: 'Desarrolla tus piezas',
          piece: 'n',
          steps: [
            {
              say: [
                'Desarrollar es sacar tus piezas de su casilla inicial para que participen.',
                'Reglas de oro: primero caballos y alfiles, no muevas la misma pieza dos veces y no saques la dama muy pronto.',
              ],
              from: 'e4 e5 Nf3 Nc6',
              mood: 'point',
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nc6',
              ans: ['Bc4', 'Bb5'],
              say: 'Saca tu alfil a una casilla activa.',
            },
            {
              move: '',
              from: 'd4 d5 c4 e6',
              ans: ['Nc3', 'Nf3'],
              say: 'Saca un caballo hacia el centro.',
            },
            {
              quiz: 'Juegan blancas. ¿Qué sigue mejor las reglas del desarrollo?',
              from: 'e4 e5 Nf3 Nc6 Bc4 Nf6',
              opts: ['Mover la torre: 4.Tg1', 'Sacar otra pieza: 4.Cc3', 'Sacar la dama: 4.De2'],
              ans: 1,
              why: 'Cada jugada de la apertura debería poner en juego una pieza nueva.',
            },
            {
              recap: [
                'Desarrolla caballos y alfiles primero.',
                'Cada jugada, una pieza nueva.',
                'La dama sale después.',
              ],
            },
          ],
        },
        {
          id: 'enroca',
          name: 'Pon a salvo a tu rey',
          piece: 'k',
          steps: [
            {
              say: [
                'Con el rey en el centro, cuando se abren las columnas llueven los jaques.',
                'Por eso, después de desarrollar, se enroca pronto: el rey se va a la esquina y la torre entra al juego.',
              ],
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6',
              mood: 'think',
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6',
              ans: ['O-O'],
              say: 'Tus piezas ya salieron. Pon a salvo a tu rey.',
            },
            {
              quiz: '¿Quién tiene el rey más seguro?',
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Re1',
              opts: ['Blancas', 'Negras'],
              ans: 0,
              why: 'El rey blanco ya enrocó; el negro sigue en el centro, frente a una columna que se puede abrir.',
            },
            {
              recap: [
                'El rey en el centro es un blanco.',
                'Enroca pronto, en cuanto puedas.',
                'El enroque además mete a la torre en el juego.',
              ],
            },
          ],
        },
        {
          id: 'trampas',
          name: 'Trampas de principiante',
          piece: 'q',
          steps: [
            {
              say: 'Sacar la dama muy pronto parece agresivo, pero el rival la persigue sacando piezas con ataque. Y tú pierdes tiempo.',
              from: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6',
              mood: 'think',
            },
            {
              say: [
                'Ahora, el famoso «mate del pastor»: la dama y el alfil atacan f7, la casilla más débil, que solo defiende el rey.',
                'Si las negras se descuidan, Dxf7 es mate.',
              ],
              from: 'e4 e5 Bc4 Nc6 Qh5',
              arrows: ['h5f7', 'c4f7'],
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              move: '',
              from: 'e4 e5 Bc4 Nc6 Qh5',
              ans: ['g6', 'Qe7', 'Qf6'],
              say: 'Juegas con negras. Defiende f7 sin caer en el mate.',
              no: 'Defiende f7 o tapa a la dama. Ojo: 3...Cf6?? permite Dxf7 mate.',
            },
            {
              move: '',
              from: 'e4 e5 Bc4 Nc6 Qh5 g6 Qf3',
              ans: ['Nf6'],
              say: 'La dama volvió a apuntar a f7. Tápala y desarrolla al mismo tiempo.',
            },
            {
              recap: [
                'f7 (y f2) es la casilla más débil al principio.',
                'No saques la dama muy pronto.',
                'Si te la sacan a ti, persíguela sacando piezas.',
              ],
            },
          ],
        },
        {
          id: 'practica-principios',
          name: 'Juega con principios',
          piece: 'b',
          steps: [
            {
              say: [
                'Ahora juega tú: diez jugadas contra mí siguiendo los principios.',
                'Para pasar: saca al menos tres caballos o alfiles, enroca y no regales material.',
              ],
              fen: START,
              mood: 'cheer',
            },
            {
              play: { fen: START, side: 'w', goal: 'principles', n: 10, level: 2 },
              say: 'Diez jugadas. ¡Centro, desarrollo y enroque!',
            },
            {
              recap: [
                'Centro, desarrollo y enroque: así empieza una buena partida.',
                'Con eso ya juegas mejor que la mayoría de los principiantes.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'finales',
      kind: 'theory',
      name: 'Finales esenciales',
      blurb:
        'Capablanca decía que hay que estudiar los finales primero. Aquí van los que más se repiten.',
      title: 'Finalista',
      piece: 'k',
      titleLines: [
        '¡Ahora eres Finalista! Sabes ganar (y salvar) los finales que más se repiten.',
        'Muchas partidas se deciden aquí, cuando quedan pocas piezas. Ya llevas ventaja.',
      ],
      lessons: [
        {
          id: 'cuadrado',
          name: 'La regla del cuadrado',
          piece: 'p',
          steps: [
            {
              say: [
                'En los finales el rey se vuelve un luchador, y hay trucos para calcular rápido.',
                'La regla del cuadrado: imagina un cuadrado desde el peón hasta la fila donde corona. Si el rey enemigo puede entrar en él, alcanza al peón.',
              ],
              fen: '8/8/8/6k1/P7/8/8/K7 b - - 0 1',
              marks: [
                'a4',
                'b4',
                'c4',
                'd4',
                'e4',
                'e5',
                'e6',
                'e7',
                'e8',
                'a8',
                'b8',
                'c8',
                'd8',
                'a5',
                'a6',
                'a7',
              ],
              mood: 'think',
              emote: 'idea',
            },
            {
              quiz: 'Juegan negras. ¿Alcanza el rey negro al peón?',
              fen: '8/8/8/6k1/P7/8/8/K7 b - - 0 1',
              opts: ['Sí', 'No, el peón corona'],
              ans: 1,
              why: 'El cuadrado va de a4 a e8. El rey, desde g5, no puede entrar en él en una jugada.',
            },
            {
              quiz: '¿Y desde f5?',
              fen: '8/8/8/5k2/P7/8/8/K7 b - - 0 1',
              opts: ['Sí, lo alcanza', 'No, el peón corona'],
              ans: 0,
              why: 'Con Re5 o Re4 entra en el cuadrado y llega a tiempo.',
            },
            {
              play: {
                fen: '8/8/8/6k1/P7/8/8/K7 w - - 0 1',
                side: 'w',
                goal: 'promote',
                n: 8,
                level: 4,
              },
              say: 'Comprueba la regla: corona tu peón antes de que lo alcance.',
            },
            {
              recap: [
                'Imagina el cuadrado del peón hasta su casilla de coronación.',
                'Si el rey enemigo entra en él, alcanza al peón.',
                'Te ahorra calcular jugada por jugada.',
              ],
            },
          ],
        },
        {
          id: 'oposicion',
          name: 'La oposición',
          piece: 'k',
          steps: [
            {
              say: [
                'La oposición: cuando los dos reyes quedan frente a frente con una casilla en medio, el que tiene que mover debe ceder el paso.',
                'En los finales de rey y peón, tener la oposición decide si se gana o se empata.',
              ],
              fen: '8/8/4k3/8/4K3/8/8/8 w - - 0 1',
              marks: ['e4', 'e6'],
              mood: 'point',
            },
            {
              say: 'Regla práctica: si tu rey llega a la sexta fila delante de su peón, gana siempre, le toque a quien le toque.',
              fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
              emote: 'idea',
            },
            {
              play: {
                fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
                side: 'w',
                goal: 'promote',
                n: 12,
                level: 4,
              },
              say: 'Corona el peón. Usa la oposición para hacer a un lado al rey negro.',
            },
            {
              quiz: '¿Qué conviene en estos finales?',
              opts: [
                'Avanzar el peón primero y el rey después',
                'Llevar el rey delante del peón',
                'Dejar el rey atrás para proteger',
              ],
              ans: 1,
              why: 'El rey va delante y abre camino; el peón lo sigue.',
            },
            {
              recap: [
                'Oposición: reyes frente a frente con una casilla en medio.',
                'Quien tiene que mover, cede.',
                'Rey delante del peón, y en la sexta fila gana siempre.',
              ],
            },
          ],
        },
        {
          id: 'ruptura',
          name: 'El peón pasado',
          piece: 'p',
          steps: [
            {
              say: [
                'Un peón pasado es el que ya no tiene peones enemigos que lo frenen. ¡Hay que empujarlo!',
                'Y a veces se fabrica uno sacrificando peones: la ruptura.',
              ],
              fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
              mood: 'point',
            },
            {
              move: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
              ans: ['b6'],
              say: 'Encuentra la ruptura que fabrica un peón pasado.',
              no: 'Empuja el peón del medio.',
              ok: '¡Eso! Si cxb6, a6; si axb6, c6. Uno de tus peones corona.',
            },
            {
              play: {
                fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
                side: 'w',
                goal: 'promote',
                n: 8,
                level: 4,
              },
              say: 'Ahora juégalo completo y corona.',
            },
            {
              recap: [
                'Los peones pasados se empujan.',
                'Tres contra tres: la ruptura con el peón del medio.',
                'En los finales, tu rey también debe ayudar.',
              ],
            },
          ],
        },
        {
          id: 'lucena',
          name: 'Lucena: el puente',
          piece: 'r',
          steps: [
            {
              say: [
                'Los finales de torre son los más comunes de todos. Y la posición de Lucena es la más importante para ganarlos.',
                'Tu peón está por coronar, pero tu propio rey le estorba y la torre negra te da jaques por los lados.',
              ],
              fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
              mood: 'think',
            },
            {
              say: 'La técnica: primero apartas al rey negro con un jaque, y luego subes tu torre a la cuarta fila para construir un puente que tape los jaques.',
              fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
              anim: 'Rd1+ Ke7 Rd4',
              arrows: ['d4b4'],
              emote: 'idea',
            },
            {
              play: {
                fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
                side: 'w',
                goal: 'promote',
                n: 20,
                level: 4,
              },
              say: 'Te toca: gana con la técnica del puente.',
            },
            {
              recap: [
                'Lucena: rey delante del peón y la torre rival dando jaques.',
                'Jaque para apartar al rey enemigo, torre a la cuarta fila.',
                'La torre tapa los jaques y el peón corona.',
              ],
            },
          ],
        },
        {
          id: 'philidor',
          name: 'Philidor: la defensa',
          piece: 'r',
          steps: [
            {
              say: [
                'Y si te toca defender con torre contra torre y peón, la posición de Philidor te da tablas seguras.',
                'Mientras el peón no avance, tu torre se queda en la sexta fila cortando al rey enemigo.',
                'Cuando el peón avanza, tu torre se va atrás y da jaques desde lejos.',
              ],
              fen: '4k3/8/8/4PK2/8/8/7R/r7 b - - 0 1',
              mood: 'think',
            },
            {
              move: '4k3/8/8/4PK2/8/8/7R/r7 b - - 0 1',
              ans: ['Ra6'],
              say: 'Juegas con negras. Pon tu torre en la sexta fila.',
            },
            {
              play: {
                fen: '4k3/8/8/4PK2/8/8/7R/r7 b - - 0 1',
                side: 'b',
                goal: 'hold',
                n: 15,
                level: 4,
              },
              say: 'Ahora aguanta 15 jugadas sin perder.',
            },
            {
              recap: [
                'Philidor: torre en tu sexta fila mientras el peón no avance.',
                'Si avanza, torre atrás y jaques desde lejos.',
                'Así se salvan muchos finales de torre.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'abiertas',
      kind: 'theory',
      name: 'Partidas abiertas',
      blurb: '1.e4 e5: las aperturas clásicas con las que aprendieron casi todos los campeones.',
      title: 'Alfilósofo',
      piece: 'b',
      titleLines: [
        '¡Ya eres Alfilósofo! Conoces las partidas abiertas y, sobre todo, sus ideas.',
        'Ahora toca ponerle picante: gambitos.',
      ],
      lessons: [
        {
          id: 'italiana',
          name: 'La italiana',
          piece: 'b',
          steps: [
            {
              say: [
                'La apertura italiana es de las más antiguas: ya se jugaba en el siglo XVI.',
                'Es perfecta para aprender: desarrollas rápido, apuntas a f7 y preparas d4.',
              ],
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
              mood: 'point',
            },
            {
              line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
              side: 'w',
              say: 'Juega tú las blancas. Yo hago las negras.',
              notes: {
                0: '1.e4: al centro.',
                1: '1...e5: yo también.',
                2: '2.Cf3: desarrolla y ataca e5.',
                3: '2...Cc6: lo defiendo.',
                4: '3.Ac4: tu alfil apunta a f7.',
                5: '3...Ac5: el mío apunta a f2.',
                6: '4.c3: prepara d4 para dominar el centro.',
                7: '4...Cf6: ataco e4.',
                8: '5.d3: lo defiendes con calma. Es la «Giuoco Pianissimo», el juego muy tranquilo.',
                9: '5...d6: libero mi alfil de c8.',
                10: '6.O-O: rey a salvo.',
                11: '6...O-O: igual yo.',
              },
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
              ans: ['c3'],
              say: 'Prepara d4 con un peón.',
            },
            {
              quiz: '¿Cuál es el plan típico de las blancas en la italiana?',
              opts: [
                'c3 y d4 para dominar el centro',
                'Enrocar largo y atacar',
                'Cambiar damas rápido',
              ],
              ans: 0,
              why: 'c3 prepara d4. A veces se juega d3 y d4 más tarde, con calma.',
            },
            {
              play: {
                line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica: juguemos la italiana y seguimos seis jugadas más.',
            },
            {
              recap: [
                '1.e4 e5 2.Cf3 Cc6 3.Ac4 Ac5: la italiana.',
                'El alfil apunta a f7; c3 prepara d4.',
                'Desarrollo rápido y enroque.',
              ],
            },
          ],
        },
        {
          id: 'dos-caballos',
          name: 'Los dos caballos',
          piece: 'n',
          steps: [
            {
              say: [
                'Ahora juegas con negras. Contra 3.Ac4, en vez de Ac5 puedes atacar e4 de inmediato con 3...Cf6.',
                'Es la defensa de los dos caballos. Las blancas pueden atacar f7 con 4.Cg5, y hay que saber qué hacer.',
              ],
              from: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5',
              arrows: ['g5f7', 'c4f7'],
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              line: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6',
              side: 'b',
              say: 'Juega las negras. Yo ataco con blancas.',
              notes: {
                5: '3...Cf6: ataco e4. ¡La defensa de los dos caballos!',
                6: '4.Cg5: ataco f7 con caballo y alfil.',
                7: '4...d5: tapas al alfil.',
                8: '5.exd5',
                9: '5...Ca5: ¡lo correcto! Atacas al alfil. Si tomas con 5...Cxd5, viene 6.Cxf7, el famoso «hígado frito».',
                10: '6.Ab5+',
                11: '6...c6: entregas un peón a cambio de desarrollo rápido.',
                12: '7.dxc6',
                13: '7...bxc6: tus piezas salen rápido y las blancas van atrasadas.',
              },
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5',
              ans: ['Na5'],
              say: 'No recuperes el peón con el caballo. Ataca al alfil.',
              no: 'Si tomas con el caballo, Cxf7 te destroza. Ataca al alfil de c4.',
            },
            {
              play: {
                line: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica con negras.',
            },
            {
              recap: [
                '3...Cf6 ataca e4: defensa de los dos caballos.',
                'Contra 4.Cg5 d5 5.exd5, juega 5...Ca5, no Cxd5.',
                'Se entrega un peón a cambio de desarrollo.',
              ],
            },
          ],
        },
        {
          id: 'escocesa',
          name: 'La escocesa',
          piece: 'p',
          steps: [
            {
              say: [
                'En la escocesa, las blancas abren el centro desde la jugada 3 con d4.',
                'Es directa y fácil de entender: espacio y piezas activas. Kaspárov la usó contra los mejores.',
              ],
              from: 'e4 e5 Nf3 Nc6 d4',
              mood: 'point',
            },
            {
              line: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                4: '3.d4: ¡abres el centro ya!',
                5: '3...exd4',
                6: '4.Cxd4: tu caballo queda en el centro.',
                7: '4...Cf6: ataco e4.',
                8: '5.Cxc6: cambias y dañas mis peones.',
                9: '5...bxc6',
                10: '6.e5: echas a mi caballo.',
                11: '6...De7: clavo tu peón contra el rey.',
                12: '7.De2: tapas la clavada.',
                13: '7...Cd5',
                14: '8.c4: y echas al caballo otra vez. Ganas espacio.',
              },
            },
            { move: '', from: 'e4 e5 Nf3 Nc6', ans: ['d4'], say: 'Abre el centro de inmediato.' },
            {
              play: {
                line: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica de la escocesa.',
            },
            {
              recap: [
                '3.d4 abre el centro de inmediato.',
                'Piezas activas y espacio.',
                'Una apertura clara para jugar con iniciativa.',
              ],
            },
          ],
        },
        {
          id: 'espanola',
          name: 'La española',
          piece: 'b',
          steps: [
            {
              say: [
                'La española, o Ruy López, es la reina de las aperturas abiertas. Los campeones del mundo la han jugado por siglos.',
                'Con 3.Ab5 atacas al caballo que defiende e5, y presionas durante toda la partida.',
              ],
              from: 'e4 e5 Nf3 Nc6 Bb5',
              arrows: ['b5c6'],
              mood: 'point',
              prop: 'crown',
            },
            {
              line: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                4: '3.Ab5: presión sobre el defensor de e5.',
                5: '3...a6: le pregunto al alfil qué quiere.',
                6: '4.Aa4: se queda en la diagonal.',
                7: '4...Cf6',
                8: '5.O-O: primero tu rey.',
                9: '5...Ae7',
                10: '6.Te1: defiendes e4.',
                11: '6...b5',
                12: '7.Ab3: el alfil sigue mirando f7.',
                13: '7...d6',
                14: '8.c3: preparas d4.',
                15: '8...O-O',
                16: '9.h3: evitas que mi alfil vaya a g4. Es la «española cerrada».',
              },
            },
            {
              quiz: '¿Por qué se juega 3.Ab5?',
              opts: [
                'Ataca al caballo que defiende e5',
                'Ataca al rey',
                'Prepara el enroque largo',
              ],
              ans: 0,
              why: 'Si ese caballo desaparece, e5 queda débil. La presión dura toda la partida.',
            },
            {
              play: {
                line: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la española.',
            },
            {
              recap: [
                '3.Ab5 presiona al defensor de e5.',
                'Enroque, Te1, c3 y d4: el plan clásico.',
                'Es estratégica: presión lenta pero constante.',
              ],
            },
          ],
        },
        {
          id: 'petrov',
          name: 'La rusa (Petrov)',
          piece: 'n',
          steps: [
            {
              say: [
                'Con negras, la defensa rusa contesta 2.Cf3 atacando e4 en vez de defender e5.',
                'Es sólida, pero tiene una trampa famosa al principio.',
              ],
              from: 'e4 e5 Nf3 Nf6',
              mood: 'think',
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nf6 Nxe5',
              ans: ['d6'],
              say: 'Me comí tu peón. Antes de recuperar el tuyo, echa a mi caballo.',
              no: 'Si capturas e4 ya, 4.De2 te mete en problemas. Primero d6.',
            },
            {
              line: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                3: '2...Cf6: contraataque a e4.',
                4: '3.Cxe5',
                5: '3...d6: primero echas a mi caballo.',
                6: '4.Cf3',
                7: '4...Cxe4: ahora sí recuperas el peón.',
                8: '5.d4',
                9: '5...d5: tu caballo queda firme en el centro.',
                10: '6.Ad3: posición equilibrada.',
              },
            },
            {
              play: {
                line: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica con la rusa.',
            },
            {
              recap: [
                '2...Cf6 contraataca e4.',
                'Después de 3.Cxe5, primero 3...d6 y luego Cxe4.',
                'Sólida y simétrica.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'gambitos',
      kind: 'theory',
      name: 'Gambitos clásicos',
      blurb: 'Dar un peón para atacar. Son la mejor escuela de táctica e iniciativa.',
      title: 'Torreador',
      piece: 'r',
      titleLines: [
        '¡Ahora eres Torreador! Te le plantas al toro: entregas material y atacas.',
        'Con los gambitos aprendiste algo clave: el tiempo y la iniciativa también valen.',
      ],
      lessons: [
        {
          id: 'gambito-rey',
          name: 'Gambito de rey',
          piece: 'k',
          steps: [
            {
              say: [
                'El gambito de rey fue la apertura favorita del siglo XIX. Las blancas dan el peón de f4 para apoderarse del centro y abrir la columna f.',
                'Es pura aventura: ataque, sacrificios y partidas inolvidables.',
              ],
              from: 'e4 e5 f4',
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              line: 'e4 e5 f4 exf4 Nf3 d5 exd5 Nf6 Nc3 Nxd5 Nxd5 Qxd5 d4',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                2: '2.f4: ¡ofreces el peón!',
                3: '2...exf4: lo acepto.',
                4: '3.Cf3: evitas el jaque de mi dama en h4 y desarrollas.',
                5: '3...d5: devuelvo el golpe en el centro.',
                6: '4.exd5',
                7: '4...Cf6',
                8: '5.Cc3: desarrollo.',
                9: '5...Cxd5',
                10: '6.Cxd5',
                11: '6...Dxd5',
                12: '7.d4: dominas el centro y vas a recuperar el peón de f4.',
              },
            },
            {
              quiz: '¿Para qué das el peón en 2.f4?',
              opts: [
                'Para desviar el peón de e5 y dominar el centro',
                'Para atacar a la dama',
                'Para enrocar largo',
              ],
              ans: 0,
              why: 'Si las negras toman, el centro queda para ti y la columna f se abre para tu torre.',
            },
            {
              play: {
                line: 'e4 e5 f4 exf4 Nf3 d5 exd5 Nf6 Nc3 Nxd5 Nxd5 Qxd5 d4',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica del gambito de rey.',
            },
            {
              recap: [
                '2.f4 da un peón por el centro y la columna f.',
                '3.Cf3 desarrolla y evita jaques.',
                'Ataque e iniciativa, sobre todo.',
              ],
            },
          ],
        },
        {
          id: 'evans',
          name: 'Gambito Evans',
          piece: 'p',
          steps: [
            {
              say: [
                'El gambito Evans nace de la italiana: en vez de c3, las blancas lanzan b4 y regalan un peón para ganar tiempo.',
                'Lo inventó un capitán de barco en 1827, y lo jugaron Morphy y Anderssen.',
              ],
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4',
              mood: 'point',
            },
            {
              move: '',
              from: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
              ans: ['b4'],
              say: 'Entrega un peón para ganar tiempo contra el alfil.',
            },
            {
              line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                6: '4.b4: ¡el gambito!',
                7: '4...Axb4: lo acepto.',
                8: '5.c3: echas al alfil con tiempo.',
                9: '5...Aa5',
                10: '6.d4: ¡centro enorme!',
                11: '6...exd4',
                12: '7.O-O: un peón menos, pero mucho mejor desarrollo.',
              },
            },
            {
              play: {
                line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica del Evans.',
            },
            {
              recap: [
                '4.b4: un peón por tiempo.',
                'c3 y d4 con ganancia de tiempo.',
                'Desarrollo rápido y ataque.',
              ],
            },
          ],
        },
        {
          id: 'danes',
          name: 'Gambito danés',
          piece: 'b',
          steps: [
            {
              say: [
                'El gambito danés regala dos peones para tener dos alfiles apuntando al rey negro.',
                'Es una gran lección sobre desarrollo… y sobre cómo defenderse devolviendo material.',
              ],
              from: 'e4 e5 d4 exd4 c3',
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              line: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                2: '2.d4',
                3: '2...exd4',
                4: '3.c3: ofreces otro peón.',
                5: '3...dxc3',
                6: '4.Ac4: ¡y otro! Primero el desarrollo.',
                7: '4...cxb2',
                8: '5.Axb2: dos alfiles apuntando a mi rey.',
                9: '5...d5: ¡la defensa correcta! Devuelvo un peón para cortar tu alfil y sacar mis piezas.',
              },
            },
            {
              quiz: 'Si te juegan un gambito, ¿qué suele ser lo más sano?',
              opts: [
                'Aceptar todo y defenderse con todas las piezas atrás',
                'Devolver material a tiempo para desarrollarse',
                'Mover solo peones',
              ],
              ans: 1,
              why: 'Defenderse es más fácil con piezas activas. Devolver un peón a tiempo suele apagar el ataque.',
            },
            {
              play: {
                line: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 2,
              },
              say: 'Práctica del danés.',
            },
            {
              recap: [
                'Dos peones por dos alfiles activos.',
                'La defensa clave es 5...d5.',
                'Desarrollo e iniciativa contra material.',
              ],
            },
          ],
        },
        {
          id: 'morra',
          name: 'Gambito Smith-Morra',
          piece: 'n',
          steps: [
            {
              say: [
                'Contra la siciliana (1...c5), las blancas pueden entregar un peón con el gambito Smith-Morra.',
                'A cambio tienen las columnas abiertas y un desarrollo rapidísimo. En niveles de club es muy peligroso.',
              ],
              from: 'e4 c5 d4 cxd4 c3',
              mood: 'point',
            },
            {
              line: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6 Qe2 Be7 Rd1',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                2: '2.d4: abres de inmediato.',
                3: '2...cxd4',
                4: '3.c3: el gambito.',
                5: '3...dxc3',
                6: '4.Cxc3: tus piezas salen solas.',
                7: '4...Cc6',
                8: '5.Cf3',
                9: '5...d6',
                10: '6.Ac4: a f7, como siempre.',
                11: '6...e6',
                12: '7.O-O',
                13: '7...Cf6',
                14: '8.De2',
                15: '8...Ae7',
                16: '9.Td1: la torre a la columna abierta, frente a mi dama. ¡Ojo con la columna d!',
              },
            },
            {
              play: {
                line: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6 Qe2 Be7 Rd1',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica del Smith-Morra.',
            },
            {
              recap: [
                'Contra la siciliana: 2.d4 y 3.c3.',
                'Desarrollo rápido y columnas abiertas.',
                'Torres a las columnas c y d.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'dama',
      kind: 'theory',
      name: 'Juego de dama',
      blurb: '1.d4: aperturas más posicionales, con planes claros.',
      title: 'Dama de honor',
      piece: 'q',
      titleLines: [
        '¡Dama de honor! Ya entiendes el juego cerrado de 1.d4.',
        'Ahora aprenderás a defenderte con negras contra todo.',
      ],
      lessons: [
        {
          id: 'gd-rehusado',
          name: 'Gambito de dama',
          piece: 'q',
          steps: [
            {
              say: [
                'El gambito de dama no es un gambito de verdad: el peón de c4 casi siempre se recupera.',
                'Las blancas atacan el centro de las negras desde un lado. Es la apertura de muchos campeones del mundo.',
              ],
              from: 'd4 d5 c4',
              mood: 'point',
              prop: 'crown',
            },
            {
              line: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4',
              side: 'w',
              say: 'Juega las blancas. Yo rehúso el gambito con 2...e6.',
              notes: {
                2: '2.c4: atacas mi peón de d5.',
                3: '2...e6: no lo tomo; lo defiendo. Es el gambito de dama rehusado.',
                4: '3.Cc3: más presión sobre d5.',
                5: '3...Cf6',
                6: '4.Ag5: clavas mi caballo.',
                7: '4...Ae7: la desclavo.',
                8: '5.e3',
                9: '5...O-O',
                10: '6.Cf3',
                11: '6...h6: le pregunto al alfil.',
                12: '7.Ah4: mantienes la clavada.',
              },
            },
            {
              quiz: '¿Por qué 2.c4 no es un gambito «de verdad»?',
              opts: [
                'Porque si 2...dxc4, las blancas recuperan el peón fácilmente',
                'Porque no se puede tomar',
                'Porque las negras pierden la dama',
              ],
              ans: 0,
              why: 'Con e3 y Axc4 el peón vuelve casi siempre.',
            },
            {
              play: {
                line: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica del gambito de dama.',
            },
            {
              recap: [
                '1.d4 d5 2.c4: el gambito de dama.',
                'Presión sobre d5 con Cc3 y Ag5.',
                'Desarrollo sólido y juego posicional.',
              ],
            },
          ],
        },
        {
          id: 'gd-aceptado',
          name: 'Gambito de dama aceptado',
          piece: 'p',
          steps: [
            {
              say: [
                'Si las negras toman el peón con 2...dxc4, entregan el centro a cambio de piezas libres.',
                'Las blancas recuperan el peón con calma y quedan con un centro grande.',
              ],
              from: 'd4 d5 c4 dxc4',
              mood: 'think',
            },
            {
              move: '',
              from: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6',
              ans: ['Bxc4'],
              say: 'Recupera el peón.',
            },
            {
              line: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                3: '2...dxc4: lo acepto.',
                4: '3.Cf3: primero desarrollas.',
                5: '3...Cf6',
                6: '4.e3: abres paso al alfil.',
                7: '4...e6',
                8: '5.Axc4: peón recuperado con desarrollo.',
                9: '5...c5: ataco tu centro.',
                10: '6.O-O',
                11: '6...a6: preparo b5.',
              },
            },
            {
              play: {
                line: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica del gambito aceptado.',
            },
            {
              recap: [
                '2...dxc4: las negras ceden el centro.',
                'e3 y Axc4 recuperan el peón.',
                'Las negras atacan el centro con ...c5.',
              ],
            },
          ],
        },
        {
          id: 'eslava',
          name: 'La eslava',
          piece: 'b',
          steps: [
            {
              say: [
                'Con negras, la eslava defiende d5 con 2...c6. Así el alfil de casillas claras puede salir antes de jugar e6.',
                'Es de las defensas más sólidas que existen.',
              ],
              from: 'd4 d5 c4 c6',
              mood: 'point',
            },
            {
              move: '',
              from: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4',
              ans: ['Bf5'],
              say: 'Saca tu alfil de casillas claras antes de jugar e6.',
            },
            {
              line: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                3: '2...c6: defiendes d5 sin encerrar a tu alfil.',
                4: '3.Cf3',
                5: '3...Cf6',
                6: '4.Cc3',
                7: '4...dxc4: ahora sí tomas.',
                8: '5.a4: evito que lo defiendas con b5.',
                9: '5...Af5: el alfil sale.',
                10: '6.e3',
                11: '6...e6',
                12: '7.Axc4',
                13: '7...Ab4',
                14: '8.O-O',
                15: '8...O-O: posición sólida y piezas bien puestas.',
              },
            },
            {
              play: {
                line: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la eslava.',
            },
            {
              recap: [
                '2...c6 defiende d5 y deja libre al alfil.',
                'Primero Af5, después e6.',
                'Sólida y fácil de jugar.',
              ],
            },
          ],
        },
        {
          id: 'londres',
          name: 'Sistema Londres',
          piece: 'b',
          steps: [
            {
              say: [
                'El sistema Londres es un esquema que puedes jugar contra casi todo: d4, Af4, e3, Cf3, c3 y Cbd2.',
                'Muchos jugadores de club lo usan porque se aprende rápido y da posiciones seguras.',
              ],
              from: 'd4 d5 Bf4',
              mood: 'point',
            },
            {
              line: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                2: '2.Af4: el alfil sale antes de e3.',
                3: '2...Cf6',
                4: '3.e3',
                5: '3...e6',
                6: '4.Cf3',
                7: '4...c5: ataco tu centro.',
                8: '5.c3: lo sostienes con una cadena de peones.',
                9: '5...Cc6',
                10: '6.Cbd2',
                11: '6...Ad6: quiero cambiar tu alfil.',
                12: '7.Ag3: lo conservas.',
                13: '7...O-O',
                14: '8.Ad3: todo en su lugar. Ahora el enroque y el plan.',
              },
            },
            {
              play: {
                line: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica del Londres.',
            },
            {
              recap: [
                'd4, Af4, e3, Cf3, c3, Cbd2 y Ad3.',
                'Un esquema que sirve contra casi todo.',
                'Sólido: luego el plan es atacar o expandirse en el centro.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'contra-e4',
      kind: 'theory',
      name: 'Defensas contra 1.e4',
      blurb: 'Cómo responder con negras al movimiento más popular.',
      title: 'Defensor de oficio',
      piece: 'r',
      titleLines: [
        '¡Defensor de oficio! Ya tienes defensas serias contra 1.e4.',
        'Te falta lo de 1.d4 y las aperturas de flanco. ¡Ya casi!',
      ],
      lessons: [
        {
          id: 'siciliana',
          name: 'La siciliana',
          piece: 'p',
          steps: [
            {
              say: [
                'La siciliana es la defensa más jugada contra 1.e4. Con 1...c5 peleas por d4 desde un lado y desequilibras la partida.',
                'Es la favorita de los jugadores que quieren ganar con negras.',
              ],
              from: 'e4 c5',
              mood: 'cheer',
              emote: 'sparkle',
            },
            {
              line: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O',
              side: 'b',
              say: 'Juega las negras. Es la variante Najdorf.',
              notes: {
                1: '1...c5: la siciliana.',
                2: '2.Cf3',
                3: '2...d6',
                4: '3.d4',
                5: '3...cxd4: cambias un peón lateral por uno central.',
                6: '4.Cxd4',
                7: '4...Cf6: ataco e4.',
                8: '5.Cc3',
                9: '5...a6: la Najdorf, la favorita de Fischer y Kaspárov.',
                10: '6.Ae2',
                11: '6...e5: echas a mi caballo y tomas espacio.',
                12: '7.Cb3',
                13: '7...Ae7',
                14: '8.O-O',
                15: '8...O-O',
              },
            },
            {
              quiz: '¿Qué buscan las negras con 1...c5?',
              opts: [
                'Pelear por d4 sin copiar a las blancas',
                'Abrir rápido al rey',
                'Sacar la dama primero',
              ],
              ans: 0,
              why: 'La posición queda desequilibrada: cada bando juega en su lado.',
            },
            {
              play: {
                line: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la siciliana.',
            },
            {
              recap: [
                '1...c5 pelea por d4 desde un lado.',
                'Tras ...cxd4, las negras tienen más peones centrales.',
                'Juego desequilibrado: ideal para buscar ganar.',
              ],
            },
          ],
        },
        {
          id: 'francesa',
          name: 'La francesa',
          piece: 'p',
          steps: [
            {
              say: [
                'En la francesa, las negras preparan ...d5 con 1...e6. Es una defensa sólida y con mucha estrategia.',
                'Su punto débil: el alfil de c8 queda encerrado detrás de sus peones.',
              ],
              from: 'e4 e6 d4 d5',
              mood: 'think',
            },
            {
              line: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                1: '1...e6: preparas d5.',
                3: '2...d5: atacas e4.',
                4: '3.Cc3',
                5: '3...Cf6',
                6: '4.Ag5',
                7: '4...Ae7',
                8: '5.e5: echo a tu caballo.',
                9: '5...Cfd7',
                10: '6.Axe7',
                11: '6...Dxe7',
                12: '7.f4: refuerzo mi cadena de peones.',
                13: '7...O-O',
                14: '8.Cf3',
                15: '8...c5: ¡atacas la base de mi cadena! Es el plan clásico de la francesa.',
              },
            },
            {
              move: '',
              from: 'e4 e6 d4 d5 e5',
              ans: ['c5'],
              say: 'Las blancas cerraron el centro. Ataca la base de su cadena de peones.',
            },
            {
              play: {
                line: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la francesa.',
            },
            {
              recap: [
                '1...e6 y 2...d5.',
                'Si las blancas juegan e5, ataca la base con ...c5 (y a veces ...f6).',
                'Sólida, estratégica, con el alfil de c8 como reto.',
              ],
            },
          ],
        },
        {
          id: 'caro-kann',
          name: 'La Caro-Kann',
          piece: 'b',
          steps: [
            {
              say: [
                'La Caro-Kann prepara ...d5 con 1...c6. A diferencia de la francesa, tu alfil de c8 sale antes de cerrar con e6.',
                'Es sólida y la juegan muchos campeones.',
              ],
              from: 'e4 c6 d4 d5',
              mood: 'point',
            },
            {
              line: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                1: '1...c6: preparas d5.',
                3: '2...d5',
                4: '3.Cc3',
                5: '3...dxe4',
                6: '4.Cxe4',
                7: '4...Af5: ¡el alfil sale!',
                8: '5.Cg3: lo ataco.',
                9: '5...Ag6',
                10: '6.h4: amenazo encerrarlo con h5.',
                11: '6...h6: le haces una salida.',
                12: '7.Cf3',
                13: '7...Cd7',
                14: '8.h5',
                15: '8...Ah7',
                16: '9.Ad3',
                17: '9...Axd3: cambias el alfil que te podía encerrar.',
                18: '10.Dxd3: estructura sana para ti.',
              },
            },
            {
              play: {
                line: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la Caro-Kann.',
            },
            {
              recap: [
                '1...c6 y 2...d5.',
                'El alfil sale a f5 antes de jugar e6.',
                'Estructura sana y pocas debilidades.',
              ],
            },
          ],
        },
        {
          id: 'escandinava',
          name: 'La escandinava',
          piece: 'q',
          steps: [
            {
              say: [
                'La escandinava ataca e4 desde la primera jugada: 1...d5.',
                'Rompe la regla de no sacar la dama pronto, pero la pone en a5, desde donde es difícil molestarla.',
              ],
              from: 'e4 d5 exd5 Qxd5 Nc3 Qa5',
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              line: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                1: '1...d5: ¡ataque inmediato!',
                2: '2.exd5',
                3: '2...Dxd5',
                4: '3.Cc3: ataco tu dama.',
                5: '3...Da5: casilla segura.',
                6: '4.d4',
                7: '4...Cf6',
                8: '5.Cf3',
                9: '5...Af5: el alfil sale antes de e6.',
                10: '6.Ac4',
                11: '6...e6',
                12: '7.Ad2',
                13: '7...c6: tu dama ya tiene a dónde retirarse.',
              },
            },
            {
              play: {
                line: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la escandinava.',
            },
            {
              recap: [
                '1...d5 ataca e4 de inmediato.',
                'La dama va a a5, donde es difícil atacarla.',
                'Af5, e6 y c6: estructura sólida.',
              ],
            },
          ],
        },
        {
          id: 'pirc',
          name: 'La Pirc',
          piece: 'n',
          steps: [
            {
              say: [
                'La Pirc es «hipermoderna»: dejas que las blancas tomen el centro y luego lo atacas.',
                'Tu alfil en g7 y el enroque corto forman una fortaleza.',
              ],
              from: 'e4 d6 d4 Nf6 Nc3 g6',
              mood: 'think',
            },
            {
              line: 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                1: '1...d6',
                3: '2...Cf6: ataco e4.',
                5: '3...g6: preparas el fianchetto.',
                7: '4...Ag7: el alfil mira el centro desde lejos.',
                9: '5...O-O',
                11: '6...c6: preparas ...b5 o ...d5 para atacar el centro.',
              },
            },
            {
              play: {
                line: 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la Pirc.',
            },
            {
              recap: [
                'Dejas el centro a las blancas y lo atacas después.',
                'Fianchetto: alfil en g7 y enroque corto.',
                'Flexible: ...c6, ...e5 o ...c5 según la posición.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'contra-d4',
      kind: 'theory',
      name: 'Contra 1.d4 y aperturas de flanco',
      blurb: 'Las defensas indias y las aperturas que empiezan por un lado.',
      title: 'Hipermoderno',
      piece: 'n',
      titleLines: [
        '¡Hipermoderno! Controlas el centro desde lejos, como los grandes del siglo XX.',
        'Solo te falta el último bloque: cómo jugar después de la apertura.',
      ],
      lessons: [
        {
          id: 'india-rey',
          name: 'India de rey',
          piece: 'k',
          steps: [
            {
              say: [
                'La india de rey deja que las blancas construyan un gran centro… para atacarlo después con ...e5 o ...c5.',
                'Fischer y Kaspárov la usaban para ganar con negras.',
              ],
              from: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6',
              mood: 'point',
            },
            {
              line: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                1: '1...Cf6',
                3: '2...g6: fianchetto.',
                5: '3...Ag7',
                6: '4.e4: tomo el centro.',
                7: '4...d6',
                9: '5...O-O',
                11: '6...e5: ¡atacas el centro!',
                12: '7.O-O',
                13: '7...Cc6',
                14: '8.d5: cierro el centro.',
                15: '8...Ce7: tu plan será ...f5 para atacar en el flanco de rey.',
              },
            },
            {
              play: {
                line: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la india de rey.',
            },
            {
              recap: [
                'Fianchetto y enroque, y luego ...e5.',
                'Si el centro se cierra, ataca con ...f5.',
                'Las blancas atacan del otro lado: es una carrera.',
              ],
            },
          ],
        },
        {
          id: 'nimzo',
          name: 'Nimzo-india',
          piece: 'b',
          steps: [
            {
              say: [
                'La nimzo-india clava el caballo de c3 con 3...Ab4 para controlar e4.',
                'La inventó Nimzowitsch, uno de los padres del ajedrez hipermoderno.',
              ],
              from: 'd4 Nf6 c4 e6 Nc3 Bb4',
              arrows: ['b4c3'],
              mood: 'think',
            },
            {
              line: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                5: '3...Ab4: clavas el caballo.',
                6: '4.e3',
                7: '4...O-O',
                8: '5.Ad3',
                9: '5...d5',
                10: '6.Cf3',
                11: '6...c5: presión sobre mi centro.',
                12: '7.O-O: posición rica para los dos.',
              },
            },
            {
              play: {
                line: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la nimzo-india.',
            },
            {
              recap: [
                '3...Ab4 clava a c3 y controla e4.',
                'A veces cambias el alfil por el caballo y dañas los peones blancos.',
                'Flexible y muy respetada.',
              ],
            },
          ],
        },
        {
          id: 'holandesa',
          name: 'La holandesa',
          piece: 'p',
          steps: [
            {
              say: [
                'La holandesa responde 1.d4 con 1...f5: controlas e4 y preparas un ataque en el flanco de rey.',
                'Es agresiva, pero el rey queda un poco más expuesto.',
              ],
              from: 'd4 f5',
              mood: 'surprise',
              emote: 'exclaim',
            },
            {
              line: 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6',
              side: 'b',
              say: 'Juega las negras.',
              notes: {
                1: '1...f5: controlas e4.',
                3: '2...Cf6',
                5: '3...e6',
                7: '4...Ae7',
                9: '5...O-O: rey a salvo.',
                11: '6...d6: la holandesa clásica. Luego ...De8 y ...Dh5 para atacar.',
              },
            },
            {
              play: {
                line: 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6',
                side: 'b',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la holandesa.',
            },
            {
              recap: [
                '1...f5 controla e4.',
                'Enroque corto y ataque en el flanco de rey.',
                'Cuida la diagonal de tu rey: e8-h5.',
              ],
            },
          ],
        },
        {
          id: 'inglesa',
          name: 'La inglesa',
          piece: 'p',
          steps: [
            {
              say: [
                'La inglesa empieza con 1.c4: controlas d5 desde un lado.',
                'Es como una siciliana con colores invertidos y una jugada más.',
              ],
              from: 'c4',
              mood: 'point',
            },
            {
              line: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                0: '1.c4: la inglesa.',
                1: '1...e5',
                2: '2.Cc3',
                4: '3.Cf3',
                6: '4.g3: fianchetto.',
                7: '4...d5',
                8: '5.cxd5',
                9: '5...Cxd5',
                10: '6.Ag2: tu alfil apunta a mi caballo y al centro.',
                12: '7.O-O',
                14: '8.d3: flexible. Luego Ae3, Tc1 y presión en la columna c.',
              },
            },
            {
              play: {
                line: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la inglesa.',
            },
            {
              recap: [
                '1.c4 controla d5 desde el flanco.',
                'Fianchetto con g3 y Ag2.',
                'Presión en la columna c y la gran diagonal.',
              ],
            },
          ],
        },
        {
          id: 'reti',
          name: 'La Réti',
          piece: 'n',
          steps: [
            {
              say: [
                'La Réti empieza con 1.Cf3 y ataca el centro desde los lados con c4 y g3.',
                'Réti fue uno de los creadores de la escuela hipermoderna.',
              ],
              from: 'Nf3 d5 c4',
              mood: 'think',
            },
            {
              line: 'Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O b3 c5 Bb2',
              side: 'w',
              say: 'Juega las blancas.',
              notes: {
                0: '1.Cf3',
                1: '1...d5',
                2: '2.c4: atacas d5 de lado.',
                4: '3.g3',
                6: '4.Ag2',
                8: '5.O-O',
                10: '6.b3: doble fianchetto.',
                12: '7.Ab2: tus dos alfiles barren el tablero desde las esquinas.',
              },
            },
            {
              play: {
                line: 'Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O b3 c5 Bb2',
                side: 'w',
                goal: 'opening',
                n: 6,
                level: 3,
              },
              say: 'Práctica de la Réti.',
            },
            {
              recap: [
                '1.Cf3 y c4: el centro se ataca desde los lados.',
                'Doble fianchetto: alfiles en las diagonales largas.',
                'Flexible: puedes pasar a muchas estructuras.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'medio-juego',
      kind: 'theory',
      name: 'El medio juego',
      blurb: 'Qué hacer cuando ya salieron tus piezas: planes y estructuras.',
      title: 'Mediocampista',
      piece: 'q',
      titleLines: [
        '¡Mediocampista! Ya sabes qué hacer después de la apertura.',
        'Con esto terminas la Escuela completa. ¡Felicidades!',
      ],
      lessons: [
        {
          id: 'columnas',
          name: 'Torres en columnas abiertas',
          piece: 'r',
          steps: [
            {
              say: [
                'Una columna abierta es la que no tiene peones. Es la autopista de las torres.',
                'Una torre en una columna abierta presiona hasta el fondo del campo rival.',
              ],
              fen: 'r4rk1/ppp2ppp/2n1bn2/4p3/4P3/2N1BN2/PPP2PPP/R4RK1 w - - 0 1',
              marks: COL('d'),
              mood: 'point',
            },
            {
              move: 'r4rk1/ppp2ppp/2n1bn2/4p3/4P3/2N1BN2/PPP2PPP/R4RK1 w - - 0 1',
              ans: ['Rfd1', 'Rad1'],
              say: 'Pon una torre en la columna abierta.',
            },
            {
              say: 'Y si puedes, dobla las torres: una detrás de la otra en la misma columna. Juntas son el doble de fuertes.',
              fen: 'r4rk1/ppp2ppp/2n1bn2/4p3/4P3/2N1BN2/PPPR1PPP/3R2K1 w - - 0 1',
              arrows: ['d2d7'],
              emote: 'idea',
            },
            {
              recap: [
                'Columna abierta: sin peones.',
                'Pon ahí tus torres, y si puedes, dóblalas.',
                'Llegar a la séptima fila del rival suele ser decisivo.',
              ],
            },
          ],
        },
        {
          id: 'puestos',
          name: 'Puestos avanzados',
          piece: 'n',
          steps: [
            {
              say: [
                'Un puesto avanzado es una casilla en el campo rival que ningún peón enemigo puede atacar.',
                'Un caballo ahí es un monstruo: no lo pueden echar.',
              ],
              from: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6',
              marks: ['d5'],
              mood: 'point',
            },
            {
              move: '',
              from: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6',
              ans: ['Nd5'],
              say: 'd5 es un agujero en mi posición. Ocúpalo.',
            },
            {
              say: 'Si cambio piezas en d5, otra de tus piezas puede ocupar la casilla. La debilidad sigue ahí.',
              emote: 'idea',
            },
            {
              recap: [
                'Puesto avanzado: casilla que los peones rivales no pueden atacar.',
                'Los caballos son las mejores piezas para ocuparlos.',
                'Las debilidades de casillas duran toda la partida.',
              ],
            },
          ],
        },
        {
          id: 'cadenas',
          name: 'Cadenas de peones',
          piece: 'p',
          steps: [
            {
              say: [
                'Una cadena de peones es una diagonal de peones que se protegen entre sí.',
                'Su punto débil es la base: el peón de atrás, que nadie protege con un peón.',
              ],
              from: 'e4 e6 d4 d5 e5',
              marks: ['d4', 'e5'],
              mood: 'think',
            },
            {
              move: '',
              from: 'e4 e6 d4 d5 e5',
              ans: ['c5'],
              say: 'Juegas con negras. Ataca la base de la cadena blanca.',
            },
            {
              quiz: 'Y las blancas, ¿hacia dónde suelen atacar con esa cadena (d4-e5)?',
              opts: ['Hacia el flanco de rey, adonde apunta la cadena', 'Hacia el flanco de dama'],
              ans: 0,
              why: 'La cadena apunta al flanco de rey: ahí está el espacio para atacar.',
            },
            {
              recap: [
                'Las cadenas de peones apuntan hacia donde se ataca.',
                'Ataca la base de la cadena rival.',
                'Cada bando juega en el flanco hacia donde apuntan sus peones.',
              ],
            },
          ],
        },
        {
          id: 'aislado',
          name: 'El peón aislado',
          piece: 'p',
          steps: [
            {
              say: [
                'Un peón aislado no tiene peones de su color en las columnas de al lado. Nadie lo puede proteger con un peón.',
                'Es débil en el final, pero da espacio y actividad en el medio juego.',
              ],
              from: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Bb4 cxd5 Nxd5',
              marks: ['d4'],
              mood: 'think',
            },
            {
              quiz: 'Si tienes el peón aislado, ¿qué te conviene?',
              opts: [
                'Cambiar piezas y llegar al final',
                'Mantener las piezas y atacar',
                'Avanzar todos los peones',
              ],
              ans: 1,
              why: 'Con piezas en el tablero el aislado da actividad. En el final solo es una debilidad.',
            },
            {
              quiz: 'Y si juegas contra el peón aislado, ¿qué te conviene?',
              opts: [
                'Bloquear la casilla de enfrente con una pieza y cambiar piezas',
                'Atacar al rey a toda costa',
                'Cambiar damas nunca',
              ],
              ans: 0,
              why: 'Bloquea con un caballo la casilla de enfrente, cambia piezas y ataca al peón en el final.',
            },
            {
              recap: [
                'Peón aislado: sin vecinos de su color.',
                'Quien lo tiene: piezas activas y ataque.',
                'Quien juega contra él: bloquear, cambiar y atacarlo en el final.',
              ],
            },
          ],
        },
        {
          id: 'plan',
          name: 'Cómo hacer un plan',
          piece: 'q',
          steps: [
            {
              say: [
                'Cuando no sabes qué jugar, hazte tres preguntas.',
                'Uno: ¿qué amenaza mi rival? Dos: ¿cuál es mi peor pieza? Tres: ¿dónde está la debilidad del rival?',
              ],
              fen: START,
              mood: 'think',
              emote: 'question',
            },
            {
              say: 'Mejorar tu peor pieza casi siempre es un buen plan. Una pieza que no trabaja es como jugar con una menos.',
              emote: 'idea',
            },
            {
              quiz: 'Ya saliste de la apertura y no ves tácticas. ¿Qué haces?',
              opts: [
                'Mover peones al azar',
                'Buscar mi peor pieza y llevarla a una mejor casilla',
                'Ofrecer tablas',
              ],
              ans: 1,
              why: 'Mejorar piezas mal puestas nunca falla. Y siempre revisa antes qué amenaza el rival.',
            },
            {
              quiz: 'Vas ganando material. ¿Qué te conviene?',
              opts: ['Cambiar piezas', 'Evitar cambios', 'Atacar sin mirar atrás'],
              ans: 0,
              why: 'Con más material, cada cambio acerca el final ganado y le quita al rival opciones de ataque.',
            },
            {
              recap: [
                'Primero: ¿qué amenaza el rival?',
                'Luego: mejora tu peor pieza o ataca su debilidad.',
                'Con ventaja, cambia piezas. Con desventaja, evita cambios.',
              ],
            },
          ],
        },
      ],
    },
  ],
};

// Diálogos de Karen.
// Muchas frases para que no repita siempre lo mismo. {name} se cambia por el nombre de la persona;
// {n}, {rank}, {rating}, {lesson}, {move} y {streak} según el caso.
const KAREN_LINES = {
  perfect: [
    '¡Cinco de cinco sin ayuda! Así se ganan los rangos.',
    '¡Perfecto! Ni una pista, ni un error. Me quedé sin palabras… casi.',
    '¡Tres estrellas! Ese nivel ya es tuyo.',
    'Impecable. Si sigues así, el Rey te va a quedar chico.',
    '¡Wow! Así se juega, {name}.',
    '¡Pleno! Cinco golpes, cinco aciertos.',
    'Eso fue de libro. ¿Seguro que tienes {rating} de rating y no más?',
    '¡Ni una mancha! Me gusta tu estilo.',
    '¡Tres estrellitas brillando! Me pongo el gorro de fiesta.',
    'Perfecto. Las tácticas ya te reconocen y te tienen miedo.',
    '¡Eso! Viste todo antes que yo.',
    'Nivel limpio. Pásame la receta.',
  ],
  pass: [
    '¡Pasaste! Para las 3 estrellas necesitas 5 de 5 sin pistas. Si repites, te tocan puzzles nuevos.',
    'Nivel superado. Te faltó poquito para las tres estrellas.',
    '¡Bien! Ya se abrió el siguiente nivel.',
    'Pasaste. ¿Vas por las tres estrellas o seguimos adelante?',
    'Bien jugado. La próxima, sin pistas, ¿va?',
    '¡Adelante! Una estrella más se gana repitiendo.',
    'Lo lograste. Y cada error que tuviste ahora es un puzzle de repaso.',
    '¡Siguiente nivel desbloqueado!',
    'Buen trabajo. Recuerda: las 3 estrellas piden cinco de cinco sin ayuda.',
    'Nivel pasado. Vas subiendo, poco a poco.',
  ],
  fail: [
    'Con calma, así se aprende. Al repetir te tocan puzzles nuevos.',
    'Uy, casi. Lee la lección del mundo si un patrón se te escapa.',
    'No pasa nada. Hasta los grandes maestros fallan tácticas.',
    'Esta vez no salió. Respira y lo intentamos otra vez.',
    'Los errores de hoy son los aciertos de mañana. Suena cursi, pero funciona.',
    'Casi. Antes de mover, revisa jaques, capturas y amenazas.',
    'No te desanimes: los puzzles fallados quedan en tu repaso.',
    'Ni modo. ¿Otro intento? Te tocan puzzles distintos.',
    'Uf, difíciles. Ve más despacio: no hay reloj.',
    'Perdiste una vida, pero ganaste práctica.',
  ],
  noLives: [
    'Te quedaste sin vidas. Descansa un rato o repasa tus errores: repasar no gasta vidas.',
    'Cero vidas. Hasta yo necesito una siesta a veces. Vuelven solas en un rato.',
    'Se acabaron las vidas por ahora. ¿Y si aprovechas para una lección en la Escuela?',
    'Sin vidas. Juega el reto diario o tus repasos mientras se recargan.',
    'Zzz… las vidas se recargan solas. Mientras, la Escuela está abierta.',
    'Pausa obligatoria. Un buen momento para analizar una de tus partidas.',
  ],
  dailyPerfect: [
    '¡Reto del día perfecto! Compártelo, que se vea.',
    '¡Cinco de cinco en el reto! Nadie te gana hoy.',
    'Reto diario impecable. Mañana hay otro.',
  ],
  daily: [
    '¡Reto del día listo! Compártelo y vuelve mañana por otro.',
    'Reto terminado. Mañana a la misma hora… bueno, a la medianoche.',
    'Listo el reto de hoy. ¿Lo compartes con tus amigos?',
    '¡Reto completado! Tu racha sigue viva.',
    'Bien ahí. Mañana te espera un reto nuevo.',
  ],
  rankUp: [
    '¡Ahora eres {rank}! Sigue así y la corona es tuya.',
    '¡Subiste a {rank}! Me pongo la corona por ti.',
    '¡{rank}! Cada vez más cerca del Rey.',
    'Nuevo rango: {rank}. ¡Lo ganaste puzzle por puzzle!',
  ],
  rankTop: [
    '¡Llegaste a Rey! Lo lograste de verdad.',
    'Rey. Rey de verdad. Me quito el sombrero… bueno, la corona.',
  ],
  greetMorning: [
    '¡Buenos días, {name}! Un puzzle con el café sabe mejor.',
    'Buenos días. Las mañanas son buenas para pensar claro.',
    '¡Arriba, {name}! El tablero ya está listo.',
  ],
  greetAfternoon: [
    '¡Buenas tardes, {name}!',
    'Buenas tardes. ¿Unos puzzles antes de seguir con tu día?',
    '¡Hola, {name}! ¿Le damos un rato al ajedrez?',
  ],
  greetNight: [
    'Buenas noches, {name}. Unos puzzles antes de dormir y sueñas con mates.',
    '¿Desvelándote? Yo también. Juguemos un rato.',
    'Buenas noches. No te desveles mucho, ¿eh?',
  ],
  greetDaily: [
    'Ya está el reto diario #{n}. Cinco puzzles y no gasta vidas.',
    'Te espera el reto #{n} de hoy.',
    'El reto diario #{n} está listo. ¿Lo jugamos?',
  ],
  greetDailyDone: [
    'Ya hiciste el reto de hoy. ¿Seguimos con tus niveles?',
    'Reto del día completado. Vamos por más estrellas.',
  ],
  greetStreak: [
    '¡{streak} días seguidos! No rompas la racha.',
    'Llevas {streak} días seguidos jugando. ¡Esa constancia se nota!',
  ],
  greetBack: [
    '¡Volviste! Te extrañé, {name}.',
    '¡Cuánto tiempo! Calentemos con algo sencillo.',
    '¡{name}! Pensé que te habías ido a jugar damas chinas.',
  ],
  idle: [
    {
      mood: 'think',
      emote: 'idea',
      text: 'Antes de mover, revisa en orden: jaques, capturas y amenazas. Así se encuentran casi todas las tácticas.',
    },
    {
      mood: 'point',
      emote: 'exclaim',
      text: 'Después de cada jugada de tu rival pregúntate qué quiere hacer. Muchos errores se evitan solo con eso.',
    },
    {
      mood: 'happy',
      emote: 'heart',
      text: 'Repasar tus puzzles fallados no gasta vidas. Es la forma más barata de mejorar.',
    },
    {
      mood: 'think',
      emote: 'question',
      text: '¿Ya leíste la lección del mundo? Toca "Ver lección" antes de jugar un tema nuevo.',
    },
    {
      mood: 'point',
      emote: 'sparkle',
      text: 'El reto diario es el mismo para todos. Compártelo y compárate con tus amigos.',
    },
    {
      mood: 'think',
      prop: ['glasses', 'magnifier'],
      text: 'Analiza tus partidas: cada error grave se vuelve un puzzle hecho para ti.',
    },
    {
      mood: 'happy',
      emote: 'notes',
      text: 'Si la música te distrae, toca tu foto arriba a la derecha y apágala.',
    },
    {
      mood: 'think',
      prop: 'glasses',
      emote: 'idea',
      text: 'Las piezas sin defensa son las primeras que hay que mirar: las tuyas y las del rival.',
    },
    {
      mood: 'point',
      emote: 'idea',
      text: 'Un jaque obliga al rival a responder. Por eso las mejores tácticas casi siempre empiezan con uno.',
    },
    {
      mood: 'think',
      emote: 'idea',
      text: 'Si tu rival tiene el rey y la dama en la misma línea, busca una clavada.',
    },
    {
      mood: 'point',
      emote: 'exclaim',
      text: 'Los caballos aman las horquillas. Si ves dos piezas valiosas a un salto de caballo, ¡alerta!',
    },
    {
      mood: 'happy',
      prop: 'glasses',
      text: 'En la Escuela hay lecciones de aperturas, finales y planes. Un ratito al día hace maravillas.',
    },
    {
      mood: 'think',
      emote: 'question',
      text: '¿Sabías que f7 es la casilla más débil al principio? Solo la defiende el rey.',
    },
    {
      mood: 'point',
      emote: 'idea',
      text: 'Cuando vas ganando, cambia piezas. Cuando vas perdiendo, evita cambios.',
    },
    {
      mood: 'happy',
      emote: 'sparkle',
      text: 'Un rato de táctica al día vale más que tres horas un domingo.',
    },
    { mood: 'think', emote: 'idea', text: 'Si no sabes qué jugar, mejora tu peor pieza.' },
    {
      mood: 'point',
      emote: 'exclaim',
      text: 'Ojo con el mate del pasillo: dale aire a tu rey moviendo un peón.',
    },
    {
      mood: 'happy',
      emote: 'heart',
      text: 'Ganar está bonito, pero aprender de una derrota vale más.',
    },
    {
      mood: 'think',
      emote: 'question',
      text: '¿Tienes una partida reciente? Analízala y vemos juntos qué pasó.',
    },
    {
      mood: 'point',
      emote: 'idea',
      text: 'En los finales, el rey es una pieza más. ¡Sácalo a pelear!',
    },
    { mood: 'happy', emote: 'notes', text: 'Tarareando… perdón, ¿decías algo?' },
    {
      mood: 'think',
      emote: 'idea',
      text: 'Una pieza que no está defendida es una pieza que puede caer. Revisa las tuyas.',
    },
    {
      mood: 'point',
      emote: 'sparkle',
      text: 'Las 3 estrellas en todos los niveles son el requisito para Rey. ¡Vale la pena repetir!',
    },
    {
      mood: 'happy',
      emote: 'sparkle',
      text: 'Me encanta cuando pienso un rato y encuentro la jugada. Esa sensación es el ajedrez.',
    },
    {
      mood: 'think',
      emote: 'question',
      text: 'Antes de capturar, pregúntate: ¿qué me captura de vuelta?',
    },
  ],
  puzzleFail: [
    'Casi. Revisa primero los jaques, luego las capturas.',
    'Uy. ¿Viste qué piezas quedaban sin defensa?',
    'No era esa, pero vas cerca.',
    'Respira: no hay reloj. Mira cada jaque posible.',
    'Ni modo. Este puzzle volverá en tu repaso.',
    'Se escapó. La próxima la ves, seguro.',
  ],
  streak: [
    '¡Tres seguidos! Estás en racha.',
    '¡Vas que vuelas!',
    '¡Otro más! No te detengas.',
    'Racha de aciertos. ¡Me gusta!',
    '¡Encendido! Así se entrena.',
    'Uno tras otro. ¿Me enseñas tu truco?',
  ],
  infLevel: [
    '¡Nivel {lv}! Esto se pone bueno.',
    'Nivel {lv}. Ahora vienen más difíciles, pero tú también eres más fuerte.',
    '¡Arriba! Nivel {lv}.',
    'Nivel {lv}. Con calma: jaques, capturas y amenazas.',
    '¡Nivel {lv}! Nadie te detiene.',
    'Nivel {lv}. Ya se mezclan temas de varios mundos: ojo con todo.',
  ],
  infRecord: [
    '¡Nuevo récord! {n} puzzles. Eso fue impresionante.',
    '¡Récord! Nunca habías llegado tan lejos.',
    '¡Superaste tu marca! Ahora te toca defenderla.',
    '¡Récord nuevo! Me dejaste sin palabras… bueno, casi.',
  ],
  infEnd: [
    'Se acabaron los corazones, pero no las ganas. ¿Otra?',
    'Buen recorrido. Cada intento te hace más fuerte.',
    'Nada mal. La próxima llegamos más lejos.',
    'Los que fallaste te esperan en Repaso. Ahí está la mejora.',
    'Respira, estira las manos y vamos por otra.',
  ],
  schoolHello: [
    '¡Te doy la bienvenida a mi escuela! Aquí te enseño todo, paso a paso.',
    'Esta es mi escuela. Cada bloque que termines te da un título nuevo.',
    '¡Hola de nuevo! ¿Seguimos donde nos quedamos?',
  ],
  lessonStart: [
    '¡Vamos con {lesson}!',
    'Empecemos: {lesson}.',
    '{lesson}. Esta me gusta mucho.',
    'Lección: {lesson}. Pon atención… y diviértete.',
    '¡A clase! Hoy: {lesson}.',
    'Siguiente tema: {lesson}.',
  ],
  right: [
    '¡Eso!',
    '¡Correcto!',
    '¡Muy bien!',
    '¡Exacto!',
    '¡Así se hace!',
    '¡Bien visto!',
    '¡Perfecto!',
    '¡Eso mismo!',
    '¡Bravo!',
    '¡Lo tienes!',
    '¡Me encanta!',
    '¡Excelente!',
    '¡Bien pensado!',
    '¡Justo esa!',
    '¡Ándale, esa es!',
    '¡Qué buen ojo!',
    '¡De libro!',
    '¡Genial!',
  ],
  wrong: [
    'Mmm, no es esa. Inténtalo otra vez.',
    'Casi. Prueba de nuevo.',
    'Esa no. Piénsalo un poquito más.',
    'Uy, no. Otra vez.',
    'No exactamente. ¡Tú puedes!',
    'Esa no es. Mira bien el tablero.',
    'Nop. Respira y busca otra.',
    'Cerca, pero no.',
    'Esa jugada no. ¿Qué te pedí?',
    'Uh, no. Lee otra vez lo que te dije.',
    'Mmm… no. Intenta otra.',
    'No pasa nada, otra vez.',
  ],
  wrong2: [
    'La respuesta era {move}. Mírala bien y seguimos.',
    'Era {move}. La próxima te sale.',
    'Te la muestro: {move}. No pasa nada.',
    'Era {move}. Así se aprende.',
  ],
  starsDone: [
    '¡Todas las estrellas!',
    '¡Recogidas todas!',
    '¡Listo! Ni una estrella se te escapó.',
    '¡Bien! Eso fue rápido.',
    '¡Todas! Ya dominas esa pieza.',
    '¡Pum! Ni una pieza en pie.',
  ],
  lessonDone3: [
    '¡Lección perfecta! Tres estrellas.',
    '¡Sin errores! Así da gusto enseñar.',
    '¡Tres estrellas! Contigo da gusto dar clases.',
    'Perfecta. ¿Seguimos con la siguiente?',
    '¡Excelente! Te la sabías de memoria.',
    '¡Impecable! Ya puedes enseñarla tú.',
  ],
  lessonDone: [
    '¡Lección terminada!',
    '¡Listo! Si la repites sin errores, ganas tres estrellas.',
    'Terminaste. Un repaso más y te sale perfecta.',
    '¡Bien! Esa ya la tienes.',
    'Lección completada. Paso a paso se llega lejos.',
    '¡Hecho! Vamos por la siguiente.',
  ],
  playWin: [
    '¡Lo lograste!',
    '¡Ganaste! Me caíste bien, pero me ganaste.',
    '¡Bien jugado!',
    '¡Eso fue de maestro!',
    '¡Me rindo ante tu jugada!',
    '¡Objetivo cumplido!',
    '¡Bravo! Así se practica.',
    '¡Lo hiciste!',
  ],
  playFail: [
    'Esta vez no. ¿Otra?',
    'Uy, se complicó. Inténtalo otra vez.',
    'Casi. Usa la pista si te atoras.',
    'No salió, pero aprendiste algo. ¿Repetimos?',
    'Ni modo. ¡A la revancha!',
    'Te ganó la prisa. Ve con calma.',
    'Hoy me tocó a mí. Mañana a ti. Bueno, en un minuto.',
  ],
  playDraw: [
    'Tablas… ¡casi! Inténtalo otra vez.',
    'Empate. Cuidado con el ahogado.',
    'Tablas. Se te escapó la victoria por poquito.',
  ],
  karenMove: [
    'Mmm… ¿y si juego esto?',
    'A ver qué haces ahora.',
    '¡Toma!',
    'Esta me gusta.',
    'Interesante… te toca.',
    'No me la vas a poner fácil, ¿verdad?',
    '¿Viste lo que amenazo?',
    'Uy, ¿y ahora?',
    'Le pensé mucho a esta.',
    'Mi turno… listo, tu turno.',
  ],
  hint: [
    'Te ayudo: mira esa pieza.',
    'Pista: mueve esa.',
    'Por aquí va la cosa.',
    'Esta pieza tiene algo que decir.',
  ],
  theoryLocked: [
    'La teoría se abre cuando termines lo básico. ¡O si ya sabes jugar, ábrela!',
    'Primero lo básico. Te prometo que vale la pena.',
  ],
  titleEarned: [
    '¡Nuevo título!',
    '¡Te graduaste de este bloque!',
    '¡Felicidades por tu nuevo título!',
  ],
  // El duelo de Karen (Karen maestra: seria, exigente y orgullosa de quien aprende)
  duelLobby: [
    'Elige contra qué versión de mí quieres jugar.',
    'Cada escalón que subas, más fuerte me vuelvo.',
    'La Maestra te espera en lo más alto. ¿Hasta dónde llegas hoy?',
    'Aquí no hay pistas. Solo lo que aprendiste.',
    'Elige tu escalón y tu color. Yo ya estoy lista.',
    'Una partida completa. Piensa cada jugada.',
  ],
  duelStart: [
    'Aquí no hay pistas ni deshacer. Muéstrame lo que sabes.',
    'Hoy no soy tu maestra: soy tu rival.',
    'Respira. Revisa jaques, capturas y amenazas. Empecemos.',
    'Juega como te enseñé. Yo jugaré en serio.',
    'Una partida completa. Que gane quien piense mejor.',
    'El tablero no perdona. Yo tampoco.',
  ],
  duelBack: [
    'Tenemos una partida pendiente. Sigamos donde nos quedamos.',
    'Volviste. El tablero te estaba esperando.',
    'Retomemos. Revisa bien la posición antes de mover.',
  ],
  duelMove: [
    'Tu turno.',
    'Piénsalo bien.',
    'Cada jugada cuenta.',
    '¿Ves lo que estoy preparando?',
    'Antes de mover: ¿qué amenazo?',
    'No te apresures.',
    'Calma. La prisa pierde partidas.',
    'Mira todo el tablero, no solo una esquina.',
  ],
  duelAhead: [
    'Tu posición tiene grietas. Encuéntralas antes que yo.',
    'Voy un paso adelante. ¿Cómo te vas a defender?',
    'Te dejé una pregunta difícil en el tablero.',
    'Esto se está poniendo bueno… para mí.',
  ],
  duelUserGood: [
    'Buena jugada. Muy buena.',
    'Eso no me lo esperaba.',
    'Así se juega. Sigue.',
    'Bien visto. Ahora remata.',
    'Interesante. Me obligas a pensar.',
  ],
  duelOuch: [
    '…Eso dolió.',
    'Me ganaste material. Bien jugado.',
    'Error mío. No te lo voy a regalar dos veces.',
    'Viste la táctica. Eso es lo que te enseñé.',
  ],
  duelCheck: [
    'Jaque. ¿Y ahora?',
    'Jaque. Cuida a tu rey.',
    'Jaque.',
    'Jaque. Piensa antes de escapar.',
  ],
  duelDrawEarly: [
    '¿Tablas tan pronto? Todavía hay mucha partida.',
    'No. Esto apenas empieza.',
    'Primero juguemos. Las tablas se ganan.',
  ],
  duelDrawNo: [
    'No, gracias. Todavía veo juego.',
    'Tablas no. Sigamos.',
    'Me quedo con mi posición.',
    'Todavía no. Demuéstrame que la posición es pareja.',
  ],
  duelWin: [
    'Esa partida fue tuya. Lo aprendiste todo.',
    'Me ganaste limpio. Estoy orgullosa de ti.',
    'Bien jugado. Ya no es fácil vencerte.',
    'Tumbo mi rey. Te lo ganaste.',
    'Así se juega. Así se gana.',
  ],
  duelWinTop: [
    'Me ganaste en mi mejor versión. De peón a rey: lo lograste.',
    'Le ganaste a la Maestra. Ya no tengo nada que enseñarte… por ahora.',
    'Tumbo mi rey ante ti. Eres leyenda del tablero.',
  ],
  duelLose: [
    'Gané esta vez. Revisemos tu partida: ahí está tu siguiente lección.',
    'Perdiste, pero ya sabes dónde. Analicemos.',
    'Una derrota bien analizada vale más que una victoria fácil.',
    'Hoy fue mío. La revancha te espera.',
    'Casi. Mira en qué momento se torció la partida.',
  ],
  duelDraw: [
    'Tablas. Un empate me dice que ya no es fácil vencerte.',
    'Empate. Nada mal contra mí.',
    'Tablas. La próxima, búscame el rey.',
  ],
  duelResign: [
    'Rendirse también es parte del ajedrez. Veamos qué pasó.',
    'Está bien. Lo importante es aprender de esta.',
    'Te rendiste a tiempo. Ahora analicemos.',
  ],
  duelDown: [
    'Dos derrotas seguidas. ¿Practicamos con {tier}? No es retroceder: es preparar el salto.',
    'Un escalón abajo, {tier}, es buen lugar para afinar. Luego vuelves por mí.',
  ],
  duelUp: [
    'Se abrió {tier}. Esa versión de mí no será tan amable.',
    'Subiste un escalón. {tier} te espera.',
    'Ahora toca {tier}. ¿Te atreves?',
  ],
  // partidas libres (Karen normal: cariñosa, deja deshacer y da pistas)
  freeStart: [
    '¡A jugar! Hoy soy Karen {lv}. Si te equivocas, puedes deshacer: aquí se viene a aprender.',
    'Partida nueva. Juega con calma, sin prisa: pensar es parte del juego.',
    '¡Me encanta jugar contigo! Antes de cada jugada revisa jaques, capturas y amenazas.',
    'Vamos. Yo juego como alguien de mi nivel: con errores de verdad. Encuéntralos.',
  ],
  freeBack: [
    '¡Volviste! Seguimos justo donde nos quedamos.',
    'Aquí está nuestra partida. Te toca pensar.',
    'Retomemos. Mira bien la posición antes de mover.',
  ],
  freeMove: [
    'Tu turno. ¿Qué amenazo yo?',
    'Mmm… ¿y ahora qué haces?',
    '¿Ves algo? Busca primero los jaques y las capturas.',
    'Piensa en mi última jugada: ¿para qué la hice?',
    'Con calma. Cada jugada, una pregunta: ¿qué quiere mi rival?',
  ],
  freeCheck: [
    '¡Jaque!',
    'Jaque. ¿Cómo te defiendes?',
    'Jaque. Tienes tres opciones: mover el rey, tapar o capturar.',
  ],
  freeThanks: [
    '¡Uy! Gracias por el regalo.',
    '¿Seguro? Eso me lo voy a comer.',
    '¡Ups! Esa jugada me ayuda mucho. ¿Quieres deshacerla?',
    'Mira bien: dejaste algo sin defensa.',
  ],
  freeGood: [
    '¡Buena jugada!',
    'Eso no me lo esperaba.',
    '¡Ay! Bien visto.',
    '¡Excelente! Así se juega.',
  ],
  freeUndo: [
    'Va, regresamos. Piénsalo con calma.',
    'Sin problema: de los errores se aprende.',
    'Otra oportunidad. ¿Qué cambió?',
    'Deshecho. Ahora busca algo mejor.',
  ],
  freeHint: [
    'Mira esa flecha. ¿Ves por qué es buena?',
    'Te ayudo: esa jugada es fuerte.',
    'Pista: algo así haría Stockfish.',
  ],
  freeWin: [
    '¡Me ganaste! Eso estuvo muy bien.',
    '¡Victoria! ¿Subimos de nivel?',
    'Ganaste limpio. Me caes muy bien, pero quiero la revancha.',
    '¡Bien jugado! Analiza la partida: también ahí se aprende.',
  ],
  freeLose: [
    'Gané esta vez. Analicemos tu partida: ahí está tu siguiente mejora.',
    '¡Buena partida! Revisa dónde se torció y vamos por la revancha.',
    'No pasa nada. Cada derrota te enseña algo.',
  ],
  freeResign: [
    'Rendirse también es aprender a ver cuando una posición ya no se salva. Revisémosla.',
    'Está bien. Veamos qué pasó en el análisis.',
  ],
  freeTimeLose: [
    'Se acabó tu tiempo. Con reloj hay que decidir más rápido: no gastes mucho en jugadas fáciles.',
    'El reloj también es un rival. ¡La próxima administra mejor tu tiempo!',
  ],
  freeDraw: [
    'Tablas. ¡Nada mal!',
    'Empate. Nadie pudo romper la defensa.',
    'Tablas. Partida reñida, ¿eh?',
  ],
  // entrenamiento
  planDone: [
    '¡Completaste tu plan de hoy! Así, un poquito cada día, se llega lejos.',
    '¡Plan del día listo! Estoy orgullosa de ti.',
    '¡Todo listo por hoy! Mañana te preparo otro plan.',
  ],
  quitLevel: [
    'Saliste a mitad de un nivel y perdiste una vida. Te quedan {n}.',
    'Ojo: cerrar a la mitad de un nivel cuesta una vida. Te quedan {n}.',
  ],
  repBad: [
    'Esa no es la de la línea. Inténtalo otra vez.',
    'Casi. Recuerda el plan de esta apertura.',
    'No es esa. ¿Qué jugada sigue en la teoría?',
  ],
  repGood: ['¡Línea perfecta!', '¡Sin errores! Así se recuerda.', '¡De memoria! Muy bien.'],
  repDone: ['¡Dominas {line}! Ya es parte de tu repertorio.', '{line}: dominada. ¡Felicidades!'],
  // mientras analiza tu partida
  lvStart: [
    'A ver… Vamos a estudiar tu partida contra {opp}.',
    'Saco la lupa y la planilla. Empecemos desde la primera jugada.',
  ],
  lvBadMe: [
    'Mmm… {mv}. Aquí se te escapó algo. Lo apunto.',
    'Espera. {mv} cambia la partida. Le pongo una marca.',
    '{mv}… Esta la vamos a platicar.',
  ],
  lvBadOpp: [
    '¡Ojo! Con {mv}, {opp} se equivocó. A ver si lo viste.',
    '{opp} jugó {mv} y te dejó una oportunidad.',
  ],
  lvGood: ['Llevas varias jugadas muy buenas seguidas. ¡Bien!', 'Esto va muy bien jugado.'],
  lvMid: [
    'Terminó la apertura. Ahora viene lo complicado.',
    'Ya están las piezas en juego. Aquí se decide todo.',
  ],
  lvEnd: ['Quedan pocas piezas: ahora cada peón cuenta.'],
  lvThink: [
    'Déjame pensar esta posición con calma…',
    '¿Qué pasaba si jugabas otra cosa? Lo estoy viendo.',
    'Stockfish me sopla una idea. La comparo con la tuya.',
  ],
  lvDone: ['¡Listo! Ya tengo todo apuntado.'],
};
if (typeof module !== 'undefined') module.exports = { SCHOOL, KAREN_LINES, START };
