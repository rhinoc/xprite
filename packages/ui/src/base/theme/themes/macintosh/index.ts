import { loadStylesheet } from "$/base/theme/load-stylesheet";
import type { UiTheme } from "$/base/theme/theme-definition";
import { asepriteCursors } from "$/base/theme/themes/aseprite/cursors";
import { macintoshTypography } from "$/base/theme/themes/macintosh/typography";

import macintoshCjkFontsUrl from "$assets/fonts/macintosh/cjk-fonts.css?url";

export const macintoshTheme: UiTheme = {
  id: "macintosh",
  label: "Macintosh",
  cursors: asepriteCursors,
  typography: macintoshTypography,
  loadCjkFonts: () => loadStylesheet(macintoshCjkFontsUrl),
  async load(colorScheme) {
    const [, { macintoshArtwork }] = await Promise.all([
      import("$assets/fonts/macintosh/fonts.css"),
      import("$/base/theme/themes/macintosh/artwork"),
    ]);
    return macintoshArtwork(colorScheme);
  },
};
