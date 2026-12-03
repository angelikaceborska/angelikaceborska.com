import { assetUrl } from "@/components/bar-chart/asset";
import crayonImg from "./crayon.svg";
import handImg from "./hand.svg";
import "./FolderTile.css";

// The macOS-style folder tile in the Playground collage, from the Figma frame
// "Folder" (892:77) and its component "Playground / Folder" (896:73). It is
// laid out on that frame's 320px artboard and scaled to the tile, like the
// hero's ChartDemoCard. The collage creates and recycles tiles imperatively,
// so this builds plain DOM rather than a React component.

export const FOLDER_ARTBOARD = 320;

// The six dots, left to right, from the Figma "Colors" section (892:99).
// `folder` is the colour the folder takes where it differs from its dot: in
// the dots' green and yellow the white label barely shows on the light front,
// so those folders are darker (green as legible as blue, yellow as orange).
export const FOLDER_COLORS: readonly { name: string; hex: string; folder?: string }[] = [
  { name: "red", hex: "#FF293C" },
  { name: "orange", hex: "#FF9800" },
  { name: "yellow", hex: "#FFDF00", folder: "#E0A800" },
  { name: "green", hex: "#00DF50", folder: "#00B240" },
  { name: "blue", hex: "#009CFF" },
  { name: "purple", hex: "#FB32FF" },
];

const DOT = ".pf-dot";

// The back panel's outline (tab included) on the folder's 168×134 box. The
// same path is the panel's mask in FolderTile.css.
const BACK_PATH =
  "M0 9C0 4.03 4.03 0 9 0H58C62 0 68 14 72 14H159C163.97 14 168 18.03 168 23V125C168 129.97 163.97 134 159 134H9C4.03 134 0 129.97 0 125Z";

// The flower doodle, exported from Figma (Front > Flower).
const FLOWER_PATHS = [
  "M15.2234 12.7499C15.0137 12.7499 14.3338 12.9676 13.8975 13.383C12.9051 14.3279 12.4437 16.0576 12.1756 16.8018C11.8857 17.6067 12.1245 18.6842 12.3818 19.1744C12.6012 19.5922 12.9725 19.9576 13.3271 20.2451C13.6739 20.5263 14.2216 20.756 15.1526 21.1001C16.0533 21.4331 17.3701 21.1572 18.0892 20.8222C19.0849 20.3582 19.541 19.422 19.9701 18.2841C20.3845 17.1854 20.0365 15.5874 19.8037 14.9919C19.5495 14.3417 18.9286 13.7118 18.3639 13.1991C17.958 12.9212 17.5534 12.763 16.8008 12.7049C16.4863 12.6953 16.0277 12.6857 15.5552 12.6758",
  "M13.2692 13.2038C13.2538 13.2038 12.7752 13.1973 11.7194 13.0391C10.3871 12.8395 9.03125 11.8287 7.82768 11.0307C6.44071 10.111 5.59044 8.33783 5.05966 6.91587C4.36173 5.04612 4.83699 3.5351 5.39025 2.59292C6.17926 1.24923 7.33466 0.944267 8.0343 0.667735C8.88801 0.330304 10.3171 0.568578 10.8902 0.800901C11.544 1.0659 11.9034 1.78243 12.4291 3.14279C12.6478 3.70876 12.7293 4.60485 12.83 5.7554C13.0529 8.3022 12.9858 9.95414 12.8964 10.4774C12.6655 11.8295 12.5315 12.191 12.4962 12.2871C12.4553 12.3986 12.6609 11.208 13.0101 9.80493C13.2107 8.99893 13.8389 7.71142 14.7063 5.90554C15.5495 4.1503 16.0448 3.89325 16.6973 3.35753C17.9083 2.36323 19.72 2.05358 21.1971 2.00893C22.018 1.98411 22.7541 2.58723 23.4192 3.18924C24.2286 3.92189 24.3286 4.99801 24.3314 7.32959C24.3339 9.40503 23.1225 10.2407 22.2526 11.0531C21.2756 11.9653 20.3028 12.2986 19.8605 12.4642C19.7453 12.5073 19.6334 12.5757 19.6173 12.5786C19.5293 12.5946 19.934 12.3763 20.7482 12.1207C22.5102 11.5677 24.4436 11.4018 25.6422 11.3888C26.8361 11.3758 27.9555 12.1342 28.9548 13.1474C30.1234 14.3323 30.522 15.8661 30.8919 17.4222C31.311 19.1853 30.7701 19.6939 30.3956 20.2652C29.9757 20.9057 29.1491 21.3644 28.652 21.6535C28.2881 21.8651 27.7208 22.0002 26.7723 22.1118C25.2555 22.2903 23.7418 22.0172 22.6405 21.6515C20.8433 21.0546 20.2919 20.3857 20.0711 20.1466C19.7908 19.8432 20.842 20.7847 22.0082 22.5954C22.7216 23.7028 22.9684 24.8853 23.2051 25.9127C23.4592 27.016 23.4851 28.4389 23.4735 29.7281C23.4659 30.5781 22.5039 31.2367 21.5836 31.8345C20.6881 32.4162 19.7107 32.5887 19.2463 32.7246C18.2542 33.015 16.5273 32.7508 16.106 32.614C15.6573 32.4683 15.1241 31.8917 14.5657 31.1736C14.3181 30.8552 14.013 29.9943 13.6076 28.8238C13.3266 28.0125 13.316 26.5558 13.3624 24.6573C13.4117 22.6368 13.9588 22.0068 14.0087 21.9145C14.1696 21.6167 13.3701 22.7074 12.5691 23.4111C12.0965 23.8262 11.3429 24.0871 10.0505 24.4832C8.46208 24.97 6.75168 25.0015 5.63709 24.9752C4.30204 24.9438 3.07192 24.103 2.09313 23.3207C1.08934 22.5186 0.878215 21.2799 0.606365 19.5338C0.268494 17.3636 0.781744 16.7655 1.49578 15.7105C2.28265 14.5479 3.55178 13.8109 4.44313 13.2145C6.01944 12.1598 6.95485 12.198 8.78782 12.175C9.27368 12.2073 9.47422 12.2621 9.67114 12.329C9.77198 12.367 9.87469 12.4129 10.1087 12.5115",
];

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';

