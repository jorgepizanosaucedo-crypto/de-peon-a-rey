"""Pruebas de punta a punta de De Peón a Rey con la app real (Playwright + Chromium).

  python -m http.server 8000 --directory docs     # en otra terminal
  python tests/e2e.py                             # todas
  python tests/e2e.py vidas arena                 # solo algunas

Cubren: vidas y abandono, Pase de apoyo, repaso espaciado, plan de hoy, partidas contra Karen (deshacer, pistas,
reloj), la jefa final sin deshacer, visión de tablero, repertorio, reto entre amigos, variantes en el análisis,
diagnóstico de todo el historial (con Chess.com simulado), logros, temas y teclado, y que no haya errores ni
violaciones de la CSP. También los espacios de cada pantalla (espacios.js) y los sonidos.
"""

import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from helpers import BASE, Checks, base_state, errors, open_app, poll  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = Checks()

# ---------------------------------------------------------------- utilidades de puzzles
WAIT_TURN = "session && st && !st.over && (st.p.personal || st.p.type === 'threat' ? true : st.step >= 1) && board.interactive"
WRONG = """(() => { const sol = st.p.moves[st.step]; const m = game.moves({ verbose: true }).find(x => x.from + x.to + (x.promotion || '') !== sol && !(() => { const g = new Chess(game.fen()); g.move(x); return g.in_checkmate(); })()); onUserMove(m.from, m.to, m.promotion); return m.from + m.to; })()"""
RIGHT = (
    "(() => { const u = st.p.moves[st.step]; onUserMove(u.slice(0, 2), u.slice(2, 4), u[4]); return u; })()"
)


def fail_puzzle(page):
    poll(page, "session && st && !st.over && (st.p.type === 'threat' ? st.phase === 'spot' : true)", 10)
    if page.evaluate("st.p.type === 'threat'"):
        for _ in range(2):
            page.evaluate(
                "onPick(['a1','h1','a8','h8','d4','e5'].find(q => ![st.p.threat.slice(0, 2), st.p.threat.slice(2, 4), st.kingSq].includes(q)))"
            )
            page.wait_for_timeout(150)
        poll(page, "st.phase === 'defend' && board.interactive", 6)
        for _ in range(2):
            page.evaluate(
                "(() => { const m = game.moves({ verbose: true }).find(x => !st.p.ok.includes(x.from + x.to + (x.promotion || ''))); onUserMove(m.from, m.to, m.promotion); })()"
            )
            page.wait_for_timeout(700)
        poll(page, "st.over && session.results[session.i] === 0", 15)
        return
    poll(page, WAIT_TURN)
    page.evaluate(WRONG)
    poll(page, "!st.busy && board.interactive || st.over")
    page.evaluate(WRONG) if not page.evaluate("st.over") else None
    poll(page, "st.over && session.results[session.i] === 0", 15)


def solve_puzzle(page):
    poll(page, "session && st && !st.over && (st.p.type === 'threat' ? st.phase === 'spot' : true)", 10)
    if page.evaluate("st.p.type === 'threat'"):
        page.evaluate("onPick(st.p.threat.slice(0, 2))")
        poll(page, "st.phase === 'defend' && board.interactive", 6)
        page.evaluate("(() => { const u = st.p.ok[0]; onUserMove(u.slice(0, 2), u.slice(2, 4), u[4]); })()")
        poll(page, "st.over", 6)
        return
    poll(page, WAIT_TURN)
    while not page.evaluate("st.over"):
        poll(page, "st.over || (board.interactive && !st.busy)")
        if page.evaluate("st.over"):
            break
        page.evaluate(RIGHT)
        page.wait_for_timeout(700)


# ---------------------------------------------------------------- pruebas
def t_vidas(b):
    print("\n[vidas y abandono]")
    ctx, page = open_app(b, base_state())
    C(page.evaluate("MAX_LIVES === 5 && LIFE_MS === 30 * 60 * 1000"), "5 vidas, una cada 30 minutos")
    page.evaluate("startLevel('mate1', 0)")
    fail_puzzle(page)
    C(page.evaluate("S.lives") == 4, "fallar un puzzle de un nivel quita una vida (5 → 4)")
    C(page.evaluate("!!document.querySelector('.hb-fx')"), "el corazón se rompe en pantalla")
    page.evaluate("nextPuzzle()")
    poll(page, WAIT_TURN)
    page.click("#view-play .play-head .icon-btn")
    C(page.is_visible(".modal"), "salir a la mitad pide confirmar")
    C("pierdes una vida" in page.inner_text(".modal"), "el aviso dice que cuesta una vida")
    page.click(".modal .btn:has-text('Salir y perder')")
    page.wait_for_timeout(400)
    C(
        page.evaluate("S.lives") == 3 and page.evaluate("session === null"),
        "salir y confirmar quita otra vida (4 → 3)",
    )
    # cerrar la pestaña a la mitad: al volver se cobra la vida
    page.evaluate("startLevel('mate1', 0)")
    poll(page, WAIT_TURN)
    page.evaluate(WRONG)
    page.wait_for_timeout(300)
    C(page.evaluate("!!S.run"), "el nivel queda marcado como empezado")
    page.reload()
    page.wait_for_timeout(1800)
    C(
        page.evaluate("S.lives") == 2 and page.evaluate("S.run === null"),
        "recargar a la mitad de un nivel cuesta una vida (3 → 2)",
    )
    # abrir y salir sin jugar no cuesta
    page.evaluate("startLevel('mate1', 1)")
    poll(page, WAIT_TURN)
    page.click("#view-play .play-head .icon-btn")
    page.wait_for_timeout(300)
    C(
        not page.is_visible(".modal") and page.evaluate("S.lives") == 2,
        "salir sin haber movido no cuesta vida",
    )
    # sin vidas: no se puede empezar un nivel y aparecen las opciones
    page.evaluate("S.lives = 0; S.livesTs = Date.now(); save(); startLevel('mate1', 0)")
    page.wait_for_timeout(300)
    C(page.is_visible(".nl-card"), "sin vidas aparece la pantalla de opciones")
    C("30 minutos" in page.inner_text(".nl-card"), "dice que se recupera una cada 30 minutos")
    C(page.evaluate("session === null"), "y el nivel no empieza")
    page.keyboard.press("Escape")
    # se recupera con el tiempo
    page.evaluate("S.livesTs = Date.now() - 31 * 60 * 1000; syncLives()")
    C(page.evaluate("S.lives") == 1, "a los 30 minutos regresa una vida")
    # el modo infinito usa una vida
    page.evaluate("S.lives = 3; save(); startInfinite()")
    C(
        page.evaluate("S.lives") == 2 and page.evaluate("session && session.kind === 'infinite'"),
        "empezar el modo infinito usa una vida",
    )
    page.evaluate("exitSession()")
    # quedarse sin vidas a la mitad termina el nivel
    page.evaluate("S.lives = 1; save(); startLevel('mate1', 2)")
    fail_puzzle(page)
    C(page.evaluate("session.outOfLives === true"), "sin vidas a la mitad, el nivel se corta")
    page.evaluate("nextPuzzle()")
    page.wait_for_timeout(500)
    C("sin vidas" in page.inner_text("#view-play").lower(), "el resultado dice que te quedaste sin vidas")
    # el repaso, el reto diario y tus errores no gastan vidas
    page.evaluate("S.lives = 2; save(); startReview()")
    if page.evaluate("!!session"):
        fail_puzzle(page)
        C(page.evaluate("S.lives") == 2, "fallar en el repaso no gasta vidas")
        page.evaluate("exitSession()")
    C(not errors(page), "sin errores en la consola: " + "; ".join(errors(page))[:300])
    ctx.close()


