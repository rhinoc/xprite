import { loadStylesheet } from "$/base/theme/load-stylesheet";
import { buildAsepriteCjkUnicodeRanges } from "$/base/theme/themes/aseprite/cjk-font-ranges";
import fusion8Url from "$assets/fonts/fusion-pixel/fusion-8.woff2?url";
import fusion10AsepriteUiUrl from "$assets/fonts/fusion-pixel/fusion-10-aseprite-ui.woff2?url";
import fusion10AsepriteUrl from "$assets/fonts/fusion-pixel/fusion-10-aseprite.woff2?url";
import fusion10Url from "$assets/fonts/fusion-pixel/fusion-10.woff2?url";
import fusion12Url from "$assets/fonts/fusion-pixel/fusion-12.woff2?url";

import cjkFontsUrl from "$assets/fonts/aseprite/cjk-fonts.css?url";

const ASEPRITE_EXTRA_CJK_FACES = [
  ["FusionPixel10", fusion10Url],
  ["FusionPixel12", fusion12Url],
  ["FusionPixel8", fusion8Url],
] as const;

let asepriteCjkFacesRegistered = false;

/**
 * Register the Aseprite CJK FontFace entries directly with a compact UI-glyph subset
 * (~45 KB) and its disjoint full-font complement so CJK startup only waits on UI glyphs
 * while rare characters load seamlessly on demand.
 */
export async function ensureAsepriteCjkFonts(): Promise<void> {
  if (
    typeof FontFace === "function" &&
    typeof document !== "undefined" &&
    document.fonts &&
    typeof document.fonts.add === "function"
  ) {
    if (asepriteCjkFacesRegistered) return;
    asepriteCjkFacesRegistered = true;
    const { ui, ext } = buildAsepriteCjkUnicodeRanges();
    document.fonts.add(
      new FontFace("FusionPixel10Aseprite", `url(${fusion10AsepriteUiUrl}) format("woff2")`, {
        style: "normal",
        weight: "400",
        display: "swap",
        unicodeRange: ui,
      }),
    );
    document.fonts.add(
      new FontFace("FusionPixel10Aseprite", `url(${fusion10AsepriteUrl}) format("woff2")`, {
        style: "normal",
        weight: "400",
        display: "swap",
        unicodeRange: ext,
      }),
    );
    for (const [family, url] of ASEPRITE_EXTRA_CJK_FACES) {
      document.fonts.add(
        new FontFace(family, `url(${url}) format("woff2")`, {
          style: "normal",
          weight: "400",
          display: "swap",
        }),
      );
    }
    return;
  }
  await loadStylesheet(cjkFontsUrl);
}
