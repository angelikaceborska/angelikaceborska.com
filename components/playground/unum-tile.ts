import { assetUrl } from "@/components/bar-chart/asset";
import cursorImg from "@/components/bar-chart/icons/cursor.svg";
import { asset } from "./assets";
import "./UnumTile.css";

// The UNUM desktop tile in the Playground collage, from the Figma section
// "UNUM Desktop" (940:2104): the corner of UNUM's studio, its boards in a
// grid, where the plus button opens a quick-action menu of three cards (New
// Board, Upload Assets, Import Assets) over the studio, blurred and whitened.
// The closed frame is "Desktop" 940:2185, the open one 937:1467, and 940:2516
// is open with New Board under the pointer. The collage creates and recycles
// tiles imperatively, so this builds plain DOM, like folder-tile.ts.
//
// It is laid out on Figma's 1131 × 1132 frame at the sizes in Figma and
// scaled to the tile by --un-scale. Only what shows of the studio is built:
// it runs on far past the frame's left and bottom edges, and its sidebar,
// logo, tabs and first two columns of boards are all off the frame. Figma
// draws strokes inside, outside the layout, so here they are inset
// box-shadows, or an overlay where a photo runs to the edge; the studio's own
// stroke is outside it, a band of white at 50% over the gradient. There are no
// dark frames, so the tile is the same in dark mode.
//
// The motion is Angelika's animation reference (a screen recording),
// measured frame by frame:
// - The plus turns a quarter of the way round, 45° to an X (120ms).
// - The studio blurs and whitens over 400ms on an ease-out cubic.
// - The cards drop in, left to right 67ms apart, the first 135ms after the
//   click: each comes down from 72px higher (0.225 of its height) and grows
//   from 0.915, on an ease-out cubic of 420ms. It is there at 0.45 from the
//   first frame and full by 280ms, and comes into focus from a blur of 20px
//   by 150ms.
// - A card under the pointer fills with white (130ms in, 150ms out).
// - Closing, the X turns back (110ms). From 75ms after the click the cards
//   leave right to left, 33ms apart, each rising 50px on an ease-in as it
//   shrinks a little, blurs and fades (180ms). From 55ms the studio comes
//   back into focus on an ease-in-out (320ms).
//
// Figma's backdrop is a 30px background blur under white at 80% ("Blur",
// 940:2783). A live backdrop-filter on a moving tile costs frames, so the
// blur is baked (scripts/unum-backdrop.py) into two images, a light one and
// the full one, which cross-fade in over the studio under a white veil that
// fades up: the light blur arrives in the first 37ms, as the reference's
// blur grows fastest then. The cards' own 12px glass blurs that already
// blurred backdrop, which shows no difference, so they are their fill alone.
//
// A click on the plus opens the menu and on the X closes it, and a click on
// a card closes it too, as picking an action would. With reduced motion the
// menu opens and closes at once.

export const UNUM_ARTBOARD = 1131;
export const UNUM_ASPECT = 1132 / 1131;

// Where the menu and the plus are, in artboard px, for the demo's arrow.
export const UNUM_MENU = { x: 28, y: 352, w: 302.333, h: 320, gap: 24 };
export const UNUM_PLUS = { x: 915.73, y: 272, size: 68 };

const DIR = "/playground/unum";

const img = (name: string, cls: string) =>
  `<img class="${cls}" src="${asset(`${DIR}/${name}`)}" alt="" decoding="async" draggable="false">`;

// The boards that show: the right two columns of the first two rows. Those
// in the second row show their header and the top row of photos only.
const BOARDS = [
  { id: "flor", title: "Flor", count: "52 assets", photos: 6, members: [] as string[] },
  { id: "north", title: "Studio North", count: "24 assets", photos: 6, members: ["avatar", "avatar1"] },
  { id: "brew", title: "Brew", count: "67 assets", photos: 3, members: ["avatar", "avatar2"] },
  { id: "harvest", title: "Harvest", count: "6 assets", photos: 3, members: [], wide: true },
];

const board = (b: (typeof BOARDS)[number]) => `
  <div class="un-board">
    <div class="un-board-head">
      <div class="un-board-id"${"wide" in b ? " data-wide" : ""}>
        ${img(`${b.id}.webp`, "un-board-avatar")}
        <div><p class="un-board-title">${b.title}</p><p class="un-board-count">${b.count}</p></div>
      </div>
      ${
        b.members.length
          ? `<div class="un-members">${b.members.map((m) => `<span class="un-member">${img(`${m}.webp`, "")}</span>`).join("")}</div>`
          : ""
      }
    </div>
    <div class="un-thumbs">
      ${Array.from({ length: b.photos }, (_, i) => img(`${b.id}-${i + 1}.webp`, "")).join("")}
    </div>
  </div>`;

const card = (icon: string, first: string, second: string) => `
  <button type="button" tabindex="-1" class="un-card">
    <span class="un-card-icon">${icon}</span>
    <span class="un-card-copy"><span>${first}</span><span>${second}</span></span>
  </button>`;

