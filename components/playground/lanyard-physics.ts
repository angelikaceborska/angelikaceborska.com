/**
 * Position-based (Verlet) simulation of a lanyard: a polyester strap pinned at
 * its top end, with a card hanging from a clasp at the bottom.
 *
 * - The strap is a chain of light particles held together by distance
 *   constraints, plus a one-sided "bending" constraint that stops the fabric
 *   folding back on itself (a real strap is stiff enough to curve, not kink).
 * - The card is a rigid body reduced to two particles: the clasp (where the
 *   strap attaches) and the card's centre of mass. The link between them is
 *   rigid, so the card's angle is the angle of that link — it pivots freely on
 *   the clasp exactly like a card on a D-ring.
 * - Dragging is a constraint too, so whatever the pointer does is turned into
 *   particle velocity by Verlet integration: letting go mid-flick sends the
 *   card flying with the pointer's momentum, then gravity and air drag bring it
 *   back to rest.
 *
 * All units are CSS pixels and seconds. The module is framework-free so it can
 * be unit-tested without a DOM.
 *
 * Copied from the biobar.ai ID card build (~/biobar-id-card,
 * src/lanyardPhysics.ts) for the Playground collage's lanyard tile
 * (lanyard-tile.ts), which simulates it in the Figma frame's px and scales it
 * to the tile, so the tuning below holds as is. The one addition is
 * `accelerate`, for the collage's pan. Later changes to the original don't
 * carry over.
 */

export type Vec = { x: number; y: number };

type Particle = {
  x: number;
  y: number;
  px: number; // previous position — Verlet velocity is (x - px) / dt
  py: number;
  w: number; // inverse mass (0 = pinned)
};

export type LanyardConfig = {
  anchor: Vec;
  /** Strap length from the anchor to the clasp. */
  strapLength: number;
  /** Distance from the clasp to the card's centre of mass. */
  cardArm: number;
  segments?: number;
  /** Initial swing angle in radians (0 = hanging straight down). */
  startAngle?: number;
};

export type Grab =
  | { kind: "card"; local: Vec } // point in the card's frame, relative to the clasp
  | { kind: "strap"; index: number };

const GRAVITY = 4300; // px/s² — tuned by feel: a slow, floaty swing (6200 felt snappier)
const AIR_DRAG = 0.3; // 1/s — exponential velocity decay (lower = swings for longer)
// Extra damping that only kicks in when a particle is moving slowly, like the
// clasp rubbing in the D-ring: big swings keep their float, but the last few
// pixels settle in seconds instead of twitching for half a minute. (Viscous,
// so the card still comes to rest exactly at the centre.)
const SETTLE_DRAG = 2.2; // 1/s at standstill, fading to 0 by SETTLE_SPEED
const SETTLE_SPEED = 80; // px/s
const MAX_SPEED = 9000; // px/s — keeps wild flicks from tunnelling off-screen
const ITERATIONS = 24;
const STEP = 1 / 120;
const MAX_STEPS_PER_FRAME = 6;
const MIN_BEND = 1.8; // min distance between i and i+2, in segment lengths (≤ ~52° per joint)
// The strap loop is stitched round the D-ring, so strap and card can't fold flat
// against each other: keep at least this angle between them at the clasp.
const MIN_CLASP_ANGLE = (115 * Math.PI) / 180;
// A real strap is far lighter than the card, but large mass ratios make the
// iterative solver converge slowly and the strap visibly stretch. 1:8 still
// reads as "light fabric, heavy card".
const STRAP_MASS = 0.12;
const CLASP_MASS = 0.3;
const CARD_MASS = 1;
const DRAG_STIFFNESS = 0.45;
const SLEEP_SPEED = 0.6; // px/s
const SLEEP_STEPS = 90;

/**
 * Rubber-band overshoot (as on iOS scroll views): past the limit, every extra
 * pixel of pointer travel moves the target less, approaching `range`.
 */
function rubberBand(overshoot: number, range: number) {
  return (1 - 1 / ((overshoot * 0.55) / range + 1)) * range;
}

export class Lanyard {
  readonly particles: Particle[] = [];
  private segLen = 0;
  private cardArm = 0;
  private claspBend = 0; // min strap→card distance across the clasp joint
  private accumulator = 0;
  private stillSteps = 0;
  private grab: Grab | null = null;
  private target: Vec = { x: 0, y: 0 };
  private stepTarget: Vec = { x: 0, y: 0 }; // target eased across this frame's substeps
  asleep = false;

  constructor(config: LanyardConfig) {
    this.reset(config);
  }

