"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import localFont from "next/font/local";
import gsap from "gsap";
import { paletteImages, playgroundTiles as TILES } from "./playground-data";
import type { PlaygroundTile } from "./playground-data";
import { CSS_ASSETS, asset, warmAssets } from "./assets";
import { FOLDER_ARTBOARD, createFolderTile, isFolderControl, pickFolderColor } from "./folder-tile";
import { createFolderDemo } from "./folder-demo";
import { createPaletteDemo } from "./palette-demo";
import { createDockDemo } from "./dock-demo";
import { createCartDemo } from "./cart-demo";
import { createConfettiDemo } from "./confetti-demo";
import { createPaywallDemo } from "./paywall-demo";
import { createPopupDemo } from "./popup-demo";
import { createJournalDemo } from "./journal-demo";
import { createUnumDemo } from "./unum-demo";
import { createCopassDemo } from "./copass-demo";
import { createLettersDemo } from "./letters-demo";
import { createBrandDemo } from "./brand-demo";
import { createLogoTile, createLogoWink } from "./logo-tile";
import { CAMERALL_ARTBOARD, createCamerallTile, createCamerallTiles } from "./camerall-tile";
import { createPlushStage, createPlushTile } from "./plush-tile";
import {
  PALETTE_ARTBOARD,
  PALETTE_ASPECT,
  createPaletteTile,
  createPaletteTiles,
  isPaletteControl,
} from "./palette-tile";
import { LANYARD_ASPECT, createLanyardTile, createLanyardTiles } from "./lanyard-tile";
import { DOCK_ARTBOARD, DOCK_ASPECT, createDockTile, createDockTiles, isDockControl } from "./dock-tile";
import { POSTER_ASPECT, createPosterTile, createPosterTiles } from "./poster-tile";
import { CART_ARTBOARD, CART_ASPECT, createCartTile, createCartTiles, isCartControl } from "./cart-tile";
import { HEART_ARTBOARD, HEART_ASPECT, createHeartTile, createHeartTiles } from "./heart-tile";
import {
  CONFETTI_ARTBOARD,
  CONFETTI_ASPECT,
  createConfettiTile,
  createConfettiTiles,
  isConfettiControl,
} from "./confetti-tile";
import { PAYWALL_ARTBOARD, PAYWALL_ASPECT, createPaywallTile, createPaywallTiles } from "./paywall-tile";
import { POPUP_ARTBOARD, POPUP_ASPECT, createPopupTile, createPopupTiles, isPopupControl } from "./popup-tile";
import { JOURNAL_ARTBOARD, JOURNAL_ASPECT, createJournalTile, createJournalTiles } from "./journal-tile";
import { UNUM_ARTBOARD, UNUM_ASPECT, createUnumTile, createUnumTiles, isUnumControl } from "./unum-tile";
import { LETTERS_ARTBOARD, LETTERS_ASPECT, createLettersTile, createLettersTiles } from "./letters-tile";
import { BRAND_ARTBOARD, BRAND_ASPECT, createBrandTile, createBrandTiles } from "./brand-tile";
import { createIdtTile, createIdtTiles } from "./idt-tile";
import { COPASS_ARTBOARD, COPASS_ASPECT, createCopassTile, createCopassTiles, isCopassControl } from "./copass-tile";
import "./InfiniteCollageScroll.css";

// The collage's fonts ship with the site, as in ChartDemoCard.tsx: the files
// Google Fonts served, latin only (see CLAUDE.md, "Fonts").

// The biobar.ai card is set in Onest, as on biobar.ai. Scoped to the collage
// through a CSS variable (read in LanyardTile.css), and not preloaded: the
// browser fetches it when a card first shows.
const onest = localFont({
  src: "../../app/fonts/Onest-Medium-Latin.woff2",
  weight: "500",
  variable: "--font-onest",
  preload: false,
});

