import { assetUrl } from "@/components/bar-chart/asset";
import handImg from "./hand.svg";
import { asset } from "./assets";
import "./CartTile.css";

// The fly-to-cart tile in the Playground collage: a short product list with a
// floating cart. "Add to cart" sends a thumbnail-sized copy of the product's
// photo along an arc into the cart, which bumps as its badge counts up. The
// collage creates and recycles tiles imperatively, so this builds plain DOM,
// like folder-tile.ts.
//
// The motion is the reference's (a "fly to cart" gem), with every value as it
// was: a quadratic Bézier from the thumbnail's centre to the cart's, its
// control point ARC_LIFT above the higher end, midway along; FLIGHT_DURATION
// with an ease-in (t = p²); the copy shrinking to 0.35 and fading over the
// last 18%; then the cart's bump and the badge's pop (CartTile.css).
//
// The list is laid out at the reference's own sizes (its rem at 16px) on a
// CART_ARTBOARD-wide artboard and scaled to the tile by --ftc-scale. The
// flight is measured in those px too, so the arc has the same shape at every
// tile size.
//
// cart-demo.ts plays the tile on a loop with the folder's hand cursor.

export const CART_ARTBOARD = 448;
export const CART_ASPECT = 384 / 448;
const STAGE = 384; // the reference's stage, 24rem

// ─── Motion: the reference's, verbatim ──────────────────────────────────────
const FLIGHT_DURATION = 620;
const ARC_LIFT = 90;

const START_COUNT = 2;

// Three lamps. Their photos are 168px squares (three times the 56px thumbnail,
// which is about 54px at the largest tile).
const PRODUCTS = [
  { name: "PH 5 Opal", price: "$550", src: asset("/playground/cart/ph5-opal.webp") },
  { name: "VL 45 Radiohus", price: "$580", src: asset("/playground/cart/radiohus.webp") },
  { name: "Panthella 250", price: "$412", src: asset("/playground/cart/panthella.webp") },
];

const CONTROL = ".ftc-add, .ftc-cart";

const cartLabel = (n: number) => `Cart, ${n} item${n === 1 ? "" : "s"}`;

// The collage's stage is hidden from assistive tech (the collage is one
// image), so the buttons are out of the tab order, as the dock's are, and the
// reference's live region would announce nothing here.
const markup = `
<div class="ftc-board">
  <div class="ftc-stage">
    <button type="button" tabindex="-1" class="ftc-cart" aria-label="${cartLabel(START_COUNT)}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="9" cy="20" r="1.3"/>
        <circle cx="18" cy="20" r="1.3"/>
        <path d="M2 3h2.3l2.1 12.1a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.5-1.2L21 7H5.4"/>
      </svg>
      <span class="ftc-badge" aria-hidden="true">${START_COUNT}</span>
    </button>
    <ul class="ftc-list">
      ${PRODUCTS.map(
        (p) => `
      <li class="ftc-product">
        <img class="ftc-thumb" src="${p.src}" alt="" decoding="async" draggable="false">
        <div class="ftc-info">
          <span class="ftc-name">${p.name}</span>
          <span class="ftc-price">${p.price}</span>
        </div>
        <button type="button" tabindex="-1" class="ftc-add">Add to cart</button>
      </li>`,
      ).join("")}
    </ul>
  </div>
  <img class="ftc-hand" src="${assetUrl(handImg)}" alt="" aria-hidden="true" draggable="false">
</div>`;

// A tile for the collage's pool. The collage sets its size and --ftc-scale.
export function createCartTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-cart";
  el.dataset.kind = "cart";
  el.innerHTML = markup;
  return el;
}

// True when a pointer lands on a button, which the collage must not turn into
// a drag (its pointer capture would swallow the click).
export function isCartControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(CONTROL) !== null;
}

export interface CartTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

interface TileState {
  stage: HTMLElement;
  cart: HTMLButtonElement;
  badge: HTMLElement;
  count: number;
  flights: Set<{ frame: number; dot: HTMLElement }>;
  off: () => void;
}

