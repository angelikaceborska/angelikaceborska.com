import { assetUrl } from "@/components/bar-chart/asset";
import handImg from "./hand.svg";
import { paletteFromImage } from "./palette-extract";
import "./PaletteTile.css";

// The palette generator tile in the Playground collage, from the Figma section
// "Palette" (912:47): a photo with a four-colour palette picked from it
// (palette-extract.ts) and a refresh button that moves on to the next photo
// and its palette. The collage creates and recycles tiles imperatively, so
// this builds plain DOM, like folder-tile.ts.
//
// The tool is laid out at the Figma tile's 260px width and scaled to the tile
// by --pal-scale. Each copy keeps its own photo: a cell starts on the one its
// hash picks, so copies on screen tend to differ.
//
// A refresh plays the swap measured frame by frame from Angelika's screen
// recording of it (60fps): the swatches shrink into dots and the icon turns
// half a turn; the dots wait, take the new colours (and the new photo fades
// in), then grow back. As they reach full size they run together into one
// blob, blending where neighbours meet, and split apart again. The blob is an
// SVG "goo" filter on the row, on only for the grow: a blur, then a sharp
// alpha threshold, so the shapes fuse and their colours mix at the seams.

export const PALETTE_ARTBOARD = 260;
export const PALETTE_ASPECT = 307 / 260; // the Figma tile's height ÷ width

const SHRINK_MS = 250; // full swatches to dots
const SWAP_AT = 315; // the new colours and photo, while the swatches are dots
const GROW_MS = 180; // dots to full swatches
const GOO_MS = 295; // from the start of the grow; turning it off splits the blob
const PHOTO_FADE_MS = 400;
const EASE_OUT = "cubic-bezier(0.5, 1, 0.89, 1)"; // ease-out quad, as measured

// A swatch's box in its 33 × 36 slot, full and as a dot. The dots also close
// up a little towards the middle of the bar. The dot also lives in
// PaletteTile.css ([data-empty]); keep the two in step.
const SLOT_W = 33;
const SLOT_H = 36;
const RADIUS = 10;
const DOT = 22;
const DOT_SHIFT = [1.9, 0.6, -0.6, -1.9];
// The goo: blur, then alpha × 20 − 9. Simulated against the recording: the
// swatches fuse once they are about 32 wide (2–3px apart), the neck at each
// seam is about 60% of their height, and the blend is about 5px wide.
const GOO_BLUR = 2; // stdDeviation, in the bar's px
const GOO_ALPHA = "20 -9";

type Box = Record<"left" | "top" | "width" | "height" | "borderRadius", string>;
const FULL: Box = { left: "0px", top: "0px", width: `${SLOT_W}px`, height: `${SLOT_H}px`, borderRadius: `${RADIUS}px` };
const dot = (i: number): Box => ({
  left: `${(SLOT_W - DOT) / 2 + DOT_SHIFT[i]}px`,
  top: `${(SLOT_H - DOT) / 2}px`,
  width: `${DOT}px`,
  height: `${DOT}px`,
  borderRadius: `${DOT / 2}px`,
});

const GEN = ".pal-gen";
let filters = 0;

// Figma's refresh icon (Lucide's refresh-cw), inline so PaletteTile.css can
// colour it for each theme: black in light, white in dark.
const REFRESH = `<svg class="pal-icon" width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M0.75 7.5C0.75 5.70979 1.46116 3.9929 2.72703 2.72703C3.9929 1.46116 5.70979 0.75 7.5 0.75C9.38704 0.757099 11.1983 1.49342 12.555 2.805L14.25 4.5"/><path d="M14.25 0.75V4.5H10.5M14.25 7.5C14.25 9.29021 13.5388 11.0071 12.273 12.273C11.0071 13.5388 9.29021 14.25 7.5 14.25C5.61296 14.2429 3.80173 13.5066 2.445 12.195L0.75 10.5"/><path d="M4.5 10.5H0.75V14.25"/></svg>`;

