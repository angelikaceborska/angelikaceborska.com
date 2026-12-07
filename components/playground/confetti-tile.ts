import { assetUrl } from "@/components/bar-chart/asset";
import handImg from "./hand.svg";
import "./ConfettiTile.css";

// The Celebrate tile in the Playground collage: Bencho's "Confetti" block.
// It is under the Bencho Pro licence: use it in anything you build, but don't
// redistribute the block itself (bencho.dev/licence#pro).
//
// The collage creates and recycles tiles imperatively, so the block's React
// component is rebuilt here as plain DOM, like folder-tile.ts. The physics,
// the shapes, the palettes and every number are the block's, and so are its
// comments below. What differs:
// - The block is laid out on its own 300 × 280 frame and scaled to the tile
//   by --cft-scale. Its canvas is sized to the tile as it shows on screen
//   (the frame × the scale × the screen's density, capped at 2 as in the
//   block), so the paper stays sharp at every tile size.
// - The icon is Lucide's party-popper (ISC, from lucide-react, which the
//   site already has), inlined, since a plain-DOM tile can't render the
//   React one.
// - The button is out of the tab order, as the dock's and the cart's are:
//   the collage is one image to assistive tech.
// - Each copy throws its own paper. A copy that goes back to the pool drops
//   its burst.
//
// confetti-demo.ts plays the tile on a loop with the folder's hand cursor.

/* ══ Confetti ═════════════════════════════════════════════
   One button. Press it and a burst of paper leaves the top of it,
   climbs, spreads, and drifts down across the block, flipping as it
   goes.

   ── PAPER, NOT PARTICLES ────────────────────────────────
   Each piece is thrown up at an angle inside the spread, then air
   takes the speed off it and gravity takes over; once it is falling
   it slows to a drift and sways side to side. It also FLIPS: a
   strip of paper turning over shows its edge, so each piece's
   height is the cosine of its own spin. That flip is most of what
   makes it read as confetti rather than as dots.

   ── IT COSTS NOTHING AT REST ────────────────────────────
   The canvas is drawn only while a piece is still in the air; the
   loop stops on the frame the last one leaves, so a wall holding
   several of these runs nothing until one is pressed. Presses
   stack: a second burst joins the first.

   ── COLOUR, OR MONO ─────────────────────────────────────
   Mono is ink and paper, like the rest of the bench: the theme's
   own ink, read off the block, at a handful of strengths — black
   and greys in light, white and greys in dark. It reads as a
   celebration without pulling the eye off every other block.
   It ships in colour — confetti is the one block where colour is
   the point — and Mono is the switch. */

/* tight to what a burst needs: the wall draws a block by its longest
   side, so air here was the button drawn small on the wall */
const W = 300;
const H = 280;

export const CONFETTI_ARTBOARD = W;
export const CONFETTI_ASPECT = H / W;

// The block's props, at its defaults. MONO is its palette switch.
const AMOUNT = 90;
const SPREAD = 90;
const MONO_PAPER = false;

/* mono is the ink at these strengths */
const MONO = [1, 0.78, 0.55, 0.36, 0.2];
/* cheerful, and every colour at about the same lightness, so a burst
   reads as one palette rather than a box of crayons: coral, amber,
   teal, blue, violet, pink. Full-strength brights read as a
   children's party; muted earths read as a wake */
// The block's colours were ["#ff6f45", "#ffb21a", "#22c49a", "#3d9ef5",
// "#8d6cf6", "#f2588f"]. Here the paper is cut from Angelika's palette
// instead: Olive Martini, Baby Blue, Rose Latte, Blazing Orange, Wine Bar and
// Neon Fuchsia. Its swatch sheet gives only Olive Martini's hex (the rest
// repeat a placeholder), so the others are sampled from the swatches.
const COLOUR = ["#92993d", "#c1d6f1", "#ffcfed", "#f7704b", "#651a31", "#fe97fc"];

/* the shapes a burst is cut from, and how often each turns up:
   paper, mostly — strips and squares — with dots and the odd curled
   ribbon. Stars, moons, zigzags and the rest were tried and made it
   a children's party */
