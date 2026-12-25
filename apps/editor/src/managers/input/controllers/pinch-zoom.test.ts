import { describe, expect, it, vi } from "vitest";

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

  it("produces sample-independent zoom across the deadzone and returns to start zoom", () => {
    const singleStep = createController(PinchZoomMode.Smooth, 4, 100);
    const jumped = singleStep.update({ x: 200, y: 150 }, 150, VIEWPORT);
    expect(jumped.zoom).toBeCloseTo(4 * (138 / 100), 5);

    const multiStep = createController(PinchZoomMode.Smooth, 4, 100);
    const breakout = multiStep.update({ x: 200, y: 150 }, 113, VIEWPORT);
    expect(breakout.zoom).toBeCloseTo(4 * (101 / 100), 5);
    const stepped = multiStep.update({ x: 200, y: 150 }, 150, VIEWPORT);
    expect(stepped.zoom).toBeCloseTo(jumped.zoom, 5);

    const returned = multiStep.update({ x: 200, y: 150 }, 100, VIEWPORT);
    expect(returned.zoom).toBe(4);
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

    const movedCenter = { x: 240, y: 180 };
    const patch = controller.update(movedCenter, 212, VIEWPORT);
    expect(patch.zoom).toBeCloseTo(8, 5);
    const anchorAfter = screenToDocument(movedCenter, VIEWPORT, DOCUMENT, {
      ...patch,
      tiledMode: 0,
    });
    expect(anchorAfter.x).toBeCloseTo(anchorBefore.x, 3);
    expect(anchorAfter.y).toBeCloseTo(anchorBefore.y, 3);
  });

  it("snaps to exact ladder rungs in SnapOnRelease and Stepped modes including fractional starts", () => {
    const snapOnRelease = createController(PinchZoomMode.SnapOnRelease, 3.4, 100);
    const continuous = snapOnRelease.update({ x: 200, y: 150 }, 150, VIEWPORT);
    expect(continuous.zoom).toBeCloseTo(3.4 * 1.38, 5);

    const snapped = snapOnRelease.finish(VIEWPORT, { ...continuous, tiledMode: 0 });
    expect(snapped?.zoom).toBe(5);

    const stepped = createController(PinchZoomMode.Stepped, 3.4, 100);
    const steppedPatch = stepped.update({ x: 200, y: 150 }, 150, VIEWPORT);
    expect(steppedPatch.zoom).toBe(5);
    expect(stepped.finish(VIEWPORT, { ...steppedPatch, tiledMode: 0 })).toBeNull();
  });

  it("handles zero start or update finger distance without NaN or zero zoom", () => {
    const controller = createController(PinchZoomMode.Smooth, 4, 0);
    const patch = controller.update({ x: 200, y: 150 }, 0, VIEWPORT);
    expect(Number.isFinite(patch.zoom)).toBe(true);
    expect(patch.zoom).toBe(4);
  });

  it("notifies only when Stepped mode crosses into a new zoom ladder rung", () => {
    const steppedCallback = vi.fn();
    const stepped = new CanvasPinchZoomController({
      center: { x: 200, y: 150 },
      screenCenter: { x: 200, y: 150 },
      distance: 100,
      viewport: VIEWPORT,
      document: DOCUMENT,
      view: { zoom: 4, pan: { x: 0, y: 0 }, tiledMode: 0 },
      mode: PinchZoomMode.Stepped,
      onStepChange: steppedCallback,
    });

    stepped.update({ x: 200, y: 150 }, 110, VIEWPORT);
    stepped.update({ x: 200, y: 150 }, 115, VIEWPORT);
    expect(steppedCallback).not.toHaveBeenCalled();

    stepped.update({ x: 200, y: 150 }, 150, VIEWPORT);
    stepped.update({ x: 200, y: 150 }, 152, VIEWPORT);
    expect(steppedCallback).toHaveBeenCalledTimes(1);
    expect(steppedCallback).toHaveBeenLastCalledWith(6);

    stepped.update({ x: 200, y: 150 }, 200, VIEWPORT);
    expect(steppedCallback).toHaveBeenCalledTimes(2);
    expect(steppedCallback).toHaveBeenLastCalledWith(8);

    const smoothCallback = vi.fn();
    const smooth = new CanvasPinchZoomController({
      center: { x: 200, y: 150 },
      screenCenter: { x: 200, y: 150 },
      distance: 100,
      viewport: VIEWPORT,
      document: DOCUMENT,
      view: { zoom: 4, pan: { x: 0, y: 0 }, tiledMode: 0 },
      mode: PinchZoomMode.Smooth,
      onStepChange: smoothCallback,
    });
    smooth.update({ x: 200, y: 150 }, 175, VIEWPORT);
    expect(smoothCallback).not.toHaveBeenCalled();
  });
});
