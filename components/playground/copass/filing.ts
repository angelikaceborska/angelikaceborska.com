import { bezier } from "../brand/motion";

// The Copass ID tile's "delightful animation" (copass-tile.ts), the name of
// Figma's two frames for it: 148:1360, the signed card up above an empty
// wallet with a chevron between them, and 148:1658, the card in the wallet
// under "Your passes live here". Figma has the two poses and no motion; the
// way between them is made here:
//
// - The buttons drop away. The card dips a little, then rises to the first
//   pose as it turns once about its upright axis, showing its back, and light
//   runs across it as it comes round.
// - The wallet comes up from below into the first pose. The chevron fades in
//   and nudges down twice, towards it.
// - The card lifts off a little, tilting, and drops into the pocket. The
//   wallet gives under it and springs back, and light runs across the pocket.
// - The two rise together to the second pose, and the copy, "New pass" and
//   "Explore the dashboard first" come in one after the other.
//
// Where the card and the wallet are is worked out from one clock, so the card
// lands exactly as the wallet gives, and each part's keyframes are sampled
// from it. They are plain transforms and opacities, so they run on the
// compositor with no script.

type Ease = (t: number) => number;
// A part's move: its frames run evenly from `at`, for `ms`.
export interface Track {
  at: number;
  ms: number;
  frames: Keyframe[];
}

// Poses, in artboard px: the tops of the card and the wallet.
export const CARD_Y = 288; // Create Copass ID Card
const CARD_UP_Y = 116; // the first pose
const WALLET_UP_Y = 456;
export const WALLET_Y = 300; // the second
export const CARD_IN = 10; // the card's top, below the wallet's, once in it
const WALLET_BELOW_Y = 880; // under the tile's bottom edge

// The clock, in ms from the click.
const RISE_AT = 120;
const TURN_AT = 160;
const TURN_MS = 1000;
const WALLET_AT = 400;
const HINT_AT = 1060;
const LIFT_AT = 1640;
const DROP_AT = 1850;
const LAND_AT = 2250;
const HOME_AT = 2660;
const HOME_MS = 720;
const COPY_AT = 2900;
export const FILE_MS = 3900;

const SAMPLE_MS = 1000 / 60;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const within = (t: number, at: number, ms: number) => clamp01((t - at) / ms);
const sine: Ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const outQuint: Ease = (t) => 1 - (1 - t) ** 5;
const outCubic: Ease = (t) => 1 - (1 - t) ** 3;
const inQuad: Ease = (t) => t * t;
const turnEase = bezier(0.42, 0.02, 0.2, 1);
const homeEase = bezier(0.5, 0, 0.12, 1);

// A damped spring: from 0 to 1, starting still, `ms` after it was let go; w
// is how fast it swings (a second) and z its damping.
const settle = (ms: number, w: number, z: number) => {
  if (ms <= 0) return 0;
  const s = ms / 1000;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * s) * (Math.cos(wd * s) + ((z * w) / wd) * Math.sin(wd * s));
};
// The same spring knocked from rest: out to about 1, back and still.
const knock = (ms: number, w: number, z: number) => {
  if (ms <= 0) return 0;
  const s = ms / 1000;
  const r = Math.sqrt(1 - z * z);
  const peak = Math.exp((-z / r) * Math.acos(z)) * r;
  return (Math.exp(-z * w * s) * Math.sin(w * r * s)) / peak;
};

const walletY = (t: number) =>
  WALLET_BELOW_Y +
  (WALLET_UP_Y - WALLET_BELOW_Y) * settle(t - WALLET_AT, 8.2, 0.8) +
  16 * knock(t - LAND_AT, 15, 0.42) +
  (WALLET_Y - WALLET_UP_Y) * homeEase(within(t, HOME_AT, HOME_MS));

const cardY = (t: number) => {
  if (t >= LAND_AT) return walletY(t) + CARD_IN + 5 * knock(t - LAND_AT, 22, 0.6);
  const dip = CARD_Y + 7 * sine(within(t, 0, RISE_AT));
  const up = dip + (CARD_UP_Y - CARD_Y - 7) * settle(t - RISE_AT, 7.4, 0.8);
  const lifted = up - 16 * sine(within(t, LIFT_AT, DROP_AT - LIFT_AT));
  const fall = inQuad(within(t, DROP_AT, LAND_AT - DROP_AT));
  return lifted + (WALLET_UP_Y + CARD_IN - lifted) * fall;
};

const px = (v: number) => `${+v.toFixed(2)}px`;
const deg = (v: number) => `${+v.toFixed(2)}deg`;

const track = (at: number, to: number, frame: (t: number) => Keyframe): Track => {
  const n = Math.ceil((to - at) / SAMPLE_MS);
  return { at, ms: to - at, frames: Array.from({ length: n + 1 }, (_, i) => frame(at + ((to - at) * i) / n)) };
};

