# Guía para desarrollar

Cómo correr De Peón a Rey en tu computadora, armar el sitio, generar puzzles y publicarlo.

## Probarlo en tu computadora

Los navegadores no dejan cargar el motor abriendo `index.html` con doble clic; hace falta un servidor local que sirva la carpeta `docs/`:

```bash
python -m http.server 8000 --directory docs
```

En Windows sin Python: `powershell -ExecutionPolicy Bypass -File .\servidor.ps1` desde la carpeta del proyecto.

Abre http://localhost:8000.

## Publicarlo gratis en GitHub Pages

1. Sube el proyecto a un repositorio público, por ejemplo `de-peon-a-rey`.
2. En el repositorio: **Settings → Pages → Build and deployment → Deploy from a branch**, rama `main`, carpeta `/docs`.
3. En uno o dos minutos queda en `https://TU-USUARIO.github.io/de-peon-a-rey/`.
4. Pon esa dirección en `config/site.json` (para la vista previa al compartir el enlace) y en el enlace "Abrir la app" del README, y vuelve a correr `python tools/build.py`.

Para activar cuentas, sigue [`FIREBASE.md`](FIREBASE.md) y edita `docs/firebase-config.js`.

## Armar el sitio

`build.py` solo necesita Python 3:

```bash
python tools/build.py
```

Sin argumentos usa los puzzles revisados de `data/` y escribe `docs/` (y una copia en `dist/`).

### Generar más puzzles

Requisitos: `pip install chess` y Stockfish instalado (`sudo apt install stockfish`). En Windows descarga el ejecutable de stockfishchess.org e indica su ruta en la variable `STOCKFISH`.

```bash
# tácticas (archivo de salida, minutos, semilla); corre uno por núcleo
python tools/gen_puzzles.py puzzles_a.jsonl 60 1
# los mates en 1 ya sobran: con GEN_SALTAR el generador no pierde tiempo en ellos
GEN_SALTAR=mate1 python tools/gen_puzzles.py puzzles_b.jsonl 60 2
# puzzles de defensa
python tools/gen_threats.py amenazas.jsonl 25 1
# revisión profunda: deja solo los de solución correcta y única (a un archivo aparte)
python tools/verify_puzzles.py tacticos puzzles_a.jsonl revisados.jsonl 2
python tools/verify_puzzles.py defensa amenazas.jsonl revisadas.jsonl 2
# súmalos a los que ya hay (build.py descarta las posiciones repetidas)
cat revisados.jsonl >> data/puzzles-generados.jsonl
cat revisadas.jsonl >> data/puzzles-defensa.jsonl
python tools/build.py
```

Cada puzzle conserva su id para siempre (`data/puzzle-ids.json` guarda la huella de la posición y su id): así el repaso y los puzzles "ya vistos" de cada persona siguen apuntando al mismo puzzle aunque agregues más. Sube ese archivo junto con los puzzles nuevos.

Cada mundo se reparte en hasta 20 niveles de dificultad creciente, con al menos 10 puzzles por nivel (`MAX_LEVELS` y `POOL_MIN` en `src/app.js`); `build.py` guarda hasta 300 por mundo (`CAP`). Un mundo con menos de 30 puzzles (3 niveles) no aparece y sus puzzles pasan a Táctica mixta. Al elegir los 300 de un mundo, los puzzles que ya se publicaron antes siempre se quedan.

### Agregar puzzles reales de Lichess

Lichess publica más de 5 millones de puzzles con licencia CC0. Este script los descarga y guarda una muestra variada en `data/puzzles-lichess.jsonl`, que `build.py` toma automáticamente:

```bash
pip install zstandard
python tools/lichess_puzzles.py
python tools/build.py
```

### Editar o agregar lecciones de la Escuela

Todo el contenido de la Escuela (bloques, títulos, lecciones, posiciones, aperturas y prácticas) y las frases de Karen están en `src/lessons.js`. Cada lección es una lista de pasos: `say` (Karen explica), `tap` (tocar una casilla), `stars` (recoger estrellas), `move` (encontrar la jugada), `line` (jugar una apertura con flechas), `quiz` (pregunta), `play` (práctica contra Karen) y `recap` (resumen). Las jugadas van en notación inglesa (`Nf3`); los textos para la persona, en española (`Cf3`).

