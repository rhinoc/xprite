import { describe, expect, it, vi } from "vitest";

import { connectBrowserStylusTouchDefaults } from "$/adapters/input/browser-stylus-touch";

interface StubTouchEvent {
  type: string;
  cancelable: boolean;
  defaultPrevented: boolean;
  timeStamp: number;
  changedTouches: Array<{ identifier: number; touchType?: string }>;
  preventDefault(): void;
}

function createTarget() {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  return {
    addEventListener(type: string, listener: EventListener) {
      let bucket = listeners.get(type);
      if (!bucket) {
        bucket = new Set();
        listeners.set(type, bucket);
      }
      bucket.add(listener as (event: Event) => void);
    },
    removeEventListener(type: string, listener: EventListener) {
      listeners.get(type)?.delete(listener as (event: Event) => void);
    },
    dispatch(type: string, touchType?: string, cancelable = true) {
      const event: StubTouchEvent = {
        type,
        cancelable,
        defaultPrevented: false,
        timeStamp: 100,
        changedTouches: [{ identifier: 1, touchType }],
        preventDefault() {
          if (this.cancelable) this.defaultPrevented = true;
        },
      };
      for (const listener of listeners.get(type) ?? []) listener(event as unknown as Event);
      return event;
    },
  };
}

describe("connectBrowserStylusTouchDefaults", () => {
  it("prevents both finger and stylus touch defaults when active and preserves them when disabled", () => {
    const target = createTarget();
    let active = true;
    const disconnect = connectBrowserStylusTouchDefaults(
      target as unknown as HTMLElement,
      () => active,
    );

    expect(target.dispatch("touchstart", "direct").defaultPrevented).toBe(true);
    expect(target.dispatch("touchmove", "direct").defaultPrevented).toBe(true);
    expect(target.dispatch("touchstart", "stylus").defaultPrevented).toBe(true);
    expect(target.dispatch("touchstart", "direct", false).defaultPrevented).toBe(false);

    active = false;
    expect(target.dispatch("touchstart", "direct").defaultPrevented).toBe(false);
    expect(target.dispatch("touchmove", "stylus").defaultPrevented).toBe(false);

    active = true;
    disconnect();
    expect(target.dispatch("touchstart", "direct").defaultPrevented).toBe(false);
    vi.restoreAllMocks();
  });
});