def t_plus(b):
    print("\n[Pase de apoyo]")
    st = base_state(owner="uid-prueba", account={"provider": "firebase", "email": "a@b.c"})
    init = "localStorage.setItem('peonarey.plus', JSON.stringify({ uid: 'uid-prueba', until: Date.now() + 864e5 * 20 }));"
    ctx, page = open_app(b, st, extra_init=init)
    C(page.evaluate("hasPlus()"), "el pase guardado se reconoce")
    C(page.is_visible(".plus-chip"), "la ficha de vidas muestra ∞")
    page.evaluate("startLevel('mate1', 0)")
    fail_puzzle(page)
    C(page.evaluate("S.lives") == 5, "con el pase, fallar no quita vidas")
    page.click("#view-play .play-head .icon-btn")
    page.wait_for_timeout(300)
    C(
        not page.is_visible(".modal") and page.evaluate("session === null"),
        "con el pase, salir a la mitad no pregunta ni cobra",
    )
    page.evaluate("openSupport()")
    C(
        page.is_visible(".sp-card") and "Ya tienes el Pase" in page.inner_text(".sp-card"),
        "la pantalla del pase dice que ya lo tienes",
    )
    page.keyboard.press("Escape")
    # pase de otra cuenta: no cuenta
    page.evaluate("PLUS.uid = 'otra'")
    C(not page.evaluate("hasPlus()"), "el pase de otra cuenta no se aplica")
    page.evaluate("PLUS = null; openSupport()")
    C("Muy pronto" in page.inner_text(".sp-card"), "sin enlace de pago configurado dice 'Muy pronto'")
    C(not errors(page), "sin errores")
    ctx.close()


def t_repaso(b):
    print("\n[repaso espaciado y plan de hoy]")
    ctx, page = open_app(b, base_state())
    page.evaluate("startLevel('mate1', 0)")
    fail_puzzle(page)
    pid = page.evaluate("st.p.id")
    C(
        page.evaluate(f"S.review.includes('{pid}') && srsDue('p:{pid}')"),
        "el puzzle fallado entra al repaso para hoy",
    )
    page.evaluate("exitSession()")
    page.wait_for_timeout(300)
    if page.is_visible(".modal"):
        page.click(".modal .btn:has-text('Salir y perder')")
    page.evaluate("startReview()")
    C(
        page.evaluate(f"session.kind === 'review' && session.puzzles[0].id === '{pid}'"),
        "el repaso empieza por lo que toca hoy",
    )
    solve_puzzle(page)
    C(
        page.evaluate(f"srsGet('p:{pid}')[0] === 1 && srsGet('p:{pid}')[1] > Date.now() + 12 * 36e5"),
        "al acertarlo sube de caja y vuelve mañana",
    )
    C(page.evaluate(f"!srsDue('p:{pid}')"), "ya no toca hoy")
    # simulamos los días: caja 3 acertada → sale
    page.evaluate(f"S.srs['p:{pid}'] = [3, Date.now() - 1000]")
    C(page.evaluate(f"srsHit('p:{pid}', true) === true"), "acertarlo en la última caja lo saca del repaso")
    page.evaluate("leaveSession()")
    # plan de hoy
    C(page.evaluate("planToday().t.length >= 3"), "el plan de hoy tiene al menos 3 tareas")
    page.evaluate("planToday().t.forEach(x => planMark(x.k))")
    page.wait_for_timeout(1700)
    C(
        page.evaluate("S.plan.all === true && S.cnt.plans === 1"),
        "completar todas las tareas cuenta un plan completo",
    )
    page.evaluate("setTab('home')")
    page.wait_for_timeout(400)
    C(page.is_visible(".plan.all"), "la tarjeta del plan se ve completa")
    # meta semanal
    page.evaluate("S.week = null; weekState().goal = 25; weekAdd(25)")
    C(page.evaluate("S.week.hit && S.cnt.weeks === 1"), "la meta de la semana se cumple y se cuenta")
    C(not errors(page), "sin errores")
    ctx.close()


