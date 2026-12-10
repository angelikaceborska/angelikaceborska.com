// Placeholder photos from the collage's reference build, hot-linked from its
// CDN. The reference had 16; each live tile below has taken the place of one,
// so the collage keeps 16 tiles in all. Swap the rest for playground shots or
// tiles of your own (put photos in public/playground/ and list them here as
// "/playground/…"). Any number works: each cell of the collage picks one by
// hash.
const CDN =
  "https://byqsupply-components.netlify.app/byq-gems/gems/infinite-collage-scroll-01/assets/medias";

export const playgroundImages: string[] = Array.from(
  { length: 1 },
  (_, i) => `${CDN}/${String(i + 1).padStart(2, "0")}.webp`,
);

// The palette generator tile's photos (palette-tile.ts), from the Figma
// section "Palette" (912:47), cropped to the tile's 260 × 307 shape. Its
// refresh button steps through them; any number works.
export const paletteImages: string[] = [
  "/playground/palette/swirl.webp",
  "/playground/palette/fur-hat.webp",
  "/playground/palette/tent.webp",
  "/playground/palette/stripes.webp",
];

// What each collage cell can show: a photo, the live folder tile
// (folder-tile.ts), the winking smiley logotype (logo-tile.ts), the spinning
// Camerall app icon (camerall-tile.ts), the Camerall camera plush
// (plush-tile.ts), the palette generator (palette-tile.ts), the
// biobar.ai ID card on its lanyard (lanyard-tile.ts), the macOS-style dock
// (dock-tile.ts), the Pétalo florist poster (poster-tile.ts), the
// fly-to-cart shop list (cart-tile.ts), the heart rate card (heart-tile.ts),
// the Celebrate button that throws confetti (confetti-tile.ts), the Daily
// Me Plus paywall (paywall-tile.ts), the "Keep editing with Plus" pop-up
// (popup-tile.ts), the Daily Me Journal screen (journal-tile.ts) or the UNUM
// desktop with its quick-action menu (unum-tile.ts). Each cell
// picks one by hash, so each live tile turns up about as often as any one
// photo.
export type PlaygroundTile =
  | { kind: "image"; src: string }
  | { kind: "folder" }
  | { kind: "logo" }
  | { kind: "camerall" }
  | { kind: "plush" }
  | { kind: "palette" }
  | { kind: "lanyard" }
  | { kind: "dock" }
  | { kind: "poster" }
  | { kind: "cart" }
  | { kind: "heart" }
  | { kind: "confetti" }
  | { kind: "paywall" }
  | { kind: "popup" }
  | { kind: "journal" }
  | { kind: "unum" };

export const playgroundTiles: PlaygroundTile[] = [
  ...playgroundImages.map((src): PlaygroundTile => ({ kind: "image", src })),
  { kind: "folder" },
  { kind: "logo" },
  { kind: "camerall" },
  { kind: "plush" },
  { kind: "palette" },
  { kind: "lanyard" },
  { kind: "dock" },
  { kind: "poster" },
  { kind: "cart" },
  { kind: "heart" },
  { kind: "confetti" },
  { kind: "paywall" },
  { kind: "popup" },
  { kind: "journal" },
  { kind: "unum" },
];
