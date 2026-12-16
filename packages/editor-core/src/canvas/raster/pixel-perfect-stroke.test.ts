import assert from "node:assert/strict";

import { describe, it } from "vitest";

import type { PixelBuffer, Point, Rgba } from "$/base/primitives";
import { DynamicPaintStroke } from "$/canvas/raster/dynamic-paint-stroke";
import {
  PixelPerfectStroke,
  type PixelPerfectReplicaMapper,
} from "$/canvas/raster/pixel-perfect-stroke";
import { StrokeDynamics } from "$/canvas/raster/stroke-dynamics";
import type { RasterOptions } from "$/canvas/raster/types";
import {
  BrushColorOrder,
  BrushDynamicInput,
  PaintInk,
  type BrushDynamicsSettings,
} from "$/drawing/tool-settings";

const RED: Rgba = [255, 0, 0, 255];
const BLUE: Rgba = [0, 0, 255, 255];
const GREEN: Rgba = [20, 180, 70, 255];
const TRANSPARENT: Rgba = [0, 0, 0, 0];

function makeImage(width: number, height: number, fill?: Rgba): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  if (fill) {
    for (let i = 0; i < data.length; i += 4) data.set(fill, i);
  }
  return { width, height, data };
}

function readPixel(image: PixelBuffer, x: number, y: number): number[] {
  const offset = (y * image.width + x) * 4;
  return Array.from(image.data.slice(offset, offset + 4));
}

function pixelIndex(width: number, x: number, y: number): number {
  return y * width + x;
}

function replayRevisitCorner(
  paintStep: (points: readonly Point[]) => void,
  a: Point = { x: 1, y: 1 },
  b: Point = { x: 2, y: 1 },
  c: Point = { x: 2, y: 2 },
) {
  // A -> B -> A -> B -> C: revisiting B before turning into C.
  paintStep([a]);
  paintStep([a, b]);
  paintStep([b, a]);
  paintStep([a, b]);
  paintStep([b, c]);
}