def t_arena(b):
    print("\n[Jugar: partidas contra Karen]")
    ctx, page = open_app(b, base_state())
    page.click('.tab[data-tab="arena"]')
    page.wait_for_timeout(500)
    C(page.is_visible(".pl-card") and page.locator(".pl-lv").count() == 8, "8 niveles de Karen")
    C(page.is_visible(".boss-card.locked"), "la jefa final está bloqueada al principio")
    # nivel 1 (principiante, sin motor), con blancas
    page.evaluate("S.play.lvl = 0; S.play.color = 'w'; S.play.clock = 0; save(); renderArena()")
    page.click(".pl-card .btn.primary")
    poll(page, "PL && PL.kind === 'game' && PL.board.interactive")
    page.evaluate("PL.board.onMove('e2', 'e4')")
    poll(page, "PL.g.history().length === 2", 10)
    C(True, "Karen responde a tu jugada")
    C(
        page.evaluate("S.play.cur && S.play.cur.moves.split(' ').length === 2"),
        "la partida se guarda jugada a jugada",
    )
    page.click("#view-game .ls-acts .btn:has-text('Deshacer')")
    page.wait_for_timeout(400)
    C(
        page.evaluate("PL.g.history().length === 0 && PL.undos === 1"),
        "Deshacer regresa tu jugada y la de Karen",
    )
    page.evaluate("PL.board.onMove('d2', 'd4')")
    poll(page, "PL.g.history().length === 2", 10)
    # salir y continuar
    page.click("#view-game .ls-head .icon-btn")
    page.click(".modal .btn:has-text('Salir')")
    page.wait_for_timeout(400)
    C(
        page.is_visible(".pl-card") and "Continuar" in page.inner_text(".pl-card"),
        "al salir, la partida queda para continuar",
    )
    page.click(".pl-card .btn.primary:has-text('Continuar')")
    poll(page, "PL && PL.kind === 'game' && PL.g.history().length === 2 && PL.board.interactive")
    C(True, "la partida continúa donde se quedó")
    # rendirse → resultado → analizar
    page.click("#view-game .ls-acts .btn:has-text('Rendirse')")
    page.click(".modal .btn:has-text('Rendirme')")
    poll(page, "PL && PL.kind === 'result'", 8)
    C(
        page.evaluate("S.play.l[0] === 1 && S.play.cur === null && S.play.last.length === 1"),
        "rendirse cuenta una derrota y guarda la partida",
    )
    C(
        page.is_visible("#view-game .btn:has-text('Analizar la partida')"),
        "el resultado ofrece analizar la partida",
    )
    # Karen con motor (nivel 6, UCI_Elo) y reloj
    page.evaluate("plStart(5, 'b', 1)")
    poll(page, "PL && PL.kind === 'game' && PL.g.history().length === 1 && PL.board.interactive", 40)
    C(True, "Karen nivel 6 (Stockfish con fuerza limitada) abre con blancas")
    page.wait_for_timeout(1300)
    shown = page.inner_text(".pl-clock.b b")
    C(
        page.evaluate(
            "document.querySelector('.pl-clock.run').dataset.c === 'b' && PL.t.w > 300000 - 5000 + 3000 - 1"
        )
        and shown < "5:00",
        f"con reloj: corre el tuyo ({shown}) y a Karen se le sumó su incremento",
    )
    # tiempo agotado
    page.evaluate("PL.t.b = 50; PL.turnAt = Date.now()")
    poll(page, "PL && PL.kind === 'result'", 8)
    C(
        page.evaluate("S.play.l[5] === 1") and "tiempo" in page.inner_text("#view-game").lower(),
        "si se acaba tu tiempo, pierdes",
    )
    # pista
    page.evaluate("plStart(2, 'w', 0)")
    poll(page, "PL && PL.kind === 'game' && PL.board.interactive", 20)
    page.click("#view-game .ls-acts .btn:has-text('Pista')")
    poll(page, "PL.hints === 1", 20)
    C(
        page.evaluate("PL.board.svg.querySelectorAll('path, line, g').length > 0"),
        "la pista dibuja la flecha de la mejor jugada",
    )
    # victoria limpia por mate (posición forzada)
    page.evaluate(
        """(() => { PL.g.load('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'); PL.board.setPosition(PL.g.fen()); PL.hints = 0; PL.undos = 0; })()"""
    )
    page.evaluate("PL.board.onMove('a1', 'a8')")
    poll(page, "PL && PL.kind === 'result'", 8)
    C(
        page.evaluate("S.play.w[2] === 1 && S.play.cw[2] === 1"),
        "ganar sin ayudas cuenta como victoria limpia",
    )
    C(
        page.is_visible("#view-game .btn:has-text('Subir al nivel 4')"),
        "después de ganar ofrece subir de nivel",
    )
    C(not errors(page), "sin errores")
    ctx.close()


def t_jefa(b):
    print("\n[la jefa final: sin deshacer]")
    # todo completo: el duelo está disponible
    st = base_state()
    ctx, page = open_app(b, st)
    page.evaluate("""(() => { for (const k of WORLDS) levelsOf(k).forEach((_, i) => { S.levels[k + '-' + i] = 3; });
      for (const { l } of schAll()) S.school.done[l.id] = 3; S.duel.seen = true; save(); setTab('arena'); })()""")
    page.wait_for_timeout(500)
    C(
        page.is_visible(".boss-card:not(.locked)") and "Karen maestra" in page.inner_text(".boss-card"),
        "al terminar todo, la jefa final se desbloquea",
    )
    page.click(".boss-card .boss-btn")
    page.wait_for_timeout(500)
    page.click("#view-duel .btn.brass.big")
    poll(page, "DU && DU.mode === 'game' && DU.board", 30)
    labels = page.inner_text("#view-duel .ls-acts")
    C("Deshacer" not in labels and "Pista" not in labels, "contra Karen maestra no hay deshacer ni pistas")
    page.keyboard.press("Control+z")
    page.wait_for_timeout(200)
    C(page.evaluate("DU && DU.mode === 'game'"), "Ctrl+Z no hace nada en el duelo")
    C(not errors(page), "sin errores")
    ctx.close()


def t_vision(b):
    print("\n[visión de tablero]")
    ctx, page = open_app(b, base_state())
    page.evaluate("setTab('arena')")
    page.wait_for_timeout(300)
    page.click(".ar-mini:has-text('Visión')")
    C(page.is_visible(".vis-board .board-wrap.nocoords"), "el tablero sin coordenadas")
    page.click(".vis-go .btn")
    poll(page, "PL.on === true", 6)
    for _ in range(6):
        page.evaluate("visPick(PL.cur)")
    page.evaluate("visPick(PL.cur === 'a1' ? 'h8' : 'a1')")
    C(page.evaluate("PL.score === 6"), "cada casilla correcta suma (6 de 7)")
    page.evaluate("visEnd()")
    page.wait_for_timeout(300)
    C(page.evaluate("S.vis.c === 6"), "el récord se guarda")
    page.evaluate("visOpen('color')")
    page.click(".vis-go .btn")
    poll(page, "PL.on === true", 6)
    page.evaluate("visAnswer(visDark(PL.cur))")
    page.wait_for_timeout(300)
    C(page.evaluate("PL.score === 1"), "modo clara u oscura: acierto")
    C(
        page.evaluate("visDark('a1') && !visDark('h1') && visDark('h8') && !visDark('a8')"),
        "a1 y h8 oscuras, h1 y a8 claras",
    )
    C(not errors(page), "sin errores")
    ctx.close()


def t_repertorio(b):
    print("\n[repertorio]")
    ctx, page = open_app(b, base_state())
    C(page.evaluate("repList().length") >= 15, "las aperturas de la Escuela forman el repertorio")
    page.evaluate("repTrain(repList().find(r => r.side === 'w').id)")
    poll(page, "PL && PL.kind === 'rep' && PL.board.interactive", 6)
    # un error y luego la línea completa
    page.evaluate(
        "(() => { const g = new Chess(PL.g.fen()); const exp = PL.r.sans[PL.i]; const m = g.moves({ verbose: true }).find(x => x.san !== exp); PL.board.onMove(m.from, m.to); })()"
    )
    C(page.evaluate("PL.errs === 1 && PL.i === 0"), "una jugada fuera de la línea no avanza")
    for _ in range(40):
        if page.evaluate("PL.over"):
            break
        poll(page, "PL.over || PL.board.interactive", 6)
        if page.evaluate("PL.over"):
            break
        page.evaluate(
            "(() => { const m = new Chess(PL.g.fen()).move(PL.r.sans[PL.i]); PL.board.onMove(m.from, m.to, m.promotion); })()"
        )
        page.wait_for_timeout(80)
    C(page.evaluate("PL.over"), "se completa la línea")
    C(page.evaluate("S.rep[PL.r.id].b === 0"), "con errores, la línea vuelve pronto (caja 0)")
    page.evaluate("repTrain(PL.r.id)")
    poll(page, "PL && PL.kind === 'rep' && PL.board.interactive", 6)
    for _ in range(40):
        poll(page, "PL.over || PL.board.interactive", 6)
        if page.evaluate("PL.over"):
            break
        page.evaluate(
            "(() => { const m = new Chess(PL.g.fen()).move(PL.r.sans[PL.i]); PL.board.onMove(m.from, m.to, m.promotion); })()"
        )
        page.wait_for_timeout(80)
    C(page.evaluate("S.rep[PL.r.id].b === 1"), "perfecta: sube a la caja 1 y vuelve mañana")
    C(not errors(page), "sin errores")
    ctx.close()


