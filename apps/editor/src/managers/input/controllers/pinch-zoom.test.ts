import { describe, expect, it } from "vitest";

import { CanvasPinchZoomController } from "$/managers/input/controllers/pinch-zoom";
import { PinchZoomMode } from "$/managers/preferences/touch-input-preferences";
import { screenToDocument } from "@xprite/editor-core";

const VIEWPORT = { width: 400, height: 300 };
const DOCUMENT = { width: 64, height: 64 };

function createController(mode: PinchZoomMode, zoom = 4, distance = 100) {
  return new CanvasPinchZoomController({
    center: { x: 200, y: 150 },
    screenCenter: { x: 200, y: 150 },
    distance,
    viewport: VIEWPORT,
    document: DOCUMENT,
    view: { zoom, pan: { x: 0, y: 0 }, tiledMode: 0 },
    mode,
  });
}

describe("CanvasPinchZoomController", () => {
  it("pans without zooming or snapping while spread stays within the 12px deadzone", () => {
    const controller = createController(PinchZoomMode.SnapOnRelease, 4, 100);
    const patch = controller.update({ x: 230, y: 170 }, 111, VIEWPORT);
    expect(patch.zoom).toBe(4);
    expect(patch.pan).toEqual({ x: 30, y: 20 });
    expect(controller.finish(VIEWPORT, { ...patch, tiledMode: 0 })).toBeNull();
  });

  it("scales smoothly from breakout without jumping when crossing the deadzone", () => {
    const controller = createController(PinchZoomMode.Smooth, 4, 40);
    const breakout = controller.update({ x: 200, y: 150 }, 53, VIEWPORT);
    // Crossing 40 -> 53px (13px > 12px slop) must start smoothly at 1.0x rather than jumping +32.5%.
    expect(breakout.zoom).toBe(4);

    const zoomed = controller.update({ x: 200, y: 150 }, 106, VIEWPORT);
    expect(zoomed.zoom).toBeCloseTo(8, 5);
  });

  it("keeps the initial document anchor beneath the moving pinch midpoint", () => {
    const startView = { zoom: 4, pan: { x: 10, y: -12 }, tiledMode: 0 };
    const startCenter = { x: 180, y: 140 };
    const anchorBefore = screenToDocument(startCenter, VIEWPORT, DOCUMENT, startView);
    const controller = new CanvasPinchZoomController({
      center: startCenter,
      screenCenter: startCenter,
      distance: 100,
      viewport: VIEWPORT,
      document: DOCUMENT,
      view: startView,
      mode: PinchZoomMode.Smooth,
    });

    controller.update({ x: 210, y: 160 }, 113, VIEWPORT);
    const movedCenter = { x: 240, y: 180 };
    const patch = controller.update(movedCenter, 226, VIEWPORT);
    const anchorAfter = screenToDocument(movedCenter, VIEWPORT, DOCUMENT, {
      ...patch,
      tiledMode: 0,
    });
    expect(anchorAfter.x).toBeCloseTo(anchorBefore.x, 3);
    expect(anchorAfter.y).toBeCloseTo(anchorBefore.y, 3);
  });

  it("snaps zoom on release in SnapOnRelease mode and on every update in Stepped mode", () => {
    const snapOnRelease = createController(PinchZoomMode.SnapOnRelease, 4, 100);
    snapOnRelease.update({ x: 200, y: 150 }, 113, VIEWPORT);
    const continuous = snapOnRelease.update({ x: 200, y: 150 }, 150, VIEWPORT);
    expect(continuous.zoom).toBeGreaterThan(4);
    expect(continuous.zoom).not.toBe(Math.round(continuous.zoom));

    const snapped = snapOnRelease.finish(VIEWPORT, { ...continuous, tiledMode: 0 });
    expect(snapped).not.toBeNull();
    expect(snapped!.zoom).toBe(Math.round(snapped!.zoom));

    const stepped = createController(PinchZoomMode.Stepped, 4, 100);
    stepped.update({ x: 200, y: 150 }, 113, VIEWPORT);
    const steppedPatch = stepped.update({ x: 200, y: 150 }, 150, VIEWPORT);
    expect(steppedPatch.zoom).toBe(Math.round(steppedPatch.zoom));
    expect(stepped.finish(VIEWPORT, { ...steppedPatch, tiledMode: 0 })).toBeNull();
  });

  it("handles zero start or update finger distance without NaN or zero zoom", () => {
    const controller = createController(PinchZoomMode.Smooth, 4, 0);
    const patch = controller.update({ x: 200, y: 150 }, 0, VIEWPORT);
    expect(Number.isFinite(patch.zoom)).toBe(true);
    expect(patch.zoom).toBe(4);
  });
});
