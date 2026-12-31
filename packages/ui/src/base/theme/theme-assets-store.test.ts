import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ThemeAssetInterruptedError,
  getThemeAssets,
  loadThemeImageForTest,
  preloadThemeAssets,
  reportThemeAssetError,
  subscribeThemeAssets,
} from "$/base/theme/theme-assets-store";
import type { UiTheme } from "$/base/theme/theme-definition";
import { UiColorScheme } from "$/base/theme/theme-types";
import { asepriteTypography } from "$/base/theme/themes/aseprite/typography";
import { macintoshArtwork } from "$/base/theme/themes/macintosh/artwork";

type Outcome = "load" | "error";

function stubBrowser(
  outcomes: Outcome[],
  visibility: () => string,
  options?: { decode?: () => Promise<void> },
) {
  let created = 0;
  let drawCount = 0;
  const visibilityListeners = new Set<() => void>();
  class FakeImage {
    naturalWidth = 4;
    naturalHeight = 4;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    decode = options?.decode;
    set src(_value: string) {
      const outcome = outcomes[created++] ?? "error";
      queueMicrotask(() => (outcome === "load" ? this.onload?.() : this.onerror?.()));
    }
  }
  vi.stubGlobal("Image", FakeImage);
  vi.stubGlobal("document", {
    get visibilityState() {
      return visibility();
    },
    addEventListener(type: string, listener: () => void) {
      if (type === "visibilitychange") visibilityListeners.add(listener);
    },
    removeEventListener(type: string, listener: () => void) {
      if (type === "visibilitychange") visibilityListeners.delete(listener);
    },
    createElement: () => ({
      getContext: () => ({
        drawImage() {
          drawCount++;
        },
        imageSmoothingEnabled: true,
      }),
    }),
  });
  return Object.assign(() => created, {
    drawCount: () => drawCount,
    listenerCount: () => visibilityListeners.size,
    emitVisibilityChange: () => {
      for (const listener of visibilityListeners) listener();
    },
  });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("theme asset image loading", () => {
  it("retries once after a transient failure", async () => {
    const attempts = stubBrowser(["error", "load"], () => "visible");
    const pending = loadThemeImageForTest("/a.png");
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pending).resolves.toBeDefined();
    expect(attempts()).toBe(2);
  });

  it("fails after the single retry", async () => {
    const attempts = stubBrowser(["error", "error"], () => "visible");
    const pending = loadThemeImageForTest("/b.png");
    const assertion = expect(pending).rejects.toThrow("Cannot load theme asset: /b.png");
    await vi.advanceTimersByTimeAsync(1_000);
    await assertion;
    expect(attempts()).toBe(2);
  });

  it("does not report a failure that lands while the page is hiding", async () => {
    stubBrowser(["error", "error"], () => "hidden");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const pending = loadThemeImageForTest("/c.png");
    const caught = pending.catch((reason: unknown) => reason);
    await vi.advanceTimersByTimeAsync(1_000);
    const reason = await caught;
    expect(reason).toBeInstanceOf(ThemeAssetInterruptedError);
    reportThemeAssetError(reason);
    expect(error).not.toHaveBeenCalled();
    reportThemeAssetError(new Error("real failure"));
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("stops after the first attempt when the page starts hiding mid-load", async () => {
    let visibility = "visible";
    const attempts = stubBrowser(["error", "load"], () => visibility);
    const pending = loadThemeImageForTest("/d.png");
    visibility = "hidden";
    const caught = pending.catch((reason: unknown) => reason);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await caught).toBeInstanceOf(ThemeAssetInterruptedError);
    expect(attempts()).toBe(1);
  });

  it("skips image.decode() when the document is hidden so background-tab startup never stalls", async () => {
    const decode = vi.fn(() => new Promise<void>(() => {}));
    const browser = stubBrowser(["load"], () => "hidden", { decode });
    await expect(loadThemeImageForTest("/hidden.png")).resolves.toBeDefined();
    expect(decode).not.toHaveBeenCalled();
    expect(browser.drawCount()).toBe(1);
    expect(browser.listenerCount()).toBe(0);
  });

  it("falls back to direct rasterization if the document becomes hidden while image.decode() is pending", async () => {
    let visibility = "visible";
    let resolveDecode!: () => void;
    const decode = vi.fn(() => new Promise<void>((resolve) => (resolveDecode = resolve)));
    const browser = stubBrowser(["load"], () => visibility, { decode });

    const pending = loadThemeImageForTest("/mid-hide.png");
    await Promise.resolve();
    expect(decode).toHaveBeenCalledTimes(1);
    expect(browser.drawCount()).toBe(0);
    expect(browser.listenerCount()).toBe(1);

    visibility = "hidden";
    browser.emitVisibilityChange();
    await expect(pending).resolves.toBeDefined();
    expect(browser.drawCount()).toBe(1);
    expect(browser.listenerCount()).toBe(0);

    resolveDecode();
    await Promise.resolve();
    expect(browser.drawCount()).toBe(1);
  });

  it("waits for image.decode() while the document remains visible and cleans up its listener", async () => {
    let resolveDecode!: () => void;
    const decode = vi.fn(() => new Promise<void>((resolve) => (resolveDecode = resolve)));
    const browser = stubBrowser(["load"], () => "visible", { decode });

    const pending = loadThemeImageForTest("/visible.png");
    await Promise.resolve();
    expect(decode).toHaveBeenCalledTimes(1);
    expect(browser.drawCount()).toBe(0);
    expect(browser.listenerCount()).toBe(1);

    resolveDecode();
    await expect(pending).resolves.toBeDefined();
    expect(browser.drawCount()).toBe(1);
    expect(browser.listenerCount()).toBe(0);
  });
});

describe("bitmap theme CJK fonts", () => {
  it("loads them in the background for English and notifies text when ready", async () => {
    stubBrowser(["load", "load", "load"], () => "visible");
    const loadFont = vi.fn(async (font: string) => [
      { family: font.split(" ").at(-1), status: "loaded" },
    ]);
    Object.assign(document, { fonts: { load: loadFont } });

    let releaseFonts!: () => void;
    const fontStylesheet = new Promise<void>((resolve) => (releaseFonts = resolve));
    const artwork = macintoshArtwork(UiColorScheme.Light);
    const theme: UiTheme = {
      id: "background-cjk",
      label: "background-cjk",
      cursors: {},
      typography: asepriteTypography,
      load: async () => ({
        ...artwork,
        definition: { ...artwork.definition, typography: asepriteTypography },
      }),
      loadCjkFonts: () => fontStylesheet,
    };

    const initial = await preloadThemeAssets(UiColorScheme.Light, "en", theme);
    expect(initial.cjkFontReady).toBe(false);
    const updated = new Promise<void>((resolve) =>
      subscribeThemeAssets(UiColorScheme.Light, theme, resolve),
    );
    releaseFonts();
    await updated;
    expect(getThemeAssets(UiColorScheme.Light, theme)?.cjkFontReady).toBe(true);
    expect(loadFont).toHaveBeenCalledWith("14px FusionPixel10Aseprite", "图");
    expect(loadFont).toHaveBeenCalledWith("12px FusionPixel12", "图");
  });

  it("completes startup when document.fonts.load rejects with NetworkError", async () => {
    stubBrowser(["load", "load", "load"], () => "visible");
    const loadFont = vi.fn(async () => {
      throw new DOMException("A network error occurred.", "NetworkError");
    });
    Object.assign(document, { fonts: { load: loadFont } });

    const artwork = macintoshArtwork(UiColorScheme.Light);
    const theme: UiTheme = {
      id: "blocked-fonts",
      label: "blocked-fonts",
      cursors: {},
      typography: asepriteTypography,
      load: async () => ({
        ...artwork,
        definition: { ...artwork.definition, typography: asepriteTypography },
      }),
    };

    const assets = await preloadThemeAssets(UiColorScheme.Light, "en", theme);
    expect(assets.sheet).toBeDefined();
    expect(assets.cjkFontReady).toBe(false);
    expect(loadFont).toHaveBeenCalledWith("14px Aseprite");
  });

  it("completes CJK startup with cjkFontReady false when loadCjkFonts rejects", async () => {
    stubBrowser(["load", "load", "load"], () => "visible");
    const loadFont = vi.fn(async () => []);
    Object.assign(document, { fonts: { load: loadFont } });

    const artwork = macintoshArtwork(UiColorScheme.Light);
    const theme: UiTheme = {
      id: "failed-cjk-stylesheet",
      label: "failed-cjk-stylesheet",
      cursors: {},
      typography: asepriteTypography,
      load: async () => ({
        ...artwork,
        definition: { ...artwork.definition, typography: asepriteTypography },
      }),
      loadCjkFonts: async () => {
        throw new Error("Cannot load stylesheet: /assets/cjk-fonts.css");
      },
    };

    const assets = await preloadThemeAssets(UiColorScheme.Light, "zh-CN", theme);
    expect(assets.sheet).toBeDefined();
    expect(assets.cjkFontReady).toBe(false);
  });
});
