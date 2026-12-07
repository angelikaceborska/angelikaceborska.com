import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";

// The palette tile playing itself (demo-loop.ts): the folder's hand cursor
// comes in from below the bar and taps the refresh button, waits for the new
// photo and palette, taps again, and drifts off as it fades. The taps are real
// click()s on every copy's button, so each copy moves on to its own next photo
// the way a visitor's click does.

const FIRST_HOLD = 1200; // the tile as it is, before the hand comes in
const SETTLE_MS = 160; // a beat on the button before pressing, as a hand lands
const PRESS_MS = 140; // the hand's tap
const HOLD_SWAP = 1500; // the swap (about 0.6s), then a look at the palette
const HOLD_LAST = 900;
const HAND_OUT_MS = 420; // the hand drifting off as it fades
const HOLD_REST = 2600; // the tile on its own before the next round
// Where the fingertip comes in from and drifts back to, in the bar's px
// (.pal-tool, 184 × 48, centred in the 260 × 307 tile): below and right of
// the refresh button.
const HAND_REST: Point = { x: 196, y: 104 };

interface View {
  hand: HTMLElement;
  button: HTMLButtonElement;
}

export function createPaletteDemo() {
  const state = { hand: { ...HAND_REST }, on: false, press: false, hover: false };

  // Just right of and below the button's centre, where a fingertip lands. The
  // bar's own px, which its scale doesn't change.
  const target = ({ button }: View): Point => ({
    x: button.offsetLeft + button.offsetWidth / 2 + 1.5,
    y: button.offsetTop + button.offsetHeight / 2 + 2,
  });

  const move = (run: DemoRun, to: Point, ms?: number) => {
    const from = { ...state.hand };
    return run.animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
      const e = easeInOut(t);
      state.hand = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };

  // The hand presses and lets go, which is when the click lands.
  const tap = async (run: DemoRun) => {
    state.press = true;
    run.render();
    if (!(await run.sleep(PRESS_MS))) return false;
    state.press = false;
    for (const v of demo.views()) v.button.click();
    run.render();
    return true;
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      hand: tile.querySelector<HTMLElement>(".pal-hand")!,
      button: tile.querySelector<HTMLButtonElement>(".pal-gen")!,
    }),
    show(v) {
      v.hand.style.translate = `${state.hand.x}px ${state.hand.y}px`;
      v.hand.toggleAttribute("data-visible", state.on);
      v.hand.toggleAttribute("data-press", state.press);
      v.button.toggleAttribute("data-hover", state.hover);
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
        state.hover = true;
        run.render();
        if (!(await run.sleep(SETTLE_MS))) return;
        if (!(await tap(run))) return;
        if (!(await run.sleep(HOLD_SWAP))) return;
        if (!(await tap(run))) return;
        if (!(await run.sleep(HOLD_LAST))) return;
        state.on = false;
        state.hover = false;
        if (!(await move(run, HAND_REST, HAND_OUT_MS))) return;
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The hand fades where it is.
    rest() {
      state.on = false;
      state.press = false;
      state.hover = false;
    },
    release(v) {
      v.hand.removeAttribute("data-visible");
      v.hand.removeAttribute("data-press");
      v.button.removeAttribute("data-hover");
    },
  });
  return demo;
}
