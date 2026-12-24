import * as React from "react";

import { getThemeAssets, preloadThemeAssets } from "$/base/components/theme-controls";
import { defaultUiTheme } from "$/base/theme/default-theme";
import { measureThemeText, themeFontHeight } from "$/base/theme/text-metrics";
import { UIProvider as InternalThemeProvider } from "$/base/theme/theme-context";
import type { UiColorScheme as ColorScheme } from "$/base/theme/theme-context";
import type { UiTheme } from "$/base/theme/theme-definition";
import { loadThemeModule, type UiThemeSnapshot } from "$/base/theme/theme-module-loader";
import { exposeUiAssets } from "$/base/theme/ui-assets";
import type { UiAssets } from "$/base/theme/ui-assets";
import { connectStylusPointerRegions } from "$/components/input/stylus-pointer-regions";

export { UiColorScheme } from "$/base/theme/theme-context";
export const measureUiText = measureThemeText;
export const uiFontHeight = themeFontHeight;
export type { UiColorRole, UiThemeSnapshot } from "$/components/theme/themed-provider";

export interface UIProviderProps {
  colorScheme?: ColorScheme;
  /** Independent visual skin. Inherits from the nearest provider; defaults to Aseprite. */
  theme?: UiTheme;
  language?: string;
  /** CSS-only pages can mount before bitmap artwork is loaded. Defaults to true. */
  preloadArtwork?: boolean;
  /** Use the same metadata for server HTML and the first hydration render. */
  initialTheme?: UiThemeSnapshot;
  /** Context only when an ancestor already supplies this theme's CSS variables. */
  scope?: boolean;
  translateKey?: (key: string) => string;
  translateSource?: (source: string) => string;
  children: React.ReactNode;
}

export function UIProvider({ colorScheme, theme = defaultUiTheme, ...props }: UIProviderProps) {
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    return connectStylusPointerRegions(document);
  }, []);
  return <InternalThemeProvider {...props} colorScheme={colorScheme} uiTheme={theme} />;
}

export async function preloadUiAssets(
  colorScheme: ColorScheme,
  language = "en",
  theme: UiTheme = defaultUiTheme,
): Promise<UiAssets> {
  return exposeUiAssets(await preloadThemeAssets(colorScheme, language, theme));
}

export async function loadUiThemeSnapshot(
  colorScheme: ColorScheme,
  theme: UiTheme = defaultUiTheme,
): Promise<UiThemeSnapshot> {
  const module = await loadThemeModule(colorScheme, theme);
  return {
    themeId: theme.id,
    colorScheme,
    definition: module.definition,
    sheetUrl: module.sheetUrl,
    tokens: module.tokens,
  };
}

export function getUiAssets(
  colorScheme: ColorScheme,
  theme: UiTheme = defaultUiTheme,
): UiAssets | undefined {
  const assets = getThemeAssets(colorScheme, theme);
  return assets ? exposeUiAssets(assets) : undefined;
}
