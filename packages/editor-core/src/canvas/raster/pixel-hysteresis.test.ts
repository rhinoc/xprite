import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  PixelBoundaryHysteresis,
  STYLUS_PIXEL_PERFECT_HYSTERESIS,
  isStylusPointerType,
} from "$/canvas/raster/pixel-hysteresis";
import { BrushDynamicInput, PaintInk } from "$/drawing/tool-settings";
import { RasterEditor } from "$/editor/RasterEditor";
import { TilemapDisplayMode } from "$/tilemap/types";

const RED = [255, 0, 0, 255] as const;

function blankImage(width: number, height: number) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

function pixelAt(editor: RasterEditor, x: number, y: number): number[] {
  const composite = editor.canvas.composite();
  const offset = (y * composite.width + x) * 4;
  return Array.from(composite.data.slice(offset, offset + 4));
}

function isOpaque(data: Uint8ClampedArray, width: number, height: number, x: number, y: number) {
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  return data[(y * width + x) * 4 + 3] > 0;
}

/** Count painted pixels that form a redundant 90-degree elbow (two orthogonal
 * neighbors both painted). */
function countLCorners(editor: RasterEditor): number {
  const { data, width, height } = editor.canvas.composite();
  let corners = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isOpaque(data, width, height, x, y)) continue;
      const up = isOpaque(data, width, height, x, y - 1);
      const down = isOpaque(data, width, height, x, y + 1);
      const left = isOpaque(data, width, height, x - 1, y);
      const right = isOpaque(data, width, height, x + 1, y);
      if ((up && left) || (up && right) || (down && left) || (down && right)) corners++;
    }
  }
  return corners;
}

function paintedCount(editor: RasterEditor): number {
  const { data } = editor.canvas.composite();
  let count = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count++;
  return count;
}

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function runStylusStroke(
  samples: readonly { x: number; y: number; timeStamp: number }[],
  options: {
    width?: number;
    height?: number;
    pixelPerfect: boolean;
    pointerType?: string;
    slowTracking?: boolean;
    slowTrackingAmount?: number;
  },
): RasterEditor {
  const editor = new RasterEditor(blankImage(options.width ?? 64, options.height ?? 64));
  editor.drawing.settings.setSettings({
    tool: "pencil",
    pixelPerfect: options.pixelPerfect,
    foreground: [...RED],
    ink: PaintInk.Simple,
    brush: { shape: "square", size: 1, angle: 0 },
    ...(options.slowTracking
      ? {
          dynamics: {
            size: BrushDynamicInput.Off,
            angle: BrushDynamicInput.Off,
            color: BrushDynamicInput.Off,
            minSize: 1,
            minAngle: 0,
            ditherMatrix: "none",
            colorOrder: "fg-to-bg",
            slowTracking: true,
            slowTrackingAmount: options.slowTrackingAmount ?? 4,
          },
        }
      : {}),
  });
  const [first, ...rest] = samples;
  const pointerType = options.pointerType;
  editor.pointerDown({ ...first, pointerType, pressure: 0.7 });
  for (const sample of rest) editor.pointerMove({ ...sample, pointerType, pressure: 0.7 });
  editor.pointerUp({ ...samples[samples.length - 1], pointerType, pressure: 0 });
  return editor;
}

