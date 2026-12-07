import "./HeartTile.css";

// The heart rate tile in the Playground collage: a card with the live reading,
// a heart that beats at it, the day's peak and minimum, and a chart of each
// hour's range. The collage creates and recycles tiles imperatively, so this
// builds plain DOM, like folder-tile.ts.
//
// Everything is measured frame by frame from Angelika's screen recording of
// the widget (2×, so its px are halved here):
// - The card is laid out on a 256 × 252 artboard, scaled to the tile by
//   --hr-scale. Text sits on the recording's baselines, in PP Mori rather than
//   the recording's system font.
// - The heart beats at the reading on show: one beat every 60/BPM s, a strong
//   pulse and a weaker one (BEAT), 380ms in all.
// - The current hour's bar breathes, fading between full ink and 60% over 1s
//   each way, on and on, whatever else happens (HeartTile.css).
// - A new live reading comes every 5s, a beat or two from the last, within
//   the current hour's range.
// - A mouse over the chart shows the hour under it: its reading and time in
//   the header, its gridline darker, its bar in ink and the other bars dimmed.
//
// One clock drives every copy, so copies on screen show the same reading and
// beat together, and their bars breathe in step. A copy under the mouse beats
// on its own, at the hour it shows.

export const HEART_ARTBOARD = 256;
export const HEART_ASPECT = 252 / 256;

// The day, from the recording: each hour's range and the reading its bar
// shows on hover, about its middle. The last hour is now.
const HOURS: { label: string; lo: number; hi: number; bpm: number }[] = [
  { label: "12AM", lo: 58, hi: 66, bpm: 62 },
  { label: "1AM", lo: 56, hi: 63, bpm: 59 },
  { label: "2AM", lo: 53, hi: 60, bpm: 57 },
  { label: "3AM", lo: 51, hi: 58, bpm: 55 },
  { label: "4AM", lo: 54, hi: 61, bpm: 57 },
  { label: "5AM", lo: 57, hi: 64, bpm: 60 },
  { label: "6AM", lo: 56, hi: 70, bpm: 63 },
  { label: "7AM", lo: 62, hi: 75, bpm: 69 },
  { label: "8AM", lo: 66, hi: 82, bpm: 74 },
  { label: "9AM", lo: 64, hi: 78, bpm: 71 },
  { label: "10AM", lo: 61, hi: 72, bpm: 67 },
  { label: "11AM", lo: 66, hi: 83, bpm: 74 },
  { label: "12PM", lo: 70, hi: 90, bpm: 80 },
  { label: "1PM", lo: 78, hi: 97, bpm: 88 },
  { label: "2PM", lo: 72, hi: 88, bpm: 80 },
  { label: "3PM", lo: 66, hi: 80, bpm: 73 },
  { label: "4PM", lo: 60, hi: 74, bpm: 67 },
  { label: "5PM", lo: 64, hi: 82, bpm: 73 },
  { label: "6PM", lo: 70, hi: 86, bpm: 78 },
  { label: "7PM", lo: 66, hi: 78, bpm: 72 },
  { label: "8PM", lo: 60, hi: 72, bpm: 66 },
  { label: "9PM", lo: 63, hi: 74, bpm: 68 },
  { label: "10PM", lo: 66, hi: 75, bpm: 71 },
  { label: "11PM", lo: 68, hi: 75, bpm: 72 },
];
const NOW = HOURS.length - 1;
const PEAK = HOURS.reduce((a, h, i) => (h.hi > HOURS[a].hi ? i : a), 0);
const MIN = HOURS.reduce((a, h, i) => (h.lo < HOURS[a].lo ? i : a), 0);
const TOP = HOURS[PEAK].hi;
const BOTTOM = HOURS[MIN].lo;

// ─── The chart, on the artboard ─────────────────────────────────────────────
// Its grid is 84 tall from 126.75 down (HeartTile.css); the bars and markers
// are placed from the grid's top.
const GRID_X = 25.25; // the first hour's gridline
const GRID_STEP = 9;
const GRID_H = 84;
const PLOT_PAD = 12.25; // between the grid's ends and the peak and minimum
const gridX = (i: number) => GRID_X + i * GRID_STEP;
// A reading's height, from the grid's top.
const plotY = (v: number) => PLOT_PAD + ((TOP - v) / (TOP - BOTTOM)) * (GRID_H - 2 * PLOT_PAD);

