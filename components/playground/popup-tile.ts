import { assetUrl } from "@/components/bar-chart/asset";
import cursorImg from "@/components/bar-chart/icons/cursor.svg";
import "./PopupTile.css";
import type { Badge, BadgeRenderer } from "./popup/badges";

// The "Keep editing with Plus" pop-up tile in the Playground collage, from
// Angelika's screen recording of it, measured frame by frame: a card on a
// grey page, its header a blue haze with five floating badges, then a title,
// a line of text and two buttons. The collage creates and recycles tiles
// imperatively, so this builds plain DOM, like folder-tile.ts. The
// recording's badges are glass "verified" stars; here each is Camerall's
// mark, its pixel asterisk, made of the same frosted, iridescent glass.
//
// The badges are 3D, drawn with WebGL2 by popup/badges.ts, a lazy chunk
// fetched as the collage nears the screen. One renderer draws every
// copy into that copy's canvas. The motion is the recording's:
// - The card pops in (a fade and a scale from 0.97, 120ms) with its header
//   empty. 0.35–0.47s later the badges pop in one by one (a fade and a scale
//   from 0.92, 120ms), and from 0.65s each spins once about its upright axis,
//   staggered (SPECS). The middle one's spin, read off the recording, runs
//   on cubic-bezier(0.2, 0.2, 0.5, 1) for 0.55s.
// - 2.6s after its spin a badge's colours sweep from blue towards pink
//   (0.4s), and 0.35s later about half the way back (0.6s).
// - A pointer coming onto "Upgrade to Plus" spins every badge again about its
//   own upright axis, staggered as on opening, and lights the button with a
//   ring of colour centred on the pointer: it grows from nothing over 0.75s
//   and follows the pointer with a lag. Leaving, the colour fades back to
//   black over 1.1s where it was.
// A click on "Upgrade to Plus" spins the badges again too, once they have
// settled. A visitor's click on "Not now" (never the demo's) scales the card
// down, badges and all, and NOT_NOW_HOLD after the click scales it back up
// (PopupTile.css), the badges spinning again as it comes back. With reduced
// motion the card fades a little instead of scaling, the badges stay at rest,
// and nothing spins or sweeps.
//
// The tile is the card alone, with no page round it: laid out on a
// POPUP_ARTBOARD-wide artboard, the recording's card at half its pixels
// (576 × 646), and scaled to the tile by --pu-scale. popup-demo.ts plays it on
// a loop with the hero's arrow cursor.

export const POPUP_ARTBOARD = 576;
export const POPUP_ASPECT = 646 / 576;

// The card's parts (artboard px).
const HEAD = { w: 576, h: 300 };
const UPGRADE = { x: 34, y: 484, w: 508, h: 52 };
const LATER = { x: 34, y: 546, w: 508, h: 54 };

// Timing (ms unless named otherwise).
// "Not now": the card scales down at once, and back up this long after the
// click (the scales and their curves are in PopupTile.css).
const NOT_NOW_HOLD = 500;
const APPEAR = 0.12; // s: a badge popping in
const GLOW_GROW = 750; // the button's colour spreading out from the pointer
const GLOW_LAG = 0.14; // how far the colour closes on the pointer each 60fps frame
const SETTLED = 5; // s after a badge's spin by which its sheen has settled
// Coming onto "Upgrade to Plus", or clicking it, replays the spins from here
// (s), the badges already in: the middle one sets off 50ms later.
const REPLAY_AT = 0.6;

// A face's gradient: four colours at four stops (tip radii from the middle),
// running the way `toward` points on screen (radians, y up).
const face = (colors: string[], stops: [number, number, number, number], toward: number) => ({
  colors: new Float32Array(colors.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255))),
  stops,
  toward,
});

