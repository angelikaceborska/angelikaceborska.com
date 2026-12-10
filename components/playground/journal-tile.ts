import { assetUrl } from "@/components/bar-chart/asset";
import handImg from "./hand.svg";
import { BATTERY, WIFI } from "./paywall-tile";
import "./JournalTile.css";

// The journal tile in the Playground collage: the Daily Me Journal screen from
// the Figma section "Journal" (933:240), an iPhone screen with a strip of the
// week's days over the day's entries. The collage creates and recycles tiles
// imperatively, so this builds plain DOM, like paywall-tile.ts.
//
// The screen is laid out on Figma's 402 × 874 frame and scaled to the tile by
// --jn-scale. Figma has it in two states, "Journal" (934:986), with two
// entries, and "Journal - Empty day" (934:1328), with nothing on it but
// "hello". Their dark frames (934:868, 934:1418) differ only in colour.
// They are the tile's two days, swapped round from Figma's: today,
// Monday 9 November, is the empty day, and Thursday 5 November, the week
// before, has the entries. So the tile opens on the empty state, and going
// back a week finds a day with something on it.
//
// Figma has no motion for the screen, so the moves are the app's own,
// sized to the screen: the week strip pages by sliding (two weeks side by
// side, a screen's width apart), the selected day's pill fades in as its date
// fills, and the content swaps. The entries drop away as they fade, and on
// the empty day a hand comes in and writes "hello", the pen's nib leading
// the line, and lifts away as the note fades up under the word. On the day
// with entries they rise in one after the other. An entry's voice note
// plays: its bar fills over the note's length as the time counts up.
//
// A tap on "Today", on day 5 or 9, or on a voice note works as on the phone.
// journal-demo.ts runs through it on a loop with the folder's hand cursor.

export const JOURNAL_ARTBOARD = 402;
export const JOURNAL_ASPECT = 874 / 402;

// ─── Motion ─────────────────────────────────────────────────────────────────
export const PAGE = 402; // the week strip's pitch: a screen's width, so no pill peeks in
export const SLIDE_MS = 500;
// A swipe pages with the paywall's symmetric sine, a finger's pace; "Today"
// jumps back with iOS's own ease-out.
const SWIPE_EASE = "cubic-bezier(0.37, 0, 0.63, 1)";
const JUMP_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
// The entries leave, the top one first, dropping a little as they fade.
const LEAVE_MS = 200;
const LEAVE_STAGGER = 50;
const LEAVE_DROP = 10;
// The empty day: the hand rises in with the pen touched down where the word
// starts, writes it and lifts away (see "The word" below). The note fades
// up once the word is written, as the hand lifts away.
const ART_AT = 120;
const ART_MS = 460;
const ART_RISE = 8;
const WRITE_AT = 360;
const WRITE_MS = 1700;
const LIFT_MS = 420;
const NOTE_AFTER = 80; // after the word is written
const NOTE_MS = 480;
const NOTE_RISE = 6;
const OUT_EASE = "cubic-bezier(0.33, 1, 0.68, 1)"; // ease-out cubic
// To the day with entries: the empty state fades, and the entries rise in,
// one after the other.
const EMPTY_OUT_MS = 160;
const ENTER_AT = 140;
const ENTER_STAGGER = 80;
const ENTER_MS = 560;
const ENTER_RISE = 24;
const ENTER_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"; // ease-out quint
// A voice note's bar fading once it has played to the end.
const PLAYED_FADE_MS = 240;

// ─── Icons ──────────────────────────────────────────────────────────────────
// Figma's, inline so JournalTile.css can colour them for each theme.
const BACK = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.75 16.5L8.25 11L13.75 5.5"/></svg>`;
const PLUS = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.0002 4.58398V11.0007M11.0002 11.0007V17.4173M11.0002 11.0007H4.5835M11.0002 11.0007H17.4168"/></svg>`;
const FLAG = `<svg class="jn-type" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V15M3.9999 14.9969C3.9999 14.9969 4.9999 13.9969 7.9999 13.9969C10.9999 13.9969 12.9999 15.9969 15.9999 15.9969C18.9999 15.9969 19.9999 14.9969 19.9999 14.9969V2.99687C19.9999 2.99687 18.9999 3.99687 15.9999 3.99687C12.9999 3.99687 10.9999 1.99688 7.9999 1.99688C4.9999 1.99688 3.9999 2.99687 3.9999 2.99687V14.9969Z"/></svg>`;
const MOON = `<svg class="jn-type" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3C10.8065 4.19347 10.136 5.81217 10.136 7.5C10.136 9.18783 10.8065 10.8065 12 12C13.1935 13.1935 14.8122 13.864 16.5 13.864C18.1878 13.864 19.8065 13.1935 21 12C21 13.78 20.4722 15.5201 19.4832 17.0001C18.4943 18.4802 17.0887 19.6337 15.4442 20.3149C13.7996 20.9961 11.99 21.1743 10.2442 20.8271C8.49836 20.4798 6.89471 19.6226 5.63604 18.364C4.37737 17.1053 3.5202 15.5016 3.17293 13.7558C2.82567 12.01 3.0039 10.2004 3.68508 8.55585C4.36627 6.91131 5.51983 5.50571 6.99987 4.51677C8.47991 3.52784 10.22 3 12 3Z"/></svg>`;
// The play button is Figma's. Figma has no playing state, so the pause is
// drawn in the play's 12px box: two bars as tall as the triangle.
const PLAY = `<svg class="jn-play" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" stroke="currentColor" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 2V10L10 6L3.5 2Z"/></svg>`;
const PAUSE = `<svg class="jn-pause" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="2.75" y="2" width="2.5" height="8" rx="0.75"/><rect x="6.75" y="2" width="2.5" height="8" rx="0.75"/></svg>`;

