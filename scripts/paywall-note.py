"""Bakes the handwriting on the Playground paywall tile's card.

The paywall (components/playground/paywall-tile.ts) draws an envelope in CSS,
traced from the photo of a pink envelope in the Figma section "Paywall"
(928:808). Its card carries the photo's note, "You didn't come this far just
to stop here", which writes itself on word by word as each new envelope
opens. So the handwriting is lifted off the photo here:

  ink.webp       the handwriting alone, its alpha the ink, over nothing

Under each stroke, the paper's colour is taken from the paper around it (a
blur that counts only pixels away from the ink), and the ink's alpha is how
much darker than that paper the pixel is. Put back over the paper, the ink
gives the photo again, to within about one level on average.

The ink is near-neutral and the envelope pink, so only grey pixels count as
ink, and the flap's edge is left alone.

The ink is cropped to the writing and saved at half the photo's size, about
2.3× the 226px the photo has on the 402px-wide phone. The script prints where
it lands on the photo, the box of each line of writing, and the runs of ink
along each line, which paywall-tile.ts uses: the boxes as LINES, and the
runs, grouped into the words they spell, as WORDS. The pen writes a word at a
time and lifts between them.

Run from the repo root (needs Pillow), with the PNG exported from Figma:
  python3 scripts/paywall-note.py envelope.png
"""

import sys

from PIL import Image, ImageChops, ImageFilter

OUT = "public/playground/paywall"
SCALE = 0.5

NOTE = (290, 360, 770, 605)  # the handwriting, with a margin of paper
INK_BOX = (308, 370, 748, 596)  # what ink.webp keeps
INK_RGB = (30, 30, 32)  # the pen
INK_DARK = 30  # the pen's luminance at full strength
PAPER_BLUR = 10  # px of paper around a stroke that set its colour


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def split(photo):
    note = photo.crop(NOTE).convert("RGB")
    w, h = note.size
    px = note.load()
    L = note.convert("L").load()

    # The strokes' cores: dark and grey. Widened to take in their soft edges.
    core = Image.new("L", (w, h), 0)
    pc = core.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if L[x, y] < 212 and max(r, g, b) - min(r, g, b) < 22:
                pc[x, y] = 255
    near = core.filter(ImageFilter.MaxFilter(9))
    keep = ImageChops.invert(near)

    # The paper under the strokes, from the paper around them, and the ink
    # as how much darker than it each pixel is.
    black = Image.new("L", (w, h), 0)
    num = [Image.composite(ch, black, keep).filter(ImageFilter.GaussianBlur(PAPER_BLUR)) for ch in note.split()]
    den = keep.filter(ImageFilter.GaussianBlur(PAPER_BLUR)).load()
    num = [c.load() for c in num]
    pn = near.load()

    alpha = Image.new("L", (w, h), 0)
    pa = alpha.load()
    for y in range(h):
        for x in range(w):
            if not pn[x, y]:
                continue
            d = max(den[x, y], 1)
            paper = tuple(min(255, round(num[i][x, y] * 255 / d)) for i in range(3))
            lp = lum(paper)
            pa[x, y] = round(255 * max(0.0, min(1.0, (lp - L[x, y] - 3) / (lp - INK_DARK - 3))))

    ink = Image.new("RGBA", photo.size, INK_RGB + (0,))
    layer = Image.new("RGBA", (w, h), INK_RGB + (0,))
    layer.putalpha(alpha)
    ink.paste(layer, NOTE[:2])
    return ink, alpha


def runs(on):
    """The (start, end) of each run of True."""
    out, start = [], None
    for i, v in enumerate(list(on) + [False]):
        if v and start is None:
            start = i
        elif not v and start is not None:
            out.append((start, i))
            start = None
    return out


def lines(alpha):
    """Each line of writing, on the photo: its box, from the rows of ink split
    at the gaps, and the runs of ink along it, from its columns."""
    w, h = alpha.size
    pa = alpha.load()
    rows = [any(pa[x, y] > 40 for x in range(w)) for y in range(h)]
    out = []
    for y0, y1 in runs(rows):
        cols = [any(pa[x, y] > 40 for y in range(y0, y1)) for x in range(w)]
        ink = [(NOTE[0] + a, NOTE[0] + b) for a, b in runs(cols)]
        out.append(((ink[0][0], NOTE[1] + y0, ink[-1][1], NOTE[1] + y1), ink))
    return out


def save(img, box, name):
    crop = img.crop(box)
    size = (round(crop.width * SCALE), round(crop.height * SCALE))
    crop.resize(size, Image.LANCZOS).save(f"{OUT}/{name}", quality=90, method=6)
    print(f"{name}: {box} on the photo, saved at {size[0]} × {size[1]}")


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    photo = Image.open(sys.argv[1]).convert("RGBA")
    ink, alpha = split(photo)
    save(ink, INK_BOX, "ink.webp")
    for i, (box, ink) in enumerate(lines(alpha), 1):
        print(f"line {i}: {box}")
        print(f"  ink runs: {ink}")


if __name__ == "__main__":
    main()