def t_reto(b):
    print("\n[reto entre amigos]")
    ctx, page = open_app(b, base_state())
    page.evaluate("retoNew()")
    C(
        page.evaluate("session && session.kind === 'reto' && session.puzzles.length === 5"),
        "crear un reto: 5 puzzles",
    )
    ids = page.evaluate("session.reto.ids")
    link = page.evaluate("retoLink(session.reto.ids, 4.5, 83000)")
    R = page.evaluate(f"retoParse('#' + {json.dumps(link)}.split('#')[1])")
    C(
        R and R["ids"] == ids and R["pts"] == 4.5 and R["secs"] == 83,
        "el enlace lleva los puzzles y el resultado",
    )
    page.evaluate("leaveSession()")
    ctx.close()
    ctx, page = open_app(b, base_state(), url=link)
    poll(page, "!!document.querySelector('.modal')", 6)
    C("te reta" in page.inner_text(".modal"), "abrir el enlace muestra el reto del amigo")
    page.click(".modal .btn.primary")
    C(
        page.evaluate("session.kind === 'reto' && session.reto.from.name === 'Prueba'"),
        "aceptar el reto empieza los mismos 5 puzzles",
    )
    for _ in range(5):
        solve_puzzle(page)
        page.evaluate("nextPuzzle()")
        page.wait_for_timeout(300)
    poll(page, "!session", 6)
    C(
        "Le ganaste" in page.inner_text("#view-play") or "Empate" in page.inner_text("#view-play"),
        "el resultado compara con tu amigo",
    )
    C(not errors(page), "sin errores")
    ctx.close()


def t_variantes(b):
    print("\n[análisis: probar otras jugadas]")
    ctx, page = open_app(b, base_state())
    page.evaluate("setTab('analyze')")
    page.wait_for_timeout(300)
    page.evaluate(
        "openGame(Object.assign({ id: 'sample', label: 'Partida de ejemplo' }, JSON.parse(document.getElementById('sample-game').textContent)))"
    )
    poll(page, "AZ.analysis && AZ.analysis.done && azBoard", 120)
    page.evaluate("goto(0)")
    page.evaluate("azBoard.onMove('a2', 'a3')")
    poll(page, "AZ.var && AZ.var.best", 40)
    C(
        page.is_visible(".az-var") and "Variante" in page.inner_text(".az-var"),
        "mover otra pieza abre una variante",
    )
    C(
        page.evaluate("!!AZ.var.best") and "mejor" in page.inner_text(".az-var-ev"),
        "Stockfish evalúa la variante en vivo y dice la mejor",
    )
    page.click(".az-var .btn:has-text('Jugar la mejor')")
    poll(page, "AZ.var && AZ.var.sans.length === 2", 10)
    C(True, "'Jugar la mejor' agrega la jugada del motor")
    page.keyboard.press("ArrowLeft")
    page.wait_for_timeout(200)
    C(page.evaluate("AZ.var && AZ.var.i === 1"), "la flecha izquierda regresa dentro de la variante")
    page.click(".az-var .btn:has-text('Volver a la partida')")
    page.wait_for_timeout(200)
    C(page.evaluate("AZ.var === null && AZ.idx === 0"), "volver a la partida")
    first = page.evaluate("AZ.analysis.ucis[0]")
    page.evaluate(f"azBoard.onMove('{first[:2]}', '{first[2:4]}')")
    page.wait_for_timeout(200)
    C(page.evaluate("AZ.var === null && AZ.idx === 1"), "jugar la jugada de la partida avanza normal")
    C(not errors(page), "sin errores")
    ctx.close()


def cc_mock(ctx, months):
    """Chess.com simulado: months = {'2026/11': [partidas], ...}"""
    pgn = open(os.path.join(ROOT, "tests", "jorge_game.pgn"), encoding="utf-8").read()

    def handler(route):
        u = route.request.url
        if u.endswith("/games/archives"):
            return route.fulfill(
                json={
                    "archives": [f"https://api.chess.com/pub/player/prueba/games/{k}" for k in sorted(months)]
                }
            )
        if u.endswith("/stats"):
            n = sum(len(v) for v in months.values())
            return route.fulfill(json={"chess_blitz": {"record": {"win": n, "loss": 0, "draw": 0}}})
        k = "/".join(u.split("/")[-2:])
        games = []
        for i, ts in enumerate(months.get(k, [])):
            games.append(
                {
                    "url": f"https://www.chess.com/game/live/{ts}",
                    "pgn": pgn,
                    "rules": "chess",
                    "time_class": "blitz",
                    "end_time": ts,
                    "white": {"username": "prueba", "rating": 800, "result": "win"},
                    "black": {"username": "rival", "rating": 790, "result": "checkmated"},
                }
            )
        return route.fulfill(json={"games": games})

    ctx.route("https://api.chess.com/**", handler)


