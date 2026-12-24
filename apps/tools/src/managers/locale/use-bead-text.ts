import { useMemo } from "react";

import { beadText, type BeadText } from "$/managers/locale/bead-text";
import { useToolLanguage } from "$/managers/locale/tool-language";

/** Keyed copy for the fuse bead tool in the page language. */
export function useBeadText(): BeadText {
  const { language } = useToolLanguage();
  return useMemo(() => beadText(language), [language]);
}
