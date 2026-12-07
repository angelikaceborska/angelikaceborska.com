"""Bakes the Playground dock tile's wallpaper and the dock's glass into images.

The dock (components/playground/dock-tile.ts) sits on a photo wallpaper, and
its bar is macOS's Liquid Glass: the wallpaper seen through it lightly
blurred, more colourful and a little brighter, under a thin tint. As a CSS
backdrop-filter that would be blur(10px) saturate(1.8) brightness(1.06), but
a live blur on moving tiles costs frames, so the glass is drawn here once
instead, on the tile's 680 × 425 artboard at 1.5×, the same size as the
wallpaper, so the CSS can line the two up. The rim, sheen and shadow are
CSS (DockTile.css), since they follow the bar as it widens.

  wall.webp         the photo, cropped to the artboard's shape (centred)
  glass-light.webp  the wallpaper through the glass, under a white tint
  glass-dark.webp   the same under a dark tint, for dark mode

Run from the repo root (needs Pillow):
  python3 scripts/dock-wallpaper.py photo.jpg   new wallpaper, then the glass
  python3 scripts/dock-wallpaper.py             the glass again, from wall.webp
"""

import sys

from PIL import Image, ImageFilter, ImageOps

W, H = 680, 425  # the artboard, in CSS px
SCALE = 1.5
SIZE = (round(W * SCALE), round(H * SCALE))
OUT = "public/playground/dock"

BLUR = 10  # CSS px, a standard deviation, as in CSS blur()
SATURATE = 1.8
BRIGHTNESS = 1.06
TINTS = {
    "light": ((255, 255, 255), 0.3),
    "dark": ((18, 18, 22), 0.42),
}


def saturate_matrix(s):
    # CSS saturate(), as the Filter Effects spec defines it, for Image.convert.
    return (
        0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0,
        0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0,
        0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0,
    )


def glass(wall, tint):
    # Mirror the edges before blurring, as browsers do for backdrop-filter,
    # so the bar near the bottom edge doesn't darken.
    w, h = wall.size
    pad = round(BLUR * SCALE * 3)
    big = Image.new("RGB", (w + 2 * pad, h + 2 * pad))
    for dx in (-w, 0, w):
        for dy in (-h, 0, h):
            tile = ImageOps.mirror(wall) if dx else wall
            tile = ImageOps.flip(tile) if dy else tile
            big.paste(tile, (pad + dx, pad + dy))
    blurred = big.filter(ImageFilter.GaussianBlur(BLUR * SCALE)).crop((pad, pad, pad + w, pad + h))
    out = blurred.convert("RGB", saturate_matrix(SATURATE)).point(lambda v: min(255, round(v * BRIGHTNESS)))
    (r, g, b), a = tint
    return Image.blend(out, Image.new("RGB", out.size, (r, g, b)), a)


if len(sys.argv) > 1:
    photo = Image.open(sys.argv[1]).convert("RGB")
    ImageOps.fit(photo, SIZE, Image.LANCZOS).save(f"{OUT}/wall.webp", quality=82, method=6)

wall = Image.open(f"{OUT}/wall.webp").convert("RGB")
for name, tint in TINTS.items():
    glass(wall, tint).save(f"{OUT}/glass-{name}.webp", quality=88, method=6)
mean = wall.resize((1, 1), Image.BOX).getpixel((0, 0))
print("done; the wallpaper's mean colour is #%02x%02x%02x" % mean)
