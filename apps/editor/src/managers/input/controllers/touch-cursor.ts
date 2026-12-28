/** Hold-to-draw remote-trackpad cursor state machine for single-finger mobile drawing. */

export const TOUCH_CURSOR_HOLD_DELAY_MS = 160;
const TOUCH_CURSOR_RING_DELAY_MS = 35;
const TOUCH_CURSOR_TAP_MAX_MS = 220;
const TOUCH_CURSOR_MOVE_SLOP_PX = 7;

export enum TouchCursorPhase {
  Idle = "idle",
  Pending = "pending",
  Hover = "hover",
  Drawing = "drawing",
}

export interface TouchCursorPoint {
  x: number;
  y: number;
}

export interface TouchCursorViewport {
  width: number;
  height: number;
}

export interface TouchCursorCallbacks {
  onHover(position: TouchCursorPoint): void;
  onArmingChange(): void;
  onBeginDraw(position: TouchCursorPoint): void;
  onDrawMove(position: TouchCursorPoint): void;
  onEndDraw(position: TouchCursorPoint): void;
  onCancelDraw(preserveStroke: boolean): void;
  onTap(position: TouchCursorPoint): void;
}

export interface TouchCursorTimers {
  setTimeout(callback: () => void, delayMs: number): number;
  clearTimeout(handle: number): void;
}

const DEFAULT_TIMERS: TouchCursorTimers = {
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs) as unknown as number,
  clearTimeout: (handle) => globalThis.clearTimeout(handle),
};

function clampToViewport(point: TouchCursorPoint, viewport: TouchCursorViewport): TouchCursorPoint {
  const maxX = Math.max(0, viewport.width - 1);
  const maxY = Math.max(0, viewport.height - 1);
  return {
    x: Math.max(0, Math.min(maxX, point.x)),
    y: Math.max(0, Math.min(maxY, point.y)),
  };
}

/**
 * Separates cursor steering from pen-down ink without adding floating canvas buttons:
 * - Immediate slide: moves the virtual cursor (hover preview only)
 * - Quick tap: single click at cursor position
 * - Brief stationary hold (~160ms) then slide: holds primary button to draw/drag until lift
 */
export class TouchCursorController {
  private phase = TouchCursorPhase.Idle;
  private position: TouchCursorPoint | null = null;
  private pointerId: number | null = null;
  private downTime = 0;
  private downClient: TouchCursorPoint | null = null;
  private lastClient: TouchCursorPoint | null = null;
  private totalMovePx = 0;
  private holdTimer: number | null = null;

  constructor(
    private readonly callbacks: TouchCursorCallbacks,
    private readonly timers: TouchCursorTimers = DEFAULT_TIMERS,
  ) {}

  getPosition(): TouchCursorPoint | null {
    return this.position ? { ...this.position } : null;
  }

  getPhase(): TouchCursorPhase {
    return this.phase;
  }

  isDrawing(): boolean {
    return this.phase === TouchCursorPhase.Drawing;
  }

  isPending(): boolean {
    return this.phase === TouchCursorPhase.Pending;
  }

  owns(pointerId: number): boolean {
    return this.pointerId !== null && this.pointerId === pointerId;
  }

  /** Normalized 0..1 hold-charge ring progress while stationary before pen-down engages. */
  getArmProgress(now: number): number {
    if (this.phase !== TouchCursorPhase.Pending) return 0;
    const elapsed = now - this.downTime;
    if (elapsed < TOUCH_CURSOR_RING_DELAY_MS) return 0;
    return Math.min(
      1,
      (elapsed - TOUCH_CURSOR_RING_DELAY_MS) /
        (TOUCH_CURSOR_HOLD_DELAY_MS - TOUCH_CURSOR_RING_DELAY_MS),
    );
  }

  ensurePosition(viewport: TouchCursorViewport): TouchCursorPoint {
    if (!this.position) {
      this.position = clampToViewport(
        { x: Math.floor(viewport.width / 2), y: Math.floor(viewport.height / 2) },
        viewport,
      );
    } else {
      this.position = clampToViewport(this.position, viewport);
    }
    return { ...this.position };
  }

