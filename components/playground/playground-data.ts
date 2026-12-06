// Placeholder photos from the collage's reference build, hot-linked from its
// CDN. Swap them for playground shots of your own (put the files in
// public/playground/ and list them here as "/playground/…"). Any number works:
// each cell of the collage picks one by hash.
const CDN =
  "https://byqsupply-components.netlify.app/byq-gems/gems/infinite-collage-scroll-01/assets/medias";

export const playgroundImages: string[] = Array.from(
  { length: 16 },
  (_, i) => `${CDN}/${String(i + 1).padStart(2, "0")}.webp`,
);

// What each collage cell can show: a photo, the live folder tile
// (folder-tile.ts), the winking smiley logotype (logo-tile.ts) or the Camerall
// camera plush (plush-tile.ts). Each cell picks one by hash, so the folder, the
// logo and the plush each turn up about as often as any one photo.
export type PlaygroundTile =
  | { kind: "image"; src: string }
  | { kind: "folder" }
  | { kind: "logo" }
  | { kind: "plush" };

export const playgroundTiles: PlaygroundTile[] = [
  ...playgroundImages.map((src): PlaygroundTile => ({ kind: "image", src })),
  { kind: "folder" },
  { kind: "logo" },
  { kind: "plush" },
];