const markup = (goo: string) => `
<img class="pal-img" alt="" draggable="false">
<img class="pal-img" alt="" draggable="false">
<div class="pal-tool">
  <div class="pal-colors">
    <div class="pal-swatches" style="--pal-goo:url(#${goo})">${DOT_SHIFT.map(
      (dx) => `<span class="pal-slot" style="--pal-dx:${dx}px"><span class="pal-swatch"></span></span>`,
    ).join("")}</div>
  </div>
  <button type="button" tabindex="-1" class="pal-gen" aria-label="New palette">${REFRESH}</button>
  <img class="pal-hand" src="${assetUrl(handImg)}" alt="" aria-hidden="true" draggable="false">
  <svg class="pal-defs" aria-hidden="true" focusable="false"><filter id="${goo}" x="-20%" y="-50%" width="140%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${GOO_BLUR}"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${GOO_ALPHA}"/></filter></svg>
</div>`;

// A tile for the collage's pool. The collage sets its size and --pal-scale;
// palette-demo.ts moves the hand cursor.
export function createPaletteTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-palette";
  el.dataset.kind = "palette";
  el.innerHTML = markup(`pal-goo-${++filters}`);
  return el;
}

// True when a pointer lands on the refresh button, which the collage must not
// turn into a drag (its pointer capture would swallow the click).
export function isPaletteControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(GEN) !== null;
}

export interface PaletteTiles {
  // `variant` is the cell's hash: it picks the photo the tile starts on.
  attach(tile: HTMLElement, variant: number): void;
  detach(tile: HTMLElement): void;
  // A click anywhere in the collage; one on a refresh button moves its tile
  // on to the next photo.
  regenerate(target: EventTarget | null): void;
  destroy(): void;
}

interface TileState {
  shown: number; // the photo on screen
  target: number; // the photo the clicks so far lead to
  running: boolean; // a swap (or the first fill) is playing
  settle: number;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function createPaletteTiles(images: readonly string[]): PaletteTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();
  // Each photo's palette, picked once. Picking decodes the photo, so a tile
  // that shows it afterwards doesn't wait.
  const pending = new Map<string, Promise<string[]>>();
  const ready = new Map<string, string[]>();
  let destroyed = false;

  const alive = (tile: HTMLElement, st: TileState) => !destroyed && tiles.get(tile) === st;

  const paletteFor = (src: string): Promise<string[]> => {
    let p = pending.get(src);
    if (!p) {
      const img = new Image();
      img.src = src;
      p = img.decode().then(() => {
        const colors = paletteFromImage(img, PALETTE_ASPECT);
        ready.set(src, colors);
        return colors;
      });
      p.catch(() => pending.delete(src)); // try again next time
      pending.set(src, p);
    }
    return p;
  };

  // Picks the next photo's palette ahead of a click.
  const prefetch = (index: number) => {
    paletteFor(images[(index + 1) % images.length]).catch(() => {});
  };

  const swatches = (tile: HTMLElement) => [...tile.querySelectorAll<HTMLElement>(".pal-swatch")];
  const photos = (tile: HTMLElement) => [...tile.querySelectorAll<HTMLImageElement>(".pal-img")];

  const paint = (tile: HTMLElement, colors: string[] | undefined) => {
    swatches(tile).forEach((s, i) => {
      s.style.backgroundColor = colors?.[i] ?? "";
    });
  };

  // Stops whatever was playing: a tile coming into view starts from rest.
  const reset = (tile: HTMLElement, st?: TileState) => {
    if (st) clearTimeout(st.settle);
    for (const el of [...swatches(tile), ...photos(tile)]) el.getAnimations().forEach((a) => a.cancel());
    tile.removeAttribute("data-goo");
  };

  // Dots (or blank dots, before the first palette) to full swatches in
  // `colors`, fusing as they grow.
  const grow = async (tile: HTMLElement, st: TileState, colors: string[], from: Animation[]) => {
    tile.removeAttribute("data-empty");
    paint(tile, colors);
    if (reduceMq.matches) {
      from.forEach((a) => a.cancel());
      return;
    }
    tile.setAttribute("data-goo", "");
    swatches(tile).forEach((s, i) => s.animate([dot(i), FULL], { duration: GROW_MS, easing: EASE_OUT }));
    from.forEach((a) => a.cancel()); // the grow starts where the shrink held
    await wait(GOO_MS);
    if (alive(tile, st)) tile.removeAttribute("data-goo");
  };

