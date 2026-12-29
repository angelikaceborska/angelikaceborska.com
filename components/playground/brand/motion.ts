// The curves the brand portal tile's scenes move on (brand-tile.ts), and the
// one kind of move they are all made of.

export type Ease = (t: number) => number;

// A CSS cubic-bezier as a function, for keyframes worked out ahead.
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const at = (a: number, b: number, s: number) => ((1 - 3 * b + 3 * a) * s + (3 * b - 6 * a)) * s * s + 3 * a * s;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < t) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

// The portal's springs, as its own springAt draws them: `bounce` sets the
// damping, and the envelope is under 1% by the end of the duration.
export function spring(bounce: number): Ease {
  const z = 1 - bounce;
  const w0 = 4.6 / z;
  const wd = w0 * Math.sqrt(1 - z * z);
  return (t) =>
    t >= 1 ? 1 : 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
}

// Bencho's card stack spring, which steps once a frame: each frame's place,
// 0…1, until it has settled.
export function stackSpring(tune: number): { ease: Ease; ms: number } {
  const k = 0.08 + (tune / 100) * 0.16;
  const d = 0.62 + (tune / 100) * 0.2;
  const at = [0];
  let v = 0;
  while (at.length < 120 && (Math.abs(1 - at[at.length - 1]) > 0.0002 || Math.abs(v) > 0.0002)) {
    v = (v + (1 - at[at.length - 1]) * k) * d;
    at.push(at[at.length - 1] + v);
  }
  const last = at.length - 1;
  return {
    ms: (last * 1000) / 60,
    ease: (t) => {
      if (t >= 1) return 1;
      const i = Math.floor(t * last);
      return at[i] + (at[i + 1] - at[i]) * (t * last - i);
    },
  };
}

const SAMPLE_MS = 20;

// Something that moves between places on one number, such as how far a card's
// scene is in: 0 at rest, 1 played. The element always has the style of where
// it is going, and an animation plays over it from where it was, so it rests
// as styled with nothing running, and a change half-way sets off from there.
export interface Mover {
  to(v: number, ms: number, ease: Ease, delay?: number): void;
  // Straight to a place, with nothing running.
  set(v: number): void;
  value(): number;
}

export function mover(el: HTMLElement, style: (v: number) => Record<string, string>, start = 0): Mover {
  let from = start;
  let goal = start;
  let t0 = 0;
  let ms = 0;
  let ease: Ease = (t) => t;
  let anim: Animation | null = null;
  const value = () => {
    if (!anim) return goal;
    const t = (performance.now() - t0) / ms;
    return t >= 1 ? goal : t <= 0 ? from : from + (goal - from) * ease(t);
  };
  const set = (v: number) => {
    anim?.cancel();
    anim = null;
    from = goal = v;
    Object.assign(el.style, style(v));
  };
  set(start);
  return {
    value,
    set,
    to(v, duration, curve, delay = 0) {
      const now = value();
      set(v);
      if (now === v) return;
      from = now;
      ms = duration;
      ease = curve;
      t0 = performance.now() + delay;
      const n = Math.max(2, Math.ceil(duration / SAMPLE_MS));
      const frames = Array.from({ length: n + 1 }, (_, i) => style(now + (v - now) * curve(i / n)));
      const a = (anim = el.animate(frames, { duration, delay, fill: "backwards" }));
      a.onfinish = () => {
        if (anim === a) anim = null;
      };
    },
  };
}
