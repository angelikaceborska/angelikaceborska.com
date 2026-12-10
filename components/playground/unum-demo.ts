import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import { UNUM_MENU, UNUM_PLUS } from "./unum-tile";

// The UNUM desktop tile playing itself (demo-loop.ts), as in Angelika's
// animation reference: the hero's arrow comes onto the plus and clicks it,
// and the menu opens. It wanders over the cards, a beat on each, the middle
// one, then the left, then the right, each filling with white under it, as
// in the reference's, which went from card to card in no order. Then it
// clicks the X, the menu closes, and the arrow drifts off as it fades. The
// tile rests on the studio before the next round. Its clicks are real
// click()s on every copy's button, chosen from its aria-expanded, so a
// round starts from wherever a visitor left a copy.

const FIRST_HOLD = 1200; // the studio as it is, before the arrow comes in
const SETTLE_MS = 160; // a beat on the button before pressing
const PRESS_MS = 130; // the click
const OPEN_HOLD = 650; // the cards drop in (the last is in at 690ms)
const LINGER_MS = 700; // on a card, drifting a little
const CLOSE_HOLD = 250;
const LEAVE_MS = 500; // off and away as it fades
const HOLD_REST = 2200; // the studio on its own before the next round

// Points on the 1131 × 1132 artboard: the arrow's tip.
const START: Point = { x: 1072, y: 560 }; // in the gradient right of the studio
const BUTTON: Point = { x: UNUM_PLUS.x + 36, y: UNUM_PLUS.y + 37 };
const AWAY: Point = { x: 1078, y: 236 };
const card = (i: number, dx: number, dy: number): Point => ({
  x: UNUM_MENU.x + i * (UNUM_MENU.w + UNUM_MENU.gap) + UNUM_MENU.w / 2 + dx,
  y: UNUM_MENU.y + UNUM_MENU.h / 2 + dy,
});
// Each stop: where the arrow lands on a card, then where it drifts to.
const STOPS: [Point, Point][] = [
  [card(1, -20, 30), card(1, 6, 42)],
  [card(0, 10, -10), card(0, -14, 4)],
  [card(2, -30, 20), card(2, -4, 30)],
];

const easeDrift = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

// What is under the arrow: a card (0–2), the plus (3) or nothing (-1).
const PLUS = 3;
function under(at: Point): number {
  const r = UNUM_PLUS.size / 2;
  if (Math.hypot(at.x - (UNUM_PLUS.x + r), at.y - (UNUM_PLUS.y + r)) <= r) return PLUS;
  const { x, y, w, h, gap } = UNUM_MENU;
  if (at.y < y || at.y > y + h) return -1;
  const i = Math.floor((at.x - x) / (w + gap));
  return i >= 0 && i < 3 && at.x - x - i * (w + gap) <= w ? i : -1;
}

interface View {
  cursor: HTMLElement;
  plus: HTMLButtonElement;
  cards: HTMLElement[];
}

const isOpen = (v: View) => v.plus.getAttribute("aria-expanded") === "true";

export function createUnumDemo() {
  const state = { at: { ...START } as Point, on: false, live: false, press: false };

  const glide = (run: DemoRun, to: Point, ms?: number, ease = easeInOut) => {
    const from = { ...state.at };
    return run.animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
      const e = ease(t);
      state.at = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };

  // A click on the plus (or X) of every copy that is `open`, as the arrow
  // presses it and lets go.
  const click = async (run: DemoRun, open: boolean) => {
    if (!(await run.sleep(SETTLE_MS))) return false;
    state.press = true;
    run.render();
    if (!(await run.sleep(PRESS_MS))) return false;
    state.press = false;
    for (const v of demo.views()) if (isOpen(v) === open) v.plus.click();
    run.render();
    return true;
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      cursor: tile.querySelector<HTMLElement>(".un-cursor")!,
      plus: tile.querySelector<HTMLButtonElement>(".un-plus")!,
      cards: [...tile.querySelectorAll<HTMLElement>(".un-card")],
    }),
    show(v) {
      v.cursor.style.translate = `${state.at.x}px ${state.at.y}px`;
      v.cursor.toggleAttribute("data-visible", state.on);
      v.cursor.toggleAttribute("data-press", state.press);
      const hit = state.live ? under(state.at) : -1;
      const open = isOpen(v);
      v.plus.toggleAttribute("data-hover", hit === PLUS);
      v.plus.toggleAttribute("data-press", hit === PLUS && state.press);
      v.cards.forEach((c, i) => c.toggleAttribute("data-hover", open && hit === i));
    },
    async play(run) {
      state.at = { ...START };
      run.render();
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        // In from the right, fading up, onto the plus, and open.
        state.at = { ...START };
        state.on = state.live = true;
        run.render();
        if (!(await glide(run, BUTTON))) return;
        if (!(await click(run, false))) return;
        if (!(await run.sleep(OPEN_HOLD))) return;
        // A beat on each card.
        for (const [land, drift] of STOPS) {
          if (!(await glide(run, land))) return;
          if (!(await glide(run, drift, LINGER_MS, easeDrift))) return;
        }
        // Onto the X, and closed.
        if (!(await glide(run, BUTTON))) return;
        if (!(await click(run, true))) return;
        if (!(await run.sleep(CLOSE_HOLD))) return;
        state.on = false;
        if (!(await glide(run, AWAY, LEAVE_MS))) return;
        state.live = false;
        run.render();
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The arrow fades where it is; the menu stays as it is.
    rest() {
      state.on = false;
      state.live = false;
      state.press = false;
    },
    release(v) {
      v.cursor.removeAttribute("data-visible");
      v.cursor.removeAttribute("data-press");
      v.plus.removeAttribute("data-hover");
      v.plus.removeAttribute("data-press");
      for (const c of v.cards) c.removeAttribute("data-hover");
    },
  });
  return demo;
}
