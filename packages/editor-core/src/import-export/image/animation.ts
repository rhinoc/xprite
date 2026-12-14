import { UINT8_MAX, UINT16_MAX } from "$/base/numeric-constants";
import type { PixelBuffer } from "$/base/primitives";
import {
  assertDimension,
  assertPixelBuffer,
  assertPixelCount,
  type EditorProject,
} from "$/document";
import { assertAnimationLoopCount } from "$/timeline/animation-loop";
import { MAX_TIMELINE_LAYERS, renderTimelineFrame, type SpriteTimeline } from "$/timeline/timeline";

export const DEFAULT_IMPORTED_FRAME_DURATION_MS = 100;
export const MIN_IMPORTED_FRAME_DURATION_MS = 1;
export const MAX_IMPORTED_FRAME_DURATION_MS = UINT16_MAX;
export const MAX_IMPORTED_ANIMATION_FRAMES = 10_000;
/** Full composed frames are retained by the document, recents, and recovery. */
export const MAX_IMPORTED_ANIMATION_RGBA_BYTES = 128 * 1024 * 1024;
const RGBA_CHANNELS = 4;
const IMPORTED_LAYER_FLAGS = 3;

export interface RasterAnimationFrame {
  readonly pixels: PixelBuffer;
  readonly durationMs: number;
}

export interface RasterAnimation {
  /** Total complete plays; zero means infinite. */
  readonly loopCount?: number;
  readonly width: number;
  readonly height: number;
  readonly frames: readonly RasterAnimationFrame[];
}

export function assertImportedFrameDuration(durationMs: number) {
  if (
    !Number.isSafeInteger(durationMs) ||
    durationMs < MIN_IMPORTED_FRAME_DURATION_MS ||
    durationMs > MAX_IMPORTED_FRAME_DURATION_MS
  )
    throw new RangeError(
      `Imported frame duration must be between ${MIN_IMPORTED_FRAME_DURATION_MS} and ${MAX_IMPORTED_FRAME_DURATION_MS} ms`,
    );
}

/** Call before allocating any composed animation frames, including native decode paths. */
export function assertRasterAnimationCapacity(width: number, height: number, frameCount: number) {
  assertDimension(width, "Animation width");
  assertDimension(height, "Animation height");
  assertPixelCount(width, height, "Animation frame");
  if (!Number.isSafeInteger(frameCount) || frameCount < 1)
    throw new RangeError("An animation must contain at least one frame");
  if (
    frameCount > MAX_IMPORTED_ANIMATION_FRAMES ||
    width * height * RGBA_CHANNELS * frameCount > MAX_IMPORTED_ANIMATION_RGBA_BYTES
  ) {
    throw new RangeError(
      `Animation exceeds the import limit (${MAX_IMPORTED_ANIMATION_FRAMES} frames, ` +
        `${MAX_IMPORTED_ANIMATION_RGBA_BYTES / (1024 * 1024)} MiB of composed RGBA pixels)`,
    );
  }
}

/** Import a fully composed raster animation as editable, independent cels. */
export function rasterAnimationProject(animation: RasterAnimation): EditorProject {
  if (animation.loopCount !== undefined) assertAnimationLoopCount(animation.loopCount);
  assertRasterAnimationCapacity(animation.width, animation.height, animation.frames.length);
  for (const [index, frame] of animation.frames.entries()) {
    assertPixelBuffer(frame.pixels, `Animation frame ${index + 1}`);
    if (frame.pixels.width !== animation.width || frame.pixels.height !== animation.height)
      throw new RangeError(`Animation frame ${index + 1} does not match the canvas dimensions`);
    assertImportedFrameDuration(frame.durationMs);
  }
  return {
    image: animation.frames[0].pixels,
    timeline: {
      ...(animation.loopCount === undefined ? {} : { loopCount: animation.loopCount }),
      colorDepth: 32,
      activeFrame: 0,
      activeLayer: 0,
      layers: [
        {
          id: "imported-animation-layer",
          name: "Layer 1",
          visible: true,
          locked: false,
          opacity: UINT8_MAX,
          flags: IMPORTED_LAYER_FLAGS,
        },
      ],
      frames: animation.frames.map(({ pixels, durationMs }) => ({
        duration: durationMs,
        cels: [{ pixels, x: 0, y: 0, opacity: UINT8_MAX, zIndex: 0 }],
      })),
    },
  };
}

