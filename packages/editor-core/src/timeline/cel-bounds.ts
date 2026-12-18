import {
  FIXED_POINT_16_16_EPSILON,
  FIXED_POINT_16_16_MAX_VALUE,
  FIXED_POINT_16_16_MIN_VALUE,
  INT16_MAX,
  INT16_MIN,
} from "$/base/numeric-constants";
import type { Rect } from "$/base/primitives";

/**
 * Clamp a cel position coordinate to a legal signed 16-bit integer (`-32768..32767`).
 * Truncates toward zero to match Aseprite's `gfx::Rect(gfx::RectF)` conversion.
 */
export function clampCelCoordinate(value: number): number {
  if (!Number.isFinite(value)) {
    if (value === Infinity) return INT16_MAX;
    if (value === -Infinity) return INT16_MIN;
    return 0;
  }
  const clamped = Math.max(INT16_MIN, Math.min(INT16_MAX, Math.trunc(value)));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Clamp a reference-layer precise coordinate to the representable signed 16.16
 * fixed-point range used by Aseprite's Cel Extra Chunk (`0x2006`).
 */
export function clampPreciseCoordinate(value: number, fallback = 0): number {
  if (!Number.isFinite(value)) {
    if (value === Infinity) return FIXED_POINT_16_16_MAX_VALUE;
    if (value === -Infinity) return FIXED_POINT_16_16_MIN_VALUE;
    return Number.isFinite(fallback) ? clampPreciseCoordinate(fallback, 0) : 0;
  }
  const clamped = Math.max(
    FIXED_POINT_16_16_MIN_VALUE,
    Math.min(FIXED_POINT_16_16_MAX_VALUE, value),
  );
  return clamped === 0 ? 0 : clamped;
}

function clampPreciseSpan(value: number, fallback: number): number {
  if (value === Infinity) return FIXED_POINT_16_16_MAX_VALUE;
  const candidate = Number.isFinite(value) && value > 0 ? value : fallback;
  const safe = Number.isFinite(candidate) && candidate > 0 ? candidate : 1;
  return Math.max(FIXED_POINT_16_16_EPSILON, Math.min(FIXED_POINT_16_16_MAX_VALUE, safe));
}

/**
 * Clamp reference-layer precise bounds to finite values within signed 16.16
 * fixed-point limits so canvas rendering and `.aseprite` serialization agree.
 */
export function clampPreciseBounds(bounds: Rect, fallback?: Partial<Rect>): Rect {
  return {
    x: clampPreciseCoordinate(bounds.x, fallback?.x ?? 0),
    y: clampPreciseCoordinate(bounds.y, fallback?.y ?? 0),
    width: clampPreciseSpan(bounds.width, fallback?.width ?? 1),
    height: clampPreciseSpan(bounds.height, fallback?.height ?? 1),
  };
}