  begin(
    pointerId: number,
    client: TouchCursorPoint,
    now: number,
    viewport: TouchCursorViewport,
  ): TouchCursorPoint {
    this.clearHoldTimer();
    const pos = this.ensurePosition(viewport);
    this.pointerId = pointerId;
    this.phase = TouchCursorPhase.Pending;
    this.downTime = now;
    this.downClient = { x: client.x, y: client.y };
    this.lastClient = { x: client.x, y: client.y };
    this.totalMovePx = 0;
    this.holdTimer = this.timers.setTimeout(() => {
      this.holdTimer = null;
      if (
        this.pointerId !== pointerId ||
        this.phase !== TouchCursorPhase.Pending ||
        this.totalMovePx > TOUCH_CURSOR_MOVE_SLOP_PX ||
        !this.position
      )
        return;
      this.phase = TouchCursorPhase.Drawing;
      this.callbacks.onBeginDraw({ ...this.position });
    }, TOUCH_CURSOR_HOLD_DELAY_MS);
    this.callbacks.onArmingChange();
    return pos;
  }

  move(
    pointerId: number,
    client: TouchCursorPoint,
    viewport: TouchCursorViewport,
    screenPerClient: TouchCursorPoint,
    speed = 1,
  ): TouchCursorPoint | null {
    if (!this.owns(pointerId) || !this.lastClient) return null;
    const dxClient = client.x - this.lastClient.x;
    const dyClient = client.y - this.lastClient.y;
    this.lastClient = { x: client.x, y: client.y };
    this.totalMovePx += Math.hypot(dxClient, dyClient);

    const current = this.ensurePosition(viewport);
    if (this.phase === TouchCursorPhase.Pending) {
      if (this.totalMovePx <= TOUCH_CURSOR_MOVE_SLOP_PX) return { ...current };
      this.clearHoldTimer();
      this.phase = TouchCursorPhase.Hover;
      const origin = this.downClient ?? client;
      const next = clampToViewport(
        {
          x: current.x + (client.x - origin.x) * screenPerClient.x * speed,
          y: current.y + (client.y - origin.y) * screenPerClient.y * speed,
        },
        viewport,
      );
      this.position = next;
      this.callbacks.onHover({ ...next });
      return { ...next };
    }
    const next = clampToViewport(
      {
        x: current.x + dxClient * screenPerClient.x * speed,
        y: current.y + dyClient * screenPerClient.y * speed,
      },
      viewport,
    );
    this.position = next;

    if (this.phase === TouchCursorPhase.Hover) {
      this.callbacks.onHover({ ...next });
      return { ...next };
    }
    if (this.phase === TouchCursorPhase.Drawing) {
      this.callbacks.onDrawMove({ ...next });
      return { ...next };
    }
    return { ...next };
  }

  end(pointerId: number, now: number): boolean {
    if (!this.owns(pointerId)) return false;
    this.clearHoldTimer();
    const pos = this.position ? { ...this.position } : null;
    const phase = this.phase;
    const moved = this.totalMovePx;
    const elapsed = now - this.downTime;
    this.phase = TouchCursorPhase.Idle;
    this.pointerId = null;
    this.downClient = null;
    this.lastClient = null;
    this.totalMovePx = 0;

    if (!pos) return true;
    if (phase === TouchCursorPhase.Drawing) {
      this.callbacks.onEndDraw(pos);
    } else if (
      phase === TouchCursorPhase.Pending &&
      moved <= TOUCH_CURSOR_MOVE_SLOP_PX &&
      elapsed <= TOUCH_CURSOR_TAP_MAX_MS
    ) {
      this.callbacks.onTap(pos);
    } else {
      this.callbacks.onArmingChange();
    }
    return true;
  }

  /** Interrupt active contact (e.g. multi-touch pinch/undo) while keeping cursor parked on screen. */
  cancel(preserveStroke = false) {
    this.clearHoldTimer();
    const wasDrawing = this.phase === TouchCursorPhase.Drawing;
    const hadContact = this.pointerId !== null;
    this.phase = TouchCursorPhase.Idle;
    this.pointerId = null;
    this.downClient = null;
    this.lastClient = null;
    this.totalMovePx = 0;
    if (wasDrawing) this.callbacks.onCancelDraw(preserveStroke);
    else if (hadContact) this.callbacks.onArmingChange();
  }

  /** Hide virtual cursor completely when leaving cursor mode or switching to mouse/pen. */
  hide() {
    this.cancel(false);
    this.position = null;
  }

  private clearHoldTimer() {
    if (this.holdTimer === null) return;
    this.timers.clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }
}