def t_diagnostico(b):
    print("\n[diagnóstico de todo el historial]")
    ctx, page = open_app(
        b, base_state(settings={"platform": "chesscom", "user": "prueba", "depth": 18, "music": False})
    )
    now = int(time.time())
    months = {"2026/10": [now - 60 * 864e2], "2026/11": [now - 30 * 864e2, now - 29 * 864e2]}
    months = {k: [int(x) for x in v] for k, v in months.items()}
    cc_mock(ctx, months)
    page.evaluate("setTab('analyze')")
    page.wait_for_timeout(300)
    C("todo tu historial" in page.inner_text(".diag-card"), "el diagnóstico ofrece revisar todo el historial")
    page.evaluate("dgStart('prueba', 'chesscom', 'all')")
    poll(page, "!DG && S.diag && S.diag.full", 240)
    C(page.evaluate("S.diag.n") == 3, "revisó las 3 partidas de todos los meses")
    C(
        page.evaluate(
            f"S.diag.newest === {(months['2026/11'][1]) * 1000} && S.diag.oldest === {months['2026/10'][0] * 1000}"
        ),
        "guarda desde dónde y hasta dónde revisó",
    )
    C(
        page.evaluate("S.diag.agg.w === 3 && S.diag.recent.length === 3"),
        "los totales y las partidas recientes",
    )
    page.wait_for_timeout(600)
    txt = page.inner_text("#view-analyze")
    C("Diagnosticar nuevas desde" in txt, "aparece el botón de partidas nuevas desde la fecha")
    # una partida nueva: solo se revisa esa
    months["2026/12"] = [now - 3600]
    page.evaluate("dgStart('prueba', 'chesscom', 'new')")
    poll(page, "!DG && S.diag.n === 4", 120)
    C(
        page.evaluate(f"S.diag.newest === {(now - 3600) * 1000}"),
        "'nuevas' revisa solo lo jugado después y avanza la fecha",
    )
    page.evaluate("dgStart('prueba', 'chesscom', 'new')")
    poll(page, "!DG", 60)
    C(page.evaluate("S.diag.n") == 4, "sin partidas nuevas no repite ninguna")
    # pausar y continuar (otro perfil con 3 partidas)
    page.evaluate("S.diag = null; save(); dgStart('prueba', 'chesscom', 'all')")
    poll(page, "DG && DG.games === 1", 120)
    page.evaluate("dgPause()")
    n1 = page.evaluate("S.diag.n")
    page.reload()
    page.wait_for_timeout(1500)
    C(
        page.evaluate("S.diag.n") == n1 and not page.evaluate("S.diag.full"),
        "lo revisado queda guardado al cerrar a la mitad",
    )
    page.evaluate("dgStart('prueba', 'chesscom', 'all')")
    poll(page, "!DG && S.diag.full", 240)
    C(page.evaluate("S.diag.n") == 4, "al continuar sigue donde se quedó, sin repetir")
    # migración del diagnóstico viejo
    old = {
        "user": "x",
        "platform": "chesscom",
        "at": 1,
        "want": 50,
        "games": [
            {
                "id": "a",
                "ts": 1000,
                "res": "win",
                "acc": 80,
                "e": [["blunder", "hanging", "m", 20, "n"]],
                "mv": [10, 20, 5],
            },
            {"id": "b", "ts": 2000, "res": "loss", "acc": 60, "e": [], "mv": [10, 10, 0]},
        ],
    }
    D = page.evaluate(f"normalizeDiag({json.dumps(old)})")
    C(
        D["v"] == 2 and D["n"] == 2 and D["agg"]["bl"] == 1 and D["newest"] == 2000 and D["oldest"] == 1000,
        "el diagnóstico anterior se convierte sin perder nada",
    )
    page.evaluate("setTab('analyze'); AZ.view = 'diag'; renderAnalyze()")
    page.wait_for_timeout(800)
    C(page.locator(".dg-kpi").count() > 0, "el reporte se dibuja")
    C(not errors(page), "sin errores: " + "; ".join(errors(page))[:200])
    ctx.close()


def t_logros_tema_teclado(b):
    print("\n[logros, temas del tablero y teclado]")
    ctx, page = open_app(b, base_state(solved=99))
    page.evaluate("startLevel('mate1', 0)")
    solve_puzzle(page)
    page.wait_for_timeout(900)
    C(page.evaluate("!!S.ach.p100"), "al llegar a 100 puzzles se gana el logro")
    page.evaluate("leaveSession()")
    page.evaluate("S.settings.board = 'madera'; save(); applyBoardTheme(); startLevel('mate1', 1)")
    poll(page, WAIT_TURN)
    lt = page.evaluate(
        "getComputedStyle(document.querySelector('.board-wrap')).getPropertyValue('--sq-light').trim()"
    )
    C(lt == "#efd9b4", "el tema Madera cambia los colores del tablero")
    # teclado: Tab al tablero y mover con flechas + Enter
    sol = page.evaluate("st.p.moves[st.step]")
    page.focus(".board")
    page.keyboard.press("ArrowUp")
    page.evaluate("board.kb")

    def go(sq):
        while True:
            cur = page.evaluate("board.kb")
            if cur == sq:
                return
            f, r = "abcdefgh".index(cur[0]), int(cur[1])
            tf, tr = "abcdefgh".index(sq[0]), int(sq[1])
            orient = page.evaluate("board.orient")
            s = 1 if orient == "w" else -1
            if tf != f:
                page.keyboard.press("ArrowRight" if (tf - f) * s > 0 else "ArrowLeft")
            else:
                page.keyboard.press("ArrowUp" if (tr - r) * s > 0 else "ArrowDown")

    go(sol[:2])
    page.keyboard.press("Enter")
    go(sol[2:4])
    page.keyboard.press("Enter")
    page.wait_for_timeout(500)
    C(page.evaluate("st.step >= 2 || st.over"), "se puede resolver el puzzle solo con el teclado")
    C(not errors(page), "sin errores")
    ctx.close()


def t_sw(b):
    print("\n[sin conexión: service worker]")
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    ctx.route(
        "**/firebase-config.js",
        lambda r: r.fulfill(
            status=200, content_type="text/javascript", body="window.FIREBASE_CONFIG = null;"
        ),
    )
    ctx.add_init_script("localStorage.setItem('peonarey.v1', %s)" % json.dumps(json.dumps(base_state())))
    page = ctx.new_page()
    page.goto(BASE)
    page.evaluate("window.__misma = 1")
    page.wait_for_timeout(4000)
    C(page.evaluate("window.__misma === 1"), "la primera visita no se recarga sola")
    poll(page, "navigator.serviceWorker && navigator.serviceWorker.controller !== undefined", 10)
    ok = False
    for _ in range(60):
        ok = page.evaluate("navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))")
        if ok:
            break
        time.sleep(0.25)
    C(ok, "el service worker se instala")
    keys = page.evaluate("caches.keys()")
    C(any(k.startswith("peonarey-") for k in keys), "guarda la app para abrir sin conexión")
    page.reload()
    page.wait_for_timeout(800)
    ctx.set_offline(True)
    page.reload()
    page.wait_for_timeout(1500)
    C(
        page.evaluate("typeof APP_VERSION === 'string' && !!document.querySelector('.plan')"),
        "sin conexión la app abre",
    )
    ctx.set_offline(False)
    ctx.close()


def t_pantallas(b):
    print("\n[9 tamaños de pantalla: nada se sale]")
    sizes = [
        (320, 568),
        (360, 800),
        (390, 844),
        (360, 640),
        (844, 390),
        (768, 1024),
        (1024, 768),
        (1366, 768),
        (1920, 1080),
    ]
    for w, hh in sizes:
        ctx, page = open_app(
            b, base_state(solved=10), viewport=(w, hh), dark=(w == 360 and hh == 800), mobile=w < 900
        )
        bad = []
        for name, js in [
            ("inicio", "setTab('home')"),
            ("mapa", "setTab('map')"),
            ("jugar", "setTab('arena')"),
            ("progreso", "setTab('progress')"),
            ("partida", "plStart(0, 'w', 1)"),
            ("visión", "visOpen('coords')"),
            ("repertorio", "repOpen()"),
            ("apoyo", "setTab('map'); openSupport()"),
            ("sin vidas", "document.querySelectorAll('.modal').forEach(m => m.remove()); noLivesModal()"),
        ]:
            page.evaluate(js)
            page.wait_for_timeout(700)
            over = page.evaluate(f"document.documentElement.scrollWidth > {w} + 1")
            if over:
                bad.append(name)
            page.evaluate(
                "document.querySelectorAll('.modal').forEach(m => m.remove()); if (PL) { plClose(); }"
            )
        C(not bad, f"{w}×{hh}: sin desbordes" + (" (" + ", ".join(bad) + ")" if bad else ""))
        e = errors(page)
        C(not e, f"{w}×{hh}: sin errores" + (": " + e[0][:120] if e else ""))
        ctx.close()


