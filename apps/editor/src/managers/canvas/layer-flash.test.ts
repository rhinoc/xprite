import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  buildLayerFlashMask,
  LAYER_FLASH_DURATION_MS,
  layerFlashAlpha,
  LayerFlashTracker,
} from "$/managers/canvas/layer-flash";
import { RasterEditor } from "@xprite/editor-core";

function createTwoLayerEditor() {
  const editor = new RasterEditor(
    { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) },
    "Flash",
  );
  editor.drawing.settings.setSettings({ tool: "pencil", foreground: [255, 0, 0, 255] });
  // Paint pixel (1, 1) on Layer 1
  editor.pointerDown({ x: 1, y: 1 });
  editor.pointerUp();
  // Add Layer 2 and paint pixel (4, 5)
  editor.timeline.addLayer();
  editor.pointerDown({ x: 4, y: 5 });
  editor.pointerUp();
  return editor;
}

describe("layerFlashAlpha", () => {
  it("returns positive opacity within the duration and zero outside", () => {
    assert.equal(layerFlashAlpha(-1), 0);
    assert.ok(layerFlashAlpha(0) > 0);
    assert.ok(layerFlashAlpha(45) > layerFlashAlpha(0));
    assert.ok(layerFlashAlpha(45) > layerFlashAlpha(180));
    assert.equal(layerFlashAlpha(LAYER_FLASH_DURATION_MS), 0);
    assert.equal(layerFlashAlpha(LAYER_FLASH_DURATION_MS + 50), 0);
  });
});

describe("buildLayerFlashMask", () => {
  it("builds a tight white alpha silhouette for the active layer", () => {
    const editor = createTwoLayerEditor();
    editor.timeline.selectLayer(0);
    const doc = editor.getSnapshot().document!;
    const mask = buildLayerFlashMask(doc);
    assert.ok(mask);
    assert.equal(mask.x, 1);
    assert.equal(mask.y, 1);
    assert.equal(mask.pixels.width, 1);
    assert.equal(mask.pixels.height, 1);
    assert.deepEqual(Array.from(mask.pixels.data), [255, 255, 255, 255]);
  });

  it("returns null for hidden or empty layers", () => {
    const editor = createTwoLayerEditor();
    editor.timeline.addLayer();
    assert.equal(buildLayerFlashMask(editor.getSnapshot().document!), null);

    editor.timeline.selectLayer(0);
    editor.timeline.setLayerVisible(false, 0);
    assert.equal(buildLayerFlashMask(editor.getSnapshot().document!), null);
  });

  it("composites visible descendants when a group layer is selected", () => {
    const editor = new RasterEditor(
      { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) },
      "GroupFlash",
    );
    editor.drawing.settings.setSettings({ tool: "pencil", foreground: [0, 128, 255, 255] });
    editor.timeline.addGroup("Group");
    const groupIndex = editor.getSnapshot().document!.timeline!.activeLayer;
    editor.timeline.addLayer("Child");
    editor.pointerDown({ x: 4, y: 5 });
    editor.pointerUp();
    editor.timeline.selectLayer(groupIndex);

    const mask = buildLayerFlashMask(editor.getSnapshot().document!);
    assert.ok(mask);
    assert.equal(mask.x, 4);
    assert.equal(mask.y, 5);
    assert.equal(mask.pixels.width, 1);
    assert.equal(mask.pixels.height, 1);
    assert.deepEqual(Array.from(mask.pixels.data), [255, 255, 255, 255]);
  });
});

describe("LayerFlashTracker", () => {
  it("does not flash on initial document observation, then flashes on layer switch", () => {
    const editor = createTwoLayerEditor();
    const tracker = new LayerFlashTracker();

    assert.equal(tracker.update(editor.getSnapshot(), true, 100), null);

    editor.timeline.selectLayer(0);
    const started = tracker.update(editor.getSnapshot(), true, 200);
    assert.ok(started);
    assert.equal(started.mask.x, 1);
    assert.equal(started.mask.y, 1);
    assert.ok(started.alpha > 0);

    const mid = tracker.update(editor.getSnapshot(), true, 260);
    assert.ok(mid);
    assert.equal(mid.id, started.id);

    const ended = tracker.update(editor.getSnapshot(), true, 200 + LAYER_FLASH_DURATION_MS);
    assert.equal(ended, null);
  });

  it("does not flash when disabled or when persistenceRevision changes (e.g. undo)", () => {
    const editor = createTwoLayerEditor();
    const tracker = new LayerFlashTracker();
    tracker.update(editor.getSnapshot(), true, 0);

    editor.timeline.selectLayer(0);
    assert.equal(tracker.update(editor.getSnapshot(), false, 10), null);

    editor.timeline.selectLayer(1);
    assert.ok(tracker.update(editor.getSnapshot(), true, 20));

    // History mutation should cancel/suppress flash rather than re-triggering.
    editor.history.undo();
    assert.equal(tracker.update(editor.getSnapshot(), true, 40), null);
  });

  it("cancels an active flash when the frame changes on the same layer", () => {
    const editor = createTwoLayerEditor();
    editor.timeline.addFrame(true);
    const tracker = new LayerFlashTracker();
    tracker.update(editor.getSnapshot(), true, 0);

    editor.timeline.selectLayer(0);
    assert.ok(tracker.update(editor.getSnapshot(), true, 10));

    editor.timeline.selectFrame(0);
    assert.equal(tracker.update(editor.getSnapshot(), true, 30), null);
  });
});
