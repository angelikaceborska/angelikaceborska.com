import "./CamerallTile.css";

// The Camerall icon tile in the Playground collage: the Camerall mark on an
// app icon that spins through three faces (black, white, blue glass), after
// Angelika's animation reference, a screen recording of an icon spinning
// that way, measured frame by frame. The collage creates and recycles tiles
// imperatively, so this builds plain DOM, like logo-tile.ts.
//
// The icon turns about its vertical middle like a card, a new face every
// second, but not as a rigid card: its two halves turn apart. Each face's
// left half comes round first, from behind, and slows as it faces the
// viewer. Its right half shows for a moment as a thin line down the middle,
// edge-on with its outer edge towards the viewer, then swings in. They line
// up as the face looks straight out (790ms in), and turn on slowly together,
// left side nearer. Then the left half whips away towards the viewer, and
// the right half follows it out behind. LEFT and RIGHT are those turns, in
// degrees (+ is the left side nearer), read off the recording. The next face
// starts as the left half leaves, so the halves of two faces pass each other
// at the middle. The halves keep the hold's slow turn and lean, which reads
// as jelly.
//
// Each half is its own layer, turned by rotateY under the icon's
// perspective, and the browser sorts them in depth (preserve-3d). The turns
// were read off the halves' widths through a perspective of 2.1 half-icons
// (READ_D), but the recording's edges flare far less than that would: a
// half edge-on and pointing at the viewer is about 1.2 times the icon's
// height there, not 1.9. So the halves turn under a perspective of DRAW_D,
// which flares their edges that much, and each is stretched sideways
// (scaleX after the turn) back to the width it had in the recording. A half
// that has turned past edge-on shows its back, which is hidden, so it is
// simply gone until its next turn.
//
// In the recording a face's mark is out of focus as it turns in, a soft blob
// at first, and comes into focus as the face settles, the side that turns
// in last last. As the face leaves, the left half's mark blurs again as it
// whips away, while the right half stays sharp to the end. The icon's
// outline stays sharp throughout. LEFT_BLUR and RIGHT_BLUR are those blurs,
// read off the recording: 0 sharp, 0.5 blurred by 1 icon unit (of 100) and
// 1 by 3. Each face comes in those three focuses (scripts/camerall-faces.py
// bakes them), and a half cross-fades between them, so nothing is blurred
// live.
//
// The whole spin is one WAAPI track per half, sampled from the curves and
// looped every three seconds, so it runs on the compositor with no script.
// Every copy's tracks share one start time, so copies show the same moment.
// A copy plays only while some of it is on screen. With reduced motion it
// doesn't spin, and shows its black face.

export const CAMERALL_ARTBOARD = 200;

const FACES = ["black", "white", "blue"] as const;
const STEP_MS = 1000; // a new face every second
const CYCLE_MS = STEP_MS * FACES.length;
const SAMPLE_MS = 1000 / 60;
const GONE = 91; // past edge-on, its back to the viewer: hidden
// Perspectives, in half-icons: the one the turns were read through, and the
// one they are drawn under (CamerallTile.css: 6 × 62px).
const READ_D = 2.1;
const DRAW_D = 6;

// Each half's turn over one face, [ms from the face's start, degrees], read
// off the recording at 30fps.
const LEFT: [number, number][] = [
  [130, -90], [167, -74], [200, -69], [267, -56.5], [300, -49], [333, -42], [367, -34],
  [400, -27.6], [433, -22.6], [467, -18.4], [500, -15], [533, -12.2], [567, -9.5],
  [600, -6.6], [667, -3.6], [733, -1.6], [790, 0], [833, 3], [867, 6.4], [900, 10.5],
  [933, 15], [967, 29], [1000, 45], [1033, 58.5], [1067, 70.3], [1100, 78.7],
  [1133, 84], [1167, 86.8], [1200, 88.9], [1240, 90],
];
const RIGHT: [number, number][] = [
  [290, -90], [333, -88.9], [367, -87], [400, -84.9], [433, -83.5], [467, -70], [500, -56],
  [533, -41.5], [567, -24], [600, -15.3], [633, -11], [667, -7.7], [700, -3.9], [733, -1.6],
  [790, 0], [833, 1.6], [900, 3.6],
  [967, 6.5], [1033, 9.5], [1100, 14.9], [1167, 23.4], [1233, 34.8], [1300, 52.7],
  [1333, 61.9], [1367, 69.5], [1403, 90],
];

// Each half's blur over one face, [ms from the face's start, 0–1].
const LEFT_BLUR: [number, number][] = [
  [130, 1], [400, 1], [433, 0.93], [500, 0.62], [567, 0.35], [633, 0.18], [700, 0.06],
  [767, 0], [900, 0], [967, 0.45], [1033, 0.85], [1100, 1], [1240, 1],
];
const RIGHT_BLUR: [number, number][] = [
  [290, 1], [500, 1], [567, 0.8], [633, 0.5], [700, 0.27], [767, 0.08], [833, 0], [1403, 0],
];

// A monotone cubic through the knots (Fritsch–Carlson), so the turn never
// doubles back between them.
function monotone(knots: [number, number][]) {
  const n = knots.length;
  const xs = knots.map((k) => k[0]);
  const ys = knots.map((k) => k[1]);
  const d = xs.slice(0, -1).map((x, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - x));
  const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = Math.min(1, Math.max(0, (x - xs[i]) / h));
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
    );
  };
}

interface Track {
  turn: Keyframe[];
  blur1: Keyframe[]; // the opacity of the face blurred by 1 unit
  blur2: Keyframe[]; // and of the face blurred by 3, over it
}

