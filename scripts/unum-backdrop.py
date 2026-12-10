"""Bakes the blurred backdrop of the Playground's UNUM desktop tile.

The tile (components/playground/unum-tile.ts) is the UNUM desktop from Figma
(section "UNUM Desktop", 940:2104). Its quick-action menu opens over the
studio under Figma's "Blur" layer (940:2783): a 30px background blur under
white at 80%. A live backdrop-filter on a moving tile costs frames, so the
blur is drawn here once. The script lays out what shows of the studio from
the tile's own images, at the tile's positions on its 1131 × 1132 artboard,
and blurs it twice:

  blur-1.webp  a light blur, the step the opening passes through first
  blur-2.webp  the full blur, which sits under the CSS veil when open

Figma's blur matches a Gaussian of standard deviation 24 artboard px, fitted
to its render of the open frame (940:2516); its edges are as if the studio
ran on past them. The text and the line icons are left out: under the blur
and the veil they come to under one level in 255. The images cover the
studio from the artboard's left edge to its own right edge (x 0–1011) and
from its top to the artboard's bottom (y 120–1132).

Run from the repo root (needs Pillow), after changing the board photos or
the layout in unum-tile.ts:
  python3 scripts/unum-backdrop.py
"""

from PIL import Image, ImageDraw, ImageFilter

DIR = "public/playground/unum"

# The studio's visible part, in artboard px.
X0, Y0, X1, Y1 = 0, 120, 1011, 1132
W, H = X1 - X0, Y1 - Y0

BLURS = {  # name: (standard deviation in artboard px, shipped px per artboard px)
    "blur-1": (6, 0.5),
    "blur-2": (24, 0.25),
}

# Board layout, as in unum-tile.ts and UnumTile.css.
BOARD_W, BOARD_H = 485.77, 485.767
COLS = (-15.08, 497.96)
ROWS = (368.8, 881.84)
THUMB_TOP = 109.08  # padding 20.453 + header 68.178 + gap 20.453
THUMB_GAP = 1.704
THUMB_W = (BOARD_W - 2 * THUMB_GAP) / 3
THUMB_H = (BOARD_H - THUMB_TOP - THUMB_GAP) / 2
BOARDS = [  # name, column, row, thumbnails, members
    ("flor", 0, 0, 6, []),
    ("north", 1, 0, 6, ["avatar", "avatar1"]),
    ("brew", 0, 1, 3, ["avatar", "avatar2"]),
    ("harvest", 1, 1, 3, []),
]

EEE = (238, 238, 238)
F7 = (247, 247, 247)


def box(x, y, w, h):
    return [x - X0, y - Y0, x - X0 + w, y - Y0 + h]


def shadow(img, rect, radius, dy, blur, spread, alpha):
    """A drop shadow of #eee, as CSS box-shadow draws it (blur = 2 sigma)."""
    mask = Image.new("L", img.size, 0)
    x, y, x2, y2 = rect
    ImageDraw.Draw(mask).rounded_rectangle(
        [x - spread, y + dy - spread, x2 + spread, y2 + dy + spread],
        radius + spread,
        fill=round(255 * alpha),
    )
    mask = mask.filter(ImageFilter.GaussianBlur(blur / 2))
    img.paste(Image.new("RGB", img.size, EEE), (0, 0), mask)


def photo(img, name, rect, radius=0, circle=False):
    x, y, x2, y2 = [round(v) for v in rect]
    pic = Image.open(f"{DIR}/{name}.webp").convert("RGB").resize((x2 - x, y2 - y), Image.LANCZOS)
    mask = Image.new("L", pic.size, 0)
    d = ImageDraw.Draw(mask)
    if circle:
        d.ellipse([0, 0, pic.width - 1, pic.height - 1], fill=255)
    else:
        d.rounded_rectangle([0, 0, pic.width - 1, pic.height - 1], radius, fill=255)
    img.paste(pic, (x, y), mask)


