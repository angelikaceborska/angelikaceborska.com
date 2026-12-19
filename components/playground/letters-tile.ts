import gsap from "gsap";
import { assetUrl } from "@/components/bar-chart/asset";
import cursorImg from "@/components/bar-chart/icons/cursor.svg";
import { asset } from "./assets";
import "./LettersTile.css";

// The letter reveal tile in the Playground collage: the words "Joys outside
// work" set large (the reference's were "Hover on o's"). A pointer on any "o"
// pops a photo up out of it (the letter goes clear underneath) as the letters
// around it slide apart to make room, and close up again when the pointer
// leaves. The collage creates and recycles tiles imperatively, so this builds
// plain DOM, like cart-tile.ts. It plays a looping demo (letters-demo.ts), in
// which the hero's arrow hovers the "o"s in turn.
//
// The motion is the reference's (a "letter hover reveal" gem), with every
// value as it was: settleLetterPositions, openPhoto and closePhoto are its
// GSAP tweens, eases and durations, and the photos take turns in order.
//
// The tile is Angelika's Figma frame "Joys outside work" (948:2184): the
// words in the middle, and two doodles in opposite corners, top right and
// bottom left, that pop up with each photo and go with it, as "one for me"
// and "one for you" go with the coffee. The words are set at the reference's
// own sizes at a desktop width, where its clamps reach their largest (6.5rem
// type, 7.5rem photos, rem at 16px), and the frame is scaled to them:
// LETTERS_ARTBOARD is the frame's 1920 × 1131 at 865/1176, the words' width
// here over theirs in Figma. It is scaled to the tile by --lhr-scale. The
// photo and letter widths are measured on screen and divided by that scale,
// so the letters move apart by artboard px.
//
// Two things differ from the reference, which felt clunky here. An "o" there
// is hovered only over its own letter, 62 × 104 px against a 120 × 150 photo,
// so a pointer on the photo's edges, or above or below the line, shut it. And
// an "o" entered again while its photo was still closing showed none. Here an
// open photo holds while the pointer is over its slot (PHOTO_W × PHOTO_H
// round its letter, the room the letters make for it), and a closing one
// springs back open on the reference's open tween.

export const LETTERS_ARTBOARD = 1412;
export const LETTERS_ASPECT = 832 / 1412;

// The photo's size on the artboard (LettersTile.css), for its slot.
const PHOTO_W = 120;
const PHOTO_H = 150;

// Angelika's photos, cropped to the photo's 4:5 and saved at the reference's
// 480 × 600 (public/playground/letters/), each with its two doodles, top
// right and bottom left. They show in turn, in this order, which spreads the
// places among the portraits and keeps alike shots apart. Each copy starts at
// a random one, so a visitor who opens only a few "o"s still sees different
// photos from one visit to the next.
const PHOTOS = [
  { photo: "beach-tee", doodles: ["seashell", "palm-tree"] },
  { photo: "surfboard", doodles: ["surfboard", "seagull"] },
  { photo: "twirl", doodles: ["dance", "swirl"] },
  { photo: "coffee", doodles: ["coffee-for-me", "coffee-for-you"] },
  { photo: "land-cruiser", doodles: ["road-trip", "map"] },
  { photo: "straw-hat", doodles: ["sun-hat", "sunglasses"] },
  { photo: "rock", doodles: ["sunset", "sailboat"] },
  { photo: "backpack", doodles: ["backpack", "boots"] },
  { photo: "mountains", doodles: ["mountain", "compass"] },
  { photo: "surfer", doodles: ["wave", "fish"] },
  { photo: "beach-dance", doodles: ["jump", "footprints"] },
] as const;
const photoSrc = (i: number) => asset(`/playground/letters/${PHOTOS[i].photo}.webp`);

const firstPhoto = () => Math.floor(Math.random() * PHOTOS.length);