def t_espacios(b):
    print("\n[espacios: nada encimado, pegado ni fuera de la pantalla]")
    audit = open(os.path.join(os.path.dirname(__file__), "espacios.js"), encoding="utf-8").read()
    london = "repList().find(r => r.name === 'Sistema Londres').id"
    screens = [
        ("inicio", "setTab('home')"),
        ("mapa", "setTab('map')"),
        ("escuela", "setTab('school')"),
        ("jugar", "setTab('arena')"),
        ("analizar", "setTab('analyze')"),
        ("progreso", "setTab('progress')"),
        ("lección", "schOpen('tablero')"),
        ("partida", "plStart(0, 'w', 0)"),
        ("partida con reloj", "plStart(0, 'w', 1)"),
        ("visión", "visOpen('coords')"),
        ("repertorio", "repOpen()"),
        ("línea terminada", f"void repTrain({london}); setTimeout(() => {{ PL.errs = 1; repEnd(); }}, 900)"),
        ("nivel", "startLevel('mate1', 0)"),
        ("defensa", "startLevel('defense', 0)"),
    ]
    board = {"lección", "partida", "partida con reloj", "visión", "nivel", "defensa"}
    for w, hh in [
        (360, 640),
        (360, 800),
        (390, 844),
        (844, 390),
        (600, 960),
        (768, 1024),
        (1024, 768),
        (1280, 585),
        (1366, 625),
        (1536, 730),
        (1920, 945),
        (2560, 1300),
    ]:
        ctx, page = open_app(b, base_state(solved=10, achSeen=True), viewport=(w, hh), mobile=w < 900)
        bad = []
        for name, js in screens:
            page.evaluate(
                "document.querySelectorAll('.modal, .ach-pop').forEach(m => m.remove()); if (PL) plClose(); if (LS) schClose(true); if (session) leaveSession(); void 0"
            )
            page.evaluate("(() => { " + js + " })()")
            page.wait_for_timeout(1500 if name == "línea terminada" else 1000)
            bad += [name + ": " + x for x in page.evaluate(audit)]
            if name in board and page.evaluate("document.documentElement.scrollHeight > innerHeight + 3"):
                bad.append(name + ": no cabe a lo alto")
        C(
            not bad,
            f"{w}×{hh}: {len(screens)} pantallas con aire parejo"
            + (" — " + "; ".join(bad[:4]) if bad else ""),
        )
        if w >= 1024:
            page.evaluate("if (session) leaveSession(); setTab('arena')")
            page.wait_for_timeout(500)
            C(
                page.evaluate("document.querySelector('#view-arena .cols').getBoundingClientRect().width")
                >= min(w - 90, 1100),
                f"{w}×{hh}: la pestaña usa el ancho",
            )
        ctx.close()


def t_sonidos(b):
    print("\n[sonidos: grabaciones reales]")
    ctx, page = open_app(
        b,
        base_state(settings={"platform": "chesscom", "user": "", "depth": 18, "music": True, "sound": True}),
    )
    page.mouse.click(5, 300)
    poll(page, "Snd.ready(FX_BAND) && Snd.ready(FX_BIG)", 30)
    C(True, "los efectos se cargan solos")
    C(
        page.evaluate(
            "Object.values(SONGS).every(z => z.band.every(n => Snd.files(n).every(f => SND_FILES.includes(f))))"
        ),
        "cada canción tiene todos sus instrumentos",
    )
    page.evaluate(
        "window.__fired = []; const f0 = Snd.fire; Snd.fire = function (f, ...a) { __fired.push(f); if (!this.buf[f]) throw new Error('falta ' + f); return f0.call(this, f, ...a); }; void 0"
    )
    kinds = page.evaluate(
        "[...Sound.play.toString().matchAll(/case '(\\w+)'/g)].map(m => m[1]).filter(k => k !== 'voice')"
    )
    mute = page.evaluate(
        "(ks => ks.filter(k => { const n = __fired.length; Sound.play(k); return __fired.length === n; }))(%s)"
        % json.dumps(kinds)
    )
    C(
        len(kinds) > 40 and not mute,
        f"los {len(kinds)} efectos suenan con grabaciones" + (": mudos " + ", ".join(mute) if mute else ""),
    )
    C(
        page.evaluate(
            "(() => { const a = []; for (let i = 0; i < 12; i++) { __fired.length = 0; Sound.play('move'); a.push(__fired[0]); } return a.every((x, i) => !i || x !== a[i - 1]); })()"
        ),
        "dos jugadas seguidas nunca suenan idénticas",
    )
    C(
        page.evaluate(
            "Object.keys(Snd.buf).filter(f => /^(pieza|comer|tomar|golpe|marimba|campana)/.test(f)).every(f => Snd.on0[f] < 0.06)"
        ),
        "los golpes caen a tiempo, sin silencio al inicio",
    )
    page.evaluate("__fired.length = 0")
    poll(page, "Music.playing && __fired.some(f => f.startsWith('bajo-'))", 15)
    C(True, "la música toca con instrumentos grabados")
    C(not errors(page), "sin errores: " + "; ".join(errors(page))[:200])
    ctx.close()


def t_tutorial(b):
    print("\n[tutorial con las secciones nuevas]")
    ctx, page = open_app(b, base_state())
    page.evaluate("startTour()")
    page.wait_for_timeout(600)
    titles = []
    for _ in range(20):
        if not page.evaluate("!!tour"):
            break
        titles.append(page.evaluate("tour.steps[tour.i].title"))
        page.evaluate("tourNext()")
        page.wait_for_timeout(450)
    C("El mapa" in titles and "Tu progreso" in titles, "el tutorial presenta el Mapa y el progreso")
    C(
        "Tu plan de hoy" in titles and "Juega contra mí" in titles,
        "el tutorial presenta el plan de hoy y la pestaña Jugar",
    )
    C(not errors(page), "sin errores")
    ctx.close()


