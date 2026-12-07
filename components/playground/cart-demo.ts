import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import { CART_ARTBOARD } from "./cart-tile";

// The fly-to-cart tile playing itself (demo-loop.ts): the folder's hand cursor
// comes in from the corner below the list, taps "Add to cart" on a product,
// watches its photo fly into the cart and the cart bump, and drifts off as it
// fades. Each round adds the next product. The taps are real click()s on
// every copy's button, so each copy sends its own photo flying, as a
// visitor's click does.

const FIRST_HOLD = 1200; // the tile as it is, before the hand comes in
const SETTLE_MS = 160; // a beat on the button before pressing, as a hand lands
const PRESS_MS = 140; // the hand's tap
const HOLD_FLIGHT = 1450; // the flight (620ms) and the bump (420ms), then a beat
const HAND_OUT_MS = 420; // the hand drifting off as it fades
const HOLD_REST = 2600; // the tile on its own before the next round
// The products it adds in turn: Panthella 250 (the longest arc), PH 5 Opal,
// VL 45 Radiohus.
const TARGETS = [2, 0, 1];
// Where the fingertip comes in from and drifts back to, on the 448 × 384
// artboard: the corner below and right of the buttons.
const HAND_REST: Point = { x: 424, y: 380 };

interface View {
  board: HTMLElement;
  hand: HTMLElement;
  buttons: HTMLButtonElement[];
}

export function createCartDemo() {
  const state = { hand: { ...HAND_REST }, on: false, press: false, hover: -1 };
  let round = 0;

  // Just right of and below a button's centre, where a fingertip lands, on
  // the artboard.
  const target = (v: View, i: number): Point => {
    const s = v.board.getBoundingClientRect();
    const r = v.buttons[i].getBoundingClientRect();
    const k = s.width / CART_ARTBOARD || 1;
    return {
      x: (r.left + r.width / 2 - s.left) / k + 4,
      y: (r.top + r.height / 2 - s.top) / k + 5,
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
      board: tile.querySelector<HTMLElement>(".ftc-board")!,
      hand: tile.querySelector<HTMLElement>(".ftc-hand")!,
      buttons: [...tile.querySelectorAll<HTMLButtonElement>(".ftc-add")],
    }),
    show(v) {
      v.hand.style.translate = `${state.hand.x}px ${state.hand.y}px`;
      v.hand.toggleAttribute("data-visible", state.on);
      v.hand.toggleAttribute("data-press", state.press);
      v.buttons.forEach((b, i) => {
        b.toggleAttribute("data-hover", i === state.hover);
        b.toggleAttribute("data-press", i === state.hover && state.press);
      });
    },
    async play(run) {
      state.hand = { ...HAND_REST };
      run.render();
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        const v = demo.host();
        if (!v) return;
        const product = TARGETS[round++ % TARGETS.length];
        state.on = true; // it fades up as it comes in
        if (!(await move(run, target(v, product)))) return;
        state.hover = product;
        run.render();
        if (!(await run.sleep(SETTLE_MS))) return;
        // The tap: the hand and the button press and let go, and the click
        // lands.
        state.press = true;
        run.render();
        if (!(await run.sleep(PRESS_MS))) return;
        state.press = false;
        for (const w of demo.views()) w.buttons[product]?.click();
        run.render();
        if (!(await run.sleep(HOLD_FLIGHT))) return;
        state.on = false;
        state.hover = -1;
        if (!(await move(run, HAND_REST, HAND_OUT_MS))) return;
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The hand fades where it is.
    rest() {
      state.on = false;
      state.press = false;
      state.hover = -1;
    },
    release(v) {
      v.hand.removeAttribute("data-visible");
      v.hand.removeAttribute("data-press");
      for (const b of v.buttons) {
        b.removeAttribute("data-hover");
        b.removeAttribute("data-press");
      }
    },
  });
  return demo;
}
