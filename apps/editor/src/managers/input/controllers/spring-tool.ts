const SPRING_TOOL_HOLD_DELAY_MS = 220;
const SPRING_TOOL_MOVE_TOLERANCE = 10;

export interface SpringToolPoint {
  x: number;
  y: number;
}

export interface SpringToolControllerOptions<T extends string> {
  holdDelayMs?: number;
  moveTolerance?: number;
  onActivate: (tool: T) => void;
  onRelease: (restoreTool: T) => void;
}

/**
 * Touch spring-loaded tool state machine:
 * - Short tap (< holdDelayMs) leaves normal permanent tool selection untouched.
 * - Dragging past moveTolerance before activation cancels so rail scrolling works.
 * - Holding stationary past holdDelayMs activates a temporary tool until release.
 */
export class SpringToolController<T extends string> {
  private readonly holdDelayMs: number;
  private readonly moveTolerance: number;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pointerId: number | null = null;
  private origin: SpringToolPoint | null = null;
  private temporaryTool: T | null = null;
  private restoreTool: T | null = null;
  private active = false;

  constructor(private readonly options: SpringToolControllerOptions<T>) {
    this.holdDelayMs = options.holdDelayMs ?? SPRING_TOOL_HOLD_DELAY_MS;
    this.moveTolerance = options.moveTolerance ?? SPRING_TOOL_MOVE_TOLERANCE;
  }

  get activeTool(): T | null {
    return this.active ? this.temporaryTool : null;
  }

  begin(pointerId: number, point: SpringToolPoint, temporaryTool: T, restoreTool: T): boolean {
    if (temporaryTool === restoreTool) return false;
    this.cancel();
    this.pointerId = pointerId;
    this.origin = { x: point.x, y: point.y };
    this.temporaryTool = temporaryTool;
    this.restoreTool = restoreTool;
    this.active = false;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.pointerId !== pointerId || !this.temporaryTool) return;
      this.active = true;
      this.options.onActivate(this.temporaryTool);
    }, this.holdDelayMs);
    return true;
  }

  move(pointerId: number, point: SpringToolPoint) {
    if (this.pointerId !== pointerId || this.active || !this.origin) return;
    if (Math.hypot(point.x - this.origin.x, point.y - this.origin.y) > this.moveTolerance)
      this.clearState();
  }

  /** Returns true when a spring-loaded hold was active and has now been restored. */
  end(pointerId: number): boolean {
    if (this.pointerId !== pointerId) return false;
    const wasActive = this.active;
    const restore = this.restoreTool;
    this.clearState();
    if (wasActive && restore !== null) {
      this.options.onRelease(restore);
      return true;
    }
    return false;
  }

  cancel() {
    const wasActive = this.active;
    const restore = this.restoreTool;
    this.clearState();
    if (wasActive && restore !== null) this.options.onRelease(restore);
  }

  private clearState() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.pointerId = null;
    this.origin = null;
    this.temporaryTool = null;
    this.restoreTool = null;
    this.active = false;
  }
}
