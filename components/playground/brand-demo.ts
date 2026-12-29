import { BRAND_SCROLL, type BrandTiles, brandCard } from "./brand-tile";
import { type DemoRun, type Point, createTileDemo, easeInOut, travelMs } from "./demo-loop";

// The Brand guidelines tile playing itself (demo-loop.ts), after Angelika's
// film of the portal: the hero's arrow wanders over the Overview's cards and
// each one plays as it stops there. The photos fan out, the app icon spins,
// the colours take their shares and the letters roll. Then the page scrolls
// down and it goes on: the voice glows, a case is picked, the folder unzips.
// Then the arrow drifts off, the page scrolls all the way up to the cover,
// and back down to the Overview, where the tile rests.
//
// Its pointer goes through the tile's own hover (BrandTiles.demo), so the
// scenes play as they do under a visitor's mouse. If a visitor takes over
// further down the page, the page stays there, as theirs to look at, and the
// next round starts from there by scrolling back up.

const FIRST_HOLD = 900; // the Overview as it is, before the arrow comes in
const SCROLL_DOWN_MS = 850;
const COVER_MS = 1500; // up to the cover, and back down
const COVER_HOLD = 1500;
const LEAVE_MS = 520; // off and away as it fades
const HOLD_REST = 1700; // the Overview on its own before the next round

// A stop on a card: where the arrow lands from its middle, and how long it
// stays while the scene plays, drifting a little.
interface Stop {
  card: string;
  dx: number;
  dy: number;
  ms: number;
}
const FIRST: Stop[] = [
  { card: "imagery", dx: 52, dy: 34, ms: 950 },
  { card: "logo", dx: 46, dy: 30, ms: 1500 },
  { card: "colour", dx: 30, dy: 34, ms: 1300 },
  { card: "typography", dx: 62, dy: 30, ms: 2150 },
];
const SECOND: Stop[] = [
  { card: "product", dx: 40, dy: 38, ms: 1500 },
  { card: "cases", dx: 62, dy: 44, ms: 1350 },
  { card: "downloads", dx: 74, dy: 24, ms: 1500 },
];
const DRIFT: Point = { x: -16, y: 9 };

const on = (s: Stop, scroll: number): Point => {
  const c = brandCard(s.card);
  return { x: c.x + s.dx, y: c.y + s.dy - scroll };
};
const easeDrift = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

const START: Point = { x: 610, y: 770 }; // under the window's bottom edge
const AWAY: Point = { x: 850, y: 770 };

interface View {
  tile: HTMLElement;
  cursor: HTMLElement;
}

export function createBrandDemo(tiles: BrandTiles) {
  const state = { at: { ...START } as Point, on: false };

  const glide = (run: DemoRun, to: Point, ms?: number, ease = easeInOut) => {
    const from = { ...state.at };
    // The artboard is large, so its distances count for less.
    const distance = Math.hypot(to.x - from.x, to.y - from.y) * 0.6;
    return run.animate(ms ?? travelMs(distance), (t) => {
      const e = ease(t);
      state.at = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    });
  };
  const visit = async (run: DemoRun, stops: Stop[], scroll: number) => {
    for (const s of stops) {
      const at = on(s, scroll);
      if (!(await glide(run, at))) return false;
      if (!(await glide(run, { x: at.x + DRIFT.x, y: at.y + DRIFT.y }, s.ms, easeDrift))) return false;
    }
    return true;
  };
  const scroll = (y: number, ms: number) => {
    for (const v of demo.views()) tiles.scrollTo(v.tile, y, ms);
  };

  const demo = createTileDemo<View>({
    bind: (tile) => ({ tile, cursor: tile.querySelector<HTMLElement>(".bp-cursor")! }),
    show(v) {
      v.cursor.style.translate = `${state.at.x}px ${state.at.y}px`;
      v.cursor.toggleAttribute("data-visible", state.on);
      tiles.demo(v.tile, state.on ? state.at : null);
    },
    async play(run) {
      state.at = { ...START };
      scroll(BRAND_SCROLL.overview, SCROLL_DOWN_MS); // from wherever a visitor left it
      run.render();
      if (!(await run.sleep(FIRST_HOLD))) return;
      for (;;) {
        // In from below, fading up, and over the first cards.
        state.at = { ...START };
        state.on = true;
        run.render();
        if (!(await visit(run, FIRST, BRAND_SCROLL.overview))) return;
        // Down the page, the arrow still.
        scroll(BRAND_SCROLL.end, SCROLL_DOWN_MS);
        if (!(await run.sleep(SCROLL_DOWN_MS + 150))) return;
        if (!(await visit(run, SECOND, BRAND_SCROLL.end))) return;
        state.on = false;
        if (!(await glide(run, AWAY, LEAVE_MS))) return;
        // Up to the cover, and back.
        scroll(BRAND_SCROLL.cover, COVER_MS);
        if (!(await run.sleep(COVER_MS + COVER_HOLD))) return;
        scroll(BRAND_SCROLL.overview, COVER_MS);
        if (!(await run.sleep(COVER_MS + HOLD_REST))) return;
      }
    },
    // The arrow fades where it is; the page stays where it is.
    rest() {
      state.on = false;
    },
    release(v) {
      v.cursor.removeAttribute("data-visible");
      tiles.demo(v.tile, null);
    },
  });
  return demo;
}
