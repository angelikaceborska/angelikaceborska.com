import "./LogoTile.css";

// The smiley logotype tile in the Playground collage, winking every few
// seconds. The collage creates and recycles tiles imperatively, so this builds
// plain DOM, like folder-tile.ts.
//
// The face is drawn on a 144-unit square (the logotype at 2×). Each moving
// part is its own full-size layer holding an SVG on that square, so every
// shape keeps its real coordinates and the wink in LogoTile.css only moves
// layers by transform and opacity.

const SVG = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144">${body}</svg>`;

const MARKUP = `
<div class="pl">
  <div class="pl-part pl-body">${SVG(`<circle class="pl-disc" cx="72" cy="72" r="72"/><circle class="pl-ring" cx="72" cy="72" r="54.25"/>`)}</div>
  <div class="pl-part pl-eye-l">${SVG(`<circle cx="58" cy="58" r="9.5"/>`)}</div>
  <div class="pl-part pl-eye-r">
    <div class="pl-part pl-dot">${SVG(`<circle cx="86" cy="58" r="9.5"/>`)}</div>
    <div class="pl-part pl-lid">${SVG(`<path d="M78 57.3L94 58.7"/>`)}</div>
  </div>
  <div class="pl-part pl-smile">${SVG(`<path d="M44 77A28 28 0 0 0 100 77"/>`)}</div>
</div>`;

// Where a click on the tile goes. The collage opens it in a new tab (see
// "links" in InfiniteCollageScroll.tsx).
const LOGO_URL = "https://canary.design";

// A tile for the collage's pool. The collage sets its size.
export function createLogoTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-logo";
  el.dataset.kind = "logo";
  el.dataset.href = LOGO_URL;
  el.innerHTML = MARKUP;
  return el;
}

// Keep in step with the wink's duration in LogoTile.css.
const WINK_MS = 1050;
const FIRST_WINK_AFTER = 1000; // once a logo comes into view
const WINK_EVERY = 4000;
const VISIBLE_THRESHOLD = 0.5; // share of a tile on screen before it winks

export interface LogoWink {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

// One clock winks every logo on screen at once, so copies show the same
// moment. A wink is the `data-wink` attribute: set, it plays the CSS
// animation once; it is taken off again before the next one. A logo that
// comes into view mid-wink waits for the next. With reduced motion it never
// winks.
export function createLogoWink(): LogoWink {
  const tiles = new Set<HTMLElement>();
  const visible = new Set<HTMLElement>();
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  let beat = 0;
  let unwink = 0;

  const clear = () => {
    clearTimeout(unwink);
    for (const t of tiles) t.removeAttribute("data-wink");
  };
  const wink = () => {
    for (const t of visible) t.setAttribute("data-wink", "");
    unwink = window.setTimeout(clear, WINK_MS + 50);
    beat = window.setTimeout(wink, WINK_EVERY);
  };
  const update = () => {
    const play = visible.size > 0 && !reduceMq.matches;
    if (play && !beat) {
      beat = window.setTimeout(wink, FIRST_WINK_AFTER);
    } else if (!play && beat) {
      clearTimeout(beat);
      beat = 0;
      clear();
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const tile = e.target as HTMLElement;
        if (e.isIntersecting && tiles.has(tile)) visible.add(tile);
        else visible.delete(tile);
      }
      update();
    },
    { threshold: VISIBLE_THRESHOLD },
  );
  reduceMq.addEventListener("change", update);

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      tiles.add(tile);
      io.observe(tile);
    },
    detach(tile) {
      if (!tiles.delete(tile)) return;
      io.unobserve(tile);
      visible.delete(tile);
      tile.removeAttribute("data-wink");
      update();
    },
    destroy() {
      clearTimeout(beat);
      beat = 0;
      clear();
      io.disconnect();
      reduceMq.removeEventListener("change", update);
      tiles.clear();
      visible.clear();
    },
  };
}
