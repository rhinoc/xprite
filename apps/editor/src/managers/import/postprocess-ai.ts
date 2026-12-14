import type { PixelBuffer } from "@xprite/editor-core/base";
import {
  PaletteColorMode,
  PixelationMethod,
  pixelateImage,
  type PixelationSettings,
} from "@xprite/pixelate";

export type AiPostprocessSettings = Pick<
  PixelationSettings,
  "reduceColors" | "maxColors" | "paletteColorMode" | "palette" | "dither" | "removeNoise"
>;

/**
 * Manager façade: apply optional palette limiting, dithering, and noise cleanup on top of
 * local AI pixelation without re-running the neural network or resampling the pixel grid.
 */
export function postprocessAiPixels(
  pixels: PixelBuffer,
  settings: AiPostprocessSettings,
): PixelBuffer {
  if (!settings.reduceColors && !settings.removeNoise) return pixels;
  const paletteSnap = settings.reduceColors
    ? {
        ...(settings.palette
          ? { palette: settings.palette }
          : settings.paletteColorMode === PaletteColorMode.Adaptive
            ? { adaptive: true }
            : { colors: settings.maxColors }),
        dither: settings.dither,
      }
    : undefined;
  return pixelateImage(pixels, {
    targetWidth: pixels.width,
    targetHeight: pixels.height,
    method: PixelationMethod.Nearest,
    paletteSnap,
    removeNoise: settings.removeNoise,
    preserveDimensions: false,
  });
}
