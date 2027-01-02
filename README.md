<p align="center">
  <img src="assets/favicon.svg" width="72" alt="">
</p>

<h1 align="center">De Peón a Rey</h1>

<p align="center">
  Entrenador de ajedrez gratuito, en español y sin anuncios.<br>
  Aprende desde cero con Karen, entrena táctica por niveles y revisa tus partidas con Stockfish, todo en el navegador.
</p>

<p align="center">
  <a href="https://jorgepizanosaucedo-crypto.github.io/de-peon-a-rey/"><strong>Abrir la app</strong></a>
</p>

<p align="center">
  <a href="https://github.com/jorgepizanosaucedo-crypto/de-peon-a-rey/actions/workflows/pruebas.yml"><img src="https://github.com/jorgepizanosaucedo-crypto/de-peon-a-rey/actions/workflows/pruebas.yml/badge.svg" alt="Estado de las pruebas"></a>
</p>

<p align="center">
  <a href="README.en.md">Read this in English</a>
</p>

<p align="center">
  <img src="screenshots/recorrido.gif" alt="Recorrido: desde Inicio se abre un nivel, se resuelve un puzzle de defensa y empieza una partida contra Karen">
</p>

Juego ajedrez, tengo unos 600 de elo y quiero llegar a 1500. Hice esta app para entrenar justo lo que me falta. La uso mucho, y de ahí sale lo que le voy agregando.

## Qué hace

**Aprender.** La Escuela de Karen tiene 56 lecciones en 11 bloques, desde cómo se mueve cada pieza hasta aperturas, finales y planes del medio juego. Karen explica, tú practicas en el tablero y al final juegas contra ella.

**Entrenar.** Un mapa de 8 mundos y 138 niveles con 1950 puzzles. Lo que fallas vuelve en 1, 3 y 7 días hasta que lo dominas. También hay reto diario, modo infinito, puzzles de defensa, repertorio de aperturas y visión de tablero.

**Jugar.** Partidas completas contra Karen en 8 niveles, de principiante a unos 1750 de elo, con reloj, pistas y deshacer. Al final del camino espera un nivel secreto.

**Analizar.** Trae tus partidas de Chess.com o Lichess, o pega un PGN. Stockfish califica cada jugada y Karen te explica qué pasó y cuál era la mejor.

<p align="center">
  <img src="screenshots/analisis-en-vivo.gif" alt="Stockfish revisa la partida de la ópera de Morphy: la lupa sigue la jugada que está pensando, aparece una jugada brillante y termina en mate">
</p>

<p align="center"><em>Análisis en vivo de la partida de la ópera (Morphy, París, 1858).</em></p>

**Saber en qué fallas.** El diagnóstico revisa todo tu historial, por partes si es largo, y te dice qué errores repites, en qué fase fallas, cómo te va con cada apertura y si vas mejorando mes a mes. Cada error se vuelve un puzzle tuyo.

**Volver mañana.** Plan de hoy, racha, meta de la semana, 30 logros y un rango que sube de Peón a Rey.

<table>
  <tr>
    <td><img src="screenshots/inicio.png" alt="Inicio con el siguiente nivel, el plan de hoy, el reto diario y el modo infinito"></td>
    <td><img src="screenshots/mapa.png" alt="Mapa con la lista de mundos y el sendero de niveles"></td>
  </tr>
  <tr>
    <td><img src="screenshots/leccion.png" alt="Lección de la apertura escocesa explicada por Karen"></td>
    <td><img src="screenshots/partida.png" alt="Partida contra Karen con las jugadas anotadas junto al tablero"></td>
  </tr>
  <tr>
    <td><img src="screenshots/analisis.png" alt="Revisión de una partida con una jugada brillante y el resumen"></td>
    <td><img src="screenshots/progreso.png" alt="Progreso con el rango, el rating táctico y la precisión por tema"></td>
  </tr>
</table>

En el teléfono funciona igual, también en modo oscuro y sin conexión. Se puede instalar como app.

<p align="center">
  <img src="screenshots/celular.png" alt="Inicio, mapa, puzzle y progreso en un teléfono, en modo claro y oscuro">
</p>

<sub>El avance de las capturas es de un perfil de demostración. Se generan con <code>python tools/capturas.py</code>.</sub>

## Cómo está hecho

HTML, CSS y JavaScript sin frameworks. Un script en Python junta los archivos de `src/` en una página estática que publica GitHub Pages.

```mermaid
flowchart LR
  subgraph Navegador
    UI[Interfaz y tablero propio]
    SF[Stockfish 17.1 en WebAssembly]
    LS[(Progreso local)]
    SW[Service worker]
  end
  UI <-->|Web Worker| SF
  UI <--> LS
  UI --- SW
  UI -->|tus partidas| API[Chess.com y Lichess]
  UI <-->|cuenta opcional| FB[(Firebase)]
```

