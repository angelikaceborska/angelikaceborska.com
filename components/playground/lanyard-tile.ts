import { assetUrl } from "@/components/bar-chart/asset";
import { Lanyard, type Vec } from "./lanyard-physics";
import logotype from "./biobar-logotype.svg";
import textCursor from "./text-cursor.svg";
import { asset } from "./assets";
import "./LanyardTile.css";

// The biobar.ai ID card in the Playground collage: a member card hanging from
// a polyester lanyard, from the Figma preview "image" (847:14660). It is the
// card built for biobar.ai (~/biobar-id-card, Figma 14:7801), moved into a
// tile: the same physics (lanyard-physics.ts) and card, with the strap drawn
// more cheaply (render). Drag the card or the strap and flick it, and it
// swings back to rest. Panning the collage jolts the tile, so the card sways
// the way a real one would. The handle field takes typing (the handle's
// gradient flows as you type) and "Get started" opens biobar.ai's sign-up in
// a new tab.
//
// The collage creates and recycles tiles imperatively, so a tile is plain DOM.
// Everything is laid out and simulated in the Figma frame's px (the original's
// design px) and scaled to the tile, so the swing's tuning holds at any tile
// size. Each copy hangs on its own; one requestAnimationFrame loop runs them
// all, and stops once every card is at rest.

// The tile, in design px, as measured from the Figma preview (260 × 364): the
// card spans 65% of its width (570 of 880), and the clasp hangs 188 below the
// top edge. The preview is a frame from mid-swing; at rest the card hangs
// centred.
export const LANYARD_ARTBOARD = 880;
export const LANYARD_ASPECT = 364 / 260;
const CLASP_Y = 188;
// The strap is pinned well above the tile. The original pins it just above
// the page (40), which here showed the strap's cut end inside the tile when
// the card was dragged sideways. At 200 the end stays out of view at any tilt
// (the strap is 180 wide), and the swing is barely slower (7%).
const ANCHOR: Vec = { x: LANYARD_ARTBOARD / 2, y: -200 };
const STRAP_LENGTH = CLASP_Y - ANCHOR.y;

const BACKGROUND = asset("/playground/lanyard/background.webp"); // the card's gradient, cropped as in the preview
const MOCKUP_SRC = asset("/playground/lanyard/mockup.webp");

/*
 * Geometry of the lanyard mockup (mockup.webp, 832×1248), as in the original.
 * The one image supplies both parts of the rig, so strap and card always match:
 *  - the strap is drawn on a canvas, bent along the simulated rope, by sampling
 *    the straight strap section at the top of the image;
 *  - everything from PENDANT_TOP down (strap loop, D-ring, clasp, card) is a
 *    rigid DOM layer that rotates on the clasp, with the live card content on top.
 */
const SRC_W = 832;
const DESIGN_IMG_W = 1133.984;
const DESIGN_IMG_H = 1700.976;
const K = DESIGN_IMG_W / SRC_W; // design px per source px
const AXIS_SRC_X = 416; // centre line of strap and card
const STRAP_SRC_X = 350;
const STRAP_SRC_W = 132;
const STRAP_TEXTURE_H = 480; // uniform strap rows (0…480) — tiled if the strap is longer
const PENDANT_TOP_SRC = 480;
const PENDANT_BOTTOM_SRC = 1184;
const CARD_TOP = (700 - PENDANT_TOP_SRC) * K; // card face top, below the clasp
const CARD_W = 570;
const CARD_H = 552;
const CARD_ARM = CARD_TOP + CARD_H / 2; // clasp → card centre of mass
const STRAP_GRAB = 12; // screen px either side of the strap that still grab it
const STRAP_STEP = 4; // tile px per drawn piece of strap, at most
const MAX_TURN = 0.06; // radians a piece may turn from the last
const JOINT_OVERLAP = 0.75; // tile px each piece runs on under the next

// The swing the card comes in with: the original's 0.42 radians on its
// shorter strap (228), turned down so the card starts as far to the side.
const SWING_IN = Math.asin((Math.sin(0.42) * (228 + CARD_ARM)) / (STRAP_LENGTH + CARD_ARM));
const GRAVITY = 4300; // lanyard-physics.ts's, in design px/s²