Después de cambiar algo, revísalo con Stockfish (necesita Node.js y Stockfish en el PATH o en la variable `STOCKFISH`):

```bash
node tools/check_lessons.js            # legalidad, respuestas, notas de las aperturas y prácticas
node tools/check_lessons.js --rapido   # solo legalidad, sin motor
python tools/build.py
```

El revisor avisa si una jugada no es legal, si una respuesta pierde material, si falta aceptar un mate, si una nota dice una jugada distinta a la de la línea o si una práctica empieza en una posición que no se puede cumplir.

## Estructura

```
src/app.template.html    estructura de la página
src/styles.css           estilos
src/app.js               lógica: tablero, niveles, rangos, motor, análisis, progreso, cuentas, música, Karen
src/school.js            Escuela: portada, lecciones, prácticas contra Karen y títulos
src/duel.js              el duelo de Karen (nivel secreto): cinemática, escalones, partida y resultado
src/coach.js             Karen entrenadora: comentarios del análisis, práctica con tus errores y diagnóstico de todo el historial
src/train.js             vidas y Pase de apoyo, repaso espaciado, plan de hoy, racha, meta semanal y logros
src/arena.js             pestaña Jugar: partidas contra Karen, la jefa final, visión de tablero, repertorio y reto entre amigos
src/home.js              pestaña Inicio, índice de mundos del Mapa, menú Vista y lista de jugadas
src/sonidos.js           efectos y carga de las grabaciones (Snd toca un archivo o una nota; Sound.play dice qué suena en cada momento)
src/songs.js             las canciones del Mapa (caminata), Jugar (swing), Analizar (jazz de detective) y Progreso (vals)
src/live.js              búsqueda de partidas (el fichero), análisis en vivo y el tablero del diagnóstico
src/sw.js                plantilla del service worker (build.py escribe docs/sw.js con la versión y la lista de archivos)
src/lessons.js           contenido de la Escuela y frases de Karen
src/pieces-sprite.svg    piezas
assets/                  ícono, manifest, vista previa para redes y dibujos de la mascota
assets/vendor/           chess.js y Firebase servidos desde el sitio (licencias en LICENSES.md)
assets/sonidos/          grabaciones CC0 en mp3 (créditos en LICENSE.txt; las prepara tools/make_sonidos.py)
assets/fonts/            tipografías (SIL OFL)
engine/                  Stockfish (WASM y respaldo asm.js)
data/                    puzzles revisados, registro de ids (puzzle-ids.json) y libro de aperturas
config/                  site.json (con el enlace del Pase de apoyo), plantilla de firebase-config.js y firestore.rules
tests/                   pruebas de punta a punta (Playwright) y partida de prueba del analizador
.github/workflows/       pruebas automáticas en cada push
tools/                   build, revisor de lecciones y generadores de puzzles, aperturas y partida de ejemplo
docs/                    sitio listo para publicar (lo genera build.py)
screenshots/             capturas del README
```

## Detalles técnicos

- **Tablero (`class Board` en `src/app.js`, v2.9):** las piezas vuelan con la Web Animations API (se levantan a medio camino y aterrizan con un golpecito y una onda); en el enroque se mueve también la torre; la pieza capturada se encoge y suelta pedacitos (también al paso); el rey en jaque tiembla. Al arrastrar, la casilla bajo el dedo se ilumina y si sueltas fuera la pieza regresa. Flechas y círculos propios: clic derecho y arrastrar (Mayús verde, Ctrl rojo, Alt azul) o mantener presionado con el dedo y arrastrar; un clic o toque corto los borra y cambian con cada jugada. Las flechas del caballo doblan en L. `classFx` anima la insignia de cada jugada del análisis (la de brillante y gran jugada aparece grande al centro con rayos y destellos y vuela a su casilla) y `gameEnd` marca el final: corona al que gana, el rey que pierde se cae (mate) o levanta la bandera, ½ en tablas y un letrero que se va solo. Lo usan el análisis, el duelo, los puzzles que terminan en mate y las prácticas de la Escuela.
- **Análisis (v2.9):** barra de evaluación junto al tablero, franjas de los jugadores con lo capturado y la ventaja de material, botón para reproducir la partida sola (también con la barra espaciadora) y puntos de color en la gráfica de ventaja.

