import cursorImg from "@/components/bar-chart/icons/cursor.svg";
import { assetUrl } from "@/components/bar-chart/asset";
import { asset } from "./assets";
import { lockup, mark } from "./brand/logo";
import { type Ease, type Mover, bezier, mover, spring, stackSpring } from "./brand/motion";
import { createZip, zipMarkup } from "./brand/zip";
import { CAMERALL_CYCLE_MS, CAMERALL_TRACKS } from "./camerall-tile";
import { type Point, clamp } from "./demo-loop";
import "./BrandTile.css";

// The Brand guidelines tile in the Playground collage: Camerall's brand
// portal (~/Camerall/brand, "Camerall · Brand guidelines"), its sidebar and
// the two screens it opens on, the cover and the Overview, a grid of cards,
// one per chapter, each with a small scene that plays under the pointer. The
// collage creates and recycles tiles imperatively, so this builds plain DOM.
//
// It is the portal at a 1200 × 750 window, laid out in its own px and scaled
// to the tile by --bp-scale. The page is one long layer, the cover on top
// and the Overview below, and scrolls by transform between three places
// (BRAND_SCROLL): the Overview, where the tile rests, the end of the grid,
// and the cover. The sidebar stands still over the window's left, its tick
// beside "Overview" while the Overview shows.
//
// The scenes, sizes, colours and motions are the portal's
// (src/chapters/intro/ChapterPreviews.tsx), each drawn on its 305 × 190
// stage:
//   Logo          the app icon spins through its faces, on the Camerall icon
//                 tile's tracks, and plays on to its white face when left
//   Colour        the four colours take the shares they have in a layout. In
//                 the portal Rec, the red, also blinks like a record light;
//                 at the tile's size that read as a glitch, so it stays solid.
//                 It is wider than its share, to keep its round end
//   Typography    the letters roll through the family's styles like a reel
//   Imagery       the pile of photos fans out (Bencho's card stack)
//   Agent         the plush bobs. It is live in the portal, on WebGPU; here
//                 it is its portrait, since the collage has a live one
//   Voice         the pile of words hops. In the portal the words are solid
//                 bodies the pointer shoves aside; here they rest where the
//                 portal's pile settles
//   Cases         the row glides until the black check is in the middle, a
//                 ring snaps round it and a sticker pops onto it
//   Motion        the shutter is pressed
//   Product       the glow of a voice swells behind the composer
//   Applications  the poster comes alive
//   Downloads     the folder unzips (brand/zip.ts)
// The portal also zooms seven of the scenes by 4% under the pointer; at the
// tile's size that is a pixel or two, so it is left out.
//
// Everything that rests in two places is a Mover (brand/motion.ts). With
// reduced motion no scene plays, and the tile shows the Overview.

export const BRAND_ARTBOARD = 1200;
export const BRAND_ASPECT = 750 / 1200;
const HEIGHT = 750;

const DIR = "/playground/brand";
const img = (name: string, cls: string, attrs = "") =>
  `<img class="${cls}" src="${asset(`${DIR}/${name}.webp`)}" alt="" decoding="async" draggable="false"${attrs}>`;
// The portal's line icons: Lucide's, and four of its own.
const icon = (size: number, stroke: number, body: string) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

// ─── the sidebar ────────────────────────────────────────────────────────────
// The chapters that show in it; the last two run on under its footer.
const CHAPTERS: [title: string, sections: number, icon: string][] = [
  ["Introduction", 3, `<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>`],
  ["Logo", 7, `<path d="M12 5v14"/><path d="m18.065 8.496-12.125 7"/><path d="m5.94 8.504 12.125 7"/>`],
  ["Colour", 3, `<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>`],
  ["Typography", 4, `<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>`],
  ["Imagery", 3, `<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>`],
  ["Agent character", 4, `<path d="M15 10V9"/><path d="M16.472 15a6 6 0 0 1-8.943 0"/><path d="M9 10V9"/><circle cx="12" cy="12" r="10"/>`],
  ["Voice", 3, `<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>`],
  ["Cases &amp; stickers", 4, `<path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/><path d="M8 13h.01"/><path d="M16 13h.01"/><path d="M10 16s.8 1 2 1c1.3 0 2-1 2-1"/>`],
  ["Motion &amp; sound", 4, `<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>`],
  ["Product", 4, `<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/>`],
];

const chapter = ([title, sections, glyph]: (typeof CHAPTERS)[number]) =>
  `<div class="bp-row"><span class="bp-row-icon">${icon(16, 1.75, glyph)}</span><span class="bp-row-title">${title}</span><span class="bp-count">${sections}</span></div>`;

