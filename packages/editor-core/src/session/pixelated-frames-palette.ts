import type { PixelBuffer, Rgba } from "$/base/primitives";
import { extractFramesPalette, MAX_EXTRACTED_PALETTE_COLORS } from "$/color/palette/extract";

export const MAX_PIXELATED_PROJECT_PALETTE_COLORS = MAX_EXTRACTED_PALETTE_COLORS;

/**
 * Build a deterministic document palette spanning all pixelated frames.
 * Keeps every exact color when the union fits within `maxColors` (default 256),
 * and falls back to multi-frame quantization when unique colors exceed the cap.
 */
export function extractPixelatedFramesPalette(
  frames: readonly PixelBuffer[],
  maxColors = MAX_PIXELATED_PROJECT_PALETTE_COLORS,
): Rgba[] {
  return extractFramesPalette(frames, maxColors);
}

/**
 * Resolve the final palette for a pixelated multi-frame project: honor an explicit
 * target palette when color reduction is enabled, otherwise extract across every frame.
 */
export function resolvePixelatedProjectPalette(
  frames: readonly PixelBuffer[],
  options: { reduceColors?: boolean; palette?: readonly Rgba[] | null },
  maxColors = MAX_PIXELATED_PROJECT_PALETTE_COLORS,
): Rgba[] {
  if (options.reduceColors && options.palette?.length)
    return options.palette.map((color) => [...color] as Rgba);
  return extractFramesPalette(frames, maxColors);
}
