import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  DEFAULT_TOUCH_INPUT_PREFERENCES,
  FingerMode,
  MAX_TOUCH_HOLD_DELAY_MS,
  MIN_TOUCH_HOLD_DELAY_MS,
  PinchZoomMode,
  normalizeTouchInputPreferences,
} from "$/managers/preferences/touch-input-preferences";

describe("touch-input-preferences", () => {
  it("disables surrounding panel dimming by default", () => {
    assert.equal(DEFAULT_TOUCH_INPUT_PREFERENCES.dimPanelsWhileDrawing, false);
    assert.equal(normalizeTouchInputPreferences(null).dimPanelsWhileDrawing, false);
    assert.equal(normalizeTouchInputPreferences({}).dimPanelsWhileDrawing, false);
  });

  it("preserves explicit dimming overrides and clamps hold delays", () => {
    const normalized = normalizeTouchInputPreferences({
      fingerMode: FingerMode.Pan,
      pinchZoomMode: PinchZoomMode.Smooth,
      dimPanelsWhileDrawing: true,
      rapidHistoryDelayMs: 10,
      longPressPickDelayMs: 99_999,
    });
    assert.equal(normalized.fingerMode, FingerMode.Pan);
    assert.equal(normalized.pinchZoomMode, PinchZoomMode.Smooth);
    assert.equal(normalized.dimPanelsWhileDrawing, true);
    assert.equal(normalized.rapidHistoryDelayMs, MIN_TOUCH_HOLD_DELAY_MS);
    assert.equal(normalized.longPressPickDelayMs, MAX_TOUCH_HOLD_DELAY_MS);
  });
});