const sidebar = `
<div class="bp-side">
  <div class="bp-head">
    <span class="bp-app">${mark("bp-app-mark")}</span>
    <span class="bp-name">Camerall</span>
    <span class="bp-collapse">${icon(16, 1.6, `<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M9.5 4.5v15"/>`)}</span>
  </div>
  <div class="bp-search">${icon(15, 1.6, `<circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/>`)}<span>Search</span><span class="bp-key">/</span></div>
  <div class="bp-nav">
    ${chapter(CHAPTERS[0])}
    <div class="bp-sections"><i class="bp-tick"></i><span>Overview</span><span>The idea</span><span>What we stand for</span></div>
    ${CHAPTERS.slice(1).map(chapter).join("")}
  </div>
  <div class="bp-foot">
    <div class="bp-theme">
      <i class="bp-thumb"></i>
      <span class="bp-light">${icon(14, 1.6, `<circle cx="12" cy="12" r="3.5"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>`)}Light</span>
      <span class="bp-dark">${icon(14, 1.6, `<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"/>`)}Dark</span>
    </div>
  </div>
</div>`;

// ─── the scenes, on the portal's 305 × 190 stage ────────────────────────────
const FACES = ["black", "white", "sky"] as const;
const REST_FACE = 1; // white
const logo = `<div class="bp-icon">${FACES.map((f) => `<i class="bp-half bp-l" data-face="${f}"></i><i class="bp-half bp-r" data-face="${f}"></i>`).join("")}</div>`;

// Paper, Stage, Sky and Rec, an equal part each at rest; and each one's share
// of a layout. Rec's share would leave it narrower than the pill's round end
// (radius 20), and a browser shrinks a corner that doesn't fit, so Rec never
// goes under that and the others share what is left.
const PILL = { rest: 177, open: 240, gap: 2, end: 20 };
const SWATCHES: [colour: string, share: number][] = [["#fbfbfb", 60], ["#0b0b0c", 26], ["#7294d3", 10], ["#ff5845", 4]];
const colour = `<div class="bp-pill">${SWATCHES.map(([c]) => `<i style="background:${c}"></i>`).join("")}</div>`;

// The reel: Aa, and round to it again, each pair in one of the family's
// styles. The capitals and the small letters are a strip each. Inter's italic
// isn't one of the site's fonts, so the two italic pairs are the roman leant
// by Inter's own 9.4°, which for these letters is what the italic is.
const REEL: [pair: string, weight: number, italic?: boolean][] = [
  ["Aa", 600], ["Cc", 400], ["Mm", 400, true], ["Ee", 700], ["Rr", 500], ["Ll", 400, true], ["Aa", 600],
];
// From one pair to the next: 4px more than the portal's, so the feet of the
// pair above stay clear of the window.
const REEL_H = 108;
const strip = (small: boolean) =>
  `<div class="bp-strip">${REEL.map(
    ([pair, weight, italic], i) =>
      `<p style="top:${29 + i * REEL_H}px;font-weight:${weight}"${italic ? ' class="bp-italic"' : ""}>${
        small ? `<b>${pair[0]}</b>${pair[1]}` : pair[0]
      }</p>`,
  ).join("")}</div>`;
const typography = `
<div class="bp-family"><p>Inter</p><p>5 styles + Variable cut</p><p>Including Italic</p></div>
<div class="bp-reel">${strip(false)}${strip(true)}</div>`;

// Bencho's card stack, as the portal sets it (six cards, spread 100, scatter
// 35, bounce 5, corner 14), from the bottom of the pile up. Each card turns
// about a pivot below the pile, on a 472 × 328 box scaled to the stage.
const STACK = { w: 472, h: 328, card: 156, tall: 208, pivot: 260, arc: 40, rest: 0.4, ragged: 0.22 };
const SCATTER = 0.35;
const SEED = [
  { rot: -0.62, dx: 0.41, dy: -0.28, beat: 0.34, tune: -0.22 },
  { rot: 0.83, dx: -0.55, dy: 0.36, beat: -0.47, tune: 0.31 },
  { rot: -0.24, dx: 0.68, dy: 0.52, beat: 0.71, tune: -0.44 },
  { rot: 0.47, dx: -0.31, dy: -0.63, beat: -0.18, tune: 0.58 },
  { rot: -0.91, dx: -0.72, dy: 0.19, beat: 0.52, tune: -0.36 },
  { rot: 0.36, dx: 0.24, dy: -0.47, beat: -0.66, tune: 0.27 },
];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const stackPose = (i: number) => (u: number) => {
  const s = SEED[i];
  const back = SEED.length - 1 - i;
  const step = STACK.arc / (SEED.length - 1);
  const c = i - (SEED.length - 1) / 2;
  const rot = mix(c * step * STACK.rest + s.rot * SCATTER * 5 * 0.6, c * step + s.rot * SCATTER * STACK.ragged * step, u);
  const x = mix(s.dx * SCATTER * 7, 0, u);
  const y = mix(-back * 5 + s.dy * SCATTER * 7, 0, u);
  // The cards behind sink a little, about their own middle.
  const k = 1 - back * 0.016 * (1 - u);
  const p = STACK.pivot;
  return {
    transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) translateY(${-p}px) scale(${k.toFixed(4)}) translateY(${p}px)`,
  };
};
const imagery = `<div class="bp-stack">${SEED.map((_, i) => img(`photo-${i + 1}`, "bp-photo")).join("")}</div>`;

