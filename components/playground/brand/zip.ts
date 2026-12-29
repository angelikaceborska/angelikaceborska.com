import { clamp } from "../demo-loop";
import { spring } from "./motion";

// The zip folder on the brand portal's Downloads card (brand-tile.ts): the
// portal's ZipFolder (~/Camerall/brand), after Angelika's screen recording of
// one, as plain DOM. Zipped shut at rest. Pointed at, the pull runs down, the
// tapes bow apart above it and three sheets come out of the seam. Let go, it
// zips itself up as the recording does: a tug, a creep, a slip back, three
// times over, then a last pull that slams into the stop and rocks the folder.
//
// OPEN and CLOSE are the pull's place in the recording at 60fps (0 zipped, 1
// open), and JOLT_Y and JOLT_TURN the folder's lift and lean through the
// slam. The numbers and the drawing are the portal's. What differs: the
// sheets' shadows are plain shapes, not blurs, since the sheets are redrawn
// as they move, and one loop drives it all, running only while it moves.

const PANEL = { x: 10.7, y: 20.5, w: 122, r: 6 };
const AXIS = 98.7;
const STOP = { y: 32.9, w: 3.5, h: 3.2 };
const PULL = { shut: 31.7, open: 105.6 };
const TRAVEL = PULL.open - PULL.shut;
const TEETH = { from: STOP.y + STOP.h + 0.5, to: 156, step: 3.5, off: 1.45, w: 1.9, h: 1.5 };

// prettier-ignore
const OPEN = [
  0, 0, 0.003, 0.007, 0.007, 0.014, 0.024, 0.044, 0.065, 0.088, 0.122, 0.163, 0.207, 0.262, 0.323, 0.395, 0.463, 0.565, 0.68, 0.68,
  0.731, 0.772, 0.81, 0.844, 0.867, 0.891, 0.922, 0.939, 0.956, 0.963, 0.976, 0.983, 0.993, 0.993, 0.997, 1, 1, 1,
];
// prettier-ignore
const CLOSE = [
  1, 0.952, 0.949, 0.925, 0.925, 0.888, 0.84, 0.81, 0.793, 0.786, 0.779, 0.779, 0.776, 0.776, 0.776, 0.772, 0.772, 0.769, 0.765, 0.765,
  0.762, 0.762, 0.762, 0.762, 0.762, 0.762, 0.752, 0.741, 0.738, 0.731, 0.724, 0.718, 0.714, 0.704, 0.704, 0.701, 0.697, 0.697, 0.694,
  0.69, 0.687, 0.684, 0.684, 0.68, 0.68, 0.68, 0.677, 0.677, 0.677, 0.673, 0.673, 0.673, 0.673, 0.67, 0.67, 0.67, 0.67, 0.67, 0.67, 0.67,
  0.67, 0.673, 0.673, 0.684, 0.694, 0.704, 0.711, 0.718, 0.721, 0.721, 0.718, 0.711, 0.687, 0.646, 0.592, 0.565, 0.548, 0.537, 0.534,
  0.527, 0.527, 0.527, 0.527, 0.524, 0.517, 0.51, 0.51, 0.503, 0.503, 0.503, 0.5, 0.5, 0.5, 0.5, 0.49, 0.483, 0.473, 0.473, 0.466, 0.446,
  0.442, 0.435, 0.429, 0.422, 0.422, 0.415, 0.412, 0.408, 0.405, 0.405, 0.401, 0.401, 0.398, 0.395, 0.395, 0.391, 0.388, 0.388, 0.384,
  0.384, 0.384, 0.381, 0.381, 0.381, 0.381, 0.378, 0.378, 0.378, 0.378, 0.378, 0.378, 0.378, 0.381, 0.384, 0.395, 0.405, 0.405, 0.418,
  0.425, 0.425, 0.429, 0.432, 0.432, 0.429, 0.425, 0.405, 0.32, 0.269, 0.245, 0.245, 0.231, 0.221, 0.214, 0.211, 0.211, 0.211, 0.211,
  0.207, 0.204, 0.204, 0.197, 0.19, 0.17, 0.16, 0.146, 0.136, 0.122, 0.105, 0.085, 0.065, 0.041, 0.003, -0.024, -0.044, -0.044, -0.054,
  -0.058, -0.058, -0.054, -0.027, -0.007, 0.01, 0.024, 0.031, 0.034, 0.034, 0.02, 0.01, 0.003, -0.003, -0.01, -0.01, -0.014, -0.01,
  -0.007, -0.007, 0, 0, 0, 0,
];
const JOLT_AT = 2830; // when the pull hits the stop, ms into CLOSE
// prettier-ignore
const JOLT_Y = [
  0, -2.41, -4.17, -4.17, -5.14, -5.62, -5.62, -5.14, -2.73, -0.8, 0.64, 2.09, 2.89, 3.37, 3.21, 1.93, 1.12, 0.32, -0.48, -0.8, -1.12,
  -1.12, -0.96, -0.64, -0.48, 0, 0,
];
// prettier-ignore
const JOLT_TURN = [
  0, -0.36, -0.72, -0.72, -0.72, -1.07, -1.07, -1.43, -1.07, -0.36, 0, 0.36, 0.72, 1.07, 1.43, 0.72, 0.36, 0, -0.36, -0.36, -0.36, -0.36,
  0, 0, -0.36, 0, 0,
];