// How much to stretch a half turned `deg` sideways, so that under DRAW_D it
// is as wide as it was under READ_D. `side` is 1 for a left half, whose
// outer edge comes nearer as the angle grows, and -1 for a right half.
function stretch(deg: number, side: number) {
  const z = side * Math.sin((deg * Math.PI) / 180); // its outer edge's depth
  return (READ_D * (DRAW_D - z)) / (DRAW_D * (READ_D - z));
}

// One half's track over the whole cycle, for the face that starts `delay`
// into it: the turn, then gone until the next. Halfway through the gap it
// jumps from one side's GONE to the other's, unseen.
function track(knots: [number, number][], blurs: [number, number][], side: number, delay: number): Track {
  const angle = monotone(knots);
  const blurAt = monotone(blurs);
  const start = knots[0][0];
  const end = knots[knots.length - 1][0];
  const flip = (start + CYCLE_MS + end) / 2;
  const rel = (t: number) => (((t - delay) % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
  const at = (t: number) => {
    const r = rel(t);
    if (r >= start && r <= end) return angle(r);
    return r > end && r < flip ? GONE : -GONE;
  };
  const blur = (t: number) => {
    const r = rel(t);
    return r >= start && r <= end ? Math.min(1, Math.max(0, blurAt(r))) : 1;
  };
  // The times to sample: the turn every frame, its ends, and the cycle's.
  const times = new Set<number>([0, CYCLE_MS]);
  for (let r = start; r < end; r += SAMPLE_MS) times.add((r + delay) % CYCLE_MS);
  times.add((end + delay) % CYCLE_MS);
  const jump = (flip + delay) % CYCLE_MS;
  const sorted = [...times].filter((t) => Math.abs(t - jump) > 0.01).sort((a, b) => a - b);
  const turn: Keyframe[] = [];
  const blur1: Keyframe[] = [];
  const blur2: Keyframe[] = [];
  for (const t of sorted) {
    if (turn.length && t > jump && (turn[turn.length - 1].offset as number) < jump / CYCLE_MS) {
      // Both sides of the jump, at one offset.
      turn.push({ offset: jump / CYCLE_MS, transform: `scaleX(1) rotateY(${GONE}deg)` });
      turn.push({ offset: jump / CYCLE_MS, transform: `scaleX(1) rotateY(${-GONE}deg)` });
    }
    const a = at(t);
    const sx = Math.abs(a) >= GONE ? 1 : stretch(a, side);
    turn.push({ offset: t / CYCLE_MS, transform: `scaleX(${sx.toFixed(4)}) rotateY(${a.toFixed(2)}deg)` });
    const b = blur(t);
    blur1.push({ offset: t / CYCLE_MS, opacity: Number(Math.min(1, 2 * b).toFixed(3)) });
    blur2.push({ offset: t / CYCLE_MS, opacity: Number(Math.max(0, 2 * b - 1).toFixed(3)) });
  }
  return { turn, blur1, blur2 };
}

// Every half's track, face by face: [left, right]. The brand portal tile's
// Logo card spins the same icon (brand-tile.ts).
export const CAMERALL_CYCLE_MS = CYCLE_MS;
export const CAMERALL_TRACKS = FACES.map((_, k) => [
  track(LEFT, LEFT_BLUR, 1, k * STEP_MS),
  track(RIGHT, RIGHT_BLUR, -1, k * STEP_MS),
]);

const half = (face: string, side: "l" | "r") =>
  `<i class="cl-half cl-${side}" data-face="${face}"><i class="cl-blur cl-b1"></i><i class="cl-blur cl-b2"></i></i>`;

const MARKUP = `
<div class="cl">
  <div class="cl-icon">${FACES.map((f) => half(f, "l") + half(f, "r")).join("")}</div>
</div>`;

// A tile for the collage's pool. The collage sets its size and --cl-scale.
export function createCamerallTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-camerall";
  el.dataset.kind = "camerall";
  el.innerHTML = MARKUP;
  return el;
}

export interface CamerallTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

export function createCamerallTiles(): CamerallTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, Animation[]>();
  // The start every copy's tracks share, set by the first.
  let epoch: number | null = null;

  const play = (anims: Animation[]) => {
    if (epoch === null) epoch = Number(document.timeline.currentTime ?? 0);
    for (const a of anims) {
      a.play();
      a.startTime = epoch;
    }
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const anims = tiles.get(e.target as HTMLElement);
      if (!anims) continue;
      if (e.isIntersecting) play(anims);
      else for (const a of anims) a.pause();
    }
  });

  const detach = (tile: HTMLElement) => {
    const anims = tiles.get(tile);
    if (!anims) return;
    tiles.delete(tile);
    io.unobserve(tile);
    for (const a of anims) a.cancel();
  };

  return {
    attach(tile) {
      if (tiles.has(tile) || reduceMq.matches) return;
      const anims: Animation[] = [];
      const halves = tile.querySelectorAll<HTMLElement>(".cl-half");
      halves.forEach((el, i) => {
        const t = CAMERALL_TRACKS[Math.floor(i / 2)][i % 2];
        const timing = { duration: CYCLE_MS, iterations: Infinity };
        const turn = el.animate(t.turn, timing);
        const blur1 = el.querySelector(".cl-b1")!.animate(t.blur1, timing);
        const blur2 = el.querySelector(".cl-b2")!.animate(t.blur2, timing);
        for (const a of [turn, blur1, blur2]) {
          a.pause();
          anims.push(a);
        }
      });
      tiles.set(tile, anims);
      io.observe(tile);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
      io.disconnect();
    },
  };
}
