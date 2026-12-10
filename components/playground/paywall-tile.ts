import { assetUrl } from "@/components/bar-chart/asset";
import handImg from "./hand.svg";
import "./PaywallTile.css";

// The paywall tile in the Playground collage: the Daily Me Plus paywall from
// the Figma section "Paywall" (928:808), an iPhone screen with an envelope
// holding a handwritten note, a headline and a strip of two plans, Yearly
// and Monthly, that pages sideways. The collage creates and recycles tiles
// imperatively, so this builds plain DOM, like folder-tile.ts.
//
// The screen is laid out on Figma's 402 × 874 frame and scaled to the tile by
// --pw-scale. The two Figma frames, "Paywall - Yearly" (928:565) and
// "Paywall - Monthly" (928:701), are the strip's two stops: Monthly is the
// strip moved PITCH to the left.
//
// A page is a 500ms slide with a symmetric sine ease (SLIDE_EASE), measured
// frame by frame from Angelika's animation reference, a paywall whose plans
// page the same way. In the reference a sketch above the plans undraws as a
// slide starts and draws itself on once the plan settles. Here the envelope
// does the same in its own way: the one on show shrinks away as the strip
// moves off, and once the strip settles a closed envelope scales up, its
// flap swings open, the card slides out, and last the affirmation writes
// itself on, word by word. Yearly's envelope is light blue and Monthly's
// pink (PaywallTile.css), so each page brings the other colour.
//
// A tap on the plan that peeks in from the side pages to it, as on the phone.
// paywall-demo.ts swipes the plans on a loop with the folder's hand cursor.

export const PAYWALL_ARTBOARD = 402;
export const PAYWALL_ASPECT = 874 / 402;

// ─── Motion ─────────────────────────────────────────────────────────────────
const PITCH = 328; // a card (316) and the gap (12)
export const SLIDE_MS = 500;
const SLIDE_EASE = "cubic-bezier(0.37, 0, 0.63, 1)"; // ease-in-out sine
// The envelope on show shrinks away as the strip moves off.
const AWAY_MS = 240;
const AWAY_SCALE = 0.9;
// Then the next ones arrive, ARRIVE_AFTER the strip settles, and the times
// below are from there. The envelope lying behind scales up first, and the
// one holding the card FRONT_AT later, onto it. Then its flap swings open,
// the card slides out, and the pen writes the affirmation. Each step starts
// as the last one is settling, so the whole runs on without a stop.
const ARRIVE_AFTER = 30;
const SCALE_FROM = 0.7;
const SCALE_MS = 640;
const SCALE_EASE = "cubic-bezier(0.33, 1, 0.68, 1)"; // ease-out cubic, no overshoot
// Each envelope fades in on its own clock, over the start of its growth:
// keyed into the scale's curve, it went opaque in the first few frames.
const FADE_MS = 220;
const FRONT_AT = 260; // as the one behind is most of the way grown
const FLAP_AT = FRONT_AT + 440; // as the front one comes to its size
const FLAP_MS = 560; // shut to open, edge-on halfway
const FLAP_PERSPECTIVE = 260;
const FLAP_SHADE = 0.22; // how dark the flap gets edge-on, turned from the light
const CARD_AT = FLAP_AT + 400; // as the flap lies back
const CARD_MS = 640;
const CARD_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"; // ease-out quint
const WRITE_AT = CARD_AT + 400; // as the card comes to rest
const WRITE_MS = 760; // the pen on the paper: all the words, shared by width
const WORD_LIFT_MS = 40; // the pen lifting between words
const LINE_LIFT_MS = 80; // and between lines

