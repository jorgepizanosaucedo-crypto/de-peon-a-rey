#!/usr/bin/env python3
"""Prepara las grabaciones de assets/sonidos/ (piezas, papel, lápiz e instrumentos).

Todo sale de grabaciones reales con licencia CC0 (dominio público); aquí solo se recortan, se afinan, se mezclan y se
igualan de volumen. Fuentes:
  VSCO 2 Community Edition (Versilian Studios: Sam Gossner y Simon Dalzell)  https://github.com/sgossner/VSCO-2-CE
  Kenney (kenney.nl) y grabaciones CC0 de OpenGameArt, reunidas en            https://github.com/ChrisWu132/game-sfx

Uso: python3 tools/make_sonidos.py CARPETA_VSCO CARPETA_SONIDOS     (la segunda es game-sound-effects/public/sounds)
Necesita ffmpeg y numpy. Solo hace falta correrlo si se cambian los sonidos: el resultado ya está en el repositorio.
Los instrumentos se llaman nombre-NOTA.mp3 (nota MIDI exacta); la app cambia la velocidad para tocar las notas vecinas.
"""

import os
import subprocess
import sys

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "sonidos")


def load(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def save(name, x, rate="80k"):
    x = np.clip(x, -1, 1).astype("<f4").tobytes()
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(SR),
            "-ac",
            "1",
            "-i",
            "-",
            "-map_metadata",
            "-1",
            "-c:a",
            "libmp3lame",
            "-b:a",
            rate,
            os.path.join(OUT, name + ".mp3"),
        ],
        input=x,
        check=True,
    )


def trim(x, pre=0.001, th=0.04):
    on = int(np.argmax(np.abs(x) > np.abs(x).max() * th))
    return x[max(0, on - int(pre * SR)) :]


def fade(x, dur, tail=0.05, attack=0.0):
    x = x[: int(dur * SR)].copy()
    n = min(len(x), int(tail * SR))
    x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    a = int(attack * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)
    return x


def speed(x, r):
    """Más rápido y más agudo (r > 1), como una cinta."""
    return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)


def band(x, lo=None, hi=None):
    X, f = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 4)
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    return np.fft.irfft(X * g, len(x))


def peak(x, p=0.9):
    return x * (p / np.abs(x).max())


def loud(x, r=0.16, cap=0.95):
    """Iguala el volumen por la energía del momento más fuerte (100 ms) sin pasar del tope."""
    w = int(0.1 * SR)
    e = np.sqrt(np.convolve(x**2, np.ones(w) / w, "same").max())
    return x * min(r / e, cap / np.abs(x).max())


def mix(dur, *parts):
    out = np.zeros(int(dur * SR))
    for x, at, g in parts:
        i = int(at * SR)
        x = x[: max(0, len(out) - i)]
        out[i : i + len(x)] += x * g
    return out


def tune(x, midi):
    """Afina a la nota exacta: busca el pico cerca de la fundamental o de su octava y corrige la diferencia."""
    s = x[4000 : 4000 + 32768]
    s = np.pad(s, (0, 32768 - len(s))) * np.hanning(32768)
    X, f = np.abs(np.fft.rfft(s, 1 << 18)), np.fft.rfftfreq(1 << 18, 1 / SR)
    best = None
    for h in (1, 2):
        f0 = 440 * 2 ** ((midi - 69) / 12) * h
        m = (f > f0 * 0.955) & (f < f0 * 1.047)
        i = np.where(m)[0][X[m].argmax()]
        if best is None or X[i] > best[0] * 1.5:
            best = (X[i], f0 / f[i])
    return speed(x, best[1])


