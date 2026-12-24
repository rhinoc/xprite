import { renderToString } from "react-dom/server";

import { DesktopAppearance, DesktopManager, DesktopProvider } from "@xprite/site-shell";
import { macintoshTheme, UiColorScheme, useUi } from "@xprite/ui";
import { loadThemeSnapshot } from "@xprite/ui/assets";
import { cursorScopeStyle } from "@xprite/ui/cursor";

/** Cursor variables for the page stylesheet; fragments omit them so each one stays small. */
export function publicCursorVariables(artworkUrl: (svg: string) => string) {
  return cursorScopeStyle({ theme: macintoshTheme, artworkUrl }) as Record<string, string>;
}

function captureThemeTokens(
  appearance: DesktopAppearance.Light | DesktopAppearance.Dark,
  initialTheme: Awaited<ReturnType<typeof loadThemeSnapshot>>,
): Record<string, string> {
  let captured: Record<string, string | undefined> = {};
  function Capture() {
    captured = useUi().tokens;
    return null;
  }
  renderToString(
    <DesktopProvider
      manager={new DesktopManager(undefined, { appearance })}
      theme={macintoshTheme}
      language="en"
      initialTheme={initialTheme}
      preloadArtwork={false}
      scope={false}
      cursorVariables={false}
    >
      <Capture />
    </DesktopProvider>,
  );
  return Object.fromEntries(
    Object.entries(captured).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

function formatDeclarations(entries: readonly [string, string][]): string {
  return entries.map(([name, value]) => `${name}:${value}`).join(";");
}

/**
 * Shared stylesheet for the page theme scope in both appearances, matching both `<html data-ui-theme>`
 * and the inner theme container so pages do not need a second redundant `/theme/macintosh.css` link.
 */
function buildThemeStylesheet(
  lightTokens: Record<string, string>,
  darkTokens: Record<string, string>,
): string {
  const shared: [string, string][] = [];
  const lightOnly: [string, string][] = [["color-scheme", "light"]];
  const darkOnly: [string, string][] = [["color-scheme", "dark"]];
  for (const name of new Set([...Object.keys(lightTokens), ...Object.keys(darkTokens)])) {
    const light = lightTokens[name];
    const dark = darkTokens[name];
    if (light !== undefined && light === dark) {
      shared.push([name, light]);
    } else {
      if (light !== undefined) lightOnly.push([name, light]);
      if (dark !== undefined) darkOnly.push([name, dark]);
    }
  }
  const lightSelector = `[data-ui-theme="${macintoshTheme.id}"][data-ui-appearance="${UiColorScheme.Light}"]`;
  const darkSelector = `[data-ui-theme="${macintoshTheme.id}"][data-ui-appearance="${UiColorScheme.Dark}"]`;
  const rules: string[] = [];
  if (shared.length) rules.push(`${lightSelector},${darkSelector}{${formatDeclarations(shared)}}`);
  if (lightOnly.length) rules.push(`${lightSelector}{${formatDeclarations(lightOnly)}}`);
  if (darkOnly.length) rules.push(`${darkSelector}{${formatDeclarations(darkOnly)}}`);
  return rules.join("\n");
}

export async function prepareMacintoshThemeStylesheet() {
  const themes = {
    [UiColorScheme.Light]: await loadThemeSnapshot(UiColorScheme.Light, macintoshTheme),
    [UiColorScheme.Dark]: await loadThemeSnapshot(UiColorScheme.Dark, macintoshTheme),
  };
  const themeStylesheet = buildThemeStylesheet(
    captureThemeTokens(DesktopAppearance.Light, themes[UiColorScheme.Light]),
    captureThemeTokens(DesktopAppearance.Dark, themes[UiColorScheme.Dark]),
  );
  return { themes, themeStylesheet };
}
