import { loadStylesheet } from "$/base/theme/load-stylesheet";
import fusion8Url from "$assets/fonts/fusion-pixel/fusion-8.woff2?url";
import fusion10AsepriteUrl from "$assets/fonts/fusion-pixel/fusion-10-aseprite.woff2?url";
import fusion10Url from "$assets/fonts/fusion-pixel/fusion-10.woff2?url";
import fusion12Url from "$assets/fonts/fusion-pixel/fusion-12.woff2?url";

import cjkFontsUrl from "$assets/fonts/aseprite/cjk-fonts.css?url";

const ASEPRITE_CJK_FACES = [
  ["FusionPixel10Aseprite", fusion10AsepriteUrl],
  ["FusionPixel10", fusion10Url],
  ["FusionPixel12", fusion12Url],
  ["FusionPixel8", fusion8Url],
] as const;

let asepriteCjkFacesRegistered = false;

/**
 * Register the Aseprite CJK FontFace entries directly so CJK startup downloads the
 * primary woff2 immediately without extra JS/CSS waterfall hops.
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
    for (const [family, url] of ASEPRITE_CJK_FACES) {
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
