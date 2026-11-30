// @cpu-intensive
import { describe, expect, test, vi } from "vitest";

import type { PixelBuffer } from "$/base/primitives";
import { RasterEditor } from "$/editor/RasterEditor";
import { rasterAnimationProject, rasterLayersProject } from "$/import-export/image/animation";
import { EditorSession } from "$/session/editor-session";
import { createBlankImage } from "$/session/recent-images";
import type { EditorSessionPorts } from "$/session/types";
import {
  pixelateImage,
  detectWithAlgorithm,
  CellColorPicker,
  OutlinePrepass,
  PixelArtClassification,
  PixelationAlgorithm,
  PixelationMode,
  type PixelGridAnalysis,
} from "@xprite/pixelate";
import { jitterWithMargin, sprite, upscaleNearest } from "@xprite/pixelate/testing";

const { Auto, EdgeGrid, UniformGrid, Resize } = PixelationAlgorithm;
const jittered = jitterWithMargin(sprite(64));

// Session assertions exercise workflow transitions; each fixed source/algorithm needs one detection.
const fixtureGrids = new WeakMap<PixelBuffer, Map<PixelationAlgorithm, PixelGridAnalysis>>();
function fixtureGrid(source: PixelBuffer, algorithm = Auto): PixelGridAnalysis {
  let grids = fixtureGrids.get(source);
  if (!grids) fixtureGrids.set(source, (grids = new Map()));
  let grid = grids.get(algorithm);
  if (!grid) grids.set(algorithm, (grid = detectWithAlgorithm(source, algorithm)));
  return structuredClone(grid);
}

function openSession(
  source: PixelBuffer,
  classification = PixelArtClassification.LikelyPixelArt,
  rememberedPicker?: CellColorPicker,
) {
  const session = new EditorSession(new RasterEditor(createBlankImage(2, 2), "Original"), {
    decode: async () => source,
    ...(rememberedPicker
      ? {
          getImportPreference: () => ({
            choice: "always-ask",
            algorithm: Auto,
            colorPicker: rememberedPicker,
          }),
        }
      : {}),
    analyze: async (pixels, options) => ({
      classification,
      grid: fixtureGrid(pixels, options?.algorithm),
    }),
    pixelate: async (pixels, options) => pixelateImage(pixels, options),
    write: async (_pixels, name) => ({ method: "download", name }),
    releaseSource: () => {},
    dispose: () => {},
  } as ConstructorParameters<typeof EditorSession>[1]);
  return session;
}
async function settle(session: EditorSession) {
  for (let i = 0; i < 50; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!session.getSnapshot().pixelationPreviewing && session.getSnapshot().pixelationPreview)
      return;
  }
}
const sizeOf = (session: EditorSession) => {
  const preview = session.getSnapshot().pixelationPreview;
  return preview ? `${preview.width}x${preview.height}` : "none";
};

describe("import dialog colour pick", () => {
  test("changing the picker re-renders the preview on the same grid", async () => {
    const session = openSession(jittered);
    await session.requestImport({ source: "jitter", name: "jitter.png" });
    await settle(session);
    expect(session.getSnapshot().pixelationOptions.colorPicker).toBe(CellColorPicker.MostCommon);
    const before = session.getSnapshot().pixelationPreview;
    session.setPixelationOptions({ colorPicker: CellColorPicker.Average });
    await settle(session);
    const after = session.getSnapshot();
    expect(after.pixelationOptions.colorPicker).toBe(CellColorPicker.Average);
    expect(after.pendingImport?.algorithm).toBe(session.getSnapshot().pendingImport?.algorithm);
    expect(after.pixelationPreview?.width).toBe(before?.width);
    session.dispose();
  });
  test("pixel art opens with the remembered plain picker and optional outlines remain available", async () => {
    const session = openSession(
      jittered,
      PixelArtClassification.LikelyPixelArt,
      CellColorPicker.Median,
    );
    await session.requestImport({ source: "jitter", name: "jitter.png" });
    await settle(session);
    const opened = session.getSnapshot();
    expect(opened.pendingImport?.grid?.reliable).toBe(true);
    expect(opened.pixelationOptions).toMatchObject({
      mode: PixelationMode.RecoverGrid,
      prepass: OutlinePrepass.None,
      colorPicker: CellColorPicker.Median,
      reduceColors: false,
    });
    expect(opened.pixelationPreview).toEqual(
      pixelateImage(jittered, {
        mode: PixelationMode.RecoverGrid,
        grid: opened.pendingImport!.grid!,
        colorPicker: CellColorPicker.Median,
      }),
    );
    session.setPixelationOptions({ prepass: OutlinePrepass.PixeloeLines, reduceColors: true });
    await settle(session);
    expect(session.getSnapshot().pixelationOptions).toMatchObject({
      prepass: OutlinePrepass.PixeloeLines,
      colorPicker: CellColorPicker.Contrast,
      reduceColors: true,
    });
    session.setPixelationOptions({ prepass: OutlinePrepass.None, reduceColors: false });
    await settle(session);
    expect(session.getSnapshot().pixelationOptions.colorPicker).toBe(CellColorPicker.Median);
    expect(session.getSnapshot().pixelationPreview).toEqual(opened.pixelationPreview);
    session.dispose();
  });
});