// The doodles (public/playground/letters/doodles/), black ink on transparent,
// each with its caption, at their size in px. They were drawn with Flora in
// the style of the two in the Figma frame, the coffee cups after those two.
// They are masks filled with the words' colour, so they follow the theme.
// One scale for all, so their lines and captions match.
type DoodleName = (typeof PHOTOS)[number]["doodles"][number];
const DOODLES: Record<DoodleName, { w: number; h: number }> = {
  seashell: { w: 258, h: 214 },
  "palm-tree": { w: 267, h: 387 },
  surfboard: { w: 270, h: 257 },
  seagull: { w: 273, h: 291 },
  dance: { w: 309, h: 244 },
  swirl: { w: 294, h: 307 },
  "coffee-for-me": { w: 324, h: 320 },
  "coffee-for-you": { w: 259, h: 326 },
  "road-trip": { w: 311, h: 214 },
  map: { w: 316, h: 315 },
  "sun-hat": { w: 264, h: 201 },
  sunglasses: { w: 312, h: 229 },
  sunset: { w: 312, h: 267 },
  sailboat: { w: 280, h: 322 },
  backpack: { w: 323, h: 237 },
  boots: { w: 332, h: 281 },
  mountain: { w: 302, h: 238 },
  compass: { w: 212, h: 319 },
  wave: { w: 342, h: 251 },
  fish: { w: 277, h: 223 },
  jump: { w: 328, h: 268 },
  footprints: { w: 267, h: 318 },
};
const DOODLE_SCALE = 0.7;
const doodleSrc = (name: string) => asset(`/playground/letters/doodles/${name}.webp`);
// Where the Figma frame's doodles are centred, on the artboard: top right and
// bottom left, which is 12px lower, so the tallest (the palm tree) clears
// the photo on "Joys".
const DOODLE_SLOTS = [
  { x: 1196, y: 227 },
  { x: 218, y: 632 },
];
// When the last photo's doodles are still closing in the corners, the next
// ones wait this long, so the two pairs don't pile up.
const DOODLE_WAIT = 0.15;

const WORDS = "Joys outside work";
const LETTERS = [...WORDS].map((char) => ({ char: char === " " ? "\u00a0" : char, isO: char === "o" }));

