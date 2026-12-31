import { assetUrl } from "@/components/bar-chart/asset";
import cursorImg from "@/components/bar-chart/icons/cursor.svg";
import { asset } from "./assets";
import {
  CARD_Y,
  CLEAR_MS,
  DEAL_MS,
  FILE_MS,
  type Track,
  clearTracks,
  dealTracks,
  filingTracks,
} from "./copass/filing";
import { BAND, SIGNATURE_BANDS, SIGNATURE_INK, signatureAt } from "./copass/signature";
import type { Point } from "./demo-loop";
import "./CopassTile.css";

// The Copass ID tile in the Playground collage: the end of its sign-up, where
// you sign your new card and it goes into your wallet. From the Figma section
// "Day 0" (file "Copass ID", 128:222), frames 142:491 on. The collage creates
// and recycles tiles imperatively, so this builds plain DOM, like
// folder-tile.ts.
//
// It is the middle 640 of Figma's 1376 × 836 window, at Figma's sizes, scaled
// to the tile by --cp-scale; only the logo, in the window's top-left corner,
// is moved in to stay in sight. The steps are Figma's frames:
//   create  142:491   the new card, unsigned, with the "email verified" toast
//   sign    142:1372  "Please sign", and the eraser
//   signed  457:3230  "Done"
//   ready   457:3352  the arrow lights up
//   wallet  148:1658  the card in the wallet, "Your passes live here"
// From ready to wallet plays the filing (copass/filing.ts). There are no dark
// frames, so the tile is the same in dark mode.
//
// The lettering is Figma's outlines (one SVG a label, in
// public/playground/copass/): it is set in General Sans, whose licence doesn't
// allow the font files in a public repository. The pocket is frosted in Figma,
// a background blur; here a blurred copy of the card (scripts/copass-images.py)
// slides behind the pocket's fill in step with the card. The card's back,
// which shows for a moment as it turns, isn't in Figma: it is the front's
// plate and flower with the mark in the middle.
//
// A visitor can sign the card themselves, with a mouse or a finger, and file
// it. The eraser clears it. "New pass" and "Explore the dashboard first"
// start over with a new card. With reduced motion every step shows at once.

export const COPASS_ARTBOARD = 640;
export const COPASS_ASPECT = 836 / 640;

// Where things are, in artboard px, for the demo's cursor.
const PAD = { x: 296, y: CARD_Y + 166, w: 220, h: 68 }; // where the card takes a signature
const INK = { x: 304, y: CARD_Y + 185 }; // Figma's signature's box
export const COPASS_BUTTONS = {
  signature: { x: 407, y: 688, w: 143, h: 56 },
  done: { x: 90, y: 688, w: 460, h: 56 },
  next: { x: 90, y: 760, w: 460, h: 56 },
};
export const onPad = (at: Point) => at.x >= PAD.x && at.x <= PAD.x + PAD.w && at.y >= PAD.y && at.y <= PAD.y + PAD.h;
// The pen at p (0…1) of writing Figma's signature.
export const penAt = (p: number): Point & { lift: number } => {
  const { x, y, lift } = signatureAt(p);
  return { x: INK.x + x, y: INK.y + y, lift };
};

const img = (name: string, cls: string) =>
  `<img class="${cls}" src="${asset(`/playground/copass/${name}`)}" alt="" decoding="async" draggable="false">`;
