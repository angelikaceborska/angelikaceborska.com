import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import type { PopupTiles } from "./popup-tile";

// The pop-up tile playing itself (demo-loop.ts): the hero's arrow comes onto
// "Upgrade to Plus", which lights up round it as every badge spins about its
// own axis, as on opening, and drifts along the button, the colour
// following. Then it slips off the button and away as it fades, the colour
// fading after it, and the tile rests while the badges' colours sweep.
// Its pointer goes through the tile's own frame (PopupTiles.demo), so the
// light and the spins are the ones a visitor gets.

const FIRST_HOLD = 1400; // the card as it is, before the arrow comes in
const LIT_HOLD = 450; // on the button: the colour spreads, the badges set off
const DRIFT_MS = 1300; // along the button
const BEAT = 300;
const LEAVE_MS = 600; // off the button and away as it fades
// The badges' colours sweep 2.6–4.9s after the arrow came on; the next round
// comes on about 1.2s after they have settled.
const HOLD_REST = 2600;

// Points on the card's 576 × 646 artboard. The buttons span x 34–542;
// "Upgrade to Plus" is y 484–536. The arrow comes in from the card's bottom
// right corner and leaves by its bottom edge, its whole length on the card
// (the tile doesn't clip, so the card's shadow shows).
const START = { x: 536, y: 604 };
const LIGHT = { x: 400, y: 508 };
const DRIFT = { x: 184, y: 514 };
const AWAY = { x: 246, y: 604 };

// A steadier pace for the drift than a hand's dart from place to place.
const easeDrift = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

interface View {
  tile: HTMLElement;
  cursor: HTMLElement;
}

export function createPopupDemo(popups: PopupTiles) {
  // `on` shows the arrow; `live` feeds it to the tile, which it keeps doing
  // while the arrow fades on its way out.
  const state = {
    at: { ...START } as Point,
    on: false,
    live: false,
  };

  const glide = (run: DemoRun, to: Point, ms: number, ease = easeInOut) => {
    const from = { ...state.at };
    return run.animate(ms, (t) => {
      const e = ease(t);
      state.at = {
        x: from.x + (to.x - from.x) * e,
        y: from.y + (to.y - from.y) * e,
      };
    });
  };
  const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      tile,
      cursor: tile.querySelector<HTMLElement>(".pu-cursor")!,
    }),
    show(v) {
      v.cursor.style.translate = `${state.at.x}px ${state.at.y}px`;
      v.cursor.toggleAttribute("data-visible", state.on);
      popups.demo(v.tile, state.live ? state.at : null);
    },
    async play(run) {
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        // In from the corner, fading up, onto the button.
        state.at = { ...START };
        state.on = state.live = true;
        run.render();
        if (!(await glide(run, LIGHT, travelMs(dist(START, LIGHT))))) return;
        if (!(await run.sleep(LIT_HOLD))) return;
        if (!(await glide(run, DRIFT, DRIFT_MS, easeDrift))) return;
        if (!(await run.sleep(BEAT))) return;
        // Off the button and away, fading; the colour fades after it.
        state.on = false;
        if (!(await glide(run, AWAY, LEAVE_MS))) return;
        state.live = false;
        run.render();
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The arrow fades where it is, and the button's colour with it.
    rest() {
      state.on = false;
      state.live = false;
    },
    release(v) {
      v.cursor.removeAttribute("data-visible");
      popups.demo(v.tile, null);
    },
  });
  return demo;
}