- `tools/build.py` junta `src/app.template.html`, `src/styles.css`, `src/lessons.js`, `src/school.js`, `src/duel.js`, `src/coach.js`, `src/train.js`, `src/arena.js`, `src/home.js`, `src/sonidos.js`, `src/songs.js`, `src/live.js`, `src/app.js` (en ese orden, en un solo script, precedido por `const SITE` con el enlace del Pase de apoyo de `config/site.json`) y los puzzles en `docs/index.html`, calcula la política de seguridad (CSP), copia `assets/`, `engine/` y `data/openings.json` y escribe `docs/sw.js`.
- **Pruebas:** con el sitio servido (`python -m http.server 8000 --directory docs`), `python tests/e2e.py` (o solo algunas: `python tests/e2e.py vidas arena`). GitHub Actions (`.github/workflows/pruebas.yml`) corre el build y revisa que `docs/` coincida con `src/`, el revisor de lecciones y todas las pruebas en cada push. Si falla "docs/ coincide con src/", corre `python tools/build.py` y vuelve a hacer commit.
- **Vidas (v2.10, `src/train.js`):** 5 vidas, una cada 30 minutos. Cuestan una: cada puzzle fallado en un nivel o examen, salir a la mitad de un nivel (con confirmación) o cerrar la pestaña a la mitad (`S.run`, que se cobra al volver solo en el mismo navegador, `devId()`), perder un nivel sin fallar ninguno y empezar el modo infinito. Si se acaban a la mitad, el nivel termina ahí. No gastan vidas: repaso, tus errores, reto diario, plan de hoy, Escuela, partidas contra Karen, duelo, visión, repertorio y reto entre amigos.
- **Lugares (v2.11):** `showView` pone `data-place` en `<html>` (`PLACE_OF`); de ahí salen el color de papel (`--bg`) y el dibujo del fondo, que es una máscara de un solo color (`assets/fondos/*.svg`, se dibujan con `python tools/make_fondos.py`). La canción sale de `SONG_OF` y `SONGS` (velocidad, volumen medido en dBFS, filtro).
- **Trazo de tinta (v2.11):** la app usa los colores del dibujo de Karen: `--k-ink` para bordes, `--hard` para la sombra dura y `--wob`/`--wob-s` para esquinas dibujadas a mano. Sin degradados de adorno.
- **Sonidos (v2.12, `src/sonidos.js`):** todo son grabaciones, menos la voz de Karen, que es un pulso corto por letra. `build.py` pone la lista de archivos en `SND_FILES`. `nombre-NOTA.mp3` es un instrumento (la nota pedida se toca con la grabación más cercana, cambiando la velocidad) y `nombre1`, `nombre2`… son tomas del mismo golpe que se turnan. Se decodifican con un `OfflineAudioContext`, así están listas antes del primer toque. Cada canción de `SONGS` dice su instrumento solista (`lead`) y su banda (`band`), y no empieza hasta tenerla completa.
- **Columnas (v2.12):** cada pestaña dibuja sus tarjetas en orden y `colSplit(root, clase, cortes)` las agrupa en `.col`. En teléfonos los grupos van uno debajo de otro; desde 1024 px, `.cols-map`, `.cols-school`, `.cols-arena`, `.cols-az`, `.cols-prog` y `.cols-dg` los acomodan en columnas y las pestañas suben a la barra. Desde 700 px el sendero del mapa va de cinco en cinco. El marco del tablero mide 7 px por fuera de su caja: lo que va junto necesita al menos 13 px de separación. `--ls-rest` es el alto que ocupa todo lo que no es tablero.
- **Inicio y Mapa (v2.13, `src/home.js`):** `renderHome` dibuja la pestaña Inicio y Progreso se abre desde ahí (`setTab('progress')` deja marcada la pestaña Inicio). El mapa siempre se abre en el nivel actual y `mapIndex` es la lista de mundos.
- **Vista (v2.13):** `S.settings.view` guarda `{karen, board, size}`; `applyVista()` lo pasa a `<html>` como `data-vk`, `data-vb` y `data-vs`, y el CSS hace el resto. El tablero en medio necesita 1160 px de ancho (1440 px en Analizar); con menos, usa dos columnas. Con Karen oculta sus respuestas necesarias salen con `toast`. En la Escuela y el repertorio su texto nunca se oculta.
- **Laptops:** desde 1024 px de ancho siempre se usa el acomodo de computadora, aunque la ventana sea bajita; hay reglas para menos de 700 px de alto.
- **Análisis en vivo (v2.11, `src/live.js`):** `renderLive` lee `A.cps` mientras `openGame` lo llena, y `engine.onThink` da la jugada que el motor considera mejor en ese momento (flecha y lupa). Las marcas de la planilla son a primera vista (`lvMark`); la clasificación definitiva se calcula al terminar. No alarga el análisis: si el motor va rápido, el tablero acelera.
- **Pase de apoyo:** `hasPlus()` lee `supporters/{uid}` en Firestore (`until`, fecha en milisegundos o Timestamp). Las reglas solo dejan leerlo a su dueño y nadie lo escribe desde la app: lo escribe el creador cuando se confirma el pago (ver FIREBASE.md, paso 7). El enlace de pago va en `config/site.json` (`support.url`); la app le agrega `client_reference_id` (el uid) y `prefilled_email`, que entienden los Payment Links de Stripe. Sin enlace, el botón dice "Muy pronto".
- **Repaso espaciado:** `S.srs` guarda `[caja, cuándo vuelve]` por puzzle (`p:id`) y por error de tus partidas (`m:id`). Lo fallado vuelve en unas horas; acertarlo sube de caja (1, 3 y 7 días) y en la caja 3 sale de la lista. Mientras se está aprendiendo (caja 0) siempre sube; después, repasar antes de su día no sube de caja. El repertorio (`S.rep`) usa las mismas cajas.
- **Plan de hoy, meta y logros:** `S.plan` (tareas del día, se arma una vez al día con `planMake`), `S.week` (puzzles resueltos de lunes a domingo y la meta elegida), `S.cnt` (contadores) y `S.ach` (logro → fecha). `achCheck()` corre después de cada `save()`.
- **Jugar (`src/arena.js`):** `FREE_LV` son los 8 niveles de Karen (principiante heurístico, Stockfish con poca profundidad y `UCI_Elo` 1350/1550/1750). `S.play` guarda victorias, derrotas, tablas, victorias limpias (sin deshacer ni pistas), la partida en curso (con los relojes) y las últimas 5 en PGN. La jefa final es el duelo de `src/duel.js`, sin deshacer ni pistas.
- **Diagnóstico de todo el historial (v2.10):** `S.diag` (v2) ya no guarda partidas sueltas sino totales (`agg`), meses (`months`), las 40 más recientes (`recent`) y hasta dónde revisó (`newest`, `oldest`, `full`, `edge`). La primera vez revisa de la más nueva a la más vieja; "nuevas" revisa de la más vieja a la más nueva lo jugado después de `newest`, así nunca quedan huecos aunque pauses. El diagnóstico anterior (hasta 100 partidas) se convierte solo. Solo los errores de los últimos 120 días entran a tu práctica.
- En las prácticas, Karen juega como principiante en el nivel 0 (le gustan las capturas y a veces deja piezas) y con Stockfish en los niveles 1 a 4, eligiendo entre sus mejores jugadas con un margen que se achica en cada nivel.
- La clasificación de jugadas usa la probabilidad de ganar y la fórmula de precisión de Lichess.
  - Profundidades del analizador (v2.9): Rápido 14, Normal 18 y Profundo 22, con dos líneas del motor por posición. Si la jugada hecha no es una de las dos, se busca solo esa jugada desde la misma posición (`engine.analyze(fen, depth, 1, uci)`, que usa `searchmoves`) y se guarda en `A.pcs`; la caída se mide con lo más favorable entre esa búsqueda y la evaluación de la posición siguiente, así el "ruido" entre dos búsquedas no castiga una jugada casi igual de buena. Las partidas guardadas con otra versión del análisis (`av`, hoy `AN_VER = 3`) se vuelven a revisar.
  - **Brillante** (`isSacrifice`): jugada mejor o casi (caída < 3 %) que deja al menos una pieza tuya (no peón ni rey) que el rival puede ganar según un intercambio estático en la casilla calculado con jugadas legales (`seeOn`, respeta clavadas y piezas que se descubren), sin haber salvado ninguna de las que ya colgaban y arriesgando más de lo que capturaste. Cuenta entregar la pieza que mueves (Ab5+) y dejar otra colgada a propósito (g3 con el caballo de d4 atacado). No cuenta si es un contraataque en el que, aunque te coman la pieza, recuperas lo mismo con una amenaza que ya tenías (salvo que el rival esté en jaque), ni la misma pieza colgada dos jugadas seguidas.
  - **Gran jugada:** la mejor jugada cuando la segunda línea del motor pierde 15 % o más; una recaptura solo cuenta si castiga un error del rival.