// The pan's jolt: each change of the pan's speed (screen px/s) changes the
// card's by SWAY_GAIN of it in design px/s. Taken at full strength in design
// px, a quick trackpad swipe threw the card past horizontal, as the tile is a
// quarter-size model. In screen px at this gain a brisk swipe or fling swings
// it about 16°, one wheel notch about 3°, the same at every tile size. The
// pan's velocity is smoothed over SWAY_SMOOTH first, as a drag moves it in
// steps (one per pointer event). A jolt upwards is held under UPLIFT ×
// gravity, so a sharp stop never throws the card up on a slack strap.
const SWAY_GAIN = 0.35;
const SWAY_SMOOTH = 0.1; // s
const UPLIFT = 0.7;
const WAKE_DV = 4; // screen px/s of change before a resting card is woken

const COPY = {
  headline: "Share everything you create, sell and stand for from one beautiful mini website.",
  claim: "Claim yours today.",
  handleLabel: "Your handle",
  handlePlaceholder: "you",
  domain: "biobar.ai",
  cta: "Get started",
};
const SIGNUP_URL = "https://biobar.ai/signup";
const HANDLE_PATTERN = /[^a-zA-Z0-9_-]/g;
const FLOW_RATE = 2.6; // 1/s — how quickly the handle's gradient catches up with typing

const markup = `
<img class="ly-bg" src="${BACKGROUND}" alt="" draggable="false">
<div class="ly-rig">
  <canvas class="ly-strap"></canvas>
  <div class="ly-pendant">
    <div class="ly-mockup" style="left:${-AXIS_SRC_X * K}px;width:${DESIGN_IMG_W}px;height:${(PENDANT_BOTTOM_SRC - PENDANT_TOP_SRC) * K}px">
      <img src="${MOCKUP_SRC}" alt="" draggable="false" style="top:${-PENDANT_TOP_SRC * K}px;width:${DESIGN_IMG_W}px;height:${DESIGN_IMG_H}px">
    </div>
    <div class="ly-card" style="left:${-CARD_W / 2}px;top:${CARD_TOP}px;width:${CARD_W}px;height:${CARD_H}px">
      <div class="ly-body">
        <div class="ly-copy">
          <img class="ly-logo" src="${assetUrl(logotype)}" width="150" height="30.7692" alt="biobar.ai" draggable="false">
          <p class="ly-headline">${COPY.headline}<br>${COPY.claim}</p>
        </div>
        <form class="ly-form" novalidate>
          <label class="ly-handle">
            <span class="ly-sr">${COPY.handleLabel}</span>
            <span class="ly-fit">
              <span class="ly-twin" aria-hidden="true">${COPY.handlePlaceholder}</span>
              <input class="ly-input" tabindex="-1" placeholder="${COPY.handlePlaceholder}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" size="1">
            </span>
            <span class="ly-dot">.</span><span class="ly-domain">${COPY.domain}</span>
          </label>
          <button type="submit" class="ly-cta" tabindex="-1">${COPY.cta}</button>
          <img class="ly-caret" src="${assetUrl(textCursor)}" width="30" height="2" alt="" aria-hidden="true">
        </form>
      </div>
    </div>
  </div>
</div>`;

// A tile for the collage's pool. The collage sets its size.
export function createLanyardTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-lanyard";
  el.dataset.kind = "lanyard";
  el.innerHTML = markup;
  return el;
}

/** Catmull-Rom resample of the strap so it bends smoothly between particles. */
function sampleStrap(points: Vec[], spacing: number): Vec[] {
  const out: Vec[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / spacing));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

/**
 * The strap's texture, cut from the mockup and scaled to the tile's canvas
 * px once, so each frame copies it about 1:1. Only the strap column is kept,
 * plus a few rows of overrun past the pendant's top (still plain strap).
 */
const STRAP_OVERRUN = 20;
function makeStrip(img: HTMLImageElement, pxPerSrc: number, dpr: number): HTMLCanvasElement | null {
  const strip = document.createElement("canvas");
  strip.width = Math.max(1, Math.round(STRAP_SRC_W * pxPerSrc * dpr));
  strip.height = Math.max(1, Math.round((STRAP_TEXTURE_H + STRAP_OVERRUN) * pxPerSrc * dpr));
  const ctx = strip.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, STRAP_SRC_X, 0, STRAP_SRC_W, STRAP_TEXTURE_H + STRAP_OVERRUN, 0, 0, strip.width, strip.height);
  return strip;
}

