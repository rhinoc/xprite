export {
  ThemedUIProvider,
  useUi,
  useUiColorScheme,
  useSystemColorScheme,
  type ThemedUIProviderProps,
  type UiContextValue,
} from "$/components/theme/themed-provider";
export { UIProvider, type UIProviderProps, type UiColorRole } from "$/components/theme/provider";
export { createUiPortal, UiPortalRoot } from "$/components/theme/portal";
export { UiColorScheme } from "$/base/theme/theme-types";

export { asepriteTheme } from "$/base/theme/themes/aseprite";
export { colorFamilyThemes } from "$/base/theme/themes/color-family";
export {
  colorFamilyPalette,
  type ColorFamilyPalette,
} from "$/base/theme/themes/color-family/palette";
export { macintoshTheme } from "$/base/theme/themes/macintosh";
export { macintoshPublicTheme } from "$/base/theme/themes/macintosh/public";
export type {
  UiTheme,
  UiThemeArtwork,
  UiThemeTokens,
  UiCursorArtwork,
} from "$/base/theme/theme-definition";

export { UiFontRenderer } from "$/base/theme/theme-types";
export { FontRole } from "$/base/theme/theme-types";
export type { UiTypography, UiFontDefinition } from "$/base/theme/theme-types";
