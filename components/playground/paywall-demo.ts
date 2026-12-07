import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import { type PaywallTiles, SLIDE_MS } from "./paywall-tile";

// The paywall playing itself (demo-loop.ts): the folder's hand cursor comes
// in, presses on the plan showing and flicks it aside, and the strip pages
// to the other plan as the envelopes shrink away. Then the hand lifts and
// fades, two new envelopes arrive one after the other, the front one opens,
// and the tile rests on the affirmation before it swipes back. Every copy
// pages with it, through the same go() a visitor's tap uses.
//
// The hand stays on the card for the first half of the slide, while the
// strip speeds up (the reference's sine ease), and lets go at full speed, so
// the strip carries on alone, as after a real flick. It leaves at the card's
// speed and slows from there as it lifts and fades. Leaving any slower, it
// visibly braked as it let go, and the card shot off from under it.

const FIRST_HOLD = 1200; // the tile as it is, before the hand comes in
const SETTLE_MS = 160; // a beat on the card before it moves, as a hand lands
const PITCH = 328;
const HAND_OUT_MS = 360; // the hand flying on after it lets go, as it fades
// The card's speed halfway through the sine ease, where the hand lets go, in
// artboard px per ms. The hand's ease-out cubic starts at three times its
// mean speed, so DRIFT is how far it goes leaving at exactly that speed.
const RELEASE_SPEED = (PITCH * Math.PI) / (2 * SLIDE_MS);
const DRIFT = (RELEASE_SPEED * HAND_OUT_MS) / 3;
const LIFT = 16; // how far it rises as it leaves, curving up more and more
const HOLD_REST = 3500; // the hand gone, the envelopes arriving, the affirmation read
// Where the fingertip comes in from, on the 402 × 874 frame (below the
// cards), and where it presses on the plan showing: its right side to swipe
// left to Monthly, its left side to swipe back right to Yearly.
const HAND_REST: Point = { x: 300, y: 860 };
const PRESS_AT = [
  { x: 318, y: 600 },
  { x: 86, y: 600 },
];

interface View {
  tile: HTMLElement;
  hand: HTMLElement;
}

const sine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
const drift = (t: number) => 1 - (1 - Math.min(t, 1)) ** 3; // ease-out cubic

export function createPaywallDemo(paywalls: PaywallTiles) {
  const state = { hand: { ...HAND_REST }, on: false, press: false };

  const move = (run: DemoRun, to: Point, ms?: number) => {
    const from = { ...state.hand };
    return run.animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
      const e = easeInOut(t);
      state.hand = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({ tile, hand: tile.querySelector<HTMLElement>(".pw-hand")! }),
    show(v) {
      v.hand.style.translate = `${state.hand.x}px ${state.hand.y}px`;
      v.hand.toggleAttribute("data-visible", state.on);
      v.hand.toggleAttribute("data-press", state.press);
    },
    async play(run) {
      state.hand = { ...HAND_REST };
      run.render();
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        const v = demo.host();
        if (!v) return;
        const from = paywalls.plan(v.tile);
        const to = 1 - from;
        const dir = to > from ? -1 : 1; // the strip moves left to Monthly
        state.hand = { ...HAND_REST };
        state.on = true; // it fades up as it comes in
        if (!(await move(run, PRESS_AT[from]))) return;
        state.press = true;
        run.render();
        if (!(await run.sleep(SETTLE_MS))) return;
        // The flick: every copy pages, and the hand moves with the card
        // until halfway, then lets go and flies on, slowing, as it fades.
        for (const w of demo.views()) paywalls.go(w.tile, to);
        const start = { ...state.hand };
        const span = SLIDE_MS / 2 + HAND_OUT_MS;
        const swiped = await run.animate(span, (t) => {
          const ms = t * span;
          const held = Math.min(ms / SLIDE_MS, 0.5);
          const out = Math.max(0, ms - SLIDE_MS / 2) / HAND_OUT_MS;
          state.hand = {
            x: start.x + dir * (PITCH * sine(held) + DRIFT * drift(out)),
            y: start.y - 10 * sine(held) - LIFT * out * out,
          };
          if (held >= 0.5 && state.press) {
            state.press = false;
            state.on = false;
          }
        });
        if (!swiped) return;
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
    },
  });
  return demo;
}
