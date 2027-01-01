"""Dibuja los fondos de cada pestaña (assets/fondos/*.svg) como azulejos que se repiten sin costura.

Son de un solo color: la app los usa como máscara y les pone el color del tema (claro u oscuro).
  python tools/make_fondos.py        (necesita numpy y contourpy; solo si se quieren cambiar los fondos)
"""

import math
import os
import random

import contourpy
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "fondos")


def save(name, w, h, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>\n'
    open(os.path.join(OUT, name), "w", encoding="utf-8").write(svg)


def mapa():
    """Curvas de nivel de un mapa de montaña."""
    n, rnd = 520, random.Random(8)
    y, x = np.mgrid[0 : n + 1 : 8, 0 : n + 1 : 8] / n * 2 * math.pi
    z = np.zeros_like(x)
    for _ in range(9):
        a, b = rnd.randint(-2, 2), rnd.randint(-2, 2)
        z += rnd.uniform(0.4, 1) / (1 + abs(a) + abs(b)) * np.cos(a * x + b * y + rnd.uniform(0, 6.28))
    gx = np.arange(0, n + 1, 8)
    gen = contourpy.contour_generator(gx, gx, z)
    thin, thick = [], []
    for i, lv in enumerate(np.linspace(z.min(), z.max(), 15)[1:-1]):
        for line in gen.lines(lv):
            if len(line) < 6:
                continue
            d = "M" + " ".join(f"{px:.0f} {py:.0f}" for px, py in line)
            (thick if i % 4 == 0 else thin).append(d)
    save(
        "mapa.svg",
        n,
        n,
        f'<g fill="none" stroke="#000" stroke-linejoin="round"><path stroke-width="1.3" d="{"".join(thin)}"/><path stroke-width="2.6" d="{"".join(thick)}"/></g>',
    )


def jugar():
    """Piso de losetas de un club: rombos cortados a mano, con las esquinas un poco chuecas."""
    rnd, c, k = random.Random(3), 68, 4
    w = c * k
    j = {}

    def pt(i, q):
        key = (i % (2 * k), q % (2 * k))
        if key not in j:
            j[key] = (rnd.uniform(-2.2, 2.2), rnd.uniform(-2.2, 2.2))
        dx, dy = j[key]
        return i * c / 2 + dx, q * c / 2 + dy

    d = []
    for a in range(0, k + 1):
        for b in range(0, k + 1):
            cx, cy = 2 * a, 2 * b
            p = [pt(cx, cy - 1), pt(cx + 1, cy), pt(cx, cy + 1), pt(cx - 1, cy)]
            m = (sum(q[0] for q in p) / 4, sum(q[1] for q in p) / 4)
            p = [(q[0] + (m[0] - q[0]) * 0.05, q[1] + (m[1] - q[1]) * 0.05) for q in p]
            d.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in p) + "Z")
    save("jugar.svg", w, w, f'<path d="{"".join(d)}"/>')


def wob(rnd, pts):
    return "M" + " ".join(
        f"{x + rnd.uniform(-0.6, 0.6):.1f} {y + rnd.uniform(-0.6, 0.6):.1f}" for x, y in pts
    )


def analizar():
    """Papel cuadriculado con anotaciones al margen: !, ?, flechas, cruces y casillas marcadas."""
    n, q, rnd = 480, 24, random.Random(5)
    grid = "".join(f"M{i} 0V{n}M0 {i}H{n}" for i in range(0, n, q))
    big = "".join(f"M{i} 0V{n}M0 {i}H{n}" for i in range(0, n, q * 5))
    s = []
    circ = lambda cx, cy, r, over=0.5: wob(
        rnd,
        [
            (
                cx + r * math.cos(t / 14 * 2 * math.pi) * (1 + 0.02 * t / 14),
                cy + r * math.sin(t / 14 * 2 * math.pi),
            )
            for t in range(0, int(14 * (1 + over / 4)) + 1)
        ],
    )
    s += [
        wob(rnd, [(66, 60), (67, 74), (68, 88)]),
        "M69 97l.6 .8",
        wob(rnd, [(78, 58), (78, 74), (78, 88)]),
        "M78 97l.6 .8",
        circ(73, 78, 30),
    ]
    s += [
        wob(rnd, [(322, 92), (326, 82), (336, 80), (342, 88), (338, 97), (331, 103), (331, 112)]),
        "M331 121l.6 .8",
    ]
    s += [
        wob(rnd, [(196, 214), (222, 196), (250, 190), (278, 196)]),
        wob(rnd, [(266, 184), (279, 196), (264, 206)]),
    ]
    s += [wob(rnd, [(400, 270), (418, 290)]), wob(rnd, [(419, 269), (401, 291)])]
    s += [
        wob(rnd, [(84 + 13 * a, 330 + 13 * b) for a, b in [(0, 0), (3, 0), (3, 3), (0, 3), (0, 0)]]),
        "M97 330v39M110 330v39M84 343h39M84 356h39",
        "M86 341l9-9M99 354l9-9M112 341l9-9M86 367l9-9M112 367l9-9",
    ]
    s += [circ(290, 400, 20), wob(rnd, [(305, 415), (320, 431)]), wob(rnd, [(306, 418), (319, 433)])]
    s += [wob(rnd, [(420, 420), (428, 432), (446, 404)])]
    save(
        "analizar.svg",
        n,
        n,
        f'<g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round"><path stroke-width=".8" opacity=".55" d="{grid}"/><path stroke-width="1.4" opacity=".6" d="{big}"/><path stroke-width="3" d="{"".join(s)}"/></g>',
    )


