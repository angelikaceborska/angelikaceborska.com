// The machinery of a live tile playing itself on a loop, in the manner of the
// hero's NowPlayingAutoplay: a scripted cursor works the tile. The palette,
// dock, cart, Celebrate, paywall, pop-up, journal, UNUM, letter reveal,
// Brand Guidelines and Copass ID demos run on it; folder-demo.ts, the first,
// has its own copy.
//
// The collage pools tiles, and more than one copy of a kind can be on screen.
// They all show the same moment: one script, its state shown on every attached
// copy. It plays while a copy is at least 60% on screen. A visitor's mouse or
// touch on any copy takes over at once, and the loop starts again 1.5s after a
// mouse leaves (5s after a touch, which has no "leave"). With reduced motion
// it doesn't play.

export type Point = { x: number; y: number };

const RESUME_AFTER = 1500;
const RESUME_AFTER_TOUCH = 5000;
const VISIBLE_THRESHOLD = 0.6;

export const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
// The hero demos' feel: a hand speeds up and slows down, and distance sets the time.
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const travelMs = (distance: number) => clamp(300 + distance * 2.4, 320, 1100);

// One play of the loop. Every promise resolves false once the loop has been
// stopped, so a script returns at its next step.
export interface DemoRun {
  sleep(ms: number): Promise<boolean>;
  // Calls `step` with 0…1 once a frame for `ms`, showing the state after each.
  animate(ms: number, step: (t: number) => void): Promise<boolean>;
  // Shows the state on every copy.
  render(): void;
}

export interface DemoScript<V> {
  // Finds a copy's parts.
  bind(tile: HTMLElement): V;
  // Shows the script's current state on one copy.
  show(view: V): void;
  // Plays until the run stops.
  play(run: DemoRun): Promise<unknown>;
  // Puts the state back to the tile as designed: the loop has stopped.
  rest(): void;
  // A copy going back to the pool: leave it as designed.
  release?(view: V): void;
}

export interface TileDemo<V> {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  // The copy whose geometry the script reads (all share one layout): one on
  // screen if there is one.
  host(): V | undefined;
  views(): IterableIterator<V>;
}

export function createTileDemo<V>(script: DemoScript<V>): TileDemo<V> {
  const views = new Map<HTMLElement, V>();
  const offs = new Map<HTMLElement, () => void>();
  const visible = new Set<HTMLElement>();
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const render = () => views.forEach((v) => script.show(v));

  let run = 0;
  let running = false;
  const start = () => {
    const id = ++run;
    running = true;
    const alive = () => run === id;
    void script.play({
      sleep: (ms) => new Promise((r) => setTimeout(() => r(alive()), ms)),
      animate: (ms, step) =>
        new Promise((resolve) => {
          const t0 = performance.now();
          const tick = (now: number) => {
            if (!alive()) return resolve(false);
            const t = Math.min(1, (now - t0) / ms);
            step(t);
            render();
            if (t < 1) requestAnimationFrame(tick);
            else resolve(true);
          };
          requestAnimationFrame(tick);
        }),
      render,
    });
  };
  const stop = () => {
    run++;
    running = false;
    script.rest();
    render();
  };

  let visitor = false;
  let resumeTimer = 0;
  const update = () => {
    const play = visible.size > 0 && !visitor && !reduceMq.matches;
    if (play && !running) start();
    else if (!play && running) stop();
  };
  const visitorIn = () => {
    clearTimeout(resumeTimer);
    resumeTimer = 0;
    visitor = true;
    update();
  };
  const visitorOut = (after: number) => {
    clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => {
      resumeTimer = 0;
      visitor = false;
      update();
    }, after);
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const tile = e.target as HTMLElement;
        if (views.has(tile) && e.intersectionRatio >= VISIBLE_THRESHOLD) visible.add(tile);
        else visible.delete(tile);
      }
      update();
    },
    { threshold: VISIBLE_THRESHOLD },
  );
  reduceMq.addEventListener("change", update);

  return {
    attach(tile) {
      if (views.has(tile)) return;
      // Movement, not entry: Safari replays a stale pointerenter when a tab
      // comes back into view (see the hero strip).
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "mouse" && (!visitor || resumeTimer)) visitorIn();
      };
      const onLeave = (e: PointerEvent) => {
        if (e.pointerType === "mouse") visitorOut(RESUME_AFTER);
      };
      const onDown = (e: PointerEvent) => {
        if (e.pointerType === "mouse") return;
        visitorIn();
        visitorOut(RESUME_AFTER_TOUCH);
      };
      tile.addEventListener("pointermove", onMove);
      tile.addEventListener("pointerleave", onLeave);
      tile.addEventListener("pointerdown", onDown);
      offs.set(tile, () => {
        tile.removeEventListener("pointermove", onMove);
        tile.removeEventListener("pointerleave", onLeave);
        tile.removeEventListener("pointerdown", onDown);
      });
      const v = script.bind(tile);
      views.set(tile, v);
      script.show(v);
      io.observe(tile);
    },
    detach(tile) {
      const v = views.get(tile);
      if (!v) return;
      io.unobserve(tile);
      offs.get(tile)?.();
      offs.delete(tile);
      views.delete(tile);
      visible.delete(tile);
      script.release?.(v);
      update();
    },
    destroy() {
      stop();
      clearTimeout(resumeTimer);
      io.disconnect();
      reduceMq.removeEventListener("change", update);
      for (const off of offs.values()) off();
      for (const v of views.values()) script.release?.(v);
      offs.clear();
      views.clear();
      visible.clear();
    },
    host() {
      for (const t of visible) return views.get(t);
      for (const v of views.values()) return v;
    },
    views: () => views.values(),
  };
}
