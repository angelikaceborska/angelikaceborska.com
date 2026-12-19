import { asset } from "./assets";
import "./PlushTile.css";
import type { PlushEngine } from "./plush/plush-engine";

// The Camerall camera plush ("Point & Shoot") in the Playground collage: the
// WebGPU plush from Camerall's plush study (plush/plush-engine.js), live in one
// tile. Its eyes follow the cursor anywhere over the collage, it blinks and
// fidgets when left alone, and pressing it grabs it; a press beside it still
// pans the collage.
//
// The collage creates and recycles tiles imperatively, so a tile is plain DOM
// holding the plush's still (the study's studio portrait). There is one live
// plush, a single canvas that moves to whichever copy is on screen and covers
// its still once it has drawn. The engine loads when a copy first comes half
// into view, and runs only while its tile is on screen. Without WebGPU, if it
// fails, or with reduced motion, every copy keeps its still.

const STILL = asset("/playground/plush/camera.webp");
// Share of the tile the plush's 14×14 avatar grid spans, centred, which leaves
// it room to be pulled about.
const FRAME = 0.6;
// The same share in the still: the study's portrait framing.
const STILL_FRAME = 32 / 44;
const LOAD_THRESHOLD = 0.5; // share of a tile on screen before the engine loads

// A tile for the collage's pool. The collage sets its size.
export function createPlushTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-plush";
  el.dataset.kind = "plush";
  const img = document.createElement("img");
  img.className = "pp-still";
  img.src = STILL;
  img.alt = "";
  img.draggable = false;
  img.style.width = img.style.height = `${(FRAME / STILL_FRAME) * 100}%`;
  el.appendChild(img);
  return el;
}

export interface PlushStage {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

// `root` is the collage: a mouse moving anywhere over it is what the plush
// looks at.
export function createPlushStage(root: HTMLElement): PlushStage {
  const tiles = new Set<HTMLElement>();
  const onScreen = new Map<HTMLElement, number>(); // tile → share on screen
  const darkMq = window.matchMedia("(prefers-color-scheme: dark)");
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  let state: "idle" | "loading" | "ready" | "failed" = "gpu" in navigator ? "idle" : "failed";
  let engine: PlushEngine | null = null;
  let host: HTMLElement | null = null;
  let reveal = 0;
  let destroyed = false;

  const canvas = document.createElement("canvas");
  canvas.className = "pp-live";
  const ro = new ResizeObserver(([e]) => engine?.setSize(e.contentRect.width, e.contentRect.height));
  ro.observe(canvas);

  const backdrop = () => (darkMq.matches ? 3 : 1);

  // The canvas leaves its tile, which shows its still again.
  const unhost = () => {
    cancelAnimationFrame(reveal);
    host?.removeAttribute("data-live");
    host = null;
    canvas.remove();
    engine?.stop();
  };

  const fail = () => {
    if (state === "failed") return;
    state = "failed";
    unhost();
    engine?.destroy();
    engine = null;
  };

  const load = async () => {
    state = "loading";
    try {
      const { createPlushEngine } = await import("./plush/plush-engine");
      const e = await createPlushEngine(canvas, { crew: "camera", frame: FRAME, drop: 0, backdrop: backdrop(), onLost: fail });
      if (destroyed || state !== "loading") return e.destroy();
      engine = e;
      state = "ready";
      update();
    } catch {
      fail(); // no adapter, or the GPU refused: the stills stay
    }
  };

  const update = () => {
    if (destroyed || state === "failed") return;
    const play = !reduceMq.matches;
    if (state === "idle") {
      if (play && [...onScreen.values()].some((r) => r >= LOAD_THRESHOLD)) load();
      return;
    }
    if (state !== "ready" || !engine) return;
    // The plush stays where it is while any of its tile is on screen; otherwise
    // it moves to the copy that shows the most.
    let next: HTMLElement | null = null;
    if (play) {
      if (host && onScreen.has(host)) next = host;
      else {
        let best = 0;
        for (const [t, r] of onScreen) if (r > best) [next, best] = [t, r];
      }
    }
    if (next === host) return;
    unhost();
    if (!next) return;
    host = next;
    engine.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(canvas);
    engine.start();
    // Shown on the frame after its first in this tile, so it never covers the
    // still with an empty canvas.
    const shown = host;
    engine.firstFrame.then(() => {
      reveal = requestAnimationFrame(() => {
        if (host === shown) shown.setAttribute("data-live", "");
      });
    });
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const tile = e.target as HTMLElement;
        if (e.isIntersecting && tiles.has(tile)) onScreen.set(tile, e.intersectionRatio);
        else onScreen.delete(tile);
      }
      update();
    },
    { threshold: [0, 0.25, 0.5, 0.75, 1] },
  );

  // A mouse anywhere over the collage is something to look at. Movement, not
  // entry: Safari replays a stale enter when a tab comes back.
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "touch") engine?.look(e.clientX, e.clientY);
  };
  const onLeave = () => engine?.lookAway();
  const onScheme = () => engine?.setBackdrop(backdrop());
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerleave", onLeave);
  darkMq.addEventListener("change", onScheme);
  reduceMq.addEventListener("change", update);

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      tiles.add(tile);
      io.observe(tile);
    },
    detach(tile) {
      if (!tiles.delete(tile)) return;
      io.unobserve(tile);
      onScreen.delete(tile);
      if (tile === host) unhost();
      update();
    },
    destroy() {
      destroyed = true;
      unhost();
      engine?.destroy();
      engine = null;
      io.disconnect();
      ro.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      darkMq.removeEventListener("change", onScheme);
      reduceMq.removeEventListener("change", update);
      tiles.clear();
      onScreen.clear();
    },
  };
}
