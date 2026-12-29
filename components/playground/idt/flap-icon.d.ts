// Types for flap-icon.js, the IDT app icon ported from its film.

/** A flap on its way down: its two ends' angles (180 up, 0 landed), the digit it covers, and the wheel's turn. */
export interface Flap {
  A: number;
  B: number;
  old: number;
  turn: number;
}

/** One side of the score: the digit showing (or arriving, while a flap falls). */
export interface Side {
  n: number;
  f: Flap | null;
}

export interface Score {
  you: Side;
  app: Side;
}

export interface FlapIcon {
  /** Paints the icon, `size` px across, at (x, y). Digits run 0 to 4. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, score: Score): void;
  /** The angles of a falling flap: 0 let go, 1 landed, and it has settled by 1.8. */
  fall(tau: number): { A: number; B: number };
  /** Smoothstep, clamped. */
  ss(t: number): number;
  destroy(): void;
}

/** Rejects when there is no WebGL. */
export function createFlapIcon(options: {
  /** Awaited between the steps of loading. */
  pause: () => Promise<void>;
  /** The GPU context was lost (not on destroy()). */
  onLost?: () => void;
}): Promise<FlapIcon>;