  /** Lay the lanyard out in a straight line from the anchor, at rest. */
  reset({ anchor, strapLength, cardArm, segments = 16, startAngle = 0 }: LanyardConfig) {
    this.particles.length = 0;
    this.segLen = strapLength / segments;
    this.cardArm = cardArm;
    this.claspBend = Math.sqrt(
      this.segLen ** 2 + cardArm ** 2 - 2 * this.segLen * cardArm * Math.cos(MIN_CLASP_ANGLE),
    );
    const dx = Math.sin(startAngle);
    const dy = Math.cos(startAngle);
    for (let i = 0; i <= segments; i++) {
      const d = i * this.segLen;
      const x = anchor.x + dx * d;
      const y = anchor.y + dy * d;
      const w = i === 0 ? 0 : 1 / (i === segments ? CLASP_MASS : STRAP_MASS);
      this.particles.push({ x, y, px: x, py: y, w });
    }
    const d = strapLength + cardArm;
    const x = anchor.x + dx * d;
    const y = anchor.y + dy * d;
    this.particles.push({ x, y, px: x, py: y, w: 1 / CARD_MASS });
    this.accumulator = 0;
    this.grab = null;
    this.wake();
  }

  /** Move the pinned end without disturbing the rest (e.g. on resize). */
  translate(dx: number, dy: number) {
    for (const p of this.particles) {
      p.x += dx;
      p.y += dy;
      p.px += dx;
      p.py += dy;
    }
    this.wake();
  }

  get anchor(): Vec {
    return this.particles[0];
  }

  get clasp(): Vec {
    return this.particles[this.particles.length - 2];
  }

  get card(): Vec {
    return this.particles[this.particles.length - 1];
  }

  /** Strap points from the anchor down to the clasp. */
  get strap(): Particle[] {
    return this.particles.slice(0, -1);
  }

  get strapSegmentLength() {
    return this.segLen;
  }

  /** Card rotation in radians; 0 when it hangs straight down. */
  get angle() {
    const a = this.clasp;
    const b = this.card;
    return Math.atan2(a.x - b.x, b.y - a.y);
  }

  get isDragging() {
    return this.grab !== null;
  }

  /** Convert a world point to the card's frame (relative to the clasp). */
  toCardLocal(p: Vec): Vec {
    const a = this.angle;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const dx = p.x - this.clasp.x;
    const dy = p.y - this.clasp.y;
    return { x: dx * c + dy * s, y: -dx * s + dy * c };
  }

