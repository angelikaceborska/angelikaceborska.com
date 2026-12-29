"""Bakes the images of the Playground's Brand guidelines tile.

The tile (components/playground/brand-tile.ts) is Camerall's brand portal: its
cover and its Overview, a grid of cards with a small scene on each. Its photos,
cases, stickers and plush are the portal's own, cut down here to the size they
show at: at least 1.2 shipped pixels per px of the tile's 1200 × 750 artboard,
which is what the widest tile shows on a 2× screen.

  cover.webp           the cover photo, cropped as the portal crops it (its
                       object-fit: cover, at a scale of 1.04)
  photo-1…6.webp       the Imagery card's pile, from the bottom of it up
  cases.webp           the case picker's row, five tiles side by side
  glow.webp            the voice glow behind the Product card's composer: the
                       portal's SVG shape under its blur (a standard deviation
                       of 30), so no blur is drawn live. It covers x −20…325
                       and y 60…280 of the card's 305 × 190 stage
  sky.webp             the app icon's Sky glass face (the black and white ones
                       are the Camerall icon tile's)
  the rest             as they are, smaller

Run from the repo root (needs Pillow), with the portal's public folder:
  python3 scripts/brand-portal.py ~/Camerall/brand/public
"""

import os
import sys

from PIL import Image, ImageDraw, ImageFilter

SRC = os.path.expanduser(sys.argv[1])
OUT = "public/playground/brand"
SKY = (0x72, 0x94, 0xD3)


def load(path, mode="RGB"):
    return Image.open(os.path.join(SRC, path)).convert(mode)


def save(img, name, quality=82):
    path = os.path.join(OUT, name + ".webp")
    img.save(path, "WEBP", quality=quality, method=6)
    print(f"{name}.webp  {img.width} × {img.height}  {os.path.getsize(path) / 1024:.1f} KB")


def cover(img, w, h, zoom=1.0):
    """The middle of `img` that fills w × h, as object-fit: cover does."""
    k = max(w / img.width, h / img.height) * zoom
    cw, ch = w / k, h / k
    x, y = (img.width - cw) / 2, (img.height - ch) / 2
    box = (max(0, x), max(0, y), min(img.width, x + cw), min(img.height, y + ch))
    return img.resize((w, h), Image.LANCZOS, box=box)


os.makedirs(OUT, exist_ok=True)

save(cover(load("photos/cover.jpg"), 1070, 871, 1.04), "cover", 80)

STACK = [
    "overview/stack/sundae.jpg",
    "photos/imagery/sm/dinner.jpg",
    "overview/stack/lips-phone.jpg",
    "overview/stack/tomato.jpg",
    "overview/stack/cherries.jpg",
    "overview/stack/cereal.jpg",
]
for i, path in enumerate(STACK):
    save(cover(load(path), 144, 192), f"photo-{i + 1}")

# A tile is 64 × 84 and shows the middle of an 84 wide case.
CASES = ["blue-check", "orange-check", "black-check", "cocoa-check", "sage-check"]
TILE = (96, 126)
row = Image.new("RGB", (TILE[0] * len(CASES), TILE[1]), (0xF7, 0xF7, 0xF7))
for i, name in enumerate(CASES):
    case = load(f"cases/{name}.png", "RGBA")
    k = 84 / case.width
    w, h = 64 / k, 84 / k
    x, y = (case.width - w) / 2, (case.height - h) / 2
    tile = case.resize(TILE, Image.LANCZOS, box=(x, y, x + w, y + h))
    row.paste(tile, (i * TILE[0], 0), tile)
save(row, "cases", 88)

# The glow, in stage px: the shape, blurred well clear of its edges.
X0, Y0, X1, Y1, PAD = -20, 60, 325, 280, 120
shape = Image.new("L", (X1 - X0 + 2 * PAD, Y1 - Y0 + 2 * PAD), 0)
points = [(-49, 202.857), (151.5, 160), (353, 202.857), (353, 280), (-49, 280)]
ImageDraw.Draw(shape).polygon([(x - X0 + PAD, y - Y0 + PAD) for x, y in points], fill=255)
alpha = shape.filter(ImageFilter.GaussianBlur(30)).crop((PAD, PAD, PAD + X1 - X0, PAD + Y1 - Y0))
glow = Image.new("RGBA", alpha.size, SKY + (0,))
glow.putalpha(alpha)
save(glow, "glow", 90)

save(load("overview/icon/sky-glass.webp", "RGBA").resize((208, 208), Image.LANCZOS), "sky", 90)
save(cover(load("overview/collage/clouds.jpg"), 396, 247), "clouds")
save(load("overview/collage/daisies.webp", "RGBA").resize((163, 248), Image.LANCZOS), "daisies")
save(load("overview/collage/starfish.webp", "RGBA").resize((163, 248), Image.LANCZOS), "starfish")
save(load("stickers/everyday/lips.webp", "RGBA").resize((104, 104), Image.LANCZOS), "lips")
save(load("stickers/everyday/3d-star.webp", "RGBA").resize((108, 108), Image.LANCZOS), "star")
save(load("stickers/everyday/smiley1.webp", "RGBA").resize((72, 72), Image.LANCZOS), "smiley")
save(load("downloads/camerall-plush.png", "RGBA").resize((208, 208), Image.LANCZOS), "plush", 86)
save(load("app-ui/plush-avatar.png", "RGBA").resize((104, 104), Image.LANCZOS), "avatar", 86)