def t_regresion(b):
    print("\n[regresión: lo que ya existía]")
    ctx, page = open_app(b, base_state())
    # Escuela: abrir una lección y avanzar
    page.evaluate("setTab('school')")
    page.wait_for_timeout(400)
    page.evaluate("schOpen('tablero')")
    page.wait_for_timeout(900)
    C(page.evaluate("!!LS && LS.l.id === 'tablero'"), "la Escuela abre una lección")
    page.evaluate("setTab('map')")
    page.wait_for_timeout(300)
    # reto diario completo
    page.evaluate("startDaily()")
    for _ in range(5):
        solve_puzzle(page)
        page.evaluate("nextPuzzle()")
        page.wait_for_timeout(250)
    poll(page, "!session", 8)
    C(
        page.evaluate("S.daily[todayStr()].done === true")
        and page.evaluate("S.plan.t.find(x => x.k === 'daily').done"),
        "el reto diario se completa y marca su tarea del plan",
    )
    C(page.evaluate("S.lives") == 5, "el reto diario no gasta vidas")
    # modo infinito: perder los 3 corazones
    page.evaluate("exitSession(); startInfinite()")
    for _ in range(3):
        fail_puzzle(page)
        page.evaluate("nextPuzzle()")
        page.wait_for_timeout(300)
    poll(page, "!session", 8)
    C("infinito" in page.inner_text("#view-play").lower(), "el modo infinito termina al perder los corazones")
    # cinemática del duelo
    page.evaluate("exitSession(); void duelIntro()")
    page.wait_for_timeout(2500)
    C(page.evaluate("!!DUEL_CINE || !!DU"), "la cinemática del duelo arranca")
    page.evaluate("(() => { const s = document.querySelector('.dc-skip'); if (s) s.click(); })()")
    page.wait_for_timeout(800)
    page.evaluate("setTab('map')")
    page.wait_for_timeout(500)
    C(not errors(page), "sin errores: " + "; ".join(errors(page))[:200])
    ctx.close()


def t_inicio(b):
    print("\n[Inicio y Mapa, cada uno en su pestaña]")
    for w, hh in [(390, 844), (1366, 650)]:
        ctx, page = open_app(b, base_state(solved=10, achSeen=True), viewport=(w, hh), mobile=w < 900)
        C(
            page.is_visible("#view-home .plan")
            and page.is_visible("#view-home .go-card")
            and not page.is_visible("#view-map"),
            f"{w}×{hh}: la app abre en Inicio",
        )
        C(
            page.evaluate("$$('.tab').map(t => t.dataset.tab).join()") == "home,map,school,arena,analyze",
            "cinco pestañas, con Inicio primero",
        )
        page.click(".home-prog .btn")
        page.wait_for_timeout(500)
        C(
            page.is_visible("#view-progress")
            and page.get_attribute('.tab[data-tab="home"]', "aria-selected") == "true",
            "el progreso se abre desde Inicio",
        )
        page.click(".prog-head .icon-btn")
        page.wait_for_timeout(400)
        C(page.is_visible("#view-home"), "y regresa a Inicio")
        page.evaluate("for (let i = 0; i < 14; i++) S.levels['mate1-' + i] = 3; void 0")
        page.click('.tab[data-tab="map"]')
        page.wait_for_timeout(500)
        C(
            page.evaluate(
                "(() => { const n = document.querySelector('.node.current'); if (!n) return false; const r = n.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; })()"
            ),
            "el mapa se abre en tu nivel",
        )
        page.click(".mi >> nth=3")
        page.wait_for_timeout(2500)
        C(
            page.evaluate(
                "(() => { const r = document.querySelectorAll('#view-map [id^=\"world-\"]')[3].getBoundingClientRect(); return r.top > -5 && r.top < innerHeight * 0.6; })()"
            ),
            "tocar un mundo lleva a ese mundo",
        )
        page.evaluate("startLevel('mate1', 0)")
        page.wait_for_timeout(700)
        page.evaluate("exitSession()")
        page.wait_for_timeout(400)
        C(page.is_visible("#view-map"), "al salir de un nivel se regresa al mapa")
        page.evaluate("setTab('home'); startDaily()")
        page.wait_for_timeout(700)
        page.evaluate("exitSession()")
        page.wait_for_timeout(400)
        C(page.is_visible("#view-home"), "al salir del reto diario se regresa a Inicio")
        C(not errors(page), "sin errores: " + "; ".join(errors(page))[:200])
        ctx.close()


def t_vista(b):
    print("\n[Vista: cada quien acomoda su pantalla]")
    audit = open(os.path.join(os.path.dirname(__file__), "espacios.js"), encoding="utf-8").read()
    ctx, page = open_app(b, base_state(solved=10, achSeen=True), viewport=(1366, 650))
    page.evaluate("plStart(0, 'w', 0)")
    page.wait_for_timeout(900)
    box = "(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return [r('#view-game .ls-karen').left, r('#view-game .ls-stage').left, r('#view-game .ls-acts').left, r('#view-game .ls-stage').width]; })()"
    k, s, a, wd = page.evaluate(box)
    C(k < s < a, "de fábrica el tablero va en medio")
    page.click(".vista-btn")
    page.wait_for_timeout(200)
    page.click(".vmenu button:text-is('Izquierda')")
    page.wait_for_timeout(200)
    k, s, a, _ = page.evaluate(box)
    C(s < k and s < a, "se puede mover a la izquierda")
    page.click(".vmenu button:text-is('Derecha')")
    page.wait_for_timeout(200)
    k, s, a, _ = page.evaluate(box)
    C(k < s and a < s, "y a la derecha")
    page.click(".vmenu button:text-is('Grande')")
    page.wait_for_timeout(200)
    C(page.evaluate(box)[3] > wd, "el tablero se puede agrandar")
    page.click(".vmenu button:text-is('Compacta')")
    page.wait_for_timeout(200)
    C(
        page.evaluate(
            "!document.querySelector('#view-game .kf').offsetParent && document.querySelector('#view-game .ls-say').offsetHeight < 70"
        ),
        "Karen compacta es un renglón",
    )
    page.click(".vmenu button:text-is('Oculta')")
    page.wait_for_timeout(200)
    C(not page.is_visible("#view-game .ls-karen"), "Karen se puede ocultar")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    C(
        page.evaluate("!document.querySelector('.vmenu') && !!PL"),
        "Escape cierra el menú sin salir de la partida",
    )
    page.evaluate("void plOfferDraw(PL.tok)")
    page.wait_for_timeout(300)
    C(
        page.evaluate(
            "!!document.querySelector('#toast') && /tablas/i.test(document.querySelector('#toast').textContent)"
        ),
        "con Karen oculta su respuesta sale como aviso",
    )
    page.evaluate("PL.g.move('e4'); PL.g.move('e5'); drawMoves(PL)")
    C(
        page.is_visible(".mv-list")
        and page.evaluate("document.querySelectorAll('.mv-list li span:not(.n)').length") == 2,
        "las jugadas se anotan junto al tablero",
    )
    page.evaluate("plClose(); schOpen('tablero')")
    page.wait_for_timeout(900)
    C(
        page.is_visible("#view-lesson .ls-say") and len(page.inner_text("#view-lesson .ls-say")) > 20,
        "en la Escuela Karen siempre da la lección",
    )
    page.reload()
    page.wait_for_timeout(900)
    C(
        page.evaluate(
            "[document.documentElement.dataset.vk, document.documentElement.dataset.vb, document.documentElement.dataset.vs].join()"
        )
        == "off,right,big",
        "la vista se guarda",
    )
    C(not errors(page), "sin errores: " + "; ".join(errors(page))[:200])
    ctx.close()
    screens = [
        "schOpen('tablero')",
        "plStart(0, 'w', 0)",
        "plStart(0, 'w', 1)",
        "visOpen('coords')",
        "startLevel('mate1', 0)",
    ]
    for w, hh in [(390, 844), (1024, 700), (1280, 585), (1366, 650), (1920, 945)]:
        bad = []
        ctx, page = open_app(b, base_state(solved=10, achSeen=True), viewport=(w, hh), mobile=w < 900)
        for vk, vb, vs in [
            ("mini", "left", "normal"),
            ("off", "right", "normal"),
            ("full", "center", "big"),
            ("mini", "left", "big"),
            ("off", "right", "big"),
        ]:
            page.evaluate(f"S.settings.view = {{ karen: '{vk}', board: '{vb}', size: '{vs}' }}; applyVista()")
            for js in screens:
                page.evaluate(
                    "document.querySelectorAll('.modal, .ach-pop, #toast').forEach(m => m.remove()); if (PL) plClose(); if (LS) schClose(true); if (session) leaveSession(); void 0"
                )
                page.evaluate("(() => { " + js + " })()")
                page.wait_for_timeout(800)
                bad += [f"{vk}/{vb}/{vs} {js}: {x}" for x in page.evaluate(audit)]
                if page.evaluate(
                    "document.documentElement.scrollHeight > innerHeight + 3 || document.documentElement.scrollWidth > innerWidth + 1"
                ):
                    bad.append(f"{vk}/{vb}/{vs} {js}: no cabe")
        C(
            not bad,
            f"{w}×{hh}: 5 vistas por 5 pantallas, todo cabe" + (" — " + "; ".join(bad[:4]) if bad else ""),
        )
        ctx.close()