// ─── The envelope ───────────────────────────────────────────────────────────
// Figma has a photo of the envelope (1058 × 1000 px) in its 226 × 189 box at
// (88, 66), as wide as the box and 113.12% as tall, raised 13.12%. A photo
// can't open, so the envelope is drawn in layers traced from it, in its
// colours (PaywallTile.css): the envelope lying behind, the inside, the flap
// open and shut, the card and the pocket. Only the handwriting is the
// photo's own, cut out by scripts/paywall-note.py (ink.webp). Places are
// measured on the photo, in its px.
const PHOTO = { x: 88, y: 66 - 0.1312 * 189, kx: 226 / 1058, ky: (1.1312 * 189) / 1000 };
type Box = [x0: number, y0: number, x1: number, y1: number];
type Pt = [x: number, y: number];
const FRONT: Box = [163, 478, 880, 910]; // the envelope; its top edge is the flap's hinge
// A place on the photo, in px of the frame from the envelope's top left.
const ex = (x: number) => (x - FRONT[0]) * PHOTO.kx;
const ey = (y: number) => (y - FRONT[1]) * PHOTO.ky;
const W = ex(FRONT[2]);
const H = ey(FRONT[3]);
const FLAP_H = -ey(162); // up to the open flap's tip
// The pocket's V comes down from the hinge to a flat bottom, and the bottom
// fold runs from the ends of that to the bottom corners.
const [V0, V1, V2, V3] = ([[199, 478], [425, 670], [615, 670], [840, 478]] as Pt[]).map(([x, y]): Pt => [ex(x), ey(y)]);
// The envelope behind, as big, lies at an angle, its bottom edge running
// from (262, 978) to (965, 845).
const BEHIND = { x: ex(262), y: ey(978), deg: (Math.atan2(845 - 978, 965 - 262) * 180) / Math.PI };
// Its middle, which it scales about as it arrives: half across and half up
// from that corner, turned with it.
const BEHIND_MID: Pt = (() => {
  const a = (BEHIND.deg * Math.PI) / 180;
  return [BEHIND.x + (W / 2) * Math.cos(a) + (H / 2) * Math.sin(a), BEHIND.y + (W / 2) * Math.sin(a) - (H / 2) * Math.cos(a)];
})();
// The card's top left is at (205, 302), and it's as wide as from there to
// 840. Its bottom never shows, so it's as tall as fits in the envelope. It
// starts inside, its top just under the hinge, CARD_IN lower.
const CARD_ON_PHOTO: Pt = [205, 302];
const CARD = { x: ex(205), y: ey(302), w: ex(840) - ex(205), h: H - 6 };
const CARD_IN = 4 - CARD.y;

