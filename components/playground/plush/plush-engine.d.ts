// Types for plush-engine.js, the Camerall plush study ported to draw into one canvas.

export interface PlushEngineOptions {
  /** Which crew member: its key in the study's CREW list. */
  crew?: string;
  /** 1: the portraits' seamless white, 3: black. */
  backdrop?: 1 | 3;
  /** Share of the canvas the 14×14 avatar grid spans, centred (the studio portraits use 32/44). */
  frame?: number;
  /** How high the plush starts above its rest, in the study's units (0: at rest). */
  drop?: number;
  /** The GPU device was lost (not on destroy()). */
  onLost?: (info: { reason?: string; message: string }) => void;
}

export interface PlushEngine {
  /** Run the simulation and draw, once a frame, until stop(). */
  start(): void;
  stop(): void;
  /** The canvas's CSS size; the drawing buffer follows on the next frame. */
  setSize(width: number, height: number): void;
  setBackdrop(mode: 1 | 3): void;
  /** Look at a point in client pixels, anywhere on the page. */
  look(clientX: number, clientY: number): void;
  lookAway(): void;
  /** Resolves once the first frame is drawn. */
  readonly firstFrame: Promise<void>;
  destroy(): void;
}

/** Rejects when there is no WebGPU adapter or device. */
export function createPlushEngine(canvas: HTMLCanvasElement, options?: PlushEngineOptions): Promise<PlushEngine>;