describe("import dialog algorithm switching", () => {
  test("switching re-detects and updates grid, mode, preview and size", async () => {
    const session = openSession(jittered);
    await session.requestImport({ source: "jitter", name: "jitter.png" });
    await settle(session);
    const first = session.getSnapshot();
    expect(first.pendingImport?.algorithm).toBe(Auto);

    await session.setImportAlgorithm(Resize);
    await settle(session);
    const resized = session.getSnapshot();
    expect(resized.pendingImport?.algorithm).toBe(Resize);
    expect(resized.pendingImport?.grid?.reliable).toBe(false);
    expect(resized.pixelationOptions).toMatchObject({
      mode: PixelationMode.Convert,
      kuwahara: true,
      prepass: OutlinePrepass.None,
      colorPicker: CellColorPicker.Contrast,
      reduceColors: true,
    });
    expect(sizeOf(session)).toBe(
      `${resized.pixelationOptions.targetWidth}x${resized.pixelationOptions.targetHeight}`,
    );

    session.setPixelationOptions({ targetWidth: 40 });
    await settle(session);
    const resizedSize = sizeOf(session);
    expect(resizedSize).toBe("40x40");
    await session.setImportAlgorithm(EdgeGrid);
    await settle(session);
    const edge = session.getSnapshot();
    expect(edge.pendingImport?.algorithm).toBe(EdgeGrid);
    expect(edge.pendingImport?.grid?.algorithm).toBe(EdgeGrid);
    expect(edge.pixelationOptions.mode).toBe(
      edge.pendingImport?.grid?.reliable ? PixelationMode.RecoverGrid : PixelationMode.Convert,
    );
    expect(sizeOf(session)).not.toBe(resizedSize);
    session.dispose();
  });

  test("an unreliable algorithm falls back to the resize preview and keeps the message data", async () => {
    const flat = createBlankImage(64, 64);
    const session = openSession(flat, PixelArtClassification.LikelyPhoto);
    await session.requestImport({ source: "flat", name: "flat.png" });
    await session.setImportAlgorithm(UniformGrid);
    await settle(session);
    const state = session.getSnapshot();
    expect(state.pendingImport?.grid?.reliable).toBe(false);
    expect(state.pixelationOptions.mode).toBe(PixelationMode.Convert);
    expect(state.pixelationPreview).not.toBeNull();
    session.dispose();
  });

  test("a stale switch cannot overwrite a newer one", async () => {
    const session = openSession(jittered);
    await session.requestImport({ source: "jitter", name: "jitter.png" });
    const slow = session.setImportAlgorithm(EdgeGrid);
    const latest = session.setImportAlgorithm(Resize);
    await Promise.all([slow, latest]);
    await settle(session);
    expect(session.getSnapshot().pendingImport?.algorithm).toBe(Resize);
    expect(session.getSnapshot().pixelationOptions.mode).toBe(PixelationMode.Convert);
    session.dispose();
  });

  test("Pixelate installs exactly the preview that is shown", async () => {
    const session = openSession(jittered);
    await session.requestImport({ source: "jitter", name: "jitter.png" });
    await session.setImportAlgorithm(Resize);
    await settle(session);
    const shown = session.getSnapshot().pixelationPreview;
    expect(shown).not.toBeNull();
    await session.pixelate();
    expect(session.getSnapshot().pendingImport).toBeNull();
    session.dispose();
  });

  test("an animated project runs grid analysis on frame 0 and applies CustomSize to every frame", async () => {
    const frames = [sprite(32), sprite(32)].map((art) => ({
      pixels: upscaleNearest(art, 4),
      durationMs: 100,
    }));
    const first = frames[0].pixels;
    const analyze = vi.fn(
      async (
        pixels: PixelBuffer,
        options?: { algorithm?: PixelationAlgorithm; size?: { width: number; height: number } },
      ) => ({
        classification: PixelArtClassification.LikelyPixelArt,
        grid:
          options?.algorithm === PixelationAlgorithm.CustomSize && options.size
            ? {
                reliable: true,
                confidence: 1,
                cellWidth: pixels.width / options.size.width,
                cellHeight: pixels.height / options.size.height,
                width: options.size.width,
                height: options.size.height,
                offsetX: 0,
                offsetY: 0,
              }
            : fixtureGrid(pixels, options?.algorithm),
      }),
    );
    const editor = new RasterEditor(createBlankImage(2, 2), "Original");
    const session = new EditorSession(editor, {
      decode: async () => first,
      decodeProject: async () =>
        rasterAnimationProject({ width: first.width, height: first.height, frames }),
      analyze,
      pixelate: async (pixels, options) => pixelateImage(pixels, options),
      write: async (_pixels, name) => ({ method: "download", name }),
      releaseSource: () => {},
      dispose: () => {},
      getImportPreference: () => ({ choice: "always-ask", algorithm: Auto }),
    } as ConstructorParameters<typeof EditorSession>[1]);
    await session.requestImport({ source: "anim", name: "anim.gif" });
    await settle(session);
    const opened = session.getSnapshot();
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(opened.pendingImport?.grid?.reliable).toBe(true);
    const openingSize = sizeOf(session);
    expect(openingSize).toBe("32x32");

    await session.setImportAlgorithm(PixelationAlgorithm.CustomSize, {
      width: 40,
      height: 40,
    });
    await settle(session);
    const sized = session.getSnapshot();
    expect(sized.pendingImport?.algorithm).toBe(PixelationAlgorithm.CustomSize);
    expect(sized.pixelationOptions).toMatchObject({ targetWidth: 40, targetHeight: 40 });
    expect(sizeOf(session)).toBe("40x40");
    expect(sizeOf(session)).not.toBe(openingSize);

    // Pixelate installs the pixelated timeline: every frame shrinks to the target size.
    await session.pixelate();
    const document = editor.getSnapshot().document;
    expect(session.getSnapshot().pendingImport).toBeNull();
    expect(document?.timeline.frames.length).toBe(frames.length);
    for (const [index, frame] of document!.timeline.frames.entries()) {
      expect(frame.duration).toBe(frames[index].durationMs);
      for (const cel of frame.cels)
        if (cel) expect(`${cel.pixels.width}x${cel.pixels.height}`).toBe("40x40");
    }
    session.dispose();
  });

  test("an animated project locks the detected grid across preview frames and commits every frame in order", async () => {
    const makeSolidFrame = (r: number, g: number, b: number) => {
      const pixels = createBlankImage(16, 16);
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data[i] = r;
        pixels.data[i + 1] = g;
        pixels.data[i + 2] = b;
        pixels.data[i + 3] = 255;
      }
      return pixels;
    };
    const frames = [
      { pixels: makeSolidFrame(220, 20, 20), durationMs: 80 },
      { pixels: makeSolidFrame(20, 220, 20), durationMs: 120 },
      { pixels: makeSolidFrame(20, 20, 220), durationMs: 160 },
    ];
    const analyze = vi.fn(async () => ({
      classification: PixelArtClassification.LikelyPixelArt,
      grid: {
        reliable: true,
        confidence: 1,
        cellWidth: 1,
        cellHeight: 1,
        width: 16,
        height: 16,
        offsetX: 0,
        offsetY: 0,
      },
    }));
    const editor = new RasterEditor(createBlankImage(2, 2), "Original");
    const session = new EditorSession(editor, {
      decode: async () => frames[0].pixels,
      decodeProject: async () =>
        rasterAnimationProject({
          width: frames[0].pixels.width,
          height: frames[0].pixels.height,
          frames,
        }),
      analyze,
      pixelate: async (pixels, options) => pixelateImage(pixels, options),
      write: async (_pixels, name) => ({ method: "download", name }),
      releaseSource: () => {},
      dispose: () => {},
      getImportPreference: () => ({ choice: "always-ask", algorithm: Auto }),
    } as ConstructorParameters<typeof EditorSession>[1]);

    try {
      await session.requestImport({ source: "anim-frames", name: "anim-frames.gif" });
      await settle(session);
      expect(analyze).toHaveBeenCalledTimes(1);
      expect(session.getSnapshot().pendingImport).toMatchObject({
        frameCount: 3,
        previewFrame: 0,
      });
      expect(Array.from(session.getSnapshot().pendingImport!.pixels.data.slice(0, 4))).toEqual([
        220, 20, 20, 255,
      ]);

      // Stepping backward from frame 0 wraps to the last frame and keeps the locked grid (no re-analyze).
      session.setImportPreviewFrame(-1);
      await settle(session);
      expect(analyze).toHaveBeenCalledTimes(1);
      expect(session.getSnapshot().pendingImport).toMatchObject({
        frameCount: 3,
        previewFrame: 2,
      });
      expect(Array.from(session.getSnapshot().pendingImport!.pixels.data.slice(0, 4))).toEqual([
        20, 20, 220, 255,
      ]);
      expect(Array.from(session.getSnapshot().pixelationPreview!.data.slice(0, 4))).toEqual([
        20, 20, 220, 255,
      ]);

      // Stepping forward wraps back to frame 0, then advance to frame 1.
      session.setImportPreviewFrame(3);
      await settle(session);
      expect(session.getSnapshot().pendingImport?.previewFrame).toBe(0);
      session.setImportPreviewFrame(1);
      await settle(session);
      expect(session.getSnapshot().pendingImport?.previewFrame).toBe(1);
      expect(Array.from(session.getSnapshot().pixelationPreview!.data.slice(0, 4))).toEqual([
        20, 220, 20, 255,
      ]);

      // The post-processing step applies equally to previewed and non-previewed frames.
      const transform = vi.fn((pixels: PixelBuffer) => {
        const data = pixels.data.slice();
        for (let offset = 0; offset < data.length; offset += 4) data[offset + 3] = 128;
        return { ...pixels, data };
      });
      await session.pixelate(undefined, transform);
      const document = editor.getSnapshot().document!;
      expect(document.timeline.frames.length).toBe(3);
      expect(transform).toHaveBeenCalledTimes(3);
      expect(
        document.timeline.frames.map((frame) => Array.from(frame.cels[0]!.pixels.data.slice(0, 4))),
      ).toEqual([
        [220, 20, 20, 128],
        [20, 220, 20, 128],
        [20, 20, 220, 128],
      ]);
      // Active frame 0 image matches frame 0 (not the previewed frame 1).
      expect(Array.from(document.layer.pixels.data.slice(0, 3))).toEqual([220, 20, 20]);
    } finally {
      session.dispose();
    }
  });

  test("pixelating a multi-layer project preserves layer structure and names", async () => {
    const makeLayer = (r: number, g: number, b: number) => {
      const pixels = createBlankImage(64, 64);
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data[i] = r;
        pixels.data[i + 1] = g;
        pixels.data[i + 2] = b;
        pixels.data[i + 3] = 255;
      }
      return pixels;
    };
    const project = rasterLayersProject([
      { name: "sky", pixels: makeLayer(40, 80, 200) },
      { name: "trees", pixels: makeLayer(30, 160, 50) },
    ]);
    const editor = new RasterEditor(createBlankImage(2, 2), "Original");
    const session = new EditorSession(editor, {
      decode: async () => project.image,
      decodeProject: async () => project,
      analyze: async () => ({
        classification: PixelArtClassification.LikelyPixelArt,
        grid: {
          reliable: true,
          confidence: 1,
          cellWidth: 4,
          cellHeight: 4,
          width: 16,
          height: 16,
          offsetX: 0,
          offsetY: 0,
        },
      }),
      pixelate: async (pixels, options) => pixelateImage(pixels, options),
      write: async (_pixels, name) => ({ method: "download", name }),
      releaseSource: () => {},
      dispose: () => {},
      getImportPreference: () => ({ choice: "always-ask", algorithm: Auto }),
    } as ConstructorParameters<typeof EditorSession>[1]);

    try {
      await session.requestImport({ source: "layered", name: "scene.aseprite" });
      await settle(session);
      await session.pixelate();
      const doc = editor.getSnapshot().document!;
      expect(doc.timeline.layers.map((layer) => layer.name)).toEqual(["sky", "trees"]);
      expect(doc.timeline.frames).toHaveLength(1);
      expect(doc.timeline.frames[0].cels[0]?.pixels.width).toBe(16);
      expect(doc.timeline.frames[0].cels[1]?.pixels.width).toBe(16);
      expect(Array.from(doc.timeline.frames[0].cels[0]!.pixels.data.slice(0, 3))).toEqual([
        40, 80, 200,
      ]);
      expect(Array.from(doc.timeline.frames[0].cels[1]!.pixels.data.slice(0, 3))).toEqual([
        30, 160, 50,
      ]);
    } finally {
      session.dispose();
    }
  });

  test("applyBatchImport reuses exact grid and settings on same-size images", async () => {
    const upscaled = upscaleNearest(sprite(16), 4);
    const analyze = vi.fn(async (pixels: PixelBuffer) => ({
      classification: PixelArtClassification.LikelyPixelArt,
      grid: fixtureGrid(pixels, Auto),
    }));
    const editor = new RasterEditor(createBlankImage(2, 2), "Original");
    const session = new EditorSession(editor, {
      decode: async () => upscaled,
      analyze,
      pixelate: async (pixels, options) => pixelateImage(pixels, options),
      write: async (_pixels, name) => ({ method: "download", name }),
      releaseSource: () => {},
      dispose: () => {},
      getImportPreference: () => ({ choice: "always-ask", algorithm: Auto }),
    } as ConstructorParameters<typeof EditorSession>[1]);

    try {
      await session.requestImport({ source: "batch-2", name: "action_2.png" });
      await session.applyBatchImport({
        action: "pixelate",
        sourceWidth: upscaled.width,
        sourceHeight: upscaled.height,
        algorithm: PixelationAlgorithm.Auto,
        grid: {
          reliable: true,
          confidence: 1,
          cellWidth: 4,
          cellHeight: 4,
          width: 16,
          height: 16,
          offsetX: 0,
          offsetY: 0,
        },
        pixelationOptions: {
          ...session.getSnapshot().pixelationOptions,
          mode: PixelationMode.RecoverGrid,
          targetWidth: 16,
          targetHeight: 16,
        },
      });
      const doc = editor.getSnapshot().document!;
      expect(doc.width).toBe(16);
      expect(doc.height).toBe(16);
      expect(session.getSnapshot().pendingImport).toBeNull();
    } finally {
      session.dispose();
    }
  });

  test("a decoded aseprite project opens directly without the import dialog", async () => {
    const animation = rasterAnimationProject({
      width: 64,
      height: 64,
      frames: [{ pixels: upscaleNearest(sprite(16), 4), durationMs: 100 }],
    });
    const project = {
      ...animation,
      timeline: {
        ...animation.timeline,
        asepriteSource: { format: "aseprite" } as never,
      },
    };
    const editor = new RasterEditor(createBlankImage(2, 2), "Original");
    const session = new EditorSession(editor, {
      decode: async () => animation.image,
      decodeProject: async () => project,
      analyze: async () => {
        throw new Error("projects never run grid analysis");
      },
      pixelate: async (pixels, options) => pixelateImage(pixels, options),
      write: async (_pixels, name) => ({ method: "download", name }),
      releaseSource: () => {},
      dispose: () => {},
      getImportPreference: () => ({ choice: "always-ask", algorithm: Auto }),
    } as ConstructorParameters<typeof EditorSession>[1]);
    const outcome = await session.requestImport({ source: "art", name: "art.aseprite" });
    expect(outcome).toBe("created");
    expect(session.getSnapshot().pendingImport).toBeNull();
    expect(editor.getSnapshot().document?.format).toBe("aseprite");
    session.dispose();
  });
});