const KINDS = [
  ["strip", 44],
  ["square", 26],
  ["dot", 18],
  ["curl", 12],
] as const;
type Kind = (typeof KINDS)[number][0];
const TOTAL = KINDS.reduce((a, [, w]) => a + w, 0);
const pickKind = (): Kind => {
  let r = Math.random() * TOTAL;
  for (const [k, w] of KINDS) {
    if ((r -= w) < 0) return k;
  }
  return "strip";
};

/* every piece carries a number of its own, v (0..1), that bends its
   shape — a strip's length and width, a square's size, a curl's
   swing — so no two in a burst come out the same */
type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  vspin: number;
  turn: number;
  vturn: number;
  s: number;
  v: number;
  kind: Kind;
  color: string;
  alpha: number;
  sway: number;
};

/* one piece, centred on the origin, about s across */
const draw = (g: CanvasRenderingContext2D, p: Piece) => {
  const s = p.s,
    h = s / 2,
    v = p.v;
  g.beginPath();
  switch (p.kind) {
    case "strip": {
      const w = s * (0.35 + v * 0.3),
        l = s * (1.1 + v * 1.1);
      g.fillRect(-w / 2, -l / 2, w, l);
      return;
    }
    case "square": {
      const a = s * (0.75 + v * 0.35);
      g.fillRect(-a / 2, -a / 2, a, a);
      return;
    }
    case "dot":
      g.arc(0, 0, h * (0.6 + v * 0.35), 0, Math.PI * 2);
      g.fill();
      return;
    case "curl": {
      /* a short ribbon with a turn in it, swung one way or the other */
      const k = (v < 0.5 ? -1 : 1) * (0.6 + Math.abs(v - 0.5) * 1.4);
      g.lineWidth = s * 0.22;
      g.lineCap = "round";
      g.moveTo(-s, 0);
      g.bezierCurveTo(-s * 0.4, -s * k, s * 0.4, s * k, s, 0);
      g.stroke();
      return;
    }
  }
};

// Lucide's party-popper at the block's 18px and stroke 2.
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M5.8 11.3 2 22l10.7-3.79"/>
  <path d="M4 3h.01"/>
  <path d="M22 8h.01"/>
  <path d="M15 2h.01"/>
  <path d="M22 20h.01"/>
  <path d="m22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10"/>
  <path d="m22 13-.82-.33c-.86-.34-1.82.2-1.98 1.11c-.11.7-.72 1.22-1.43 1.22H17"/>
  <path d="m11 2 .33.82c.34.86-.2 1.82-1.11 1.98C9.52 4.9 9 5.52 9 6.23V7"/>
  <path d="M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z"/>
</svg>`;

const markup = `
<div class="cft">
  <canvas class="cft-canvas" aria-hidden="true"></canvas>
  <button type="button" tabindex="-1" class="cft-btn">${ICON}Celebrate</button>
  <img class="cft-hand" src="${assetUrl(handImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --cft-scale.
export function createConfettiTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-confetti";
  el.dataset.kind = "confetti";
  el.innerHTML = markup;
  return el;
}

// True when a pointer lands on the button, which the collage must not turn
// into a drag (its pointer capture would swallow the click).
export function isConfettiControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(".cft-btn") !== null;
}

export interface ConfettiTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

interface TileState {
  canvas: HTMLCanvasElement;
  btn: HTMLButtonElement;
  pieces: Piece[];
  raf: number;
  side: number;
  off: () => void;
}