describe("pixel-hysteresis", () => {
  it("identifies stylus pointer types only", () => {
    assert.equal(STYLUS_PIXEL_PERFECT_HYSTERESIS, 0.25);
    assert.equal(isStylusPointerType("pen"), true);
    assert.equal(isStylusPointerType("eraser"), true);
    assert.equal(isStylusPointerType("mouse"), false);
    assert.equal(isStylusPointerType("touch"), false);
    assert.equal(isStylusPointerType(undefined), false);
  });

  it("holds pixel cell within [cx - eps, cx + 1 + eps) and switches once crossed", () => {
    const filter = new PixelBoundaryHysteresis({ x: 5.5, y: 5.5 });
    assert.deepEqual(filter.getPoint(), { x: 5, y: 5 });

    // Seam jitter around x = 6.0 and x = 5.0 stays inside cell 5.
    assert.deepEqual(filter.update({ x: 6.24, y: 4.75 }), { x: 5, y: 5 });
    assert.deepEqual(filter.update({ x: 4.75, y: 6.249 }), { x: 5, y: 5 });
    assert.deepEqual(filter.update({ x: 6.0, y: 5.0 }), { x: 5, y: 5 });

    // Crossing >= cx + 1 + eps switches to cell 6; returning within eps holds cell 6.
    assert.deepEqual(filter.update({ x: 6.25, y: 5.5 }), { x: 6, y: 5 });
    assert.deepEqual(filter.update({ x: 5.75, y: 5.5 }), { x: 6, y: 5 });
    assert.deepEqual(filter.update({ x: 5.95, y: 5.5 }), { x: 6, y: 5 });

    // Intentional pullback past cx - eps switches cleanly back to cell 5.
    assert.deepEqual(filter.update({ x: 5.74, y: 5.5 }), { x: 5, y: 5 });

    // Negative coordinates respect the same asymmetric [cx - eps, cx + 1 + eps) interval.
    const negative = new PixelBoundaryHysteresis({ x: -0.2, y: -0.8 });
    assert.deepEqual(negative.getPoint(), { x: -1, y: -1 });
    assert.deepEqual(negative.update({ x: 0.24, y: -1.25 }), { x: -1, y: -1 });
    assert.deepEqual(negative.update({ x: 0.25, y: -1.26 }), { x: 0, y: -2 });
  });

  it("eliminates L-corners on 240Hz stylus arcs and 45-degree diagonals under sub-pixel jitter", () => {
    const dt = 1000 / 240;
    const sampleCount = 288; // 1.2s at 240Hz

    for (const jitterAmplitude of [0.1, 0.2, 0.3]) {
      let arcCorners = 0;
      let arcBaselineCorners = 0;
      let diagCorners = 0;
      let diagBaselineCorners = 0;
      const trials = 6;

      for (let trial = 0; trial < trials; trial++) {
        const rand = createRng(1000 + Math.round(jitterAmplitude * 100) * 31 + trial);
        const jitter = () => (rand() * 2 - 1) * jitterAmplitude;

        // 1.2s quarter-circle arc (radius 20 sprite px).
        const arcSamples = Array.from({ length: sampleCount }, (_, i) => {
          const theta = (i / (sampleCount - 1)) * (Math.PI / 2);
          return {
            x: 10.5 + 20 * Math.cos(theta) + jitter(),
            y: 10.5 + 20 * Math.sin(theta) + jitter(),
            timeStamp: i * dt,
          };
        });
        const arcFiltered = runStylusStroke(arcSamples, {
          pixelPerfect: true,
          pointerType: "pen",
        });
        const arcRaw = runStylusStroke(arcSamples, {
          pixelPerfect: false,
          pointerType: "pen",
        });
        arcCorners += countLCorners(arcFiltered);
        arcBaselineCorners += countLCorners(arcRaw);

        // 1.2s 45-degree diagonal across 24 sprite px.
        const diagSamples = Array.from({ length: sampleCount }, (_, i) => {
          const t = i / (sampleCount - 1);
          return {
            x: 8.5 + 24 * t + jitter(),
            y: 8.5 + 24 * t + jitter(),
            timeStamp: i * dt,
          };
        });
        const diagFiltered = runStylusStroke(diagSamples, {
          pixelPerfect: true,
          pointerType: "pen",
        });
        const diagRaw = runStylusStroke(diagSamples, {
          pixelPerfect: false,
          pointerType: "pen",
        });
        diagCorners += countLCorners(diagFiltered);
        diagBaselineCorners += countLCorners(diagRaw);
      }

      const avgArc = arcCorners / trials;
      const avgArcBaseline = arcBaselineCorners / trials;
      const avgDiag = diagCorners / trials;
      const avgDiagBaseline = diagBaselineCorners / trials;

      assert.ok(
        avgArcBaseline > 10,
        `expected non-pixel-perfect arc to have many L-corners, got ${avgArcBaseline}`,
      );
      assert.ok(
        avgDiagBaseline > 10,
        `expected non-pixel-perfect diagonal to have many L-corners, got ${avgDiagBaseline}`,
      );

      if (jitterAmplitude <= 0.2) {
        assert.equal(
          avgArc,
          0,
          `expected 0 L-corners on 240Hz arc at ±${jitterAmplitude} jitter, got ${avgArc}`,
        );
        assert.equal(
          avgDiag,
          0,
          `expected 0 L-corners on 240Hz 45° line at ±${jitterAmplitude} jitter, got ${avgDiag}`,
        );
      } else {
        assert.ok(
          avgArc <= 1.5,
          `expected near-0 L-corners on 240Hz arc at ±${jitterAmplitude} jitter, got ${avgArc} (baseline ${avgArcBaseline})`,
        );
        assert.ok(
          avgDiag <= 1.5,
          `expected near-0 L-corners on 240Hz 45° line at ±${jitterAmplitude} jitter, got ${avgDiag} (baseline ${avgDiagBaseline})`,
        );
      }
    }
  });

  it("keeps mouse, touch, and undefined pointerType behavior identical to Aseprite pixel-perfect", () => {
    for (const pointerType of ["mouse", "touch", undefined] as const) {
      const editor = new RasterEditor(blankImage(16, 16));
      editor.drawing.settings.setSettings({
        tool: "pencil",
        pixelPerfect: true,
        foreground: [...RED],
      });

      // Exact 0.05px crossing across x = 2.0 must switch immediately for non-stylus input.
      editor.pointerDown({ x: 1.95, y: 1.5, pointerType });
      editor.pointerMove({ x: 2.05, y: 1.5, pointerType });
      assert.deepEqual(pixelAt(editor, 2, 1), [...RED]);

      // Turning down into (2, 2) removes the (2, 1) L-corner immediately.
      editor.pointerMove({ x: 2.05, y: 2.05, pointerType });
      assert.deepEqual(pixelAt(editor, 2, 1), [0, 0, 0, 0]);
      assert.deepEqual(pixelAt(editor, 2, 2), [...RED]);
      editor.pointerUp();
    }
  });

  it("handles intentional 1px pullbacks, short hooks, stylus eraser, and slow tracking", () => {
    // 1px intentional pullback and short hook with stylus.
    const hook = new RasterEditor(blankImage(16, 16));
    hook.drawing.settings.setSettings({
      tool: "pencil",
      pixelPerfect: true,
      foreground: [...RED],
    });
    hook.pointerDown({ x: 4.5, y: 4.5, pointerType: "pen" });
    hook.pointerMove({ x: 5.5, y: 4.5, pointerType: "pen" });
    hook.pointerMove({ x: 6.5, y: 4.5, pointerType: "pen" });
    // Intentional 1px down then 1px back left (short hook).
    hook.pointerMove({ x: 6.5, y: 5.5, pointerType: "pen" });
    hook.pointerMove({ x: 5.5, y: 5.5, pointerType: "pen" });
    hook.pointerUp({ x: 5.5, y: 5.5, pointerType: "pen" });
    assert.deepEqual(pixelAt(hook, 4, 4), [...RED]);
    assert.deepEqual(pixelAt(hook, 5, 4), [...RED]);
    assert.deepEqual(pixelAt(hook, 6, 4), [0, 0, 0, 0], "L-corner at (6, 4) removed");
    assert.deepEqual(pixelAt(hook, 6, 5), [...RED], "hook tip preserved");
    assert.deepEqual(pixelAt(hook, 5, 5), [...RED], "intentional 1px pullback painted");

    // Stylus eraser pointerType also applies hysteresis cleanly.
    const eraser = new RasterEditor(blankImage(16, 16));
    eraser.drawing.settings.setSettings({
      tool: "pencil",
      pixelPerfect: true,
      foreground: [...RED],
    });
    eraser.pointerDown({ x: 4.95, y: 4.5, pointerType: "eraser" });
    eraser.pointerMove({ x: 5.15, y: 4.5, pointerType: "eraser" });
    assert.deepEqual(pixelAt(eraser, 5, 4), [0, 0, 0, 0], "within deadzone stays on (4, 4)");
    eraser.pointerMove({ x: 5.3, y: 4.5, pointerType: "eraser" });
    assert.deepEqual(pixelAt(eraser, 5, 4), [...RED], "crossing deadzone switches to (5, 4)");
    eraser.pointerUp();

    // Slow tracking combined with stylus pixel-perfect advances smoothly and stays corner-free.
    const dt = 1000 / 240;
    const rand = createRng(42);
    const trackedSamples = Array.from({ length: 180 }, (_, i) => {
      const t = i / 179;
      return {
        x: 4.5 + 16 * t + (rand() * 2 - 1) * 0.2,
        y: 4.5 + 16 * t + (rand() * 2 - 1) * 0.2,
        timeStamp: i * dt,
      };
    });
    const tracked = runStylusStroke(trackedSamples, {
      width: 32,
      height: 32,
      pixelPerfect: true,
      pointerType: "pen",
      slowTracking: true,
      slowTrackingAmount: 3,
    });
    assert.ok(paintedCount(tracked) >= 12, "slow tracking stylus stroke advances along diagonal");
    assert.equal(countLCorners(tracked), 0, "slow tracking + stylus pixel-perfect has 0 L-corners");
  });

  it("coordinates with lasso, shift lineFreehand, and tilemap pixel mode", () => {
    // Lasso uses stylus hysteresis on fillPixelPerfect.
    const lasso = new RasterEditor(blankImage(16, 16));
    lasso.drawing.settings.setSettings({ tool: "lasso", pixelPerfect: true });
    lasso.pointerDown({ x: 2.9, y: 2.5, pointerType: "pen" });
    lasso.pointerMove({ x: 3.1, y: 2.5, pointerType: "pen" });
    lasso.pointerMove({ x: 2.9, y: 2.5, pointerType: "pen" });
    lasso.pointerMove({ x: 3.3, y: 2.5, pointerType: "pen" });
    lasso.pointerMove({ x: 3.3, y: 3.3, pointerType: "pen" });
    assert.deepEqual(lasso.getSnapshot().preview?.points, [
      { x: 2, y: 2 },
      { x: 3, y: 3 },
    ]);
    lasso.pointerUp();

    // Shift straight-line continuation (lineFreehand) does not apply hysteresis.
    const shiftLine = new RasterEditor(blankImage(16, 16));
    shiftLine.drawing.settings.setSettings({
      tool: "pencil",
      pixelPerfect: true,
      foreground: [...RED],
    });
    shiftLine.pointerDown({ x: 2.5, y: 2.5, pointerType: "pen" });
    shiftLine.pointerUp({ x: 2.5, y: 2.5, pointerType: "pen" });
    shiftLine.pointerDown({ x: 4.9, y: 2.5, pointerType: "pen", shift: true });
    shiftLine.pointerMove({ x: 5.05, y: 2.5, pointerType: "pen", shift: true });
    shiftLine.pointerUp({ x: 5.05, y: 2.5, pointerType: "pen", shift: true });
    assert.deepEqual(pixelAt(shiftLine, 5, 2), [...RED]);

    // Tilemap pixel mode uses the same drawing gesture controller and stylus hysteresis.
    const tilemap = new RasterEditor(blankImage(16, 16));
    tilemap.tilemap.addTilemapLayer({ tileWidth: 8, tileHeight: 8 });
    tilemap.tilemap.setTilemapMode(TilemapDisplayMode.Pixels);
    tilemap.drawing.settings.setSettings({
      tool: "pencil",
      pixelPerfect: true,
      foreground: [...RED],
    });
    tilemap.pointerDown({ x: 2.9, y: 2.5, pointerType: "pen" });
    tilemap.pointerMove({ x: 3.1, y: 2.5, pointerType: "pen" });
    assert.deepEqual(pixelAt(tilemap, 3, 2), [0, 0, 0, 0]);
    tilemap.pointerMove({ x: 3.3, y: 2.5, pointerType: "pen" });
    tilemap.pointerMove({ x: 3.3, y: 3.3, pointerType: "pen" });
    tilemap.pointerUp({ x: 3.3, y: 3.3, pointerType: "pen" });
    assert.deepEqual(pixelAt(tilemap, 2, 2), [...RED]);
    assert.deepEqual(pixelAt(tilemap, 3, 2), [0, 0, 0, 0]);
    assert.deepEqual(pixelAt(tilemap, 3, 3), [...RED]);
  });
});