// The badges on the header (artboard px, the recording's positions and
// sizes), their resting turn (radians), depth-of-field blur, face (its
// colours sampled off the recording) and timing (s from the card opening):
// when each pops in, and its spin.
const SPECS = [
  // the middle one, in focus: blue at the top left to pink
  {
    x: 286.5,
    y: 146,
    size: 176,
    blur: 0,
    rx: -0.12,
    ry: 0.05,
    rz: -0.06,
    face: face(["#74aff6", "#e0abe8", "#f2acd4", "#fcd9e4"], [-0.72, -0.25, 0.1, 0.72], -Math.PI / 4),
    appear: 0.35,
    spin: 0.65,
    spinFor: 0.55,
  },
  // top left: pale blue at the bottom right to deep pink
  {
    x: 90.5,
    y: 100,
    size: 100,
    blur: 1,
    rx: 0.1,
    ry: 0.3,
    rz: 0.3,
    face: face(["#b0c6fd", "#d2b2f6", "#ec8ac0", "#f080ae"], [-0.6, -0.1, 0.3, 0.7], (3 * Math.PI) / 4),
    appear: 0.4,
    spin: 0.92,
    spinFor: 0.48,
  },
  // small, lower left: blue at the top left to pink
  {
    x: 153,
    y: 235,
    size: 58,
    blur: 1.5,
    rx: 0.16,
    ry: -0.2,
    rz: -0.22,
    face: face(["#73aef7", "#daacef", "#f4acd0", "#f8b4d2"], [-0.45, 0, 0.35, 0.7], -Math.PI / 4),
    appear: 0.45,
    spin: 0.85,
    spinFor: 0.46,
  },
  // small, top right: violet at the top to peach
  {
    x: 408,
    y: 52.5,
    size: 62,
    blur: 2,
    rx: -0.18,
    ry: 0.24,
    rz: 0.22,
    face: face(["#b1a0f9", "#c8a3f9", "#f3b3da", "#f5bba6"], [-0.55, -0.25, 0.1, 0.5], -1.19),
    appear: 0.42,
    spin: 0.75,
    spinFor: 0.46,
  },
  // the big one at the right edge, well out of focus: violet to orange
  {
    x: 546,
    y: 155,
    size: 165,
    blur: 9,
    rx: 0.1,
    ry: -0.48,
    rz: 0.16,
    face: face(["#ac96fa", "#c49cf8", "#f0ace0", "#f6a878"], [-0.25, 0.2, 0.5, 0.9], -1.4),
    appear: 0.47,
    spin: 1.02,
    spinFor: 0.48,
  },
];

const SPIN_ENDS = Math.max(...SPECS.map((s) => s.spin + s.spinFor));

// Badges at rest, for the renderer's first draw, and the canvas px per
// artboard px to make it at: a copy about 270px wide on a 2× screen.
const AT_REST = { openAt: -1e9, sheenFrom: SPECS.map(() => 0) };
const WARM_RATIO = 0.8;

type Point = { x: number; y: number };
type Button = "upgrade" | "later";

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

// A CSS cubic-bezier as a function of 0…1.
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2;
      if (at(x1, x2, t) < x) lo = t;
      else hi = t;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const spinEase = bezier(0.2, 0.2, 0.5, 1);

// The colour sweep a badge's face makes after its spin (`t` s after it).
const sheenAfter = (t: number) => 0.4 * easeSine(clamp01((t - 2.6) / 0.4)) - 0.18 * easeSine(clamp01((t - 3.35) / 0.6));