const polygon = (pts: Pt[]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(",")})`;
const POCKET = polygon([[0, 0], V0, V1, V2, V3, [W, 0], [W, H], [0, H]]);
const POCKET_FOLD = polygon([[0, H], V1, V2, [W, H]]);
// The flap: a triangle on the hinge, its tip rounded over the last 8px of
// its sides. It hangs from the hinge when shut and stands on it when open.
const flap = (open: boolean) => {
  const k = 1 - 8 / Math.hypot(W / 2, FLAP_H);
  const a: Pt = [(W / 2) * k, FLAP_H * k];
  const c: Pt = [W - a[0], a[1]];
  const tip: Pt = [W / 2, FLAP_H];
  const round = [1, 2, 3, 4, 5].map((i): Pt => {
    const t = i / 6;
    const q = (p: 0 | 1) => (1 - t) ** 2 * a[p] + 2 * t * (1 - t) * tip[p] + t * t * c[p];
    return [q(0), q(1)];
  });
  const pts: Pt[] = [[0, 0], a, ...round, c, [W, 0]];
  return polygon(open ? pts.map(([x, y]): Pt => [x, FLAP_H - y]) : pts);
};
const turn = (deg: number) => `perspective(${FLAP_PERSPECTIVE}px) rotateX(${deg}deg)`;

// ─── The affirmation ────────────────────────────────────────────────────────
const INK: Box = [308, 370, 748, 596]; // ink.webp, on the photo
// Each line of writing, from the script, with a little paper round it. Their
// bands meet between the lines so no ink is left out or shown twice.
const LINES: Box[] = [
  [330, 370, 727, 442], // You didn't come
  [308, 442, 748, 536], // this far just to stop
  [482, 536, 582, 596], // here
];
// The words on each line, from x0 to x1 on the photo: the runs of ink the
// script prints, grouped as they read.
const WORDS: [x0: number, x1: number][][] = [
  [[334, 421], [444, 601], [614, 723]], // You didn't come
  [[313, 386], [403, 476], [484, 582], [593, 636], [659, 743]], // this far just to stop
  [[486, 578]], // here
];

const box = (x: number, y: number, w: number, h: number) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;

// A line's band of ink.webp, on the card.
const lineStyle = (b: Box) =>
  `${box((b[0] - CARD_ON_PHOTO[0]) * PHOTO.kx, (b[1] - CARD_ON_PHOTO[1]) * PHOTO.ky, (b[2] - b[0]) * PHOTO.kx, (b[3] - b[1]) * PHOTO.ky)};` +
  `background-size:${(INK[2] - INK[0]) * PHOTO.kx}px ${(INK[3] - INK[1]) * PHOTO.ky}px;` +
  `background-position:${-(b[0] - INK[0]) * PHOTO.kx}px ${-(b[1] - INK[1]) * PHOTO.ky}px`;

// Each line is shown up to a point by a clip-path: this is the clip that
// shows it up to x on the photo.
const SHOWN = "inset(0 0% 0 0)";
const clipTo = ([x0, , x1]: Box, x: number) => `inset(0 ${((x1 - x) / (x1 - x0)) * 100}% 0 0)`;

// The writing: the pen crosses each word at one speed and lifts between
// words. A line's keyframes stand its clip at each word's start and end, so
// it holds through a lift and jumps the gap, where there's no ink.
const PEN_SPEED = WORDS.flat().reduce((a, [x0, x1]) => a + x1 - x0, 0) / WRITE_MS;
const WRITE = LINES.map((line, i) => {
  const stops: [ms: number, x: number][] = [];
  let ms = 0;
  WORDS[i].forEach(([x0, x1], j) => {
    if (j) ms += WORD_LIFT_MS;
    stops.push([ms, x0]);
    ms += (x1 - x0) / PEN_SPEED;
    stops.push([ms, x1]);
  });
  const frames: Keyframe[] = stops.map(([t, x]) => ({ clipPath: clipTo(line, x), offset: t / ms }));
  frames.push({ clipPath: SHOWN, offset: 1 }); // and the paper after the last word
  return { frames, ms };
});

// Back to front: the envelope behind, then the front one in its own layer,
// so each can arrive on its own. The flaps' faces are clipped to shape
// inside a wrapper, so the shut flap's shadow (a filter, which comes before
// the clip) shows.
const ENVELOPE = `
  <div class="pw-env" style="${box(PHOTO.x + FRONT[0] * PHOTO.kx, PHOTO.y + FRONT[1] * PHOTO.ky, W, H)}">
    <div class="pw-env-back" style="transform-origin:${BEHIND_MID[0].toFixed(2)}px ${BEHIND_MID[1].toFixed(2)}px">
      <i class="pw-env-behind" style="${box(BEHIND.x, BEHIND.y - H, W, H)};transform:rotate(${BEHIND.deg}deg)"></i>
    </div>
    <div class="pw-env-front">
      <i class="pw-env-inside"></i>
      <div class="pw-flap pw-flap-in" style="${box(0, -FLAP_H, W, FLAP_H)}"><i style="clip-path:${flap(true)}"><i class="pw-flap-shade"></i></i></div>
      <div class="pw-card" style="${box(CARD.x, CARD.y, CARD.w, CARD.h)}">${LINES.map((b) => `<i class="pw-line" style="${lineStyle(b)}"></i>`).join("")}</div>
      <div class="pw-pocket"><i style="clip-path:${POCKET}"></i><i class="pw-pocket-fold" style="clip-path:${POCKET_FOLD}"></i></div>
      <div class="pw-flap pw-flap-out" style="${box(0, 0, W, FLAP_H)}"><i style="clip-path:${flap(false)}"><i class="pw-flap-shade"></i></i></div>
    </div>
  </div>`;

// ─── Icons ──────────────────────────────────────────────────────────────────
// Figma's icons, inline so PaywallTile.css can colour them for each theme:
// the status bar's and the close button's ink is currentColor, the check's
// circle and tick are set by its classes. The journal tile (journal-tile.ts),
// from the same app, uses the same status bar.
export const WIFI = `<svg class="pw-wifi" width="19.333" height="14.333" viewBox="0 0 19.333 14.3333" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M0.415933 5.54283C0.902185 6.04412 1.66017 5.95818 2.27513 5.41393C4.30595 3.58064 6.83731 2.63535 9.66901 2.63535C12.5007 2.63535 15.0464 3.60928 17.0629 5.41393C17.6636 5.97251 18.4215 6.0298 18.9221 5.54283C19.4226 5.02722 19.4942 4.2538 18.9793 3.70954C16.8341 1.51819 13.3302 0 9.66901 0C6.00783 0 2.48965 1.53251 0.358727 3.72387C-0.156127 4.2538 -0.0989213 5.02722 0.415933 5.55715V5.54283ZM3.94841 9.13779C4.50617 9.68205 5.22124 9.62476 5.85051 9.10915C6.88022 8.29276 8.25316 7.73418 9.66901 7.7485C11.0706 7.7485 12.4435 8.29276 13.4875 9.12347C14.1168 9.63908 14.8605 9.66773 15.4039 9.12347C15.9331 8.57921 16.0189 7.7485 15.4611 7.23289C14.0739 5.98683 11.9859 5.11315 9.68332 5.11315C7.38077 5.11315 5.27845 5.98683 3.9055 7.23289C3.41925 7.69121 3.31914 8.47896 3.96271 9.13779H3.94841ZM8.72511 13.8929C9.34008 14.4801 9.98365 14.4801 10.5986 13.8929L11.757 12.7757C12.372 12.1742 12.5007 11.4151 11.7999 10.8995C11.2136 10.4841 10.4699 10.212 9.66901 10.212C8.86813 10.212 8.11015 10.4841 7.53809 10.9138C6.83731 11.4151 6.98033 12.1885 7.59529 12.7757L8.73942 13.8929H8.72511Z"/></svg>`;
export const BATTERY = `<svg class="pw-battery" width="29.333" height="13.667" viewBox="0 0 29.333 13.6667" aria-hidden="true"><path fill="currentColor" d="M0 6.4C0 4.15979 0 3.03969 0.435974 2.18404C0.819467 1.43139 1.43139 0.819467 2.18404 0.435974C3.03969 0 4.15979 0 6.4 0H19.933C22.1732 0 23.2933 0 24.149 0.435974C24.9016 0.819467 25.5135 1.43139 25.897 2.18404C26.333 3.03969 26.333 4.15979 26.333 6.4V7.26666C26.333 9.50687 26.333 10.627 25.897 11.4826C25.5135 12.2353 24.9016 12.8472 24.149 13.2307C23.2933 13.6667 22.1732 13.6667 19.933 13.6667H6.4C4.15979 13.6667 3.03969 13.6667 2.18404 13.2307C1.43139 12.8472 0.819467 12.2353 0.435974 11.4826C0 10.627 0 9.50687 0 7.26666V6.4Z"/><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M27.333 4.33333V9.33333C27.9345 9.19583 29.333 8.08333 29.333 6.83333C29.333 5.58333 27.9345 4.47083 27.333 4.33333Z"/></svg>`;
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
  ${ENVELOPE}
  <p class="pw-headline"><span class="pw-headline-bold">More of the words</span><span class="pw-headline-italic">that lift you.</span></p>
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
  // Pages a copy to a plan: the slide, and a new envelope opening.
  go(tile: HTMLElement, plan: number): void;
}

