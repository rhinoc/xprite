import { defaultUiTheme } from "$/base/theme/default-theme";
import type { UiStyleDefinition } from "$/base/theme/theme-context";
import { FontRole } from "$/base/theme/theme-types";
import { measureTypographyText, typographyFontHeight } from "$/base/theme/typography-metrics";

export { centerThemePixel, isCjkGlyph, useThemeText } from "$/base/theme/typography-metrics";

export function measureThemeText(
  text: string,
  font: FontRole = FontRole.Primary,
  scale = 2,
  typography: UiStyleDefinition["typography"] = defaultUiTheme.typography,
  cjkAdvance?: number,
) {
  return measureTypographyText(text, font, scale, typography, cjkAdvance);
}

export function themeFontHeight(
  font: FontRole = FontRole.Primary,
  scale = 2,
  typography: UiStyleDefinition["typography"] = defaultUiTheme.typography,
) {
  return typographyFontHeight(font, scale, typography);
}