def main(vsco, cc0):
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".mp3"):
            os.remove(os.path.join(OUT, f))
    V = lambda p: load(os.path.join(vsco, p))
    K = lambda p: load(os.path.join(cc0, p + ".mp3"))
    # ---- piezas: el cuerpo de un golpe de madera, un toque seco arriba y la base con fieltro abajo
    wood = [trim(K(f"impact-sounds/impactWood_light_00{i}")) for i in range(5)]
    knock = [trim(K(f"impact-sounds/impactGeneric_light_00{i}")) for i in range(5)]
    click = [
        trim(V(f"VSCO 1 Percussion/varWood/{n}.wav"))
        for n in ("wood_click_pp_1", "wood_click_pp_3", "wood_click_mp")
    ]
    felt = [trim(K(f"impact-sounds/impactSoft_medium_00{i}")) for i in range(3)]
    plank = [trim(K(f"impact-sounds/impactPlank_medium_00{i}")) for i in (0, 4)]
    for i, (r, k) in enumerate([(1.72, 1.35), (1.6, 1.2), (1.84, 1.3), (1.66, 1.42)]):
        x = mix(
            0.16,
            (peak(speed(wood[i], r)), 0, 0.75),
            (peak(speed(knock[i], k)), 0.001, 0.5),
            (peak(fade(click[i % 3], 0.035, 0.03)), 0, 0.2),
            (peak(felt[i % 3]), 0.004, 0.16),
            (peak(speed(plank[i % 2], 2.6)), 0.001, 0.32),
        )
        save(f"pieza{i + 1}", peak(fade(band(x, 110, 7500), 0.16, 0.07), 0.9))
    # comer: la pieza que llega empuja a la otra y se asienta
    for i, (a, b) in enumerate([(0, 3), (2, 4), (1, 0)]):
        x = mix(
            0.26,
            (peak(speed(wood[a], 1.95)), 0, 0.8),
            (peak(fade(click[i], 0.05, 0.04)), 0, 0.45),
            (peak(speed(wood[b], 1.4)), 0.052, 0.75),
            (peak(speed(knock[b], 1.1)), 0.053, 0.5),
            (peak(felt[i]), 0.056, 0.2),
        )
        save(f"comer{i + 1}", peak(fade(band(x, 100, 8500), 0.26, 0.1), 0.95))
    for i in range(2):
        save(
            f"tomar{i + 1}",
            peak(
                fade(
                    band(
                        mix(
                            0.1,
                            (peak(speed(wood[i + 2], 2.3)), 0, 0.7),
                            (peak(speed(knock[i], 2.0)), 0.002, 0.4),
                        ),
                        250,
                        6000,
                    ),
                    0.09,
                    0.05,
                ),
                0.8,
            ),
        )
    save(
        "golpe",
        peak(fade(mix(0.4, (peak(plank[1]), 0, 0.8), (peak(speed(wood[1], 0.9)), 0, 0.5)), 0.38, 0.2), 0.95),
    )
    # ---- papel, lápiz, sello, reloj
    for i, n in enumerate(("bookFlip2", "bookFlip3")):
        save(f"hoja{i + 1}", peak(fade(trim(K("rpg-audio/" + n)), 0.36, 0.08), 0.85))
    pen = K("opengameart/pencil-1")
    env = np.convolve(np.abs(pen), np.ones(900) / 900, "same")
    cuts, i = [], 0
    while i < len(pen) - 5000 and len(cuts) < 6:  # cada trazo del lápiz, por separado
        if env[i] > env.max() * 0.35:
            cuts.append(pen[max(0, i - 700) : i + 5200])
            i += 7600
        else:
            i += 200
    for j, x in enumerate(cuts):
        save(f"lapiz{j + 1}", loud(fade(band(x, 500, 9500), 0.12, 0.05, 0.008), 0.09))
    save(
        "sello",
        peak(
            fade(
                mix(0.3, (peak(trim(K("rpg-audio/bookPlace1"))), 0, 0.8), (peak(felt[0]), 0, 0.5)), 0.28, 0.12
            ),
            0.9,
        ),
    )
    save("tic", peak(fade(trim(K("opengameart/clock_tick-3")), 0.13, 0.05), 0.8))
    save("rama", peak(fade(trim(K("opengameart/twig_snap-1"), th=0.2), 0.26, 0.1), 0.8))
    save("fosforo", peak(fade(trim(K("freesound/matchstick-1")), 0.9, 0.4), 0.8))
    save("corcho", peak(fade(trim(K("opengameart/pop-5")), 0.16, 0.06), 0.8))
    # ---- instrumentos: (nombre, archivo con {}, {nota escrita: MIDI}, segundos, ataque, volumen)
    P = "Keys/Upright Nr1/UR1_{}_mf_RR1.wav"
    sets = [
        ("piano", P, {"C3": 48, "G3": 55, "C4": 60, "G4": 67, "C5": 72, "G5": 79, "C6": 84}, 3.2, 0, 0.17),
        (
            "bajo",
            "Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_{}_v1_rr1.wav",
            {"A#0": 34, "D1": 38, "F#1": 42, "A1": 45, "C#2": 49, "E2": 52},
            1.5,
            0,
            0.2,
        ),
        (
            "marimba",
            "Percussion/Marimba/Marimba_hit_Outrigger_{}_loud_01.wav",
            {"G2": 55, "F3": 65, "C4": 72, "G4": 79, "F5": 89},
            1.5,
            0,
            0.17,
        ),
        (
            "campana",
            "Percussion/Glock/glock_medium_{}.wav",
            {"G4": 79, "C5": 84, "G5": 91, "C6": 96},
            2.0,
            0,
            0.12,
        ),
        (
            "arpa",
            "Strings/Harp/KSHarp_{}_mf.wav",
            {"D4": 62, "A4": 69, "E5": 76, "B5": 83, "F6": 89},
            2.0,
            0,
            0.15,
        ),
        (
            "flauta",
            "Woodwinds/Flute/susvib/LDFlute_susvib_{}_v1_1.wav",
            {"A3": 69, "E4": 76, "C5": 84},
            2.6,
            0.012,
            0.14,
        ),
        (
            "clarinete",
            "Woodwinds/Clarinet/susLong/DCClar_susLong_{}_v2_rr1_sum.wav",
            {"F3": 65, "A#3": 70, "D4": 74, "F4": 77, "A#4": 82},
            1.9,
            0.008,
            0.14,
        ),
        (
            "sordina",
            "Brass/Trumpet/harmonM-sus/Sum_SHTrumpet_harmonM-sus_{}_v1_rr1.wav",
            {"G#3": 68, "D4": 74, "F4": 77, "A4": 81},
            2.4,
            0.01,
            0.13,
        ),
        (
            "trompeta",
            "Brass/Trumpet/sus/Sum_SHTrumpet_sus_{}_v3_rr1.wav",
            {"C3": 60, "G3": 67, "D4": 74, "A4": 81},
            1.9,
            0.004,
            0.16,
        ),
        (
            "cuerdas",
            "Strings/Cello Section/susvib/susvib_{}_v1_1.wav",
            {"C1": 48, "F2": 53, "A2": 57, "C3": 60, "E3": 64, "G3": 67},
            5.6,
            0.25,
            0.13,
        ),
    ]
    for name, pat, notes, dur, att, vol in sets:
        for wr, midi in notes.items():
            x = tune(trim(V(pat.format(wr)), th=0.06 if att else 0.03), midi)
            save(f"{name}-{midi}", loud(fade(x, dur, dur * 0.4, att), vol), "64k")
    # ---- percusión de la banda
    perc = [
        ("bombo", "Percussion/BDrumNewhit_v2_rr1_Sum.wav", 0.5, 0.9),
        ("aro", "VSCO 1 Percussion/drums/snare/drum1/snare1_click.wav", 0.14, 0.7),
        ("tarola", "Percussion/Snare2-taps_v2_rr1_Sum.wav", 0.16, 0.7),
        ("shaker1", "VSCO 1 Percussion/varMetal/various/cabasa_1.wav", 0.2, 0.6),
        ("shaker2", "VSCO 1 Percussion/varMetal/various/cabasa_6.wav", 0.2, 0.6),
        ("ride", "Percussion/susCymb1-hitstick_mp_rr1.wav", 0.9, 0.6),
        ("clave", "VSCO 1 Percussion/varWood/wood_click_mp.wav", 0.16, 0.7),
        ("triangulo", "Percussion/Triangle3-HitM_v1_rr1_Sum.wav", 0.9, 0.5),
        ("platillo", "Percussion/cymbal-crash1_mp_rr1.wav", 2.4, 0.8),
        ("timbal", "Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav", 2.4, 0.9),
        ("redoble", "Percussion/Timpani/Rolls/Timpani1_Roll_v3_rr1_Sum.wav", 3.2, 0.8),
        ("gong", "Percussion/gongHit_mf.wav", 4.5, 0.85),
    ]
    for name, p, dur, pk in perc:
        x = trim(V(p), th=0.08)
        if name in ("timbal", "redoble"):
            x = speed(x, 0.81)  # de fa sostenido a re, la tonalidad del duelo
        save(name, peak(fade(x, dur, dur * 0.6, 0.004 if name.startswith("shaker") else 0), pk), "64k")
    # el platillo que crece: se corta para que llegue a lo más alto a los 1.6 s
    x = V("Percussion/susCymb1-cresc-Short_v1.wav")
    top = int(np.argmax(np.convolve(np.abs(x), np.ones(4000) / 4000, "same")))
    a = max(0, top - int(1.6 * SR))
    save("crece", peak(fade(x[a:], 2.6, 0.9, 0.5), 0.8), "64k")
    n = [f for f in os.listdir(OUT) if f.endswith(".mp3")]
    print(len(n), "sonidos,", sum(os.path.getsize(os.path.join(OUT, f)) for f in n) // 1024, "KB")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
