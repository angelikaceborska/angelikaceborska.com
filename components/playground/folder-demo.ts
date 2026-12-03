import { FOLDER_ARTBOARD, FOLDER_COLORS } from "./folder-tile";

// The folder tile playing itself, in the manner of the hero's NowPlayingAutoplay:
// a cursor clicks the green dot (the folder turns green and its flower is wiped),
// then the blue one, then presses down and draws the flower back on, and round
// again. Its clicks are real click()s on the dots, so the colour goes through
// the same path as a visitor's.
//
// The collage pools folder tiles, and more than one can be on screen. They all
// show the same moment: one script, mirrored onto every attached tile. It runs
// while a tile is mostly on screen. A visitor's mouse or touch on a folder takes
// over at once, and the loop starts again shortly after they leave. With reduced
// motion there is no cursor and the flower stays drawn.

const hex = (name: string) => FOLDER_COLORS.find((c) => c.name === name)!.hex;
const GREEN = hex("green");
const BLUE = hex("blue");

const FIRST_HOLD = 1200; // the folder as it is, before the cursor sets off
const SETTLE_MS = 160; // a beat on the target before pressing, as a hand lands
const PRESS_MS = 140; // the cursor's click
const HOLD_GREEN = 1000; // long enough to see the folder settle on green
const HOLD_BLUE = 450;
const PEN_HOP_MS = 220; // pen up, from the petals to the flower's centre
const HOLD_DRAWN = 2400; // the finished flower, before the next round
const RESUME_AFTER = 1500; // ms after a visitor's mouse leaves
const RESUME_AFTER_TOUCH = 5000; // touch has no "leave", so wait longer
const VISIBLE_THRESHOLD = 0.6; // share of a tile on screen before the demo plays
// Drawing speed along the flower, per unit of its 32×34 viewBox.
const DRAW_MS_PER_UNIT = 11;
// The petals first, from where they meet the centre, then the centre.
const DRAW_ORDER = [1, 0];
// Where the cursor waits, as fractions of the artboard: below and right of the
// folder, clear of the dots.
const REST = { x: 0.84, y: 0.86 };

type Point = { x: number; y: number };

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
// The hero demos' feel: a hand speeds up and slows down, and distance sets the time.
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const travelMs = (distance: number) => clamp(300 + distance * 2.4, 320, 1100);
// A pen eases into a stroke and out of it, steady in between.
const easeDraw = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

interface View {
  tile: HTMLElement;
  pf: HTMLElement;
  cursor: HTMLElement;
  flower: SVGSVGElement;
  strokes: SVGPathElement[];
  dots: Map<string, HTMLElement>;
  off: () => void;
}