export interface RasterLayerEntry {
  readonly name: string;
  readonly pixels: PixelBuffer;
}

/** Import multiple raster images as stacked layers inside a single RGB sRGB sprite. */
export function rasterLayersProject(entries: readonly RasterLayerEntry[]): EditorProject {
  if (!entries.length) throw new RangeError("At least one image layer is required");
  if (entries.length > MAX_TIMELINE_LAYERS)
    throw new RangeError(`Layer import exceeds the ${MAX_TIMELINE_LAYERS}-layer limit`);
  let width = 0;
  let height = 0;
  for (const [index, entry] of entries.entries()) {
    assertPixelBuffer(entry.pixels, `Image layer ${index + 1}`);
    width = Math.max(width, entry.pixels.width);
    height = Math.max(height, entry.pixels.height);
  }
  assertRasterAnimationCapacity(width, height, entries.length);
  const timeline: SpriteTimeline = {
    colorDepth: 32,
    colorProfile: { type: "srgb" },
    activeFrame: 0,
    activeLayer: entries.length - 1,
    layers: entries.map((entry, index) => ({
      id: `layer-${index + 1}`,
      name: entry.name.trim() || `Layer ${index + 1}`,
      kind: "image",
      visible: true,
      locked: false,
      opacity: UINT8_MAX,
      flags: IMPORTED_LAYER_FLAGS,
    })),
    frames: [
      {
        duration: DEFAULT_IMPORTED_FRAME_DURATION_MS,
        cels: entries.map((entry) => ({
          pixels: entry.pixels,
          x: 0,
          y: 0,
          opacity: UINT8_MAX,
          zIndex: 0,
        })),
      },
    ],
  };
  return {
    image: renderTimelineFrame(timeline, width, height, 0, undefined, false),
    timeline,
  };
}

function centerPixelsOnCanvas(
  pixels: PixelBuffer,
  canvasWidth: number,
  canvasHeight: number,
): PixelBuffer {
  if (pixels.width === canvasWidth && pixels.height === canvasHeight) return pixels;
  const data = new Uint8ClampedArray(canvasWidth * canvasHeight * RGBA_CHANNELS);
  const offsetX = Math.floor((canvasWidth - pixels.width) / 2);
  const offsetY = Math.floor((canvasHeight - pixels.height) / 2);
  for (let row = 0; row < pixels.height; row++) {
    const destRow = row + offsetY;
    if (destRow < 0 || destRow >= canvasHeight) continue;
    const srcStart = row * pixels.width * RGBA_CHANNELS;
    const destStart = (destRow * canvasWidth + offsetX) * RGBA_CHANNELS;
    data.set(pixels.data.subarray(srcStart, srcStart + pixels.width * RGBA_CHANNELS), destStart);
  }
  return { width: canvasWidth, height: canvasHeight, data };
}

/**
 * Import an ordered list of raster images as animation frames inside a single RGB sRGB sprite.
 * Frames matching the maximum canvas size are reused directly; smaller frames are centered.
 */
export function rasterFramesProject(
  frames: readonly RasterAnimationFrame[],
  loopCount?: number,
): EditorProject {
  if (!frames.length) throw new RangeError("An animation must contain at least one frame");
  let width = 0;
  let height = 0;
  for (const [index, frame] of frames.entries()) {
    assertPixelBuffer(frame.pixels, `Animation frame ${index + 1}`);
    assertImportedFrameDuration(frame.durationMs);
    width = Math.max(width, frame.pixels.width);
    height = Math.max(height, frame.pixels.height);
  }
  assertRasterAnimationCapacity(width, height, frames.length);
  const normalized = frames.map((frame) => ({
    pixels: centerPixelsOnCanvas(frame.pixels, width, height),
    durationMs: frame.durationMs,
  }));
  return rasterAnimationProject({
    ...(loopCount === undefined ? {} : { loopCount }),
    width,
    height,
    frames: normalized,
  });
}
