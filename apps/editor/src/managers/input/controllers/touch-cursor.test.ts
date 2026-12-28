import assert from "node:assert/strict";

import { describe, it, vi } from "vitest";

import {
  TOUCH_CURSOR_HOLD_DELAY_MS,
  TouchCursorController,
  TouchCursorPhase,
} from "$/managers/input/controllers/touch-cursor";

function createHarness() {
  vi.useFakeTimers();
  const events: string[] = [];
  const controller = new TouchCursorController({
    onHover: (p) => events.push(`hover:${Math.round(p.x)},${Math.round(p.y)}`),
    onArmingChange: () => events.push("arm"),
    onBeginDraw: (p) => events.push(`begin:${Math.round(p.x)},${Math.round(p.y)}`),
    onDrawMove: (p) => events.push(`draw:${Math.round(p.x)},${Math.round(p.y)}`),
    onEndDraw: (p) => events.push(`end:${Math.round(p.x)},${Math.round(p.y)}`),
    onCancelDraw: (preserve) => events.push(`cancel:${preserve}`),
    onTap: (p) => events.push(`tap:${Math.round(p.x)},${Math.round(p.y)}`),
  });
  return { controller, events };
}

describe("TouchCursorController", () => {
  const viewport = { width: 200, height: 100 };
  const scale = { x: 1, y: 1 };

  it("slides cursor in hover mode without drawing when moving before hold delay", () => {
    const { controller, events } = createHarness();
    controller.begin(1, { x: 20, y: 20 }, 0, viewport);
    assert.deepEqual(controller.getPosition(), { x: 100, y: 50 });

    controller.move(1, { x: 35, y: 30 }, viewport, scale, 1);
    assert.equal(controller.getPhase(), TouchCursorPhase.Hover);
    assert.deepEqual(controller.getPosition(), { x: 115, y: 60 });

    vi.advanceTimersByTime(TOUCH_CURSOR_HOLD_DELAY_MS + 50);
    assert.equal(controller.isDrawing(), false);
    assert.equal(controller.end(1, 300), true);
    assert.deepEqual(events, ["arm", "hover:115,60", "arm"]);
    assert.deepEqual(controller.getPosition(), { x: 115, y: 60 });
    vi.useRealTimers();
  });

  it("taps cleanly at parked cursor position without sub-slop drift", () => {
    const { controller, events } = createHarness();
    controller.begin(1, { x: 10, y: 10 }, 0, viewport);
    controller.move(1, { x: 12, y: 11 }, viewport, scale, 1);
    assert.equal(controller.end(1, 80), true);
    assert.equal(events.at(-1), "tap:100,50");
    vi.useRealTimers();
  });

  it("arms pen-down after stationary hold and drags until release", () => {
    const { controller, events } = createHarness();
    controller.begin(1, { x: 40, y: 40 }, 100, viewport);
    assert.equal(controller.getArmProgress(120), 0);
    assert.ok(controller.getArmProgress(180) > 0 && controller.getArmProgress(180) < 1);

    vi.advanceTimersByTime(TOUCH_CURSOR_HOLD_DELAY_MS);
    assert.equal(controller.isDrawing(), true);
    assert.equal(controller.getArmProgress(300), 0);

    controller.move(1, { x: 52, y: 45 }, viewport, scale, 1);
    controller.end(1, 320);
    assert.deepEqual(events, ["arm", "begin:100,50", "draw:112,55", "end:112,55"]);
    vi.useRealTimers();
  });

  it("cancels active stroke on multi-touch interrupt while preserving cursor position", () => {
    const { controller, events } = createHarness();
    controller.begin(1, { x: 40, y: 40 }, 0, viewport);
    vi.advanceTimersByTime(TOUCH_CURSOR_HOLD_DELAY_MS);
    controller.move(1, { x: 60, y: 50 }, viewport, scale, 1);
    controller.cancel(true);
    assert.equal(controller.getPhase(), TouchCursorPhase.Idle);
    assert.deepEqual(controller.getPosition(), { x: 120, y: 60 });
    assert.equal(events.at(-1), "cancel:true");
    vi.useRealTimers();
  });

  it("clamps cursor inside viewport and hides when deactivated", () => {
    const { controller } = createHarness();
    controller.begin(1, { x: 0, y: 0 }, 0, viewport);
    controller.move(1, { x: 500, y: -500 }, viewport, scale, 1);
    assert.deepEqual(controller.getPosition(), { x: 199, y: 0 });
    controller.hide();
    assert.equal(controller.getPosition(), null);
    vi.useRealTimers();
  });
});
