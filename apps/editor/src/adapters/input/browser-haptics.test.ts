import { describe, expect, it, vi } from "vitest";

import { createBrowserHapticsPort } from "$/adapters/input/browser-haptics";
import { HapticFeedbackKind } from "$/managers/ports/haptics";

describe("createBrowserHapticsPort", () => {
  it("vibrates with distinct short pulses and throttles rapid repeats", () => {
    let time = 100;
    const vibrate = vi.fn(() => true);
    const haptics = createBrowserHapticsPort({
      now: () => time,
      vibrate,
      triggerSwitch: null,
    });

    haptics.trigger(HapticFeedbackKind.Selection);
    expect(vibrate).toHaveBeenNthCalledWith(1, 10);

    time = 140;
    haptics.trigger(HapticFeedbackKind.Impact);
    expect(vibrate).toHaveBeenCalledTimes(1);

    time = 170;
    haptics.trigger(HapticFeedbackKind.Impact);
    expect(vibrate).toHaveBeenNthCalledWith(2, 16);
  });

  it("falls back to the switch trigger when vibration is unavailable", () => {
    let time = 0;
    const triggerSwitch = vi.fn();
    const haptics = createBrowserHapticsPort({
      now: () => time,
      vibrate: null,
      triggerSwitch,
    });

    haptics.trigger(HapticFeedbackKind.Selection);
    expect(triggerSwitch).toHaveBeenCalledTimes(1);

    time = 30;
    haptics.trigger(HapticFeedbackKind.Selection);
    expect(triggerSwitch).toHaveBeenCalledTimes(1);

    time = 80;
    haptics.trigger(HapticFeedbackKind.Impact);
    expect(triggerSwitch).toHaveBeenCalledTimes(2);
  });

  it("stays silent and swallows errors when no haptic backend succeeds", () => {
    const throwingVibrate = vi.fn(() => {
      throw new Error("blocked");
    });
    const haptics = createBrowserHapticsPort({
      now: () => 100,
      vibrate: throwingVibrate,
      triggerSwitch: null,
    });

    expect(() => haptics.trigger(HapticFeedbackKind.Selection)).not.toThrow();

    const silent = createBrowserHapticsPort({
      now: () => 100,
      vibrate: null,
      triggerSwitch: null,
    });
    expect(() => silent.trigger(HapticFeedbackKind.Impact)).not.toThrow();
  });
});
