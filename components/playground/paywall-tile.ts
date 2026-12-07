import { assetUrl } from "@/components/bar-chart/asset";
import handImg from "./hand.svg";
import "./PaywallTile.css";

// The paywall tile in the Playground collage: the Daily Me Plus paywall from
// the Figma section "Paywall" (928:808), an iPhone screen with a photo of an
// envelope, a headline and a strip of two plans, Yearly and Monthly, that
// pages sideways. The collage creates and recycles tiles imperatively, so
// this builds plain DOM, like folder-tile.ts.
//
// The screen is laid out on Figma's 402 × 874 frame and scaled to the tile by
// --pw-scale. The two Figma frames, "Paywall - Yearly" (928:565) and
// "Paywall - Monthly" (928:701), are the strip's two stops: Monthly is the
// strip moved PITCH to the left.
//
// The motion is Angelika's animation reference, a paywall whose plans page
// the same way, measured frame by frame from its recording:
// - A page is a 500ms slide with a symmetric sine ease (SLIDE_EASE).
// - The reference has a sketch above its plans that draws itself on stroke
//   by stroke once a plan settles, and undraws as the next slide starts.
//   Here the envelope's handwritten note does the same: as a slide starts
//   it rubs out right to left (ERASE_MS), and once the strip settles it
//   writes itself on again, line by line, at a steady pen (WRITE_MS, with a
//   pen lift between lines). scripts/paywall-note.py splits the photo into
//   the blank envelope and the ink.
//
// A tap on the plan that peeks in from the side pages to it, as on the phone.
// paywall-demo.ts swipes the plans on a loop with the folder's hand cursor.

export const PAYWALL_ARTBOARD = 402;
export const PAYWALL_ASPECT = 874 / 402;

const DIR = "/playground/paywall";

// ─── Motion, as measured from the reference ─────────────────────────────────
const PITCH = 328; // a card (316) and the gap (12)
export const SLIDE_MS = 500;
const SLIDE_EASE = "cubic-bezier(0.37, 0, 0.63, 1)"; // ease-in-out sine
const ERASE_MS = 220;
const WRITE_AFTER = 30; // after the strip settles
const WRITE_MS = 760; // the three lines' strokes, shared by their length
const LIFT_MS = 70; // the pen lifting between lines

// ─── The envelope photo and its note ────────────────────────────────────────
// The photo (1058 × 1000 px) sits in Figma's 226 × 189 box at (88, 66), as
// wide as the box and 113.12% as tall, raised 13.12%.
const PHOTO = {
  x: 88,
  y: 66 - 0.1312 * 189,
  kx: 226 / 1058,
  ky: (1.1312 * 189) / 1000,
};
type Box = [x0: number, y0: number, x1: number, y1: number];
const ENVELOPE: Box = [161, 153, 966, 980]; // envelope.webp, on the photo
const INK: Box = [308, 370, 748, 596]; // ink.webp, on the photo
// Each line of writing, from the script, with a little paper round it. Their
// bands meet between the lines so no ink is left out or shown twice.
const LINES: Box[] = [
  [330, 370, 727, 442], // You didn't come
  [308, 442, 748, 536], // this far just to stop
  [482, 536, 582, 596], // here
];

const at = (b: Box) =>
  `left:${PHOTO.x + b[0] * PHOTO.kx}px;top:${PHOTO.y + b[1] * PHOTO.ky}px;` +
  `width:${(b[2] - b[0]) * PHOTO.kx}px;height:${(b[3] - b[1]) * PHOTO.ky}px`;

const lineStyle = (b: Box) =>
  `${at(b)};background-size:${(INK[2] - INK[0]) * PHOTO.kx}px ${(INK[3] - INK[1]) * PHOTO.ky}px;` +
  `background-position:${-(b[0] - INK[0]) * PHOTO.kx}px ${-(b[1] - INK[1]) * PHOTO.ky}px`;

