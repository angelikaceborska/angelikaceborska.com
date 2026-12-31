import { asset } from "./assets";

// Photos for the collage. The reference build had 16 placeholder photos. The
// first 16 live tiles below took their places, so no photos are left; the
// Brand Guidelines portal, the IDT icon and the Copass ID sign-up came on top,
// 19 tiles in all. To add photos of your own, put them in public/playground/
// and list them here as "/playground/…". Any number works: each cell of the
// collage picks one by hash, never the same as a neighbour.
export const playgroundImages: string[] = [];

// The palette generator tile's photos (palette-tile.ts), from the Figma
// section "Palette" (912:47), cropped to the tile's 260 × 307 shape. Its
// refresh button steps through them; any number works.
export const paletteImages: string[] = [
  "/playground/palette/swirl.webp",
  "/playground/palette/fur-hat.webp",
  "/playground/palette/tent.webp",
  "/playground/palette/stripes.webp",
].map(asset);

// What each collage cell can show: a photo, the live folder tile
// (folder-tile.ts), the winking smiley logotype (logo-tile.ts), the spinning
// Camerall app icon (camerall-tile.ts), the Camerall camera plush
// (plush-tile.ts), the palette generator (palette-tile.ts), the
// biobar.ai ID card on its lanyard (lanyard-tile.ts), the macOS-style dock
// (dock-tile.ts), the Pétalo florist poster (poster-tile.ts), the
// fly-to-cart shop list (cart-tile.ts), the heart rate card (heart-tile.ts),
// the Celebrate button that throws confetti (confetti-tile.ts), the Daily
// Me Plus paywall (paywall-tile.ts), the "Keep editing with Plus" pop-up
// (popup-tile.ts), the Daily Me Journal screen (journal-tile.ts), the UNUM
// desktop with its quick-action menu (unum-tile.ts), the "Joys outside
// work" letter reveal (letters-tile.ts), Camerall's Brand Guidelines portal
// (brand-tile.ts), the IDT app icon (idt-tile.ts) or the end of Copass ID's
// sign-up, where a card is signed and goes into its wallet (copass-tile.ts).
// Each cell picks one by hash, never the same as a neighbour's
// (InfiniteCollageScroll, tileAt), so each live tile turns up about as often
// as any one photo; the paywall and the journal, which take two cells, a
// little less often.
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
  | { kind: "unum" }
  | { kind: "letters" }
  | { kind: "brand" }
  | { kind: "idt" }
  | { kind: "copass" };

export const playgroundTiles: PlaygroundTile[] = [
  ...playgroundImages.map((src): PlaygroundTile => ({ kind: "image", src: asset(src) })),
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
  { kind: "letters" },
  { kind: "brand" },
  { kind: "idt" },
  { kind: "copass" },
];
