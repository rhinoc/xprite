const PLAYBACK_RAF_THRESHOLD_MS = 24;
const PLAYBACK_WAKE_LEAD_MS = 10;

export interface DemandPlaybackOptions {
  nextFrameDelay(): number | null;
  advance(elapsedMs: number): void;
  isPlaying?(): boolean;
  /** Flush un-credited foreground elapsed time on cleanup while still playing. */
  flushOnRestart?: boolean;
}

/** Demand-scheduled animation loop: sleeps with setTimeout for long frame delays,
 * paints via rAF when due, pauses on hidden tabs, and preserves un-credited foreground time. */
export function startPlaybackLoop(options: DemandPlaybackOptions): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  let frame = 0;
  let timer: ReturnType<typeof window.setTimeout> | null = null;
  let previous: number | null = null;
  const playing = () => options.isPlaying?.() ?? true;
  const clearScheduled = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  const flushElapsed = () => {
    if (previous === null || !playing()) {
      previous = null;
      return;
    }
    const elapsed = Math.max(0, performance.now() - previous);
    previous = null;
    if (elapsed > 0) options.advance(elapsed);
  };
  const scheduleNext = () => {
    if (document.hidden || frame || timer !== null || !playing()) return;
    const delay = options.nextFrameDelay();
    if (delay === null) {
      options.advance(0);
      return;
    }
    if (delay > PLAYBACK_RAF_THRESHOLD_MS) {
      timer = window.setTimeout(
        () => {
          timer = null;
          if (!document.hidden && !frame && playing()) frame = requestAnimationFrame(tick);
        },
        Math.max(1, Math.floor(delay - PLAYBACK_WAKE_LEAD_MS)),
      );
    } else {
      frame = requestAnimationFrame(tick);
    }
  };
  const tick = (now: number) => {
    frame = 0;
    if (document.hidden || !playing()) {
      previous = null;
      return;
    }
    if (previous !== null) options.advance(Math.max(0, now - previous));
    previous = now;
    scheduleNext();
  };
  const start = () => {
    if (frame || timer !== null || document.hidden || !playing()) return;
    previous = performance.now();
    scheduleNext();
  };
  const visibility = () => {
    if (document.hidden) {
      clearScheduled();
      flushElapsed();
    } else {
      start();
    }
  };
  document.addEventListener("visibilitychange", visibility);
  start();
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    clearScheduled();
    if (options.flushOnRestart && !document.hidden) flushElapsed();
  };
}
