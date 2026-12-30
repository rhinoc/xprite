const FRAME_SIZE = 7;
/** Exact 10-pixel Xprite mark ordered as a continuous stroke: '/' then '\' then tail. */
const STROKE_PIXELS: readonly (readonly [number, number])[] = [
  [1, 3],
  [2, 2],
  [3, 1],
  [1, 1],
  [3, 3],
  [5, 3],
  [5, 4],
  [4, 5],
  [3, 5],
  [3, 6],
];
const PIXEL_COUNT = STROKE_PIXELS.length;
const REDUCED_MOTION_FRAME = PIXEL_COUNT - 1;
const PIXEL_COLOR = "#ffffff";

/** Exact 60Hz/120Hz harmonic durations in 60Hz vsync ticks (4, 16, 4, 8 -> 96 ticks = 1600ms). */
const VSYNC_60HZ_MS = 1000 / 60;
const HALF_VSYNC_MS = VSYNC_60HZ_MS / 2;
const STEP_VSYNCS = 4;
const HOLD_FULL_VSYNCS = 16;
const BREATH_GAP_VSYNCS = 8;

const FRAME_VSYNCS: readonly number[] = [
  // F00..F08: draw pixels 1..9
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  // F09: full 10-pixel mark hold
  HOLD_FULL_VSYNCS,
  // F10..F18: forward erase head -> tail
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  STEP_VSYNCS,
  // F19: brief breath before next loop
  BREATH_GAP_VSYNCS,
];

const FRAME_END_VSYNCS: number[] = [];
let LOOP_VSYNCS = 0;
for (const ticks of FRAME_VSYNCS) {
  LOOP_VSYNCS += ticks;
  FRAME_END_VSYNCS.push(LOOP_VSYNCS);
}
const LOOP_DURATION_MS = LOOP_VSYNCS * VSYNC_60HZ_MS;

export function startupAnimationFrame(elapsedMs: number): number {
  const normalizedMs = ((elapsedMs % LOOP_DURATION_MS) + LOOP_DURATION_MS) % LOOP_DURATION_MS;
  const tick = (normalizedMs * 60) / 1000;
  for (let index = 0; index < FRAME_END_VSYNCS.length; index++) {
    if (tick < FRAME_END_VSYNCS[index]) return index;
  }
  return FRAME_END_VSYNCS.length - 1;
}

function drawPixelsForFrame(context: CanvasRenderingContext2D, frame: number): void {
  context.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
  let start = 0;
  let end = 0;
  if (frame < PIXEL_COUNT) {
    start = 0;
    end = frame + 1;
  } else if (frame < PIXEL_COUNT * 2 - 1) {
    start = frame - (PIXEL_COUNT - 1);
    end = PIXEL_COUNT;
  } else {
    return;
  }
  context.fillStyle = PIXEL_COLOR;
  for (let index = start; index < end; index++) {
    const [x, y] = STROKE_PIXELS[index];
    context.fillRect(x, y, 1, 1);
  }
}

export function startStartupAnimation(canvas: HTMLCanvasElement, startedAt?: number): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frameRequest = 0;
  let previousFrame = -1;
  let stopped = false;
  let origin = startedAt;
  let observer: MutationObserver | undefined;

  const drawFrame = (timestamp: number) => {
    if (stopped) return;
    if (origin === undefined) origin = timestamp;

    const elapsed = Math.max(0, timestamp - origin + HALF_VSYNC_MS);
    const frame = reducedMotion.matches ? REDUCED_MOTION_FRAME : startupAnimationFrame(elapsed);

    if (frame !== previousFrame) {
      drawPixelsForFrame(context, frame);
      previousFrame = frame;
    }

    if (!reducedMotion.matches) frameRequest = requestAnimationFrame(drawFrame);
  };

  const onMotionPreferenceChange = () => {
    cancelAnimationFrame(frameRequest);
    previousFrame = -1;
    frameRequest = requestAnimationFrame(drawFrame);
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frameRequest);
    reducedMotion.removeEventListener("change", onMotionPreferenceChange);
    observer?.disconnect();
  };

  reducedMotion.addEventListener("change", onMotionPreferenceChange);
  observer = new MutationObserver(() => {
    if (!canvas.isConnected) stop();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  if (origin !== undefined) {
    drawFrame(performance.now());
  } else {
    const initialFrame = reducedMotion.matches ? REDUCED_MOTION_FRAME : 0;
    drawPixelsForFrame(context, initialFrame);
    previousFrame = initialFrame;
    if (!reducedMotion.matches) frameRequest = requestAnimationFrame(drawFrame);
  }

  return stop;
}