// The collage's stage is hidden from assistive tech (the collage is one
// image), so the reference's screen-reader line is left out. Its hidden pool
// of the photos stays, so they are loaded before the first hover, and the
// doodles join it.
const markup = `
<div class="lhr-board">
  <span class="lhr-letters-container" aria-hidden="true">${LETTERS.map(
    (l) => `<span class="lhr-letter${l.isO ? " lhr-letter--o" : ""}">${l.char}</span>`,
  ).join("")}</span>
  <div class="lhr-pool" aria-hidden="true">${[...PHOTOS.map((_, i) => photoSrc(i)), ...Object.keys(DOODLES).map(doodleSrc)].map(
    (src) => `<img src="${src}" alt="" decoding="async">`,
  ).join("")}</div>
  <img class="lhr-cursor" src="${assetUrl(cursorImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --lhr-scale.
export function createLettersTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-letters";
  el.dataset.kind = "letters";
  el.innerHTML = markup;
  return el;
}

type Point = { x: number; y: number };

export interface LettersTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  // The demo's pointer (letters-demo.ts), in artboard px, or null once it has
  // gone. It hovers the "o"s as a visitor's mouse does.
  demo(tile: HTMLElement, at: Point | null): void;
}

interface TileState {
  board: HTMLElement;
  container: HTMLElement;
  letters: HTMLSpanElement[];
  os: HTMLSpanElement[];
  overflowByLetter: number[];
  // Each "o"'s overflow while its photo is open, kept for a reopen.
  openOverflow: number[];
  nextPhoto: number;
  // The "o" under the pointer, and where the pointer last was: a visitor's in
  // client px, or the demo's in artboard px (which moves with the tile).
  hovered: HTMLSpanElement | null;
  pointerX: number;
  pointerY: number;
  demo: Point | null;
  frame: number;
  off: () => void;
}

// Each copy keeps its own turn through the photos. One that goes back to the
// pool drops its photos and comes back with the word closed up, on a new
// random photo.
export function createLettersTiles(): LettersTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();

  // ─── Motion: the reference's, verbatim ────────────────────────────────────
  const settleLetterPositions = (st: TileState) => {
    const reduceMotion = reduceMq.matches;
    const { letters, overflowByLetter } = st;
    let runningLeft = 0;
    const targets = overflowByLetter.map((overflow, i) => {
      const runningRight = overflowByLetter.slice(i + 1).reduce((sum, v) => sum + v, 0);
      const x = runningLeft - runningRight;
      runningLeft += overflow;
      return x;
    });

    gsap.to(letters, {
      x: (i: number) => targets[i],
      duration: reduceMotion ? 0 : 0.4,
      ease: "back.out(3)",
      overwrite: "auto",
    });
  };

  // The doodle `name` for the photo opening on the "o" at `index`, in corner
  // `slot` of the board.
  const makeDoodle = (index: number, name: DoodleName, slot: number) => {
    const el = document.createElement("span");
    el.className = "lhr-doodle";
    el.dataset.o = String(index);
    const w = DOODLES[name].w * DOODLE_SCALE;
    const h = DOODLES[name].h * DOODLE_SCALE;
    const { x, y } = DOODLE_SLOTS[slot];
    el.style.left = `${x - w / 2}px`;
    el.style.top = `${y - h / 2}px`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.maskImage = el.style.webkitMaskImage = `url(${doodleSrc(name)})`;
    return el;
  };
  const doodlesOf = (st: TileState, index: number, closing: boolean) => [
    ...st.board.querySelectorAll<HTMLElement>(
      `.lhr-doodle[data-o="${index}"]${closing ? "[data-closing]" : ":not([data-closing])"}`,
    ),
  ];

  const openPhoto = (st: TileState, letter: HTMLSpanElement) => {
    const index = st.letters.indexOf(letter);
    const reduceMotion = reduceMq.matches;

    // A photo still closing springs back open from where it got to, on the
    // open's tween, and the letters make room for it again.
    const closing = letter.querySelector<HTMLImageElement>(".lhr-popup[data-closing]");
    if (closing) {
      delete closing.dataset.closing;
      gsap.killTweensOf(closing);
      st.overflowByLetter[index] = st.openOverflow[index];
      settleLetterPositions(st);
      const doodles = doodlesOf(st, index, true);
      for (const d of doodles) delete d.dataset.closing;
      gsap.killTweensOf(doodles);
      gsap.to([closing, ...doodles], {
        scale: 1,
        opacity: 1,
        rotate: 0,
        duration: reduceMotion ? 0 : 0.45,
        ease: "back.out(2)",
      });
      return;
    }

    if (letter.querySelector(".lhr-popup")) return;

    const img = document.createElement("img");
    img.className = "lhr-popup";
    img.alt = "";
    img.src = photoSrc(st.nextPhoto);
    const doodles = PHOTOS[st.nextPhoto].doodles.map((name, slot) => makeDoodle(index, name, slot));
    const wait = st.board.querySelector(".lhr-doodle[data-closing]") ? DOODLE_WAIT : 0;
    st.nextPhoto = (st.nextPhoto + 1) % PHOTOS.length;
    letter.appendChild(img);
    st.board.append(...doodles);

    // Measured on screen, as in the reference, then taken back to artboard
    // px, the space the letters move in.
    const k = st.board.getBoundingClientRect().width / LETTERS_ARTBOARD || 1;
    const photoWidth = img.getBoundingClientRect().width / k;
    const letterWidth = letter.getBoundingClientRect().width / k;
    st.overflowByLetter[index] = Math.max(0, (photoWidth - letterWidth) / 2);
    st.openOverflow[index] = st.overflowByLetter[index];
    settleLetterPositions(st);

    gsap.set(img, { xPercent: -50, yPercent: -50 });
    const from = {
      scale: reduceMotion ? 1 : 0.55,
      opacity: 0,
      rotate: reduceMotion ? 0 : (Math.random() - 0.5) * 14,
    };
    const to = { scale: 1, opacity: 1, rotate: 0, duration: reduceMotion ? 0 : 0.45, ease: "back.out(2)" };
    gsap.fromTo(img, from, to);
    // The doodles pop up with the photo, on the same tween, each with a turn
    // of its own.
    for (const d of doodles) {
      gsap.fromTo(
        d,
        { ...from, rotate: reduceMotion ? 0 : (Math.random() - 0.5) * 14 },
        { ...to, delay: reduceMotion ? 0 : wait },
      );
    }
  };

  const closePhoto = (st: TileState, letter: HTMLSpanElement) => {
    const img = letter.querySelector<HTMLImageElement>(".lhr-popup:not([data-closing])");
    if (!img) return;
    const reduceMotion = reduceMq.matches;

    img.dataset.closing = "";
    const doodles = doodlesOf(st, st.letters.indexOf(letter), false);
    for (const d of doodles) d.dataset.closing = "";
    for (const el of [img, ...doodles]) {
      gsap.to(el, {
        scale: reduceMotion ? 1 : 0.55,
        opacity: 0,
        duration: reduceMotion ? 0 : 0.3,
        ease: "power2.in",
        overwrite: "auto",
        onComplete: () => el.remove(),
      });
    }

    st.overflowByLetter[st.letters.indexOf(letter)] = 0;
    settleLetterPositions(st);
  };

  // ─── Hover ─────────────────────────────────────────────────────────────────
  // The reference opens on pointerenter and closes on pointerleave of the
  // letter. Here the "o" under the pointer is worked out from pointer
  // movement over the whole tile, as elsewhere in the collage (Safari replays
  // a stale enter when a tab comes back). A pointer opens an "o" over its
  // letter, and the photo then holds while the pointer is over its slot.
  // While a photo is open, each frame checks the pointer is still there,
  // because the collage can carry the word out from under a still mouse with
  // no pointerleave. A touch just pans: there is no hover to follow.

  // The pointer in artboard px.
  const local = (st: TileState, clientX: number, clientY: number) => {
    const r = st.board.getBoundingClientRect();
    const k = r.width / LETTERS_ARTBOARD || 1;
    return { x: (clientX - r.left) / k, y: (clientY - r.top) / k };
  };

  // The "o" at a point on the artboard. Letter boxes are where the letters
  // are drawn now, mid-slide or not; a slot is round its letter's place in
  // the word, where an open "o" stays.
  const oAt = (st: TileState, x: number, y: number): HTMLSpanElement | null => {
    const ox = st.container.offsetLeft;
    const oy = st.container.offsetTop;
    const h = st.hovered;
    if (h) {
      const cx = ox + h.offsetLeft + h.offsetWidth / 2;
      const cy = oy + h.offsetTop + h.offsetHeight / 2;
      if (Math.abs(x - cx) <= PHOTO_W / 2 && Math.abs(y - cy) <= PHOTO_H / 2) return h;
    }
    for (const o of st.os) {
      const left = ox + o.offsetLeft + Number(gsap.getProperty(o, "x"));
      const top = oy + o.offsetTop;
      if (x >= left && x < left + o.offsetWidth && y >= top && y < top + o.offsetHeight) return o;
    }
    return null;
  };

  const hover = (st: TileState, letter: HTMLSpanElement | null) => {
    if (letter === st.hovered) return;
    if (st.hovered) closePhoto(st, st.hovered);
    st.hovered = letter;
    if (letter) {
      openPhoto(st, letter);
      if (!st.frame) st.frame = requestAnimationFrame(() => watch(st));
    }
  };

  // Only closes: an "o" carried under a still mouse waits for it to move.
  const watch = (st: TileState) => {
    st.frame = 0;
    if (!st.hovered) return;
    const p = st.demo ?? local(st, st.pointerX, st.pointerY);
    if (oAt(st, p.x, p.y) !== st.hovered) {
      hover(st, null);
      return;
    }
    st.frame = requestAnimationFrame(() => watch(st));
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    st.off();
    cancelAnimationFrame(st.frame);
    st.frame = 0;
    st.hovered = null;
    const popups = [...st.board.querySelectorAll<HTMLElement>(".lhr-popup, .lhr-doodle")];
    gsap.killTweensOf([...st.letters, ...popups]);
    for (const img of popups) img.remove();
    gsap.set(st.letters, { clearProps: "transform" });
    st.overflowByLetter.fill(0);
    st.openOverflow.fill(0);
    st.nextPhoto = firstPhoto();
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const container = tile.querySelector<HTMLElement>(".lhr-letters-container")!;
      const board = tile.querySelector<HTMLElement>(".lhr-board")!;
      const st: TileState = {
        board,
        container,
        letters: [...container.querySelectorAll<HTMLSpanElement>(".lhr-letter")],
        os: [...container.querySelectorAll<HTMLSpanElement>(".lhr-letter--o")],
        overflowByLetter: new Array(LETTERS.length).fill(0),
        openOverflow: new Array(LETTERS.length).fill(0),
        nextPhoto: firstPhoto(),
        hovered: null,
        pointerX: 0,
        pointerY: 0,
        demo: null,
        frame: 0,
        off: () => {},
      };
      // A visitor's mouse takes over from the demo at once (and the demo then
      // stops, demo-loop.ts): this runs first, on the board inside the tile.
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        st.demo = null;
        st.pointerX = e.clientX;
        st.pointerY = e.clientY;
        const p = local(st, e.clientX, e.clientY);
        hover(st, oAt(st, p.x, p.y));
      };
      const onLeave = (e: PointerEvent) => {
        if (e.pointerType !== "touch") hover(st, null);
      };
      board.addEventListener("pointermove", onMove);
      board.addEventListener("pointerleave", onLeave);
      st.off = () => {
        board.removeEventListener("pointermove", onMove);
        board.removeEventListener("pointerleave", onLeave);
      };
      tiles.set(tile, st);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
    },
    demo(tile, at) {
      const st = tiles.get(tile);
      if (!st) return;
      if (at === null) {
        if (st.demo === null) return;
        st.demo = null;
        hover(st, null);
        return;
      }
      st.demo = { x: at.x, y: at.y };
      hover(st, oAt(st, at.x, at.y));
    },
  };
}