const agent = img("plush", "bp-plush");

// The words of the Voice chapter, where the portal's pile of them settles:
// left, top, width and turn (radians). The pile's top six hop.
const TAGS: [word: string, x: number, y: number, w: number, turn: number, hue?: string][] = [
  ["shoot", 6.04, 153.16, 43, 0.671], ["casual", 157.5, 164.21, 47, 0, "rec"], ["your look", 59.65, 164.38, 59, 0],
  ["roll", 218.77, 164.45, 32, 0], ["warm", 123.05, 151.68, 43, -0.8867, "sky"], ["edit", 46.63, 142.61, 35, 0],
  ["original", 168.54, 142.36, 51, -0.011], ["brief", 87.48, 142.53, 39, -0.0146, "stage"], ["case", 250.79, 164.43, 39, 0],
  ["playful", 119.26, 118.02, 48, -0.0757, "mist"], ["save or share", 29.27, 120.68, 78, 0], ["calm", 258.37, 142.59, 40, 0.0114, "sky"],
  ["remember", 103.06, 96.75, 64, -0.065],
];
// How high each of them hops and how far it turns as it does, in the order
// a pointer coming in from the left would reach them.
const HOPS: Record<string, [up: number, turn: number, delay: number]> = {
  "save or share": [16, -9, 0], brief: [11, 7, 40], remember: [34, 13, 60], playful: [26, -14, 90], original: [15, 8, 130], calm: [20, -16, 180],
};
const voice = TAGS.map(
  ([word, x, y, w, turn, hue]) =>
    `<span class="bp-tag"${hue ? ` data-hue="${hue}"` : ""}${word in HOPS ? ` data-hop="${word}"` : ""} style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${turn}rad)">${word}</span>`,
).join("");

const PICK = 2; // the black check
const ROW_SHIFT = 64 + PICK * 72 + 32 - 305 / 2; // puts it in the middle
const cases = `
<div class="bp-cases">
  ${Array.from({ length: 5 }, (_, i) => `<i class="bp-case" style="--i:${i}">${img("cases", "")}</i>`).join("")}
  <i class="bp-ring"></i>${img("smiley", "bp-smiley")}
</div>`;

const shutter = `<div class="bp-shutter"><i></i>${img("avatar", "")}</div>`;

const glyph = (stroke: string, width: number, body: string) =>
  `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const product = `
${img("glow", "bp-glow")}
<div class="bp-composer">
  <span>${glyph("#151515", 2, `<path d="M11.67 3.33a1.67 1.67 0 0 1 1.46.88l.41.75a1.67 1.67 0 0 0 1.47.87h1.66a1.67 1.67 0 0 1 1.67 1.67V15a1.67 1.67 0 0 1-1.67 1.67H3.33A1.67 1.67 0 0 1 1.67 15V7.5a1.67 1.67 0 0 1 1.66-1.67H5a1.67 1.67 0 0 0 1.46-.87l.41-.76a1.67 1.67 0 0 1 1.47-.87h3.33ZM12.5 10.83a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z"/>`)}</span>
  <span>${glyph("#151515", 1.8, `<path d="M10 4v12M4 10h12"/>`)}</span>
  <span>${glyph("#151515", 1.67, `<path d="M2.5 2.5L17.5 17.5"/><path d="M7.5 4.16667C7.5 3.50363 7.76339 2.86774 8.23223 2.3989C8.70107 1.93006 9.33696 1.66667 10 1.66667C10.663 1.66667 11.2989 1.93006 11.7678 2.3989C12.2366 2.86774 12.5 3.50363 12.5 4.16667V8.33333C12.5 8.58013 12.4635 8.82557 12.3917 9.06167M10.725 10.7283C10.3514 10.8415 9.95647 10.8657 9.57186 10.7988C9.18724 10.732 8.82363 10.576 8.51015 10.3433C8.19666 10.1107 7.94201 9.80787 7.7666 9.45912C7.59118 9.11036 7.49988 8.72538 7.5 8.335V7.50167"/><path d="M4.16667 8.33333C4.16648 9.38612 4.45122 10.4193 4.99068 11.3234C5.53014 12.2275 6.30421 12.9687 7.23081 13.4685C8.1574 13.9683 9.20198 14.208 10.2538 14.1622C11.3056 14.1164 12.3254 13.7868 13.205 13.2083M14.8717 11.5417C15.4999 10.5897 15.8337 9.47386 15.8317 8.33333"/><path d="M6.66667 17.5H13.3333M10 14.1667V17.5"/>`)}</span>
  <span class="bp-end">${glyph("#fff", 2.2, `<path d="m5.5 5.5 9 9m0-9-9 9"/>`)}</span>
