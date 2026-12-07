import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import { CONFETTI_ARTBOARD } from "./confetti-tile";

// The Celebrate tile playing itself (demo-loop.ts): the folder's hand cursor
// comes in from the corner below the button, taps "Celebrate", and drifts off
// as it fades while the paper comes down. The taps are real click()s on every
// copy's button, so each copy throws its own burst and hops, as a visitor's
// click does.

const FIRST_HOLD = 1200; // the tile as it is, before the hand comes in
const SETTLE_MS = 160; // a beat on the button before pressing, as a hand lands
const PRESS_MS = 140; // the hand's tap
const HOLD_HOP = 650; // the button's hop (560ms), then a beat
const HAND_OUT_MS = 420; // the hand drifting off as it fades
const HOLD_REST = 2600; // the paper landing, then the tile on its own
// Where the fingertip comes in from and drifts back to, on the 300 × 280
// frame: the corner below and right of the button.
const HAND_REST: Point = { x: 262, y: 262 };

interface View {
  board: HTMLElement;
  hand: HTMLElement;
  button: HTMLButtonElement;
}

export function createConfettiDemo() {
  const state = { hand: { ...HAND_REST }, on: false, press: false };

  // Just right of and below the button's centre, where a fingertip lands, on
  // the frame.
  const target = (v: View): Point => {
    const s = v.board.getBoundingClientRect();
    const r = v.button.getBoundingClientRect();
    const k = s.width / CONFETTI_ARTBOARD || 1;
    return {
      x: (r.left + r.width / 2 - s.left) / k + 14,
      y: (r.top + r.height / 2 - s.top) / k + 6,
    };
  };

  const move = (run: DemoRun, to: Point, ms?: number) => {
    const from = { ...state.hand };
    return run.animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
      const e = easeInOut(t);
      state.hand = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      board: tile.querySelector<HTMLElement>(".cft")!,
      hand: tile.querySelector<HTMLElement>(".cft-hand")!,
      button: tile.querySelector<HTMLButtonElement>(".cft-btn")!,
    }),
    show(v) {
      v.hand.style.translate = `${state.hand.x}px ${state.hand.y}px`;
      v.hand.toggleAttribute("data-visible", state.on);
      v.hand.toggleAttribute("data-press", state.press);
      v.button.toggleAttribute("data-press", state.press);
    },
    async play(run) {
      state.hand = { ...HAND_REST };
      run.render();
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        const v = demo.host();
        if (!v) return;
        state.on = true; // it fades up as it comes in
        if (!(await move(run, target(v)))) return;
        if (!(await run.sleep(SETTLE_MS))) return;
        // The tap: the hand and the button press and let go, and the click
        // lands.
        state.press = true;
        run.render();
        if (!(await run.sleep(PRESS_MS))) return;
        state.press = false;
        for (const w of demo.views()) w.button.click();
        run.render();
        if (!(await run.sleep(HOLD_HOP))) return;
        state.on = false;
        if (!(await move(run, HAND_REST, HAND_OUT_MS))) return;
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The hand fades where it is.
    rest() {
      state.on = false;
      state.press = false;
    },
    release(v) {
      v.hand.removeAttribute("data-visible");
      v.hand.removeAttribute("data-press");
      v.button.removeAttribute("data-press");
    },
  });
  return demo;
}
