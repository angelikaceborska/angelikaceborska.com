"use client";

import { useEffect, useRef } from "react";
import { Archivo, Inter, Karla, Lora, Onest } from "next/font/google";
import gsap from "gsap";
import { paletteImages, playgroundImages, playgroundTiles as TILES } from "./playground-data";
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
import "./InfiniteCollageScroll.css";

// The biobar.ai card is set in Onest, as on biobar.ai. Scoped to the collage
// through a CSS variable (read in LanyardTile.css), and not preloaded: the
// browser fetches it when a card first shows.
const onest = Onest({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-onest",
  preload: false,
});

// The paywall is set in Figma's fonts: Archivo Bold and Lora Italic for its
// headline and Inter for the rest. Scoped the same way (read in
// PaywallTile.css), and not preloaded either. The journal, from the same
// app, uses them too, with Archivo Regular and Medium and Lora Regular as
// well (JournalTile.css).
const paywallArchivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-pw-archivo",
  preload: false,
});
const paywallLora = Lora({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-pw-lora",
  preload: false,
});
const paywallInter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-pw-inter",
  preload: false,
});

// The UNUM desktop is set in Karla, as in Figma (UnumTile.css). Scoped the
// same way, and not preloaded either.
const unumKarla = Karla({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-un-karla",
  preload: false,
});

// ─── motion: verbatim from the reference, don't retune ───────────────────────
const EASE_FACTOR = 0.09; // lerp factor per frame
const FLING_MULT = 14; // inertia multiplier on drag release
const CELL_RATIO = 2.1; // world-cell pitch ÷ base tile width
const BASE_MIN = 150; // minimum base tile width (px)
const BASE_MAX = 260; // maximum base tile width (px)
const BASE_VP_RATIO = 0.24; // base = min(vw,vh) × this
const INIT_X = 2444; // opening pan X (fills frame evenly)
const INIT_Y = 47; // opening pan Y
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
// The letter reveal tile is as wide as the dock, so its word is large enough
// to point at one "o" at a time.
const LETTERS_WIDTH = 1.65;

// ─── layout: tiles never overlap ─────────────────────────────────────────────
// The reference scatters each tile about its cell's middle by up to JITTER of
// the cell, whatever its size, so big tiles ran over their neighbours. Here
// every tile stays GAP_RATIO of the base width inside its own cell (half the
// gap on each side), so no two tiles come closer than that: big tiles stray
// less, and small ones as far as in the reference. A tile too tall for one
// cell (the paywall, the journal) takes the cell below as well.
const JITTER = 0.3; // the reference's: ±0.3 of the cell from its middle
const GAP_RATIO = 0.12; // the least space between two tiles, × the base width

// Wheel events closer together than this belong to one gesture. A gesture
// stays with whatever it started on, like a nested scroller: a page scroll
// that carries the collage under the cursor keeps scrolling the page.
const WHEEL_GESTURE_GAP_MS = 200;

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

// What a cell picks, before it is placed.
function pick(ci: number, cj: number, base: number) {
  const N = TILES.length;
  const seed = hash2(ci, cj);
  const r = (salt: number) => hash2(seed, salt);
  if (r(0) % 100 < 6) return null;
  const tile = r(5) % N;
  const kind = TILES[tile].kind;
  const wMul =
    kind === "folder"
      ? FOLDER_WIDTH
      : kind === "logo"
        ? LOGO_WIDTH
        : kind === "camerall"
          ? CAMERALL_WIDTH
          : kind === "plush"
            ? PLUSH_WIDTH
            : kind === "palette"
              ? PALETTE_WIDTH
              : kind === "lanyard"
                ? LANYARD_WIDTH
                : kind === "dock"
                  ? DOCK_WIDTH
                  : kind === "poster"
                    ? POSTER_WIDTH
                    : kind === "cart"
                      ? CART_WIDTH
                      : kind === "heart"
                        ? HEART_WIDTH
                        : kind === "confetti"
                          ? CONFETTI_WIDTH
                          : kind === "paywall"
                            ? PAYWALL_WIDTH
                            : kind === "popup"
                              ? POPUP_WIDTH
                              : kind === "journal"
                                ? JOURNAL_WIDTH
                                : kind === "unum"
                                  ? UNUM_WIDTH
                                  : kind === "letters"
                                    ? LETTERS_WIDTH
                                    : WIDTHS[r(1) % WIDTHS.length];
  const w = Math.round(base * wMul);
  const h =
    kind === "image"
      ? Math.round(w * ASPECTS[r(2) % ASPECTS.length])
      : kind === "palette"
        ? Math.round(w * PALETTE_ASPECT)
        : kind === "lanyard"
          ? Math.round(w * LANYARD_ASPECT)
          : kind === "dock"
            ? Math.round(w * DOCK_ASPECT)
            : kind === "poster"
              ? Math.round(w * POSTER_ASPECT)
              : kind === "cart"
                ? Math.round(w * CART_ASPECT)
                : kind === "heart"
                  ? Math.round(w * HEART_ASPECT)
                  : kind === "confetti"
                    ? Math.round(w * CONFETTI_ASPECT)
                    : kind === "paywall"
                      ? Math.round(w * PAYWALL_ASPECT)
                      : kind === "popup"
                        ? Math.round(w * POPUP_ASPECT)
                        : kind === "journal"
                          ? Math.round(w * JOURNAL_ASPECT)
                          : kind === "unum"
                            ? Math.round(w * UNUM_ASPECT)
                            : kind === "letters"
                              ? Math.round(w * LETTERS_ASPECT)
                              : w;
  const jx = (r(3) % 1000) / 1000 - 0.5;
  const jy = (r(4) % 1000) / 1000 - 0.5;
  return { w, h, tile, lg: wMul >= 1.3, variant: r(6), jx, jy };
}