def t_lugares(b):
    print("\n[cada pestaña es un lugar: fondo y música propios]")
    ctx, page = open_app(b, base_state())
    seen, songs = set(), set()
    for tab in ["home", "map", "school", "arena", "analyze", "progress"]:
        page.evaluate(f"setTab('{tab}')")
        page.wait_for_timeout(650)
        seen.add(page.evaluate("getComputedStyle(document.documentElement).backgroundColor"))
        songs.add(page.evaluate("Music.songFor(Music.view)"))
    C(len(seen) == 6, "seis colores de fondo distintos")
    C(len(songs) == 6, "seis canciones distintas: " + ", ".join(sorted(songs)))
    ok = page.evaluate(
        "Promise.all(['inicio','mapa','jugar','analizar','progreso'].map(n => fetch('fondos/' + n + '.svg').then(r => r.ok))).then(x => x.every(Boolean))"
    )
    C(ok, "los dibujos de fondo se publican")
    page.evaluate("S.settings.music = true")
    page.mouse.click(200, 300)
    for tab in ["map", "arena", "analyze", "progress"]:
        page.evaluate(f"setTab('{tab}')")
        page.wait_for_timeout(1500)
        C(
            page.evaluate("Music.playing && Music.song === SONG_OF[Music.view]"),
            f"al entrar a {tab} cambia la canción",
        )
    C(not errors(page), "sin errores")
    ctx.close()


def t_envivo(b):
    print("\n[buscar partidas y análisis en vivo]")
    ctx, page = open_app(
        b, base_state(settings={"platform": "chesscom", "user": "prueba", "depth": 14, "music": False})
    )
    now = int(time.time())
    cc_mock(ctx, {"2026/11": [now - 40 * 86400], "2026/12": [now - 3600, now - 7200]})
    page.evaluate("setTab('analyze'); void fetchGames('prueba')")
    page.wait_for_timeout(500)
    C(
        page.is_visible(".fichero") and page.is_visible(".fich-lupa"),
        "al buscar se ve a Karen revisando el fichero",
    )
    poll(page, "!!document.querySelector('.fich-pile')", 8)
    C(page.locator(".slip.real").count() == 3, "caen sobre la mesa las partidas que encontró")
    poll(page, "AZ.view === 'list'", 8)
    C(page.locator(".games .game").count() == 3, "y pasa a la lista")
    # cancelar
    page.evaluate("AZ.view = 'home'; void fetchGames('prueba')")
    page.wait_for_timeout(200)
    page.click("#view-analyze .play-head .icon-btn")
    page.wait_for_timeout(2600)
    C(page.evaluate("AZ.view === 'home'"), "cancelar la búsqueda se respeta")
    # usuario que no existe
    ctx.route("https://api.chess.com/pub/player/nadie/**", lambda r: r.fulfill(status=404, body="{}"))
    page.evaluate("void fetchGames('nadie')")
    page.wait_for_timeout(700)
    C(
        "No existe el usuario" in page.inner_text("#view-analyze"),
        "un usuario que no existe regresa al formulario con el aviso",
    )
    page.evaluate("void openGame(AZ.list[0])")
    poll(page, "LV && LV.shown >= 6", 40)
    C(page.evaluate("LV.board.fen === LV.A.fens[LV.shown]"), "el tablero avanza con lo que se analiza")
    C(page.evaluate("LV.cells.filter(c => c.textContent).length >= 6"), "Karen llena la planilla")
    page.evaluate("setTab('map')")
    page.wait_for_timeout(500)
    page.evaluate("setTab('analyze')")
    page.wait_for_timeout(300)
    C(
        page.evaluate("(!!LV && LV.shown > 0) || AZ.analysis.done"),
        "si cambias de pestaña y regresas, sigue donde iba",
    )
    poll(page, "AZ.analysis.done", 120)
    page.wait_for_timeout(300)
    C(page.evaluate("LV === null && engine.onThink === null"), "al terminar se limpia todo")
    C(
        page.is_visible(".evalbar") and page.evaluate("AZ.analysis.accuracy > 0"),
        "y se abre el análisis completo",
    )
    C(not errors(page), "sin errores: " + "; ".join(errors(page))[:200])
    ctx.close()


TESTS = {
    "inicio": t_inicio,
    "vista": t_vista,
    "espacios": t_espacios,
    "sonidos": t_sonidos,
    "lugares": t_lugares,
    "envivo": t_envivo,
    "regresion": t_regresion,
    "tutorial": t_tutorial,
    "vidas": t_vidas,
    "plus": t_plus,
    "repaso": t_repaso,
    "arena": t_arena,
    "jefa": t_jefa,
    "vision": t_vision,
    "repertorio": t_repertorio,
    "reto": t_reto,
    "variantes": t_variantes,
    "diagnostico": t_diagnostico,
    "logros": t_logros_tema_teclado,
    "sw": t_sw,
    "pantallas": t_pantallas,
}

if __name__ == "__main__":
    pick = sys.argv[1:] or list(TESTS)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for k in pick:
            try:
                TESTS[k](browser)
            except Exception as e:  # una prueba que truena no detiene las demás
                C(False, f"{k}: {type(e).__name__}: {str(e)[:300]}")
        browser.close()
    sys.exit(C.done())
