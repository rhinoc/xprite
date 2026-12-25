import { describe, expect, it } from "vitest";

import { connectBrowserStylusTouchDefaults } from "$/adapters/input/browser-stylus-touch";

describe("connectBrowserStylusTouchDefaults", () => {
  it("registers a non-passive capture touchstart listener that prevents finger and stylus defaults", () => {
    let registered: EventListener | null = null;
    let options: AddEventListenerOptions | boolean | undefined;
    let removed = false;
    const target = {
      addEventListener(
        type: string,
        listener: EventListener,
        opts?: AddEventListenerOptions | boolean,
      ) {
        expect(type).toBe("touchstart");
        registered = listener;
        options = opts;
      },
      removeEventListener(type: string, listener: EventListener, capture?: boolean) {
        expect(type).toBe("touchstart");
        expect(listener).toBe(registered);
        expect(capture).toBe(true);
        removed = true;
      },
    } as unknown as HTMLElement;

    let active = true;
    const disconnect = connectBrowserStylusTouchDefaults(target, () => active);
    expect(options).toEqual({ passive: false, capture: true });

    const fire = (touchType?: string, cancelable = true) => {
      const event = {
        type: "touchstart",
        cancelable,
        defaultPrevented: false,
        timeStamp: 100,
        changedTouches: [{ identifier: 1, touchType }],
        preventDefault() {
          if (this.cancelable) this.defaultPrevented = true;
        },
      };
      registered?.(event as unknown as Event);
      return event.defaultPrevented;
    };

    expect(fire("direct")).toBe(true);
    expect(fire("stylus")).toBe(true);
    expect(fire("direct", false)).toBe(false);

    active = false;
    expect(fire("direct")).toBe(false);
    expect(fire("stylus")).toBe(false);

    disconnect();
    expect(removed).toBe(true);
  });
});