</div>`;

const applications = `
${img("clouds", "bp-clouds")}<i class="bp-dim"></i>
${img("daisies", "bp-corner")}${img("starfish", "bp-corner bp-corner-r")}
${img("lips", "bp-lips")}${img("star", "bp-star")}
<i class="bp-halo"></i>${lockup("bp-poster-logo")}`;

// The cards, in the grid's order: title, sections and scene.
const CARDS: { id: string; title: string; sections: number; scene: () => string }[] = [
  { id: "logo", title: "Logo", sections: 7, scene: () => logo },
  { id: "colour", title: "Colour", sections: 3, scene: () => colour },
  { id: "typography", title: "Typography", sections: 4, scene: () => typography },
  { id: "imagery", title: "Imagery", sections: 3, scene: () => imagery },
  { id: "agent", title: "Agent character", sections: 4, scene: () => agent },
  { id: "voice", title: "Voice", sections: 3, scene: () => voice },
  { id: "cases", title: "Cases &amp; stickers", sections: 4, scene: () => cases },
  { id: "motion", title: "Motion &amp; sound", sections: 4, scene: () => shutter },
  { id: "product", title: "Product", sections: 4, scene: () => product },
  { id: "applications", title: "Applications", sections: 3, scene: () => applications },
  { id: "downloads", title: "Downloads", sections: 5, scene: zipMarkup },
];

// ─── the page ───────────────────────────────────────────────────────────────
// The grid's place on the page, whose top is the window's at scroll 0.
const GRID = { x: 296, y: 898.7, w: 289.333, h: 226.8, gap: 12, cols: 3 };
const ROWS = Math.ceil(CARDS.length / GRID.cols);
const GRID_END = GRID.y + ROWS * GRID.h + (ROWS - 1) * GRID.gap;

// Where the page stops: the cover; the Overview, its title near the top and
// two and a half rows of cards under it; and the last row, a gutter from the
// window's bottom.
export const BRAND_SCROLL = { cover: 0, overview: 780, end: GRID_END + 12 - HEIGHT };

// A card's middle on the page.
export function brandCard(id: string): Point {
  const i = CARDS.findIndex((c) => c.id === id);
  return {
    x: GRID.x + (i % GRID.cols) * (GRID.w + GRID.gap) + GRID.w / 2,
    y: GRID.y + Math.floor(i / GRID.cols) * (GRID.h + GRID.gap) + GRID.h / 2,
  };
}

// The card at a point on the page, or -1.
function cardAt(x: number, y: number) {
  const cx = x - GRID.x;
  const cy = y - GRID.y;
  const col = Math.floor(cx / (GRID.w + GRID.gap));
  const row = Math.floor(cy / (GRID.h + GRID.gap));
  if (col < 0 || col >= GRID.cols || row < 0) return -1;
  if (cx - col * (GRID.w + GRID.gap) > GRID.w || cy - row * (GRID.h + GRID.gap) > GRID.h) return -1;
  const i = row * GRID.cols + col;
  return i < CARDS.length ? i : -1;
}

const markup = () => `
<div class="bp" data-view="overview">
  <div class="bp-page">
    <div class="bp-cover">
      ${img("cover", "bp-sky")}<i class="bp-cover-shade"></i>
      ${lockup("bp-cover-logo")}
      <p class="bp-cover-title">Brand<br>guidelines</p>
    </div>
    <p class="bp-title">Overview</p>
    ${CARDS.map((c, i) => {
      const x = GRID.x + (i % GRID.cols) * (GRID.w + GRID.gap);
      const y = GRID.y + Math.floor(i / GRID.cols) * (GRID.h + GRID.gap);
      return `<div class="bp-card" style="left:${x.toFixed(2)}px;top:${y.toFixed(2)}px"><div class="bp-scene"><div class="bp-stage" data-scene="${c.id}">${c.scene()}</div></div><p class="bp-label"><span>${c.title}</span><span>${c.sections} sections</span></p></div>`;
    }).join("")}
  </div>
  ${sidebar}
  <img class="bp-cursor" src="${assetUrl(cursorImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --bp-scale.
