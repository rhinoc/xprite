import { describe, expect, it } from "vitest";

import type { PixelBuffer } from "$/base/primitives";
import {
  canImportSpriteSheet,
  defaultImportSpriteSheetOptions,
  importSpriteSheet,
  type ImportSpriteSheetOptions,
} from "$/import-export/image/import-sprite-sheet";
import { MAX_TIMELINE_FRAMES } from "$/timeline/timeline";

function makeImage(width: number, height: number): PixelBuffer {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

describe("canImportSpriteSheet", () => {
  it("matches importSpriteSheet acceptance across layouts and edge bounds", () => {
    const image = makeImage(32, 32);
    const base = defaultImportSpriteSheetOptions(image);
    const cases: Array<{ name: string; options: ImportSpriteSheetOptions; expected: boolean }> = [
      {
        name: "default 16x16 grid fits 32x32 image",
        options: base,
        expected: true,
      },
      {
        name: "tile wider than image without partialTiles",
        options: { ...base, width: 48, columns: 0 },
        expected: false,
      },
      {
        name: "tile wider than image with partialTiles",
        options: { ...base, width: 48, columns: 0, partialTiles: true },
        expected: true,
      },
      {
        name: "vertical strip with tile wider than image without partialTiles",
        options: { ...base, layout: "vertical", width: 48, columns: 1 },
        expected: false,
      },
      {
        name: "vertical strip with tile wider than image with partialTiles",
        options: { ...base, layout: "vertical", width: 48, columns: 1, partialTiles: true },
        expected: true,
      },
      {
        name: "horizontal strip with tile taller than image without partialTiles",
        options: { ...base, layout: "horizontal", height: 48, rows: 1 },
        expected: false,
      },
      {
        name: "vertical strip with origin x at image right edge",
        options: { ...base, layout: "vertical", x: 32, columns: 1 },
        expected: false,
      },
      {
        name: "horizontal strip with origin y at image bottom edge",
        options: { ...base, layout: "horizontal", y: 32, rows: 1 },
        expected: false,
      },
      {
        name: "origin offset leaves no room for whole tile",
        options: { ...base, x: 24, width: 16, columns: 0 },
        expected: false,
      },
      {
        name: "origin offset fits partial tile when enabled",
        options: { ...base, x: 24, width: 16, columns: 0, partialTiles: true },
        expected: true,
      },
      {
        name: "zero width from collapsed overlay ruler",
        options: { ...base, width: 0 },
        expected: false,
      },
      {
        name: "zero height from collapsed overlay ruler",
        options: { ...base, height: 0 },
        expected: false,
      },
      {
        name: "negative origin still fitting tiles inside canvas",
        options: { ...base, x: -8, y: -8, width: 16, height: 16 },
        expected: true,
      },
      {
        name: "frame count exceeds MAX_TIMELINE_FRAMES",
        options: {
          ...base,
          width: 1,
          height: 1,
          columns: 1,
          rows: 1,
        },
        expected: 32 * 32 <= MAX_TIMELINE_FRAMES,
      },
    ];

    for (const entry of cases) {
      expect(canImportSpriteSheet(image, entry.options), entry.name).toBe(entry.expected);
      if (entry.expected) {
        expect(() => importSpriteSheet(image, entry.options), entry.name).not.toThrow();
      } else {
        expect(() => importSpriteSheet(image, entry.options), entry.name).toThrow();
      }
    }
  });

  it("rejects imports exceeding MAX_TIMELINE_FRAMES", () => {
    const image = makeImage(MAX_TIMELINE_FRAMES + 1, 1);
    const options: ImportSpriteSheetOptions = {
      ...defaultImportSpriteSheetOptions(image),
      layout: "horizontal",
      width: 1,
      height: 1,
      columns: MAX_TIMELINE_FRAMES + 1,
      rows: 1,
    };
    expect(canImportSpriteSheet(image, options)).toBe(false);
    expect(() => importSpriteSheet(image, options)).toThrow();
  });
});
