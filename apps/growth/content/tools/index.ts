import { publicLanguage, PublicLanguage } from "../site/language.ts";
import { TOOL_SPANISH_TEXT } from "./es.ts";
import { TOOL_JAPANESE_TEXT } from "./ja.ts";
import { TOOL_KOREAN_TEXT } from "./ko.ts";
import { TOOL_PORTUGUESE_TEXT } from "./pt-BR.ts";
import { TOOL_RUSSIAN_TEXT } from "./ru.ts";
import { translateWithDictionary } from "./runtime-locale.ts";
import { TOOL_CHINESE_TEXT } from "./zh-CN.ts";

export { ANIMAL_CROSSING_HELP, AnimalCrossingHelpSection } from "./animal-crossing-help.ts";
export { BEADS_HELP, BeadsHelpSection } from "./beads-help.ts";
export { FIX_AI_PIXEL_ART_HELP, FixAiPixelArtHelpSection } from "./fix-ai-pixel-art-help.ts";
export { GIF_SHEET_HELP, GifSheetHelpSection } from "./gif-sheet-help.ts";
export { NORMAL_MAP_HELP, NormalMapHelpSection } from "./normal-map-help.ts";
export { PIXELATE_HELP, PixelateHelpSection } from "./pixelate-help.ts";
export type { ToolHelpContent } from "./help.ts";
export { VIEWER_EXPORT_HELP, ViewerHelpSection } from "./viewer-help.ts";

const TOOL_DICTIONARIES: Readonly<
  Partial<Record<PublicLanguage, Readonly<Record<string, string>>>>
> = {
  [PublicLanguage.SimplifiedChinese]: TOOL_CHINESE_TEXT,
  [PublicLanguage.Japanese]: TOOL_JAPANESE_TEXT,
  [PublicLanguage.Korean]: TOOL_KOREAN_TEXT,
  [PublicLanguage.Russian]: TOOL_RUSSIAN_TEXT,
  [PublicLanguage.BrazilianPortuguese]: TOOL_PORTUGUESE_TEXT,
  [PublicLanguage.Spanish]: TOOL_SPANISH_TEXT,
};

export function translateToolText(source: string, language: string): string {
  const selected = publicLanguage(language);
  return translateWithDictionary(source, selected, TOOL_DICTIONARIES[selected]);
}

/** The visually hidden page heading: the document title without the site name. */
export function toolHeading(tool: { title: string }, language: string): string {
  return translateToolText(tool.title, language).replace(/ \| Xprite$/, "");
}

export {
  ANIMAL_CROSSING_TOOL,
  BEAD_ARTIFACT_ATTRIBUTION,
  BEADS_TOOL,
  EDITOR_TOOL,
  FIX_AI_PIXEL_ART_TOOL,
  GIF_SHEET_TOOL,
  NORMAL_MAP_TOOL,
  PIXELATE_TOOL,
  TOOL_FILE_PRIVACY,
  TOOL_HEADING_ID,
  TOOL_PATHS,
  TOOLS,
  translateToolLabel,
  VIEWER_TOOL,
  type PublicTool,
} from "./catalog.ts";
