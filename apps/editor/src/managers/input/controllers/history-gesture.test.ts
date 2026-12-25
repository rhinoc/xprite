import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CanvasHistoryGestureController,
  TouchHistoryAction,
  type TouchHistoryPreferences,
} from "$/managers/input/controllers/history-gesture";

const DEFAULT_PREFS: TouchHistoryPreferences = {
  undoGestureEnabled: true,
  redoGestureEnabled: true,
  rapidHistoryEnabled: true,
  rapidHistoryDelayMs: 550,
};

describe("CanvasHistoryGestureController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("triggers undo on a two-finger tap and redo when a third finger joins mid-tap", () => {
    const actions: TouchHistoryAction[] = [];
    const controller = new CanvasHistoryGestureController(
      () => DEFAULT_PREFS,
      (action) => {
        actions.push(action);
        return true;
      },
    );

    controller.begin(2, 100, false);
    controller.release();
    controller.finish(250);
    expect(actions).toEqual([TouchHistoryAction.Undo]);

    // Real 3-finger taps typically land sequentially: 2 contacts -> 3 contacts.
    controller.begin(2, 500, false);
    controller.update(3, false);
    controller.release();
    controller.finish(680);
    expect(actions).toEqual([TouchHistoryAction.Undo, TouchHistoryAction.Redo]);
  });

  it("suppresses redo if two fingers already moved before a third finger joins", () => {
    const traverse = vi.fn(() => true);
    const controller = new CanvasHistoryGestureController(() => DEFAULT_PREFS, traverse);

    controller.begin(2, 0, false);
    controller.update(2, true);
    controller.update(3, false);
    controller.release();
    controller.finish(120);
    expect(traverse).not.toHaveBeenCalled();
  });

  it("suppresses taps when timed out, cancelled, or disabled by preferences", () => {
    let prefs: TouchHistoryPreferences = { ...DEFAULT_PREFS };
    const traverse = vi.fn(() => true);
    const controller = new CanvasHistoryGestureController(() => prefs, traverse);

    controller.begin(2, 0, false);
    controller.release();
    controller.finish(350);
    expect(traverse).not.toHaveBeenCalled();

    controller.begin(2, 0, false);
    controller.cancel();
    controller.finish(100);
    expect(traverse).not.toHaveBeenCalled();

    prefs = { ...DEFAULT_PREFS, undoGestureEnabled: false, redoGestureEnabled: false };
    controller.begin(2, 0, false);
    controller.release();
    controller.finish(100);
    controller.begin(3, 0, false);
    controller.release();
    controller.finish(100);
    expect(traverse).not.toHaveBeenCalled();
  });

  it("repeats undo/redo while held, stops on finger release, and ignores 4+ contacts", () => {
    const actions: TouchHistoryAction[] = [];
    const controller = new CanvasHistoryGestureController(
      () => DEFAULT_PREFS,
      (action) => {
        actions.push(action);
        return true;
      },
    );

    controller.begin(2, 0, false);
    vi.advanceTimersByTime(550);
    expect(actions).toEqual([TouchHistoryAction.Undo]);
    vi.advanceTimersByTime(180);
    expect(actions).toEqual([
      TouchHistoryAction.Undo,
      TouchHistoryAction.Undo,
      TouchHistoryAction.Undo,
    ]);

    controller.release();
    vi.advanceTimersByTime(300);
    controller.finish(1030);
    expect(actions).toHaveLength(3);

    controller.begin(4, 0, false);
    vi.advanceTimersByTime(1000);
    controller.release();
    controller.finish(100);
    expect(actions).toHaveLength(3);
  });

  it("consumes a hold even when history traversal returns false (e.g. active draft)", () => {
    const traverse = vi.fn(() => false);
    const controller = new CanvasHistoryGestureController(() => DEFAULT_PREFS, traverse);

    controller.begin(2, 0, false);
    vi.advanceTimersByTime(550);
    expect(traverse).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(300);
    controller.release();
    controller.finish(100);
    expect(traverse).toHaveBeenCalledTimes(1);
  });

  it("emits feedback once on a successful tap or the first repeat tick, and skips failed traversals", () => {
    let allow = true;
    const feedback = vi.fn();
    const controller = new CanvasHistoryGestureController(
      () => DEFAULT_PREFS,
      () => allow,
      feedback,
    );

    controller.begin(2, 0, false);
    controller.release();
    controller.finish(120);
    expect(feedback).toHaveBeenCalledTimes(1);

    controller.begin(2, 200, false);
    vi.advanceTimersByTime(550);
    vi.advanceTimersByTime(270);
    controller.release();
    controller.finish(1100);
    expect(feedback).toHaveBeenCalledTimes(2);

    allow = false;
    controller.begin(3, 1200, false);
    controller.release();
    controller.finish(1300);
    controller.begin(2, 1400, false);
    vi.advanceTimersByTime(600);
    controller.release();
    controller.finish(2100);
    expect(feedback).toHaveBeenCalledTimes(2);
  });
});
