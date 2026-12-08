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

-1 is blurred by BLUR_1 icon units (a standard deviation) and -2 by BLUR_2,
where the icon is 100 units across. Only what is inside the icon blurs; its
outline is cut afterwards, sharp.

The icon is Figma's (Camerall, "Frame 1", 4928:3276): 86px square with
20px corners, and the mark 52px across in its middle. The mark is
Camerall's pixel asterisk (Figma 2592:12330), 92 squares on a 14 x 14 grid,
as in Camerall's CamerallMark.tsx.

The blue face is that frame. Its ground is a vertical gradient, #B9E2FF to
#99D4FF, and the mark is white at 32% under one of Figma's Glass effects
(light 315 degrees at 80%, refraction 50%, depth 1, dispersion 32%, frost
10). On a smooth ground the effect's frost and refraction don't show; what
does is a thin rim of light just inside the mark's edge. It is drawn here as
it was measured from Figma's render of the frame at 6x (each Figma px 6 px):
  - It adds white light, the same amount to each channel, clipped at white.
  - It lies on a bevel whose outside corners are rounded (ROUND Figma px):
    full strength to RIM_DEPTH[0] Figma px in, gone by RIM_DEPTH[1].
  - Its strength follows the way the bevel faces. The light runs along the
    diagonal from up-left to down-right: RIM_LIGHT[0] on edges facing up or
    left, RIM_LIGHT[1] down or right, and nothing on the up-right and
    down-left diagonals (FACING). So the rim wraps round the mark's up-left
    and down-right corners and breaks off at the others.
  - It dims towards the mark's inside corners (INSIDE).
Nothing is drawn outside the mark. Drawn at 516 px, it comes within 8
levels of Figma's render on 99.5% of the icon's pixels, and within 32 on
all of them.

Run from the repo root (about 25s):
  python3 scripts/camerall-faces.py
"""

import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

OUT = "public/playground/camerall"
S = 512  # px per icon side
FRAME = 86  # Figma's icon, in Figma px
P = S / FRAME  # px per Figma px
U = S / 100  # px per icon unit
CELL = 52 / 14 * P  # one square of the mark: the mark is 52 Figma px across
OX = (S - 14 * CELL) / 2
RADIUS = 20  # the icon's corners, in Figma px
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

# The blue face, from Figma and its render.
GROUND = ((0.0, "#b9e2ff"), (0.4994, "#a9dbff"), (1.0, "#99d4ff"))  # top to bottom
FILL = 0.32  # the mark's white
RIM_LIGHT = (0.19, 0.30)  # edges facing up or left, and down or right
RIM_DEPTH = (0.22, 0.8)  # Figma px
ROUND = 1.4  # the bevel's outside corners, Figma px
# How the light falls off as the bevel turns from the lit diagonal (|c| = 1)
# to the unlit one (c = 0), where c is the cosine between its facing and
# the down-right diagonal; an edge facing straight up has |c| = 0.71.
FACING = (0.42, 0.72)
# How much the rim dims at an inside corner, and over how many Figma px
# from it, by the diagonal the corner faces.
INSIDE = {"unlit": (0.7, 1.0), "lit": (0.6, 0.35)}


def supersampled(draw, ss=4):
    big = Image.new("L", (S * ss, S * ss), 0)
    draw(ImageDraw.Draw(big), ss)
    return big.resize((S, S), Image.BOX)


def cells():
    return {(c, r) for r, runs in enumerate(ROWS) for a, b in runs for c in range(a, b + 1)}


def mark_mask():
    def draw(d, ss):
        for c, r in cells():
            d.rectangle(
                [
                    round((OX + c * CELL) * ss),
                    round((OX + r * CELL) * ss),
                    round((OX + (c + 1) * CELL) * ss) - 1,
                    round((OX + (r + 1) * CELL) * ss) - 1,
                ],
                fill=255,
            )

    return supersampled(draw)


def outline_mask():
    def draw(d, ss):
        d.rounded_rectangle([0, 0, S * ss - 1, S * ss - 1], radius=RADIUS * P * ss, fill=255)

    return supersampled(draw)


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]


def mix(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def smooth(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def ground(t):
    for (t0, c0), (t1, c1) in zip(GROUND, GROUND[1:]):
        if t <= t1:
            return mix(rgb(c0), rgb(c1), (t - t0) / (t1 - t0))
    return rgb(GROUND[-1][1])


def outline_runs(F):
    """The mark's outline as straight runs on the grid: (axis, line, start,
    end, side, corners). axis "x" runs along a row line and "y" down a
    column line; side is +1 when the mark lies after the line (below or to
    the right) and -1 before it; corners are each end's kind."""

    def corner(vx, vy):
        n = sum((vx - i, vy - j) in F for i in (0, 1) for j in (0, 1))
        return "inside" if n == 3 else "outside"

    runs = []
    for axis in ("x", "y"):
        for line in range(15):
            run = None
            for k in range(15):
                side = 0
                if k < 14:
                    a, b = ((k, line - 1), (k, line)) if axis == "x" else ((line - 1, k), (line, k))
                    side = (b in F) - (a in F)
                if run and side != run[1]:
                    if axis == "x":
                        kinds = (corner(run[0], line), corner(k, line))
                    else:
                        kinds = (corner(line, run[0]), corner(line, k))
                    runs.append((axis, line, run[0], k, run[1], kinds))
                    run = None
                if side and not run:
                    run = (k, side)
    return runs


