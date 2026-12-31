import {
  COPASS_BUTTONS,
  type CopassStep,
  type CopassTiles,
  onPad,
  penAt,
} from "./copass-tile";
import { DEAL_MS, FILE_MS } from "./copass/filing";
import { WRITE_MS } from "./copass/signature";
import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";

// The Copass ID tile playing itself (demo-loop.ts): the sign-up's last steps,
// round and round. The hero's arrow comes in and clicks "Signature", and over
// the card it becomes a pen, which signs. The arrow clicks "Done", then the
// arrow button lights up and it clicks that, and drifts off as it fades. The
// card turns over and drops into the wallet (copass/filing.ts). The tile rests
// on "Your passes live here", then takes a new card for the next round.
//
// Its clicks are real click()s on every copy's buttons, and it writes through
// the tile's own signature (CopassTiles.write). A round starts from wherever
// a visitor left the tile: it signs a card that isn't, and files one that is,
// with the visitor's signature on it.

const FIRST_HOLD = 700; // the new card as it is, before the arrow comes in
const SETTLE_MS = 130; // a beat on a button before pressing
const PRESS_MS = 120; // the click
const TOUCH_MS = 140; // the pen coming down onto the card
const SIGNED_HOLD = 260; // a look at the signature
const LEAVE_MS = 420; // off and away as it fades
const HOLD_REST = 2700; // the wallet on its own before the next round

const START: Point = { x: 598, y: 600 };
const spot = (b: { x: number; y: number; w: number; h: number }, dx: number, dy: number): Point => ({
  x: b.x + b.w / 2 + dx,
  y: b.y + b.h / 2 + dy,
});
const SIGNATURE = spot(COPASS_BUTTONS.signature, 14, 6);
const DONE = spot(COPASS_BUTTONS.done, 34, 8);
const NEXT = spot(COPASS_BUTTONS.next, 8, 5);
const AWAY: Point = { x: 428, y: 822 };

// The button that is under the arrow at each step.
const TARGETS = [
  { step: "create", box: COPASS_BUTTONS.signature, button: ".cp-sign" },
  { step: "signed", box: COPASS_BUTTONS.done, button: ".cp-wide" },
  { step: "ready", box: COPASS_BUTTONS.next, button: ".cp-next" },
] as const;

interface View {
  tile: HTMLElement;
  cursor: HTMLElement;
  buttons: HTMLElement[]; // TARGETS'
}

export function createCopassDemo(tiles: CopassTiles) {
  const state = {
    at: { ...START } as Point,
    lift: 1,
    on: false,
    press: false,
    writing: null as number | null, // how much of the signature is written
  };

  const glide = (run: DemoRun, to: Point, ms?: number) => {
    const from = { ...state.at };
    return run.animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
      const e = easeInOut(t);
      state.at = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };

  // A click on the button for `step` of every copy that is there, as the
  // arrow presses it and lets go.
  const click = async (run: DemoRun, step: CopassStep) => {
    if (!(await run.sleep(SETTLE_MS))) return false;
    state.press = true;
    run.render();
    if (!(await run.sleep(PRESS_MS))) return false;
    state.press = false;
    const i = TARGETS.findIndex((t) => t.step === step);
    for (const v of demo.views()) if (tiles.step(v.tile) === step) v.buttons[i].click();
    run.render();
    return true;
  };

  const sign = async (run: DemoRun, from: number) => {
    // Onto the card, where the arrow becomes the pen, held just off it.
    state.lift = 1;
    if (!(await glide(run, penAt(from)))) return false;
    if (!(await run.animate(TOUCH_MS, (t) => (state.lift = 1 - t)))) return false;
    const ran = await run.animate((1 - from) * WRITE_MS, (t) => {
      const p = t >= 1 ? 1 : from + (1 - from) * t;
      const { x, y, lift } = penAt(p);
      state.at = { x, y };
      state.lift = lift;
      state.writing = p;
    });
    state.writing = null;
    if (!ran || !(await run.animate(TOUCH_MS, (t) => (state.lift = t)))) return false;
    return run.sleep(SIGNED_HOLD);
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      tile,
      cursor: tile.querySelector<HTMLElement>(".cp-cursor")!,
      buttons: TARGETS.map((t) => tile.querySelector<HTMLElement>(t.button)!),
    }),
    show(v) {
      if (state.writing !== null) tiles.write(v.tile, state.writing);
      const step = tiles.step(v.tile);
      const pen = state.on && onPad(state.at) && (step === "sign" || step === "signed");
      tiles.pen(v.tile, pen ? { ...state.at, lift: state.lift } : null);
      v.cursor.style.translate = `${state.at.x}px ${state.at.y}px`;
      v.cursor.toggleAttribute("data-visible", state.on && !pen);
      v.cursor.toggleAttribute("data-press", state.press);
      TARGETS.forEach(({ step: when, box }, i) => {
        const { x, y } = state.at;
        const over =
          state.on && step === when && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
        v.buttons[i].toggleAttribute("data-hover", over);
        v.buttons[i].toggleAttribute("data-press", over && state.press);
      });
    },
    async play(run) {
      state.at = { ...START };
      run.render();
      // Every copy on what the one in view shows, then on from there.
      const lead = demo.host();
      if (lead) for (const v of demo.views()) tiles.match(v.tile, lead.tile);
      for (;;) {
        const host = demo.host();
        if (!host) return;
        let step = tiles.step(host.tile);
        if (step !== "wallet") {
          if (!(await run.sleep(FIRST_HOLD))) return;
          state.at = { ...START };
          state.on = true;
          run.render();
          if (step === "create") {
            if (!(await glide(run, SIGNATURE))) return;
            if (!(await click(run, "create"))) return;
            step = "sign";
          }
          if (step === "sign") {
            if (!(await sign(run, tiles.written(host.tile)))) return;
            step = "signed";
          }
          if (step === "signed") {
            if (!(await glide(run, DONE))) return;
            if (!(await click(run, "signed"))) return;
          }
          if (!(await glide(run, NEXT))) return;
          if (!(await click(run, "ready"))) return;
          state.on = false;
          if (!(await glide(run, AWAY, LEAVE_MS))) return;
          if (!(await run.sleep(FILE_MS - LEAVE_MS))) return;
        }
        if (!(await run.sleep(HOLD_REST))) return;
        for (const v of demo.views()) tiles.restart(v.tile);
        if (!(await run.sleep(DEAL_MS))) return;
      }
    },
    // The pointer fades where it is; the card stays as it is, half signed if
    // it was.
    rest() {
      state.on = false;
      state.press = false;
      state.writing = null;
    },
    release(v) {
      v.cursor.removeAttribute("data-visible");
      v.cursor.removeAttribute("data-press");
      for (const b of v.buttons) {
        b.removeAttribute("data-hover");
        b.removeAttribute("data-press");
      }
      tiles.pen(v.tile, null);
    },
  });
  return demo;
}
