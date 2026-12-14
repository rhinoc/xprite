import type { PixelBuffer } from "@xprite/editor-core/base";
import {
  PaletteColorMode,
  PixelationMethod,
  type PaletteSnapOptions,
  type PixelateOptions,
  type PixelGridAnalysis,
  type PixelationSettings,
  type PixelationSize,
} from "@xprite/pixelate";

export const AI_PIXELATION_MIN_SIDE = 16;
export const AI_PIXELATION_MAX_SIDE = 128;
export const AI_PIXELATION_DEFAULT_SIDE = 64;
export const AI_PIXELATION_DEFAULT_SEED = 42;
const AI_MIN_SHORT_SIDE = 12;

export type AiPostprocessSettings = Pick<
  PixelationSettings,
  "reduceColors" | "maxColors" | "paletteColorMode" | "palette" | "dither" | "removeNoise"
>;

/** Canonical pixelation output dimensions: the active reliable grid, else the plain target size. */
export function effectivePixelationSize(
  settings: Pick<PixelationSettings, "targetWidth" | "targetHeight">,
  grid?: Pick<PixelGridAnalysis, "reliable" | "width" | "height"> | null,
): PixelationSize {
  return grid?.reliable
    ? { width: grid.width, height: grid.height }
    : { width: settings.targetWidth, height: settings.targetHeight };
}

/**
 * Clamp a requested output size to the exact aspect-ratio grid supported by XPixel-Flow-Tiny
 * (`longSide` in `[16, 128]`, short edge `>= 12`).
 */
export function clampAiPixelationSize(
  source: PixelationSize,
  width: number,
  height: number,
): PixelationSize & { longSide: number } {
  const rawLong = Math.max(width, height);
  const longSide = Math.max(
    AI_PIXELATION_MIN_SIDE,
    Math.min(
      AI_PIXELATION_MAX_SIDE,
      Number.isFinite(rawLong) && rawLong > 0 ? Math.round(rawLong) : AI_PIXELATION_DEFAULT_SIDE,
    ),
  );
  if (source.width >= source.height) {
    return {
      width: longSide,
      height: Math.max(
        AI_MIN_SHORT_SIDE,
        Math.round((longSide * source.height) / Math.max(1, source.width)),
      ),
      longSide,
    };
  }
  return {
    width: Math.max(
      AI_MIN_SHORT_SIDE,
      Math.round((longSide * source.width) / Math.max(1, source.height)),
    ),
    height: longSide,
    longSide,
  };
}

/** Deterministic seed progression for the Re-roll control. */
export function nextAiPixelationSeed(current: number): number {
  return (current * 7 + 13) % 997 || AI_PIXELATION_DEFAULT_SEED;
}

/**
 * Build `@xprite/pixelate` options for post-processing local AI pixel art (color limiting,
 * dithering, and noise cleanup) without resampling the neural pixel grid.
 */
export function buildAiPostprocessOptions(
  pixels: Pick<PixelBuffer, "width" | "height">,
  settings: AiPostprocessSettings,
): PixelateOptions | null {
  if (!settings.reduceColors && !settings.removeNoise) return null;
  const paletteSnap: PaletteSnapOptions | undefined = settings.reduceColors
    ? {
        ...(settings.palette
          ? { palette: settings.palette }
          : settings.paletteColorMode === PaletteColorMode.Adaptive
            ? { adaptive: true }
            : { colors: settings.maxColors }),
        dither: settings.dither,
      }
    : undefined;
  return {
    targetWidth: pixels.width,
    targetHeight: pixels.height,
    method: PixelationMethod.Nearest,
    paletteSnap,
    removeNoise: settings.removeNoise,
    preserveDimensions: false,
  };
}
