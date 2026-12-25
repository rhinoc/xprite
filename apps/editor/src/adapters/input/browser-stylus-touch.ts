import { debugInput } from "$/adapters/input/debug-input-log";

type NativeStylusTouch = Touch & { readonly touchType?: string };

/** Suppress WebKit touch defaults (callout, double-tap zoom, compatibility mouse
 * events, and stylus selection) on the canvas while it owns touch/pen input.
 */
export function connectBrowserStylusTouchDefaults(
  target: HTMLElement,
  shouldPreventDefault: () => boolean,
): () => void {
  const start = (nativeEvent: Event) => {
    const event = nativeEvent as TouchEvent;
    if (!event.cancelable || !shouldPreventDefault()) return;
    event.preventDefault();
    const touches = Array.from(event.changedTouches);
    debugInput("canvas-touch-default-prevented", undefined, {
      eventTimeStamp: event.timeStamp,
      extra: {
        identifiers: touches.map((touch) => touch.identifier),
        touchTypes: touches.map((touch) => (touch as NativeStylusTouch).touchType ?? "direct"),
        defaultPrevented: event.defaultPrevented,
      },
    });
  };
  target.addEventListener("touchstart", start, { passive: false, capture: true });
  return () => target.removeEventListener("touchstart", start, true);
}