- **Karen entrenadora** (`src/coach.js`): convierte en palabras lo que ya calculó el motor (evaluación, mejor jugada y las primeras 8 jugadas de su línea, que el análisis guarda en `A.pvs`).
  - `cIdea` describe una jugada con la jugada como sujeto ("captura su alfil que estaba sin defensa", "da jaque y ataca tu dama", "desarrolla tu caballo"); `cLine` juega una línea y cuenta el material cuando se calma (sin cortar un cambio a la mitad); `cWords` lo pone en palabras ("la dama", "la calidad", "un peón").
  - En el análisis (`cMoveComment`) comenta las jugadas tuyas y las de tu rival, con botones para ver en el tablero qué pasaba y cuál era la mejor línea. En las partidas del duelo habla Karen maestra en primera persona.
  - Los errores guardados para practicar (`S.mine`, hasta 200) llevan además la línea de la mejor jugada (`pv`), la respuesta del rival (`ref`), la evaluación después de tu jugada (`cpA`), la jugada anterior del rival (`ps`) y la jugada de la partida (`ply`); con eso Karen presenta el puzzle (`minePrompt`) y lo explica al terminar (`mineExplain`). Los errores de versiones anteriores, sin esas líneas, se explican de forma más simple.
  - **Diagnóstico:** trae hasta 100 partidas, las analiza a profundidad 12 (una línea) y de cada una guarda solo un resumen en `S.diag` (resultado, precisión, apertura, jugadas por fase y sus errores con tipo, fase y pieza perdida). Lo revisado se guarda partida por partida, así que se puede pausar o cerrar la app y seguir después; "Revisar partidas nuevas" solo analiza las que faltan. Al unir copias de la nube se queda el diagnóstico más reciente.
  - Fases: final cuando quedan 6 piezas o menos (sin contar peones ni reyes); antes de la jugada 12, apertura; lo demás, medio juego.