// ─── Icons ──────────────────────────────────────────────────────────────────
// Figma's icons, inline so PaywallTile.css can colour them for each theme:
// the status bar's and the close button's ink is currentColor, the check's
// circle and tick are set by its classes.
const WIFI = `<svg class="pw-wifi" width="19.333" height="14.333" viewBox="0 0 19.333 14.3333" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M0.415933 5.54283C0.902185 6.04412 1.66017 5.95818 2.27513 5.41393C4.30595 3.58064 6.83731 2.63535 9.66901 2.63535C12.5007 2.63535 15.0464 3.60928 17.0629 5.41393C17.6636 5.97251 18.4215 6.0298 18.9221 5.54283C19.4226 5.02722 19.4942 4.2538 18.9793 3.70954C16.8341 1.51819 13.3302 0 9.66901 0C6.00783 0 2.48965 1.53251 0.358727 3.72387C-0.156127 4.2538 -0.0989213 5.02722 0.415933 5.55715V5.54283ZM3.94841 9.13779C4.50617 9.68205 5.22124 9.62476 5.85051 9.10915C6.88022 8.29276 8.25316 7.73418 9.66901 7.7485C11.0706 7.7485 12.4435 8.29276 13.4875 9.12347C14.1168 9.63908 14.8605 9.66773 15.4039 9.12347C15.9331 8.57921 16.0189 7.7485 15.4611 7.23289C14.0739 5.98683 11.9859 5.11315 9.68332 5.11315C7.38077 5.11315 5.27845 5.98683 3.9055 7.23289C3.41925 7.69121 3.31914 8.47896 3.96271 9.13779H3.94841ZM8.72511 13.8929C9.34008 14.4801 9.98365 14.4801 10.5986 13.8929L11.757 12.7757C12.372 12.1742 12.5007 11.4151 11.7999 10.8995C11.2136 10.4841 10.4699 10.212 9.66901 10.212C8.86813 10.212 8.11015 10.4841 7.53809 10.9138C6.83731 11.4151 6.98033 12.1885 7.59529 12.7757L8.73942 13.8929H8.72511Z"/></svg>`;
const BATTERY = `<svg class="pw-battery" width="29.333" height="13.667" viewBox="0 0 29.333 13.6667" aria-hidden="true"><path fill="currentColor" d="M0 6.4C0 4.15979 0 3.03969 0.435974 2.18404C0.819467 1.43139 1.43139 0.819467 2.18404 0.435974C3.03969 0 4.15979 0 6.4 0H19.933C22.1732 0 23.2933 0 24.149 0.435974C24.9016 0.819467 25.5135 1.43139 25.897 2.18404C26.333 3.03969 26.333 4.15979 26.333 6.4V7.26666C26.333 9.50687 26.333 10.627 25.897 11.4826C25.5135 12.2353 24.9016 12.8472 24.149 13.2307C23.2933 13.6667 22.1732 13.6667 19.933 13.6667H6.4C4.15979 13.6667 3.03969 13.6667 2.18404 13.2307C1.43139 12.8472 0.819467 12.2353 0.435974 11.4826C0 10.627 0 9.50687 0 7.26666V6.4Z"/><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M27.333 4.33333V9.33333C27.9345 9.19583 29.333 8.08333 29.333 6.83333C29.333 5.58333 27.9345 4.47083 27.333 4.33333Z"/></svg>`;
const CLOSE = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 5.5L5.5 16.5"/><path d="M5.5 5.5L16.5 16.5"/></svg>`;
const CHECK = `<svg class="pw-check" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path class="pw-check-dot" d="M9 18C13.9706 18 18 13.9706 18 9C18 4.02944 13.9706 0 9 0C4.02944 0 0 4.02944 0 9C0 13.9706 4.02944 18 9 18Z"/><path class="pw-check-tick" fill="none" stroke-width="1.52308" stroke-linecap="round" stroke-linejoin="round" d="M5.53846 9.34615L7.82308 11.6308L12.4615 6.92308"/></svg>`;

// ─── The plans ──────────────────────────────────────────────────────────────
const BENEFITS = ["Unlimited cards, every day", "Future you, whenever you need", "Your whole journal to replay"];
const PLANS = [
  {
    name: "Yearly",
    sub: "All of Plus, free for 7 days",
    price: "$49.99",
    per: "/year",
    note: "Just $4.17 a month, save 58%",
    cta: "Try 7 days free",
    prominent: true,
    badge: "Best value",
  },
  {
    name: "Monthly",
    sub: "All of Plus, cancel anytime",
    price: "$9.99",
    per: "/month",
    note: "Billed every month",
    cta: "Start monthly",
    prominent: false,
    badge: "",
  },
];

const plan = (p: (typeof PLANS)[number], i: number) => `
      <div class="pw-plan" data-plan="${i}">
        <div class="pw-plan-head"><span class="pw-plan-name">${p.name}</span><span class="pw-plan-sub">${p.sub}</span></div>
        <ul class="pw-benefits">${BENEFITS.map((b) => `<li>${CHECK}${b}</li>`).join("")}</ul>
        <i class="pw-divider"></i>
        <div class="pw-price"><span class="pw-amount"><b>${p.price}</b><span>${p.per}</span></span><span class="pw-price-note">${p.note}</span></div>
        <span class="pw-cta${p.prominent ? " pw-cta-prominent" : ""}">${p.cta}</span>
        ${p.badge ? `<span class="pw-badge">${p.badge}</span>` : ""}
      </div>`;