export function createBrandTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-brand";
  el.dataset.kind = "brand";
  el.innerHTML = markup();
  return el;
}

// ─── the scenes' motion ─────────────────────────────────────────────────────
interface Scene {
  on(): void;
  off(): void;
  // As designed, with nothing running.
  reset(): void;
}

const SETTLE = bezier(0.32, 0.72, 0, 1); // the portal's drawer curve, 460ms
const SETTLE_MS = 460;
const EASE_OUT = bezier(0.23, 1, 0.32, 1);
const POP = spring(0.45); // 500ms
const POP_MS = 500;
const easeInOutSine: Ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;

// One mover per part, each with its own way in and out.
type Part = { m: Mover; in: [ms: number, ease: Ease, delay?: number]; out: [ms: number, ease: Ease, delay?: number] };
const between = (parts: Part[]): Scene => ({
  on: () => parts.forEach((p) => p.m.to(1, ...p.in)),
  off: () => parts.forEach((p) => p.m.to(0, ...p.out)),
  reset: () => parts.forEach((p) => p.m.set(0)),
});

// A loop while the card is pointed at, which settles back to rest when left.
function looping(el: HTMLElement, frames: Keyframe[], ms: number, settleMs: number): Scene {
  let loop: Animation | null = null;
  let settle: Animation | null = null;
  return {
    on() {
      settle?.cancel();
      settle = null;
      loop ??= el.animate(frames, { duration: ms, iterations: Infinity });
    },
    off() {
      if (!loop) return;
      const from = getComputedStyle(el).transform;
      loop.cancel();
      loop = null;
      settle = el.animate([{ transform: from }, { transform: "none" }], { duration: settleMs, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    },
    reset() {
      loop?.cancel();
      settle?.cancel();
      loop = settle = null;
    },
  };
}

function logoScene(stage: HTMLElement): Scene {
  // The white face looks straight out 790ms into its turn.
  const REST = REST_FACE * 1000 + 790;
  const halves = [...stage.querySelectorAll<HTMLElement>(".bp-half")];
  let anims: Animation[] = [];
  let timer = 0;
  const reset = () => {
    clearTimeout(timer);
    timer = 0;
    for (const a of anims) a.cancel();
    anims = [];
  };
  return {
    on() {
      clearTimeout(timer);
      timer = 0;
      if (anims.length) return;
      anims = halves.map((el, i) =>
        el.animate(CAMERALL_TRACKS[Math.floor(i / 2)][i % 2].turn, { duration: CAMERALL_CYCLE_MS, iterations: Infinity }),
      );
      for (const a of anims) a.currentTime = REST;
    },
    off() {
      if (!anims.length || timer) return;
      const into = (Number(anims[0].currentTime) - REST) % CAMERALL_CYCLE_MS;
      timer = window.setTimeout(reset, CAMERALL_CYCLE_MS - into);
    },
    reset,
  };
}

function colourScene(stage: HTMLElement): Scene {
  const parts = [...stage.querySelectorAll<HTMLElement>("i")];
  const room = (w: number) => w - (parts.length - 1) * PILL.gap;
  const rest = room(PILL.rest) / parts.length;
  const others = SWATCHES.slice(0, -1).reduce((sum, [, share]) => sum + share, 0);
  const ease = spring(0.2);
  return between(
    parts.map((el, i) => {
      const last = i === parts.length - 1;
      const open = last ? PILL.end : ((room(PILL.open) - PILL.end) * SWATCHES[i][1]) / others;
      // The spring overshoots a little, so the floor holds on the way too.
      const least = last ? PILL.end : 0;
      return { m: mover(el, (v) => ({ width: `${Math.max(least, mix(rest, open, v)).toFixed(2)}px` })), in: [600, ease, i * 40], out: [600, ease] };
    }),
  );
}

function typeScene(stage: HTMLElement): Scene {
  const STEP_MS = 1050; // from one pair to the next
  const LAG_MS = 70; // the small letter waits
  const ROLL = spring(0.16);
  const ROLL_MS = 750;
  const n = REEL.length - 1;
  const reels = [...stage.querySelectorAll<HTMLElement>(".bp-strip")].map((el) =>
    mover(el, (p) => ({ transform: `translateY(${(-p * REEL_H).toFixed(2)}px)` })),
  );
  let at = 0;
  let timer = 0;
  // The last pair is the first again, so the reel comes round unseen.
  const roll = (to: number) => {
    if (at === n) {
      at = 0;
      for (const r of reels) r.set(0);
      to = 1;
    }
    at = to;
    reels.forEach((r, i) => r.to(to, ROLL_MS, ROLL, i * LAG_MS));
  };
  return {
    on() {
      if (timer) return;
      roll(at + 1);
      timer = window.setInterval(() => roll(at + 1), STEP_MS);
    },
    off() {
      clearInterval(timer);
      timer = 0;
      // Back to Aa the short way round.
      if (at > 0 && at < n) roll(at < n / 2 ? 0 : n);
    },
    reset() {
      clearInterval(timer);
      timer = at = 0;
      for (const r of reels) r.set(0);
    },
  };
}

function imageryScene(stage: HTMLElement): Scene {
  const BEAT = 55; // between one card and the next: out from the front, home from the back
  const cards = [...stage.querySelectorAll<HTMLElement>(".bp-photo")];
  return between(
    cards.map((el, i) => {
      const s = stackSpring(5 * (1 + SEED[i].tune * SCATTER * 0.45));
      const wait = (place: number) => Math.max(0, BEAT * (place + SEED[i].beat * SCATTER * 0.6));
      return { m: mover(el, stackPose(i)), in: [s.ms, s.ease, wait(cards.length - 1 - i)], out: [s.ms, s.ease, wait(i)] };
    }),
  );
}

function voiceScene(stage: HTMLElement): Scene {
  const tags = [...stage.querySelectorAll<HTMLElement>("[data-hop]")];
  let anims: Animation[] = [];
  return {
    on() {
      if (anims.some((a) => a.playState === "running")) return;
      anims = tags.map((el) => {
        const [up, turn, delay] = HOPS[el.dataset.hop!];
        // Up, down, and a small bounce, over the turn it rests at.
        const at = (y: number, r: number, offset: number, easing: string) => ({
          transform: `${el.style.transform} translateY(${-y}px) rotate(${r}deg)`,
          offset,
          easing,
        });
        return el.animate(
          [
            at(0, 0, 0, "cubic-bezier(0.2, 0.7, 0.4, 1)"),
            at(up, turn, 0.34, "cubic-bezier(0.6, 0, 0.8, 0.3)"),
            at(0, turn * 0.25, 0.68, "cubic-bezier(0.2, 0.7, 0.4, 1)"),
            at(up * 0.12, 0, 0.82, "cubic-bezier(0.6, 0, 0.8, 0.3)"),
            at(0, 0, 1, "linear"),
          ],
          { duration: 460 + up * 8, delay },
        );
      });
    },
    off() {},
    reset() {
      for (const a of anims) a.cancel();
      anims = [];
    },
  };
}

function casesScene(stage: HTMLElement): Scene {
  const q = (s: string) => stage.querySelector<HTMLElement>(s)!;
  return between([
    { m: mover(q(".bp-cases"), (v) => ({ transform: `translateX(${(-ROW_SHIFT * v).toFixed(2)}px)` })), in: [SETTLE_MS, SETTLE], out: [SETTLE_MS, SETTLE, 120] },
    {
      m: mover(q(".bp-ring"), (v) => ({ opacity: String(clamp(v, 0, 1)), transform: `scale(${mix(1.06, 1, v).toFixed(4)})` })),
      in: [160, EASE_OUT, 320],
      out: [120, EASE_OUT],
    },
    {
      m: mover(q(".bp-smiley"), (v) => ({
        opacity: String(clamp(v * 2, 0, 1)),
        transform: `rotate(${mix(-32, -12, v).toFixed(2)}deg) scale(${mix(0.5, 1, v).toFixed(4)})`,
      })),
      in: [POP_MS, POP, 460],
      out: [150, EASE_OUT],
    },
  ]);
}

function motionScene(stage: HTMLElement): Scene {
  const el = stage.querySelector<HTMLElement>(".bp-shutter")!;
  let press: Animation | null = null;
  return {
    on() {
      const easing = "cubic-bezier(0.23, 1, 0.32, 1)";
      press = el.animate([{ transform: "none", easing }, { transform: "scale(0.88)", easing }, { transform: "none" }], 200);
    },
    off() {},
    reset: () => press?.cancel(),
  };
}

// A voice, syllable by syllable: how far the glow stands, and how wide.
const VOICE_Y = [1, 1.18, 1.06, 1.26, 1.1, 1.2, 1.03, 1.15, 1.08, 1];
const VOICE_X = [1, 1.02, 1.01, 1.03, 1.01, 1.02, 1, 1.02, 1.01, 1];
const VOICE_AT = [0, 0.08, 0.17, 0.27, 0.36, 0.47, 0.58, 0.7, 0.84, 1];

const applicationsScene = (stage: HTMLElement): Scene => {
  const q = (s: string) => stage.querySelector<HTMLElement>(s)!;
  const corner = (flip: string) => (v: number) => ({ transform: `translateY(${(-6.25 * v).toFixed(3)}%)${flip}` });
  const sticker = (from: number, to: number) => (v: number) => ({
    transform: `rotate(${mix(from, to, v).toFixed(2)}deg) scale(${mix(1, 1.1, v).toFixed(4)})`,
  });
  return between([
    {
      m: mover(q(".bp-clouds"), (v) => ({ transform: `translateY(${(-2.1 * v).toFixed(3)}%) scale(${(1 + 0.07 * v).toFixed(4)})` })),
      in: [1600, EASE_OUT],
      out: [1600, EASE_OUT],
    },
    { m: mover(q(".bp-corner"), corner("")), in: [SETTLE_MS, SETTLE], out: [SETTLE_MS, SETTLE] },
    { m: mover(q(".bp-corner-r"), corner(" scaleX(-1)")), in: [SETTLE_MS, SETTLE, 50], out: [SETTLE_MS, SETTLE] },
    { m: mover(q(".bp-lips"), sticker(10, -6)), in: [POP_MS, POP, 80], out: [POP_MS, POP] },
    { m: mover(q(".bp-star"), sticker(15, 38)), in: [POP_MS, POP, 140], out: [POP_MS, POP] },
  ]);
};

const SCENES: Record<string, (stage: HTMLElement) => Scene> = {
  logo: logoScene,
  colour: colourScene,
  typography: typeScene,
  imagery: imageryScene,
  agent: (stage) =>
    looping(
      stage.querySelector<HTMLElement>(".bp-plush")!,
      [0, 1, 0, -1, 0].map((s, i) => ({
        transform: `translateY(${s === 0 ? 0 : -9}px) rotate(${s * 7}deg)`,
        easing: "ease-in-out",
        offset: i / 4,
      })),
      1900,
      450,
    ),
  voice: voiceScene,
  cases: casesScene,
  motion: motionScene,
  product: (stage) =>
    looping(
      stage.querySelector<HTMLElement>(".bp-glow")!,
      VOICE_AT.map((offset, i) => ({ transform: `scale(${VOICE_X[i]}, ${VOICE_Y[i]})`, offset, easing: "ease-in-out" })),
      3200,
      450,
    ),
  applications: applicationsScene,
  downloads: createZip,
};

// ─── the tiles ──────────────────────────────────────────────────────────────
const SCROLL_STEPS = 48;
const DRIFT = 0.18; // the cover's photo falls behind the page by this much

interface TileState {
  root: HTMLElement;
  page: HTMLElement;
  photo: HTMLElement;
  scenes: Scene[];
  over: number; // the card being pointed at, or -1
  // The pointer in the window: the demo's, or a visitor's in client px.
  demo: Point | null;
  mouse: Point | null;
  raf: number;
  scroll: { from: number; to: number; t0: number; ms: number };
  anims: Animation[];
  off: () => void;
}

export interface BrandTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  // The demo's pointer, in artboard px, or null.
  demo(tile: HTMLElement, at: Point | null): void;
  // Scrolls the page to one of BRAND_SCROLL's places, unless it is on its way.
  scrollTo(tile: HTMLElement, y: number, ms: number): void;
}

export function createBrandTiles(): BrandTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const states = new Map<HTMLElement, TileState>();

  const scrollAt = (st: TileState, now: number) => {
    const { from, to, t0, ms } = st.scroll;
    return ms ? from + (to - from) * easeInOutSine(clamp((now - t0) / ms, 0, 1)) : to;
  };

  // Which card the pointer is on. While the page scrolls the cards passing
  // under it don't start, as in the portal; one it leaves still ends.
  const hit = (st: TileState) => {
    const now = performance.now();
    let at = st.demo;
    if (st.mouse) {
      const box = st.root.getBoundingClientRect();
      const k = box.width / BRAND_ARTBOARD;
      at = { x: (st.mouse.x - box.left) / k, y: (st.mouse.y - box.top) / k };
    }
    const inside = at && at.x > GRID.x - 12 && at.y > 0 && at.y < HEIGHT;
    const card = inside && !reduceMq.matches ? cardAt(at!.x, at!.y + scrollAt(st, now)) : -1;
    if (card === st.over) return;
    if (st.over >= 0) st.scenes[st.over].off();
    const scrolling = now < st.scroll.t0 + st.scroll.ms;
    st.over = scrolling ? -1 : card;
    if (st.over >= 0) st.scenes[st.over].on();
  };

  // The collage can carry the tile out from under a still mouse, and the page
  // scrolls under a still pointer, so each frame looks again meanwhile.
  const watch = (st: TileState) => {
    if (st.raf) return;
    const tick = (now: number) => {
      st.raf = 0;
      hit(st);
      if (st.mouse || now < st.scroll.t0 + st.scroll.ms) st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  };

  const place = (y: number) => ({
    page: `translateY(${(-y).toFixed(2)}px)`,
    photo: `translateY(${(Math.min(y, HEIGHT) * DRIFT).toFixed(2)}px)`,
  });

  const settle = (st: TileState, y: number) => {
    for (const a of st.anims) a.cancel();
    st.anims = [];
    const p = place(y);
    st.page.style.transform = p.page;
    st.photo.style.transform = p.photo;
    st.scroll = { from: y, to: y, t0: 0, ms: 0 };
    st.root.dataset.view = y < BRAND_SCROLL.overview / 2 ? "cover" : "overview";
  };

  const scrollTo = (st: TileState, y: number, ms: number) => {
    if (st.scroll.to === y) return;
    const from = scrollAt(st, performance.now());
    settle(st, y);
    if (reduceMq.matches || ms <= 0) return hit(st);
    const at = Array.from({ length: SCROLL_STEPS + 1 }, (_, i) => place(from + (y - from) * easeInOutSine(i / SCROLL_STEPS)));
    st.anims = [
      st.page.animate(at.map((p) => ({ transform: p.page })), ms),
      st.photo.animate(at.map((p) => ({ transform: p.photo })), ms),
    ];
    st.scroll = { from, to: y, t0: performance.now(), ms };
    watch(st);
  };

  const release = (st: TileState) => {
    st.off();
    cancelAnimationFrame(st.raf);
    st.raf = 0;
    st.demo = st.mouse = null;
    st.over = -1;
    for (const s of st.scenes) s.reset();
    settle(st, BRAND_SCROLL.overview);
  };

  return {
    attach(tile) {
      if (states.has(tile)) return;
      const root = tile.querySelector<HTMLElement>(".bp")!;
      const st: TileState = {
        root,
        page: root.querySelector<HTMLElement>(".bp-page")!,
        photo: root.querySelector<HTMLElement>(".bp-sky")!,
        scenes: [...root.querySelectorAll<HTMLElement>(".bp-stage")].map((el) => SCENES[el.dataset.scene!](el)),
        over: -1,
        demo: null,
        mouse: null,
        raf: 0,
        scroll: { from: 0, to: 0, t0: 0, ms: 0 },
        anims: [],
        off: () => {},
      };
      settle(st, BRAND_SCROLL.overview);
      // Movement, not entry: Safari replays a stale pointerenter when a tab
      // comes back into view (see the hero strip).
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        st.demo = null;
        st.mouse = { x: e.clientX, y: e.clientY };
        watch(st);
      };
      const onLeave = () => {
        if (!st.mouse) return;
        st.mouse = null;
        hit(st);
      };
      root.addEventListener("pointermove", onMove);
      root.addEventListener("pointerleave", onLeave);
      st.off = () => {
        root.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerleave", onLeave);
      };
      states.set(tile, st);
    },
    detach(tile) {
      const st = states.get(tile);
      if (!st) return;
      release(st);
      states.delete(tile);
    },
    destroy() {
      for (const st of states.values()) release(st);
      states.clear();
    },
    demo(tile, at) {
      const st = states.get(tile);
      if (!st || st.mouse) return;
      st.demo = at;
      hit(st);
    },
    scrollTo(tile, y, ms) {
      const st = states.get(tile);
      if (st) scrollTo(st, y, ms);
    },
  };
}