def progreso():
    """Papel tapiz de la sala de trofeos: coronas, estrellas, copas y banderines dibujados a mano."""
    n = 360
    corona = "M-20 13L-23-9L-10 1L0-16L10 1L23-9L20 13ZM-19 19H19"
    estrella = "M0-17L5-5L18-4L8 4L11 17L0 10L-11 17L-8 4L-18-4L-5-5Z"
    copa = (
        "M-12-16H12C12 0 7 7 0 8C-7 7-12 0-12-16ZM-12-12C-24-13-22 1-9 2M12-12C24-13 22 1 9 2M0 8V16M-9 18H9"
    )
    band = "M-9-20V20M-9-18L16-9L-9 1"
    peon = "M-10 17H10C9 9 5 6 4-1H-4C-5 6-9 9-10 17ZM-7-1H7M5-3A7.500 7.500 0 1 0-5-3"
    put = [
        (corona, 60, 56, -9),
        (estrella, 180, 40, 8),
        (copa, 300, 62, 6),
        (band, 118, 140, 5),
        (peon, 240, 136, -7),
        (estrella, 20, 164, -12),
        (copa, 66, 236, -7),
        (corona, 184, 226, 10),
        (band, 310, 220, -5),
        (peon, 124, 318, 8),
        (estrella, 246, 306, 14),
        (corona, 330, 316, -4),
    ]
    b = "".join(f'<path transform="translate({x} {y}) rotate({r})" d="{d}"/>' for d, x, y, r in put)
    dots = "".join(
        f"M{x} {y}l.5 .5"
        for x, y in [
            (120, 70),
            (240, 78),
            (12, 92),
            (180, 100),
            (60, 150),
            (180, 170),
            (300, 140),
            (126, 200),
            (250, 190),
            (12, 280),
            (122, 262),
            (250, 250),
            (60, 310),
            (186, 330),
            (300, 270),
        ]
    )
    save(
        "progreso.svg",
        n,
        n,
        f'<g fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">{b}<path stroke-width="4" d="{dots}"/></g>',
    )


def inicio():
    """La mesa donde empieza el día: tazas de café, marcas de taza, lápices, notas y un peón."""
    n, rnd = 420, random.Random(11)
    taza = "M-18-12H14V4C14 14 6 18-2 18C-10 18-18 14-18 4ZM14-7C27-10 27 9 13 7M-9-20C-13-26-5-28-9-35M2-20C-2-26 6-28 2-35"
    lapiz = "M-34 5L-34-5L20-5L34 0L20 5ZM20-5V5M-26-5V5M28-2V2"
    nota = "M-20-22H20V14L10 24H-20ZM20 14H10V24M-12-10H12M-12-1H12M-12 8H2"
    peon = "M-10 17H10C9 9 5 6 4-1H-4C-5 6-9 9-10 17ZM-7-1H7M5-3A7.500 7.500 0 1 0-5-3"
    lista = "M-14-10l4 4l7-9M2-9H16M-14 6l4 4l7-9M2 7H16"
    put = [
        (taza, 72, 78, -4),
        (lapiz, 214, 62, 24),
        (nota, 350, 88, 7),
        (peon, 142, 176, -8),
        (lista, 262, 184, -6),
        (nota, 52, 262, -8),
        (taza, 364, 268, 5),
        (lapiz, 176, 306, -32),
        (peon, 288, 352, 9),
        (lista, 80, 372, 8),
    ]
    b = "".join(f'<path transform="translate({x} {y}) rotate({r})" d="{d}"/>' for d, x, y, r in put)

    def marca(cx, cy, r, a0, a1):  # la marca que deja la taza: un círculo que no cierra
        return wob(
            rnd,
            [
                (cx + r * math.cos(a0 + (a1 - a0) * i / 22), cy + r * math.sin(a0 + (a1 - a0) * i / 22))
                for i in range(23)
            ],
        )

    m = marca(232, 252, 27, 0.4, 6.2) + marca(380, 180, 22, 2, 7.4) + marca(28, 164, 22, -1, 4.6)
    save(
        "inicio.svg",
        n,
        n,
        f'<g fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">{b}<path stroke-width="4.5" opacity=".45" d="{m}"/></g>',
    )


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    inicio()
    mapa()
    jugar()
    analizar()
    progreso()
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)), "bytes")