| Parte | Con qué |
|---|---|
| Motor | Stockfish 17.1 en WebAssembly, dentro de un Web Worker |
| Tablero y animaciones | DOM, SVG y Web Animations API, sin librerías |
| Sonido y música | Web Audio API con grabaciones de instrumentos y piezas reales |
| Sin conexión | Service worker con aviso de versión nueva |
| Cuentas (opcionales) | Firebase Auth y Firestore |
| Pruebas | Playwright: más de 200 comprobaciones sobre la app real, en cada push |

El código está separado por lo que hace:

```
src/nucleo/     tablero, motor, progreso guardado y arranque
src/practica/   mapa, puzzles, modo infinito y rutina diaria
src/escuela/    lecciones
src/jugar/      partidas contra Karen, repertorio y visión de tablero
src/analisis/   revisión de partidas y variantes
src/karen/      la mascota y sus explicaciones
src/perfil/     Inicio, Progreso, cuentas y tutorial
src/sonido/     efectos y música
src/estilos/    hojas de estilo
```

En cada push, GitHub Actions revisa el estilo del código, las lecciones y la app completa.

## Retos técnicos

**Decidir cuándo una jugada es brillante.** No basta con que sea la mejor: tiene que entregar algo. La app compara qué piezas quedan en peligro antes y después de mover, resolviendo los cambios en cada casilla solo con jugadas legales, y mide la jugada hecha con una búsqueda aparte del motor.

**Revisar cientos de partidas sin servidor.** El diagnóstico corre en el navegador de quien lo usa. Guarda dos marcas, la partida más nueva y la más vieja ya revisadas, y avanza desde ahí en las dos direcciones. Se puede pausar o cerrar la página y sigue sin repetir ni saltarse partidas.

**Unir el progreso de dos dispositivos.** Quedarse con la copia más reciente borraba avance: un teléfono casi vacío podía pisar meses de práctica. Ahora gana la copia con más avance y de la otra se rescata todo lo que solo puede subir, como estrellas, lecciones y logros.

**Una página que solo ejecuta su propio código.** La política de seguridad (CSP) lleva la huella del script, calculada en cada build. Si alguien inyecta otro script, el navegador no lo corre.

**1950 puzzles con una sola respuesta correcta.** Se generan y se revisan con Stockfish para que no haya dos soluciones buenas. Las posiciones de la Escuela pasan por la misma revisión.

**Que quepa en cualquier pantalla.** Una prueba abre cada sección en 12 tamaños, de 360 px a 2560 px de ancho, y falla si algo se encima, queda pegado o se sale.

## Correrlo en tu computadora

```bash
git clone https://github.com/jorgepizanosaucedo-crypto/de-peon-a-rey.git
cd de-peon-a-rey
python tools/build.py
python -m http.server 8000 --directory docs
```

Abre http://localhost:8000. La guía completa (pruebas, generar puzzles, publicar tu copia) está en [`DESARROLLO.md`](DESARROLLO.md) y el historial de versiones en [`CHANGELOG.md`](CHANGELOG.md).

## Estado

La 2.13 es la versión estable. El proyecto está terminado por ahora: funciona completo y no hay cambios grandes planeados.

## Seguridad y privacidad

Sin anuncios, analíticas ni cookies. Sin cuenta, tu progreso no sale de tu navegador. Detalles en [`SECURITY.md`](SECURITY.md).

## Autor

Hecho por **Jorge Luis Pizano Saucedo** ([@jorgepizanosaucedo-crypto](https://github.com/jorgepizanosaucedo-crypto)), estudiante de ingeniería en la Universidad de Colima. Instagram: [@j_pizano0](https://instagram.com/j_pizano0).

Karen, la mascota, fue ilustrada por **Karen**.

## Créditos y licencias

- Código de De Peón a Rey © 2026 Jorge Luis Pizano Saucedo, bajo GPLv3 ([`LICENSE`](LICENSE)), la misma licencia de Stockfish.
- Karen (personaje e ilustración): todos los derechos reservados, no está bajo la GPLv3 ([`assets/mascota/LICENSE.txt`](assets/mascota/LICENSE.txt)).
- [Stockfish](https://stockfishchess.org/) y [stockfish.js](https://github.com/nmrugg/stockfish.js): GPLv3.
- [chess.js](https://github.com/jhlywa/chess.js): BSD-2. [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk): Apache-2.0.
- Piezas Cburnett, vía cm-chessboard: CC BY-SA 3.0.
- Nombres de aperturas de [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings): CC0.
- Sonidos: grabaciones CC0 de [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), [Kenney](https://kenney.nl), OpenGameArt y Freesound (detalle en [`assets/sonidos/LICENSE.txt`](assets/sonidos/LICENSE.txt)).
- Tipografías Shantell Sans, Atkinson Hyperlegible e IBM Plex Mono: SIL Open Font License.
