import { describe, expect, it, vi } from "vitest";

import { PixelationManager, restoresPixels } from "$/managers/pixelation/pixelation-manager";
import type { PixelationPort } from "$/managers/ports/pixelation";
import {
  CellColorPicker,
  OutlinePrepass,
  PixelationAlgorithm,
  PixelationMode,
} from "@xprite/pixelate";

const image = (width: number, height: number) => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4).fill(255),
});
function port(): PixelationPort {
  return {
    readWheel: () => ({ precise: false, magnify: false, zoom: false, shift: false, unit: 1 }),
    paletteResources: () => ({ choices: [] }),
    detectGrid: async () => ({ width: 1, height: 1, reliable: false }) as never,
    read: async () => image(8, 6),
    example: async () => new File([], "example.png"),
    convert: vi.fn(async () => image(4, 3)),
    save: async () => {},
    edit: async () => {},
    prepare: vi.fn(),
    dispose: () => {},
  };
}

describe("pixelate tool preview", () => {
  it("shares one viewport and refits for every opened file", async () => {
    const manager = new PixelationManager(port());
    expect(manager.getSnapshot().identity).toBe(0);
    await manager.open(new File([], "a.png"));
    expect(manager.getSnapshot()).toMatchObject({ identity: 1, converting: false });
    expect(manager.getSnapshot().result).toMatchObject({ width: 4, height: 3 });
    await manager.open(new File([], "b.png"));
    expect(manager.getSnapshot().identity).toBe(2);
    expect(manager.navigation.getSnapshot().zoom).toBe(1);
    manager.dispose();
  });
  it("blanks the result while a changed setting is converting", async () => {
    const manager = new PixelationManager(port());
    await manager.open(new File([], "a.png"));
    manager.changeSettings({ removeNoise: true });
    expect(manager.getSnapshot()).toMatchObject({ result: null, converting: true });
    manager.dispose();
  });
  it("finds pixels with the chosen algorithm, like the import dialog", async () => {
    const detectGrid = vi.fn(async (_image, algorithm, size) => ({
      width: size?.width ?? 4,
      height: size?.height ?? 3,
      cellWidth: 2,
      cellHeight: 2,
      offsetX: 0,
      offsetY: 0,
      confidence: 1,
      reliable: algorithm !== PixelationAlgorithm.Resize,
    }));
    const manager = new PixelationManager({ ...port(), detectGrid: detectGrid as never });
    await manager.open(new File([], "a.png"));
    await manager.changeAlgorithm(PixelationAlgorithm.CustomSize, { width: 4, height: 3 });
    expect(detectGrid).toHaveBeenLastCalledWith(expect.anything(), PixelationAlgorithm.CustomSize, {
      width: 4,
      height: 3,
    });
    expect(manager.getSnapshot()).toMatchObject({
      algorithm: PixelationAlgorithm.CustomSize,
      converting: false,
    });
    expect(manager.getSnapshot().settings.mode).toBe(PixelationMode.RecoverGrid);
    await manager.changeAlgorithm(PixelationAlgorithm.Resize);
    expect(manager.getSnapshot().settings.mode).toBe(PixelationMode.Convert);
    manager.dispose();
  });
  it("opens detected pixel art directly in grid-recovery restore mode without a hidden PixelOE pre-pass", async () => {
    const detectGrid = async () => ({
      width: 4,
      height: 3,
      cellWidth: 2,
      cellHeight: 2,
      offsetX: 0,
      offsetY: 0,
      confidence: 1,
      reliable: true,
    });
    const manager = new PixelationManager({ ...port(), detectGrid: detectGrid as never });
    await manager.open(new File([], "art.png"));
    expect(manager.getSnapshot().settings).toMatchObject({
      mode: PixelationMode.RecoverGrid,
      prepass: OutlinePrepass.None,
      colorPicker: CellColorPicker.TwoStage,
      reduceColors: true,
    });
    expect(restoresPixels(manager.getSnapshot())).toBe(true);
    manager.changeSettings({ prepass: OutlinePrepass.PixeloeLines });
    expect(restoresPixels(manager.getSnapshot())).toBe(false);
    manager.dispose();
  });
  it("keeps the automatic palette for the menu while a preset is loaded at the same settings", async () => {
    const red = { width: 1, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255]) };
    const manager = new PixelationManager({ ...port(), convert: vi.fn(async () => red) });
    await manager.open(new File([], "a.png"));
    const settled = () => vi.waitFor(() => expect(manager.getSnapshot().converting).toBe(false));
    manager.changeSettings({ reduceColors: true, maxColors: 8 });
    await settled();
    const automatic = manager.getSnapshot().palettePreview;
    expect(automatic).toEqual([[255, 0, 0, 255]]);
    manager.changeSettings({ palette: [[0, 0, 255, 255]], paletteName: "Blue" });
    await settled();
    expect(manager.getSnapshot().palettePreview).toBe(automatic);
    // Anything else changing under the preset leaves the automatic palette unknown.
    manager.changeSettings({ removeNoise: true });
    await settled();
    expect(manager.getSnapshot().palettePreview).toEqual([]);
    manager.changeSettings({ palette: null, paletteName: "" });
    await settled();
    expect(manager.getSnapshot().palettePreview).toEqual([[255, 0, 0, 255]]);
    manager.dispose();
  });
  it("shows the example opening while it downloads, and keeps only the last one asked for", async () => {
    const downloads: ((file: File) => void)[] = [];
    const read = vi.fn(async (_file: File) => image(8, 6));
    const pixelation = {
      ...port(),
      read,
      example: () => new Promise<File>((resolve) => downloads.push(resolve)),
    };
    const manager = new PixelationManager(pixelation);
    const first = manager.openExample();
    // Feedback (and disabled Open buttons) from the click on, not only once the file is in.
    expect(manager.getSnapshot()).toMatchObject({ loading: true, error: null });
    expect(pixelation.prepare).toHaveBeenCalledTimes(1);
    const second = manager.openExample();
    downloads[1](new File([], "second.jpg"));
    await second;
    downloads[0](new File([], "first.jpg"));
    await first;
    expect(read).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot()).toMatchObject({ name: "second.jpg", loading: false });

    const cleared = manager.openExample();
    manager.clear();
    downloads[2](new File([], "late.jpg"));
    await cleared;
    expect(manager.getSnapshot()).toMatchObject({ source: null, loading: false, name: "" });
    manager.dispose();
  });
  it("reports an unavailable example and leaves the opening state", async () => {
    const manager = new PixelationManager({
      ...port(),
      example: async () => {
        throw new Error("The example is unavailable.");
      },
    });
    await manager.openExample();
    expect(manager.getSnapshot()).toMatchObject({
      loading: false,
      error: "The example is unavailable.",
    });
    manager.dispose();
  });

  it("applies a deep-link palette slug on open and ignores unknown slugs", async () => {
    const blue = [[0, 0, 255, 255]] as const;
    const choices = [
      {
        id: "builtin:wplace",
        name: "Wplace map",
        colors: blue.map((color) => [...color]),
        source: "builtin",
      },
    ];
    const manager = new PixelationManager(
      { ...port(), paletteResources: () => ({ choices: choices as never }) },
      { paletteSlug: "wplace" },
    );
    expect(manager.getSnapshot().settings).toMatchObject({
      paletteName: "Wplace map",
      reduceColors: true,
    });
    await manager.open(new File([], "a.png"));
    expect(manager.getSnapshot().settings).toMatchObject({
      paletteName: "Wplace map",
      reduceColors: true,
      palette: [[0, 0, 255, 255]],
    });
    manager.dispose();

    const ignored = new PixelationManager(
      { ...port(), paletteResources: () => ({ choices: choices as never }) },
      { paletteSlug: "not-a-real-palette" },
    );
    expect(ignored.getSnapshot().settings.palette).toBeNull();
    await ignored.open(new File([], "a.png"));
    expect(ignored.getSnapshot().settings.palette).toBeNull();
    ignored.dispose();
  });
  it("keeps the deep-link palette across clear until the user picks another", async () => {
    const choices = [
      {
        id: "builtin:wplace",
        name: "Wplace map",
        colors: [[1, 2, 3, 255]],
        source: "builtin",
      },
    ];
    const manager = new PixelationManager(
      { ...port(), paletteResources: () => ({ choices: choices as never }) },
      { paletteSlug: "wplace" },
    );
    await manager.open(new File([], "a.png"));
    manager.clear();
    expect(manager.getSnapshot().settings.paletteName).toBe("Wplace map");
    await manager.open(new File([], "b.png"));
    expect(manager.getSnapshot().settings.paletteName).toBe("Wplace map");
    manager.changeSettings({ palette: null, paletteName: "" });
    await vi.waitFor(() => expect(manager.getSnapshot().converting).toBe(false));
    manager.clear();
    await manager.open(new File([], "c.png"));
    expect(manager.getSnapshot().settings.palette).toBeNull();
    manager.dispose();
  });
  it("caches grid detection per algorithm for the current image and clears it on next open", async () => {
    const detectGrid = vi.fn(async (_image, algorithm = PixelationAlgorithm.Auto, size) => ({
      width: size?.width ?? 4,
      height: size?.height ?? 3,
      cellWidth: 2,
      cellHeight: 2,
      offsetX: 0,
      offsetY: 0,
      confidence: 1,
      reliable: true,
      algorithm,
    }));
    const manager = new PixelationManager({ ...port(), detectGrid: detectGrid as never });
    await manager.open(new File([], "art.png"));
    expect(detectGrid).toHaveBeenCalledTimes(1);
    await manager.changeAlgorithm(PixelationAlgorithm.CustomSize, { width: 4, height: 3 });
    expect(detectGrid).toHaveBeenCalledTimes(2);
    // Switching back to Auto reuses the cached detection for the same image.
    await manager.changeAlgorithm(PixelationAlgorithm.Auto);
    expect(detectGrid).toHaveBeenCalledTimes(2);
    // Opening a new file clears the per-image cache.
    await manager.open(new File([], "art-2.png"));
    expect(detectGrid).toHaveBeenCalledTimes(3);
    manager.dispose();
  });
  it("skips blocking grid detection on open when detectOnOpen is false and runs it on demand", async () => {
    const detectGrid = vi.fn(async () => ({
      width: 4,
      height: 3,
      cellWidth: 2,
      cellHeight: 2,
      offsetX: 0,
      offsetY: 0,
      confidence: 1,
      reliable: true,
      algorithm: PixelationAlgorithm.Auto,
    }));
    const manager = new PixelationManager(
      { ...port(), detectGrid: detectGrid as never },
      { detectOnOpen: false },
    );
    await manager.open(new File([], "photo.png"));
    expect(detectGrid).not.toHaveBeenCalled();
    expect(manager.getSnapshot().settings.mode).toBe(PixelationMode.Convert);
    await manager.changeAlgorithm(PixelationAlgorithm.Auto);
    expect(detectGrid).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot().settings.mode).toBe(PixelationMode.RecoverGrid);
    manager.dispose();
  });
});