const FRAME = 1000 / 60;
// A 60fps table at `ms`, held at its ends.
const read = (table: number[], ms: number) => {
  const i = clamp(ms / FRAME, 0, table.length - 1);
  const a = Math.min(table.length - 2, Math.floor(i));
  return table[a] + (table[a + 1] - table[a]) * (i - a);
};
const lengthOf = (table: number[]) => (table.length - 1) * FRAME;

// How far the tapes bow apart at `t` (0 at the stop, 1 at the pull) of an
// opening `len` long.
const bow = (t: number, len: number) => Math.min(1.4, len * 0.035) * Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.8);

// The teeth for a pull at `z`: interleaved below it, the tapes bowed apart
// above it. `right` is the open right-hand tape alone, under the sheets.
function teethPath(z: number, right: boolean) {
  const y1 = PULL.shut + z * TRAVEL + 1;
  const len = Math.max(0, y1 - TEETH.from);
  let d = "";
  for (let k = 0, y = TEETH.from; y < TEETH.to; k++, y += TEETH.step / 2) {
    const side = k % 2 ? 1 : -1;
    const open = y < y1 && len > 0.5;
    if (right !== (open && side === 1)) continue;
    const x = AXIS + side * (TEETH.off + (open ? bow((y - TEETH.from) / len, len) : 0)) - TEETH.w / 2;
    d += `M${x.toFixed(2)} ${y.toFixed(2)}h${TEETH.w}v${TEETH.h}h${-TEETH.w}z`;
  }
  return d || "M0 0";
}

// The inside, showing between the bowed tapes.
function seamPath(z: number) {
  const y0 = TEETH.from;
  const len = PULL.shut + z * TRAVEL + 1 - y0;
  if (len < 1) return "M0 0";
  const pts = Array.from({ length: 13 }, (_, i) => [y0 + (i / 12) * len, 0.5 + bow(i / 12, len)]);
  const side = (s: number) => pts.map(([y, w]) => `${(AXIS + s * w).toFixed(2)} ${y.toFixed(2)}`);
  return `M${side(-1).join("L")}L${side(1).reverse().join("L")}Z`;
}

const line = (x: number, y: number, w: number) => `<rect class="bpz-print" x="${x}" y="${y}" width="${w}" height="2.3" rx="1.15"/>`;
// The letter, the picture and the slip of paper, from the top of the seam down.
const SHEETS = [
  { left: AXIS - 14, top: 35, w: 40, h: 62, turn: 5, delay: 220, body: line(16, 26.6, 18.6) + line(16, 32.6, 11) + line(16, 38.6, 15) },
  { left: AXIS - 12, top: 68, w: 30, h: 42, turn: 3, delay: 300, body: `<rect class="bpz-print" x="13.5" y="7.4" width="12.5" height="23" rx="1.8"/>` },
  { left: AXIS - 10, top: 97, w: 26, h: 20, turn: -2, delay: 380, body: line(12, 6, 9) },
];
const SHEET_MS = 600;
const SHEET_EASE = spring(0.35);