// ─── The word ───────────────────────────────────────────────────────────────
// On the empty day the drawing's hand writes "hello" and lifts away, leaving
// Figma's lettering ("Journal - Empty day", 934:1328). The word is Figma's
// outline, INK. It shows through a mask: a band along the middle of the line,
// whose dash grows from the word's start as the pen's nib leads it.
//
// The line runs through the points in RUNS in writing order, with a
// Catmull-Rom spline through each run. A run ends at a cusp, where the pen
// turns back on itself: the h's stem, down to the baseline and back up into
// its arch. The points were traced by hand, then each moved to the middle of
// the ink across the line, except where strokes meet. The o is written
// clockwise from the top of its left side, closed up that side and over the
// top again into the tail. The ink is 4.7 wide all along; BAND wide, the band
// covers every pixel of it (checked at 16px a unit). It runs on LEAD past
// each end, over the ink's round caps.
type Pt = [number, number];
const INK = "M28.624 0.0180792C29.5165 -0.0958188 31.4691 0.347223 32.2116 0.819648C39.6469 5.55027 33.9277 18.8224 30.8757 24.3018C33.2524 24.7458 34.5749 25.0247 36.2125 27.0537C39.5413 31.3799 37.8304 37.5848 37.1809 42.6016C36.6116 46.9993 38.313 47.8591 42.5752 47.4798C43.9379 47.3585 48.5883 46.2601 49.5521 45.4762C49.7354 45.0474 48.4421 42.8614 48.2057 42.1037C47.7119 40.5054 47.4838 38.8368 47.5304 37.1646C47.5995 33.4182 48.9527 29.6048 51.514 26.8338C56.8788 21.0298 66.9834 23.6406 66.6719 32.1734C66.5205 36.3171 64.0299 40.3076 61.2317 43.236C60.2318 44.2748 58.9086 45.1041 57.8307 46.1208C60.3312 46.9004 61.5466 47.1599 64.2191 47.0602C68.8063 46.8889 73.0032 44.3335 76.0516 41.0221C76.041 40.9797 76.0313 40.9371 76.0215 40.8945C75.6116 39.0664 75.5437 35.9562 75.5632 34.0569C75.6528 30.1563 75.7138 26.0991 76.3986 22.2439C77.0356 18.6628 77.7613 14.8284 78.8291 11.3614C79.4376 9.38653 80.6097 7.07265 81.6734 5.30872C83.7635 1.84366 88.1056 -1.19353 92.0837 1.24271C93.7315 2.25263 94.849 4.00386 95.1496 5.94133C96.1644 12.4708 93.8968 19.5597 91.74 25.6613C91.3303 26.6887 90.7007 27.6966 90.2429 28.6917C88.4819 32.5162 85.9602 35.8423 83.5924 39.2947C82.9441 40.2403 81.1049 41.8055 81.4836 42.9669C82.8341 47.1014 86.6534 48.5154 90.6583 47.5177C93.7673 46.7681 98.8124 43.9326 100.546 41.1889C98.116 33.9082 101.184 16.3185 104.155 9.05345C105.519 5.92015 107.763 2.32226 111.047 0.999437C114.208 -0.273287 117.879 1.51853 119.077 4.64086C120.399 7.80363 119.762 10.7211 119.082 14.0027C117.228 22.959 113.127 31.8788 108.07 39.4704C107.352 40.5486 106.545 41.22 106.02 42.4575C107.212 44.7061 108.984 47.0045 111.609 47.6187C112.207 47.7588 113.098 47.7053 113.729 47.6952L113.821 47.6858C115.424 47.5176 117.027 46.7469 118.305 45.7865C119.793 44.6674 120.819 43.3426 121.786 41.7758C122.644 40.3862 123.377 39.0689 123.978 37.5465C125.245 34.3416 125.907 31.0315 128.136 28.281C130.799 24.9946 133.96 23.5201 138.226 23.8059C139.704 23.9049 141.276 24.2155 142.658 24.768C145.148 25.7634 145.955 27.3022 149.015 26.8804C152.781 26.361 154.83 22.7987 156.328 22.6683C156.927 22.6162 157.457 22.9675 157.9 23.3356C158.345 23.7068 158.704 24.2339 158.747 24.8246C158.808 25.6617 158.313 26.4538 157.78 27.0559C156.175 28.8664 153.04 30.8069 150.693 31.3545C149.735 31.5778 148.71 31.6015 147.731 31.6634C147.77 31.7431 147.89 31.971 147.913 32.0489C149.814 38.6064 146.953 48.5931 140.222 51.2865C135.98 52.9833 130.297 52.626 127.219 48.8759C126.906 48.495 126.626 48.0879 126.383 47.6592C126.108 47.1655 125.515 45.5171 125.067 45.3329C124.332 45.9735 123.552 47.3491 122.723 48.1606C119.972 50.8541 116.394 52.5058 112.383 52.3377C109.283 52.2007 106.387 50.7529 104.416 48.3553C103.755 47.5655 103.247 46.6789 102.528 45.9014C101.875 46.3784 101.229 47.1144 100.568 47.6511C95.8842 51.4496 89.1189 53.7411 83.2503 51.514C80.9143 50.6278 78.8389 48.1157 77.7564 45.9151C76.9916 46.5087 76.2259 47.1386 75.4608 47.7125C69.8349 51.9319 62.3435 53.0596 55.8282 50.3091C55.0746 49.9909 54.0414 49.2918 53.2524 48.876C48.8405 51.4353 39.5871 53.7196 35.0689 50.5308C29.8927 46.8774 34.3756 37.0883 33.3861 31.9275C33.2005 30.9597 32.9211 30.0689 32.057 29.4713C30.1741 28.2619 26.8076 29.8671 25.5469 31.4267C22.055 35.7459 21.1361 41.6062 19.8214 46.8443C19.3933 48.55 19.5911 50.2104 18.552 51.739C17.5031 52.1708 16.1158 52.5257 15.2926 51.4562C14.4399 50.3483 14.8459 48.8773 15.0675 47.6222C15.2768 46.3991 15.5061 45.1794 15.7552 43.9638C15.92 43.1772 16.198 42.0713 16.3034 41.3022L16.218 41.2126C15.8782 41.3048 15.7125 41.5668 15.4439 41.7704C12.7647 43.8004 9.83081 45.6146 7.00078 47.4177C5.63101 48.2906 3.82849 49.4939 2.31636 49.8557C1.80562 49.733 1.36716 49.5261 0.957583 49.1993C0.491933 48.8277 0.0676442 48.257 0.00798919 47.6526C-0.0586299 46.9776 0.29983 46.3537 0.768175 45.8954C1.87578 44.8114 4.30539 43.5923 5.72379 42.7301C7.93878 41.3838 16.1849 35.9223 17.2408 34.0394C17.6621 33.288 17.8811 30.0208 17.9821 29.0162C18.618 22.6946 18.9944 16.2843 20.3494 10.0637C20.6454 8.70555 20.9225 7.31875 21.4007 6.0103C21.7601 5.02654 22.2339 4.09254 22.8926 3.27508C24.4623 1.32703 26.1309 0.279891 28.624 0.0180792ZM136.348 47.6086C140.024 47.1597 142.539 43.7513 143.343 40.3953C144.592 35.1799 143.705 27.984 136.785 28.358C133.661 28.5949 131.43 31.0006 130.201 33.7583C129.274 35.8386 129.11 38.9145 129.217 41.1792C129.37 43.1294 129.79 45.064 131.34 46.3464C132.998 47.7184 134.097 47.7936 136.19 47.6227C136.243 47.6185 136.295 47.6138 136.348 47.6086ZM81.0226 34.9389C82.8545 32.126 84.7091 29.4885 86.2363 26.4677C88.8876 21.2209 90.4417 15.2985 90.7161 9.42692C90.7748 8.16448 90.7528 5.00513 88.9837 5.04348C87.1852 5.55149 85.838 7.10816 85.0031 8.75083C81.4022 15.8384 80.6308 24.325 80.1853 32.1548C80.1519 32.7951 80.09 35.1367 80.1861 35.5328L80.3091 35.6646C80.6325 35.5994 80.8353 35.2163 81.0226 34.9389ZM104.39 36.6469C104.711 36.1932 105.054 35.6871 105.388 35.2484C106.163 34.1425 106.769 32.8908 107.41 31.7026C110.484 25.999 116.12 13.535 115.011 7.0593C114.919 6.51766 114.718 5.96674 114.25 5.64017C113.836 5.35189 113.308 5.30319 112.82 5.37347C110.889 6.19851 109.93 7.97831 108.98 9.72937C107.297 12.8321 106.727 16.1199 106.001 19.5281C105.007 24.2026 104.135 28.9007 104.224 33.7116C104.24 34.7197 104.164 35.64 104.39 36.6469ZM23.9754 26.2515C24.3737 25.6658 24.7764 25.1129 25.1955 24.5394C28.0965 20.5704 30.1187 15.8881 30.8885 11.0254C31.1607 9.30533 31.8322 4.21291 28.699 4.72474C26.4829 5.19162 25.5008 7.80355 25.0526 9.77384C24.1825 13.5995 23.8657 17.5369 23.3956 21.4238C23.2723 22.4771 22.6334 26.5979 22.7826 27.3121L22.8693 27.3955C23.221 27.2593 23.7288 26.5611 23.9754 26.2515ZM55.4259 41.9964C56.1424 41.433 57.3553 40.5637 57.972 39.9148C59.9027 37.8836 61.5965 35.4177 61.9782 32.5819C62.3409 29.8489 60.6689 28.0661 57.9249 28.3538C52.1805 29.8944 51.0548 37.534 53.3015 42.287C53.8058 43.3538 54.8265 42.5463 55.4259 41.9964Z";
const RUNS: Pt[][] = [
  // h: the lead-in, up the stem into the loop, and down the stem
  [
    [1.6, 47.9], [4.6, 46.1], [8.2, 43.9], [12.3, 41.2], [15.3, 38.4], [17.7, 36], [19.5, 32.4], [20.3, 28.8],
    [20.7, 24.1], [21.4, 18.1], [22.3, 12.2], [23.3, 7.6], [25.3, 4.1], [28.5, 2.4], [31.6, 3.3], [33.3, 6.3],
    [33.4, 10], [32.6, 14.2], [31.3, 18.1], [29.3, 22.4], [27.1, 25.7], [24.6, 28.7], [22.2, 31.6], [20, 34.6],
    [19.1, 39.2], [18.2, 43.4], [17.3, 47.4], [17, 50],
  ],
  [
    // back up the h's stem, over its arch and down
    [17, 50], [17.7, 46.6], [18.8, 41.8], [19.9, 37], [21.6, 33.1], [23.8, 30], [27.7, 27.3], [32, 26.9],
    [34.7, 29], [35.8, 32.6], [35.6, 37], [35, 41.5], [34.9, 45.6], [36.7, 48.8], [40, 49.8], [46, 48.9],
    // e
    [50, 47.6], [53.5, 46], [56.6, 43.9], [59.4, 41.3], [61.8, 38.2], [63.6, 34.6], [64.3, 32.5], [63.5, 28.7],
    [61.3, 26.7], [58.6, 26], [54.9, 27.1], [51.7, 30.3], [50.1, 35], [50, 39.5], [51.2, 43.3], [53.1, 46.8],
    [56, 48.4], [60.1, 49.2], [64.4, 49.4], [68.9, 48.5], [73, 46.9], [75.6, 44.4],
    // l
    [77.8, 42.3], [80.4, 39.2], [82.8, 35.8], [87.1, 29.7], [89.8, 24.3], [91.8, 18.1], [92.9, 11.5], [92.8, 6],
    [90.7, 3.2], [88.3, 2.8], [85.7, 4.2], [83.2, 7.2], [81.3, 11.3], [79.8, 16.6], [78.6, 23], [78, 30],
    [77.9, 36], [78.5, 41], [80.4, 46], [84, 49.3], [88.5, 50.1], [93.6, 49], [98.3, 46.4], [100.4, 44.6],
    // l
    [102.9, 41.6], [105.3, 38.5], [108, 35.3], [110.9, 30], [113.8, 23.6], [116, 17], [117.3, 11], [117.1, 5.8],
    [114.6, 3.3], [112.2, 3.1], [109.6, 4.8], [107.1, 8.3], [105, 13.6], [103.5, 20.1], [102.4, 27], [102, 33.5],
    [102.4, 38.6], [103.6, 42.8], [107.5, 48.1], [110.6, 49.7], [114, 50], [117.6, 49], [120.8, 46.8], [123.7, 43.1],
    // o, and its tail
    [125.8, 39], [127.4, 34.7], [129.1, 30.9], [131.8, 27.9], [134.9, 26.4], [138.5, 26.1], [142.1, 27.2], [145, 30],
    [146, 34], [145.9, 39.4], [144, 44.7], [140.4, 48.6], [136, 49.9], [131.6, 49.3], [128.5, 46.7], [126.9, 42.5],
    [126.7, 37.5], [128.2, 32.6], [130.7, 28.9], [134.1, 26.6], [138.5, 26.1], [142.3, 27.4], [145.6, 28.7], [148.5, 29.3],
    [151.5, 28.6], [154.4, 26.9], [157, 24.9],
  ],
];
const BAND = 6;
const LEAD = 2.4;
// The point of pen.svg's nib that rides the line: where Figma's first
// drawing had its line end under the nib.
const NIB: Pt = [48.3, 82];
// How the hand writes. As the nib climbs above the baseline, the hand also
// turns about it a little, so the heel of the hand, REACH right of the nib,
// rises only part of the way, as a wrist stays steadier than a pen. The pace
// is a hand's too: by the two-thirds power law, speed goes as the cube root
// of the radius of curvature, so the nib slows through the tops of the loops
// and the cusp, and runs along the open curves. It gets up to pace from the
// touch-down and eases off along the end of the tail, and the hand lifts away
// at the speed it ends with, slowing as it rises and fading out.
const BASELINE = 49;
const TILT = 0.4; // the share of the nib's climb the hand makes by turning
const REACH = 64;
const TILT_SPAN = 6; // the turn is smoothed over this much of the line
const PACE_SPAN = 2; // and the pace over this much
const RADIUS_MAX = 40; // a straighter run than this goes no faster
const PACE_RAMP = 6; // the line it takes to get up to pace
const PACE_LOW = 0.3; // the pace at touch-down, of the full
const EASE_OFF = 12; // the line it takes to ease off at the end
const PACE_END = 0.55; // the pace at the end, of the full
const LIFT_RISE = 6; // how much the hand rises off the page as it lifts away
const STEPS = 24; // samples a spline segment
const FRAMES = 160; // keyframes the writing
const LIFT_FRAMES = 16; // and the lift

