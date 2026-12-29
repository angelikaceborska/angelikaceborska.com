import { asset } from "./assets";
import type { FlapIcon, Score } from "./idt/flap-icon";
import "./IdtTile.css";

// The IDT app icon in the Playground collage: a split-flap score of you
// against your habit, first to four days, that plays a whole match on a loop.
// It follows Angelika's film of the icon (~/IDT/Icon animation), and is drawn
// by the film's own code (idt/flap-icon.js), so the flaps fall, curl and slap
// down as they do there. The collage creates and recycles tiles imperatively,
// so this builds plain DOM: the icon's still, and a canvas over it.
//
// A round is the film's match without its phone, sky and captions, with the
// waits between the days shortened. From 1–0 the days go habit, you, habit,
// you, habit. At 3–3 your fourth hangs in the air before it lands, and the
// icon gives a small bounce for the win. The score holds, both sides drop
// back to 0, and your first day comes down in slow motion, as at the film's
// start, which brings the round back to 1–0. The icon also dips a little at
// each landing, as it does in the film.
//
// One renderer draws for every copy, all at the same moment of the match: it
// draws the icon once, and each copy on screen takes a picture of it. It
// draws only while a flap is moving, a little under half of the round, and at
// most about 60 times a second. The match waits while no copy is on screen.
// Before the renderer has loaded, with reduced motion, or without WebGL, a
// copy shows its still, the icon at 1–0, which is also where a round starts.

// The icon's share of the tile, as the Camerall icon's (camerall-tile.ts).
const ICON = 0.62;

// ─── the match, in seconds ──────────────────────────────────────────────────
// A flap's way down is a smooth path through [time, how far, speed], from 0,
// let go, to 1, landed; it has settled by 1.8.
type Path = [time: number, value: number, speed: number][];
const FALL = 1 / 0.4; // a flap takes 0.4s to drop
const SETTLED = 1.8;
const DROP: Path = [[0, 0, FALL]];
// The deciding day hangs in the air, and lands 1.23s in.
const DECIDING: Path = [[0, 0, 1.9], [0.38, 0.7, 0.55], [0.95, 0.86, 0.2], [1.16, 0.945, 1.3], [1.25, 1.07, FALL]];
// The first day of a match, in slow motion, lands 2.29s in.
const SLOW: Path = [[0, 0, 1.2], [0.57, 0.8, 0.55], [1.35, 0.9371, 0.05], [2.07, 0.962, 0.07], [2.3, 1.02, 1.6], [2.4, 1.2, FALL]];

interface Flip {
  who: "you" | "app";
  from: number;
  to: number;
  at: number;
  path: Path;
  lands: number; // after it sets off
  hit: number; // how hard the landing shakes the icon
}
const flip = (at: number, who: Flip["who"], from: number, to: number, hit: number, path = DROP, lands = 0.4): Flip => ({
  who, from, to, at, path, lands, hit,
});
const FLIPS: Flip[] = [
  flip(1.0, "app", 0, 1, 0.8),
  flip(2.3, "you", 1, 2, 0.8),
  flip(3.5, "app", 1, 2, 0.75),
  flip(4.6, "you", 2, 3, 0.75),
  flip(5.7, "app", 2, 3, 0.8),
  flip(7.2, "you", 3, 4, 0, DECIDING, 1.23),
  flip(11.0, "you", 4, 0, 0.55),
  flip(11.12, "app", 3, 0, 0.5),
  flip(12.4, "you", 0, 1, 0.9, SLOW, 2.29),
];
const WIN = 7.2 + 1.23;
const ROUND = 15.4;

const along = (path: Path, t: number) => {
  const end = path[path.length - 1];
  if (t >= end[0]) return end[1] + (t - end[0]) * end[2];
  let i = 1;
  while (path[i][0] < t) i++;
  const [a, p, u] = path[i - 1];
  const [b, q, v] = path[i];
  const h = b - a;
  const s = (t - a) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p + (s3 - 2 * s2 + s) * h * u + (-2 * s3 + 3 * s2) * q + (s3 - s2) * h * v;
};

function scoreAt(icon: FlapIcon, t: number): Score {
  const score: Score = { you: { n: 1, f: null }, app: { n: 0, f: null } };
  for (const f of FLIPS) {
    if (t < f.at) break;
    const tau = along(f.path, t - f.at);
    const turn = (f.who === "you" ? 1 : -1) * icon.ss(tau / 1.25);
    score[f.who] = { n: f.to, f: tau < SETTLED ? { ...icon.fall(tau), old: f.from, turn } : null };
  }
  return score;
}

// The icon's size: a dip at each landing, and a bounce for the win.
function sizeAt(t: number) {
  let s = 1;
  for (const f of FLIPS) {
    const d = t - f.at - f.lands;
    if (f.hit && d > 0 && d < 1) s *= 1 - 0.022 * f.hit * Math.exp(-d * 11) * Math.sin(Math.min(Math.PI, d * 24));
  }
  const w = t - WIN;
  if (w > 0 && w < 1.6) s *= 1 + 0.085 * Math.exp(-w * 4.6) * Math.sin(w * 15);
  return s;
}

