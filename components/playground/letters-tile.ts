import gsap from "gsap";
import { assetUrl } from "@/components/bar-chart/asset";
import cursorImg from "@/components/bar-chart/icons/cursor.svg";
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
// The words are laid out at the reference's own sizes at a desktop width,
// where its clamps reach their largest (6.5rem type, 7.5rem photos, rem at
// 16px), on a LETTERS_ARTBOARD-wide artboard, and scaled to the tile by
// --lhr-scale. "Joys outside work" is 861px wide there; with one photo open
// it is 919px, and the artboard leaves about 40px each side, the margin the
// reference's 720px artboard left its own word. The photo and letter widths
// are measured on screen and divided by that scale, so the letters move apart
// by artboard px.
//
// Two things differ from the reference, which felt clunky here. An "o" there
// is hovered only over its own letter, 62 × 104 px against a 120 × 150 photo,
// so a pointer on the photo's edges, or above or below the line, shut it. And
// an "o" entered again while its photo was still closing showed none. Here an
// open photo holds while the pointer is over its slot (PHOTO_W × PHOTO_H
// round its letter, the room the letters make for it), and a closing one
// springs back open on the reference's open tween.

export const LETTERS_ARTBOARD = 1000;
export const LETTERS_ASPECT = 400 / 1000;

// The photo's size on the artboard (LettersTile.css), for its slot.
const PHOTO_W = 120;
const PHOTO_H = 150;

// Angelika's photos, cropped to the photo's 4:5 and saved at the reference's
// 480 × 600 (public/playground/letters/). They show in turn, in this order,
// which spreads the places among the portraits and keeps alike shots apart.
// Each copy starts at a random one, so a visitor who opens only a few "o"s
// still sees different photos from one visit to the next.
const PHOTO_SRCS = [
  "beach-tee",
  "surfboard",
  "twirl",
  "coffee",
  "land-cruiser",
  "straw-hat",
  "rock",
  "backpack",
  "mountains",
  "surfer",
  "beach-dance",
].map((name) => `/playground/letters/${name}.webp`);

const firstPhoto = () => Math.floor(Math.random() * PHOTO_SRCS.length);

const WORDS = "Joys outside work";
const LETTERS = [...WORDS].map((char) => ({ char: char === " " ? "\u00a0" : char, isO: char === "o" }));

// The collage's stage is hidden from assistive tech (the collage is one
// image), so the reference's screen-reader line is left out. Its hidden pool
// of the photos stays, so they are loaded before the first hover.
const markup = `
<div class="lhr-board">
  <span class="lhr-letters-container" aria-hidden="true">${LETTERS.map(
    (l) => `<span class="lhr-letter${l.isO ? " lhr-letter--o" : ""}">${l.char}</span>`,
  ).join("")}</span>
  <div class="lhr-pool" aria-hidden="true">${PHOTO_SRCS.map(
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
      gsap.to(closing, {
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
    img.src = PHOTO_SRCS[st.nextPhoto];
    st.nextPhoto = (st.nextPhoto + 1) % PHOTO_SRCS.length;
    letter.appendChild(img);

    // Measured on screen, as in the reference, then taken back to artboard
    // px, the space the letters move in.
    const k = st.board.getBoundingClientRect().width / LETTERS_ARTBOARD || 1;
    const photoWidth = img.getBoundingClientRect().width / k;
    const letterWidth = letter.getBoundingClientRect().width / k;
    st.overflowByLetter[index] = Math.max(0, (photoWidth - letterWidth) / 2);
    st.openOverflow[index] = st.overflowByLetter[index];
    settleLetterPositions(st);

    gsap.set(img, { xPercent: -50, yPercent: -50 });
    gsap.fromTo(
      img,
      {
        scale: reduceMotion ? 1 : 0.55,
        opacity: 0,
        rotate: reduceMotion ? 0 : (Math.random() - 0.5) * 14,
      },
      {
        scale: 1,
        opacity: 1,
        rotate: 0,
        duration: reduceMotion ? 0 : 0.45,
        ease: "back.out(2)",
      },
    );
  };

  const closePhoto = (st: TileState, letter: HTMLSpanElement) => {
    const img = letter.querySelector<HTMLImageElement>(".lhr-popup:not([data-closing])");
    if (!img) return;
    const reduceMotion = reduceMq.matches;

    img.dataset.closing = "";
    gsap.to(img, {
      scale: reduceMotion ? 1 : 0.55,
      opacity: 0,
      duration: reduceMotion ? 0 : 0.3,
      ease: "power2.in",
      overwrite: "auto",
      onComplete: () => img.remove(),
    });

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
    const popups = [...st.container.querySelectorAll<HTMLImageElement>(".lhr-popup")];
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