// Catmull-Rom through the points, as cubic Béziers: [from, c1, c2, to].
const spline = (pts: Pt[]): Pt[][] =>
  pts.slice(1).map((to, i) => {
    const from = pts[i];
    const before = pts[i - 1] ?? from;
    const after = pts[i + 2] ?? to;
    return [
      from,
      [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6],
      [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6],
      to,
    ];
  });
const bezier = ([a, b, c, d]: Pt[], t: number): Pt => {
  const u = 1 - t;
  const [k0, k1, k2, k3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [k0 * a[0] + k1 * b[0] + k2 * c[0] + k3 * d[0], k0 * a[1] + k1 * b[1] + k2 * c[1] + k3 * d[1]];
};
// A point LEAD on from a, away from b.
const beyond = (a: Pt, b: Pt, by: number): Pt => {
  const l = Math.hypot(a[0] - b[0], a[1] - b[1]);
  return [a[0] + ((a[0] - b[0]) / l) * by, a[1] + ((a[1] - b[1]) / l) * by];
};
const FIRST = RUNS[0];
const LAST = RUNS[RUNS.length - 1];
const END = LAST[LAST.length - 1];
const BAND_SEGS = [
  [beyond(FIRST[0], FIRST[1], LEAD), ...FIRST],
  ...RUNS.slice(1, -1),
  [...LAST, beyond(END, LAST[LAST.length - 2], LEAD)],
].flatMap(spline);
const num = (n: number) => +n.toFixed(2);
const BAND_D =
  `M${BAND_SEGS[0][0].map(num).join(" ")}` +
  BAND_SEGS.map(([, c1, c2, to]) => `C${[...c1, ...c2, ...to].map(num).join(" ")}`).join("");
const smoothstep = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// The writing's keyframes, for the band's dash and the pen, on one even
// clock (the pace is in where they fall), so the two run in step. The pen's
// run on through the lift. Worked out once, the first time a tile writes.
let writing: { dash: Keyframe[]; pen: Keyframe[] } | null = null;
const writeFrames = () => {
  if (writing) return writing;
  const pts: Pt[] = BAND_SEGS.flatMap((seg) => Array.from({ length: STEPS }, (_, k) => bezier(seg, k / STEPS)));
  pts.push(BAND_SEGS[BAND_SEGS.length - 1][3]);
  const n = pts.length;
  const s = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = s[n - 1];
  // The nib rides the line from its first point to its last, not over the
  // band's lead at each end.
  const start = STEPS; // the sample at the line's first point
  const end = n - 1 - STEPS; // and at its last
  const smooth = (v: number[], span: number) =>
    v.map((_, i) => {
      let sum = 0;
      let weight = 0;
      for (let j = i; j >= 0 && s[i] - s[j] < 3 * span; j--) {
        const w = Math.exp(-(((s[i] - s[j]) / span) ** 2) / 2);
        sum += v[j] * w;
        weight += w;
      }
      for (let j = i + 1; j < n && s[j] - s[i] < 3 * span; j++) {
        const w = Math.exp(-(((s[j] - s[i]) / span) ** 2) / 2);
        sum += v[j] * w;
        weight += w;
      }
      return sum / weight;
    });
  const radius = pts.map((p, i) => {
    if (i === 0 || i === n - 1) return RADIUS_MAX;
    let turn = Math.abs(
      Math.atan2(pts[i + 1][1] - p[1], pts[i + 1][0] - p[0]) - Math.atan2(p[1] - pts[i - 1][1], p[0] - pts[i - 1][0]),
    );
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    return Math.min(RADIUS_MAX, (s[i + 1] - s[i - 1]) / 2 / Math.max(turn, 1e-6));
  });
  const ramp = (x: number) => PACE_LOW + (1 - PACE_LOW) * smoothstep(x / PACE_RAMP);
  const easeOff = (x: number) => PACE_END + (1 - PACE_END) * smoothstep(x / EASE_OFF);
  const pace = smooth(radius.map(Math.cbrt), PACE_SPAN).map(
    (v, i) => v * ramp(s[i] - s[start]) * easeOff(s[end] - s[i]),
  );
  // The clock, from the line's first point to its last.
  const t = s.map(() => 0);
  for (let i = start + 1; i <= end; i++) t[i] = t[i - 1] + (s[i] - s[i - 1]) / ((pace[i] + pace[i - 1]) / 2);
  const clock = t[end];
  const turn = smooth(
    pts.map((p) => (TILT * (BASELINE - p[1])) / REACH),
    TILT_SPAN,
  );
  // The pen turns about its corner (its transform-origin), then moves so
  // that its nib lands on the tip.
  const place = (tip: Pt, a: number, opacity: number): Keyframe => {
    const x = tip[0] - (NIB[0] * Math.cos(a) - NIB[1] * Math.sin(a));
    const y = tip[1] - (NIB[0] * Math.sin(a) + NIB[1] * Math.cos(a));
    return { transform: `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px) rotate(${a.toFixed(5)}rad)`, opacity };
  };
  const share = WRITE_MS / (WRITE_MS + LIFT_MS); // of the pen's run, the writing's
  const dash: Keyframe[] = [];
  const pen: Keyframe[] = [];
  for (let f = 0, i = start; f <= FRAMES; f++) {
    const at = (f / FRAMES) * clock;
    while (i < end - 1 && t[i + 1] < at) i++;
    const u = Math.min(1, (at - t[i]) / (t[i + 1] - t[i]));
    const lerp = (a: number, b: number) => a + (b - a) * u;
    dash.push({ strokeDashoffset: String(+(1 - lerp(s[i], s[i + 1]) / total).toFixed(5)) });
    pen.push({ ...place([lerp(pts[i][0], pts[i + 1][0]), lerp(pts[i][1], pts[i + 1][1])], lerp(turn[i], turn[i + 1]), 1), offset: (f / FRAMES) * share });
  }
  // The lift: on along the tail's last heading at the nib's speed there,
  // slowing (an ease-out quint, which starts at five times its mean speed),
  // rising off the page and fading out.
  const speed = (pace[end] * clock) / WRITE_MS; // units a ms
  const [hx, hy] = [pts[end][0] - pts[end - 1][0], pts[end][1] - pts[end - 1][1]];
  const reach = (speed * LIFT_MS) / 5 / Math.hypot(hx, hy);
  for (let k = 1; k <= LIFT_FRAMES; k++) {
    const p = k / LIFT_FRAMES;
    const e = 1 - (1 - p) ** 5;
    const tip: Pt = [pts[end][0] + hx * reach * e, pts[end][1] + hy * reach * e - LIFT_RISE * e];
    pen.push({ ...place(tip, turn[end], +(1 - p ** 1.5).toFixed(4)), offset: share + (1 - share) * p });
  }
  writing = { dash, pen };
  return writing;
};

// ─── Content ────────────────────────────────────────────────────────────────
// The two weeks, side by side. Days with entries have a dot; the days after
// today are still to come, and faint. Only 5 and 9 have pages of their own:
// they're Figma's two frames, 5 the one with entries and 9, today, the empty
// one.
type Day = { wd: string; date: number; dot?: boolean; later?: boolean };
const WEEKS: Day[][] = [
  [
    { wd: "M", date: 2, dot: true },
    { wd: "T", date: 3 },
    { wd: "W", date: 4, dot: true },
    { wd: "T", date: 5, dot: true },
    { wd: "F", date: 6, dot: true },
    { wd: "S", date: 7 },
    { wd: "S", date: 8, dot: true },
  ],
  [
    { wd: "M", date: 9 },
    ...["T", "W", "T", "F", "S", "S"].map((wd, i): Day => ({ wd, date: 10 + i, later: true })),
  ],
];
export const TODAY = 9;
export const PAST_DAY = 5; // the day with entries
const EMPTY_DAY = TODAY;
const PICKABLE = [PAST_DAY, TODAY];

// Figma's light frame has the first voice note at 0:03 and its dark one at
// 0:04; this takes the light one's.
const ENTRIES = [
  { time: "7:34 AM", icon: FLAG, kind: "Daily intention", text: "Finish the pitch deck before lunch.", secs: 3 },
  { time: "9:41 PM", icon: MOON, kind: "Evening reflection", text: "Done by two. Not before lunch, but it’s done.", secs: 9 },
];
export const NOTE_SECS = ENTRIES.map((e) => e.secs);
const clock = (s: number) => `0:${String(s).padStart(2, "0")}`;

const day = (d: Day) => `
        <div class="jn-day" data-day="${d.date}"${d.later ? " data-later" : ""}>
          ${PICKABLE.includes(d.date) ? `<i class="jn-pill"></i>` : ""}
          <span class="jn-wd">${d.wd}</span>
          <span class="jn-date">${PICKABLE.includes(d.date) ? `<i class="jn-disc"></i>` : ""}<b>${d.date}</b></span>
          <i class="jn-dot"${d.dot ? "" : " data-off"}></i>
        </div>`;

const entry = (e: (typeof ENTRIES)[number], i: number) => `
  <div class="jn-entry" data-entry="${i}" style="top:${[308, 514][i]}px">
    <span class="jn-time">${e.time}</span>
    <div class="jn-card">
      <div class="jn-card-top">${e.icon}<span class="jn-chip">${e.kind}</span></div>
      <p class="jn-text">${e.text}</p>
      <div class="jn-audio">${PLAY}${PAUSE}<span class="jn-track"><i class="jn-fill"></i></span><span class="jn-len">${clock(e.secs)}</span></div>
    </div>
  </div>`;

const markup = `
<div class="jn" data-day="${TODAY}">
  <div class="jn-status">
    <span class="jn-clock"><span>9:41</span></span>
    <i class="jn-island"></i>
    <span class="jn-levels">
      <span class="jn-cell"><i></i><i></i><i></i><i></i></span>
      ${WIFI}
      ${BATTERY}
    </span>
  </div>
  <span class="jn-back jn-glass">${BACK}</span>
  <p class="jn-title">Journal</p>
  <span class="jn-today jn-glass">Today</span>
  <p class="jn-month">November <span>2026</span></p>
  <div class="jn-week">
    <div class="jn-strip">${WEEKS.map((w) => `<div class="jn-page">${w.map(day).join("")}</div>`).join("")}</div>
  </div>
  ${ENTRIES.map(entry).join("")}
  <div class="jn-empty">
    <div class="jn-art">
      <svg class="jn-hello" width="158.752" height="52.389" viewBox="0 0 158.752 52.389" aria-hidden="true">
        <mask id="jn-ink-__ID__" maskUnits="userSpaceOnUse" x="-4" y="-4" width="167" height="61">
          <path class="jn-band" d="${BAND_D}" pathLength="1" fill="none" stroke="#fff" stroke-width="${BAND}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 2"/>
        </mask>
        <path d="${INK}" mask="url(#jn-ink-__ID__)" fill="currentColor"/>
      </svg>
      <i class="jn-pen"></i>
    </div>
    <p class="jn-note">start writing...</p>
  </div>
  <span class="jn-add">${PLUS}</span>
  <img class="jn-hand" src="${assetUrl(handImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --jn-scale.
// Each copy's mask gets an id of its own, since url(#id) finds the first in
// the document.
let tileCount = 0;
export function createJournalTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-journal";
  el.dataset.kind = "journal";
  el.innerHTML = markup.replaceAll("__ID__", String(++tileCount));
  return el;
}

export interface JournalTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
  // The week a copy shows (0 the one before, 1 today's) and its day.
  view(tile: HTMLElement): { week: number; day: number };
  // Pages a copy's week strip, as a swipe does.
  week(tile: HTMLElement, week: number): void;
  // Selects a day on a copy: its entries, or the empty state.
  select(tile: HTMLElement, day: number): void;
  // What "Today" does: back to today's week and today.
  today(tile: HTMLElement): void;
  // Plays an entry's voice note from the start, unless it's playing.
  play(tile: HTMLElement, entry: number): void;
}

interface Note {
  el: HTMLElement;
  fill: HTMLElement;
  len: HTMLElement;
  secs: number;
  run: Animation | null; // the bar filling; paused while the note is
  fade: Animation | null; // the bar fading once played
  timer: number;
}

interface TileState {
  root: HTMLElement;
  strip: HTMLElement;
  days: Map<number, HTMLElement>;
  entries: HTMLElement[];
  empty: HTMLElement;
  art: HTMLElement;
  pen: HTMLElement;
  band: SVGElement; // the word's mask
  note: HTMLElement;
  notes: Note[];
  week: number;
  day: number;
  slide: Animation | null;
  anims: Animation[]; // the content's
  write: Animation[]; // of those, the writing's: the pen's and the band's
  inked: number; // how far a change mid-way left the pen's run (writing and lift), 0 to 1
  seq: number; // bumped by each change, so a late callback knows it's stale
  off: () => void;
}

// What the content's animations move. They leave inline styles only when a
// change freezes them mid-way, and clear() takes those off again.
const MOVED = ["transform", "opacity", "visibility", "stroke-dashoffset"];
const BAR_EMPTY = "inset(0 100% 0 0 round 2px)";
const BAR_FULL = "inset(0 0% 0 0 round 2px)";
const stripAt = (week: number) => (week ? `translateX(${-PAGE}px)` : "none");

export function createJournalTiles(): JournalTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();

  const parts = (st: TileState) => [...st.entries, st.empty, st.art, st.pen, st.band, st.note];
  const clear = (st: TileState) => {
    for (const el of parts(st)) for (const p of MOVED) el.style.removeProperty(p);
    st.inked = 0;
  };

  // The content's animations off, everything left where they had it, so the
  // next change sets off from there.
  const freeze = (st: TileState) => {
    // How far the pen had got, if it was under way, so it can carry on.
    const [write] = st.write;
    if (write && st.anims.includes(write)) st.inked = write.effect?.getComputedTiming().progress ?? 0;
    st.write = [];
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

  // ─── Voice notes ────────────────────────────────────────────────────────
  const tick = (n: Note) => {
    const ms = Number(n.run?.currentTime ?? 0);
    n.len.textContent = clock(Math.min(n.secs, Math.floor(ms / 1000)));
  };
  const stopNote = (n: Note) => {
    clearInterval(n.timer);
    n.run?.cancel();
    n.fade?.cancel();
    n.run = n.fade = null;
    n.el.removeAttribute("data-playing");
    n.len.textContent = clock(n.secs);
  };
  const playNote = (n: Note) => {
    if (n.run?.playState === "running") return;
    // Paused, it carries on; played to the end (its bar fading), it starts over.
    if (n.run && n.run.playState !== "paused") {
      n.run.cancel();
      n.run = null;
    }
    n.fade?.cancel();
    n.fade = null;
    n.el.setAttribute("data-playing", "");
    if (!n.run) {
      const run = n.fill.animate([{ clipPath: BAR_EMPTY }, { clipPath: BAR_FULL }], {
        duration: n.secs * 1000,
        fill: "forwards",
      });
      n.run = run;
      run.finished.then(
        () => {
          if (n.run !== run) return;
          // Played to the end: the bar fades, then empties.
          clearInterval(n.timer);
          n.el.removeAttribute("data-playing");
          n.len.textContent = clock(n.secs);
          const fade = n.fill.animate([{ opacity: 1 }, { opacity: 0 }], { duration: PLAYED_FADE_MS, easing: "ease-out" });
          n.fade = fade;
          fade.finished.then(
            () => {
              if (n.fade !== fade) return;
              run.cancel();
              n.run = n.fade = null;
            },
            () => {},
          );
        },
        () => {},
      );
    } else n.run.play();
    tick(n);
    clearInterval(n.timer);
    n.timer = window.setInterval(() => tick(n), 100);
  };
  const toggleNote = (n: Note) => {
    if (n.run?.playState === "running") {
      n.run.pause();
      clearInterval(n.timer);
      n.el.removeAttribute("data-playing");
    } else playNote(n);
  };

  // ─── The week and the day ───────────────────────────────────────────────
  const mark = (st: TileState) => {
    st.root.dataset.day = String(st.day);
    for (const [d, el] of st.days) el.toggleAttribute("data-selected", d === st.day);
  };

  // As designed: the strip on its week, the day's content showing, every
  // animation off. Each animation's resting state is this.
  const settle = (st: TileState) => {
    st.seq++;
    st.slide?.cancel();
    st.slide = null;
    for (const a of st.anims) a.cancel();
    st.anims = [];
    st.write = [];
    clear(st);
    mark(st);
    st.strip.style.transform = stripAt(st.week);
  };

  const page = (st: TileState, week: number, easing: string) => {
    if (week === st.week || week < 0 || week >= WEEKS.length) return;
    st.week = week;
    const target = stripAt(week);
    if (reduceMq.matches) {
      st.strip.style.transform = target;
      return;
    }
    // The strip slides from wherever it is.
    const from = getComputedStyle(st.strip).transform;
    st.slide?.cancel();
    st.strip.style.transform = target;
    st.slide = st.strip.animate([{ transform: from }, { transform: target }], { duration: SLIDE_MS, easing });
  };

  const select = (st: TileState, to: number) => {
    if (to === st.day || !PICKABLE.includes(to)) return;
    for (const n of st.notes) stopNote(n);
    st.day = to;
    if (reduceMq.matches) return settle(st);
    const seq = ++st.seq;
    freeze(st);
    mark(st);
    // Each part sets off from where a frozen animation left it, if one did,
    // or else from its resting state on the day before. fill: both holds the
    // start through the delay, and the end until clear().
    const at = (el: HTMLElement, rest: Keyframe): Keyframe => ({
      opacity: el.style.opacity || rest.opacity,
      transform: el.style.transform || rest.transform,
    });
    const run = (el: HTMLElement, frames: Keyframe[], duration: number, delay: number, easing: string) =>
      st.anims.push(el.animate(frames, { duration, delay, easing, fill: "both" }));
    const shown: Keyframe = { opacity: 1, transform: "none" };
    if (to === EMPTY_DAY) {
      st.entries.forEach((el, i) =>
        run(
          el,
          [
            { ...at(el, shown), visibility: "visible" },
            { opacity: 0, transform: `translateY(${LEAVE_DROP}px)`, visibility: "visible" },
          ],
          LEAVE_MS,
          i * LEAVE_STAGGER,
          "ease-in",
        ),
      );
      if (st.empty.style.opacity) run(st.empty, [{ opacity: st.empty.style.opacity }, { opacity: 1 }], LEAVE_MS, 0, "linear");
      const risen = (px: number): Keyframe => ({ opacity: 0, transform: `translateY(${px}px) scale(0.97)` });
      run(st.art, [at(st.art, risen(ART_RISE)), shown], ART_MS, ART_AT, OUT_EASE);
      // The hand writes the word and lifts away, from the start, or from
      // where a change mid-way stopped it. The keyframes carry the pace, so
      // the clock is even.
      const { dash, pen } = writeFrames();
      const delay = st.inked ? -st.inked * (WRITE_MS + LIFT_MS) : WRITE_AT;
      st.write = [
        st.pen.animate(pen, { duration: WRITE_MS + LIFT_MS, delay, fill: "both" }),
        st.band.animate(dash, { duration: WRITE_MS, delay, fill: "both" }),
      ];
      st.anims.push(...st.write);
      // The note fades up once the word is written: on the writing's clock,
      // so a writing carried on from mid-way brings it in on time. Past
      // its start already, it carries on from where it was.
      run(
        st.note,
        [at(st.note, { opacity: 0, transform: `translateY(${NOTE_RISE}px)` }), shown],
        NOTE_MS,
        Math.max(0, delay + WRITE_MS + NOTE_AFTER),
        OUT_EASE,
      );
    } else {
      run(
        st.empty,
        [
          { opacity: st.empty.style.opacity || 1, visibility: "visible" },
          { opacity: 0, visibility: "visible" },
        ],
        EMPTY_OUT_MS,
        0,
        "ease-in",
      );
      st.entries.forEach((el, i) =>
        run(
          el,
          [at(el, { opacity: 0, transform: `translateY(${ENTER_RISE}px)` }), shown],
          ENTER_MS,
          ENTER_AT + i * ENTER_STAGGER,
          ENTER_EASE,
        ),
      );
    }
    Promise.all(st.anims.map((a) => a.finished)).then(
      () => {
        if (st.seq !== seq) return;
        for (const a of st.anims) a.cancel();
        st.anims = [];
        clear(st);
      },
      () => {},
    );
  };

  const goToday = (st: TileState) => {
    page(st, WEEKS.length - 1, JUMP_EASE);
    select(st, TODAY);
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    st.off();
    for (const n of st.notes) stopNote(n);
    st.week = WEEKS.length - 1;
    st.day = TODAY;
    settle(st);
  };

  const withTile = (tile: HTMLElement, f: (st: TileState) => void) => {
    const st = tiles.get(tile);
    if (st) f(st);
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const q = (sel: string) => tile.querySelector<HTMLElement>(sel)!;
      const st: TileState = {
        root: q(".jn"),
        strip: q(".jn-strip"),
        days: new Map(PICKABLE.map((d) => [d, q(`.jn-day[data-day="${d}"]`)])),
        entries: [...tile.querySelectorAll<HTMLElement>(".jn-entry")],
        empty: q(".jn-empty"),
        art: q(".jn-art"),
        pen: q(".jn-pen"),
        band: tile.querySelector<SVGElement>(".jn-band")!,
        note: q(".jn-note"),
        notes: [...tile.querySelectorAll<HTMLElement>(".jn-audio")].map((el, i) => ({
          el,
          fill: el.querySelector<HTMLElement>(".jn-fill")!,
          len: el.querySelector<HTMLElement>(".jn-len")!,
          secs: ENTRIES[i].secs,
          run: null,
          fade: null,
          timer: 0,
        })),
        week: WEEKS.length - 1,
        day: TODAY,
        slide: null,
        anims: [],
        write: [],
        inked: 0,
        seq: 0,
        off: () => {},
      };
      // A tap on "Today", on day 5 or 9, or on a voice note. A drag belongs
      // to the collage, so only a press that stays put counts.
      let down: { x: number; y: number; t: number; el: HTMLElement } | null = null;
      const onDown = (e: PointerEvent) => {
        const el = (e.target as Element).closest<HTMLElement>(".jn-today, .jn-day[data-day], .jn-audio");
        down = el ? { x: e.clientX, y: e.clientY, t: e.timeStamp, el } : null;
      };
      const onUp = (e: PointerEvent) => {
        if (!down) return;
        const d = down;
        down = null;
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 8 || e.timeStamp - d.t >= 500) return;
        if (d.el.classList.contains("jn-today")) goToday(st);
        else if (d.el.classList.contains("jn-audio")) {
          const n = st.notes.find((x) => x.el === d.el);
          if (n) toggleNote(n);
        } else select(st, Number(d.el.dataset.day));
      };
      st.root.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);
      st.off = () => {
        st.root.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointerup", onUp);
      };
      tiles.set(tile, st);
      settle(st);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
    },
    view(tile) {
      const st = tiles.get(tile);
      return { week: st?.week ?? WEEKS.length - 1, day: st?.day ?? TODAY };
    },
    week: (tile, week) => withTile(tile, (st) => page(st, week, SWIPE_EASE)),
    select: (tile, d) => withTile(tile, (st) => select(st, d)),
    today: (tile) => withTile(tile, goToday),
    play: (tile, i) =>
      withTile(tile, (st) => {
        const n = st.notes[i];
        if (n && st.day === PAST_DAY) playNote(n);
      }),
  };
}