// The mockup is shared by every copy: it textures the strap, and the pendant
// shows it. Loaded when the first lanyard tile is attached.
let mockup: HTMLImageElement | null = null;
let mockupLoad: Promise<void> | null = null;
const loadMockup = () => {
  mockupLoad ??= (async () => {
    const img = new Image();
    img.decoding = "async";
    img.src = MOCKUP_SRC;
    try {
      await img.decode();
      mockup = img;
    } catch {
      // The strap texture failed: show the card anyway rather than nothing,
      // and try again when the next copy is attached. The strap is drawn
      // once the mockup is in (render).
      mockupLoad = null;
    }
  })();
  return mockupLoad;
};

export interface LanyardTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  // The collage's pan, every frame (moving or not): its changes of speed are
  // what jolts the cards.
  pan(x: number, y: number): void;
  // The pan jumped while every tile stayed put on screen (the collage going
  // full screen and back): moves the last pan seen with it, so the jump
  // doesn't jolt the cards.
  shift(dx: number, dy: number): void;
  destroy(): void;
}

interface TileState {
  tile: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  strip: HTMLCanvasElement | null; // the strap's texture at the canvas's scale
  pendant: HTMLElement;
  card: HTMLElement;
  form: HTMLFormElement;
  input: HTMLInputElement;
  twin: HTMLElement;
  lanyard: Lanyard;
  scale: number; // tile px per design px
  dpr: number;
  drag: { id: number; el: HTMLElement; x: number; y: number } | null; // client px
  flow: { phase: number; target: number; frame: number; last: number };
  off: () => void; // removes its listeners
}

