"""Capturas y GIF del README, tomados de la app real.

    python tools/build.py
    python -m http.server 8000 --directory docs
    python tools/capturas.py                 # todo
    python tools/capturas.py mapa analisis   # solo algunas

Necesita Playwright, Pillow y ffmpeg. El avance que se ve es de un perfil de demostración.
"""

import base64
import os
import shutil
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, os.path.join(RAIZ, "tests"))
from helpers import base_state, open_app, poll  # noqa: E402
from PIL import Image  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

SALIDA = os.path.join(RAIZ, "screenshots")
# La "partida de la ópera": Morphy contra el duque de Brunswick y el conde Isouard, París, 1858
OPERA = (
    '[White "Morphy"]\n[Black "Duque y conde"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 '
    "8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0"
)
PERFIL = """(() => {
  S.rating = 967; S.solved = 412; S.streak = Object.assign({}, S.streak, { days: 6, last: todayStr() });
  S.ratingHist = Array.from({ length: 40 }, (_, i) => [Date.now() - (40 - i) * 864e5, 690 + i * 7 + (i % 5) * 9]);
  worldState().slice(0, 2).forEach(w => w.lv.forEach((_, i) => { S.levels[w.key + '-' + i] = 1 + (i * 7 + 2) % 3; }));
  for (let i = 0; i < 7; i++) S.levels['defense-' + i] = 2 + i % 2;
  S.themeStats = { mateIn1: [80, 92], hangingPiece: [60, 90], fork: [30, 58], defense: [22, 41], mateIn2: [9, 20] };
  schAll().slice(0, 28).forEach((x, i) => { S.school.done[x.l.id] = 1 + (i * 5 + 1) % 3; });
  S.play.w = [3, 2, 1, 1, 0, 0, 0, 0]; S.play.l = [0, 0, 1, 1, 0, 0, 0, 0];
  S.review = Object.keys(PUZ).slice(0, 5); S.achSeen = true; save();
  document.querySelectorAll('.ach-pop, #toast').forEach(e => e.remove()); setTab('home');
})()"""


def abrir(b, ancho, alto, oscuro=False, movil=False):
    nombre = {
        "name": "Demo",
        "platform": "none",
        "chessUser": "",
        "level": "600",
        "createdAt": 1,
        "tutorialDone": True,
    }
    ctx, pg = open_app(
        b,
        base_state(
            profile=nombre,
            settings={
                "platform": "chesscom",
                "user": "",
                "depth": 14,
                "music": False,
                "sound": False,
                "mascot": True,
            },
        ),
        viewport=(ancho, alto),
        dark=oscuro,
        mobile=movil,
    )
    pg.evaluate(PERFIL)
    pg.wait_for_timeout(1200)
    # sin avisos de logros encima: el perfil de demostración los gana todos de golpe
    pg.evaluate(
        "(() => { const f = () => document.querySelectorAll('.ach-pop, #toast').forEach(e => e.remove()); f(); new MutationObserver(f).observe(document.body, { childList: true }); })()"
    )
    return ctx, pg


BRILLANTE = "AZ.analysis.cls.indexOf('brilliant') + 1"


def analizar(pg):
    pg.evaluate("AZ.view = 'home'; setTab('analyze')")
    pg.wait_for_timeout(300)
    pg.fill("#az-pgn", OPERA)
    pg.click("button:text-is('Analizar PGN')")