// The paywall is set in Figma's fonts: Archivo Bold and Lora Italic for its
// headline and Inter for the rest. Scoped the same way (read in
// PaywallTile.css), and not preloaded either. The journal, from the same
// app, uses them too, with Archivo Regular and Medium and Lora Regular as
// well (JournalTile.css). The pop-up and the Brand Guidelines portal are set
// in this Inter too.
const paywallArchivo = localFont({
  src: "../../app/fonts/Archivo-Latin.woff2",
  weight: "100 900",
  variable: "--font-pw-archivo",
  preload: false,
});
const paywallLora = localFont({
  src: [
    { path: "../../app/fonts/Lora-Latin.woff2", weight: "400", style: "normal" },
    { path: "../../app/fonts/Lora-Italic-Latin.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-pw-lora",
  preload: false,
});
const paywallInter = localFont({
  src: "../../app/fonts/Inter-Latin.woff2",
  weight: "100 900",
  variable: "--font-pw-inter",
  preload: false,
});

// The UNUM desktop is set in Karla, as in Figma (UnumTile.css). Scoped the
// same way, and not preloaded either.
const unumKarla = localFont({
  src: "../../app/fonts/Karla-Latin.woff2",
  weight: "400 800",
  variable: "--font-un-karla",
  preload: false,
});

// ─── motion: verbatim from the reference, don't retune ───────────────────────
const EASE_FACTOR = 0.09; // lerp factor per frame
const FLING_MULT = 14; // inertia multiplier on drag release
const CELL_RATIO = 2.1; // the reference's cell pitch ÷ base tile width (ours is wider: GAP_RATIO)
const BASE_MIN = 150; // minimum base tile width (px)
const BASE_MAX = 260; // maximum base tile width (px)
const BASE_VP_RATIO = 0.24; // base = min(vw,vh) × this
// The opening pan isn't the reference's (2444, 47): the tiles there change with
// the number of tiles. This one opens on the Copass ID sign-up, whole at every
// frame size, with the folder under it or the dock beside it.
const INIT_X = 335; // opening pan X
const INIT_Y = 965; // opening pan Y
// Angelika's, not the reference's: tiles (and the cells and gaps with them)
// are this much larger than the reference's base. Only the viewport ratio and
// the maximum grow, so on a phone, where the base is already at BASE_MIN and a
// wide tile spans most of the frame, their size doesn't change. The opening
// pan grows with the cells.
const TILE_SCALE = 1.15;
const WIDTHS = [0.68, 0.9, 1.0, 1.0, 1.3, 1.65];
const ASPECTS = [0.7, 0.82, 1.0, 1.0, 1.18, 1.4];
// The folder tile is square like its Figma frame, and large enough that its
// colour dots stay clickable.
const FOLDER_WIDTH = 1.3;
// The smiley logo tile is square too, at the base width.
const LOGO_WIDTH = 1.0;
// The spinning Camerall icon tile is square like the logo, at the base width.
const CAMERALL_WIDTH = 1.0;
// The plush tile is square, and large like the folder, so there is room to
// grab the plush and pull it about.
const PLUSH_WIDTH = 1.3;
// The palette tile has the Figma tile's shape (260 × 307), and is large like
// the folder, so its refresh button stays clickable.
const PALETTE_WIDTH = 1.3;
// The lanyard tile has the Figma preview's shape (260 × 364), and is large
// like the folder, so the card can be grabbed and its handle field typed in.
const LANYARD_WIDTH = 1.3;
// The dock tile is a 16:10 desktop, as wide as the widest photos, so its
// icons are big enough to sweep across.
const DOCK_WIDTH = 1.65;
// The poster tile has the Figma poster's shape (751 × 1103), and is large
// like the folder, so its lettering and the stamp's film can be made out.
const POSTER_WIDTH = 1.3;
// The fly-to-cart tile is as wide as the dock, so its list reads and its
// buttons stay clickable.
const CART_WIDTH = 1.65;
// The heart rate tile has the widget's shape (256 × 252), and is large like
// the folder, so its chart's hours can be picked out one by one.
const HEART_WIDTH = 1.3;
// The Celebrate tile has the Bencho block's frame (300 × 280), and is large
// like the folder, so its button stays clickable and the burst has room.
const CONFETTI_WIDTH = 1.3;
// The paywall tile has the Figma phone's shape (402 × 874), and is large like
// the folder, so its plans can be made out and tapped.
const PAYWALL_WIDTH = 1.3;
// The pop-up tile is the card alone, at the size it had on a page as wide as
// the dock (the card 576 of the page's 680), so its text reads and its
// buttons stay clickable.
const POPUP_WIDTH = 1.4;
// The journal tile is the Figma phone (402 × 874), large like the paywall, so
// its entries read and its days and voice notes can be tapped.
const JOURNAL_WIDTH = 1.3;
// The UNUM desktop tile is square like its Figma frame, as wide as the dock,
// so the menu's cards read and the plus stays clickable.
const UNUM_WIDTH = 1.65;
// The letter reveal tile is as wide as a cell allows with
// the gap (ROOM_RATIO), so "Joys outside work" is large enough to point at
// one "o" at a time.
const LETTERS_WIDTH = 1.98;
// The Brand Guidelines tile is a desktop dashboard (1200 × 750), wider than
// any other, so its cards can be told apart. It is too wide for one cell, so
// it takes the cell to its right as well.
const BRAND_WIDTH = 2.4;
// The IDT icon tile is square like the Camerall icon's, at the base width.
const IDT_WIDTH = 1.0;
// The Copass ID tile is a tall crop of a desktop window (640 × 836), as wide
// as it can be and still fit one cell's height, so the card can be read and
// signed.
const COPASS_WIDTH = 1.5;

// ─── layout: tiles never overlap ─────────────────────────────────────────────
// The reference scatters each tile about its cell's middle by up to JITTER of
// the cell, whatever its size, so big tiles ran over their neighbours. Here
// every tile stays GAP_RATIO of the base width inside its own cell (half the
// gap on each side), so no two tiles come closer than that: big tiles stray
// less, and small ones as far as in the reference. A tile too tall for one
// cell (the paywall, the journal) takes the cell below as well, and one too
// wide for one cell (the Brand Guidelines portal) the cell to its right.
const JITTER = 0.3; // the reference's: ±0.3 of the cell from its middle
// Both × the base width. A cell is the room for its tile plus the gap, so a
// wider gap moves the tiles apart and changes nothing else: every cell keeps
// its tile, at the same size.
const ROOM_RATIO = 1.98; // the most of a cell a tile can fill
const GAP_RATIO = 0.3; // the least space between two tiles

// Wheel events closer together than this belong to one gesture. A gesture
// stays with whatever it started on, like a nested scroller: a page scroll
// that carries the collage under the cursor keeps scrolling the page.
const WHEEL_GESTURE_GAP_MS = 200;
// A press on a linked tile that moves this far (px) is a drag, not a click,
// as on the paywall and the journal.
const CLICK_SLOP = 8;

// ─── loading ─────────────────────────────────────────────────────────────────
// A tile's image that fails is asked for again after each of these waits. A
// stalled connection fails every request on it at once, after about 18s, and
// the browser opens a new one, so the next try usually loads.
const IMG_RETRY_MS = [1000, 3000, 10000];
// The collage's own fonts, by the variable next/font sets on the collage
// root, each with a face the tiles use. Warmed with the files (see assets.ts),
// so a tile's text doesn't come in in a fallback face and then swap.
const FONTS: [string, string][] = [
  ["--font-onest", "500"],
  ["--font-pw-archivo", "700"],
  ["--font-pw-lora", "400"],
  ["--font-pw-lora", "italic 400"],
  ["--font-pw-inter", "400"],
  ["--font-un-karla", "400"],
];

// ─── hash helpers ─────────────────────────────────────────────────────────────
function hash2(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

interface TileItem {
  x: number;
  y: number;
  w: number;
  h: number;
  tile: number;
  lg: boolean;
  variant: number; // which photo a palette tile starts on
}

// Each live tile's width (× the base width) and shape (height ÷ width).
// Photos draw theirs from WIDTHS and ASPECTS by the cell's hash.
const SHAPES: Record<Exclude<PlaygroundTile["kind"], "image">, { w: number; aspect: number }> = {
  folder: { w: FOLDER_WIDTH, aspect: 1 },
  logo: { w: LOGO_WIDTH, aspect: 1 },
  camerall: { w: CAMERALL_WIDTH, aspect: 1 },
  plush: { w: PLUSH_WIDTH, aspect: 1 },
  palette: { w: PALETTE_WIDTH, aspect: PALETTE_ASPECT },
  lanyard: { w: LANYARD_WIDTH, aspect: LANYARD_ASPECT },
  dock: { w: DOCK_WIDTH, aspect: DOCK_ASPECT },
  poster: { w: POSTER_WIDTH, aspect: POSTER_ASPECT },
  cart: { w: CART_WIDTH, aspect: CART_ASPECT },
  heart: { w: HEART_WIDTH, aspect: HEART_ASPECT },
  confetti: { w: CONFETTI_WIDTH, aspect: CONFETTI_ASPECT },
  paywall: { w: PAYWALL_WIDTH, aspect: PAYWALL_ASPECT },
  popup: { w: POPUP_WIDTH, aspect: POPUP_ASPECT },
  journal: { w: JOURNAL_WIDTH, aspect: JOURNAL_ASPECT },
  unum: { w: UNUM_WIDTH, aspect: UNUM_ASPECT },
  letters: { w: LETTERS_WIDTH, aspect: LETTERS_ASPECT },
  brand: { w: BRAND_WIDTH, aspect: BRAND_ASPECT },
  idt: { w: IDT_WIDTH, aspect: 1 },
  copass: { w: COPASS_WIDTH, aspect: COPASS_ASPECT },
};

// Whether each tile can be too tall for one cell, so that it reaches into the
// cell below (the paywall and the journal always are, and a photo can be), or
// too wide for one, so that it reaches into the cell to its right (the Brand
// Guidelines portal).
const mostWide = (t: PlaygroundTile) => (t.kind === "image" ? Math.max(...WIDTHS) : SHAPES[t.kind].w);
const mostTall = (t: PlaygroundTile) => mostWide(t) * (t.kind === "image" ? Math.max(...ASPECTS) : SHAPES[t.kind].aspect);
const MAY_BE_TALL = TILES.map((t) => mostTall(t) > ROOM_RATIO);
const MAY_BE_WIDE = TILES.map((t) => mostWide(t) > ROOM_RATIO);

// ─── no two alike side by side ───────────────────────────────────────────────
// A cell shows its hash's first choice of tile, unless a neighbour already
// shows that one; then it takes its next choice, and so on. "Already" follows
// a fixed order over the cells, by class (ci mod 3, cj mod 3): a cell looks
// only at neighbours of an earlier class, which have decided before it, so
// every lookup ends within nine classes, wherever the collage is. Neighbours
// are the eight cells round a cell. A tile that can be tall reaches into the
// cell below, so for it the cells two rows up and down count too, and for one
// that can be wide, the cells two columns across. The classes keep every cell
// within two columns and two rows of another apart.
const mod = (a: number, n: number) => ((a % n) + n) % n;
const tileCache = new Map<number, number>();

function tileAt(ci: number, cj: number): number {
  const key = ci * 0x200000 + cj;
  const hit = tileCache.get(key);
  if (hit !== undefined) return hit;
  if (tileCache.size > 50000) tileCache.clear();

  const N = TILES.length;
  const seed = hash2(ci, cj);
  const cls = mod(ci, 3) + 3 * mod(cj, 3);
  const taken = new Set<number>();
  for (let dj = -2; dj <= 2; dj++) {
    for (let di = -2; di <= 2; di++) {
      // Two away both ways is out of every tile's reach.
      if ((di === 0 && dj === 0) || (Math.abs(di) === 2 && Math.abs(dj) === 2)) continue;
      const ni = ci + di;
      const nj = cj + dj;
      if (mod(ni, 3) + 3 * mod(nj, 3) >= cls) continue;
      const t = tileAt(ni, nj);
      if ((Math.abs(dj) <= 1 || MAY_BE_TALL[t]) && (Math.abs(di) <= 1 || MAY_BE_WIDE[t])) taken.add(t);
    }
  }

  // The first choice is the one the reference's hash gave; the rest follow in
  // an order of the cell's own. With too few tiles to go round, the first.
  const first = hash2(seed, 5) % N;
  let tile = first;
  if (taken.has(first)) {
    const rest = Array.from({ length: N }, (_, k) => k)
      .filter((k) => k !== first && !taken.has(k))
      .sort((a, b) => hash2(seed, 100 + a) - hash2(seed, 100 + b));
    if (rest.length > 0) tile = rest[0];
  }
  tileCache.set(key, tile);
  return tile;
}

// What a cell picks, before it is placed.
function pick(ci: number, cj: number, base: number) {
  const seed = hash2(ci, cj);
  const r = (salt: number) => hash2(seed, salt);
  if (r(0) % 100 < 6) return null;
  const tile = tileAt(ci, cj);
  const t = TILES[tile];
  const shape = t.kind === "image" ? null : SHAPES[t.kind];
  const wMul = shape ? shape.w : WIDTHS[r(1) % WIDTHS.length];
  const w = Math.round(base * wMul);
  const h = Math.round(w * (shape ? shape.aspect : ASPECTS[r(2) % ASPECTS.length]));
  const jx = (r(3) % 1000) / 1000 - 0.5;
  const jy = (r(4) % 1000) / 1000 - 0.5;
  return { w, h, tile, lg: wMul >= 1.3, variant: r(6), jx, jy };
}

// Whether a cell holds a wide tile that shows, and so covers the cell to its
// right. Wide tiles come first: one shows unless the one to its left already
// covers its cell.
function wideShows(ci: number, cj: number, base: number, CELL: number, GAP: number): boolean {
  const p = pick(ci, cj, base);
  return !!p && p.w > CELL - GAP && !wideShows(ci - 1, cj, base, CELL, GAP);
}

// Whether a wide tile that shows takes a cell, as its own or its second.
const underWide = (ci: number, cj: number, base: number, CELL: number, GAP: number) =>
  wideShows(ci, cj, base, CELL, GAP) || wideShows(ci - 1, cj, base, CELL, GAP);

// Whether a cell holds a tall tile that shows, and so covers the cell below.
// It shows unless a wide tile takes one of its two cells, or the tall tile
// above already covers its own: in a run of tall picks down a column, the
// first shows, the second is covered, and so on.
function tallShows(ci: number, cj: number, base: number, CELL: number, GAP: number): boolean {
  const p = pick(ci, cj, base);
  return (
    !!p &&
    p.h > CELL - GAP &&
    !underWide(ci, cj, base, CELL, GAP) &&
    !underWide(ci, cj + 1, base, CELL, GAP) &&
    !tallShows(ci, cj - 1, base, CELL, GAP)
  );
}

function itemFor(ci: number, cj: number, base: number, CELL: number, GAP: number): TileItem | null {
  const p = pick(ci, cj, base);
  if (!p) return null;
  // The columns and rows it takes. A cell that another tile reaches into
  // shows nothing of its own, and nor does a tall one with no room below.
  const cols = p.w > CELL - GAP ? 2 : 1;
  const rows = p.h > CELL - GAP ? 2 : 1;
  if (cols === 2 && !wideShows(ci, cj, base, CELL, GAP)) return null;
  if (rows === 2 && !tallShows(ci, cj, base, CELL, GAP)) return null;
  if (wideShows(ci - 1, cj, base, CELL, GAP) || tallShows(ci, cj - 1, base, CELL, GAP)) return null;
  // How far it can stray in them, keeping half the gap inside its cells.
  const sx = Math.min(JITTER * CELL, Math.max(0, (cols * CELL - GAP - p.w) / 2));
  const sy = Math.min(JITTER * CELL, Math.max(0, (rows * CELL - GAP - p.h) / 2));
  const cx = (ci + cols / 2) * CELL + p.jx * 2 * sx;
  const cy = (cj + rows / 2) * CELL + p.jy * 2 * sy;
  return {
    x: Math.round(cx - p.w / 2),
    y: Math.round(cy - p.h / 2),
    w: p.w,
    h: p.h,
    tile: p.tile,
    lg: p.lg,
    variant: p.variant,
  };
}

// ─── component ────────────────────────────────────────────────────────────────
// Fills its nearest positioned ancestor (absolute, inset 0); the parent sets
// the size. `className` is for the frame's shape, e.g. its corner radius.
export function InfiniteCollageScroll({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const exploreRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Set by the collage's effect (see "explore" there).
  const refitRef = useRef<((from: DOMRect, keepSize: boolean) => void) | null>(null);

  // ── explore ──────────────────────────────────────────────────────────────
  // On a phone or tablet a swipe that starts up or down scrolls the page, so
  // the collage is hard to look round in place. "Explore", on every device,
  // lays it over the whole screen, where every swipe, drag and wheel pans it,
  // and opens the frame round the tiles on show. The close button, Escape or
  // going back (it pushes a history entry) closes it back into the page.
  const [exploring, setExploring] = useState(false);
  // For the collage's effect, which reads it in its wheel handler.
  const exploringRef = useRef(false);
  const [closing, setClosing] = useState(false);
  // Where the collage was on screen before the switch, for the refit.
  const fromRef = useRef<DOMRect | null>(null);
  const radiusRef = useRef("0px");
  const closeAnim = useRef<Animation | null>(null);

  const openExplore = () => {
    const root = rootRef.current;
    if (!root || exploring) return;
    fromRef.current = root.getBoundingClientRect();
    radiusRef.current = getComputedStyle(root).borderTopLeftRadius;
    if (!history.state?.[EXPLORE_STATE]) history.pushState({ [EXPLORE_STATE]: true }, "");
    setExploring(true);
  };

  // Shrinks the frame back onto the collage's place in the page, then puts
  // the collage back there.
  const closeExplore = useCallback(() => {
    const root = rootRef.current;
    if (!root || closeAnim.current) return;
    const done = () => {
      fromRef.current = root.getBoundingClientRect();
      setClosing(false);
      setExploring(false);
    };
    setClosing(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done();
      return;
    }
    const frame = root.getBoundingClientRect();
    const slot = root.parentElement!.getBoundingClientRect();
    closeAnim.current = root.animate(
      [{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: insetOf(slot, frame, radiusRef.current) }],
      { duration: EXPLORE_CLOSE_MS, easing: EXPLORE_EASE, fill: "forwards" },
    );
    closeAnim.current.onfinish = done;
  }, []);

  // A close that has a history entry to leave goes back, and the popstate
  // closes it, so the back gesture and the button end in the same place.
  const requestClose = useCallback(() => {
    if (history.state?.[EXPLORE_STATE]) history.back();
    else closeExplore();
  }, [closeExplore]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const from = fromRef.current;
    if (!root || !from) return;
    fromRef.current = null;
    exploringRef.current = exploring;
    // The page is locked under the collage. The gutter keeps a classic
    // scrollbar's room, so the page doesn't shift sideways under it.
    document.documentElement.style.overflow = exploring ? "hidden" : "";
    document.documentElement.style.scrollbarGutter = exploring ? "stable" : "";
    refitRef.current?.(from, exploring);
    closeAnim.current?.cancel();
    closeAnim.current = null;
    if (exploring) {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        root.animate(
          [
            { clipPath: insetOf(from, root.getBoundingClientRect(), radiusRef.current) },
            { clipPath: "inset(0px 0px 0px 0px round 0px)" },
          ],
          { duration: EXPLORE_OPEN_MS, easing: EXPLORE_EASE },
        );
      }
      closeRef.current?.focus({ preventScroll: true });
    } else {
      exploreRef.current?.focus({ preventScroll: true });
    }
  }, [exploring]);

  useEffect(() => {
    if (!exploring) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    const onPop = () => {
      if (!history.state?.[EXPLORE_STATE]) closeExplore();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
    };
  }, [exploring, requestClose, closeExplore]);

  // Leaving the page mid-explore mustn't leave it unscrollable.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
      document.documentElement.style.scrollbarGutter = "";
    },
    [],
  );

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ease = reduce ? 1 : EASE_FACTOR;

    // ── layout params ──────────────────────────────────────────────────────
    let base = 0;
    let CELL = 0;
    let GAP = 0;
    // The cells against the reference's, for the opening pan.
    let zoom = 1;

    function measure() {
      const vw = root!.clientWidth;
      const vh = root!.clientHeight;
      const fit = Math.min(vw, vh) * BASE_VP_RATIO;
      const reference = Math.max(BASE_MIN, Math.min(BASE_MAX, fit));
      base = Math.round(Math.max(BASE_MIN, Math.min(BASE_MAX * TILE_SCALE, fit * TILE_SCALE)));
      GAP = Math.round(base * GAP_RATIO);
      // Rounded apart, so a tile as wide as the room always fits its cell.
      CELL = Math.round(base * ROOM_RATIO) + GAP;
      zoom = CELL / (reference * CELL_RATIO);
    }

    // ── virtualized tile pool ──────────────────────────────────────────────
    // Photos, folders, logos, Camerall icons, plushes, palettes, lanyards,
    // docks, posters, carts, hearts, confetti, paywalls, pop-ups, journals,
    // UNUM desktops, letter reveals, brand portals, IDT icons and Copass ID
    // sign-ups are pooled apart, since their insides differ.
    const active = new Map<string, HTMLDivElement>();
    const free: HTMLDivElement[] = [];
    const freeFolders: HTMLDivElement[] = [];
    const freeLogos: HTMLDivElement[] = [];
    const freeCameralls: HTMLDivElement[] = [];
    const freePlushes: HTMLDivElement[] = [];
    const freePalettes: HTMLDivElement[] = [];
    const freeLanyards: HTMLDivElement[] = [];
    const freeDocks: HTMLDivElement[] = [];
    const freePosters: HTMLDivElement[] = [];
    const freeCarts: HTMLDivElement[] = [];
    const freeHearts: HTMLDivElement[] = [];
    const freeConfetti: HTMLDivElement[] = [];
    const freePaywalls: HTMLDivElement[] = [];
    const freePopups: HTMLDivElement[] = [];
    const freeJournals: HTMLDivElement[] = [];
    const freeUnums: HTMLDivElement[] = [];
    const freeLetters: HTMLDivElement[] = [];
    const freeBrands: HTMLDivElement[] = [];
    const freeIdts: HTMLDivElement[] = [];
    const freeCopasses: HTMLDivElement[] = [];
    // Folder tiles on screen play a scripted cursor loop (folder-demo.ts),
    // logo tiles wink together every few seconds (logo-tile.ts), Camerall
    // icons on screen spin through their faces together (camerall-tile.ts),
    // and one
    // plush tile on screen holds the live Camerall plush (plush-tile.ts).
    // Palette tiles each show a photo and its palette (palette-tile.ts),
    // lanyard tiles each hang a card that swings (lanyard-tile.ts), and dock
    // tiles magnify their icons under the pointer (dock-tile.ts). Palettes
    // and docks on screen play cursor loops too (palette-demo.ts,
    // dock-demo.ts), posters on screen play their stamp's film
    // (poster-tile.ts), and carts send a product flying into the cart when
    // it is added (cart-tile.ts) and play a cursor loop (cart-demo.ts).
    // Heart rate cards on screen beat together at a live reading
    // (heart-tile.ts), and a Celebrate button throws confetti over its tile
    // when pressed (confetti-tile.ts) and plays a cursor loop
    // (confetti-demo.ts). Paywalls page between their plans as the note in
    // the envelope rewrites itself (paywall-tile.ts), on a cursor loop too
    // (paywall-demo.ts), and pop-ups spin their badges and light their
    // button under the pointer (popup-tile.ts), on a cursor loop as well
    // (popup-demo.ts). Journals open on today's empty day and go back a
    // week to a day with entries (journal-tile.ts), on a cursor loop too
    // (journal-demo.ts). UNUM desktops open a menu of three cards over a
    // blurred studio from their plus (unum-tile.ts), on a cursor loop too
    // (unum-demo.ts). Letter reveals pop a photo up out of the "o" under the
    // pointer as the letters around it move apart (letters-tile.ts), on a
    // cursor loop too (letters-demo.ts). Brand Guidelines portals play each
    // card's scene under the pointer (brand-tile.ts), on a cursor loop that
    // goes round the page (brand-demo.ts), and IDT icons on screen flip
    // through the same match together (idt-tile.ts). Copass ID sign-ups have
    // a card to sign, which then drops into its wallet (copass-tile.ts), on a
    // cursor loop too (copass-demo.ts).
    const folderDemo = createFolderDemo();
    const logoWink = createLogoWink();
    const cameralls = createCamerallTiles();
    const plushStage = createPlushStage(root);
    const palettes = createPaletteTiles(paletteImages);
    const paletteDemo = createPaletteDemo();
    const lanyards = createLanyardTiles();
    const docks = createDockTiles();
    const dockDemo = createDockDemo(docks);
    const posters = createPosterTiles();
    const carts = createCartTiles();
    const cartDemo = createCartDemo();
    const hearts = createHeartTiles();
    const confetti = createConfettiTiles();
    const confettiDemo = createConfettiDemo();
    const paywalls = createPaywallTiles();
    const paywallDemo = createPaywallDemo(paywalls);
    const popups = createPopupTiles();
    const popupDemo = createPopupDemo(popups);
    const journals = createJournalTiles();
    const journalDemo = createJournalDemo(journals);
    const unums = createUnumTiles();
    const unumDemo = createUnumDemo();
    const letters = createLettersTiles();
    const lettersDemo = createLettersDemo(letters);
    const brands = createBrandTiles();
    const brandDemo = createBrandDemo(brands);
    const idts = createIdtTiles();
    const copasses = createCopassTiles();
    const copassDemo = createCopassDemo(copasses);

    function acquire(item: TileItem): HTMLDivElement {
      const tile = TILES[item.tile];
      if (tile.kind === "brand") {
        let el = freeBrands.pop();
        if (!el) {
          el = createBrandTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--bp-scale:${item.w / BRAND_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        brands.attach(el);
        brandDemo.attach(el);
        return el;
      }
      if (tile.kind === "idt") {
        let el = freeIdts.pop();
        if (!el) {
          el = createIdtTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px`;
        el.toggleAttribute("data-lg", item.lg);
        idts.attach(el);
        return el;
      }
      if (tile.kind === "copass") {
        let el = freeCopasses.pop();
        if (!el) {
          el = createCopassTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--cp-scale:${item.w / COPASS_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        copasses.attach(el);
        copassDemo.attach(el);
        return el;
      }
      if (tile.kind === "letters") {
        let el = freeLetters.pop();
        if (!el) {
          el = createLettersTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--lhr-scale:${item.w / LETTERS_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        letters.attach(el);
        lettersDemo.attach(el);
        return el;
      }
      if (tile.kind === "unum") {
        let el = freeUnums.pop();
        if (!el) {
          el = createUnumTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--un-scale:${item.w / UNUM_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        unums.attach(el);
        unumDemo.attach(el);
        return el;
      }
      if (tile.kind === "journal") {
        let el = freeJournals.pop();
        if (!el) {
          el = createJournalTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--jn-scale:${item.w / JOURNAL_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        journals.attach(el);
        journalDemo.attach(el);
        return el;
      }
      if (tile.kind === "popup") {
        let el = freePopups.pop();
        if (!el) {
          el = createPopupTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--pu-scale:${item.w / POPUP_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        popups.attach(el);
        popupDemo.attach(el);
        return el;
      }
      if (tile.kind === "paywall") {
        let el = freePaywalls.pop();
        if (!el) {
          el = createPaywallTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--pw-scale:${item.w / PAYWALL_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        paywalls.attach(el);
        paywallDemo.attach(el);
        return el;
      }
      if (tile.kind === "confetti") {
        let el = freeConfetti.pop();
        if (!el) {
          el = createConfettiTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--cft-scale:${item.w / CONFETTI_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        confetti.attach(el);
        confettiDemo.attach(el);
        return el;
      }
      if (tile.kind === "heart") {
        let el = freeHearts.pop();
        if (!el) {
          el = createHeartTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--hr-scale:${item.w / HEART_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        hearts.attach(el);
        return el;
      }
      if (tile.kind === "cart") {
        let el = freeCarts.pop();
        if (!el) {
          el = createCartTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--ftc-scale:${item.w / CART_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        carts.attach(el);
        cartDemo.attach(el);
        return el;
      }
      if (tile.kind === "poster") {
        let el = freePosters.pop();
        if (!el) {
          el = createPosterTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px`;
        el.toggleAttribute("data-lg", item.lg);
        posters.attach(el);
        return el;
      }
      if (tile.kind === "dock") {
        let el = freeDocks.pop();
        if (!el) {
          el = createDockTile();
          stage!.appendChild(el);
        }
        const scale = item.w / DOCK_ARTBOARD;
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--dk-scale:${scale}`;
        el.toggleAttribute("data-lg", item.lg);
        docks.attach(el, scale);
        dockDemo.attach(el);
        return el;
      }
      if (tile.kind === "lanyard") {
        let el = freeLanyards.pop();
        if (!el) {
          el = createLanyardTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px`;
        el.toggleAttribute("data-lg", item.lg);
        lanyards.attach(el);
        return el;
      }
      if (tile.kind === "palette") {
        let el = freePalettes.pop();
        if (!el) {
          el = createPaletteTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--pal-scale:${item.w / PALETTE_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        palettes.attach(el, item.variant);
        paletteDemo.attach(el);
        return el;
      }
      if (tile.kind === "plush") {
        let el = freePlushes.pop();
        if (!el) {
          el = createPlushTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px`;
        el.toggleAttribute("data-lg", item.lg);
        plushStage.attach(el);
        return el;
      }
      if (tile.kind === "camerall") {
        let el = freeCameralls.pop();
        if (!el) {
          el = createCamerallTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--cl-scale:${item.w / CAMERALL_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        cameralls.attach(el);
        return el;
      }
      if (tile.kind === "logo") {
        let el = freeLogos.pop();
        if (!el) {
          el = createLogoTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px`;
        el.toggleAttribute("data-lg", item.lg);
        logoWink.attach(el);
        return el;
      }
      if (tile.kind === "folder") {
        let el = freeFolders.pop();
        if (!el) {
          el = createFolderTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--pf-scale:${item.w / FOLDER_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        folderDemo.attach(el);
        return el;
      }
      let el = free.pop();
      if (!el) {
        el = document.createElement("div");
        el.className = "collage-tile";
        const img = document.createElement("img");
        img.alt = "";
        img.draggable = false;
        el.appendChild(img);
        stage!.appendChild(el);
      }
      el.style.cssText = `width:${item.w}px;height:${item.h}px`;
      el.toggleAttribute("data-lg", item.lg);
      const img = el.firstChild as HTMLImageElement;
      const src = tile.src;
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
      return el;
    }

    function releaseTile(el: HTMLDivElement) {
      el.style.display = "none";
      if (el.dataset.kind === "folder") {
        folderDemo.detach(el);
        freeFolders.push(el);
      } else if (el.dataset.kind === "logo") {
        logoWink.detach(el);
        freeLogos.push(el);
      } else if (el.dataset.kind === "camerall") {
        cameralls.detach(el);
        freeCameralls.push(el);
      } else if (el.dataset.kind === "plush") {
        plushStage.detach(el);
        freePlushes.push(el);
      } else if (el.dataset.kind === "palette") {
        paletteDemo.detach(el);
        palettes.detach(el);
        freePalettes.push(el);
      } else if (el.dataset.kind === "lanyard") {
        lanyards.detach(el);
        freeLanyards.push(el);
      } else if (el.dataset.kind === "dock") {
        dockDemo.detach(el);
        docks.detach(el);
        freeDocks.push(el);
      } else if (el.dataset.kind === "poster") {
        posters.detach(el);
        freePosters.push(el);
      } else if (el.dataset.kind === "cart") {
        cartDemo.detach(el);
        carts.detach(el);
        freeCarts.push(el);
      } else if (el.dataset.kind === "heart") {
        hearts.detach(el);
        freeHearts.push(el);
      } else if (el.dataset.kind === "confetti") {
        confettiDemo.detach(el);
        confetti.detach(el);
        freeConfetti.push(el);
      } else if (el.dataset.kind === "paywall") {
        paywallDemo.detach(el);
        paywalls.detach(el);
        freePaywalls.push(el);
      } else if (el.dataset.kind === "popup") {
        popupDemo.detach(el);
        popups.detach(el);
        freePopups.push(el);
      } else if (el.dataset.kind === "journal") {
        journalDemo.detach(el);
        journals.detach(el);
        freeJournals.push(el);
      } else if (el.dataset.kind === "unum") {
        unumDemo.detach(el);
        unums.detach(el);
        freeUnums.push(el);
      } else if (el.dataset.kind === "letters") {
        lettersDemo.detach(el);
        letters.detach(el);
        freeLetters.push(el);
      } else if (el.dataset.kind === "brand") {
        brandDemo.detach(el);
        brands.detach(el);
        freeBrands.push(el);
      } else if (el.dataset.kind === "idt") {
        idts.detach(el);
        freeIdts.push(el);
      } else if (el.dataset.kind === "copass") {
        copassDemo.detach(el);
        copasses.detach(el);
        freeCopasses.push(el);
      } else {
        free.push(el);
      }
    }

    // ── pan state ──────────────────────────────────────────────────────────
    let tgtX = INIT_X;
    let tgtY = INIT_Y;
    let curX = INIT_X;
    let curY = INIT_Y;

    function render() {
      const vw = root!.clientWidth;
      const vh = root!.clientHeight;
      const pad = Math.ceil((base * 1.65 + 0.6 * CELL) / CELL) + 1;
      const i0 = Math.floor(curX / CELL) - pad;
      const i1 = Math.floor((curX + vw) / CELL) + pad;
      const j0 = Math.floor(curY / CELL) - pad;
      const j1 = Math.floor((curY + vh) / CELL) + pad;

      const seen = new Set<string>();

      for (let ci = i0; ci <= i1; ci++) {
        for (let cj = j0; cj <= j1; cj++) {
          const it = itemFor(ci, cj, base, CELL, GAP);
          if (!it) continue;
          const x = it.x - curX;
          const y = it.y - curY;
          if (x + it.w <= 0 || x >= vw || y + it.h <= 0 || y >= vh) continue;

          const key = `${ci}|${cj}`;
          seen.add(key);
          let el = active.get(key);
          if (!el) {
            el = acquire(it);
            active.set(key, el);
          }
          el.style.transform = `translate3d(${x}px,${y}px,0)`;
        }
      }

      for (const [key, el] of active) {
        if (!seen.has(key)) {
          releaseTile(el);
          active.delete(key);
        }
      }
    }

    // The kinds of tile in the frame, built or not, whose files load first.
    function kindsInView() {
      const vw = root!.clientWidth;
      const vh = root!.clientHeight;
      const kinds = new Set<string>();
      // A tile stays inside its cell, or its cell and the one below or to
      // the right.
      for (let ci = Math.floor(curX / CELL) - 1; ci <= Math.floor((curX + vw) / CELL); ci++) {
        for (let cj = Math.floor(curY / CELL) - 1; cj <= Math.floor((curY + vh) / CELL); cj++) {
          const it = itemFor(ci, cj, base, CELL, GAP);
          if (it && it.x + it.w > curX && it.x < curX + vw && it.y + it.h > curY && it.y < curY + vh) {
            kinds.add(TILES[it.tile].kind);
          }
        }
      }
      return kinds;
    }

    // ── GSAP ticker ───────────────────────────────────────────────────────
    // Same lerp as the reference. When the pan hasn't moved since the last
    // drawn frame, the frame would come out identical, so it is skipped.
    let drawnX = NaN;
    let drawnY = NaN;
    let dirty = true;
    const tick = () => {
      curX += (tgtX - curX) * ease;
      curY += (tgtY - curY) * ease;
      // Every frame, still or not: a pan coming to a stop jolts the lanyard
      // cards as much as one setting off.
      lanyards.pan(curX, curY);
      if (!dirty && Math.abs(curX - drawnX) < 0.01 && Math.abs(curY - drawnY) < 0.01) return;
      dirty = false;
      drawnX = curX;
      drawnY = curY;
      render();
    };

    // ── loading ───────────────────────────────────────────────────────────
    // The tiles' files are warmed in the background (assets.ts): once the
    // page has loaded and gone idle, or on the collage's first approach if
    // that comes sooner (or the visitor saves data). The tiles on screen go
    // first, then the files the stylesheets use, then the rest. A
    // stylesheet's file is handed to it (its custom property set) once it
    // has loaded.
    const cssVar = new Map(Object.entries(CSS_ASSETS).map(([name, path]) => [path, name]));
    let stopWarm: (() => void) | null = null;
    const startWarm = () => {
      if (stopWarm) return;
      const showing = kindsInView();
      const rank = (path: string) => (showing.has(path.split("/")[2]) ? 0 : cssVar.has(path) ? 1 : 2);
      stopWarm = warmAssets(rank, (path) => {
        const name = cssVar.get(path);
        if (name) root.style.setProperty(name, `url("${asset(path)}")`);
      });
      const style = getComputedStyle(root);
      for (const [variable, face] of FONTS) {
        const family = style.getPropertyValue(variable).trim();
        if (family) document.fonts.load(`${face} 16px ${family}`).catch(() => {});
      }
    };
    let cancelIdle = () => {};
    const onPageLoad = () => {
      if ("requestIdleCallback" in window) {
        const handle = window.requestIdleCallback(startWarm, { timeout: 3000 });
        cancelIdle = () => window.cancelIdleCallback(handle);
      } else {
        const timer = setTimeout(startWarm, 1000);
        cancelIdle = () => clearTimeout(timer);
      }
    };
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!saveData) {
      if (document.readyState === "complete") onPageLoad();
      else window.addEventListener("load", onPageLoad, { once: true });
    }

    // A tile's image that fails is asked for again (IMG_RETRY_MS). Error and
    // load events don't bubble, so these listen as they come down.
    const imgRetries = new WeakMap<HTMLImageElement, number>();
    const retryTimers = new Set<ReturnType<typeof setTimeout>>();
    const onImgError = (e: Event) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement)) return;
      const src = img.getAttribute("src");
      const tries = imgRetries.get(img) ?? 0;
      if (!src || tries >= IMG_RETRY_MS.length) return;
      imgRetries.set(img, tries + 1);
      const timer = setTimeout(() => {
        retryTimers.delete(timer);
        if (img.getAttribute("src") === src) img.src = src;
      }, IMG_RETRY_MS[tries]);
      retryTimers.add(timer);
    };
    const onImgLoad = (e: Event) => {
      if (e.target instanceof HTMLImageElement) imgRetries.delete(e.target);
    };
    root.addEventListener("error", onImgError, true);
    root.addEventListener("load", onImgLoad, true);

    // The ticker only runs while the collage is near the screen. The pop-up's
    // badge renderer is built on that first approach rather than at page
    // load.
    let approached = false;
    let running = false;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry.isIntersecting && !running) {
          if (!approached) {
            approached = true;
            popups.preload();
            startWarm();
          }
          gsap.ticker.add(tick);
          running = true;
        } else if (!entry.isIntersecting && running) {
          gsap.ticker.remove(tick);
          running = false;
        }
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(root);

    // ── wheel ─────────────────────────────────────────────────────────────
    let wheelOwner: "page" | "collage" = "page";
    let lastWheelAt = -Infinity;

    const onWheel = (e: WheelEvent) => {
      if (e.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS) wheelOwner = "collage";
      lastWheelAt = e.timeStamp;
      // A page scroll still in flight, or a pinch (zoom), is the browser's.
      // Exploring, the page is locked under the collage, so every wheel
      // gesture pans it.
      if ((wheelOwner !== "collage" && !exploringRef.current) || e.ctrlKey) return;
      e.preventDefault();
      if (e.shiftKey && e.deltaX === 0) {
        tgtX += e.deltaY;
      } else {
        tgtX += e.deltaX;
        tgtY += e.deltaY;
      }
    };
    const onPageWheel = (e: WheelEvent) => {
      if (e.target instanceof Node && root.contains(e.target)) return;
      if (e.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS) wheelOwner = "page";
      lastWheelAt = e.timeStamp;
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("wheel", onPageWheel, { passive: true });

    // ── pointer drag ──────────────────────────────────────────────────────
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let velX = 0;
    let velY = 0;
    // The press on a linked tile, until it moves too far to be a click.
    let linkPress: { href: string; x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const href = e.target instanceof Element && e.target.closest<HTMLElement>("[data-href]")?.dataset.href;
      linkPress = href ? { href, x: e.clientX, y: e.clientY } : null;
      // A press on a folder's colour dot, a palette's refresh button, a dock
      // icon, a cart's buttons, the Celebrate button, a pop-up's buttons, an
      // UNUM desktop's plus and menu cards or a Copass ID sign-up's buttons
      // is a click, not a drag, and on its card while signing it is ink:
      // capturing the pointer here would send the click to the root instead.
      if (
        isFolderControl(e.target) ||
        isPaletteControl(e.target) ||
        isDockControl(e.target) ||
        isCartControl(e.target) ||
        isConfettiControl(e.target) ||
        isPopupControl(e.target) ||
        isUnumControl(e.target) ||
        isCopassControl(e.target)
      )
        return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velX = velY = 0;
      root.style.cursor = "grabbing";
      root.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      if (linkPress && Math.hypot(e.clientX - linkPress.x, e.clientY - linkPress.y) >= CLICK_SLOP) linkPress = null;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      tgtX -= dx;
      tgtY -= dy;
      curX = tgtX;
      curY = tgtY;
      velX = dx;
      velY = dy;
    };

    const endDrag = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (e.type === "pointercancel") linkPress = null;
      root.style.cursor = "grab";
      if (root.hasPointerCapture(e.pointerId)) {
        root.releasePointerCapture(e.pointerId);
      }
      // A cancel on touch means the browser took the gesture over as a
      // vertical page scroll (touch-action: pan-y), so nothing to fling.
      if (!reduce && e.type === "pointerup") {
        tgtX -= velX * FLING_MULT;
        tgtY -= velY * FLING_MULT;
      }
    };

    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", endDrag);
    root.addEventListener("pointercancel", endDrag);

    // ── folder colour dots, palette refresh buttons, links ───────────────
    // A linked tile (`data-href`: the smiley logotype) opens in a new tab, so
    // the portfolio stays where it was. The press is captured for the drag, so
    // its click lands on the root, not the tile: the link is the one the press
    // started on, and a link element in the tile would never be clicked. It
    // waits for the click because every browser lets a click open a tab. Only
    // a visitor's own click counts: the demos' click()s come up here too.
    const onClick = (e: MouseEvent) => {
      pickFolderColor(root, e.target);
      palettes.regenerate(e.target);
      if (!e.isTrusted) return;
      if (linkPress) window.open(linkPress.href, "_blank", "noopener,noreferrer");
      linkPress = null;
    };
    root.addEventListener("click", onClick);

    // ── resize ────────────────────────────────────────────────────────────
    // Tiles are recycled only when their size changes. iOS Safari resizes
    // the window as its toolbar shows and hides on a page scroll, and that
    // used to recycle every tile, restarting the live ones.
    let rt: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const was = base;
        measure();
        if (base !== was) {
          for (const [, el] of active) releaseTile(el);
          active.clear();
        }
        dirty = true;
      }, 150);
    };
    window.addEventListener("resize", onResize);

    // ── explore ───────────────────────────────────────────────────────────
    // Going full screen to explore and back, the collage changes size and
    // place at once (`from` is where it was on screen). The tiles stay where
    // they were on screen, so the frame seems to open round them. Going full
    // screen keeps the tiles' size (on a tablet the screen would make them a
    // third larger); coming back measures again, and if the size changed
    // (the screen was turned meanwhile), the middle of the old frame stays
    // put instead.
    refitRef.current = (from: DOMRect, keepSize: boolean) => {
      const to = root.getBoundingClientRect();
      const cell = CELL;
      if (!keepSize) measure();
      const k = CELL / cell;
      if (k !== 1) {
        for (const [, el] of active) releaseTile(el);
        active.clear();
      }
      const ax = from.width / 2;
      const ay = from.height / 2;
      const x = (curX + ax) * k - (from.left + ax - to.left);
      const y = (curY + ay) * k - (from.top + ay - to.top);
      lanyards.shift(x - curX, y - curY);
      tgtX = x + (tgtX - curX) * k;
      tgtY = y + (tgtY - curY) * k;
      curX = drawnX = x;
      curY = drawnY = y;
      dirty = false;
      render();
    };

    // ── boot ──────────────────────────────────────────────────────────────
    measure();
    tgtX = curX = INIT_X * zoom;
    tgtY = curY = INIT_Y * zoom;

    return () => {
      gsap.ticker.remove(tick);
      io.disconnect();
      stopWarm?.();
      cancelIdle();
      window.removeEventListener("load", onPageLoad);
      root.removeEventListener("error", onImgError, true);
      root.removeEventListener("load", onImgLoad, true);
      for (const timer of retryTimers) clearTimeout(timer);
      retryTimers.clear();
      folderDemo.destroy();
      logoWink.destroy();
      cameralls.destroy();
      plushStage.destroy();
      paletteDemo.destroy();
      palettes.destroy();
      lanyards.destroy();
      dockDemo.destroy();
      docks.destroy();
      posters.destroy();
      cartDemo.destroy();
      carts.destroy();
      hearts.destroy();
      confettiDemo.destroy();
      confetti.destroy();
      paywallDemo.destroy();
      paywalls.destroy();
      popupDemo.destroy();
      popups.destroy();
      journalDemo.destroy();
      journals.destroy();
      unumDemo.destroy();
      unums.destroy();
      lettersDemo.destroy();
      letters.destroy();
      brandDemo.destroy();
      brands.destroy();
      idts.destroy();
      copassDemo.destroy();
      copasses.destroy();
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("wheel", onPageWheel);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", endDrag);
      root.removeEventListener("pointercancel", endDrag);
      root.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      clearTimeout(rt);
      refitRef.current = null;
      for (const [, el] of active) el.remove();
      active.clear();
      for (const el of free) el.remove();
      free.length = 0;
      for (const el of freeFolders) el.remove();
      freeFolders.length = 0;
      for (const el of freeLogos) el.remove();
      freeLogos.length = 0;
      for (const el of freeCameralls) el.remove();
      freeCameralls.length = 0;
      for (const el of freePlushes) el.remove();
      freePlushes.length = 0;
      for (const el of freePalettes) el.remove();
      freePalettes.length = 0;
      for (const el of freeLanyards) el.remove();
      freeLanyards.length = 0;
      for (const el of freeDocks) el.remove();
      freeDocks.length = 0;
      for (const el of freePosters) el.remove();
      freePosters.length = 0;
      for (const el of freeCarts) el.remove();
      freeCarts.length = 0;
      for (const el of freeHearts) el.remove();
      freeHearts.length = 0;
      for (const el of freeConfetti) el.remove();
      freeConfetti.length = 0;
      for (const el of freePaywalls) el.remove();
      freePaywalls.length = 0;
      for (const el of freePopups) el.remove();
      freePopups.length = 0;
      for (const el of freeJournals) el.remove();
      freeJournals.length = 0;
      for (const el of freeUnums) el.remove();
      freeUnums.length = 0;
      for (const el of freeLetters) el.remove();
      freeLetters.length = 0;
      for (const el of freeBrands) el.remove();
      freeBrands.length = 0;
      for (const el of freeIdts) el.remove();
      freeIdts.length = 0;
      for (const el of freeCopasses) el.remove();
      freeCopasses.length = 0;
    };
  }, []);

  return (
    <>
      <div
        ref={rootRef}
        role="img"
        aria-label="A collage of images that goes on in every direction. Drag or scroll over it to look around."
        // In the page, pan-y, not none: on touch a vertical swipe still
        // scrolls the page, and a drag that starts sideways pans the collage
        // in any direction. Exploring, it covers the screen above the nav,
        // and every swipe pans it.
        className={`collage ${onest.variable} ${paywallArchivo.variable} ${paywallLora.variable} ${paywallInter.variable} ${unumKarla.variable} overflow-hidden bg-(--collage-bg) cursor-grab select-none ${
          exploring ? "fixed inset-0 z-60 touch-none overscroll-none" : `absolute inset-0 touch-pan-y ${className}`
        }`}
      >
        {/* stage: tiles are appended here imperatively */}
        <div ref={stageRef} aria-hidden className="absolute inset-0 z-1 will-change-transform" />
        {/* vignette */}
        <div aria-hidden className="collage-vignette absolute inset-0 z-2 pointer-events-none" />
      </div>
      {/* The site's Liquid Glass (the glass utility), shaped as its other
          buttons. */}
      {!exploring && (
        <button
          ref={exploreRef}
          type="button"
          onClick={openExplore}
          className="glass collage-glass absolute bottom-4 left-1/2 z-3 inline-flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-[40px] h-12 pl-4 pr-5 text-[16px] font-semibold leading-6 tracking-[-0.01em] outline-none transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-neutral-50 [-webkit-tap-highlight-color:transparent]"
        >
          {/* Lucide's maximize-2 */}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 3h6v6" />
            <path d="m21 3-7 7" />
            <path d="m3 21 7-7" />
            <path d="M9 21H3v-6" />
          </svg>
          Explore
        </button>
      )}
      {exploring && (
        <button
          ref={closeRef}
          type="button"
          aria-label="Close"
          onClick={requestClose}
          className={`glass collage-glass fixed top-4 right-4 z-61 flex size-11 cursor-pointer items-center justify-center rounded-full outline-none transition-opacity duration-200 starting:opacity-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-neutral-50 [-webkit-tap-highlight-color:transparent] ${
            closing ? "opacity-0" : ""
          }`}
        >
          {/* The footer's × (see StickerNote), filled with the glass's ink. */}
          <span aria-hidden="true" className="size-6 bg-current [mask:url(/footer/close.svg)_center/contain_no-repeat]" />
        </button>
      )}
    </>
  );
}

// The history entry that explore pushes, so the back gesture closes it.
const EXPLORE_STATE = "playgroundExplore";
const EXPLORE_OPEN_MS = 450;
const EXPLORE_CLOSE_MS = 380;
// A sheet's curve: quick off the mark, long settle.
const EXPLORE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

// The clip that shows only `rect` of a collage covering `frame`, with the
// corners the collage has in the page.
function insetOf(rect: DOMRect, frame: DOMRect, radius: string) {
  const t = Math.max(0, rect.top - frame.top);
  const r = Math.max(0, frame.right - rect.right);
  const b = Math.max(0, frame.bottom - rect.bottom);
  const l = Math.max(0, rect.left - frame.left);
  return `inset(${t}px ${r}px ${b}px ${l}px round ${radius})`;
}

export default InfiniteCollageScroll;
