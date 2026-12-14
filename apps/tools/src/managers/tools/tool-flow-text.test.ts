import { describe, expect, it } from "vitest";

import { PublicLanguage } from "@xprite/growth-content/language";
import { translateToolText } from "@xprite/growth-content/tools";
import { PIXELATION_METHOD_OPTIONS } from "@xprite/pixelate";

describe("flow tool text", () => {
  it("localizes the adjust and export strings in every locale", () => {
    for (const language of Object.values(PublicLanguage).filter(
      (value) => value !== PublicLanguage.English,
    ))
      for (const key of [
        "Adjust",
        "Export",
        "Export…",
        "Choose an export format",
        "Edit more",
        "Edit this file in Xprite",
      ])
        expect(translateToolText(key, language)).not.toBe(key);
    expect(translateToolText("Adjust", PublicLanguage.SimplifiedChinese)).toBe("调整");
  });
});

describe("pixelate comparison text", () => {
  it("localizes the divider label in every locale", () => {
    for (const language of Object.values(PublicLanguage).filter(
      (value) => value !== PublicLanguage.English,
    ))
      for (const key of [
        "Drag to compare original and result",
        "Pixelated",
        "Restored",
        "Preparing preview…",
      ])
        expect(translateToolText(key, language)).not.toBe(key);
  });
});

const PROPER_ALGORITHM_NAMES = new Set(["Lanczos"]);

describe("pixelate sampling text", () => {
  it("localizes the sampling group and every method in every locale", () => {
    for (const language of Object.values(PublicLanguage).filter(
      (value) => value !== PublicLanguage.English,
    ))
      for (const key of ["Sampling", ...PIXELATION_METHOD_OPTIONS.map((option) => option.label)])
        if (PROPER_ALGORITHM_NAMES.has(key)) {
          expect(translateToolText(key, language), `${language} ${key}`).toBe(key);
        } else {
          expect(translateToolText(key, language), `${language} ${key}`).not.toBe(key);
        }
  });
});