export interface FolderDemo {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

export function createFolderDemo(): FolderDemo {
  const views = new Map<HTMLElement, View>();
  const visible = new Set<HTMLElement>();
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");

  // What every tile shows right now.
  const state = {
    cursor: { x: 0, y: 0 } as Point,
    cursorOn: false,
    pressing: false,
    hover: null as string | null,
    press: null as string | null,
    flower: "shown" as "shown" | "hidden" | "drawing",
    drawn: [1, 1],
  };
  let lengths: number[] = [];

  const apply = (v: View) => {
    v.cursor.style.translate = `${state.cursor.x}px ${state.cursor.y}px`;
    v.cursor.toggleAttribute("data-visible", state.cursorOn);
    v.cursor.toggleAttribute("data-press", state.pressing);
    for (const [color, dot] of v.dots) {
      dot.toggleAttribute("data-hover", state.hover === color);
      dot.toggleAttribute("data-press", state.press === color);
    }
    v.flower.toggleAttribute("data-hidden", state.flower === "hidden");
    v.strokes.forEach((p, i) => {
      const s = p.style;
      if (state.flower !== "drawing") {
        s.strokeDasharray = s.strokeDashoffset = s.opacity = "";
        return;
      }
      const L = lengths[i];
      s.strokeDasharray = `${L} ${L}`;
      s.strokeDashoffset = `${L * (1 - state.drawn[i])}`;
      // A round cap would leave a dot at the start of an undrawn stroke.
      s.opacity = state.drawn[i] > 0 ? "" : "0";
    });
  };
  const render = () => views.forEach(apply);

  // The tile whose geometry the script reads: all tiles share one layout.
  const host = (): View | undefined => {
    for (const t of visible) return views.get(t);
    for (const v of views.values()) return v;
  };

  /* ── geometry, in artboard pixels ────────────────────────── */
  // .pf is scaled to the tile, which scales on-screen rects but not the
  // cursor's translate, so divide the scale back out.
  const frame = (v: View) => {
    const pf = v.pf.getBoundingClientRect();
    return { left: pf.left, top: pf.top, k: pf.width / FOLDER_ARTBOARD || 1 };
  };
  const pointOn = (v: View, el: Element): Point => {
    const f = frame(v);
    const r = el.getBoundingClientRect();
    // Just right of and below centre, where a hand's tip lands rather than a bullseye.
    return {
      x: (r.left - f.left + r.width / 2) / f.k + 1.5,
      y: (r.top - f.top + r.height / 2) / f.k + 2,
    };
  };
  const restPoint = (): Point => ({ x: FOLDER_ARTBOARD * REST.x, y: FOLDER_ARTBOARD * REST.y });

  /* ── the loop ────────────────────────────────────────────── */
  let run = 0;
  let running = false;

  const start = () => {
    const id = ++run;
    running = true;
    const alive = () => run === id;
    const sleep = (ms: number) => new Promise<boolean>((r) => setTimeout(() => r(alive()), ms));
    const animate = (ms: number, step: (t: number) => void) =>
      new Promise<boolean>((resolve) => {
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
      });
    const moveTo = (to: Point, ms?: number) => {
      const from = { ...state.cursor };
      state.hover = null;
      return animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
        const e = easeInOut(t);
        state.cursor = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
      });
    };
    /** Aim at a dot, press, and let go — which is when a click lands. */
    const tap = async (color: string, onClick?: () => void) => {
      const v = host();
      const dot = v?.dots.get(color);
      if (!v || !dot) return false;
      if (!(await moveTo(pointOn(v, dot)))) return false;
      state.hover = color;
      render();
      if (!(await sleep(SETTLE_MS))) return false;
      state.pressing = true;
      state.press = color;
      render();
      if (!(await sleep(PRESS_MS))) return false;
      state.pressing = false;
      state.press = null;
      dot.click();
      onClick?.();
      render();
      return true;
    };
    /** Draw the flower on, the cursor's tip leading each stroke. */
    const draw = async () => {
      const v = host();
      if (!v) return false;
      lengths = v.strokes.map((p) => p.getTotalLength());
      const f = frame(v);
      const box = v.flower.getBoundingClientRect();
      const unit = box.width / f.k / v.flower.viewBox.baseVal.width;
      const ox = (box.left - f.left) / f.k;
      const oy = (box.top - f.top) / f.k;
      const at = (i: number, len: number): Point => {
        const p = v.strokes[i].getPointAtLength(len);
        return { x: ox + p.x * unit, y: oy + p.y * unit };
      };
      state.flower = "drawing";
      state.drawn = v.strokes.map(() => 0);
      render();
      for (const [n, i] of DRAW_ORDER.entries()) {
        if (!(await moveTo(at(i, 0), n === 0 ? undefined : PEN_HOP_MS))) return false;
        if (n === 0 && !(await sleep(SETTLE_MS))) return false;
        state.pressing = true;
        const L = lengths[i];
        const ok = await animate(clamp(L * DRAW_MS_PER_UNIT, 300, 2200), (t) => {
          const e = easeDraw(t);
          state.drawn[i] = e;
          state.cursor = at(i, L * e);
        });
        if (!ok) return false;
        state.pressing = false;
        render();
      }
      state.flower = "shown";
      render();
      return true;
    };

    state.cursor = restPoint();
    state.cursorOn = true;
    render();
    (async () => {
      if (!(await sleep(FIRST_HOLD))) return;
      for (;;) {
        // Green, and the flower is wiped as the colour changes.
        if (!(await tap(GREEN, () => (state.flower = "hidden")))) return;
        if (!(await sleep(HOLD_GREEN))) return;
        if (!(await tap(BLUE))) return;
        if (!(await sleep(HOLD_BLUE))) return;
        if (!(await draw())) return;
        if (!(await moveTo(restPoint()))) return;
        if (!(await sleep(HOLD_DRAWN))) return;
      }
    })();
  };

  // Stopping leaves the folder as designed: no cursor, flower drawn.
  const stop = () => {
    run++;
    running = false;
    state.cursorOn = false;
    state.pressing = false;
    state.hover = state.press = null;
    state.flower = "shown";
    render();
  };

  /* ── when to play ────────────────────────────────────────── */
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
        if (e.isIntersecting && views.has(tile)) visible.add(tile);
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
      const flower = tile.querySelector<SVGSVGElement>(".pf-flower")!;
      const v: View = {
        tile,
        pf: tile.querySelector<HTMLElement>(".pf")!,
        cursor: tile.querySelector<HTMLElement>(".pf-cursor")!,
        flower,
        strokes: [...flower.querySelectorAll("path")],
        dots: new Map([...tile.querySelectorAll<HTMLElement>(".pf-dot")].map((d) => [d.dataset.color!, d])),
        off: () => {
          tile.removeEventListener("pointermove", onMove);
          tile.removeEventListener("pointerleave", onLeave);
          tile.removeEventListener("pointerdown", onDown);
        },
      };
      views.set(tile, v);
      apply(v);
      io.observe(tile);
    },
    detach(tile) {
      const v = views.get(tile);
      if (!v) return;
      io.unobserve(tile);
      v.off();
      views.delete(tile);
      visible.delete(tile);
      // Leave a recycled tile as designed.
      const saved = { ...state, drawn: [...state.drawn] };
      Object.assign(state, { cursorOn: false, pressing: false, hover: null, press: null, flower: "shown" });
      apply(v);
      Object.assign(state, saved);
      update();
    },
    destroy() {
      stop();
      clearTimeout(resumeTimer);
      io.disconnect();
      reduceMq.removeEventListener("change", update);
      for (const v of views.values()) v.off();
      views.clear();
      visible.clear();
    },
  };
}
