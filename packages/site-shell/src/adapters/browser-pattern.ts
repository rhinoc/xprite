import { PATTERNS, patternColorImage } from "@xprite/ui";

import type { DesktopPreferences } from "../managers/desktop";
import { DESKTOP_PATTERN_IMAGE_KEY } from "../startup";

/** Compute and cache the overridden pattern image; importing @xprite/ui Pattern also loads pattern CSS. */
export function applyBrowserPattern(preferences: DesktopPreferences) {
  const pattern = PATTERNS.find((entry) => entry.id === preferences.pattern);
  const image =
    pattern &&
    patternColorImage(pattern, preferences.patternForeground, preferences.patternBackground);
  if (image) document.documentElement.style.setProperty("--ui-pattern-override-image", image);
  else document.documentElement.style.removeProperty("--ui-pattern-override-image");
  // The startup script paints this image before load, so pages do not inline every template.
  try {
    if (image)
      localStorage.setItem(
        DESKTOP_PATTERN_IMAGE_KEY,
        JSON.stringify({ pattern: preferences.pattern, image }),
      );
    else localStorage.removeItem(DESKTOP_PATTERN_IMAGE_KEY);
  } catch {
    // Without storage the pattern still applies once this script runs.
  }
}
