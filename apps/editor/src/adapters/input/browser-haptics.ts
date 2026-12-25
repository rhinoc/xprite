import { HapticFeedbackKind, type HapticsPort } from "$/managers/ports/haptics";

const HAPTIC_MIN_INTERVAL_MS = 65;
const HAPTIC_DURATION_MS: Record<HapticFeedbackKind, number> = {
  [HapticFeedbackKind.Selection]: 10,
  [HapticFeedbackKind.Impact]: 16,
};

export interface BrowserHapticsOptions {
  now?: () => number;
  minIntervalMs?: number;
  vibrate?: ((durationMs: number) => boolean) | null;
  triggerSwitch?: (() => void) | null;
}

function defaultNow(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function isIosTouchEnvironment(): boolean {
  if (typeof navigator === "undefined") return false;
  const userAgent = navigator.userAgent ?? "";
  const platform = navigator.platform ?? "";
  const maxTouchPoints = navigator.maxTouchPoints ?? 0;
  return /iPhone|iPad|iPod/i.test(userAgent) || (/Mac/i.test(platform) && maxTouchPoints > 1);
}

function createIosSwitchHapticTrigger(): (() => void) | null {
  if (typeof document === "undefined" || !isIosTouchEnvironment()) return null;
  let label: HTMLLabelElement | null = null;
  return () => {
    if (!document.body) return;
    if (!label || !label.isConnected) {
      const nextLabel = document.createElement("label");
      nextLabel.setAttribute("aria-hidden", "true");
      nextLabel.style.cssText =
        "position:fixed;top:0;left:0;width:0;height:0;opacity:0;pointer-events:none;overflow:hidden;margin:0;padding:0;border:0;";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.tabIndex = -1;
      input.setAttribute("aria-hidden", "true");
      input.style.cssText =
        "position:absolute;width:0;height:0;opacity:0;pointer-events:none;margin:0;padding:0;border:0;";
      nextLabel.append(input);
      document.body.append(nextLabel);
      label = nextLabel;
    }
    label.click();
  };
}

function defaultVibrate(): ((durationMs: number) => boolean) | null {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return null;
  return (durationMs) => navigator.vibrate(durationMs);
}

/**
 * Browser tactile feedback adapter with cooldown throttling.
 * Uses the standard Vibration API where supported, and lazily falls back to the
 * native switch control on iOS Safari (17.4+/18+) where navigator.vibrate is absent.
 */
export function createBrowserHapticsPort(options: BrowserHapticsOptions = {}): HapticsPort {
  const now = options.now ?? defaultNow;
  const minIntervalMs = options.minIntervalMs ?? HAPTIC_MIN_INTERVAL_MS;
  const vibrate = options.vibrate !== undefined ? options.vibrate : defaultVibrate();
  const triggerSwitch =
    options.triggerSwitch !== undefined
      ? options.triggerSwitch
      : vibrate
        ? null
        : createIosSwitchHapticTrigger();
  let lastTriggeredAt = Number.NEGATIVE_INFINITY;

  return {
    trigger(kind: HapticFeedbackKind) {
      if (!vibrate && !triggerSwitch) return;
      const timestamp = now();
      if (timestamp - lastTriggeredAt < minIntervalMs) return;
      lastTriggeredAt = timestamp;
      try {
        if (vibrate) {
          vibrate(HAPTIC_DURATION_MS[kind]);
          return;
        }
        triggerSwitch?.();
      } catch {
        // Tactile feedback is progressive enhancement and must never break input handling.
      }
    },
  };
}
