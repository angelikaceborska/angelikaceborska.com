"""Draws the faces of the Playground's Camerall icon tile as images.

The tile (components/playground/camerall-tile.ts) spins an app icon of the
Camerall mark through three faces, the way Angelika's animation reference
spins an icon: black with the mark in white, white with the mark in black,
and blue with the mark in glass. In the reference the mark goes out of
focus as a face turns in and comes back into focus as it settles, while the
icon's outline stays sharp. So each face comes in three focuses, and the
tile cross-fades between them:

  black.webp  black-1.webp  black-2.webp
  white.webp  white-1.webp  white-2.webp
  blue.webp   blue-1.webp   blue-2.webp

-1 is blurred by BLUR_1 icon units (a standard deviation) and -2 by BLUR_2.
Only what is inside the icon blurs; its outline is cut afterwards, sharp.

The mark is Camerall's pixel asterisk (Figma 2592:12330), 92 squares on a
14 x 14 grid, as in Camerall's CamerallMark.tsx, MARK units across in the
middle of a 100-unit icon. The icon is a superellipse, an app icon's
continuous corners.

The glass face is rendered per pixel, after the reference's blue icon. The
ground is a blue gradient, top to bottom, with a broad soft glow round the
mark, light cyan close to it. The mark is clear glass with its pixels'
corners slightly rounded: the blue behind shows through it, muted and darker
than the glow outside, lighter towards the middle, with a cooler band just inside its edge (refraction), a thin bright
rim with a faint lilac fringe (dispersion), a small soft core of light at
the middle, and highlights on the edges facing up-left (and, fainter,
down-right). Its colours are sampled from the reference.

Run from the repo root (about 30s):
  python3 scripts/camerall-faces.py
"""

import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

OUT = "public/playground/camerall"
S = 512  # px per icon side
U = S / 100  # px per icon unit
MARK = 48  # the mark's width on the 100-unit icon (the reference's apple is 54)
CELL = MARK / 14 * U  # one square of the mark, in px
OX = (S - 14 * CELL) / 2
N = 5  # the superellipse's exponent: an app icon's corners
BLUR_1 = 1.0  # the two focuses, in icon units
BLUR_2 = 3.0

# The mark's squares, row by row: runs of (first column, last column).
ROWS = [
    [(6, 7)],
    [(6, 7)],
    [(2, 3), (6, 7), (10, 11)],
    [(2, 4), (6, 7), (9, 11)],
    [(3, 10)],
    [(4, 9)],
    [(0, 13)],
    [(0, 13)],
    [(4, 9)],
    [(3, 10)],
    [(2, 4), (6, 7), (9, 11)],
    [(2, 3), (6, 7), (10, 11)],
    [(6, 7)],
    [(6, 7)],
]

# The glass face, sampled from the reference and tuned against it.
GLASS = dict(
    top="#71a7d9",  # the ground, at the top
    bot="#5382ba",  # and the bottom
    lift="#86b8e6",  # lighter behind the mark
    lift_a=0.35,
    corner="#4a76b0",  # deeper in the corners
    corner_a=0.15,
    halo="#bfe2f8",  # the glow close to the mark, a light cyan
    halo_wide="#95c6ec",  # and further out
    glow=((2.2, 1.0), (5.5, 0.85), (14, 0.8)),  # its widths (units) and weights
    near=2.2,
    round=0.22,  # how much the pixels' corners round, in squares
    bevel=0.35,  # the rounding of the glass's edge, in squares
    soften=0.6,  # and of its slopes, in units
    slope=22,
    clear="#b9d0ea",  # the glass in the middle, darker than the glow round it
    tips="#a3bfe0",  # and at the arm tips
    tips_r=0.24,  # how far out the tips are, in icons
    tint=0.8,  # how much the glass tints the blue behind it
    refract="#8ea9d8",
    refract_a=0.5,
    fringe="#d8c6e6",
    fringe_a=0.5,
    rim="#f5faff",
    rim_a=0.85,
    core_r=0.0025,  # the core of light (a Gaussian's 2σ², in icons²)
    core_a=0.7,
    shine=18,  # the highlights' tightness, and strengths up-left and down-right
    shine_a=0.5,
    shine2_a=0.22,
)


def supersampled(draw, ss=4):
    big = Image.new("L", (S * ss, S * ss), 0)
    draw(ImageDraw.Draw(big), ss)
    return big.resize((S, S), Image.BOX)


def mark_mask():
    def draw(d, ss):
        for y, runs in enumerate(ROWS):
            for a, b in runs:
                d.rectangle(
                    [
                        round((OX + a * CELL) * ss),
                        round((OX + y * CELL) * ss),
                        round((OX + (b + 1) * CELL) * ss) - 1,
                        round((OX + (y + 1) * CELL) * ss) - 1,
                    ],
                    fill=255,
                )

    return supersampled(draw)


def squircle_mask():
    def draw(d, ss):
        pts = []
        for i in range(1440):
            a = 2 * math.pi * i / 1440
            c, s = math.cos(a), math.sin(a)
            pts.append(
                (
                    (0.5 + 0.5 * math.copysign(abs(c) ** (2 / N), c)) * S * ss,
                    (0.5 + 0.5 * math.copysign(abs(s) ** (2 / N), s)) * S * ss,
                )
            )
        d.polygon(pts, fill=255)

    return supersampled(draw)


def floats(im):
    return [v / 255 for v in im.get_flattened_data()]


