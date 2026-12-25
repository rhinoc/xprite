import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SpringToolController } from "$/managers/input/controllers/spring-tool";

describe("SpringToolController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("activates a temporary tool after a stationary hold and restores on release", () => {
    const onActivate = vi.fn();
    const onRelease = vi.fn();
    const controller = new SpringToolController({ onActivate, onRelease });

    expect(controller.begin(1, { x: 10, y: 10 }, "eraser", "pencil")).toBe(true);
    vi.advanceTimersByTime(219);
    expect(onActivate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onActivate).toHaveBeenCalledWith("eraser");
    expect(controller.activeTool).toBe("eraser");

    // Another finger releasing must not cancel the held tool.
    expect(controller.end(2)).toBe(false);
    expect(onRelease).not.toHaveBeenCalled();

    expect(controller.end(1)).toBe(true);
    expect(onRelease).toHaveBeenCalledWith("pencil");
    expect(controller.activeTool).toBeNull();
  });

  it("leaves short taps and scrolling drags alone without activating", () => {
    const onActivate = vi.fn();
    const onRelease = vi.fn();
    const controller = new SpringToolController({ onActivate, onRelease });

    controller.begin(1, { x: 20, y: 20 }, "eraser", "pencil");
    vi.advanceTimersByTime(100);
    expect(controller.end(1)).toBe(false);
    expect(onActivate).not.toHaveBeenCalled();
    expect(onRelease).not.toHaveBeenCalled();

    controller.begin(2, { x: 20, y: 20 }, "eyedropper", "pencil");
    controller.move(2, { x: 35, y: 20 });
    vi.advanceTimersByTime(300);
    expect(onActivate).not.toHaveBeenCalled();
    expect(controller.end(2)).toBe(false);
  });

  it("ignores pressing the already active tool and restores on cancel", () => {
    const onActivate = vi.fn();
    const onRelease = vi.fn();
    const controller = new SpringToolController({ onActivate, onRelease });

    expect(controller.begin(1, { x: 0, y: 0 }, "pencil", "pencil")).toBe(false);

    controller.begin(1, { x: 0, y: 0 }, "hand", "pencil");
    vi.advanceTimersByTime(220);
    expect(onActivate).toHaveBeenCalledWith("hand");

    controller.cancel();
    expect(onRelease).toHaveBeenCalledWith("pencil");
    expect(controller.activeTool).toBeNull();
  });
});