- **Modo infinito** (`startInfinite` en `src/app.js`): toma puzzles de todos los mundos sin repetir en la partida, nunca dos seguidos del mismo mundo y, si se puede, que no hayas visto. Empieza unos 250 puntos debajo de tu rating táctico (entre 550 y 1350) y la dificultad sube 22 puntos con cada acierto. Tres corazones por partida (no gasta las vidas del mapa); cada 5 resueltos subes de nivel y recuperas uno. Mueve el rating táctico igual que los niveles y guarda récord, nivel, mejor racha y total en `S.inf`.
- **El duelo de Karen** (`src/duel.js`): se abre cuando todos los niveles del mapa tienen al menos una estrella y todas las lecciones están hechas. La cinemática se ve una vez (`S.duel.seen`) y luego el duelo queda al final del mapa como nivel secreto. Las estrellas del mapa y de la Escuela sobre las posibles deciden el escalón de inicio: menos de 60 % Aprendiz (1000–1250), 60–69 % Estudiosa (1250–1500), 70–79 % Experta (1500–1750), 80–99 % Campeona (1750) y 100 % Maestra (2000). Vencer un escalón abre el siguiente; se puede practicar en los de abajo.
  - Fuerza: de Estudiosa para arriba, Stockfish con `UCI_LimitStrength` y `UCI_Elo` (`engine.play`, que deja el motor otra vez a fuerza completa en cuanto responde). La Aprendiz (debajo de 1320, el mínimo de Stockfish) busca a profundidad 5, elige entre sus 4 mejores jugadas con margen de 180 cp y el 17 % de las veces juega como principiante; en 60 partidas contra Stockfish con UCI_Elo 1320 sacó 24 % (unos 1120 de elo). Con el motor viejo (sin `UCI_Elo`) cada escalón se debilita a mano (`DUEL_FALLBACK`).
  - `S.duel` guarda el escalón vencido más alto, victorias/derrotas/tablas por escalón, la partida en curso (se puede salir y continuar) y las últimas 3 partidas en PGN para analizarlas. Al unir copias de la nube solo sube.
  - Karen maestra son las poses `pose-maestra-*.png` (blazer, falda y lentes rectangulares) con las caras serias `ojos-seria/orgullosa/concentrada` y `boca-recta/media-sonrisa/habla-seria`; los ánimos `m-…` de `MASCOT.master` dicen qué pose y qué cara lleva cada momento. Solo se cargan cuando el duelo está abierto.