def box(src, r):
    """A box blur of radius r px, along the rows and then the columns."""
    w = 2 * r + 1
    out = [0.0] * (S * S)
    for y in range(S):
        row = src[y * S : (y + 1) * S]
        acc = row[0] * (r + 1) + sum(row[1 : r + 1])
        for x in range(S):
            out[y * S + x] = acc / w
            acc += row[min(S - 1, x + r + 1)] - row[max(0, x - r)]
    res = [0.0] * (S * S)
    for x in range(S):
        col = out[x::S]
        acc = col[0] * (r + 1) + sum(col[1 : r + 1])
        for y in range(S):
            res[y * S + x] = acc / w
            acc += col[min(S - 1, y + r + 1)] - col[max(0, y - r)]
    return res


def gauss(src, sigma):
    """About a Gaussian blur of sigma px (three box blurs), in floats."""
    r = max(1, round(math.sqrt(4 * sigma * sigma + 1) / 2 - 0.5))
    for _ in range(3):
        src = box(src, r)
    return src


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]


def mix(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def smooth(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def unit(v):
    n = math.sqrt(sum(c * c for c in v))
    return [c / n for c in v]


def flat(ground, ink):
    im = Image.new("RGB", (S, S), ground)
    im.paste(Image.new("RGB", (S, S), ink), (0, 0), mark_mask())
    return im


def glass():
    P = GLASS
    # The mark, its pixels' corners rounded a little.
    M = [smooth(0.42, 0.58, r) for r in gauss(floats(mark_mask()), P["round"] * CELL)]
    # B is 0.5 on the glass's edge and nears 1 inside it; the glass's
    # height rises from its edge as a rounded bevel.
    B = gauss(M, P["bevel"] * CELL)
    Hgt = gauss([math.sqrt(max(0.0, b - 0.5) * 2) * m for b, m in zip(B, M)], P["soften"] * U)
    glows = [(gauss(M, w * U), a) for w, a in P["glow"]]
    near = glows[0][0]
    # Highlights: halfway vectors for lights up-left and down-right.
    h1 = unit([a + b for a, b in zip(unit([-0.55, -0.75, 0.9]), [0, 0, 1])])
    h2 = unit([a + b for a, b in zip(unit([0.55, 0.75, 0.9]), [0, 0, 1])])
    top, bot, lift, corner = rgb(P["top"]), rgb(P["bot"]), rgb(P["lift"]), rgb(P["corner"])
    halo, halo_wide = rgb(P["halo"]), rgb(P["halo_wide"])
    clear, tips = rgb(P["clear"]), rgb(P["tips"])
    refract, fringe, rim = rgb(P["refract"]), rgb(P["fringe"]), rgb(P["rim"])
    noise = random.Random(7)  # a little dither, so the gradients don't band
    px = []
    for y in range(S):
        v = y / (S - 1)
        for x in range(S):
            u = x / (S - 1)
            i = y * S + x
            r2 = (u - 0.5) ** 2 + (v - 0.5) ** 2
            g = mix(top, bot, smooth(0.0, 1.0, v))
            g = mix(g, lift, P["lift_a"] * math.exp(-r2 / 0.07))
            g = mix(g, corner, P["corner_a"] * smooth(0.12, 0.5, r2))
            g = mix(g, halo_wide, min(1, sum(a * G[i] for G, a in glows)))
            g = mix(g, halo, min(1, glows[0][1] * near[i] * P["near"]))
            m = M[i]
            c = g
            if m > 0:
                b = B[i]
                dx = Hgt[min(i + 1, y * S + S - 1)] - Hgt[max(i - 1, y * S)]
                dy = Hgt[min(i + S, S * S - 1)] - Hgt[max(i - S, 0)]
                n = unit([-dx * P["slope"], -dy * P["slope"], 1.0])
                body = mix(g, mix(clear, tips, smooth(0.0, P["tips_r"], math.sqrt(r2))), P["tint"])
                body = mix(body, refract, P["refract_a"] * smooth(0.55, 0.62, b) * (1 - smooth(0.66, 0.9, b)))
                body = mix(body, fringe, P["fringe_a"] * smooth(0.52, 0.56, b) * (1 - smooth(0.58, 0.64, b)))
                body = mix(body, rim, P["rim_a"] * (1 - smooth(0.5, 0.56, b)))
                body = mix(body, [1, 1, 1], P["core_a"] * math.exp(-r2 / P["core_r"]))
                shine = P["shine_a"] * max(0, sum(n[j] * h1[j] for j in range(3))) ** P["shine"]
                shine += P["shine2_a"] * max(0, sum(n[j] * h2[j] for j in range(3))) ** P["shine"]
                body = mix(body, [1, 1, 1], min(1, shine))
                c = mix(g, body, m)
            d = (noise.random() - 0.5) / 255
            px.append(tuple(round(max(0, min(1, ch + d)) * 255) for ch in c))
    im = Image.new("RGB", (S, S))
    im.putdata(px)
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    outline = squircle_mask()
    faces = {
        "black": lambda: flat("#000000", "#ffffff"),
        "white": lambda: flat("#fcfcfc", "#000000"),
        "blue": glass,
    }
    for name, draw in faces.items():
        face = draw()
        for suffix, blur in (("", 0), ("-1", BLUR_1), ("-2", BLUR_2)):
            im = face.filter(ImageFilter.GaussianBlur(blur * U)) if blur else face.copy()
            im.putalpha(outline)
            path = f"{OUT}/{name}{suffix}.webp"
            im.save(path, "WEBP", quality=90, alpha_quality=100, method=6)
            print(path, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    main()
