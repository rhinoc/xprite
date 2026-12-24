import { loadStylesheet } from "$/base/theme/load-stylesheet";
import type { UiTheme } from "$/base/theme/theme-definition";
import { macintoshTypography } from "$/base/theme/themes/macintosh/typography";

/**
 * Macintosh theme without inline SVG cursor strings for SSG pages whose stylesheet already
 * declares `:root { --ui-cursor-... }` variables, avoiding ~292 KB of unused cursor XML in JS.
 */
export const macintoshPublicTheme: UiTheme = {
  id: "macintosh",
  label: "Macintosh",
  cursors: {},
  typography: macintoshTypography,
  async loadCjkFonts() {
    const href = (await import("$assets/fonts/macintosh/cjk-fonts.css?url")).default;
    await loadStylesheet(href);
  },
  async load(colorScheme) {
    await import("$assets/fonts/macintosh/fonts.css");
    const { macintoshArtwork } = await import("$/base/theme/themes/macintosh/artwork");
    return macintoshArtwork(colorScheme);
  },
};