  /** Index of the strap particle nearest to `p`, with its distance. */
  nearestStrapPoint(p: Vec) {
    let best = -1;
    let bestDist = Infinity;
    // Skip the pinned anchor — there's nothing to drag there.
    for (let i = 1; i < this.particles.length - 1; i++) {
      const q = this.particles[i];
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return { index: best, distance: bestDist };
  }

  startDrag(grab: Grab, pointer: Vec) {
    this.grab = grab;
    this.target = { ...pointer };
    this.stepTarget = { ...pointer };
    this.wake();
  }

  moveDrag(pointer: Vec) {
    this.target = { ...pointer };
    this.wake();
  }

  endDrag() {
    this.grab = null;
  }

  wake() {
    this.asleep = false;
    this.stillSteps = 0;
  }

  /**
   * Change every free particle's velocity by (dvx, dvy) px/s at once: how the
   * lanyard feels its frame being jolted (the opposite of the frame's own
   * change of velocity), seen from inside the frame.
   */
  accelerate(dvx: number, dvy: number) {
    for (const p of this.particles) {
      if (p.w === 0) continue;
      p.px -= dvx * STEP;
      p.py -= dvy * STEP;
    }
    this.wake();
  }

  /** Advance the simulation by `elapsed` seconds of wall-clock time. */
  update(elapsed: number) {
    if (this.asleep) return;
    this.accumulator += Math.min(elapsed, STEP * MAX_STEPS_PER_FRAME);
    const steps = Math.floor(this.accumulator / STEP);
    // Pointer events arrive once per frame but the solver runs several
    // substeps; spread the pointer's move across them so the card's velocity
    // matches the hand's when it is let go (otherwise flicks lose momentum).
    const from = { ...this.stepTarget };
    for (let i = 1; i <= steps; i++) {
      this.stepTarget = {
        x: from.x + (this.target.x - from.x) * (i / steps),
        y: from.y + (this.target.y - from.y) * (i / steps),
      };
      this.step(STEP);
      this.accumulator -= STEP;
    }
  }

  private step(dt: number) {
    const drag = Math.exp(-AIR_DRAG * dt);
    const maxMove = MAX_SPEED * dt;
    let fastest = 0;

    for (const p of this.particles) {
      if (p.w === 0) continue;
      let vx = (p.x - p.px) * drag;
      let vy = (p.y - p.py) * drag;
      const v = Math.hypot(vx, vy);
      if (v > maxMove) {
        vx *= maxMove / v;
        vy *= maxMove / v;
      } else if (!this.grab) {
        const slowness = Math.max(0, 1 - v / dt / SETTLE_SPEED);
        const settle = Math.exp(-SETTLE_DRAG * slowness * dt);
        vx *= settle;
        vy *= settle;
      }
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + GRAVITY * dt * dt;
    }

    const target = this.grab ? this.reachableTarget(this.grab) : null;
    const strapEnd = this.particles.length - 2;

    for (let it = 0; it < ITERATIONS; it++) {
      for (let i = 0; i < strapEnd; i++) {
        this.distance(this.particles[i], this.particles[i + 1], this.segLen, false);
      }
      for (let i = 0; i < strapEnd - 1; i++) {
        this.distance(this.particles[i], this.particles[i + 2], this.segLen * MIN_BEND, true);
      }
      this.distance(this.clasp as Particle, this.card as Particle, this.cardArm, false);
      this.distance(this.particles[strapEnd - 1], this.card as Particle, this.claspBend, true);
      if (this.grab && target) this.applyDrag(this.grab, target);
    }

    for (const p of this.particles) {
      fastest = Math.max(fastest, Math.hypot(p.x - p.px, p.y - p.py) / dt);
    }

    if (!this.grab && fastest < SLEEP_SPEED) {
      if (++this.stillSteps > SLEEP_STEPS) {
        this.asleep = true;
        for (const p of this.particles) {
          p.px = p.x;
          p.py = p.y;
        }
      }
    } else {
      this.stillSteps = 0;
    }
  }

  /** Mass-weighted distance constraint; `minOnly` lets the pair move apart freely. */
  private distance(a: Particle, b: Particle, rest: number, minOnly: boolean) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    if (minOnly && d >= rest) return;
    const wSum = a.w + b.w;
    if (wSum === 0) return;
    const k = (d - rest) / (d * wSum);
    a.x += dx * k * a.w;
    a.y += dy * k * a.w;
    b.x -= dx * k * b.w;
    b.y -= dy * k * b.w;
  }

  /**
   * The strap doesn't stretch, so a pointer dragged beyond the lanyard's reach
   * is followed with rubber-band resistance instead of being matched exactly.
   */
  private reachableTarget(grab: Grab): Vec {
    const a = this.anchor;
    const reach =
      grab.kind === "strap"
        ? grab.index * this.segLen
        : (this.particles.length - 2) * this.segLen + Math.hypot(grab.local.x, grab.local.y);
    const dx = this.stepTarget.x - a.x;
    const dy = this.stepTarget.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= reach || dist === 0) return this.stepTarget;
    const r = reach + rubberBand(dist - reach, Math.max(reach * 0.25, 40));
    return { x: a.x + (dx / dist) * r, y: a.y + (dy / dist) * r };
  }

  private applyDrag(grab: Grab, target: Vec) {
    if (grab.kind === "strap") {
      const p = this.particles[grab.index];
      p.x += (target.x - p.x) * DRAG_STIFFNESS;
      p.y += (target.y - p.y) * DRAG_STIFFNESS;
      return;
    }
    // The grabbed point is a fixed blend of clasp and card centre (plus a
    // sideways offset), so solve for the smallest moves of both particles
    // that bring it onto the pointer — off-centre grabs twist the card.
    const clasp = this.clasp as Particle;
    const card = this.card as Particle;
    const ux = (card.x - clasp.x) / this.cardArm;
    const uy = (card.y - clasp.y) / this.cardArm;
    const gx = clasp.x + ux * grab.local.y + uy * grab.local.x;
    const gy = clasp.y + uy * grab.local.y - ux * grab.local.x;
    const t = grab.local.y / this.cardArm;
    const denom = (1 - t) * (1 - t) + t * t;
    const cx = (target.x - gx) * DRAG_STIFFNESS;
    const cy = (target.y - gy) * DRAG_STIFFNESS;
    clasp.x += (cx * (1 - t)) / denom;
    clasp.y += (cy * (1 - t)) / denom;
    card.x += (cx * t) / denom;
    card.y += (cy * t) / denom;
  }
}