  // The new photo fades in over the old one.
  const swapPhoto = (tile: HTMLElement, st: TileState, top: HTMLImageElement, next: HTMLImageElement) => {
    clearTimeout(st.settle);
    for (const p of photos(tile)) if (p !== top && p !== next) p.removeAttribute("data-state");
    top.getAnimations().forEach((a) => a.finish());
    top.dataset.state = "under";
    next.dataset.state = "top";
    if (!reduceMq.matches) {
      next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PHOTO_FADE_MS, easing: "ease-out" });
    }
    st.settle = window.setTimeout(
      () => top.dataset.state === "under" && top.removeAttribute("data-state"),
      reduceMq.matches ? 0 : PHOTO_FADE_MS,
    );
  };

  // Plays swaps until the tile shows the photo the clicks lead to. Clicks
  // during a swap queue one more, straight to the latest photo.
  const run = async (tile: HTMLElement, st: TileState) => {
    if (st.running) return;
    st.running = true;
    try {
      while (alive(tile, st) && st.shown !== st.target) {
        const index = st.target;
        const src = images[index];
        const [a, b] = photos(tile);
        const top = b.dataset.state === "top" ? b : a;
        const next = top === a ? b : a;
        const still = reduceMq.matches;
        const empty = tile.hasAttribute("data-empty"); // already dots
        const shrink =
          still || empty
            ? []
            : swatches(tile).map((s, i) =>
                s.animate([FULL, dot(i)], { duration: SHRINK_MS, easing: EASE_OUT, fill: "forwards" }),
              );
        // The next palette is usually picked already; if not, the dots wait.
        const prepared = paletteFor(src).then(async (colors) => {
          if (next.getAttribute("src") !== src) next.src = src;
          await next.decode().catch(() => {});
          return colors;
        });
        const [colors] = await Promise.all([prepared.catch(() => null), wait(still || empty ? 0 : SWAP_AT)]);
        if (!alive(tile, st)) return; // recycled: attach starts it afresh
        if (!colors) {
          // The photo didn't load: grow back as it was.
          st.target = st.shown;
          const was = ready.get(images[st.shown]);
          if (was) await grow(tile, st, was, shrink);
          else shrink.forEach((x) => x.cancel());
          break;
        }
        st.shown = index;
        swapPhoto(tile, st, top, next);
        await grow(tile, st, colors, shrink);
        prefetch(index);
      }
    } finally {
      st.running = false;
    }
  };

  // Photo `index` and its palette at once: a tile coming into view. A photo
  // whose palette isn't picked yet starts with blank dots, which grow into
  // the palette once it is.
  const showNow = (tile: HTMLElement, st: TileState, index: number) => {
    reset(tile, st);
    st.shown = st.target = index;
    const src = images[index];
    const [a, b] = photos(tile);
    if (a.getAttribute("src") !== src) a.src = src;
    a.dataset.state = "top";
    b.removeAttribute("data-state");
    const colors = ready.get(src);
    if (colors) {
      tile.removeAttribute("data-empty");
      paint(tile, colors);
      prefetch(index);
      return;
    }
    tile.setAttribute("data-empty", "");
    paint(tile, undefined);
    paletteFor(src)
      .then(async (colors) => {
        if (!alive(tile, st) || st.running || st.shown !== index || !tile.hasAttribute("data-empty")) return;
        st.running = true;
        try {
          await grow(tile, st, colors, []);
        } finally {
          st.running = false;
        }
        prefetch(index);
        if (alive(tile, st)) run(tile, st); // clicked meanwhile
      })
      .catch(() => {});
  };

  return {
    attach(tile, variant) {
      if (tiles.has(tile)) return;
      const st: TileState = { shown: 0, target: 0, running: false, settle: 0 };
      tiles.set(tile, st);
      showNow(tile, st, variant % images.length);
    },
    detach(tile) {
      const st = tiles.get(tile);
      if (!st) return;
      tiles.delete(tile);
      reset(tile, st);
    },
    regenerate(target) {
      if (!(target instanceof Element)) return;
      const button = target.closest<HTMLElement>(GEN);
      const tile = button?.closest<HTMLElement>(".collage-palette");
      const st = tile && tiles.get(tile);
      if (!button || !tile || !st) return;
      // The icon turns half a turn per click (it looks the same after one).
      const icon = button.querySelector<SVGSVGElement>(".pal-icon");
      if (icon) {
        const turns = Number(icon.dataset.turns ?? 0) + 1;
        icon.dataset.turns = String(turns);
        icon.style.setProperty("--pal-turn", String(turns));
      }
      st.target = (st.target + 1) % images.length;
      run(tile, st);
    },
    destroy() {
      destroyed = true;
      for (const st of tiles.values()) clearTimeout(st.settle);
      tiles.clear();
    },
  };
}
