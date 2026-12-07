import { type DemoRun, type Point, clamp, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import { DOCK_ARTBOARD, type DockTiles } from "./dock-tile";

// The dock tile playing itself (demo-loop.ts): the hero's arrow comes down
// onto one end of the dock and sweeps along it, the icons magnifying around it
// and the label of the one under it showing, as under a mouse. It stops on an
// app, clicks it (the app bounces) and leaves upward as it fades. Each round
// goes for the next app, from the far end of the dock. Its pointer goes
// through the dock's own frame (DockTiles.demo), so the fisheye is the one a
// visitor gets.

const FIRST_HOLD = 1200; // the dock as it is, before the arrow comes in
const SETTLE_MS = 450; // on the app: the fisheye settles and its label shows
const PRESS_MS = 140; // the click
const HOLD_CLICK = 900; // the bounce (0.6s), then a beat
const LEAVE_MS = 480; // up and away as it fades
const HOLD_REST = 2200; // the dock on its own before the next round
const SWEEP_MS_PER_PX = 3.4; // along the dock: about 1.5s from end to end
// The apps it goes for in turn: Photos, Mail, Settings, Messages.
const TARGETS = [4, 1, 6, 2];
// Heights on the 680 × 425 artboard. It sweeps through the icons' lower half
// (the bar is 326.6–401, the icons rest at 335.2–391.2 and grow upward), and
// comes in from, and leaves to, the wallpaper above.
const SWEEP_Y = 372;
const AWAY_Y = 262;
const AWAY_X = 34; // how far beyond the end it comes in, and past the app it leaves

// A steadier pace for the sweep than a hand's dart from place to place.
const easeSweep = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

interface View {
  tile: HTMLElement;
  screen: HTMLElement;
  icons: HTMLElement[];
  cursor: HTMLElement;
}

export function createDockDemo(docks: DockTiles) {
  // `on` shows the arrow; `live` feeds it to the dock, which it keeps doing
  // while the arrow fades on its way out.
  const state = { at: { x: 0, y: AWAY_Y } as Point, on: false, live: false, press: false };
  let round = 0;

  // An icon's centre on the artboard as it is now: the fisheye moves it.
  const centre = (v: View, i: number) => {
    const s = v.screen.getBoundingClientRect();
    const r = v.icons[i].getBoundingClientRect();
    return (r.left - s.left + r.width / 2) / (s.width / DOCK_ARTBOARD || 1);
  };

  // Glides the arrow's tip to `to`, read every frame, so it lands on an icon
  // the fisheye is still moving.
  const glide = (run: DemoRun, to: () => Point, ms: number, ease = easeInOut) => {
    const from = { ...state.at };
    return run.animate(ms, (t) => {
      const e = ease(t);
      const p = to();
      state.at = { x: from.x + (p.x - from.x) * e, y: from.y + (p.y - from.y) * e };
    });
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      tile,
      screen: tile.querySelector<HTMLElement>(".dk-screen")!,
      icons: [...tile.querySelectorAll<HTMLElement>(".dk-icon")],
      cursor: tile.querySelector<HTMLElement>(".dk-cursor")!,
    }),
    show(v) {
      v.cursor.style.translate = `${state.at.x}px ${state.at.y}px`;
      v.cursor.toggleAttribute("data-visible", state.on);
      v.cursor.toggleAttribute("data-press", state.press);
      docks.demo(v.tile, state.live ? state.at : null);
    },
    async play(run) {
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        const v = demo.host();
        if (!v) return;
        const app = TARGETS[round++ % TARGETS.length];
        const fromLeft = app >= v.icons.length / 2;
        const end = fromLeft ? 0 : v.icons.length - 1;
        const out = fromLeft ? -AWAY_X : AWAY_X;
        // In above the far end of the dock, fading up, and down onto it.
        state.at = { x: centre(v, end) + out, y: AWAY_Y };
        state.on = state.live = true;
        run.render();
        if (!(await glide(run, () => ({ x: centre(v, end), y: SWEEP_Y }), travelMs(SWEEP_Y - AWAY_Y)))) return;
        // Along the dock to the app.
        const along = Math.abs(centre(v, app) - state.at.x);
        const sweep = clamp(along * SWEEP_MS_PER_PX, 500, 1800);
        if (!(await glide(run, () => ({ x: centre(v, app), y: SWEEP_Y }), sweep, easeSweep))) return;
        if (!(await run.sleep(SETTLE_MS))) return;
        // The click: the arrow presses and lets go, and the app bounces.
        state.press = true;
        run.render();
        if (!(await run.sleep(PRESS_MS))) return;
        state.press = false;
        for (const w of demo.views()) docks.press(w.tile, app);
        run.render();
        if (!(await run.sleep(HOLD_CLICK))) return;
        // Up and away, past the app, fading.
        state.on = false;
        const away = { x: state.at.x - out, y: AWAY_Y };
        if (!(await glide(run, () => away, LEAVE_MS))) return;
        state.live = false;
        run.render();
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The arrow fades where it is, and the dock settles back.
    rest() {
      state.on = false;
      state.live = false;
      state.press = false;
    },
    release(v) {
      v.cursor.removeAttribute("data-visible");
      v.cursor.removeAttribute("data-press");
      docks.demo(v.tile, null);
    },
  });
  return demo;
}