export function createConfettiTiles(): ConfettiTiles {
  const tiles = new Map<HTMLElement, TileState>();

  const loop = (st: TileState) => {
    const c = st.canvas;
    const g = c.getContext("2d");
    if (!g || st.raf) return;
    // The block's density, capped at 2, times the tile's scale.
    const k = c.getBoundingClientRect().width / W || 1;
    const px = Math.min(2, window.devicePixelRatio || 1) * k;
    const bw = Math.round(W * px);
    const bh = Math.round(H * px);
    if (c.width !== bw || c.height !== bh) {
      c.width = bw;
      c.height = bh;
    }
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(3, (now - prev) / 16.67);
      prev = now;
      g.setTransform(px, 0, 0, px, 0, 0);
      g.clearRect(0, 0, W, H);
      const live: Piece[] = [];
      for (const p of st.pieces) {
        /* air first, then gravity; a falling piece settles to a drift */
        p.vx *= Math.pow(0.965, dt);
        p.vy = p.vy * Math.pow(0.975, dt) + 0.26 * dt;
        if (p.vy > 2.4) p.vy = 2.4 + (p.vy - 2.4) * Math.pow(0.9, dt);
        p.sway += 0.06 * dt;
        p.x += (p.vx + Math.sin(p.sway) * (p.vy > 0 ? 0.6 : 0)) * dt;
        p.y += p.vy * dt;
        p.spin += p.vspin * dt;
        p.turn += p.vturn * dt;
        if (p.y - 20 > H || p.x < -40 || p.x > W + 40) continue;
        live.push(p);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.spin);
        /* the flip: a strip turning over shows its edge */
        g.scale(1, Math.cos(p.turn));
        g.fillStyle = g.strokeStyle = p.color;
        g.globalAlpha = p.alpha;
        draw(g, p);
        g.restore();
      }
      st.pieces = live;
      if (live.length) st.raf = requestAnimationFrame(tick);
      else {
        g.clearRect(0, 0, W, H);
        st.raf = 0;
      }
    };
    st.raf = requestAnimationFrame(tick);
  };

  const burst = (st: TileState) => {
    const b = st.btn,
      c = st.canvas;
    /* from the top of the button, in the block's own pixels. The button
       is mid-block, so the throw is softer than a burst from the foot
       of it: the peak stays inside the frame */
    const cr = c.getBoundingClientRect(),
      br = b.getBoundingClientRect();
    const k = cr.width / W || 1;
    const ox = (br.left + br.width / 2 - cr.left) / k;
    const oy = (br.top - cr.top) / k + 4;
    const mono = MONO_PAPER;
    const ink = getComputedStyle(c).color;
    const half = (SPREAD / 2) * (Math.PI / 180);
    for (let i = 0; i < AMOUNT; i++) {
      const a = -Math.PI / 2 + (Math.random() * 2 - 1) * half;
      const v = 5.5 + Math.random() * 5.5;
      const kind = pickKind();
      st.pieces.push({
        x: ox + (Math.random() - 0.5) * 24,
        y: oy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        spin: Math.random() * Math.PI,
        vspin: (Math.random() - 0.5) * 0.3,
        turn: Math.random() * Math.PI,
        vturn: 0.08 + Math.random() * 0.14,
        s: 9 + Math.random() * 5,
        v: Math.random(),
        kind,
        color: mono ? ink : COLOUR[Math.floor(Math.random() * COLOUR.length)],
        alpha: mono ? MONO[Math.floor(Math.random() * MONO.length)] : 1,
        sway: Math.random() * Math.PI * 2,
      });
    }
    loop(st);
    /* the button hops: up with a tilt, back past level, a squash on
       landing. It leans the other way each press, and the animation is
       restarted rather than queued, so a quick double press hops twice */
    st.side = -st.side;
    b.style.setProperty("--cft-side", String(st.side));
    b.removeAttribute("data-hop");
    void b.offsetWidth;
    b.setAttribute("data-hop", "");
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    st.off();
    cancelAnimationFrame(st.raf);
    st.raf = 0;
    st.pieces = [];
    st.canvas.getContext("2d")?.clearRect(0, 0, st.canvas.width, st.canvas.height);
    st.btn.removeAttribute("data-hop");
    if (document.activeElement === st.btn) st.btn.blur();
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const st: TileState = {
        canvas: tile.querySelector<HTMLCanvasElement>(".cft-canvas")!,
        btn: tile.querySelector<HTMLButtonElement>(".cft-btn")!,
        pieces: [],
        raf: 0,
        side: 1,
        off: () => {},
      };
      const onClick = () => burst(st);
      const onHopEnd = () => st.btn.removeAttribute("data-hop");
      st.btn.addEventListener("click", onClick);
      st.btn.addEventListener("animationend", onHopEnd);
      st.off = () => {
        st.btn.removeEventListener("click", onClick);
        st.btn.removeEventListener("animationend", onHopEnd);
      };
      tiles.set(tile, st);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
    },
  };
}