const markup = `
<div class="un">
  ${img("bg.webp", "un-bg")}
  <div class="un-studio">
    <div class="un-nav-rule"></div>
    <div class="un-nav">
      <div class="un-search">
        <span class="un-search-label">${img("search.svg", "")}<span>Search</span></span>
        <span class="un-keys">
          <span class="un-key"><span class="un-cmd">${img("command.svg", "")}</span></span>
          <span class="un-key un-key-k">K</span>
        </span>
      </div>
      <span class="un-me">${img("avatar.webp", "un-me-avatar")}${img("team.webp", "un-me-team")}</span>
      <span class="un-icon-box">${img("bell.svg", "")}</span>
    </div>
    <div class="un-filters">
      <span class="un-tag">Shared</span>
      <span class="un-tag">Private</span>
      <span class="un-icon-box un-sliders">${img("sliders.svg", "")}</span>
    </div>
    <div class="un-boards">${BOARDS.map(board).join("")}</div>
    ${img("blur-1.webp", "un-shade")}
    ${img("blur-2.webp", "un-shade")}
    <div class="un-shade un-veil"></div>
    <div class="un-menu">
      ${card(img("boards.svg", ""), "New", "Board")}
      ${card(`<span class="un-glyph un-cloud">${img("cloud.svg", "")}</span>`, "Upload", "Assets")}
      ${card(`<span class="un-glyph un-import">${img("import.svg", "")}</span>`, "Import", "Assets")}
    </div>
    <button type="button" tabindex="-1" class="un-plus" aria-expanded="false" aria-label="Quick actions">
      <span class="un-plus-icon">${img("plus.svg", "")}</span>
    </button>
  </div>
  <img class="un-cursor" src="${assetUrl(cursorImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --un-scale.
export function createUnumTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-unum";
  el.dataset.kind = "unum";
  el.innerHTML = markup;
  return el;
}

// True when a pointer lands on the plus or a card, which the collage must
// not turn into a drag (its pointer capture would swallow the click).
export function isUnumControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(".un-plus, .un[data-open] .un-card") !== null;
}

export interface UnumTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

// ─── the motion (see the header) ────────────────────────────────────────────
const ICON_OPEN_MS = 120;
const ICON_CLOSE_MS = 110;
const SHADE_OPEN_MS = 400;
const SHADE_CLOSE_MS = 320;
const SHADE_CLOSE_DELAY = 55;
const LIGHT_BLUR = 0.25; // how far in the light blur is all there
const CARD_IN_DELAY = 135;
const CARD_IN_STAGGER = 67;
const CARD_IN_MS = 420;
const CARD_IN_FROM = "translateY(-72px) scale(0.915)";
const CARD_OUT_DELAY = 75;
const CARD_OUT_STAGGER = 33;
const CARD_OUT_MS = 180;
const CARD_OUT_TO = "translateY(-50px) scale(0.95)";

const EASE_OUT_CUBIC = "cubic-bezier(0.33, 1, 0.68, 1)";
const EASE_IN_QUAD = "cubic-bezier(0.11, 0, 0.5, 0)";
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// The backdrop's three layers at progress p (0 closed, 1 open): the light
// blur, the full blur over it, and the veil.
const shadeAt = (p: number) => [clamp01(p / LIGHT_BLUR), clamp01((p - LIGHT_BLUR) / (1 - LIGHT_BLUR)), p];

interface Shade {
  from: number;
  to: number;
  start: number; // performance.now() when it sets off, delay included
  ms: number;
  ease: (t: number) => number;
}

interface TileState {
  root: HTMLElement;
  plus: HTMLButtonElement;
  icon: HTMLElement;
  cards: HTMLElement[];
  shades: HTMLElement[];
  open: boolean;
  shade: Shade | null;
  anims: Set<Animation>;
  off: () => void;
}

export function createUnumTiles(): UnumTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const states = new Map<HTMLElement, TileState>();

  // Runs an animation that rests as the CSS has it once it ends.
  const run = (st: TileState, el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    const a = el.animate(frames, { fill: "both", ...opts });
    st.anims.add(a);
    a.onfinish = () => {
      st.anims.delete(a);
      a.cancel();
    };
    return a;
  };

  const shadeProgress = (st: TileState, now: number) => {
    const s = st.shade;
    if (!s) return st.open ? 1 : 0;
    const t = clamp01((now - s.start) / s.ms);
    return s.from + (s.to - s.from) * s.ease(t);
  };

  // Stops everything where it is: what was running is read off the
  // elements, so the next move sets off from there.
  const freeze = (st: TileState) => {
    const now = performance.now();
    const p = shadeProgress(st, now);
    const from = {
      icon: getComputedStyle(st.icon).rotate,
      cards: st.cards.map((c) => {
        const cs = getComputedStyle(c);
        return { transform: cs.transform, opacity: Number(cs.opacity), filter: cs.filter };
      }),
    };
    for (const a of st.anims) a.cancel();
    st.anims.clear();
    st.shade = null;
    return { p, ...from };
  };

  const shadeTo = (st: TileState, from: number, to: number, ms: number, delay: number, ease: (t: number) => number) => {
    if (ms <= 0) return;
    st.shade = { from, to, start: performance.now() + delay, ms, ease };
    const STEPS = 16;
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => shadeAt(from + (to - from) * ease(i / STEPS)));
    st.shades.forEach((el, k) => {
      const a = run(st, el, frames.map((f) => ({ opacity: f[k] })), { duration: ms, delay, easing: "linear" });
      if (k === 0) a.addEventListener("finish", () => (st.shade = null));
    });
  };

  const setOpen = (st: TileState, open: boolean) => {
    if (open === st.open) return;
    const was = freeze(st);
    st.open = open;
    st.root.toggleAttribute("data-open", open);
    st.plus.setAttribute("aria-expanded", String(open));
    if (reduceMq.matches) return;

    const turned = was.icon === "none" ? "0deg" : was.icon;
    if (open) {
      run(st, st.icon, [{ rotate: turned }, { rotate: "45deg" }], { duration: ICON_OPEN_MS, easing: EASE_OUT_CUBIC });
      shadeTo(st, was.p, 1, SHADE_OPEN_MS * (1 - was.p), 0, easeOutCubic);
      st.cards.forEach((card, i) => {
        const f = was.cards[i];
        if (f.opacity > 0.01) {
          // Caught on its way out: back from where it got to.
          run(st, card, [f, { transform: "none", opacity: 1, filter: "blur(0px)" }], {
            duration: 300,
            easing: EASE_OUT_CUBIC,
          });
          return;
        }
        const delay = CARD_IN_DELAY + i * CARD_IN_STAGGER;
        const opts = { duration: CARD_IN_MS, delay };
        run(st, card, [{ transform: CARD_IN_FROM }, { transform: "none" }], { ...opts, easing: EASE_OUT_CUBIC });
        run(
          st,
          card,
          [
            { opacity: 0 },
            { opacity: 0.45, offset: 0.08 },
            { opacity: 0.7, offset: 0.19 },
            { opacity: 0.9, offset: 0.5 },
            { opacity: 1, offset: 0.667 },
            { opacity: 1 },
          ],
          { ...opts, easing: "linear" },
        );
        run(
          st,
          card,
          [{ filter: "blur(20px)" }, { filter: "blur(5px)", offset: 0.24 }, { filter: "blur(0px)", offset: 0.357 }, { filter: "blur(0px)" }],
          { ...opts, easing: "linear" },
        );
      });
    } else {
      run(st, st.icon, [{ rotate: turned }, { rotate: "0deg" }], { duration: ICON_CLOSE_MS, easing: EASE_OUT_CUBIC });
      shadeTo(st, was.p, 0, SHADE_CLOSE_MS * was.p, SHADE_CLOSE_DELAY, easeInOutSine);
      const last = st.cards.length - 1;
      st.cards.forEach((card, i) => {
        const f = was.cards[i];
        if (f.opacity <= 0.01) return;
        run(st, card, [{ transform: f.transform }, { transform: CARD_OUT_TO }], {
          duration: CARD_OUT_MS,
          delay: CARD_OUT_DELAY + (last - i) * CARD_OUT_STAGGER,
          easing: EASE_IN_QUAD,
        });
        run(st, card, [{ opacity: f.opacity, filter: f.filter }, { opacity: 0, filter: "blur(12px)" }], {
          duration: CARD_OUT_MS,
          delay: CARD_OUT_DELAY + (last - i) * CARD_OUT_STAGGER,
          easing: "linear",
        });
      });
    }
  };

  // Back to the frame as designed, the menu closed, with nothing running.
  const reset = (st: TileState) => {
    freeze(st);
    st.open = false;
    st.root.removeAttribute("data-open");
    st.plus.setAttribute("aria-expanded", "false");
  };

  return {
    attach(tile) {
      if (states.has(tile)) return;
      const root = tile.querySelector<HTMLElement>(".un")!;
      const st: TileState = {
        root,
        plus: root.querySelector<HTMLButtonElement>(".un-plus")!,
        icon: root.querySelector<HTMLElement>(".un-plus-icon")!,
        cards: [...root.querySelectorAll<HTMLElement>(".un-card")],
        shades: [...root.querySelectorAll<HTMLElement>(".un-shade")],
        open: false,
        shade: null,
        anims: new Set(),
        off: () => {},
      };
      const toggle = () => setOpen(st, !st.open);
      const close = () => setOpen(st, false);
      st.plus.addEventListener("click", toggle);
      for (const c of st.cards) c.addEventListener("click", close);
      st.off = () => {
        st.plus.removeEventListener("click", toggle);
        for (const c of st.cards) c.removeEventListener("click", close);
      };
      states.set(tile, st);
    },
    detach(tile) {
      const st = states.get(tile);
      if (!st) return;
      st.off();
      reset(st);
      states.delete(tile);
    },
    destroy() {
      for (const st of states.values()) {
        st.off();
        reset(st);
      }
      states.clear();
    },
  };
}