let copies = 0;

export function zipMarkup() {
  const id = `bpz-${++copies}`;
  const edge = PANEL.x + PANEL.w;
  return `
<svg class="bpz" viewBox="0 0 146 152" width="146" height="152">
  <defs>
    <clipPath id="${id}-out"><rect data-z="clip" x="${AXIS + 0.6}" y="${TEETH.from - 1}" width="60" height="0"/></clipPath>
    <linearGradient id="${id}-tab" x1="0" y1="0" x2="0" y2="1"><stop class="bpz-tab0" offset="0"/><stop class="bpz-tab1" offset="1"/></linearGradient>
    <linearGradient id="${id}-pull" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2a2e"/><stop offset=".45" stop-color="#141416"/><stop offset="1" stop-color="#060607"/></linearGradient>
  </defs>
  <g data-z="all">
    <path fill="url(#${id}-tab)" d="M${PANEL.x} 34V16.4a5 5 0 0 1 5-5H49.4c2 0 3.6 1 4.7 2.7l2.6 4.1c.9 1.4 2.4 2.3 4.1 2.3H${edge - PANEL.r}a${PANEL.r} ${PANEL.r} 0 0 1 ${PANEL.r} ${PANEL.r}V34Z"/>
    <rect class="bpz-panel" x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="150" rx="${PANEL.r}"/>
    <g class="bpz-label"><rect x="22.7" y="34.7" width="43" height="3.2" rx="1.6"/><rect x="69.3" y="34.7" width="14" height="3.2" rx="1.6"/><rect x="22.7" y="42.1" width="30" height="3.2" rx="1.6"/></g>
    <path class="bpz-seam" data-z="seam" d="M0 0"/>
    <path class="bpz-teeth" data-z="under" d="M0 0"/>
    <g clip-path="url(#${id}-out)">
      ${SHEETS.map(
        (s) => `<g data-z="sheet" transform="translate(${-(s.w - 2)} 0)">
        <rect class="bpz-shade" x="${s.left + 0.8}" y="${s.top + 1.6}" width="${s.w}" height="${s.h}" rx="2.6"/>
        <rect class="bpz-sheet" x="${s.left}" y="${s.top}" width="${s.w}" height="${s.h}" rx="2.6"/>
        <g transform="translate(${s.left} ${s.top})">${s.body}</g>
      </g>`,
      ).join("")}
    </g>
    <path class="bpz-teeth" data-z="teeth" d="${teethPath(0, false)}"/>
    <rect class="bpz-teeth" x="${AXIS - STOP.w / 2}" y="${STOP.y}" width="${STOP.w}" height="${STOP.h}" rx=".8"/>
    <g data-z="slider" transform="translate(${AXIS} ${PULL.shut})">
      <rect x="-3.5" width="7" height="9.6" rx="2.4" fill="#2c2c30"/>
      <rect x="-1.1" y="1" width="2.2" height="5" rx="1.1" fill="#4a4a50"/>
      <g data-z="pull" transform="rotate(-7 0 6)">
        <rect x="-3.8" y="5" width="7.6" height="17" rx="3.8" fill="url(#${id}-pull)"/>
        <rect x="-1.1" y="15.2" width="2.2" height="4.4" rx="1.1" fill="#fff" opacity=".92"/>
      </g>
    </g>
  </g>
</svg>`;
}

const HANG = -7; // the pull hangs a little to the left