export function createLanyardTiles(): LanyardTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();
  let frame = 0;
  let last = 0;
  let destroyed = false;

  // The pan's smoothed velocity (screen px/s), and the change of it the cards
  // haven't felt yet.
  let panX = NaN;
  let panY = NaN;
  let panT = 0;
  let vx = 0;
  let vy = 0;
  let dvx = 0;
  let dvy = 0;

  const build = (st: TileState, startAngle: number) => {
    st.lanyard.reset({ anchor: ANCHOR, strapLength: STRAP_LENGTH, cardArm: CARD_ARM, startAngle });
  };

  const render = (st: TileState) => {
    const { lanyard, ctx, canvas, dpr, scale } = st;
    const angle = lanyard.angle;
    const clasp = lanyard.clasp;
    st.pendant.style.transform = `translate3d(${clasp.x * scale}px,${clasp.y * scale}px,0) rotate(${angle}rad) scale(${scale})`;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pxPerSrc = K * scale; // tile px per mockup px
    if (!st.strip && mockup) st.strip = makeStrip(mockup, pxPerSrc, dpr);
    const strip = st.strip;
    if (!strip) return;

    // Run the strap a few px past the clasp, under the pendant layer, so the
    // seam stays hidden when the card pivots against the strap.
    const tail = 12;
    const strapPoints: Vec[] = lanyard.strap.map((p) => ({ x: p.x, y: p.y }));
    strapPoints.push({ x: clasp.x - Math.sin(angle) * tail, y: clasp.y + Math.cos(angle) * tail });
    // In tile px from here on. The curve is traced at 1px, then cut into
    // straight pieces up to STRAP_STEP long that each turn at most MAX_TURN,
    // so a hanging strap is a few pieces and a bend gets more.
    const fine = sampleStrap(
      strapPoints.map((p) => ({ x: p.x * scale, y: p.y * scale })),
      1,
    );
    const pts: Vec[] = [fine[0]];
    const arc: number[] = [0];
    let along = 0;
    let run = 0; // length of the piece so far
    const d0 = Math.hypot(fine[1].x - fine[0].x, fine[1].y - fine[0].y) || 1;
    let sx = (fine[1].x - fine[0].x) / d0; // the piece's first step
    let sy = (fine[1].y - fine[0].y) / d0;
    for (let j = 1; j < fine.length; j++) {
      const step = Math.hypot(fine[j].x - fine[j - 1].x, fine[j].y - fine[j - 1].y);
      along += step;
      run += step;
      if (j === fine.length - 1) {
        pts.push(fine[j]);
        arc.push(along);
        break;
      }
      const bx = fine[j + 1].x - fine[j].x;
      const by = fine[j + 1].y - fine[j].y;
      const next = Math.hypot(bx, by) || 1;
      // How far the next step turns from the piece's first.
      const turn = Math.atan2(Math.abs(sx * by - sy * bx) / next, (sx * bx + sy * by) / next);
      if (run + next > STRAP_STEP || turn > MAX_TURN) {
        pts.push(fine[j]);
        arc.push(along);
        run = 0;
        sx = bx / next;
        sy = by / next;
      }
    }
    const n = pts.length;
    // Texture is anchored at the clasp so the strap meets the pendant seamlessly.
    const claspArc = arc[n - 1] - tail * scale;

    // Each piece of the strap is the texture's rows for it, copied onto a
    // rotated rectangle at about 1:1. A clipped triangle per half piece, drawn
    // from the full-size mockup, stalled the whole collage in Safari.
    const strapW = STRAP_SRC_W * pxPerSrc;
    const half = strapW / 2;
    const ux: number[] = [];
    const uy: number[] = [];
    const len: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y) || 1e-6;
      ux.push((pts[i + 1].x - pts[i].x) / l);
      uy.push((pts[i + 1].y - pts[i].y) / l);
      len.push(l);
    }
    // Joints are mitred: the pieces either side of one run on by half the
    // strap's width × tan(turn / 2), so their outer corners meet on the
    // curve, plus a little so the joint shows no seam.
    const mitre = (i: number) => {
      if (i <= 0 || i >= n - 1) return 0;
      const sin = Math.abs(ux[i - 1] * uy[i] - uy[i - 1] * ux[i]);
      const cos = ux[i - 1] * ux[i] + uy[i - 1] * uy[i];
      return Math.min((half * sin) / (1 + cos), half) + JOINT_OVERLAP / 2;
    };
    const texH = STRAP_TEXTURE_H * pxPerSrc; // tile px of texture before it repeats
    const maxRow = strip.height / dpr;
    ctx.imageSmoothingQuality = "low";
    for (let i = 0; i < n - 1; i++) {
      if (Math.max(pts[i].y, pts[i + 1].y) < -2 * half) continue; // above the tile
      const back = mitre(i);
      let v = texH - (claspArc - arc[i]) - back;
      v = ((v % texH) + texH) % texH;
      // The last piece runs under the pendant, past the texture's overrun.
      const h = Math.min(back + len[i] + mitre(i + 1), maxRow - v);
      if (h <= 0) continue;
      // Local x runs across the strap, local y down it.
      ctx.setTransform(uy[i] * dpr, -ux[i] * dpr, ux[i] * dpr, uy[i] * dpr, pts[i].x * dpr, pts[i].y * dpr);
      ctx.drawImage(strip, 0, v * dpr, strip.width, h * dpr, -half, -back, strapW, h);
    }
  };

  // A pointer in the tile's design px.
  const local = (st: TileState, clientX: number, clientY: number): Vec => {
    const r = st.tile.getBoundingClientRect();
    return { x: (clientX - r.left) / st.scale, y: (clientY - r.top) / st.scale };
  };

  const tick = (now: number) => {
    frame = 0;
    if (destroyed) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    // The pan's jolt since the last frame, in screen px/s. A resting card
    // ignores one too small to see.
    const jx = dvx;
    const jy = dvy;
    dvx = dvy = 0;
    const felt = Math.hypot(jx, jy) > WAKE_DV;
    let awake = false;
    for (const st of tiles.values()) {
      const { lanyard } = st;
      if (felt || (!lanyard.asleep && (jx || jy))) {
        // A jolt upwards is held under UPLIFT × gravity over the frame.
        const ax = jx * SWAY_GAIN;
        const ay = Math.max(jy * SWAY_GAIN, -UPLIFT * GRAVITY * Math.max(dt, 1 / 120));
        lanyard.accelerate(ax, ay);
      }
      // The tile can move under a held pointer (the pan easing out), so the
      // pointer is placed in it every frame.
      if (st.drag) lanyard.moveDrag(local(st, st.drag.x, st.drag.y));
      if (lanyard.asleep) continue;
      lanyard.update(dt);
      render(st);
      if (!lanyard.asleep) awake = true;
    }
    if (awake) frame = requestAnimationFrame(tick);
    else last = 0;
  };

  const kick = () => {
    if (frame || destroyed) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };

  // ── Claim form ──────────────────────────────────────────────────────────
  /**
   * Each keystroke sends the handle's gradient flowing toward the next whole
   * tile to the right; the phase eases toward that target, so steady typing
   * keeps the colours moving and pausing lets them glide to rest on a whole
   * tile — pink → orange again.
   */
  const flowGradient = (st: TileState, hasText: boolean) => {
    const { flow, input } = st;
    if (!hasText) {
      cancelAnimationFrame(flow.frame);
      Object.assign(flow, { phase: 0, target: 0, frame: 0 });
      input.style.backgroundPositionX = "";
      return;
    }
    if (reduceMq.matches) return;
    // Always land on a whole tile, at least 0.6 of a tile ahead, so steady
    // typing keeps the colours moving instead of stalling near a boundary.
    flow.target = Math.max(flow.target, Math.ceil(flow.phase + 0.6));
    if (flow.frame) return;
    flow.last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - flow.last) / 1000, 0.05);
      flow.last = now;
      flow.phase += (flow.target - flow.phase) * (1 - Math.exp(-FLOW_RATE * dt));
      if (flow.target - flow.phase < 0.002) flow.phase = flow.target;
      // One tile = the image width = 2 × the input's width.
      input.style.backgroundPositionX = `${flow.phase * 2 * input.offsetWidth}px`;
      flow.frame = flow.phase === flow.target ? 0 : requestAnimationFrame(step);
    };
    flow.frame = requestAnimationFrame(step);
  };

  const setHandle = (st: TileState, value: string) => {
    st.input.value = value;
    st.twin.textContent = value || COPY.handlePlaceholder;
    st.form.toggleAttribute("data-typed", value.length > 0);
    flowGradient(st, value.length > 0);
  };

  const endDrag = (st: TileState) => {
    if (!st.drag) return;
    const { el, id } = st.drag;
    st.drag = null;
    st.lanyard.endDrag();
    el.style.cursor = "";
    if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    kick();
  };

  const wire = (st: TileState) => {
    const { canvas, card, form, input } = st;

    const begin = (e: PointerEvent, el: HTMLElement, onCard: boolean) => {
      if (st.drag || (e.pointerType === "mouse" && e.button !== 0)) return;
      const p = local(st, e.clientX, e.clientY);
      if (onCard) {
        st.lanyard.startDrag({ kind: "card", local: st.lanyard.toCardLocal(p) }, p);
      } else {
        // A press beside the strap goes on to the collage, which pans.
        const hit = st.lanyard.nearestStrapPoint(p);
        const reach = (STRAP_SRC_W * K) / 2 + STRAP_GRAB / st.scale;
        if (hit.index < 0 || hit.distance > reach) return;
        st.lanyard.startDrag({ kind: "strap", index: hit.index }, p);
      }
      // A grab goes no further: the collage doesn't pan under it.
      e.stopPropagation();
      e.preventDefault();
      if (document.activeElement instanceof HTMLElement && st.tile.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // synthetic or stale pointer
      }
      st.drag = { id: e.pointerId, el, x: e.clientX, y: e.clientY };
      el.style.cursor = "grabbing";
      kick();
    };

    const onCardDown = (e: PointerEvent) => {
      // The handle field and button behave like normal form controls, and a
      // press on them doesn't pan the collage (its pointer capture would take
      // the focus and the click). At tile size the field's own line is a few
      // px tall, so a press anywhere on its pill goes to the field.
      const target = e.target as Element;
      if (target.closest(".ly-form")) {
        e.stopPropagation();
        if (!target.closest("input, button")) {
          e.preventDefault();
          input.focus({ preventScroll: true });
        }
        return;
      }
      begin(e, card, true);
    };
    const onStrapDown = (e: PointerEvent) => begin(e, canvas, false);
    const onMove = (e: PointerEvent) => {
      if (st.drag?.id !== e.pointerId) return;
      st.drag.x = e.clientX;
      st.drag.y = e.clientY;
      st.lanyard.moveDrag(local(st, e.clientX, e.clientY));
      kick();
    };
    // A cancel on touch is the page taking the swipe as a scroll.
    const onUp = (e: PointerEvent) => {
      if (st.drag?.id === e.pointerId) endDrag(st);
    };

    const onInput = () => {
      const next = input.value.replace(HANDLE_PATTERN, "").slice(0, 64);
      setHandle(st, next);
    };
    const onFocus = () => form.setAttribute("data-focused", "");
    const onBlur = () => form.removeAttribute("data-focused");
    const onSubmit = (e: SubmitEvent) => {
      e.preventDefault();
      const value = input.value.trim();
      const url = value ? `${SIGNUP_URL}?claimedHandle=${encodeURIComponent(value)}` : SIGNUP_URL;
      // A new tab, so the portfolio stays where it was.
      window.open(url, "_blank", "noopener,noreferrer");
    };

    card.addEventListener("pointerdown", onCardDown);
    canvas.addEventListener("pointerdown", onStrapDown);
    for (const el of [card, canvas]) {
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
      el.addEventListener("lostpointercapture", onUp);
    }
    input.addEventListener("input", onInput);
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    form.addEventListener("submit", onSubmit);

    return () => {
      card.removeEventListener("pointerdown", onCardDown);
      canvas.removeEventListener("pointerdown", onStrapDown);
      for (const el of [card, canvas]) {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        el.removeEventListener("lostpointercapture", onUp);
      }
      input.removeEventListener("input", onInput);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("blur", onBlur);
      form.removeEventListener("submit", onSubmit);
    };
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    endDrag(st);
    st.off();
    // It goes back to the pool as new: no handle, no focus.
    if (document.activeElement instanceof HTMLElement && tile.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    setHandle(st, "");
    st.form.removeAttribute("data-focused");
    tile.removeAttribute("data-ready");
  };

  // Once the mockup is in, the rigs fade in, and the cards already waiting
  // swing in as on the original's page load.
  const reveal = () => {
    if (destroyed) return;
    for (const st of tiles.values()) {
      if (st.tile.hasAttribute("data-ready")) continue;
      st.tile.setAttribute("data-ready", "");
      if (!reduceMq.matches && !st.drag) build(st, SWING_IN);
      render(st);
    }
    kick();
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const canvas = tile.querySelector<HTMLCanvasElement>(".ly-strap")!;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const width = parseFloat(tile.style.width);
      const height = parseFloat(tile.style.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const st: TileState = {
        tile,
        canvas,
        ctx,
        strip: null,
        pendant: tile.querySelector(".ly-pendant")!,
        card: tile.querySelector(".ly-card")!,
        form: tile.querySelector(".ly-form")!,
        input: tile.querySelector(".ly-input")!,
        twin: tile.querySelector(".ly-twin")!,
        lanyard: new Lanyard({ anchor: ANCHOR, strapLength: STRAP_LENGTH, cardArm: CARD_ARM }),
        scale: width / LANYARD_ARTBOARD,
        dpr,
        drag: null,
        flow: { phase: 0, target: 0, frame: 0, last: 0 },
        off: () => {},
      };
      st.off = wire(st);
      tiles.set(tile, st);
      // A copy that turns up after the mockup is in hangs at rest at once.
      if (mockup) tile.setAttribute("data-ready", "");
      else loadMockup().then(reveal);
      render(st);
    },
    detach,
    pan(x, y) {
      const now = performance.now();
      const dt = (now - panT) / 1000;
      panT = now;
      const fresh = Number.isNaN(panX) || dt > 0.1 || !(dt > 0);
      const rawX = fresh ? 0 : (x - panX) / dt;
      const rawY = fresh ? 0 : (y - panY) / dt;
      panX = x;
      panY = y;
      if (fresh || reduceMq.matches) {
        vx = vy = 0;
        return;
      }
      const k = 1 - Math.exp(-dt / SWAY_SMOOTH);
      const nx = vx + (rawX - vx) * k;
      const ny = vy + (rawY - vy) * k;
      // The tile moves against the pan (it sits at its world position minus
      // the pan), so the card, lagging behind, gains what the pan gains.
      dvx += nx - vx;
      dvy += ny - vy;
      vx = nx;
      vy = ny;
      if (tiles.size && Math.hypot(dvx, dvy) > WAKE_DV) kick();
    },
    shift(dx, dy) {
      panX += dx;
      panY += dy;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      for (const tile of [...tiles.keys()]) detach(tile);
    },
  };
}