// Whether a cell's tile is too tall for it, so it takes the cell below too.
function tall(ci: number, cj: number, base: number, CELL: number, GAP: number) {
  const p = pick(ci, cj, base);
  return !!p && p.h > CELL - GAP;
}

// Whether a cell holds a tall tile that shows, and so covers the cell below.
// Down a column, a tall tile shows unless the one above it covers its cell:
// in a run of tall picks, the first shows, the second is covered, and so on.
function covers(ci: number, cj: number, base: number, CELL: number, GAP: number) {
  let k = 0;
  while (k < 64 && tall(ci, cj - k, base, CELL, GAP)) k++;
  return k % 2 === 1;
}

function itemFor(ci: number, cj: number, base: number, CELL: number, GAP: number): TileItem | null {
  if (covers(ci, cj - 1, base, CELL, GAP)) return null;
  const p = pick(ci, cj, base);
  if (!p) return null;
  // The rows it takes, and how far it can stray in them, keeping half the
  // gap inside its cells. No tile is wider than a cell.
  const rows = p.h > CELL - GAP ? 2 : 1;
  const sx = Math.min(JITTER * CELL, Math.max(0, (CELL - GAP - p.w) / 2));
  const sy = Math.min(JITTER * CELL, Math.max(0, (rows * CELL - GAP - p.h) / 2));
  const cx = (ci + 0.5) * CELL + p.jx * 2 * sx;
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

    function measure() {
      const vw = root!.clientWidth;
      const vh = root!.clientHeight;
      base = Math.round(Math.max(BASE_MIN, Math.min(BASE_MAX, Math.min(vw, vh) * BASE_VP_RATIO)));
      CELL = Math.round(base * CELL_RATIO);
      GAP = Math.round(base * GAP_RATIO);
    }

    // ── virtualized tile pool ──────────────────────────────────────────────
    // Photos, folders, logos, Camerall icons, plushes, palettes, lanyards,
    // docks, posters, carts, hearts, confetti, paywalls, pop-ups, journals,
    // UNUM desktops and letter reveals are pooled apart, since their insides
    // differ.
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
    // pointer as the letters around it move apart (letters-tile.ts).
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

    function acquire(item: TileItem): HTMLDivElement {
      const tile = TILES[item.tile];
      if (tile.kind === "letters") {
        let el = freeLetters.pop();
        if (!el) {
          el = createLettersTile();
          stage!.appendChild(el);
        }
        el.style.cssText = `width:${item.w}px;height:${item.h}px;--lhr-scale:${item.w / LETTERS_ARTBOARD}`;
        el.toggleAttribute("data-lg", item.lg);
        letters.attach(el);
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
        letters.detach(el);
        freeLetters.push(el);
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

    // The ticker only runs while the collage is near the screen, and the
    // photos and the pop-up's badge renderer are fetched on that first
    // approach rather than at page load.
    const preloads: HTMLImageElement[] = [];
    let running = false;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry.isIntersecting && !running) {
          if (preloads.length === 0) {
            popups.preload();
            for (const src of playgroundImages) {
              const img = new Image();
              img.src = src;
              preloads.push(img);
            }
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
      if (wheelOwner !== "collage" || e.ctrlKey) return;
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

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      // A press on a folder's colour dot, a palette's refresh button, a dock
      // icon, a cart's buttons, the Celebrate button, a pop-up's buttons or
      // an UNUM desktop's plus and menu cards is a click, not a drag:
      // capturing the pointer here would send the click to the root instead.
      if (
        isFolderControl(e.target) ||
        isPaletteControl(e.target) ||
        isDockControl(e.target) ||
        isCartControl(e.target) ||
        isConfettiControl(e.target) ||
        isPopupControl(e.target) ||
        isUnumControl(e.target)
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

    // ── folder colour dots, palette refresh buttons ──────────────────────
    const onClick = (e: MouseEvent) => {
      pickFolderColor(root, e.target);
      palettes.regenerate(e.target);
    };
    root.addEventListener("click", onClick);

    // ── resize ────────────────────────────────────────────────────────────
    let rt: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        for (const [, el] of active) releaseTile(el);
        active.clear();
        measure();
        dirty = true;
      }, 150);
    };
    window.addEventListener("resize", onResize);

    // ── boot ──────────────────────────────────────────────────────────────
    measure();

    return () => {
      gsap.ticker.remove(tick);
      io.disconnect();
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
      letters.destroy();
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("wheel", onPageWheel);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", endDrag);
      root.removeEventListener("pointercancel", endDrag);
      root.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      clearTimeout(rt);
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
    };
  }, []);

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label="A collage of images that goes on in every direction. Drag or scroll over it to look around."
      // pan-y, not none: on touch a vertical swipe still scrolls the page,
      // and a drag that starts sideways pans the collage in any direction.
      className={`collage ${onest.variable} ${paywallArchivo.variable} ${paywallLora.variable} ${paywallInter.variable} ${unumKarla.variable} absolute inset-0 overflow-hidden bg-(--collage-bg) cursor-grab select-none touch-pan-y ${className}`}
    >
      {/* stage: tiles are appended here imperatively */}
      <div ref={stageRef} aria-hidden className="absolute inset-0 z-1 will-change-transform" />
      {/* vignette */}
      <div aria-hidden className="collage-vignette absolute inset-0 z-2 pointer-events-none" />
    </div>
  );
}

export default InfiniteCollageScroll;
