import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";
import { type JournalTiles, NOTE_SECS, PAGE, PAST_DAY, SLIDE_MS, TODAY } from "./journal-tile";

// The journal playing itself (demo-loop.ts), with the folder's hand cursor.
// The tile opens on today, which is empty: "hello" over "start writing...".
// Each round goes back to a day with entries and home again:
//
//   1. The hand comes in on today, presses on the week and swipes it to the
//      right, and the week before slides in.
//   2. It taps Thursday 5: the empty state fades and the day's entries rise
//      in.
//   3. It taps the first entry's voice note and moves aside while the note
//      plays to its end.
//   4. It taps "Today": the week slides home, the entries drop away, and the
//      drawing's own hand writes "hello" and lifts away as the note rises in
//      under the word. The hand drifts off as it fades, and the tile rests on
//      today.
//
// Every copy changes with it, through the same calls a visitor's taps make.
// A round starts from wherever the tile is, so after a visitor has had it,
// the loop picks up at the step that comes next.
//
// The swipe is the paywall's: the hand stays on the strip for the first half
// of the slide, while it speeds up, and lets go at full speed, so the strip
// carries on alone. It leaves at the strip's speed and slows from there.

const FIRST_HOLD = 1200; // today's empty state as it is, before the hand comes in
const SETTLE_MS = 140; // a beat on the target before pressing, as a hand lands
const PRESS_MS = 130; // the hand's tap
const SWIPE_DRIFT_MS = 220; // the hand flying on after it lets go of the strip
const AFTER_SWIPE = 120; // the strip settling before the hand moves on
const AFTER_DAY = 360; // the entries rising in before the hand sets off for the note
const ASIDE_MS = 420; // the hand easing off the note it played
const AFTER_NOTE = 520; // the note played and its bar faded, then a beat
const HAND_OUT_MS = 420; // the hand drifting off as it fades
const TODAY_HOLD = 4600; // today: "hello" written, the note up (2.6s), then a rest
// The strip's speed halfway through the sine ease, where the hand lets go,
// in artboard px per ms. The hand's ease-out cubic starts at three times its
// mean speed, so DRIFT is how far it goes leaving at exactly that speed.
const RELEASE_SPEED = (PAGE * Math.PI) / (2 * SLIDE_MS);
const DRIFT = (RELEASE_SPEED * SWIPE_DRIFT_MS) / 3;
// Where the fingertip goes, on the 402 × 874 frame: in from below the
// screen, onto today's pill to swipe, onto 5, onto the first entry's play
// button, aside into the gap under its card (off the bar that fills), onto
// "Today", and off down and to the right, clear of the drawing below. Taps
// land just right of and below a target's middle, where a fingertip does.
const HAND_REST: Point = { x: 300, y: 900 };
const SWIPE_AT: Point = { x: 58, y: 252 };
const DAY_5: Point = { x: 205, y: 246 };
const PLAY: Point = { x: 139, y: 457 };
const ASIDE: Point = { x: 176, y: 498 };
const TODAY_BUTTON: Point = { x: 341, y: 94 };
const LEAVE: Point = { x: 372, y: 140 };

interface View {
  tile: HTMLElement;
  hand: HTMLElement;
  today: HTMLElement;
}

const sine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
const drift = (t: number) => 1 - (1 - Math.min(t, 1)) ** 3; // ease-out cubic

export function createJournalDemo(journals: JournalTiles) {
  const state = { hand: { ...HAND_REST }, on: false, press: false, today: false };

  const move = (run: DemoRun, to: Point, ms?: number) => {
    const from = { ...state.hand };
    return run.animate(ms ?? travelMs(Math.hypot(to.x - from.x, to.y - from.y)), (t) => {
      const e = easeInOut(t);
      state.hand = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };

  // The hand lands on a target, presses and lets go, and the tap lands.
  const tap = async (run: DemoRun, at: Point, act: (tile: HTMLElement) => void, pressToday = false) => {
    if (!(await move(run, at))) return false;
    if (!(await run.sleep(SETTLE_MS))) return false;
    state.press = true;
    state.today = pressToday;
    run.render();
    if (!(await run.sleep(PRESS_MS))) return false;
    state.press = false;
    state.today = false;
    for (const w of demo.views()) act(w.tile);
    run.render();
    return true;
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      tile,
      hand: tile.querySelector<HTMLElement>(".jn-hand")!,
      today: tile.querySelector<HTMLElement>(".jn-today")!,
    }),
    show(v) {
      v.hand.style.translate = `${state.hand.x}px ${state.hand.y}px`;
      v.hand.toggleAttribute("data-visible", state.on);
      v.hand.toggleAttribute("data-press", state.press);
      v.today.toggleAttribute("data-press", state.today);
    },
    async play(run) {
      state.hand = { ...HAND_REST };
      run.render();
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        const v = demo.host();
        if (!v) return;
        state.on = true; // it fades up as it comes in
        // 1. Today: swipe back to the week before.
        if (journals.view(v.tile).week === 1 && journals.view(v.tile).day === TODAY) {
          if (!(await move(run, SWIPE_AT))) return;
          state.press = true;
          run.render();
          if (!(await run.sleep(SETTLE_MS))) return;
          for (const w of demo.views()) journals.week(w.tile, 0);
          const start = { ...state.hand };
          const span = SLIDE_MS / 2 + SWIPE_DRIFT_MS;
          const swiped = await run.animate(span, (t) => {
            const ms = t * span;
            const held = Math.min(ms / SLIDE_MS, 0.5);
            const out = Math.max(0, ms - SLIDE_MS / 2) / SWIPE_DRIFT_MS;
            state.hand = {
              x: start.x + PAGE * sine(held) + DRIFT * drift(out),
              y: start.y - 6 * sine(held) - 10 * out * out,
            };
            if (held >= 0.5) state.press = false;
          });
          if (!swiped) return;
          if (!(await run.sleep(AFTER_SWIPE))) return;
        }
        // 2. The week before: tap the day with entries.
        if (journals.view(v.tile).day !== PAST_DAY) {
          if (!(await tap(run, DAY_5, (t) => journals.select(t, PAST_DAY)))) return;
          if (!(await run.sleep(AFTER_DAY))) return;
        }
        // 3. Play the first entry's voice note, and stand aside while it plays.
        if (!(await tap(run, PLAY, (t) => journals.play(t, 0)))) return;
        if (!(await move(run, ASIDE, ASIDE_MS))) return;
        if (!(await run.sleep(NOTE_SECS[0] * 1000 - ASIDE_MS + AFTER_NOTE))) return;
        // 4. Back to today, where the drawing's hand writes "hello". The
        // hand drifts off as it fades, and the tile rests.
        if (!(await tap(run, TODAY_BUTTON, (t) => journals.today(t), true))) return;
        state.on = false;
        if (!(await move(run, LEAVE, HAND_OUT_MS))) return;
        state.hand = { ...HAND_REST };
        if (!(await run.sleep(TODAY_HOLD - HAND_OUT_MS))) return;
      }
    },
    // The hand fades where it is.
    rest() {
      state.on = false;
      state.press = false;
      state.today = false;
    },
    release(v) {
      v.hand.removeAttribute("data-visible");
      v.hand.removeAttribute("data-press");
      v.today.removeAttribute("data-press");
    },
  });
  return demo;
}
