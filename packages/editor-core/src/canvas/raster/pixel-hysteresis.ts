import type { Point } from "$/base/primitives";

/** Half-width of the deadzone around a pixel cell's boundary for stylus input.
 * A cell `[cx, cx + 1)` only switches once continuous input leaves
 * `[cx - eps, cx + 1 + eps)`, suppressing 240Hz Apple Pencil seam jitter
 * without blocking intentional 1px pullbacks. */
export const STYLUS_PIXEL_PERFECT_HYSTERESIS = 0.25;

enum StylusPointerType {
  Pen = "pen",
  Eraser = "eraser",
}

export function isStylusPointerType(pointerType: string | undefined): boolean {
  return pointerType === StylusPointerType.Pen || pointerType === StylusPointerType.Eraser;
}

/** Stateful pixel-boundary hysteresis filter for continuous stylus coordinates. */
export class PixelBoundaryHysteresis {
  private readonly current: Point;
  private readonly threshold: number;

  constructor(initial: Point, threshold = STYLUS_PIXEL_PERFECT_HYSTERESIS) {
    this.current = { x: Math.floor(initial.x), y: Math.floor(initial.y) };
    this.threshold = Math.max(0, Number.isFinite(threshold) ? threshold : 0);
  }

  getPoint(): Point {
    return { ...this.current };
  }

  update(input: Point): Point {
    if (
      Number.isFinite(input.x) &&
      (input.x < this.current.x - this.threshold || input.x >= this.current.x + 1 + this.threshold)
    )
      this.current.x = Math.floor(input.x);
    if (
      Number.isFinite(input.y) &&
      (input.y < this.current.y - this.threshold || input.y >= this.current.y + 1 + this.threshold)
    )
      this.current.y = Math.floor(input.y);
    return { ...this.current };
  }
}
