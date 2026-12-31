"""Bakes the images of the Playground's Copass ID tile.

The tile (components/playground/copass-tile.ts) is the card part of Copass
ID's sign-up, from Figma (file "Copass ID", section "Day 0", 128:222). This
takes what Figma exports, in one folder, and writes the four images the tile
uses to public/playground/copass/, at 1.4 px or more per artboard px (what
the widest tile shows on a 2x screen):

  backdrop.webp  the page's gradient: the middle 640 of Figma's 1376-wide
                 container (gradient.png, the container's fill at 2x)
  photo.webp     the holder's photo (photo.jpg), cropped to the square the
                 card shows
  flower.webp    the card's dotted flower (flower.png, dark dots on white),
                 cropped to the part the card shows, as black on
                 transparent; the tile sets its strength
  frost.webp     the signed card (card.png, at 2x), blurred. The wallet's
                 pocket is frosted: Figma blurs what is behind it by 12px
                 under #F2F2F2 at 90%. A live backdrop-filter on a moving
                 tile costs frames, so the tile slides this copy along
                 behind the pocket's fill in step with the card. It covers
                 FROST_PAD artboard px round the card on every side.

The tile's lettering is Figma's outlines, one SVG a label, since General Sans
may not be served from a website's own repository; they are in the same
folder and don't come from here.

Run from the repo root (needs Pillow):
  python3 scripts/copass-images.py path/to/exports
"""

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path("public/playground/copass")

PX = 1.5  # shipped px per artboard px
ARTBOARD = (640, 836)
CONTAINER_W = 1376

PHOTO_SIDE = 304  # the 152px square, at 2x
PHOTO_TOP = 0.251562  # where the crop starts, in photo widths (Figma's fill)

CARD = (400, 240)
FLOWER_TOP = 80 / 400  # Figma's fill covers the card's width and is centred

FROST_SD = 12  # artboard px
FROST_PAD = 36
FROST_PX = 0.5


def save(im, name, **kw):
    path = OUT / name
    im.save(path, method=6, **kw)
    print(f"{path}  {im.width}x{im.height}  {path.stat().st_size / 1024:.1f} KB")


def premultiply(im):
    r, g, b, a = im.split()
    return Image.merge("RGBA", [ImageChops.multiply(c, a) for c in (r, g, b)] + [a])


def unpremultiply(im):
    px = [
        tuple(min(255, round(c * 255 / a)) for c in (r, g, b)) + (a,) if a else (255, 255, 255, 0)
        for r, g, b, a in im.getdata()
    ]
    out = Image.new("RGBA", im.size)
    out.putdata(px)
    return out


# The gradient.
g = Image.open(SRC / "gradient.png").convert("RGB")
k = g.width / CONTAINER_W
left = (CONTAINER_W - ARTBOARD[0]) / 2
g = g.crop([round(v * k) for v in (left, 0, left + ARTBOARD[0], ARTBOARD[1])])
save(g.resize([round(v * PX) for v in ARTBOARD], Image.LANCZOS), "backdrop.webp", quality=96)

# The photo.
p = Image.open(SRC / "photo.jpg").convert("RGB")
top = round(PHOTO_TOP * p.width)
p = p.crop((0, top, p.width, top + p.width)).resize((PHOTO_SIDE, PHOTO_SIDE), Image.LANCZOS)
save(p, "photo.webp", quality=84)

# The flower.
m = Image.open(SRC / "flower.png").convert("L")
top = round(FLOWER_TOP * m.width)
m = m.crop((0, top, m.width, top + round(m.width * CARD[1] / CARD[0])))
dots = Image.new("RGBA", m.size, (0, 0, 0, 0))
dots.putalpha(ImageChops.invert(m))
save(dots, "flower.webp", quality=50, alpha_quality=60)

# The card behind the frosted pocket.
c = premultiply(Image.open(SRC / "card.png").convert("RGBA").resize(CARD, Image.LANCZOS))
f = Image.new("RGBA", [v + 2 * FROST_PAD for v in CARD], (0, 0, 0, 0))
f.paste(c, (FROST_PAD, FROST_PAD))
f = f.filter(ImageFilter.GaussianBlur(FROST_SD))
f = f.resize([round(v * FROST_PX) for v in f.size], Image.LANCZOS)
save(unpremultiply(f), "frost.webp", quality=80, alpha_quality=90)