const markup = `
<div class="pw">
  <div class="pw-status">
    <span class="pw-time"><span>9:41</span></span>
    <i class="pw-island"></i>
    <span class="pw-levels">
      <span class="pw-cell"><i></i><i></i><i></i><i></i></span>
      ${WIFI}
      ${BATTERY}
    </span>
  </div>
  <span class="pw-close">${CLOSE}</span>
  <img class="pw-envelope" src="${DIR}/envelope.webp" alt="" style="${at(ENVELOPE)}" decoding="async" draggable="false">
  ${LINES.map((b) => `<i class="pw-line" style="${lineStyle(b)}"></i>`).join("")}
  <p class="pw-headline"><span class="pw-headline-bold">More of the words</span><span class="pw-headline-italic">that lift you.</span></p>
  <p class="pw-body">Daily Me Plus, built around your goals.</p>
  <div class="pw-plans">${PLANS.map(plan).join("")}
  </div>
  <p class="pw-links">Restore        Terms        Privacy</p>
  <p class="pw-fine">Plans renew automatically unless canceled at least 24 hours before the period ends.</p>
  <img class="pw-hand" src="${assetUrl(handImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --pw-scale.
export function createPaywallTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-paywall";
  el.dataset.kind = "paywall";
  el.innerHTML = markup;
  return el;
}

export interface PaywallTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  // The plan a copy shows, 0 (Yearly) or 1 (Monthly).
  plan(tile: HTMLElement): number;
  // Pages a copy to a plan: the slide, the note rubbed out and written again.
  go(tile: HTMLElement, plan: number): void;
}

interface TileState {
  strip: HTMLElement;
  lines: HTMLElement[];
  plan: number;
  anims: Animation[];
  off: () => void;
}

const SHOWN = "inset(0 0% 0 0)";
const HIDDEN = "inset(0 100% 0 0)";

export function createPaywallTiles(): PaywallTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();

  const stop = (st: TileState) => {
    for (const a of st.anims) a.cancel();
    st.anims = [];
  };

  // The strip and the note as they rest on a plan.
  const settle = (st: TileState) => {
    stop(st);
    st.strip.style.transform = st.plan ? `translateX(${-PITCH * st.plan}px)` : "";
    for (const l of st.lines) l.style.clipPath = "";
  };

  const go = (st: TileState, to: number) => {
    if (to === st.plan || to < 0 || to >= PLANS.length) return;
    const from = st.plan;
    st.plan = to;
    if (reduceMq.matches) return settle(st);
    stop(st);
    st.strip.style.transform = `translateX(${-PITCH * to}px)`;
    st.anims.push(
      st.strip.animate(
        [{ transform: `translateX(${-PITCH * from}px)` }, { transform: `translateX(${-PITCH * to}px)` }],
        { duration: SLIDE_MS, easing: SLIDE_EASE },
      ),
    );
    // The note rubs out as the strip moves off, then writes itself on, line
    // by line, once it lands. Each line's share of the time is its length.
    // The rub-out holds the line blank until its writing starts, and the
    // writing holds it written until the last line is done.
    const widths = LINES.map((b) => b[2] - b[0]);
    const total = widths.reduce((a, b) => a + b, 0);
    let delay = SLIDE_MS + WRITE_AFTER;
    st.lines.forEach((l, i) => {
      const write = (WRITE_MS * widths[i]) / total;
      st.anims.push(
        l.animate([{ clipPath: SHOWN }, { clipPath: HIDDEN }], { duration: ERASE_MS, easing: "ease-in", fill: "forwards" }),
        l.animate([{ clipPath: HIDDEN }, { clipPath: SHOWN }], { duration: write, delay, easing: "linear", fill: "forwards" }),
      );
      delay += write + LIFT_MS;
    });
    const last = st.anims[st.anims.length - 1];
    last.finished.then(
      () => {
        if (st.anims[st.anims.length - 1] === last) settle(st);
      },
      () => {},
    );
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    st.off();
    st.plan = 0;
    settle(st);
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const st: TileState = {
        strip: tile.querySelector<HTMLElement>(".pw-plans")!,
        lines: [...tile.querySelectorAll<HTMLElement>(".pw-line")],
        plan: 0,
        anims: [],
        off: () => {},
      };
      // A tap on the plan peeking in from the side pages to it. A drag
      // belongs to the collage, so only a press that stays put counts.
      let down: { x: number; y: number; t: number; plan: number } | null = null;
      const onDown = (e: PointerEvent) => {
        const card = (e.target as Element).closest<HTMLElement>(".pw-plan");
        const p = card ? Number(card.dataset.plan) : -1;
        down = p >= 0 && p !== st.plan ? { x: e.clientX, y: e.clientY, t: e.timeStamp, plan: p } : null;
      };
      const onUp = (e: PointerEvent) => {
        if (!down) return;
        const d = down;
        down = null;
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 && e.timeStamp - d.t < 500) go(st, d.plan);
      };
      st.strip.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);
      st.off = () => {
        st.strip.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointerup", onUp);
      };
      tiles.set(tile, st);
      settle(st);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
    },
    plan: (tile) => tiles.get(tile)?.plan ?? 0,
    go(tile, to) {
      const st = tiles.get(tile);
      if (st) go(st, to);
    },
  };
}