// ─── the tiles ──────────────────────────────────────────────────────────────
// A tile for the collage's pool.
export function createIdtTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-idt";
  el.dataset.kind = "idt";
  el.innerHTML = `<div class="idt-icon"><img src="${asset("/playground/idt/icon.webp")}" alt="" decoding="async" draggable="false"><canvas></canvas></div>`;
  return el;
}

// Between the renderer's steps of loading: a frame gets drawn, and the next
// step runs in its own task.
const pause = () =>
  new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    requestAnimationFrame(() => channel.port2.postMessage(0));
  });

const MAX_DPR = 2;
// Frames nearer together than this are skipped, so a 120Hz screen draws 60.
const FRAME_MS = 12;

interface Copy {
  icon: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  // The picture it shows.
  shown: string;
}

export interface IdtTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

export function createIdtTiles(): IdtTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const copies = new Map<HTMLElement, Copy>();
  const onScreen = new Set<HTMLElement>();

  let icon: FlapIcon | null = null;
  let state: "idle" | "loading" | "ready" | "failed" = "idle";
  let destroyed = false;

  // The picture every copy is given, and which one it is.
  const sheet = document.createElement("canvas");
  let sheetCtx: CanvasRenderingContext2D | null = null;
  let drawn = "";

  let raf = 0;
  let clock = 0; // into the round, in ms
  let last = 0;

  const still = (c: Copy) => {
    c.icon.removeAttribute("data-live");
    c.icon.style.transform = "";
    c.shown = "";
  };

  const show = (c: Copy, t: number) => {
    const size = sheet.width;
    if (c.canvas.width !== size) c.canvas.width = c.canvas.height = size;
    if (c.shown !== drawn && c.ctx) {
      c.ctx.clearRect(0, 0, size, size);
      c.ctx.drawImage(sheet, 0, 0);
      c.shown = drawn;
      c.icon.setAttribute("data-live", "");
    }
    const s = sizeAt(t);
    c.icon.style.transform = Math.abs(s - 1) < 0.0002 ? "" : `scale(${s.toFixed(4)})`;
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!icon || (last && now - last < FRAME_MS)) return;
    // A long gap is a tab coming back: carry on from where it was.
    clock = (clock + Math.min(now - (last || now), 100)) % (ROUND * 1000);
    last = now;
    const t = clock / 1000;
    const first = onScreen.values().next().value;
    if (!first) return;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const size = Math.max(1, Math.round(first.clientWidth * ICON * dpr));
    const score = scoreAt(icon, t);
    const moving = score.you.f || score.app.f;
    const key = `${size}|${moving ? t : `${score.you.n}-${score.app.n}`}`;
    if (key !== drawn) {
      if (sheet.width !== size) sheet.width = sheet.height = size;
      sheetCtx ??= sheet.getContext("2d");
      if (!sheetCtx) return;
      sheetCtx.clearRect(0, 0, size, size);
      icon.draw(sheetCtx, 0, 0, size, score);
      drawn = key;
    }
    for (const tile of onScreen) show(copies.get(tile)!, t);
  };

  const update = () => {
    const play = state === "ready" && onScreen.size > 0 && !reduceMq.matches;
    if (play && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!play && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (state === "failed" || reduceMq.matches) copies.forEach(still);
    if (state === "idle" && onScreen.size > 0 && !reduceMq.matches) void load();
  };

  const load = async () => {
    state = "loading";
    try {
      const { createFlapIcon } = await import("./idt/flap-icon");
      const made = await createFlapIcon({
        pause,
        onLost: () => {
          icon = null;
          state = "failed";
          update();
        },
      });
      if (destroyed) return made.destroy();
      icon = made;
      state = "ready";
    } catch {
      state = "failed";
    }
    if (!destroyed) update();
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const tile = e.target as HTMLElement;
      if (e.isIntersecting && copies.has(tile)) onScreen.add(tile);
      else onScreen.delete(tile);
    }
    update();
  });
  reduceMq.addEventListener("change", update);

  return {
    attach(tile) {
      if (copies.has(tile)) return;
      const canvas = tile.querySelector("canvas")!;
      copies.set(tile, {
        icon: tile.querySelector<HTMLElement>(".idt-icon")!,
        canvas,
        ctx: canvas.getContext("2d"),
        shown: "",
      });
      io.observe(tile);
    },
    detach(tile) {
      const c = copies.get(tile);
      if (!c) return;
      io.unobserve(tile);
      still(c);
      copies.delete(tile);
      onScreen.delete(tile);
      update();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      reduceMq.removeEventListener("change", update);
      copies.forEach(still);
      copies.clear();
      onScreen.clear();
      icon?.destroy();
      icon = null;
    },
  };
}