describe("pixel-perfect-stroke pre-stroke restore", () => {
  it("restores true pre-stroke pixel on A -> B -> A -> B -> C for transparent, colored, and semi-transparent coverage", () => {
    // Transparent background
    const transparent = makeImage(8, 8);
    const transparentStroke = new PixelPerfectStroke();
    const transparentOptions: RasterOptions = {
      color: RED,
      brush: { shape: "square", size: 1, angle: 0 },
      ink: PaintInk.Simple,
      coverage: new Set(),
    };
    replayRevisitCorner((pts) => transparentStroke.paint(transparent, pts, transparentOptions));
    assert.deepEqual(readPixel(transparent, 1, 1), [...RED]);
    assert.deepEqual(readPixel(transparent, 2, 1), [...TRANSPARENT]);
    assert.deepEqual(readPixel(transparent, 2, 2), [...RED]);
    assert.equal(transparentOptions.coverage!.has(1 * 8 + 2), false);

    // Colored background + semi-transparent AlphaCompositing coverage
    const colored = makeImage(8, 8, GREEN);
    const coloredStroke = new PixelPerfectStroke();
    const coverage = new Set<number>();
    const coloredOptions: RasterOptions = {
      color: RED,
      brush: { shape: "square", size: 1, angle: 0 },
      ink: PaintInk.AlphaCompositing,
      opacity: 128,
      coverage,
    };
    replayRevisitCorner((pts) => coloredStroke.paint(colored, pts, coloredOptions));
    assert.deepEqual(readPixel(colored, 2, 1), [...GREEN], "B restores exact pre-stroke color");
    assert.equal(coverage.has(1 * 8 + 2), false, "B is removed from stroke coverage");
    assert.equal(coverage.has(1 * 8 + 1), true);
    assert.equal(coverage.has(2 * 8 + 2), true);

    // Retracing B afterward paints cleanly once (since coverage was restored to false).
    coloredStroke.paint(
      colored,
      [
        { x: 2, y: 2 },
        { x: 2, y: 1 },
      ],
      coloredOptions,
    );
    assert.notDeepEqual(readPixel(colored, 2, 1), [...GREEN]);
    assert.equal(coverage.has(1 * 8 + 2), true);
  });

  it("restores pre-stroke initial pixel on A -> B -> A -> D and preserves A on 3x3 brush revisits", () => {
    // A -> B -> A -> D turns at A (which was initially painted without a prior save).
    const initial = makeImage(8, 8, GREEN);
    const initialStroke = new PixelPerfectStroke();
    const initialOptions: RasterOptions = {
      color: RED,
      brush: { shape: "square", size: 1, angle: 0 },
      ink: PaintInk.Simple,
      coverage: new Set(),
    };
    initialStroke.paint(initial, [{ x: 1, y: 1 }], initialOptions);
    initialStroke.paint(
      initial,
      [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
      initialOptions,
    );
    initialStroke.paint(
      initial,
      [
        { x: 2, y: 1 },
        { x: 1, y: 1 },
      ],
      initialOptions,
    );
    initialStroke.paint(
      initial,
      [
        { x: 1, y: 1 },
        { x: 1, y: 2 },
      ],
      initialOptions,
    );
    assert.deepEqual(readPixel(initial, 1, 1), [...GREEN], "initial A restores pre-stroke color");
    assert.deepEqual(readPixel(initial, 2, 1), [...RED]);
    assert.deepEqual(readPixel(initial, 1, 2), [...RED]);

    // 3x3 square brush on A(2,2) -> B(3,2) -> A(2,2) -> B(3,2) -> C(3,3):
    // B's excess pixel (4, 1) restores to GREEN while A's overlapping pixels (2, 1) and (3, 1) stay RED.
    const wide = makeImage(8, 8, GREEN);
    const wideStroke = new PixelPerfectStroke();
    const wideOptions: RasterOptions = {
      color: RED,
      brush: { shape: "square", size: 3, angle: 0 },
      ink: PaintInk.Simple,
      coverage: new Set(),
    };
    replayRevisitCorner(
      (pts) => wideStroke.paint(wide, pts, wideOptions),
      { x: 2, y: 2 },
      { x: 3, y: 2 },
      { x: 3, y: 3 },
    );
    assert.deepEqual(readPixel(wide, 2, 1), [...RED], "A's own footprint remains intact");
    assert.deepEqual(readPixel(wide, 3, 1), [...RED], "A/B overlap remains painted by A");
    assert.deepEqual(readPixel(wide, 4, 1), [...GREEN], "B's excess corner pixel is restored");
  });

  it("restores indexed palette indices and symmetry replicas across A -> B -> A -> B -> C", () => {
    const image = makeImage(8, 8, GREEN);
    const indices = new Uint8Array(64).fill(3);
    const coverage = new Set<number>();
    let resolveCalls = 0;
    const baseOptions: RasterOptions = {
      color: RED,
      brush: { shape: "square", size: 1, angle: 0 },
      ink: PaintInk.CopyColor,
      coverage,
      indexedPixelWriter: {
        read: (x, y) => indices[y * 8 + x],
        resolve: (_x, _y, color) => {
          resolveCalls++;
          return color;
        },
        write: (x, y, _color, index = 7) => {
          const at = y * 8 + x;
          const changed = indices[at] !== index;
          indices[at] = index;
          return changed;
        },
      },
    };
    const replicasForPoint: PixelPerfectReplicaMapper = (point, brush) => [
      { key: 0, point, options: { ...baseOptions, brush, symmetryIndex: 0 } },
      {
        key: 1,
        point: { x: 7 - point.x, y: point.y },
        options: { ...baseOptions, brush, symmetryIndex: 1 },
      },
    ];

    const stroke = new PixelPerfectStroke();
    replayRevisitCorner((pts) =>
      stroke.paint(image, pts, baseOptions, undefined, true, replicasForPoint),
    );

    // Primary side (B = 2, 1) and mirrored side (B' = 5, 1) both restore pre-stroke color, index, and coverage.
    assert.deepEqual(readPixel(image, 2, 1), [...GREEN]);
    assert.deepEqual(readPixel(image, 5, 1), [...GREEN]);
    assert.equal(indices[1 * 8 + 2], 3);
    assert.equal(indices[1 * 8 + 5], 3);
    assert.equal(coverage.has(1 * 8 + 2), false);
    assert.equal(coverage.has(1 * 8 + 5), false);
    // Endpoints A/C and A'/C' are painted with index 7.
    assert.equal(indices[1 * 8 + 1], 7);
    assert.equal(indices[1 * 8 + 6], 7);
    assert.equal(indices[2 * 8 + 2], 7);
    assert.equal(indices[2 * 8 + 5], 7);
    // Restore never invokes the paint-only resolver.
    assert.ok(resolveCalls > 0);
  });

  it("restores pre-stroke pixels in DynamicPaintStroke across color gradient, indexed, size change, and symmetry revisits", () => {
    // 1x1 dynamic color gradient + indexed + symmetry on A -> B -> A -> B -> C
    const gradientSettings: BrushDynamicsSettings = {
      size: BrushDynamicInput.Off,
      angle: BrushDynamicInput.Off,
      color: BrushDynamicInput.Pressure,
      minSize: 1,
      minAngle: 0,
      ditherMatrix: "none",
      colorOrder: BrushColorOrder.ForegroundToBackground,
      slowTracking: false,
      slowTrackingAmount: 0,
    };
    const gradImage = makeImage(10, 10, GREEN);
    const gradIndices = new Uint8Array(100).fill(2);
    const gradStroke = new DynamicPaintStroke();
    const unitBrush = { shape: "square" as const, size: 1, angle: 0 };
    const gradDynamics = new StrokeDynamics(
      { x: 1, y: 1, pointerType: "pen", pressure: 0.2, timeStamp: 0 },
      gradientSettings,
    );
    const gradOptions: RasterOptions = {
      color: RED,
      brush: unitBrush,
      ink: PaintInk.AlphaCompositing,
      opacity: 200,
      indexedPixelWriter: {
        read: (x, y) => gradIndices[y * 10 + x],
        write: (x, y, _color, index = 9) => {
          const at = y * 10 + x;
          const changed = gradIndices[at] !== index;
          gradIndices[at] = index;
          return changed;
        },
      },
    };
    const gradReplicas: PixelPerfectReplicaMapper = (point, brush) => [
      { key: 0, point, options: { ...gradOptions, brush, symmetryIndex: 0 } },
      {
        key: 1,
        point: { x: 9 - point.x, y: point.y },
        options: { ...gradOptions, brush, symmetryIndex: 1 },
      },
    ];
    let step = 0;
    const pressures = [0.2, 0.4, 0.6, 0.8, 1.0];
    replayRevisitCorner((pts) => {
      const last = pts[pts.length - 1];
      if (step > 0)
        gradDynamics.update({
          ...last,
          pointerType: "pen",
          pressure: pressures[step],
          timeStamp: step * 4,
        });
      gradStroke.paint(
        gradImage,
        pts,
        gradOptions,
        gradDynamics,
        BLUE,
        "pencil",
        unitBrush,
        true,
        undefined,
        gradReplicas,
      );
      step++;
    });
    assert.deepEqual(readPixel(gradImage, 2, 1), [...GREEN]);
    assert.deepEqual(readPixel(gradImage, 7, 1), [...GREEN]);
    assert.equal(gradIndices[1 * 10 + 2], 2);
    assert.equal(gradIndices[1 * 10 + 7], 2);
    assert.equal(gradIndices[1 * 10 + 1], 9);
    assert.equal(gradIndices[2 * 10 + 2], 9);
    assert.equal(gradIndices[1 * 10 + 8], 9);
    assert.equal(gradIndices[2 * 10 + 7], 9);

    // Pressure-driven brush size growth (size 1 -> size 3 on B revisit) + symmetry:
    // restoring B cleans up B's expanded size-3 outer pixels while preserving A.
    const dynamicSettings: BrushDynamicsSettings = {
      ...gradientSettings,
      size: BrushDynamicInput.Pressure,
    };

    const image = makeImage(10, 10, GREEN);
    const indices = new Uint8Array(100).fill(2);
    const stroke = new DynamicPaintStroke();
    const baseBrush = { shape: "square" as const, size: 3, angle: 0 };
    const dynamics = new StrokeDynamics(
      { x: 1, y: 1, pointerType: "pen", pressure: 0.1, timeStamp: 0 },
      dynamicSettings,
    );
    const options: RasterOptions = {
      color: RED,
      brush: baseBrush,
      ink: PaintInk.AlphaCompositing,
      opacity: 200,
      indexedPixelWriter: {
        read: (x, y) => indices[y * 10 + x],
        write: (x, y, _color, index = 9) => {
          const at = y * 10 + x;
          const changed = indices[at] !== index;
          indices[at] = index;
          return changed;
        },
      },
    };
    const replicasForPoint: PixelPerfectReplicaMapper = (point, brush) => [
      { key: 0, point, options: { ...options, brush, symmetryIndex: 0 } },
      {
        key: 1,
        point: { x: 9 - point.x, y: point.y },
        options: { ...options, brush, symmetryIndex: 1 },
      },
    ];

    // Step 1: A(1,1) at low pressure (size 1)
    stroke.paint(
      image,
      [{ x: 1, y: 1 }],
      options,
      dynamics,
      BLUE,
      "pencil",
      baseBrush,
      true,
      undefined,
      replicasForPoint,
    );

    // Step 2: B(2,1) at low pressure (size 1)
    dynamics.update({ x: 2, y: 1, pointerType: "pen", pressure: 0.1, timeStamp: 4 });
    stroke.paint(
      image,
      [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
      options,
      dynamics,
      BLUE,
      "pencil",
      baseBrush,
      true,
      undefined,
      replicasForPoint,
    );

    // Step 3: bounce back to A(1,1) at medium pressure (revisions clear DynamicPaintStroke.original)
    dynamics.update({ x: 1, y: 1, pointerType: "pen", pressure: 0.2, timeStamp: 8 });
    stroke.paint(
      image,
      [
        { x: 2, y: 1 },
        { x: 1, y: 1 },
      ],
      options,
      dynamics,
      BLUE,
      "pencil",
      baseBrush,
      true,
      undefined,
      replicasForPoint,
    );

    // Step 4: revisit B(2,1) at high pressure (brush grows to size 3!)
    dynamics.update({ x: 2, y: 1, pointerType: "pen", pressure: 1.0, timeStamp: 12 });
    stroke.paint(
      image,
      [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
      options,
      dynamics,
      BLUE,
      "pencil",
      baseBrush,
      true,
      undefined,
      replicasForPoint,
    );

    // Step 5: turn to C(2,2) at low pressure (interpolated size 2 at C covers y in {1, 2},
    // while B(2,1)'s expanded size-3 top row (2,0)/(3,0) and mirrored B'(7,1)'s top row
    // (6,0)/(7,0) must be restored to pre-stroke GREEN & index 2).
    dynamics.update({ x: 2, y: 2, pointerType: "pen", pressure: 0.1, timeStamp: 16 });
    stroke.paint(
      image,
      [
        { x: 2, y: 1 },
        { x: 2, y: 2 },
      ],
      options,
      dynamics,
      BLUE,
      "pencil",
      baseBrush,
      true,
      undefined,
      replicasForPoint,
    );

    assert.deepEqual(readPixel(image, 2, 0), [...GREEN]);
    assert.deepEqual(readPixel(image, 3, 0), [...GREEN]);
    assert.deepEqual(readPixel(image, 3, 1), [...GREEN]);
    assert.deepEqual(readPixel(image, 6, 0), [...GREEN]);
    assert.deepEqual(readPixel(image, 7, 0), [...GREEN]);
    assert.equal(indices[pixelIndex(10, 2, 0)], 2);
    assert.equal(indices[pixelIndex(10, 3, 0)], 2);
    assert.equal(indices[pixelIndex(10, 3, 1)], 2);
    assert.equal(indices[pixelIndex(10, 6, 0)], 2);
    assert.equal(indices[pixelIndex(10, 7, 0)], 2);
    // Endpoints A(1,1) and C(2,2) (and mirrored A'(8,1) / C'(7,2)) remain painted.
    assert.equal(indices[pixelIndex(10, 1, 1)], 9);
    assert.equal(indices[pixelIndex(10, 2, 2)], 9);
    assert.equal(indices[pixelIndex(10, 8, 1)], 9);
    assert.equal(indices[pixelIndex(10, 7, 2)], 9);
  });
});