interface TileState {
  strip: HTMLElement;
  env: HTMLElement;
  back: HTMLElement; // the envelope behind
  front: HTMLElement; // the envelope holding the card
  card: HTMLElement;
  flapIn: HTMLElement;
  flapOut: HTMLElement;
  shadeIn: HTMLElement;
  shadeOut: HTMLElement;
  lines: HTMLElement[];
  plan: number;
  slide: Animation | null;
  anims: Animation[]; // the envelope's
  seq: number; // bumped by each page, so a late callback knows it's stale
  off: () => void;
}

// What the envelope's animations move. They leave inline styles only when
// a page freezes them mid-way, and clear() takes those off again.
const MOVED = ["transform", "opacity", "visibility", "clip-path"];

export function createPaywallTiles(): PaywallTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();

  const parts = (st: TileState) => [st.env, st.back, st.front, st.card, st.flapIn, st.flapOut, st.shadeIn, st.shadeOut, ...st.lines];
  const clear = (st: TileState) => {
    for (const el of parts(st)) for (const p of MOVED) el.style.removeProperty(p);
  };

  // The envelope in its plan's colour: light blue for Yearly, pink for
  // Monthly.
  const tint = (st: TileState) => st.env.toggleAttribute("data-pink", st.plan === 1);

  // The envelope's animations off, everything left where they had it.
  const freeze = (st: TileState) => {
    for (const a of st.anims) {
      try {
        a.commitStyles();
      } catch {
        // not rendered: nothing to keep
      }
      a.cancel();
    }
    st.anims = [];
  };

  // The strip on its plan and the envelope as designed: open, the card out,
  // the affirmation written. Every animation's resting state is this.
  const settle = (st: TileState) => {
    st.seq++;
    st.slide?.cancel();
    st.slide = null;
    for (const a of st.anims) a.cancel();
    st.anims = [];
    clear(st);
    tint(st);
    st.strip.style.transform = st.plan ? `translateX(${-PITCH * st.plan}px)` : "";
  };

  // The envelope behind arrives, then a closed one onto it, which opens.
  // Each part holds its starting state through its delay (fill: backwards)
  // and rests as designed after it.
  const arrive = (st: TileState, seq: number) => {
    for (const a of st.anims) a.cancel();
    st.anims = [];
    clear(st);
    tint(st); // the new envelope's colour, while it's still hidden
    const t0 = SLIDE_MS + ARRIVE_AFTER - AWAY_MS;
    const run = (el: HTMLElement, frames: Keyframe[], duration: number, at: number, easing = "linear") =>
      st.anims.push(el.animate(frames, { duration, delay: t0 + at, easing, fill: "backwards" }));
    const grow: Keyframe[] = [{ transform: `scale(${SCALE_FROM})` }, { transform: "none" }];
    const fade: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
    run(st.back, grow, SCALE_MS, 0, SCALE_EASE);
    run(st.back, fade, FADE_MS, 0);
    run(st.front, grow, SCALE_MS, FRONT_AT, SCALE_EASE);
    run(st.front, fade, FADE_MS, FRONT_AT);
    // The flap lifts toward the viewer to edge-on, then lies back, open, on
    // the other side of the hinge: two faces, on the two halves of one
    // ease-in-out sine, so it turns as one and passes edge-on at the same
    // speed on both sides. Edge-on it's turned from the light, so it darkens.
    const half = FLAP_MS / 2;
    const easeIn = "cubic-bezier(0.12, 0, 0.39, 0)"; // ease-in sine
    const easeOut = "cubic-bezier(0.61, 1, 0.88, 1)"; // ease-out sine
    run(st.flapOut, [{ transform: turn(0), visibility: "visible" }, { transform: turn(90), visibility: "visible" }], half, FLAP_AT, easeIn);
    run(st.shadeOut, [{ opacity: 0 }, { opacity: FLAP_SHADE }], half, FLAP_AT, easeIn);
    run(st.flapIn, [{ transform: turn(-90) }, { transform: turn(0) }], half, FLAP_AT + half, easeOut);
    run(st.shadeIn, [{ opacity: FLAP_SHADE }, { opacity: 0 }], half, FLAP_AT + half, easeOut);
    run(st.card, [{ transform: `translateY(${CARD_IN}px)` }, { transform: "none" }], CARD_MS, CARD_AT, CARD_EASE);
    let at = WRITE_AT;
    st.lines.forEach((l, i) => {
      run(l, WRITE[i].frames, WRITE[i].ms, at);
      at += WRITE[i].ms + LINE_LIFT_MS;
    });
    st.anims[st.anims.length - 1].finished.then(
      () => {
        if (st.seq !== seq) return;
        for (const a of st.anims) a.cancel();
        st.anims = [];
      },
      () => {},
    );
  };

  const go = (st: TileState, to: number) => {
    if (to === st.plan || to < 0 || to >= PLANS.length) return;
    st.plan = to;
    if (reduceMq.matches) return settle(st);
    const seq = ++st.seq;
    // The strip slides from wherever it is.
    const from = getComputedStyle(st.strip).transform;
    const target = `translateX(${-PITCH * to}px)`;
    st.slide?.cancel();
    st.strip.style.transform = target;
    st.slide = st.strip.animate([{ transform: from }, { transform: target }], { duration: SLIDE_MS, easing: SLIDE_EASE });
    // The envelope shrinks away from wherever it is, and once it's gone the
    // next one comes.
    freeze(st);
    const now = getComputedStyle(st.env).transform;
    const away = st.env.animate([{ transform: `${now === "none" ? "" : now} scale(${AWAY_SCALE})`, opacity: 0 }], {
      duration: AWAY_MS,
      easing: "ease-in",
      fill: "forwards",
    });
    st.anims = [away];
    away.finished.then(
      () => {
        if (st.seq === seq) arrive(st, seq);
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
      const q = (sel: string) => tile.querySelector<HTMLElement>(sel)!;
      const st: TileState = {
        strip: q(".pw-plans"),
        env: q(".pw-env"),
        back: q(".pw-env-back"),
        front: q(".pw-env-front"),
        card: q(".pw-card"),
        flapIn: q(".pw-flap-in"),
        flapOut: q(".pw-flap-out"),
        shadeIn: q(".pw-flap-in .pw-flap-shade"),
        shadeOut: q(".pw-flap-out .pw-flap-shade"),
        lines: [...tile.querySelectorAll<HTMLElement>(".pw-line")],
        plan: 0,
        slide: null,
        anims: [],
        seq: 0,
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