// ─── Motion, as measured ────────────────────────────────────────────────────
const BEAT_MS = 380;
const BEAT: Keyframe[] = [
  { transform: "scale(1)", offset: 0, easing: "ease-out" },
  { transform: "scale(1.066)", offset: 0.24, easing: "ease-in-out" },
  { transform: "scale(0.989)", offset: 0.49, easing: "ease-in-out" },
  { transform: "scale(1.041)", offset: 0.72, easing: "ease-in-out" },
  { transform: "scale(1)", offset: 1 },
];
const BREATH_MS = 2000; // one fade out and back, 1s each way (HeartTile.css)
const LIVE_EVERY = 5000;
const LIVE_START = 68;

// The heart, drawn to the recording's: two 5.8px lobes, a shallow dip and a
// rounded point, stroked 2.1px, 22 × 19 with the stroke.
const HEART_PATH =
  "M9.63 17.41L2.88 11.08A5.8 5.8 0 0 1 11 2.8A5.8 5.8 0 0 1 19.12 11.08L12.37 17.41A2 2 0 0 1 9.63 17.41Z";

const markup = `
<div class="hr-card">
  <div class="hr-reading"><span class="hr-value">${LIVE_START}</span><span class="hr-unit">BPM</span><span class="hr-time"></span></div>
  <svg class="hr-heart" viewBox="0 0 22 19" aria-hidden="true"><path d="${HEART_PATH}"/></svg>
  <i class="hr-key hr-key-peak"></i>
  <div class="hr-stat hr-stat-peak"><span class="hr-label">PEAK:</span><span class="hr-num">${TOP} BPM</span></div>
  <i class="hr-key hr-key-min"></i>
  <div class="hr-stat hr-stat-min"><span class="hr-label">MIN:</span><span class="hr-num">${BOTTOM} BPM</span></div>
  <div class="hr-chart">
    ${HOURS.map(
      (h, i) => `<div class="hr-col"${i === NOW ? " data-now" : ""} style="left:${gridX(i) - GRID_STEP / 2}px">
      <i class="hr-grid"></i><i class="hr-bar" style="top:${plotY(h.hi)}px;height:${plotY(h.lo) - plotY(h.hi)}px"></i>
    </div>`,
    ).join("")}
    <i class="hr-peak" style="left:${gridX(PEAK)}px;top:${plotY(TOP)}px"></i>
    <i class="hr-min" style="left:${gridX(MIN)}px;top:${plotY(BOTTOM)}px"></i>
  </div>
  ${[0, 6, 12, 18].map((i) => `<span class="hr-axis" style="left:${gridX(i) - 4.5}px">${HOURS[i].label}</span>`).join("")}
  <div class="hr-hit"></div>
</div>`;

// A tile for the collage's pool. The collage sets its size and --hr-scale.
export function createHeartTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-heart";
  el.dataset.kind = "heart";
  el.innerHTML = markup;
  return el;
}

export interface HeartTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

interface TileState {
  tile: HTMLElement;
  card: HTMLElement;
  hit: HTMLElement;
  value: HTMLElement;
  time: HTMLElement;
  heart: SVGElement;
  cols: HTMLElement[];
  visible: boolean;
  hover: number; // the hour under the mouse, or -1
  pointer: { x: number; y: number } | null; // the mouse over the chart, in client px
  frame: number;
  lastBeat: number;
  timer: number; // its own beat while it shows an hour
  off: () => void;
}