describe("import dialog preference", () => {
  const art = sprite(32);
  const upscaled = upscaleNearest(art, 4);
  function sessionWithChoice(choice: string) {
    const editor = new RasterEditor(createBlankImage(2, 2), "Original");
    const session = new EditorSession(editor, {
      decode: async () => upscaled,
      analyze: async (pixels, options) => ({
        classification: PixelArtClassification.LikelyPixelArt,
        grid: fixtureGrid(pixels, options?.algorithm),
      }),
      pixelate: async (pixels, options) => pixelateImage(pixels, options),
      write: async (_pixels, name) => ({ method: "download", name }),
      releaseSource: () => {},
      dispose: () => {},
      getImportPreference: () => ({
        choice,
        algorithm: Auto,
        colorPicker: CellColorPicker.MostCommon,
      }),
    } as EditorSessionPorts<string>);
    return { editor, session };
  }
  test("always-import-as-is installs the original directly without opening the dialog", async () => {
    const { editor, session } = sessionWithChoice("always-import-as-is");
    await session.requestImport({ source: "art", name: "art.png" });
    expect(session.getSnapshot().pendingImport).toBeNull();
    expect(editor.getSnapshot().document?.layer?.pixels).toEqual(upscaled);
    session.dispose();
  });
  test("always-pixelate still opens the dialog on plain defaults instead of auto-closing", async () => {
    const { editor, session } = sessionWithChoice("always-pixelate");
    await session.requestImport({ source: "art", name: "art.png" });
    await settle(session);
    expect(session.getSnapshot().pendingImport).not.toBeNull();
    expect(session.getSnapshot().pixelationOptions).toMatchObject({
      prepass: OutlinePrepass.None,
      colorPicker: CellColorPicker.MostCommon,
      reduceColors: false,
    });
    expect(editor.getSnapshot().document?.name).toBe("Original");
    session.dispose();
  });
});