export function createZip(root: HTMLElement) {
  const part = (name: string) => root.querySelector<SVGElement>(`[data-z="${name}"]`)!;
  const all = part("all");
  const clip = part("clip");
  const seam = part("seam");
  const under = part("under");
  const teeth = part("teeth");
  const slider = part("slider");
  const pull = part("pull");
  const sheets = [...root.querySelectorAll<SVGElement>('[data-z="sheet"]')];

  let raf = 0;
  let zip = 0; // the pull, 0 zipped … 1 open
  let out = SHEETS.map(() => 0); // how far each sheet is out
  let outFrom = out; // and was, as the move set off
  let swing = HANG;
  let swingV = 0;
  // The move under way: the pull at `ms` into it, and when it is over.
  let move: { t0: number; opening: boolean; at: (ms: number) => number; ms: number; jolt: number } | null = null;

  const draw = (lift: number, lean: number) => {
    all.setAttribute("transform", lift || lean ? `translate(0 ${lift.toFixed(2)}) rotate(${lean.toFixed(2)} 73 90)` : "");
    seam.setAttribute("d", seamPath(zip));
    under.setAttribute("d", teethPath(zip, true));
    teeth.setAttribute("d", teethPath(zip, false));
    clip.setAttribute("height", Math.max(0, PULL.shut + zip * TRAVEL + 12 - (TEETH.from - 1)).toFixed(2));
    slider.setAttribute("transform", `translate(${AXIS} ${(PULL.shut + zip * TRAVEL).toFixed(2)})`);
    pull.setAttribute("transform", `rotate(${swing.toFixed(2)} 0 6)`);
    const open = clamp((zip - 0.1) / 0.55, 0, 1);
    SHEETS.forEach((s, i) => {
      const o = open < 1 ? Math.min(out[i], open) : out[i];
      const x = -(1 - o) * (s.w - 2);
      sheets[i].setAttribute("transform", `translate(${x.toFixed(2)} 0) rotate(${(o * s.turn).toFixed(2)} ${s.left} ${s.top + s.h / 2})`);
    });
  };

  let last = 0;
  const tick = (now: number) => {
    raf = 0;
    if (!move) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    const t = now - move.t0;
    const was = zip;
    zip = move.at(t);
    if (move.opening) out = outFrom.map((o, i) => (t > SHEETS[i].delay ? o + (1 - o) * SHEET_EASE((t - SHEETS[i].delay) / SHEET_MS) : o));
    else if (t >= move.jolt) out = out.map(() => 0); // tucked away once the seam has shut
    // The pull swings with its own speed, on the portal's spring.
    const to = HANG + clamp(((zip - was) / dt) * 18, -28, 28);
    swingV += ((to - swing) * 220 - swingV * 8) * (dt / 0.6);
    swing += swingV * dt;
    const j = move.opening ? -1 : t - move.jolt;
    draw(j > 0 ? read(JOLT_Y, j) : 0, j > 0 ? read(JOLT_TURN, j) : 0);
    if (t < move.ms || Math.abs(swing - HANG) > 0.2 || Math.abs(swingV) > 2) raf = requestAnimationFrame(tick);
    else move = null;
  };
  const go = (m: Omit<NonNullable<typeof move>, "t0">) => {
    last = performance.now();
    move = { ...m, t0: last };
    outFrom = out;
    if (!raf) raf = requestAnimationFrame(tick);
  };

  return {
    on() {
      const from = zip;
      if (from < 0.02) go({ opening: true, at: (t) => read(OPEN, t), ms: 1300, jolt: 0 });
      else {
        // From part way, the rest of the way.
        const ms = 200 + 350 * (1 - from);
        const ease = (t: number) => (1 - Math.cos(Math.PI * clamp(t / ms, 0, 1))) / 2;
        go({ opening: true, at: (t) => from + (1 - from) * ease(t), ms: 1300, jolt: 0 });
      }
    },
    off() {
      const from = zip;
      if (from > 0.95) go({ opening: false, at: (t) => read(CLOSE, t), ms: Math.max(lengthOf(CLOSE), JOLT_AT + lengthOf(JOLT_Y)), jolt: JOLT_AT });
      else if (from > 0.01) {
        const stops = [from, -0.05, 0.03, 0];
        const times = [0, 330, 451, 550];
        const at = (t: number) => {
          if (t >= 550) return 0;
          const i = t < times[1] ? 0 : t < times[2] ? 1 : 2;
          const k = (1 - Math.cos((Math.PI * (t - times[i])) / (times[i + 1] - times[i]))) / 2;
          return stops[i] + (stops[i + 1] - stops[i]) * k;
        };
        go({ opening: false, at, ms: 320 + lengthOf(JOLT_Y), jolt: 320 });
      }
    },
    // Zipped shut, with nothing running.
    reset() {
      cancelAnimationFrame(raf);
      raf = 0;
      move = null;
      zip = 0;
      out = SHEETS.map(() => 0);
      swing = HANG;
      swingV = 0;
      draw(0, 0);
    },
  };
}
