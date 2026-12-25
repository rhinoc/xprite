import { describe, expect, it } from "vitest";

import { RasterEditor } from "$/editor/RasterEditor";
import { defaultOnionSkinSettings } from "$/timeline/animation-options";
import { OnionSkinLayerCache, renderOnionSkinViewport } from "$/timeline/onion-skin";
import { renderTimelineFrame, type SpriteTimeline } from "$/timeline/timeline";

const rgba = (r: number, g: number, b: number, a: number) => ({
  width: 1,
  height: 1,
  data: new Uint8ClampedArray([r, g, b, a]),
});

const cel = (x: number, y: number, color: [number, number, number, number]) => ({
  pixels: rgba(...color),
  x,
  y,
  opacity: 255,
  zIndex: 0,
});

function multiFrameTimeline(): SpriteTimeline {
  return {
    layers: [
      { id: "bg", name: "Background", flags: 15, visible: true, locked: false, opacity: 255 },
      { id: "fg", name: "Sprite", flags: 3, visible: true, locked: false, opacity: 255 },
    ],
    frames: [
      { duration: 100, cels: [cel(0, 0, [30, 30, 30, 255]), cel(0, 0, [255, 0, 0, 255])] },
      { duration: 100, cels: [cel(0, 0, [30, 30, 30, 255]), cel(1, 0, [0, 255, 0, 255])] },
      { duration: 100, cels: [cel(0, 0, [30, 30, 30, 255]), cel(2, 0, [0, 0, 255, 255])] },
    ],
    activeFrame: 1,
    activeLayer: 1,
  };
}

describe("OnionSkinLayerCache and dirty-rect compositing", () => {
  it("matches renderOnionSkinViewport across behind, in-front, and linked-cel updates", () => {
    const view = { x: 0, y: 0, width: 3, height: 1, zoom: 1 };
    const cache = new OnionSkinLayerCache();
    const t = multiFrameTimeline();
    const behind = { ...defaultOnionSkinSettings, active: true, position: "behind" as const };
    const inFront = { ...defaultOnionSkinSettings, active: true, position: "in-front" as const };

    // First render populates cache, second render hits cache; both match uncached reference.
    expect(cache.render(t, view, behind).data).toEqual(
      renderOnionSkinViewport(t, view, behind).data,
    );
    expect(cache.render(t, view, behind).data).toEqual(
      renderOnionSkinViewport(t, view, behind).data,
    );
    expect(cache.render(t, view, inFront).data).toEqual(
      renderOnionSkinViewport(t, view, inFront).data,
    );
    expect(cache.render(t, view, inFront).data).toEqual(
      renderOnionSkinViewport(t, view, inFront).data,
    );

    // Linked cel shared between active frame and ghost frame must reflect in-place pixel edits.
    const sharedPixels = rgba(0, 255, 0, 255);
    t.frames[0].cels[1] = { pixels: sharedPixels, x: 0, y: 0, opacity: 255, zIndex: 0 };
    t.frames[1].cels[1] = { pixels: sharedPixels, x: 1, y: 0, opacity: 255, zIndex: 0 };
    expect(cache.render(t, view, behind).data).toEqual(
      renderOnionSkinViewport(t, view, behind).data,
    );
    sharedPixels.data.set([255, 255, 0, 255]);
    expect(cache.render(t, view, behind).data).toEqual(
      renderOnionSkinViewport(t, view, behind).data,
    );
  });

  it("matches full renderTimelineFrame when updating a dirty rect across composed groups", () => {
    const t: SpriteTimeline = {
      composeGroups: true,
      layers: [
        {
          id: "g1",
          name: "Group",
          kind: "group",
          flags: 3,
          visible: true,
          locked: false,
          opacity: 180,
        },
        {
          id: "l1",
          name: "Layer 1",
          parentId: "g1",
          flags: 3,
          visible: true,
          locked: false,
          opacity: 255,
        },
        { id: "l2", name: "Layer 2", flags: 3, visible: true, locked: false, opacity: 200 },
      ],
      frames: [
        {
          duration: 100,
          cels: [
            null,
            {
              pixels: { width: 4, height: 4, data: new Uint8ClampedArray(4 * 4 * 4).fill(120) },
              x: 0,
              y: 0,
              opacity: 255,
              zIndex: 0,
            },
            {
              pixels: { width: 4, height: 4, data: new Uint8ClampedArray(4 * 4 * 4).fill(60) },
              x: 0,
              y: 0,
              opacity: 255,
              zIndex: 0,
            },
          ],
        },
      ],
      activeFrame: 0,
      activeLayer: 1,
    };
    const composite = renderTimelineFrame(t, 4, 4, 0);
    // Mutate pixel (2, 1) on layer 1 and update only dirty rect (2, 1, 1, 1).
    const celPixels = t.frames[0].cels[1]!.pixels.data;
    const offset = (1 * 4 + 2) * 4;
    celPixels.set([240, 80, 40, 255], offset);
    renderTimelineFrame(t, 4, 4, 0, undefined, true, {
      target: composite,
      bounds: { x: 2, y: 1, width: 1, height: 1 },
    });
    expect(composite.data).toEqual(renderTimelineFrame(t, 4, 4, 0).data);
  });

  it("does not throw in previewDisplayRaster for oversized sprites with onion skin active", () => {
    const editor = new RasterEditor();
    const t: SpriteTimeline = {
      layers: [{ id: "l1", name: "Layer 1", flags: 3, visible: true, locked: false, opacity: 255 }],
      frames: [
        { duration: 100, cels: [cel(0, 0, [255, 0, 0, 255])] },
        { duration: 100, cels: [cel(1, 0, [0, 255, 0, 255])] },
      ],
      activeFrame: 1,
      activeLayer: 0,
    };
    editor.document.loadTimeline(t, 5000, 4000);
    editor.timeline.setOnionSkin({ active: true });
    expect(() => editor.canvas.previewDisplayRaster()).not.toThrow();
  });

  it("preserves document tile selection when syncing split-pane tool preferences", () => {
    const a = new RasterEditor();
    const b = new RasterEditor();
    a.drawing.settings.setSettings({ tool: "eyedropper", selectedTile: 5, backgroundTile: 7 });
    b.drawing.settings.setSettings({ tool: "pencil", selectedTile: 2, backgroundTile: 3 });

    b.drawing.settings.applyPreferences(a.drawing.settings.capturePreferences(), {
      preserveDocumentState: true,
    });
    expect(b.getSnapshot().settings.tool).toBe("eyedropper");
    expect(b.getSnapshot().settings.selectedTile).toBe(2);
    expect(b.getSnapshot().settings.backgroundTile).toBe(3);
  });
});