const icon = (cls: string, size: number, d: string) =>
  `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const button = (cls: string, label: string, inside: string) =>
  `<button type="button" tabindex="-1" class="cp-btn ${cls}" aria-label="${label}">${inside}</button>`;

const ARROW = "M5 12H19M12 19L19 12L12 5";
const CHEVRON = "M6 9L12 15L18 9";
const ERASER =
  "M21 21H8C7.7363 21.0006 7.47508 20.949 7.23138 20.8483C6.98768 20.7476 6.7663 20.5996 6.58 20.413L2.586 16.414C2.21106 16.0389 2.00043 15.5303 2.00043 15C2.00043 14.4697 2.21106 13.9611 2.586 13.586L12.586 3.586C12.7717 3.4002 12.9922 3.25281 13.2349 3.15225C13.4776 3.05169 13.7378 2.99993 14.0005 2.99993C14.2632 2.99993 14.5233 3.05169 14.7661 3.15225C15.0088 3.25281 15.2293 3.4002 15.415 3.586L21.414 9.586C21.7889 9.96106 21.9996 10.4697 21.9996 11C21.9996 11.5303 21.7889 12.0389 21.414 12.414L12.834 21M5.082 11.09L13.91 19.918";
// The pen a card is signed with, in the arrow cursor's black and white. Not in
// Figma. Its tip is at (2, 38).
const PEN = `<svg class="cp-pen" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><path d="M2 38L6.8 27.2L29.9 4.1A4.2 4.2 0 0 1 35.9 10.1L12.8 33.2Z" fill="#000" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"/><path d="M6.8 27.2L12.8 33.2M4.2 35.8L8.6 31.4" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></svg>`;

const PLATE = `<div class="cp-plate"></div>${img("flower.webp", "cp-flower")}`;

// Each copy's mask needs an id of its own: url(#id) finds the first in the
// document.
let copies = 0;

const markup = (id: string) => `
<div class="cp" data-step="create">
  ${img("backdrop.webp", "cp-backdrop")}
  ${img("brand.svg", "cp-brand")}
  <div class="cp-toast"><i></i>${img("toast.svg", "")}</div>
  ${img("heading.svg", "cp-heading")}
  ${img("note.svg", "cp-note")}
  <div class="cp-wallet"></div>
  ${icon("cp-chevron", 24, CHEVRON)}
  <div class="cp-card">
    <div class="cp-face cp-rear">${PLATE}${img("mark.svg", "cp-mark")}</div>
    <div class="cp-face cp-front">
      ${PLATE}
      ${img("photo.webp", "cp-photo")}
      ${img("card.svg", "cp-lettering")}
      <svg class="cp-ink" width="140" height="38" viewBox="0 0 140 38" fill="none" aria-hidden="true">
        <mask id="${id}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="144" height="42">
          <g stroke="#fff" stroke-width="${BAND}" stroke-linecap="round" stroke-linejoin="round">
            ${SIGNATURE_BANDS.map((d) => `<path class="cp-band" d="${d}" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1.1"/>`).join("")}
          </g>
        </mask>
        <g class="cp-written" mask="url(#${id})"><path d="${SIGNATURE_INK}" fill="#000"/></g>
        <path class="cp-own" d=""/>
      </svg>
      <div class="cp-sheen"></div>
    </div>
    <div class="cp-pad"></div>
  </div>
  <div class="cp-pocket">
    ${img("frost.webp", "cp-frost")}
    <div class="cp-veil"></div>
    <div class="cp-gleam"></div>
    ${img("wallet.svg", "cp-label")}
    ${button("cp-new-pass", "New pass", img("new-pass.svg", ""))}
  </div>
  ${button("cp-eraser", "Clear the signature", icon("", 24, ERASER))}
  <div class="cp-secondary">
    ${button("cp-third", "Avatar", img("avatar.svg", ""))}
    ${button("cp-third", "Name", img("name.svg", ""))}
    ${button("cp-third cp-sign", "Signature", img("signature.svg", ""))}
    ${button("cp-wide", "Done", img("please-sign.svg", "cp-please") + img("done.svg", "cp-done"))}
  </div>
  <div class="cp-primary">${button("cp-next", "Continue", icon("", 24, ARROW))}</div>
  ${button("cp-explore", "Explore the dashboard first", img("explore.svg", ""))}
  ${PEN}
  <img class="cp-cursor" src="${assetUrl(cursorImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --cp-scale.
export function createCopassTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-copass";
  el.dataset.kind = "copass";
  el.innerHTML = markup(`cp-ink-${++copies}`);
  return el;
}

// True when a pointer lands on a button, or on the card where it is being
// signed, which the collage must not turn into a drag (its pointer capture
// would swallow the click or the stroke). Buttons that aren't showing take no
// pointer.
export function isCopassControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(".cp-btn, .cp-pad") !== null;
}

