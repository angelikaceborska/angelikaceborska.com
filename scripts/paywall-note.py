"""Bakes the Playground paywall tile's envelope and its handwritten note.

The paywall (components/playground/paywall-tile.ts) shows the photo of a pink
envelope from the Figma section "Paywall" (928:808), with a note in it that
reads "You didn't come this far just to stop here". In the tile the note
writes itself on and rubs itself out as the plans page, the way the sketches
draw and undraw in Angelika's animation reference. So the photo is split in
two here:

  envelope.webp  the envelope, its note left blank
  ink.webp       the handwriting alone, its alpha the ink, over nothing

Under each stroke, the paper's colour is taken from the paper around it (a
blur that counts only pixels away from the ink), and the ink's alpha is how
much darker than that paper the pixel is. Put back over the blank note, the
ink gives the photo again, to within about one level on average.

The ink is near-neutral and the envelope pink, so only grey pixels count as
ink, and the flap's edge is left alone.

Both are cropped (the envelope to its own outline, the ink to the writing)
and saved at half the photo's size, about 2.3× the 226px the photo has on
the 402px-wide phone. The script prints where each lands on the photo, and
the box of each line of writing, which paywall-tile.ts uses.

Run from the repo root (needs Pillow), with the PNG exported from Figma:
  python3 scripts/paywall-note.py envelope.png
"""

import sys

from PIL import Image, ImageChops, ImageFilter

OUT = "public/playground/paywall"
SCALE = 0.5

ENVELOPE = (161, 153, 966, 980)  # the envelope's outline on the photo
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

    # The paper under the strokes, from the paper around them.
    black = Image.new("L", (w, h), 0)
    num = [Image.composite(ch, black, keep).filter(ImageFilter.GaussianBlur(PAPER_BLUR)) for ch in note.split()]
    den = keep.filter(ImageFilter.GaussianBlur(PAPER_BLUR)).load()
    num = [c.load() for c in num]
    pn = near.load()

    blank = note.copy()
    pb = blank.load()
    alpha = Image.new("L", (w, h), 0)
    pa = alpha.load()
    for y in range(h):
        for x in range(w):
            if not pn[x, y]:
                continue
            d = max(den[x, y], 1)
            paper = tuple(min(255, round(num[i][x, y] * 255 / d)) for i in range(3))
            pb[x, y] = paper
            lp = lum(paper)
            pa[x, y] = round(255 * max(0.0, min(1.0, (lp - L[x, y] - 3) / (lp - INK_DARK - 3))))

    envelope = photo.copy()
    envelope.paste(blank, NOTE[:2])
    ink = Image.new("RGBA", photo.size, INK_RGB + (0,))
    layer = Image.new("RGBA", (w, h), INK_RGB + (0,))
    layer.putalpha(alpha)
    ink.paste(layer, NOTE[:2])
    return envelope, ink, alpha


def lines(alpha):
    """The box of each line of writing, on the photo: rows of ink, split at the gaps."""
    w, h = alpha.size
    pa = alpha.load()
    rows = [any(pa[x, y] > 40 for x in range(w)) for y in range(h)]
    runs, start = [], None
    for y, on in enumerate(rows + [False]):
        if on and start is None:
            start = y
        elif not on and start is not None:
            runs.append((start, y))
            start = None
    out = []
    for y0, y1 in runs:
        xs = [x for x in range(w) if any(pa[x, y] > 40 for y in range(y0, y1))]
        out.append((NOTE[0] + xs[0], NOTE[1] + y0, NOTE[0] + xs[-1] + 1, NOTE[1] + y1))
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
    envelope, ink, alpha = split(photo)
    save(envelope, ENVELOPE, "envelope.webp")
    save(ink, INK_BOX, "ink.webp")
    for i, box in enumerate(lines(alpha), 1):
        print(f"line {i}: {box}")


if __name__ == "__main__":
    main()
