import * as React from "react";

import {
  paintThemeIcon,
  paintThemePart,
  paintThemeText,
  themeControlSize,
  useThemeAssets,
} from "$/base/components/theme-controls";
import { preloadThemeAssets } from "$/base/theme/theme-assets-store";
import {
  UIProvider as InternalThemeProvider,
  useSystemTheme,
  useTheme,
  type UiColorScheme as ColorScheme,
} from "$/base/theme/theme-context";
import type { UiTheme, UiThemeTokens } from "$/base/theme/theme-definition";
import { themeMetrics } from "$/base/theme/theme-metrics";
import { loadThemeModule, type UiThemeSnapshot } from "$/base/theme/theme-module-loader";
import {
  ThemePart as InternalAtlasPart,
  type AtlasPartName,
  type UiPartName,
} from "$/base/theme/theme-part";
import { centerThemePixel } from "$/base/theme/typography-metrics";
import {
  exposeUiAssets,
  toUiAssetBundle,
  type UiAssets,
  type UiStyle,
} from "$/base/theme/ui-assets";
import { connectStylusPointerRegions } from "$/components/input/stylus-pointer-regions";

export type { UiPartName } from "$/base/theme/theme-part";
export type { UiBitmap } from "$/base/theme/theme-assets-store";
export type { UiColorRole } from "$/base/theme/theme-name-types";
export type { UiAssets, UiStyle } from "$/base/theme/ui-assets";
export type { UiThemeSnapshot } from "$/base/theme/theme-module-loader";

export interface ThemedUIProviderProps {
  colorScheme?: ColorScheme;
  theme: UiTheme;
  language?: string;
  preloadArtwork?: boolean;
  initialTheme?: UiThemeSnapshot;
  scope?: boolean;
  translateKey?: (key: string) => string;
  translateSource?: (source: string) => string;
  children: React.ReactNode;
}

export interface UiContextValue {
  colorScheme: ColorScheme;
  theme: UiTheme;
  tokens: UiThemeTokens;
  style: UiStyle;
  sheetUrl: string;
  language: string;
  translateKey: (key: string) => string;
  translateSource: (source: string) => string;
}

/** Explicit-theme provider that avoids bundling the default Aseprite theme into public apps. */
export function ThemedUIProvider({ colorScheme, theme, ...props }: ThemedUIProviderProps) {
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    return connectStylusPointerRegions(document);
  }, []);
  return <InternalThemeProvider {...props} colorScheme={colorScheme} uiTheme={theme} />;
}

export function useUi(): UiContextValue {
  const {
    colorScheme: scheme,
    uiTheme,
    tokens,
    definition,
    sheetUrl,
    language,
    translateKey,
    translateSource,
  } = useTheme();
  const style = React.useMemo<UiStyle>(
    () => ({
      sheet: definition.sheet,
      dimensions: definition.dimensions,
      colors: definition.colors,
      parts: definition.parts,
      typography: definition.typography,
    }),
    [definition],
  );
  return React.useMemo(
    () => ({
      sheetUrl,
      language,
      translateKey,
      translateSource,
      colorScheme: scheme,
      theme: uiTheme,
      tokens,
      style,
    }),
    [sheetUrl, language, translateKey, translateSource, style, scheme, uiTheme, tokens],
  );
}

export function useUiColorScheme(): ColorScheme {
  return useUi().colorScheme;
}

export function useSystemColorScheme(): ColorScheme {
  return useSystemTheme();
}

export async function preloadThemeUiAssets(
  colorScheme: ColorScheme,
  language: string,
  theme: UiTheme,
): Promise<UiAssets> {
  return exposeUiAssets(await preloadThemeAssets(colorScheme, language, theme));
}

export async function loadThemeSnapshot(
  colorScheme: ColorScheme,
  theme: UiTheme,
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

export function useUiAssets(colorScheme?: ColorScheme): UiAssets | null {
  const assets = useThemeAssets(colorScheme);
  return React.useMemo(() => (assets ? exposeUiAssets(assets) : null), [assets]);
}

const DEFAULT_CHECKER = {
  cellSize: 1,
  light: [192, 192, 192] as const,
  dark: [128, 128, 128] as const,
};

export function useUiChecker() {
  const { definition } = useTheme();
  return definition.controlParts?.canvasSurface?.checker ?? DEFAULT_CHECKER;
}

export function getUiChecker(assets: UiAssets) {
  return assets.style.controlParts?.canvasSurface?.checker ?? DEFAULT_CHECKER;
}

export const centerUiPixel = centerThemePixel;
export const uiControlSize = themeControlSize;
export const uiMetrics = themeMetrics;
export type UiPartProps = Omit<React.ComponentProps<typeof InternalAtlasPart>, "part"> & {
  part: UiPartName;
};

export function UiPart({ part, ...props }: UiPartProps) {
  return <InternalAtlasPart {...props} part={part as AtlasPartName} />;
}

export function paintUiPart(
  context: CanvasRenderingContext2D,
  assets: UiAssets,
  part: UiPartName,
  x: number,
  y: number,
  width: number,
  height: number,
  options?: Parameters<typeof paintThemePart>[7],
) {
  return paintThemePart(context, toUiAssetBundle(assets), part, x, y, width, height, options);
}

export function paintUiIcon(
  context: CanvasRenderingContext2D,
  assets: UiAssets,
  part: UiPartName,
  x: number,
  y: number,
  options?: Parameters<typeof paintThemeIcon>[5],
) {
  return paintThemeIcon(context, toUiAssetBundle(assets), part, x, y, options);
}

export function paintUiText(
  context: CanvasRenderingContext2D,
  assets: UiAssets,
  text: string,
  x: number,
  y: number,
  options?: Parameters<typeof paintThemeText>[5],
) {
  return paintThemeText(context, toUiAssetBundle(assets), text, x, y, options);
}