export type CopassStep = "create" | "sign" | "signed" | "ready" | "wallet";

export interface CopassTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  step(tile: HTMLElement): CopassStep;
  // How much of Figma's signature is on the card, 0…1.
  written(tile: HTMLElement): number;
  // Writes that much of it; at 1 the card is signed.
  write(tile: HTMLElement, p: number): void;
  // Shows the pen with its tip there, or puts it away.
  pen(tile: HTMLElement, at: (Point & { lift?: number }) | null): void;
  // Takes a new card, once the wallet has the last one.
  restart(tile: HTMLElement): void;
  // Shows on `tile` what `other` shows.
  match(tile: HTMLElement, other: HTMLElement): void;
}

const WIPE_MS = 200; // the eraser's stroke
const SIGNED_LENGTH = 14; // how much a visitor has to draw for it to count
const PEN_TIP: Point = { x: 2, y: 38 };

interface TileState {
  root: HTMLElement;
  parts: Record<string, HTMLElement[]>;
  bands: SVGPathElement[];
  writtenInk: SVGGElement;
  maskUrl: string;
  ink: SVGSVGElement;
  own: SVGPathElement;
  penEl: SVGSVGElement;
  step: CopassStep;
  written: number;
  strokes: string[]; // the visitor's own, as path data
  length: number; // and how long they are together
  busy: boolean; // filing the card, or taking a new one
  anims: Set<Animation>;
  wipe: Animation | null;
  off: () => void;
}