def guardar(pg, nombre, ancho=None):
    ruta = os.path.join(SALIDA, nombre + ".png")
    pg.screenshot(path=ruta)
    im = Image.open(ruta).convert("RGB")
    if ancho:
        im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(ruta, optimize=True)
    print(nombre, os.path.getsize(ruta) // 1024, "KB")


# ---------------------------------------------------------------- imágenes fijas
def fijas(b, solo):
    pc = [
        ("inicio", "setTab('home')", 1500),
        ("mapa", "setTab('map')", 1500),
        ("leccion", "schOpen(schAll().find(x => /escocesa/i.test(x.l.name)).l.id)", 3800),
        ("partida", None, 0),
        ("progreso", "setTab('progress')", 1200),
    ]
    for nombre, js, ms in pc:
        if solo and nombre not in solo:
            continue
        ctx, pg = abrir(b, 1366, 768)
        if nombre == "partida":
            for _ in range(6):  # Karen juega distinto cada vez: se repite hasta que la posición se vea pareja
                partida(pg)
                if pg.evaluate("/Q/.test(PL.g.fen().split(' ')[0]) && PL.g.history().length === 8"):
                    break
                pg.evaluate("plClose(); S.play.cur = null")
        else:
            pg.evaluate("void " + js)
            pg.wait_for_timeout(ms)
        guardar(pg, nombre)
        ctx.close()
    if not solo or "analisis" in solo:
        ctx, pg = abrir(b, 1440, 860)
        analizar(pg)
        poll(pg, "AZ.analysis && AZ.analysis.done && !!document.querySelector('.az-grid')", 240)
        pg.wait_for_timeout(1500)
        pg.evaluate("goto(%s)" % BRILLANTE)
        pg.wait_for_timeout(6500)
        guardar(pg, "analisis")
        ctx.close()
    if not solo or "celular" in solo:
        tomas = [
            ("setTab('home')", 1200),
            ("setTab('map')", 1500),
            ("startLevel('fork', 1)", 2600),
            ("setTab('progress')", 1200),
        ]
        marco = Image.new("RGB", (4 * 390 + 5 * 30, 844 + 60), "#ddd2f4")
        for i, (js, ms) in enumerate(tomas):
            ctx, pg = abrir(b, 390, 844, oscuro=i % 2 == 1, movil=True)
            pg.evaluate("void " + js)
            pg.wait_for_timeout(ms)
            with tempfile.TemporaryDirectory() as t:
                pg.screenshot(path=t + "/x.png")
                marco.paste(Image.open(t + "/x.png").convert("RGB"), (30 + i * 420, 30))
            ctx.close()
        ruta = os.path.join(SALIDA, "celular.png")
        marco.quantize(256, dither=Image.Dither.NONE).save(ruta, optimize=True)
        print("celular", os.path.getsize(ruta) // 1024, "KB")


def partida(pg):
    """Unas jugadas contra Karen Peón."""
    pg.evaluate("plStart(0, 'w', 0)")
    pg.wait_for_timeout(2500)
    for a, z in (("e2", "e4"), ("g1", "f3"), ("f1", "c4"), ("e1", "g1")):
        poll(pg, "PL.g.turn() === 'w' && PL.board.interactive", 15)
        if pg.evaluate(
            "([a, z]) => PL.g.moves({ verbose: true }).some(m => m.from === a && m.to === z)", [a, z]
        ):
            mover(pg, "#view-game", a, z)
    pg.wait_for_timeout(4200)


# ---------------------------------------------------------------- GIF
CURSOR = """(() => { const c = document.createElement('div'); c.id = 'cursor-demo'; Object.assign(c.style, { position: 'fixed', left: '0', top: '0', width: '22px', height: '22px', marginLeft: '-11px', marginTop: '-11px',
  borderRadius: '50%', background: 'rgba(27,20,36,.28)', border: '2.5px solid #1b1424', zIndex: 99999, pointerEvents: 'none', transition: 'transform .12s' }); document.body.append(c);
  addEventListener('pointermove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
  addEventListener('pointerdown', () => { c.style.transform = 'scale(.7)'; }, true); addEventListener('pointerup', () => { c.style.transform = ''; }, true); })()"""


def centro(pg, sel):
    r = pg.evaluate(
        "s => { const r = [...document.querySelectorAll(s)].find(e => e.offsetParent).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }",
        sel,
    )
    return r


def tocar(pg, sel):
    x, y = centro(pg, sel)
    pg.mouse.move(x, y, steps=12)
    pg.wait_for_timeout(180)
    pg.mouse.down()
    pg.wait_for_timeout(70)
    pg.mouse.up()


def mover(pg, vista, a, z):
    for q in (a, z):
        tocar(pg, f'{vista} [data-sq="{q}"]')
        pg.wait_for_timeout(160)
    pg.wait_for_timeout(700)


class Grabar:
    """Graba la pestaña con CDP y guarda un GIF ligero."""

    def __init__(self, ctx, pg):
        self.pg, self.dir, self.cuadros = pg, tempfile.mkdtemp(), []
        self.cdp = ctx.new_cdp_session(pg)
        self.cdp.on("Page.screencastFrame", self.cuadro)
        self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 95, "everyNthFrame": 2})

    def cuadro(self, e):
        if not os.path.isdir(self.dir):
            return
        ruta = f"{self.dir}/{len(self.cuadros):05d}.jpg"
        with open(ruta, "wb") as f:
            f.write(base64.b64decode(e["data"]))
        self.cuadros.append((e["metadata"]["timestamp"], ruta))
        self.cdp.send("Page.screencastFrameAck", {"sessionId": e["sessionId"]})

    def guardar(self, nombre, ancho=840, fps=10, desde=0.0, velocidad=1.0):
        self.cdp.send("Page.stopScreencast")
        t0 = self.cuadros[0][0]
        cu = [(t - t0, r) for t, r in self.cuadros if t - t0 >= desde]
        lista = self.dir + "/lista.txt"
        with open(lista, "w") as f:
            for i, (t, r) in enumerate(cu):
                sig = cu[i + 1][0] if i + 1 < len(cu) else t + 1.2
                f.write(f"file '{r}'\nduration {max(sig - t, 0.001) / velocidad:.4f}\n")
        ruta = os.path.join(SALIDA, nombre + ".gif")
        filtro = f"fps={fps},scale={ancho}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle"
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                lista,
                "-vf",
                filtro,
                "-loop",
                "0",
                ruta,
            ],
            check=True,
        )
        shutil.rmtree(self.dir)
        print(nombre, os.path.getsize(ruta) // 1024, "KB", round((cu[-1][0] - cu[0][0]) / velocidad, 1), "s")


def gif_recorrido(b):
    """Inicio, un puzzle resuelto y una partida contra Karen."""
    ctx, pg = abrir(b, 1280, 720)
    pg.evaluate(CURSOR)
    pg.mouse.move(640, 500)
    g = Grabar(ctx, pg)
    pg.wait_for_timeout(1300)
    tocar(pg, ".go-card .btn.go")
    for _ in range(2):
        poll(
            pg,
            "session && st && !st.over && st.p.type !== 'threat' && st.step >= 1 && board.interactive || st && st.p.type === 'threat' && st.phase === 'spot'",
            15,
        )
        pg.wait_for_timeout(900)
        if pg.evaluate("st.p.type === 'threat'"):
            tocar(pg, '#view-play [data-sq="%s"]' % pg.evaluate("st.p.threat.slice(0, 2)"))
            poll(pg, "st.phase === 'defend' && board.interactive", 8)
            pg.wait_for_timeout(700)
            u = pg.evaluate("st.p.ok[0]")
            mover(pg, "#view-play", u[:2], u[2:4])
        else:
            while not pg.evaluate("st.over"):
                u = pg.evaluate("st.p.moves[st.step]")
                mover(pg, "#view-play", u[:2], u[2:4])
                poll(pg, "st.over || board.interactive && !st.busy", 8)
        pg.wait_for_timeout(1300)
        pg.evaluate("nextPuzzle()")
        break
    pg.evaluate("leaveSession()")
    partida(pg)
    g.guardar("recorrido", desde=0.2)
    ctx.close()


def gif_analisis(b):
    """Stockfish revisa la partida en vivo y luego se reproduce la combinación final."""
    ctx, pg = abrir(b, 1280, 760)
    analizar(pg)
    g = Grabar(ctx, pg)
    poll(pg, "AZ.analysis && AZ.analysis.done && !!document.querySelector('.az-grid')", 240)
    pg.wait_for_timeout(900)
    b0 = pg.evaluate(BRILLANTE)
    pg.evaluate(f"goto({b0 - 1})")
    for i, ms in ((b0, 3800), (30, 900), (31, 1500), (32, 900), (33, 4200)):
        pg.evaluate(f"goto({i}, false, true)")
        pg.wait_for_timeout(ms)
    g.guardar("analisis-en-vivo")
    ctx.close()


if __name__ == "__main__":
    solo = set(sys.argv[1:])
    os.makedirs(SALIDA, exist_ok=True)
    with sync_playwright() as p:
        nav = p.chromium.launch()
        fijas(nav, solo)
        if not solo or "recorrido" in solo:
            gif_recorrido(nav)
        if not solo or "analisis-en-vivo" in solo:
            gif_analisis(nav)
        nav.close()