def facing(axis, side):
    """The outward normal of a run's edge."""
    if axis == "x":
        return (0, -1) if side > 0 else (0, 1)
    return (-1, 0) if side > 0 else (1, 0)


def light(nx, ny):
    """The rim's strength where the bevel faces (nx, ny)."""
    c = (nx + ny) / math.sqrt(2)
    return RIM_LIGHT[1 if c > 0 else 0] * smooth(FACING[0], FACING[1], abs(c))


def depth(d):
    """The rim's falloff d px into the bevel."""
    return 1 - smooth(RIM_DEPTH[0], RIM_DEPTH[1], max(0.0, d) / P)


def rim():
    """The Glass effect's light, per pixel, inside the mark. Each pixel near
    the edge takes its light from the nearest part of the bevel's outline:
    a straight edge, a rounded outside corner, or an inside corner."""
    runs = outline_runs(cells())
    corners = {}  # grid point: (kind, the normals of the edges meeting there)
    for axis, line, a, b, side, kinds in runs:
        for g, kind in ((a, kinds[0]), (b, kinds[1])):
            corners.setdefault((g, line) if axis == "x" else (line, g), (kind, []))[1].append(facing(axis, side))

    def dims(normals):
        dx, dy = (sum(n[i] for n in normals) for i in (0, 1))
        return INSIDE["lit" if dx * dy > 0 else "unlit"]

    best = [None] * (S * S)  # (depth px, light)
    reach = RIM_DEPTH[1] * P

    def offer(x, y, d, v):
        i = y * S + x
        if best[i] is None or d < best[i][0]:
            best[i] = (d, v)

    for axis, line, a, b, side, kinds in runs:
        k = light(*facing(axis, side))
        edge = OX + line * CELL
        ends = [(OX + g * CELL, (g, line) if axis == "x" else (line, g), kind) for g, kind in ((a, kinds[0]), (b, kinds[1]))]
        lo = ends[0][0] + (ROUND * P if kinds[0] == "outside" else 0)
        hi = ends[1][0] - (ROUND * P if kinds[1] == "outside" else 0)
        for u in range(max(0, int(lo)), min(S, int(hi) + 1)):
            if not lo <= u + 0.5 <= hi:
                continue
            f = k
            for at, g, kind in ends:
                if kind == "inside":
                    amount, over = dims(corners[g][1])
                    f *= 1 - amount * math.exp(-abs(u + 0.5 - at) / P / over)
            for w in range(max(0, int(edge - reach) - 2), min(S, int(edge + reach) + 3)):
                d = (w + 0.5 - edge) * side
                if -1 <= d <= reach:
                    offer(*((u, w) if axis == "x" else (w, u)), d, f * depth(d))

    for (gx, gy), (kind, normals) in corners.items():
        if len(normals) != 2:  # the mark has no corners where squares only touch
            continue
        vx, vy = OX + gx * CELL, OX + gy * CELL
        (ax, ay), (bx, by) = normals
        if kind == "outside":
            # A quarter circle round a centre ROUND in from the corner.
            r = ROUND * P
            cx, cy = vx - r * (ax + bx), vy - r * (ay + by)
            for y in range(max(0, int(min(vy, cy)) - 2), min(S, int(max(vy, cy)) + 3)):
                for x in range(max(0, int(min(vx, cx)) - 2), min(S, int(max(vx, cx)) + 3)):
                    px, py = x + 0.5 - cx, y + 0.5 - cy
                    if px * ax + py * ay < 0 or px * bx + py * by < 0:
                        continue
                    L = math.hypot(px, py) or 1e-9
                    if r - L <= reach:
                        offer(x, y, r - L, light(px / L, py / L) * depth(r - L))
        else:
            # Inside the corner, the nearest part of the outline is its point.
            amount, _ = dims(normals)
            for y in range(max(0, int(vy - reach) - 2), min(S, int(vy + reach) + 3)):
                for x in range(max(0, int(vx - reach) - 2), min(S, int(vx + reach) + 3)):
                    px, py = x + 0.5 - vx, y + 0.5 - vy
                    if px * ax + py * ay >= 0 or px * bx + py * by >= 0:
                        continue
                    L = math.hypot(px, py)
                    if L <= reach:
                        offer(x, y, L, (1 - amount) * light(-px / L, -py / L) * depth(L))

    return [b[1] if b else 0.0 for b in best]


def flat(ground_colour, ink):
    im = Image.new("RGB", (S, S), ground_colour)
    im.paste(Image.new("RGB", (S, S), ink), (0, 0), mark_mask())
    return im


def glass():
    M = [v / 255 for v in mark_mask().get_flattened_data()]
    R = rim()
    noise = random.Random(7)  # a little dither, so the gradient doesn't band
    px = []
    for y in range(S):
        g = ground((y + 0.5) / S)
        white = mix(g, [1, 1, 1], FILL)
        for x in range(S):
            i = y * S + x
            m = M[i]
            c = g
            if m > 0:
                c = mix(g, [min(1, ch + R[i]) for ch in white], m)
            d = (noise.random() - 0.5) / 255
            px.append(tuple(round(max(0, min(1, ch + d)) * 255) for ch in c))
    im = Image.new("RGB", (S, S))
    im.putdata(px)
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    outline = outline_mask()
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
