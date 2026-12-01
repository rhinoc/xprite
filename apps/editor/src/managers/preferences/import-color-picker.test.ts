import { describe, expect, it } from "vitest";

import {
  CellColorPicker,
  importPreferenceOf,
  normalizeFilePreferences,
} from "$/managers/preferences/file-preferences";

describe("remembered import picks", () => {
  it("keeps a known colour picker and falls back for anything else", () => {
    expect(normalizeFilePreferences({ importColorPicker: "median" }).importColorPicker).toBe(
      CellColorPicker.Median,
    );
    expect(normalizeFilePreferences({ importColorPicker: "bogus" }).importColorPicker).toBe(
      CellColorPicker.MostCommon,
    );
    expect(normalizeFilePreferences(undefined).importColorPicker).toBe(CellColorPicker.MostCommon);
  });
  it("asks by default, allows silent import only for Keep as is, and heals saved silent pixelate", () => {
    expect(normalizeFilePreferences(undefined).importAsk).toBe(true);
    const legacy = normalizeFilePreferences({ importDialogChoice: "always-import-as-is" });
    expect([legacy.importAsk, legacy.importLastAction]).toEqual([false, "import-as-is"]);
    const pixelate = normalizeFilePreferences({ importDialogChoice: "always-pixelate" });
    expect([pixelate.importAsk, pixelate.importLastAction]).toEqual([true, "pixelate"]);
    const stuckPixelate = normalizeFilePreferences({
      importAsk: false,
      importLastAction: "pixelate",
    });
    expect([stuckPixelate.importAsk, stuckPixelate.importLastAction]).toEqual([true, "pixelate"]);
    const fixPixelArt = normalizeFilePreferences({
      importAsk: false,
      importLastAction: "fix-pixel-art",
    });
    expect([fixPixelArt.importAsk, fixPixelArt.importLastAction]).toEqual([true, "fix-pixel-art"]);
    expect(normalizeFilePreferences({ importDialogChoice: "always-ask" }).importAsk).toBe(true);
  });
  it("gives the session always-import-as-is only when asking is off for originals", () => {
    const base = normalizeFilePreferences({
      importPixelationAlgorithm: "edge-grid",
      importColorPicker: "average",
      importLastAction: "pixelate",
    });
    expect(importPreferenceOf(base)).toEqual({
      choice: "always-ask",
      action: "pixelate",
      algorithm: "edge-grid",
      colorPicker: "average",
    });
    expect(importPreferenceOf({ ...base, importAsk: false }).choice).toBe("always-ask");
    expect(
      importPreferenceOf({ ...base, importAsk: false, importLastAction: "import-as-is" }).choice,
    ).toBe("always-import-as-is");
  });
});