// Something that comes in: up `rise` px as it fades in.
const comeIn = (at: number, rise: number, base = "") =>
  track(at, at + 620, (t) => ({
    transform: `${base}translateY(${px(rise * (1 - outQuint(within(t, at, 620))))})`,
    opacity: sine(within(t, at, 300)),
  }));

const turn = (t: number) => 360 * turnEase(within(t, TURN_AT, TURN_MS));
const FACE = "perspective(1300px)";

const build = () => ({
  secondary: track(0, 300, (t) => ({
    transform: `translateY(${px(44 * inQuad(within(t, 40, 260)))})`,
    opacity: 1 - sine(within(t, 40, 230)),
  })),
  primary: track(0, 300, (t) => ({
    transform: `translateY(${px(44 * inQuad(within(t, 0, 260)))})`,
    opacity: 1 - sine(within(t, 0, 230)),
  })),
  card: track(0, FILE_MS, (t) => {
    const near = 1 + 0.05 * Math.sin(Math.PI * within(t, TURN_AT, TURN_MS * 0.8));
    const tilt = -1.6 * sine(within(t, LIFT_AT, DROP_AT - LIFT_AT)) * (1 - sine(within(t, DROP_AT, 260)));
    return { transform: `translateY(${px(cardY(t))}) rotate(${deg(tilt)}) scale(${+near.toFixed(4)})` };
  }),
  front: track(TURN_AT, TURN_AT + TURN_MS, (t) => ({ transform: `${FACE} rotateY(${deg(turn(t))})` })),
  rear: track(TURN_AT, TURN_AT + TURN_MS, (t) => ({ transform: `${FACE} rotateY(${deg(turn(t) - 180)})` })),
  sheen: track(TURN_AT + 430, TURN_AT + 1330, (t) => ({
    transform: `translateX(${px(-300 + 760 * sine(within(t, TURN_AT + 430, 900)))}) skewX(-18deg)`,
  })),
  wallet: track(WALLET_AT, FILE_MS, (t) => ({ transform: `translateY(${px(walletY(t))})` })),
  // The frosted copy of the card behind the pocket, which moves with the wallet.
  frost: track(DROP_AT, FILE_MS, (t) => ({ transform: `translateY(${px(cardY(t) - walletY(t) - CARD_IN)})` })),
  gleam: track(LAND_AT + 40, LAND_AT + 1000, (t) => ({
    transform: `translateX(${px(-220 + 700 * sine(within(t, LAND_AT + 40, 960)))}) skewX(-18deg)`,
  })),
  chevron: track(HINT_AT, LIFT_AT + 160, (t) => ({
    transform: `translateY(${px(7 * Math.sin((Math.PI * Math.max(0, t - HINT_AT - 60)) / 270) ** 2)})`,
    opacity: sine(within(t, HINT_AT, 160)) * (1 - sine(within(t, LIFT_AT, 160))),
  })),
  heading: comeIn(COPY_AT, 26),
  note: comeIn(COPY_AT + 80, 22),
  newPass: track(COPY_AT + 170, COPY_AT + 640, (t) => ({
    transform: `scale(${+(0.9 + 0.1 * settle(t - COPY_AT - 170, 14, 0.62)).toFixed(4)})`,
    opacity: sine(within(t, COPY_AT + 170, 180)),
  })),
  explore: comeIn(COPY_AT + 260, 18),
});

let filing: ReturnType<typeof build> | null = null;
// Worked out once, the first time a card is filed.
export const filingTracks = () => (filing ??= build());

// ─── Starting over ──────────────────────────────────────────────────────────
// Not in Figma: the filled wallet and its copy drop away together, and a new
// card, unsigned, rises in with its buttons.
export const CLEAR_MS = 300;
export const DEAL_MS = 760;

const drop = (at: number, base: string): Track =>
  track(at, CLEAR_MS, (t) => ({
    transform: `${base}translateY(${px(30 * inQuad(within(t, at, CLEAR_MS - at)))})`,
    opacity: 1 - sine(within(t, at, CLEAR_MS - at)),
  }));

export const clearTracks = () => ({
  card: drop(0, `translateY(${WALLET_Y + CARD_IN}px) `),
  wallet: drop(0, `translateY(${WALLET_Y}px) `),
  heading: drop(40, ""),
  note: drop(20, ""),
  explore: drop(0, ""),
});

const deal = (at: number, rise: number, base = ""): Track =>
  track(at, at + 560, (t) => ({
    transform: `${base}translateY(${px(rise * (1 - outCubic(within(t, at, 560))))})`,
    opacity: sine(within(t, at, 260)),
  }));

export const dealTracks = () => ({
  card: deal(0, 40, `translateY(${CARD_Y}px) `),
  secondary: deal(110, 28),
  primary: deal(180, 28),
});
