import { type DemoRun, type Point, clamp, createTileDemo, easeInOut } from "./demo-loop";
import { LETTERS_ARTBOARD, type LettersTiles } from "./letters-tile";

// The letter reveal tile playing itself (demo-loop.ts): the hero's arrow comes
// up onto the first "o" and a photo pops up out of it as the letters slide
// apart. It moves along the line to the next "o", the first photo closing as
// it leaves and the next popping up as it arrives, then to the last, and
// drifts down and away as it fades. Each copy shows its own next photos, so
// every round brings three new ones. Its pointer goes through the tile's own
// hover (LettersTiles.demo), so the photos and the letters move as they do
// under a visitor's mouse.

const FIRST_HOLD = 800; // the words as they are, before the arrow comes in
const HOLD_O = 800; // on an "o": the photo pops up (0.45s) and is looked at
const LEAVE_MS = 380; // down and away as it fades
const HOLD_REST = 1400; // the words on their own before the next round
// A quicker hand than the other demos' (travelMs): from one "o" to the next
// is about half a second.
const travel = (distance: number) => clamp(220 + distance * 1.2, 260, 650);
// Where the arrow's tip rests on an "o", from its middle, in artboard px: a
// little right of and below it, so the arrow covers less of the photo. It
// stays inside the letter, where a pointer opens it.
const TIP = { x: 8, y: 26 };
// Where it comes in from and leaves to, from the first and last "o".
const AWAY = { x: 60, y: 160 };

interface View {
  tile: HTMLElement;
  board: HTMLElement;
  os: HTMLElement[];
  cursor: HTMLElement;
}

export function createLettersDemo(letters: LettersTiles) {
  // `on` shows the arrow; `live` feeds it to the tile, which it keeps doing
  // while the arrow fades on its way out, so the last photo closes as it goes.
  const state = { at: { x: 0, y: 0 } as Point, on: false, live: false };

  // Where the tip rests on "o" `i`, as the letter is drawn now: the letters
  // slide as photos open and close.
  const spot = (v: View, i: number): Point => {
    const b = v.board.getBoundingClientRect();
    const r = v.os[i].getBoundingClientRect();
    const k = b.width / LETTERS_ARTBOARD || 1;
    return {
      x: (r.left - b.left + r.width / 2) / k + TIP.x,
      y: (r.top - b.top + r.height / 2) / k + TIP.y,
    };
  };

  // Glides the tip to `to`, read every frame, so it lands on a letter that is
  // still moving.
  const glide = (run: DemoRun, to: () => Point, ms: number) => {
    const from = { ...state.at };
    return run.animate(ms, (t) => {
      const e = easeInOut(t);
      const p = to();
      state.at = { x: from.x + (p.x - from.x) * e, y: from.y + (p.y - from.y) * e };
    });
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({
      tile,
      board: tile.querySelector<HTMLElement>(".lhr-board")!,
      os: [...tile.querySelectorAll<HTMLElement>(".lhr-letter--o")],
      cursor: tile.querySelector<HTMLElement>(".lhr-cursor")!,
    }),
    show(v) {
      v.cursor.style.translate = `${state.at.x}px ${state.at.y}px`;
      v.cursor.toggleAttribute("data-visible", state.on);
      letters.demo(v.tile, state.live ? state.at : null);
    },
    async play(run) {
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        const v = demo.host();
        if (!v || v.os.length === 0) return;
        // In from below the first "o", fading up, and onto it.
        const first = spot(v, 0);
        state.at = { x: first.x + AWAY.x, y: first.y + AWAY.y };
        state.on = state.live = true;
        run.render();
        if (!(await glide(run, () => spot(v, 0), travel(Math.hypot(AWAY.x, AWAY.y))))) return;
        if (!(await run.sleep(HOLD_O))) return;
        // Along the line to each "o" after it.
        for (let i = 1; i < v.os.length; i++) {
          const along = Math.abs(spot(v, i).x - state.at.x);
          if (!(await glide(run, () => spot(v, i), travel(along)))) return;
          if (!(await run.sleep(HOLD_O))) return;
        }
        // Down and away, fading; the last photo closes as it goes.
        state.on = false;
        const away = { x: state.at.x + AWAY.x, y: state.at.y + AWAY.y };
        if (!(await glide(run, () => away, LEAVE_MS))) return;
        state.live = false;
        run.render();
        if (!(await run.sleep(HOLD_REST))) return;
      }
    },
    // The arrow fades where it is, and the open photo closes.
    rest() {
      state.on = false;
      state.live = false;
    },
    release(v) {
      v.cursor.removeAttribute("data-visible");
      letters.demo(v.tile, null);
    },
  });
  return demo;
}