export function createCopassTiles(): CopassTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const states = new Map<HTMLElement, TileState>();

  const setStep = (st: TileState, step: CopassStep) => {
    st.step = step;
    st.root.dataset.step = step;
    if (step !== "sign" && step !== "signed") pen(st, null);
  };

  const pen = (st: TileState, at: (Point & { lift?: number }) | null) => {
    st.penEl.toggleAttribute("data-visible", at !== null);
    if (!at) return;
    const lift = at.lift ?? 0;
    st.penEl.style.translate = `${(at.x - PEN_TIP.x + 2 * lift).toFixed(2)}px ${(at.y - PEN_TIP.y - 5 * lift).toFixed(2)}px`;
  };

  // ─── the signature ────────────────────────────────────────────────────────
  const showWritten = (st: TileState, p: number) => {
    st.written = p;
    const { drawn } = signatureAt(p);
    st.bands.forEach((band, i) => {
      // Not begun: the dash is kept clear of the start, or its round cap shows.
      const d = p <= 0 ? 0 : drawn[i];
      band.style.strokeDashoffset = String(d > 0 ? +(1 - d).toFixed(4) : 1.1);
    });
    // Whole, it needs no mask.
    if (p >= 1) st.writtenInk.removeAttribute("mask");
    else st.writtenInk.setAttribute("mask", st.maskUrl);
  };
  const showOwn = (st: TileState) => st.own.setAttribute("d", st.strokes.join(""));
  const clearInk = (st: TileState) => {
    st.wipe?.cancel();
    st.wipe = null;
    showWritten(st, 0);
    st.strokes = [];
    st.length = 0;
    showOwn(st);
  };
  const erase = (st: TileState) => {
    if (st.step !== "sign" && st.step !== "signed") return;
    setStep(st, "sign");
    if (reduceMq.matches || st.wipe || (st.written === 0 && st.length === 0)) return clearInk(st);
    st.wipe = st.ink.animate([{ clipPath: "inset(-20px -60px -20px -10px)" }, { clipPath: "inset(-20px 150px -20px -10px)" }], {
      duration: WIPE_MS,
      easing: "ease-in-out",
      fill: "forwards",
    });
    st.wipe.onfinish = () => clearInk(st);
  };

  // A visitor's own strokes, drawn as smooth curves through where the pointer
  // went.
  const listenToPad = (st: TileState, pad: HTMLElement) => {
    let id: number | null = null;
    let points: Point[] = [];
    const place = (e: PointerEvent): Point => {
      const r = pad.getBoundingClientRect();
      const x = PAD.x + ((e.clientX - r.left) / r.width) * PAD.w;
      const y = PAD.y + ((e.clientY - r.top) / r.height) * PAD.h;
      return { x: Math.min(Math.max(x, PAD.x), PAD.x + PAD.w), y: Math.min(Math.max(y, PAD.y), PAD.y + PAD.h) };
    };
    const draw = () => {
      const at = points.map((p) => [+(p.x - INK.x).toFixed(1), +(p.y - INK.y).toFixed(1)]);
      let d = `M${at[0].join(" ")}`;
      for (let i = 1; i < at.length - 1; i++) {
        d += `Q${at[i].join(" ")} ${(at[i][0] + at[i + 1][0]) / 2} ${(at[i][1] + at[i + 1][1]) / 2}`;
      }
      const [x, y] = at[at.length - 1];
      st.strokes[st.strokes.length - 1] = `${d}L${x + (at.length === 1 ? 0.01 : 0)} ${y}`;
      showOwn(st);
    };
    const signing = () => st.step === "sign" || st.step === "signed";
    const down = (e: PointerEvent) => {
      if (!signing() || id !== null || e.button !== 0) return;
      // Theirs instead of the demo's.
      if (st.wipe || st.written > 0) clearInk(st);
      setStep(st, st.length > 0 ? "signed" : "sign");
      id = e.pointerId;
      pad.setPointerCapture(id);
      points = [place(e)];
      st.strokes.push("");
      draw();
      if (e.pointerType === "mouse") pen(st, points[0]);
    };
    const move = (e: PointerEvent) => {
      if (id === e.pointerId) {
        const events = e.getCoalescedEvents?.() ?? [];
        for (const c of events.length ? events : [e]) {
          const p = place(c);
          const last = points[points.length - 1];
          const by = Math.hypot(p.x - last.x, p.y - last.y);
          if (by < 1) continue;
          points.push(p);
          st.length += by;
        }
        draw();
      }
      if (e.pointerType === "mouse" && signing()) pen(st, place(e));
    };
    const up = (e: PointerEvent) => {
      if (id !== e.pointerId) return;
      id = null;
      if (st.step === "sign" && st.length >= SIGNED_LENGTH) setStep(st, "signed");
    };
    const leave = () => id === null && pen(st, null);
    pad.addEventListener("pointerdown", down);
    pad.addEventListener("pointermove", move);
    pad.addEventListener("pointerup", up);
    pad.addEventListener("pointercancel", up);
    pad.addEventListener("pointerleave", leave);
    return () => {
      pad.removeEventListener("pointerdown", down);
      pad.removeEventListener("pointermove", move);
      pad.removeEventListener("pointerup", up);
      pad.removeEventListener("pointercancel", up);
      pad.removeEventListener("pointerleave", leave);
    };
  };

  // ─── the moves ────────────────────────────────────────────────────────────
  // Runs the tracks together over how the parts rest, and resolves true once
  // they have all run, with nothing left running: the parts rest as styled.
  const play = (st: TileState, tracks: Record<string, Track>, ms: number): Promise<boolean> => {
    const anims: Animation[] = [];
    for (const [name, { at, ms: duration, frames }] of Object.entries(tracks)) {
      for (const el of st.parts[name]) anims.push(el.animate(frames, { delay: at, duration, fill: "both" }));
    }
    const clock = st.root.animate([], { duration: ms });
    for (const a of [...anims, clock]) st.anims.add(a);
    return new Promise((resolve) => {
      const end = (ran: boolean) => {
        for (const a of [...anims, clock]) {
          st.anims.delete(a);
          a.onfinish = a.oncancel = null;
          a.cancel();
        }
        resolve(ran);
      };
      clock.onfinish = () => end(true);
      clock.oncancel = () => end(false);
    });
  };
  const halt = (st: TileState) => {
    for (const a of [...st.anims]) a.cancel();
    st.anims.clear();
    st.busy = false;
  };

  const file = async (st: TileState) => {
    if (st.step !== "ready" || st.busy) return;
    setStep(st, "wallet");
    if (reduceMq.matches) return;
    st.busy = true;
    if (await play(st, filingTracks(), FILE_MS)) st.busy = false;
  };

  const restart = async (st: TileState) => {
    if (st.step !== "wallet" || st.busy) return;
    if (!reduceMq.matches) {
      st.busy = true;
      if (!(await play(st, clearTracks(), CLEAR_MS))) return;
    }
    clearInk(st);
    setStep(st, "create");
    if (reduceMq.matches) return;
    if (await play(st, dealTracks(), DEAL_MS)) st.busy = false;
  };

  const reset = (st: TileState) => {
    halt(st);
    clearInk(st);
    setStep(st, "create");
  };

  return {
    attach(tile) {
      if (states.has(tile)) return;
      const root = tile.querySelector<HTMLElement>(".cp")!;
      const all = (sel: string) => [...root.querySelectorAll<HTMLElement>(sel)];
      const writtenInk = root.querySelector<SVGGElement>(".cp-written")!;
      const st: TileState = {
        root,
        parts: {
          card: all(".cp-card"),
          front: all(".cp-front"),
          rear: all(".cp-rear"),
          sheen: all(".cp-sheen"),
          wallet: all(".cp-wallet, .cp-pocket"),
          frost: all(".cp-frost"),
          gleam: all(".cp-gleam"),
          chevron: all(".cp-chevron"),
          heading: all(".cp-heading"),
          note: all(".cp-note"),
          newPass: all(".cp-new-pass"),
          explore: all(".cp-explore"),
          secondary: all(".cp-secondary"),
          primary: all(".cp-primary"),
        },
        bands: [...root.querySelectorAll<SVGPathElement>(".cp-band")],
        writtenInk,
        maskUrl: writtenInk.getAttribute("mask") ?? "",
        ink: root.querySelector<SVGSVGElement>(".cp-ink")!,
        own: root.querySelector<SVGPathElement>(".cp-own")!,
        penEl: root.querySelector<SVGSVGElement>(".cp-pen")!,
        step: "create",
        written: 0,
        strokes: [],
        length: 0,
        busy: false,
        anims: new Set(),
        wipe: null,
        off: () => {},
      };
      const onClick = (e: MouseEvent) => {
        const hit = (e.target as Element).closest(".cp-btn");
        if (!hit) return;
        if (hit.matches(".cp-sign")) {
          if (st.step === "create") setStep(st, "sign");
          else if (st.step === "ready") setStep(st, "signed");
        } else if (hit.matches(".cp-wide")) {
          if (st.step === "signed") setStep(st, "ready");
        } else if (hit.matches(".cp-next")) void file(st);
        else if (hit.matches(".cp-eraser")) erase(st);
        else if (hit.matches(".cp-new-pass, .cp-explore")) void restart(st);
      };
      root.addEventListener("click", onClick);
      const offPad = listenToPad(st, root.querySelector<HTMLElement>(".cp-pad")!);
      st.off = () => {
        root.removeEventListener("click", onClick);
        offPad();
      };
      states.set(tile, st);
    },
    detach(tile) {
      const st = states.get(tile);
      if (!st) return;
      st.off();
      reset(st);
      states.delete(tile);
    },
    destroy() {
      for (const st of states.values()) {
        st.off();
        reset(st);
      }
      states.clear();
    },
    step: (tile) => states.get(tile)?.step ?? "create",
    written: (tile) => states.get(tile)?.written ?? 0,
    write(tile, p) {
      const st = states.get(tile);
      if (!st || st.step !== "sign") return;
      if (st.wipe || st.strokes.length > 0) clearInk(st);
      showWritten(st, p);
      if (p >= 1) setStep(st, "signed");
    },
    pen(tile, at) {
      const st = states.get(tile);
      if (st) pen(st, at);
    },
    restart(tile) {
      const st = states.get(tile);
      if (st) void restart(st);
    },
    match(tile, other) {
      const st = states.get(tile);
      const from = states.get(other);
      if (!st || !from || st === from || (st.step === from.step && st.written === from.written)) return;
      reset(st);
      showWritten(st, from.written);
      st.strokes = [...from.strokes];
      st.length = from.length;
      showOwn(st);
      setStep(st, from.step);
    },
  };
}
