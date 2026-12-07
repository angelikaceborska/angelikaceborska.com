import "./DockTile.css";

// The macOS-style dock tile in the Playground collage: a small desktop whose
// dock magnifies its icons in a fisheye as the pointer sweeps across them,
// the neighbours easing up in tow, and bounces an icon when it is pressed.
// The collage creates and recycles tiles imperatively, so this builds plain
// DOM, like folder-tile.ts.
//
// The motion is the reference's (a "macOS dock" gem), with every value as it
// was: each frame, every icon's target scale is 1 + MAX × smoothstep of its
// distance to the pointer over RANGE, and its scale eases toward it by EASE.
// The scale grows the icon's box (width and height), not a transform, so the
// neighbours are pushed apart and the bar widens, as on macOS.
//
// The desktop is laid out at DOCK_ARTBOARD px, the reference's own sizes, and
// scaled to the tile by --dk-scale. Distances to the pointer are measured in
// those px too, so the fisheye spans the same icons at every tile size.

export const DOCK_ARTBOARD = 680;
export const DOCK_ASPECT = 425 / 680; // a 16:10 screen

// ─── Tuning: the reference's, verbatim ──────────────────────────────────────
const MAX = 0.62; // extra scale at the pointer (peak = 1 + MAX)
const RANGE = 150; // px of influence either side of the pointer
const EASE = 0.24; // lerp toward the target scale, per frame
const FOCUS_SCALE = 1.45;

// The reference's icons, hot-linked from its CDN like the collage's
// placeholder photos.
const CDN = "https://byqsupply-components.netlify.app/byq-gems/gems/macos-dock-01/assets/medias";
const APPS = [
  { name: "Safari", src: `${CDN}/safari.png`, dot: true },
  { name: "Mail", src: `${CDN}/mail.png`, dot: true },
  { name: "Messages", src: `${CDN}/messages.png`, dot: true },
  { name: "Notes", src: `${CDN}/notes.png`, dot: true },
  { name: "Photos", src: `${CDN}/photos.png`, dot: false },
  { name: "Calculator", src: `${CDN}/calculator.png`, dot: false },
  { name: "Settings", src: `${CDN}/settings.png`, dot: false },
];
const TRASH = { name: "Trash", src: `${CDN}/trash.png`, dot: false };

const ITEM = ".dk-item";
const BOUNCE = "dk-bounce";

const item = ({ name, src, dot }: (typeof APPS)[number]) => `
<button type="button" tabindex="-1" class="dk-item" aria-label="${name}">
  <span class="dk-tip" aria-hidden="true">${name}</span>
  <span class="dk-icon"><img src="${src}" alt="" decoding="async" draggable="false"></span>
  ${dot ? `<span class="dk-dot" aria-hidden="true"></span>` : ""}
</button>`;

const markup = `
<div class="dk-screen">
  <nav class="dk-bar" aria-label="Dock">
    ${APPS.map(item).join("")}
    <span class="dk-divider" aria-hidden="true"></span>
    ${item(TRASH)}
  </nav>
</div>`;

// A tile for the collage's pool. The collage sets its size and --dk-scale.
export function createDockTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-dock";
  el.dataset.kind = "dock";
  el.innerHTML = markup;
  return el;
}

// True when a pointer lands on an icon, which the collage must not turn into
// a drag (its pointer capture would swallow the press).
export function isDockControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(ITEM) !== null;
}

export interface DockTiles {
  // `scale` is tile px per artboard px.
  attach(tile: HTMLElement, scale: number): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

interface TileState {
  bar: HTMLElement;
  items: HTMLButtonElement[];
  icons: HTMLElement[];
  scales: number[];
  scale: number;
  // The pointer over the dock, in client px; null when it is elsewhere.
  pointer: { x: number; y: number } | null;
  focus: number; // the icon with keyboard focus, or -1
  frame: number;
  off: () => void; // removes its listeners
}

export function createDockTiles(): DockTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();