const markup = `
<div class="pu">
  <div class="pu-card" data-open>
    <div class="pu-head" aria-hidden="true">
      <span class="pu-shadow"></span>
      <canvas class="pu-badges"></canvas>
    </div>
    <p class="pu-title">Keep editing with Plus</p>
    <p class="pu-text">Your free trial is over. Your 20 edited shoots<br>stay yours to export anytime.</p>
    <button type="button" tabindex="-1" class="pu-btn pu-upgrade"><span class="pu-glow" aria-hidden="true"></span><span class="pu-label">Upgrade to Plus</span></button>
    <button type="button" tabindex="-1" class="pu-btn pu-later"><span class="pu-label">Not now</span></button>
  </div>
  <img class="pu-cursor" src="${assetUrl(cursorImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --pu-scale.
export function createPopupTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-popup";
  el.dataset.kind = "popup";
  el.innerHTML = markup;
  return el;
}

// True when a pointer lands on a button, which the collage must not turn
// into a drag (its pointer capture would swallow the click).
export function isPopupControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(".pu-btn") !== null;
}

export interface PopupTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  // The demo's cursor, in artboard px, or null once it has gone. It lights
  // the button and spins the badges as a mouse does.
  demo(tile: HTMLElement, at: Point | null): void;
  // Builds the badges' renderer ahead of the first copy, so its badges are
  // there by the time it shows: a header without them, its shadow under
  // nothing, would look empty. The collage calls it as it nears the screen.
  preload(): void;
}

// What the badges' timeline reads (TileState has it all).
interface Timeline {
  openAt: number;
  sheenFrom: number[];
}

interface TileState {
  tile: HTMLElement;
  card: HTMLElement;
  ctx: CanvasRenderingContext2D | null;
  upgrade: HTMLElement;
  open: boolean; // false only while "Not now" holds the card scaled down
  openAt: number; // when the badges' timeline last started (ms)
  reopen: number; // the timer that scales the card back up
  sheenFrom: number[]; // each badge's sheen when its spins were replayed
  mouse: Point | null; // a visitor's pointer, artboard px
  demo: Point | null; // the demo's cursor
  hover: Button | null;
  glow: Point; // the colour's centre on the button (button px)
  glowTo: Point;
  glowSince: number;
  onScreen: boolean;
  ratio: number; // canvas px per artboard px at the last draw (0: not drawn)
  off: () => void;
}

export function createPopupTiles(): PopupTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();
  let renderer: BadgeRenderer | null = null;
  let loading: "idle" | "loading" | "ready" | "failed" = "idle";
  let destroyed = false;

  // The width the collage set, so a draw on attaching doesn't force a layout.
  const scaleOf = (st: TileState) => (parseFloat(st.tile.style.width) || st.tile.clientWidth) / POPUP_ARTBOARD || 1;

  // ─── The badges at a moment ───────────────────────────────────────────────
  const badgesAt = (st: Timeline, now: number): Badge[] => {
    const still = reduceMq.matches;
    const t = still ? Infinity : (now - st.openAt) / 1000;
    return SPECS.map((s, i) => {
      const k = clamp01((t - s.appear) / APPEAR);
      const p = clamp01((t - s.spin) / s.spinFor);
      return {
        x: s.x,
        y: s.y,
        size: s.size,
        blur: s.blur,
        colors: s.face.colors,
        stops: s.face.stops,
        // the gradient is drawn on the face, which is turned by rz
        angle: s.face.toward - s.rz,
        rx: s.rx,
        ry: s.ry + 2 * Math.PI * spinEase(p),
        rz: s.rz,
        scale: still ? 1 : 0.92 + 0.08 * easeOut(k),
        opacity: still ? 1 : easeOut(k),
        sheen: still ? 0 : st.sheenFrom[i] * (1 - p) + sheenAfter(t - s.spin - s.spinFor),
      };
    });
  };

  const busy = (st: TileState, now: number) => !reduceMq.matches && now - st.openAt < (SPIN_ENDS + SETTLED) * 1000;

  const draw = (st: TileState, now: number) => {
    if (!renderer || !st.ctx) return;
    const ratio = scaleOf(st) * Math.min(2, window.devicePixelRatio || 1);
    renderer.draw(st.ctx, HEAD.w, HEAD.h, ratio, badgesAt(st, now));
    st.ratio = ratio;
  };

  // ─── The button's colour ──────────────────────────────────────────────────
  // Returns true while it is still spreading or catching up.
  const stepGlow = (st: TileState, now: number, dt: number) => {
    if (st.hover !== "upgrade") return false;
    const still = reduceMq.matches;
    const grow = still ? 1 : easeOut(clamp01((now - st.glowSince) / GLOW_GROW));
    const k = still ? 1 : 1 - (1 - GLOW_LAG) ** (dt / (1000 / 60));
    st.glow.x += (st.glowTo.x - st.glow.x) * k;
    st.glow.y += (st.glowTo.y - st.glow.y) * k;
    const s = st.upgrade.style;
    s.setProperty("--gx", `${st.glow.x.toFixed(1)}px`);
    s.setProperty("--gy", `${st.glow.y.toFixed(1)}px`);
    s.setProperty("--gr", grow.toFixed(3));
    return grow < 1 || Math.abs(st.glowTo.x - st.glow.x) + Math.abs(st.glowTo.y - st.glow.y) > 0.3;
  };

  // ─── The frame loop ───────────────────────────────────────────────────────
  let frame = 0;
  let last = 0;
  const kick = () => {
    if (!frame && !destroyed) frame = requestAnimationFrame(tick);
  };
  const tick = (now: number) => {
    frame = 0;
    const dt = last ? Math.min(100, now - last) : 1000 / 60;
    last = now;
    let more = false;
    for (const st of tiles.values()) {
      if (stepGlow(st, now, dt)) more = true;
      if (!st.onScreen) continue;
      const moving = busy(st, now);
      const ratio = scaleOf(st) * Math.min(2, window.devicePixelRatio || 1);
      if (moving || (st.open && st.ratio !== ratio)) draw(st, now);
      if (moving) more = true;
    }
    if (more) kick();
    else last = 0;
  };

  // ─── What the pointer is over ─────────────────────────────────────────────
  const within = (p: Point, r: { x: number; y: number; w: number; h: number }) =>
    p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  const point = (st: TileState, p: Point | null) => {
    const hover: Button | null =
      !p || !st.open ? null : within(p, UPGRADE) ? "upgrade" : within(p, LATER) ? "later" : null;
    const now = performance.now();
    if (hover === "upgrade" && p) {
      st.glowTo = { x: p.x - UPGRADE.x, y: p.y - UPGRADE.y };
      if (st.hover !== "upgrade") {
        // Coming onto it: the colour starts at the pointer, and the badges
        // spin again (unless they are still spinning).
        st.glow = { ...st.glowTo };
        st.glowSince = now;
        st.upgrade.setAttribute("data-glow", "");
        replay(st);
      }
      kick();
    } else if (st.hover === "upgrade") st.upgrade.removeAttribute("data-glow");
    st.hover = hover;
    st.tile.toggleAttribute("data-hover-button", hover !== null);
  };

  // ─── "Not now" ────────────────────────────────────────────────────────────
  // The card scales down, its badges with it, and NOT_NOW_HOLD later scales
  // back up as the badges spin again. The button's colour goes meanwhile, and
  // hover waits for the card to be back.
  const shut = (st: TileState) => {
    if (!st.open) return;
    st.open = false;
    point(st, null);
    st.card.removeAttribute("data-open");
    clearTimeout(st.reopen);
    st.reopen = window.setTimeout(() => open(st), NOT_NOW_HOLD);
  };
  const open = (st: TileState) => {
    clearTimeout(st.reopen);
    st.open = true;
    st.card.setAttribute("data-open", "");
    replay(st);
    point(st, st.mouse ?? st.demo);
  };
  const replay = (st: TileState) => {
    if (!st.open || reduceMq.matches) return;
    const now = performance.now();
    const t = (now - st.openAt) / 1000;
    if (t < SPIN_ENDS) return; // still spinning in
    st.sheenFrom = SPECS.map(
      (s, i) => st.sheenFrom[i] * (1 - clamp01((t - s.spin) / s.spinFor)) + sheenAfter(t - s.spin - s.spinFor),
    );
    st.openAt = now - REPLAY_AT * 1000;
    kick();
  };

  // ─── The renderer, loaded on approach ─────────────────────────────────────
  // Without it (no WebGL2, or its context lost) every copy's header shows
  // just its haze: no badges, and no shadow under them (data-flat).
  const goFlat = () => {
    renderer = null;
    loading = "failed";
    for (const st of tiles.values()) {
      st.tile.setAttribute("data-flat", "");
      st.ctx?.clearRect(0, 0, st.ctx.canvas.width, st.ctx.canvas.height);
    }
  };
  const load = async () => {
    loading = "loading";
    try {
      const { createBadgeRenderer, nextFrame } = await import("./popup/badges");
      if (destroyed) return;
      let lost = false;
      const made = await createBadgeRenderer(() => {
        lost = true;
        goFlat();
      });
      if (destroyed) return made?.destroy();
      if (!made) return goFlat();
      // A first draw costs about 10ms in Chrome (the GPU's pipelines, the
      // blur's framebuffers, the first copy into a 2D canvas), later ones
      // under 1ms. So make one now, of the badges at rest at about a copy's
      // size, into a canvas of its own, rather than as the first copy slides
      // in mid-pan.
      await nextFrame();
      if (destroyed) return made.destroy();
      if (lost) return;
      made.draw(document.createElement("canvas").getContext("2d")!, HEAD.w, HEAD.h, WARM_RATIO, badgesAt(AT_REST, 0));
      renderer = made;
      loading = "ready";
      for (const st of tiles.values()) st.ratio = 0;
      kick();
    } catch {
      goFlat();
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const st = tiles.get(e.target as HTMLElement);
        if (!st) continue;
        st.onScreen = e.isIntersecting;
      }
      kick();
    },
    { threshold: 0 },
  );
  const onReduce = () => {
    for (const st of tiles.values()) st.ratio = 0;
    kick();
  };
  reduceMq.addEventListener("change", onReduce);

  return {
    // In idle time where the browser has it, so it keeps out of the page's
    // load: creating the WebGL context is one call of 7–20ms.
    preload() {
      if (loading !== "idle") return;
      const go = () => {
        if (loading === "idle") void load();
      };
      if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 2000 });
      else setTimeout(go, 0);
    },
    attach(tile) {
      if (tiles.has(tile)) return;
      const card = tile.querySelector<HTMLElement>(".pu-card")!;
      const canvas = tile.querySelector<HTMLCanvasElement>(".pu-badges")!;
      const upgrade = tile.querySelector<HTMLElement>(".pu-upgrade")!;
      const later = tile.querySelector<HTMLElement>(".pu-later")!;
      const st: TileState = {
        tile,
        card,
        ctx: canvas.getContext("2d"),
        upgrade,
        open: true,
        // as if it had opened long ago: the badges at rest
        openAt: -1e9,
        reopen: 0,
        sheenFrom: SPECS.map(() => 0),
        mouse: null,
        demo: null,
        hover: null,
        glow: { x: 0, y: 0 },
        glowTo: { x: 0, y: 0 },
        glowSince: 0,
        onScreen: false,
        ratio: 0,
        off: () => {},
      };
      card.setAttribute("data-open", "");
      tile.toggleAttribute("data-flat", loading === "failed");
      // A visitor's mouse or pen, by movement (see the hero strip on stale
      // pointerenter). A touch just taps.
      const toArtboard = (e: PointerEvent): Point => {
        const r = tile.getBoundingClientRect();
        const s = r.width / POPUP_ARTBOARD || 1;
        return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        st.mouse = toArtboard(e);
        point(st, st.mouse);
      };
      const onLeave = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        st.mouse = null;
        point(st, st.demo);
      };
      const onUpgrade = () => replay(st);
      // Only a visitor's own click: a script's click() isn't trusted.
      const onLater = (e: MouseEvent) => {
        if (e.isTrusted) shut(st);
      };
      tile.addEventListener("pointermove", onMove);
      tile.addEventListener("pointerleave", onLeave);
      upgrade.addEventListener("click", onUpgrade);
      later.addEventListener("click", onLater);
      st.off = () => {
        tile.removeEventListener("pointermove", onMove);
        tile.removeEventListener("pointerleave", onLeave);
        upgrade.removeEventListener("click", onUpgrade);
        later.removeEventListener("click", onLater);
      };
      tiles.set(tile, st);
      io.observe(tile);
      if (loading === "idle") void load();
      // The collage attaches a copy as it comes into its frame: draw it now,
      // before the frame is painted, so its header never shows empty. The
      // observer corrects onScreen a frame later if need be.
      st.onScreen = true;
      if (renderer) draw(st, performance.now());
    },
    detach(tile) {
      const st = tiles.get(tile);
      if (!st) return;
      st.off();
      clearTimeout(st.reopen);
      io.unobserve(tile);
      tiles.delete(tile);
      // Back to the pool as designed: open, at rest, unlit.
      st.upgrade.removeAttribute("data-glow");
      st.card.setAttribute("data-open", "");
      tile.removeAttribute("data-hover-button");
      st.ctx?.clearRect(0, 0, st.ctx.canvas.width, st.ctx.canvas.height);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      io.disconnect();
      reduceMq.removeEventListener("change", onReduce);
      for (const st of tiles.values()) {
        st.off();
        clearTimeout(st.reopen);
      }
      tiles.clear();
      renderer?.destroy();
      renderer = null;
    },
    demo(tile, at) {
      const st = tiles.get(tile);
      if (!st) return;
      st.demo = at;
      if (!st.mouse) point(st, at);
    },
  };
}
