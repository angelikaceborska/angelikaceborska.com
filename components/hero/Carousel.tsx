"use client";

import { useEffect, useRef } from "react";
import { cards } from "./carousel-data";
import { CarouselCard } from "./CarouselCard";

const SPEED_PX_PER_SEC = 130;

// The hero entrance's rise (see HeroEntrance.css): the strip comes up 24px on
// an ease-out quint as the veil over it clears. It is driven here, by the
// loop that already moves the tracks, rather than by a CSS animation: in
// Safari a CSS animation ending on the element holding the tiles blocked the
// page about 100ms, and the strip held still, then jumped. The rise takes its
// start and delay from the veil's fade.
const RISE_PX = 24;
const RISE_MS = 1390;
const riseEase = cubicBezier(0.22, 1, 0.36, 1);

/** A CSS cubic-bezier() timing function. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (t: number, a: number, b: number) =>
    3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid, x1, x2) < x) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2, y1, y2);
  };
}

export function Carousel() {
  // One "set" needs to be wider than the widest viewport (~2560px).
  // 12 cards × (~420px + 16px gap) ≈ 5200px per track — covers ultra-wide.
  const set = [...cards, ...cards];
  const containerRef = useRef<HTMLDivElement>(null);
  const trackARef = useRef<HTMLDivElement>(null);
  const trackBRef = useRef<HTMLDivElement>(null);
  const veilFadeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trackA = trackARef.current;
    const trackB = trackBRef.current;
    const container = containerRef.current;
    if (!trackA || !trackB || !container) return;

    let xA = 0;
    let xB = 0;
    let last = performance.now();
    // Two independent reasons to stand still. Kept apart so that moving the
    // mouse off the strip never restarts it for a reduced-motion visitor.
    let hovered = false;
    let reducedMotion = false;
    // Whether an enter event can be trusted as a real hover. See onHidden.
    let hoverTrusted = true;
    let raf = 0;

    // The rise starts with the veil's fade, which CSS started at the first
    // paint; riseFrom is that moment on the frame clock. If the page hydrates
    // after it, the strip is already showing, so it stays put rather than
    // jump down. Without the fade (reduced motion, or long since played)
    // there is no rise.
    let riseFrom: number | null = null;
    let rising = false;
    const fade = veilFadeRef.current?.getAnimations()[0];
    fade?.ready
      .then(() => {
        if (fade.startTime === null) return;
        riseFrom =
          Number(fade.startTime) + Number(fade.effect?.getTiming().delay ?? 0);
      })
      .catch(() => {});

    const tick = (now: number) => {
      if (riseFrom !== null) {
        if (!rising && now > riseFrom) {
          riseFrom = null;
        } else {
          rising = true;
          const p = (now - riseFrom) / RISE_MS;
          if (p >= 1) {
            container.style.transform = "";
            riseFrom = null;
          } else {
            container.style.transform = `translate3d(0, ${RISE_PX * (1 - riseEase(p))}px, 0)`;
          }
        }
      }

      const w = trackA.offsetWidth;
      if (w === 0) {
        last = now;
        raf = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      if (!hovered && !reducedMotion) {
        const dx = SPEED_PX_PER_SEC * dt;
        xA -= dx;
        xB -= dx;

        // When a track is fully off-screen left, teleport it to the right of
        // the other track. The visible region is always covered by the track
        // that is NOT being teleported, so the snap is never seen.
        if (xA + w <= 0) xA = xB + 2 * w;
        if (xB + 2 * w <= 0) xB = xA;

        trackA.style.transform = `translate3d(${xA}px, 0, 0)`;
        trackB.style.transform = `translate3d(${xB}px, 0, 0)`;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    const onEnter = () => {
      if (hoverTrusted) hovered = true;
    };
    // A real pointer always moves; this also catches the first real move
    // after an untrusted enter, so a visitor who is genuinely over the strip
    // still pauses it.
    const onMove = () => {
      hoverTrusted = true;
      hovered = true;
    };
    const onLeave = () => {
      hovered = false;
      last = performance.now();
    };
    // Safari restores a stale hover when a tab comes back into view (or the
    // page returns from the back/forward cache): it fires mouseenter for
    // wherever the mouse was before, with no movement, even if the mouse is
    // now elsewhere. Without this the strip froze after switching tabs,
    // until the mouse happened to pass over it again.
    const onHidden = () => {
      hovered = false;
      hoverTrusted = false;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onHidden();
      else last = performance.now();
    };
    container.addEventListener("mouseenter", onEnter);
    container.addEventListener("mousemove", onMove);
    container.addEventListener("mouseleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onHidden);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      reducedMotion = mq.matches;
    };
    updateMotion();
    mq.addEventListener("change", updateMotion);

    return () => {
      cancelAnimationFrame(raf);
      container.removeEventListener("mouseenter", onEnter);
      container.removeEventListener("mousemove", onMove);
      container.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onHidden);
      mq.removeEventListener("change", updateMotion);
    };
  }, []);

  return (
    <div className="relative">
      {/* On its own layer for good (will-change), so the rise's end is just a
          new position, not a layer taken away. */}
      <div
        ref={containerRef}
        className="w-full overflow-hidden will-change-transform"
      >
        <div className="flex w-max">
          <div
            ref={trackARef}
            className="flex gap-4 pr-4"
            style={{ willChange: "transform" }}
          >
            {set.map((card, i) => (
              <CarouselCard key={`a-${i}`} card={card} />
            ))}
          </div>
          <div
            ref={trackBRef}
            className="flex gap-4 pr-4"
            style={{ willChange: "transform" }}
            aria-hidden
          >
            {set.map((card, i) => (
              <CarouselCard key={`b-${i}`} card={card} />
            ))}
          </div>
        </div>
      </div>
      {/* The entrance's veil over the strip (HeroEntrance.css). */}
      <div className="hero-veil" aria-hidden>
        <div className="hero-veil-blur" />
        <div ref={veilFadeRef} className="hero-veil-fade" />
      </div>
    </div>
  );
}