- La música se genera en el navegador: en Inicio, un loop de bossa con piano eléctrico (síntesis FM), vibráfono, bajo, escobillas y reverberación; en la Escuela, un lo-fi para estudiar (Rhodes, bajo, batería con swing, kalimba y crujido de vinilo); en el duelo, un tema en re menor (cuerdas, arpegio grave de piano, timbales y campana) que baja de volumen mientras juegas. Al cambiar de pestaña una baja y entra la otra.
- Las frases de Karen salen de listas en `src/lessons.js` y no se repiten hasta agotar cada lista.
- La mascota es el dibujo `assets/mascota/base.png` (o la pose del gesto) con capas encima, en este orden: ojos, boca, lentes, accesorios y reacciones (estas dos últimas en SVG), más animaciones CSS para el cuerpo.
  - Los ojos (`ojos-*.png`) y la boca (`boca-*.png`) son PNG transparentes **del mismo tamaño que `base.png`**: solo tienen pixeles donde cambia la cara, así que se ponen en (0, 0) sin calcular posiciones.
  - `MASCOT.faces` en `src/app.js` dice qué ojos y qué boca lleva cada ánimo (`null` = como en el dibujo original). Como ojos y boca van separados, Karen parpadea (`ojos-cerrados`) y mueve la boca al hablar (`boca-habla`, con pausas en comas y puntos) sin perder la expresión. Con movimiento reducido no parpadea y la boca solo se queda abierta mientras escribe.
  - Para una expresión nueva: agrega el PNG con el mismo tamaño, su nombre en `MASCOT.eyes` o `MASCOT.mouths` y úsalo en `MASCOT.faces`.
  - **Gestos:** cada gesto es una pose de cuerpo completo (`pose-*.png`) dibujada a partir del dibujo de Karen, con su cabeza original pegada en el mismo lugar que en `base.png`, así que ojos, boca, parpadeo y lentes encajan igual en todas. Miden 620 × 1162 y empiezan en (−100, −60) del dibujo (`MASCOT.posebox`): los brazos pueden salirse del dibujo original.
  - `MASCOT.poses` dice qué pose lleva cada ánimo; si hay varias se turnan sin repetir (feliz: puño de un lado, del otro o pulgar arriba). "Explica" (`point`) usa `pose-explica-arriba` o `pose-explica-abajo` según si lo que explica (lo resaltado del tutorial, el tablero, el botón de la tarjeta) queda arriba o abajo del hombro. La lupa (`magnifier`) usa `pose-lupa`.
  - Al cambiar de gesto la pose nueva entra con un fundido corto (0.12 s) y luego se desvanece la anterior, junto con el saltito o el balanceo del cuerpo de cada ánimo. Con movimiento reducido cambia sin fundido.
  - Los generadores de estas capas no van en el repositorio (el dibujo de Karen no es GPL).
  - Los lentes son una capa (`lentes.png`) inclinada igual que la cabeza, con el puente y las patitas por detrás del pelo. En modo oscuro, las reacciones y accesorios llevan debajo una copia con contorno claro (`halo`), para que la tinta no se pierda contra el fondo.
  - Las piernas no se mueven: en la app Karen siempre se ve de los muslos para arriba.