export function createHeartTiles(): HeartTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();
  let live = LIVE_START;
  let liveBeat = 0;
  let liveTicker = 0;

  const bpmOf = (st: TileState) => (st.hover >= 0 ? HOURS[st.hover].bpm : live);

  const show = (st: TileState) => {
    const text = String(bpmOf(st));
    if (st.value.textContent !== text) st.value.textContent = text;
    const time = st.hover >= 0 ? HOURS[st.hover].label : "";
    if (st.time.textContent !== time) st.time.textContent = time;
  };

  const beat = (st: TileState) => {
    st.lastBeat = performance.now();
    if (!reduceMq.matches) st.heart.animate(BEAT, { duration: BEAT_MS });
  };

  // The live reading's beat, for every copy on screen that shows it.
  const onLiveBeat = () => {
    for (const st of tiles.values()) if (st.visible && st.hover < 0) beat(st);
    liveBeat = window.setTimeout(onLiveBeat, 60000 / live);
  };

  // A new reading a beat or two from the last, within the current hour.
  const onLiveReading = () => {
    const { lo, hi } = HOURS[NOW];
    const steps = [-2, -1, 1, 2].filter((d) => live + d >= lo && live + d <= hi);
    live += steps[Math.floor(Math.random() * steps.length)];
    for (const st of tiles.values()) if (st.hover < 0) show(st);
  };

  // The clock runs only while a copy is on screen.
  const update = () => {
    const any = [...tiles.values()].some((st) => st.visible);
    if (any && !liveTicker) {
      liveTicker = window.setInterval(onLiveReading, LIVE_EVERY);
      liveBeat = window.setTimeout(onLiveBeat, 0);
    } else if (!any && liveTicker) {
      clearInterval(liveTicker);
      clearTimeout(liveBeat);
      liveTicker = liveBeat = 0;
    }
  };

  // A copy showing an hour beats at that hour's reading, carrying on from its
  // last beat.
  const ownBeat = (st: TileState) => {
    clearTimeout(st.timer);
    st.timer = 0;
    if (st.hover < 0 || !st.visible) return;
    const wait = Math.max(0, st.lastBeat + 60000 / bpmOf(st) - performance.now());
    st.timer = window.setTimeout(() => {
      beat(st);
      ownBeat(st);
    }, wait);
  };

  const setHover = (st: TileState, i: number) => {
    if (i === st.hover) return;
    st.cols[st.hover]?.removeAttribute("data-on");
    st.cols[i]?.setAttribute("data-on", "");
    st.card.toggleAttribute("data-hover", i >= 0);
    st.hover = i;
    show(st);
    ownBeat(st);
  };

  // The collage can carry the chart out from under a still mouse, which fires
  // no pointerleave, and a still mouse can come to rest over another hour as
  // the chart moves. So while the mouse is over the chart, each frame checks
  // where it is.
  const track = (st: TileState) => {
    st.frame = 0;
    const p = st.pointer;
    if (!p) return;
    const hit = document.elementFromPoint(p.x, p.y);
    if (hit !== st.hit) {
      st.pointer = null;
      setHover(st, -1);
      return;
    }
    const r = st.card.getBoundingClientRect();
    const x = (p.x - r.left) / (r.width / HEART_ARTBOARD);
    setHover(st, Math.max(0, Math.min(NOW, Math.round((x - GRID_X) / GRID_STEP))));
    st.frame = requestAnimationFrame(() => track(st));
  };

  // Its bar breathes only while it is on screen, from the clock's phase, so
  // the copies breathe in step.
  const setVisible = (st: TileState, on: boolean) => {
    if (on === st.visible) return;
    st.visible = on;
    if (on) {
      st.tile.style.setProperty("--hr-phase", `${-(performance.now() % BREATH_MS)}ms`);
      show(st);
    } else {
      st.pointer = null;
      cancelAnimationFrame(st.frame);
      st.frame = 0;
      setHover(st, -1);
    }
    st.tile.toggleAttribute("data-live", on);
    update();
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const st = tiles.get(e.target as HTMLElement);
      if (st) setVisible(st, e.isIntersecting);
    }
  });

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    io.unobserve(tile);
    setVisible(st, false);
    st.off();
    tiles.delete(tile);
    update();
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const card = tile.querySelector<HTMLElement>(".hr-card")!;
      const st: TileState = {
        tile,
        card,
        hit: tile.querySelector<HTMLElement>(".hr-hit")!,
        value: tile.querySelector<HTMLElement>(".hr-value")!,
        time: tile.querySelector<HTMLElement>(".hr-time")!,
        heart: tile.querySelector<SVGElement>(".hr-heart")!,
        cols: [...tile.querySelectorAll<HTMLElement>(".hr-col")],
        visible: false,
        hover: -1,
        pointer: null,
        frame: 0,
        lastBeat: 0,
        timer: 0,
        off: () => {},
      };
      // A mouse or pen shows the hour under it, on movement rather than
      // entry: Safari replays a stale enter when a tab comes back. A touch
      // belongs to the collage, which pans.
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        st.pointer = { x: e.clientX, y: e.clientY };
        if (!st.frame) track(st);
      };
      const onLeave = () => {
        st.pointer = null;
        cancelAnimationFrame(st.frame);
        st.frame = 0;
        setHover(st, -1);
      };
      st.hit.addEventListener("pointermove", onMove);
      st.hit.addEventListener("pointerleave", onLeave);
      st.off = () => {
        st.hit.removeEventListener("pointermove", onMove);
        st.hit.removeEventListener("pointerleave", onLeave);
      };
      tiles.set(tile, st);
      show(st);
      io.observe(tile);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
      io.disconnect();
    },
  };
}
