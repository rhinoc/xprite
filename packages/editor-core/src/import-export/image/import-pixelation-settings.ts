import type { PixelBuffer } from "$/base/primitives";
import {
  CellColorPicker,
  OutlinePrepass,
  PixelationMethod,
  defaultPixelationSettings,
  type PixelGridAnalysis,
  type PixelationSettings,
} from "@xprite/pixelate";

/** Initial processing rules shared by still-image and animation imports. */
export function defaultImportPixelationSettings(
  image: Pick<PixelBuffer, "width" | "height">,
  grid?: PixelGridAnalysis,
  colorPicker = CellColorPicker.MostCommon,
): PixelationSettings {
  const photo = grid?.reliable === false;
  const base = defaultPixelationSettings(image, grid);
  return {
    ...base,
    kuwahara: photo,
    outlineStrength: photo ? 50 : 0,
    prepass: OutlinePrepass.None,
    method: photo ? PixelationMethod.Crisp : base.method,
    colorPicker: photo ? CellColorPicker.Contrast : colorPicker,
    reduceColors: photo,
    blockPicker: !photo,
  };
}