// Each copy keeps its own count. One that goes back to the pool drops its
// flights and comes back with the cart as it started.
export function createCartTiles(): CartTiles {
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = new Map<HTMLElement, TileState>();

  // An element's centre on the stage, in artboard px.
  const center = (st: TileState, el: HTMLElement) => {
    const s = st.stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = s.width / STAGE || 1;
    return {
      x: (r.left + r.width / 2 - s.left) / k,
      y: (r.top + r.height / 2 - s.top) / k,
    };
  };

  // Restarts a one-shot CSS animation: off, a reflow, on.
  const replay = (el: HTMLElement, cls: string) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };

  const addOne = (st: TileState) => {
    st.count += 1;
    st.badge.textContent = String(st.count);
    replay(st.badge, "ftc-pop");
    st.cart.setAttribute("aria-label", cartLabel(st.count));
    replay(st.cart, "ftc-bump");
  };

  const fly = (st: TileState, thumb: HTMLImageElement) => {
    const s = center(st, thumb);
    const e = center(st, st.cart);
    const c = {
      x: (s.x + e.x) / 2,
      y: Math.min(s.y, e.y) - ARC_LIFT,
    };

    const dot = document.createElement("span");
    dot.className = "ftc-fly";
    const src = thumb.currentSrc || thumb.src;
    if (src) dot.style.backgroundImage = `url("${src}")`;
    st.stage.appendChild(dot);

    const flight = { frame: 0, dot };
    st.flights.add(flight);
    let start: number | null = null;

    const step = (now: number) => {
      if (start === null) start = now;
      const p = Math.min((now - start) / FLIGHT_DURATION, 1);
      const t = p * p;
      const mt = 1 - t;
      const x = mt * mt * s.x + 2 * mt * t * c.x + t * t * e.x;
      const y = mt * mt * s.y + 2 * mt * t * c.y + t * t * e.y;
      const scale = 1 - 0.65 * t;
      const opacity = p < 0.82 ? 1 : 1 - (p - 0.82) / 0.18;
      dot.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      dot.style.opacity = String(Math.max(0, opacity));
      if (p < 1) {
        flight.frame = requestAnimationFrame(step);
      } else {
        dot.remove();
        st.flights.delete(flight);
        addOne(st);
      }
    };
    flight.frame = requestAnimationFrame(step);
  };

  const detach = (tile: HTMLElement) => {
    const st = tiles.get(tile);
    if (!st) return;
    tiles.delete(tile);
    st.off();
    for (const { frame, dot } of st.flights) {
      cancelAnimationFrame(frame);
      dot.remove();
    }
    st.flights.clear();
    st.badge.textContent = String(START_COUNT);
    st.badge.classList.remove("ftc-pop");
    st.cart.classList.remove("ftc-bump");
    st.cart.setAttribute("aria-label", cartLabel(START_COUNT));
    if (document.activeElement instanceof HTMLElement && tile.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  };

  return {
    attach(tile) {
      if (tiles.has(tile)) return;
      const st: TileState = {
        stage: tile.querySelector<HTMLElement>(".ftc-stage")!,
        cart: tile.querySelector<HTMLButtonElement>(".ftc-cart")!,
        badge: tile.querySelector<HTMLElement>(".ftc-badge")!,
        count: START_COUNT,
        flights: new Set(),
        off: () => {},
      };
      const onClick = (e: MouseEvent) => {
        const add = e.target instanceof Element ? e.target.closest(".ftc-add") : null;
        const thumb = add?.closest(".ftc-product")?.querySelector<HTMLImageElement>(".ftc-thumb");
        if (!thumb) return;
        if (reduceMq.matches) addOne(st);
        else fly(st, thumb);
      };
      tile.addEventListener("click", onClick);
      st.off = () => tile.removeEventListener("click", onClick);
      tiles.set(tile, st);
    },
    detach,
    destroy() {
      for (const tile of [...tiles.keys()]) detach(tile);
    },
  };
}