  const frame = (st: TileState) => {
    const { icons, scales, pointer } = st;
    // The collage can carry the dock out from under a still pointer, which
    // fires no pointerleave, so each frame checks it is still over the dock.
    if (pointer) {
      const hit = document.elementFromPoint(pointer.x, pointer.y);
      if (!hit || !st.bar.contains(hit)) st.pointer = null;
    }
    // Every icon's centre is read before any is written, so the dock is laid
    // out once a frame rather than once per icon.
    const centres = st.pointer
      ? icons.map((el) => {
          const r = el.getBoundingClientRect();
          return r.left + r.width / 2;
        })
      : null;
    let settled = true;
    for (let i = 0; i < icons.length; i++) {
      let target = 1;
      if (st.pointer && centres) {
        const k = Math.max(0, 1 - Math.abs(st.pointer.x - centres[i]) / st.scale / RANGE);
        target = 1 + MAX * (k * k * (3 - 2 * k));
      }
      if (i === st.focus) target = Math.max(target, FOCUS_SCALE);
      scales[i] += (target - scales[i]) * EASE;
      if (Math.abs(target - scales[i]) > 0.001) settled = false;
      icons[i].style.setProperty("--s", scales[i].toFixed(3));
    }
    st.frame =
      settled && !st.pointer && st.focus === -1 ? 0 : requestAnimationFrame(() => frame(st));
  };

  const kick = (st: TileState) => {
    if (!st.frame) st.frame = requestAnimationFrame(() => frame(st));
  };

  const bounce = (el: HTMLElement) => {
    if (reduceMq.matches) return;
    el.classList.remove(BOUNCE);
    void el.offsetWidth; // a reflow, so a quick second press replays it
    el.classList.add(BOUNCE);
  };

  const wire = (st: TileState) => {
    const { bar, items } = st;
    const reduce = reduceMq.matches;
    const onMove = (e: PointerEvent) => {
      st.pointer = { x: e.clientX, y: e.clientY };
      kick(st);
    };
    const onLeave = () => {
      st.pointer = null;
      kick(st);
    };
    if (!reduce) {
      bar.addEventListener("pointermove", onMove);
      bar.addEventListener("pointerleave", onLeave);
    }

    const offs = items.map((el, i) => {
      // Only keyboard focus magnifies: a click also focuses the button in
      // Chrome, which would leave its icon large once the pointer has gone.
      // With reduced motion CSS does the focus pop, and the loop must not
      // write --s over it.
      const onFocus = () => {
        if (reduce || !el.matches(":focus-visible")) return;
        st.focus = i;
        kick(st);
      };
      const onBlur = () => {
        if (reduce) return;
        if (st.focus === i) st.focus = -1;
        kick(st);
      };
      const onDown = () => bounce(el);
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") bounce(el);
      };
      const onEnd = () => el.classList.remove(BOUNCE);
      el.addEventListener("focus", onFocus);
      el.addEventListener("blur", onBlur);
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("keydown", onKey);
      el.addEventListener("animationend", onEnd);
      return () => {
        el.removeEventListener("focus", onFocus);
        el.removeEventListener("blur", onBlur);
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("keydown", onKey);
        el.removeEventListener("animationend", onEnd);
      };
    });

    return () => {
      if (!reduce) {
        bar.removeEventListener("pointermove", onMove);
        bar.removeEventListener("pointerleave", onLeave);
      }
      for (const off of offs) off();
    };
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    st.off();
    cancelAnimationFrame(st.frame);
    // It goes back to the pool at rest.
    st.icons.forEach((el, i) => {
      st.scales[i] = 1;
      el.style.setProperty("--s", "1");
    });
    for (const el of st.items) el.classList.remove(BOUNCE);
    if (document.activeElement instanceof HTMLElement && tile.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  };

  return {
    attach(tile, scale) {
      const existing = tiles.get(tile);
      if (existing) {
        existing.scale = scale;
        return;
      }
      const bar = tile.querySelector<HTMLElement>(".dk-bar")!;
      const items = [...tile.querySelectorAll<HTMLButtonElement>(ITEM)];
      const icons = items.map((el) => el.querySelector<HTMLElement>(".dk-icon")!);
      const st: TileState = {
        bar,
        items,
        icons,
        scales: icons.map(() => 1),
        scale,
        pointer: null,
        focus: -1,
        frame: 0,
        off: () => {},
      };
      st.off = wire(st);
      tiles.set(tile, st);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
    },
  };
}