const MARKUP = `
<div class="pf">
  <div class="pf-folder">
    <div class="pf-back">
      <svg class="pf-rim" ${SVG_NS} viewBox="0 0 168 134" preserveAspectRatio="none"><path d="${BACK_PATH}"/></svg>
    </div>
    <div class="pf-paper"></div>
    <div class="pf-front">
      <div class="pf-glass"><div class="pf-glow"></div></div>
      <div class="pf-tint"></div>
      <div class="pf-label">garden</div>
      <svg class="pf-flower" ${SVG_NS} viewBox="0 0 32 34">${FLOWER_PATHS.map((d) => `<path d="${d}"/>`).join("")}</svg>
    </div>
  </div>
  <div class="pf-dots">${FOLDER_COLORS.map(
    (c) =>
      `<button type="button" tabindex="-1" class="pf-dot" data-color="${c.hex}" data-folder="${c.folder ?? c.hex}" style="--pf-dot:${c.hex}" aria-label="${c.name}"></button>`,
  ).join("")}</div>
  <div class="pf-crayon" aria-hidden="true">
    <div class="pf-crayon-shadow"></div>
    <div class="pf-crayon-float"><img class="pf-crayon-art" src="${assetUrl(crayonImg)}" alt="" draggable="false"></div>
  </div>
  <img class="pf-hand" src="${assetUrl(handImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --pf-scale;
// folder-demo.ts moves the hand cursor and the white crayon.
export function createFolderTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-folder";
  el.dataset.kind = "folder";
  el.innerHTML = MARKUP;
  return el;
}

// True when a pointer lands on one of the colour dots, which the collage
// must not turn into a drag (its pointer capture would swallow the click).
export function isFolderControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(DOT) !== null;
}

// A dot recolours every folder tile at once: the colour lives on the collage
// root, so tiles recycled or created later pick it up too.
export function pickFolderColor(root: HTMLElement, target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const dot = target.closest<HTMLElement>(DOT);
  const hex = dot?.dataset.folder;
  if (hex) root.style.setProperty("--pf-folder", hex);
}
