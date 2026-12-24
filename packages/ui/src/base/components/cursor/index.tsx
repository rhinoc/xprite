import type { CSSProperties } from "react";

import { buildCursorScopeStyle, type CursorRole } from "$/base/components/cursor/scope";
import { defaultUiTheme } from "$/base/theme/default-theme";
import type { UiTheme, UiCursorArtwork } from "$/base/theme/theme-definition";

export { CursorProvider } from "$/base/components/cursor/scope";

/** Read artwork from the selected theme for canvas or non-DOM presentations. */
export function getCursorArtwork(
  role: CursorRole,
  theme: UiTheme = defaultUiTheme,
): UiCursorArtwork {
  const artwork = theme.cursors[role];
  if (!artwork) throw new Error(`Theme ${theme.id} has no cursor artwork for ${role}`);
  return artwork;
}

/** Generic UI cursor configuration, also usable on an existing scope element. */
export function cursorScopeStyle({
  native = false,
  scale = 1,
  theme = defaultUiTheme,
  artworkUrl,
}: {
  native?: boolean;
  scale?: number;
  theme?: UiTheme;
  /** Map cursor SVG markup to a URL, e.g. a hashed file; defaults to an inline data URI. */
  artworkUrl?: (svg: string) => string;
}): CSSProperties {
  return buildCursorScopeStyle({ native, scale, theme, artworkUrl });
}