def studio():
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)

    # Navigation menu: its bottom rule, then the right column at y 148–216.
    d.rectangle(box(X0, 242.296, W, 1.704), fill=EEE)
    search = box(513.73, 148, 286, 68)
    shadow(img, search, 34, 4, 10, 2, 0.6)
    d.rounded_rectangle(search, 34, fill="white", outline=EEE, width=2)
    for x, w in ((702.1, 43.74), (749.2, 40.375)):  # the ⌘ and K keys
        d.rounded_rectangle(box(x, 163.6, w, 36.8), 13.458, fill=F7, outline=EEE, width=2)
    photo(img, "avatar", box(823.27, 148.46, 68, 68), circle=True)
    d.ellipse(box(866.5, 190.8, 25.6, 25.6), fill="white")
    photo(img, "team", box(868.2, 192.5, 22.158, 22.158), circle=True)

    # Tabs & filters: the tags and the plus button at y 272–340.
    for x, w in ((520.4, 133), (667.7, 132)):
        d.rounded_rectangle(box(x, 272, w, 68), 34, fill=F7)
    plus = box(915.73, 272, 68, 68)
    shadow(img, plus, 34, 4, 10, 2, 0.6)
    d.ellipse(plus, fill="black")

    # The boards.
    for name, col, row, count, members in BOARDS:
        x, y = COLS[col], ROWS[row]
        card = box(x, y, BOARD_W, BOARD_H)
        shadow(img, card, 27.271, 6.818, 17.044, 3.409, 0.6)
        d.rounded_rectangle(card, 27.271, fill="white")
        photo(img, name, box(x + 20.453, y + 20.453, 68.178, 68.178), radius=6.818)
        mx = x + BOARD_W - 20.453 - 54.542
        for m in reversed(members):
            d.ellipse(box(mx, y + 27.271, 54.542, 54.542), fill="white")
            photo(img, m, box(mx + 1.704, y + 28.975, 51.134, 51.134), circle=True)
            mx -= 54.542 - 6.818
        for i in range(count):
            tx = x + (i % 3) * (THUMB_W + THUMB_GAP)
            ty = y + THUMB_TOP + (i // 3) * (THUMB_H + THUMB_GAP)
            photo(img, f"{name}-{i + 1}", box(tx, ty, THUMB_W, THUMB_H))
        # The rounded clip of the board's bottom corners, then its stroke.
        corners = Image.new("L", img.size, 0)
        ImageDraw.Draw(corners).rectangle(card, fill=255)
        ImageDraw.Draw(corners).rounded_rectangle(card, 27.271, fill=0)
        img.paste(Image.new("RGB", img.size, "white"), (0, 0), corners)
        d.rounded_rectangle(card, 27.271, outline=EEE, width=2)
    return img


def blurred(img, sigma):
    """A Gaussian blur, with the studio running on past its edges."""
    pad = sigma * 3
    big = Image.new("RGB", (W + 2 * pad, H + 2 * pad))
    big.paste(img, (pad, pad))
    big.paste(img.crop((0, 0, 1, H)).resize((pad, H)), (0, pad))
    big.paste(img.crop((W - 1, 0, W, H)).resize((pad, H)), (W + pad, pad))
    big.paste(big.crop((0, pad, W + 2 * pad, pad + 1)).resize((W + 2 * pad, pad)), (0, 0))
    big.paste(big.crop((0, pad + H - 1, W + 2 * pad, pad + H)).resize((W + 2 * pad, pad)), (0, pad + H))
    return big.filter(ImageFilter.GaussianBlur(sigma)).crop((pad, pad, pad + W, pad + H))


def main():
    img = studio()
    for name, (sigma, scale) in BLURS.items():
        out = blurred(img, sigma).resize((round(W * scale), round(H * scale)), Image.LANCZOS)
        out.save(f"{DIR}/{name}.webp", "WEBP", quality=86, method=6)
        print(f"{DIR}/{name}.webp", out.size)


if __name__ == "__main__":
    main()
