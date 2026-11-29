import assert from "node:assert/strict";

import { describe, it } from "vitest";

import type { PixelBuffer, PixelMask } from "$/base/primitives";
import { RasterEditor } from "$/editor/RasterEditor";
import {
  buildPhaseMaskFromSelection,
  canStorePhaseLayer,
  createPhaseMapProject,
  createPhaseProject,
  extractPhaseSceneInputs,
  inferLayerPhaseRole,
  listPhaseSourceLayers,
  PhaseDocumentError,
  PhaseDocumentErrorCode,
  PhaseSelectionMaskMode,
  PhaseSourceMode,
} from "$/image-editing/phase-document";
import { LAYER_BACKGROUND, LAYER_EDITABLE, LAYER_VISIBLE, type TimelineLayer } from "$/timeline";
import { LayerRole, PhaseMaskHint } from "@xprite/phase";

const solid = (
  width: number,
  height: number,
  rgba: readonly [number, number, number, number],
): PixelBuffer => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data[offset] = rgba[0];
    data[offset + 1] = rgba[1];
    data[offset + 2] = rgba[2];
    data[offset + 3] = rgba[3];
  }
  return { width, height, data };
};

const makeLayer = (name: string, overrides: Partial<TimelineLayer> = {}): TimelineLayer => ({
  id: `layer-${name}`,
  name,
  kind: "image",
  visible: true,
  locked: false,
  opacity: 255,
  flags: LAYER_VISIBLE | LAYER_EDITABLE,
  ...overrides,
});

describe("phase semantic role inference & selection masks", () => {
  it("infers semantic roles from @phase userData, English/Chinese names, and stack position", () => {
    assert.equal(inferLayerPhaseRole(makeLayer("Sky"), 0, 1), LayerRole.Auto);
    assert.equal(
      inferLayerPhaseRole(
        makeLayer("Anything", { userData: { text: "notes @phase:canopy" } }),
        0,
        3,
      ),
      LayerRole.Canopy,
    );
    assert.equal(inferLayerPhaseRole(makeLayer("River Water"), 1, 3), LayerRole.Water);
    assert.equal(inferLayerPhaseRole(makeLayer("睡莲 水景"), 2, 4), LayerRole.WaterProp);
    assert.equal(inferLayerPhaseRole(makeLayer("Stone Bridge"), 1, 3), LayerRole.Path);
    assert.equal(inferLayerPhaseRole(makeLayer("树冠"), 2, 3), LayerRole.Canopy);
    assert.equal(inferLayerPhaseRole(makeLayer("Far Sky"), 0, 3), LayerRole.Backdrop);
    assert.equal(inferLayerPhaseRole(makeLayer("草地"), 1, 3), LayerRole.Ground);
    assert.equal(
      inferLayerPhaseRole(makeLayer("Layer 1", { flags: LAYER_VISIBLE | LAYER_BACKGROUND }), 0, 2),
      LayerRole.Ground,
    );
    assert.equal(inferLayerPhaseRole(makeLayer("House"), 1, 2), LayerRole.Prop);
  });

  it("maps editor selection masks for Inside, Catch, and Ignore modes with bounds clipping", () => {
    const selection: PixelMask = {
      x: 1,
      y: 0,
      width: 2,
      height: 2,
      data: new Uint8Array([1, 1, 0, 1]),
    };
    assert.equal(
      buildPhaseMaskFromSelection(2, 2, selection, PhaseSelectionMaskMode.Ignore),
      undefined,
    );
    assert.equal(buildPhaseMaskFromSelection(2, 2, null, PhaseSelectionMaskMode.Inside), undefined);

    const inside = buildPhaseMaskFromSelection(2, 2, selection, PhaseSelectionMaskMode.Inside)!;
    assert.deepEqual(Array.from(inside), [0, PhaseMaskHint.Auto, 0, 0]);

    const catchMask = buildPhaseMaskFromSelection(2, 2, selection, PhaseSelectionMaskMode.Catch)!;
    assert.deepEqual(Array.from(catchMask), [
      PhaseMaskHint.Auto,
      PhaseMaskHint.Catch,
      PhaseMaskHint.Auto,
      PhaseMaskHint.Auto,
    ]);
  });
});

describe("phase scene extraction", () => {
  it("extracts layered, merged, and single-layer scenes and honors exclusions and overrides", () => {
    const core = new RasterEditor(solid(2, 2, [20, 120, 40, 255]), "Ground");
    core.timeline.renameLayer("Ground");
    core.timeline.addLayer("House");
    core.drawing.settings.setSettings({ tool: "pencil", foreground: [200, 80, 40, 255] });
    core.pointerDown({ x: 0, y: 0 });
    core.pointerUp();
    core.timeline.addLayer("Hidden");
    core.timeline.setLayerVisible(false);

    const document = core.getSnapshot().document!;
    const visible = listPhaseSourceLayers(document);
    assert.deepEqual(
      visible.map((layer) => layer.name),
      ["Ground", "House"],
    );

    const layered = extractPhaseSceneInputs(document, 0, {
      mode: PhaseSourceMode.Layered,
      layerOverrides: {
        [visible[1].id]: { role: LayerRole.Canopy },
      },
    });
    assert.equal(layered.layers.length, 2);
    assert.equal(layered.layers[0].role, LayerRole.Ground);
    assert.equal(layered.layers[1].role, LayerRole.Canopy);
    assert.equal(layered.original.width, 2);
    assert.equal(layered.original.height, 2);

    const merged = extractPhaseSceneInputs(document, 0, { mode: PhaseSourceMode.Merged });
    assert.equal(merged.layers.length, 1);
    assert.equal(merged.layers[0].role, LayerRole.Auto);

    const single = extractPhaseSceneInputs(document, 0, {
      mode: PhaseSourceMode.Layer,
      layerId: visible[1].id,
    });
    assert.equal(single.layers.length, 1);
    assert.equal(single.layers[0].id, visible[1].id);

    assert.throws(
      () =>
        extractPhaseSceneInputs(document, 0, {
          mode: PhaseSourceMode.Layer,
          layerId: "missing-id",
        }),
      (error: unknown) =>
        error instanceof PhaseDocumentError && error.code === PhaseDocumentErrorCode.SourceMissing,
    );

    assert.throws(
      () =>
        extractPhaseSceneInputs(document, 0, {
          mode: PhaseSourceMode.Layered,
          layerOverrides: {
            [visible[0].id]: { included: false },
            [visible[1].id]: { included: false },
          },
        }),
      (error: unknown) =>
        error instanceof PhaseDocumentError && error.code === PhaseDocumentErrorCode.SourceMissing,
    );
  });
});

describe("phase document transactions and standalone projects", () => {
  it("writes and updates a phase layer across frames with atomic undo/redo and locked-layer protection", () => {
    const core = new RasterEditor(solid(2, 2, [40, 60, 80, 255]));
    core.timeline.addFrame();
    const out0 = solid(2, 2, [220, 230, 255, 255]);
    const out1 = solid(2, 2, [180, 200, 255, 255]);

    const layerId = core.imageEditing.applyPhaseLayer(
      [
        { frame: 0, pixels: out0 },
        { frame: 1, pixels: out1 },
      ],
      "Phase - Winter Snow",
    )!;
    assert.ok(layerId);
    assert.equal(core.getSnapshot().document!.timeline!.layers.length, 2);

    const updated0 = solid(2, 2, [255, 255, 255, 255]);
    core.imageEditing.applyPhaseLayer(
      [
        { frame: 0, pixels: updated0 },
        { frame: 1, pixels: null },
      ],
      "Phase - Winter Snow",
      layerId,
    );
    const updatedDoc = core.getSnapshot().document!;
    assert.equal(updatedDoc.timeline!.layers.length, 2);
    assert.deepEqual(updatedDoc.timeline!.frames[0].cels[1]!.pixels.data, updated0.data);
    assert.equal(updatedDoc.timeline!.frames[1].cels[1], null);

    core.history.undo();
    assert.deepEqual(
      core.getSnapshot().document!.timeline!.frames[0].cels[1]!.pixels.data,
      out0.data,
    );
    core.history.undo();
    assert.equal(core.getSnapshot().document!.timeline!.layers.length, 1);
    core.history.redo();
    assert.equal(core.getSnapshot().document!.timeline!.layers.length, 2);

    core.timeline.setLayerLocked(true);
    assert.throws(
      () =>
        core.imageEditing.applyPhaseLayer(
          [{ frame: 0, pixels: out0 }],
          "Phase - Winter Snow",
          layerId,
        ),
      (error: unknown) =>
        error instanceof PhaseDocumentError && error.code === PhaseDocumentErrorCode.OutputLocked,
    );
  });

  it("appends animation frames with an optional tag and undoes atomically", () => {
    const core = new RasterEditor(solid(2, 2, [40, 60, 80, 255]));
    const frameA = solid(2, 2, [200, 210, 255, 255]);
    const frameB = solid(2, 2, [240, 245, 255, 255]);

    const id = core.imageEditing.applyPhaseAnimation(
      [
        { pixels: frameA, duration: 80 },
        { pixels: frameB, duration: 120 },
      ],
      "Phase - Snow Loop",
      "Snow Loop",
    );
    assert.ok(id);
    const timeline = core.getSnapshot().document!.timeline!;
    assert.equal(timeline.layers.length, 2);
    assert.equal(timeline.frames.length, 3);
    assert.equal(timeline.activeFrame, 1);
    assert.equal(timeline.frames[1].duration, 80);
    assert.equal(timeline.frames[2].duration, 120);
    assert.equal(timeline.tags?.length, 1);
    assert.equal(timeline.tags![0].name, "Snow Loop");
    assert.equal(timeline.tags![0].from, 1);
    assert.equal(timeline.tags![0].to, 2);

    core.history.undo();
    assert.equal(core.getSnapshot().document!.timeline!.frames.length, 1);
    assert.equal(core.getSnapshot().document!.timeline!.layers.length, 1);
  });

  it("writes phase maps as a group when multiple textures are provided and as a single layer otherwise", () => {
    const core = new RasterEditor(solid(2, 2, [10, 20, 30, 255]));
    const phaseMap = solid(2, 2, [100, 150, 200, 255]);
    const normalMap = solid(2, 2, [128, 128, 255, 255]);

    const groupId = core.imageEditing.applyPhaseMapGroup(
      [
        { name: "PhaseMap", pixels: phaseMap },
        { name: "Normal", pixels: normalMap },
      ],
      "Phase Maps - Snow",
      0,
    );
    assert.ok(groupId);
    const timeline = core.getSnapshot().document!.timeline!;
    assert.equal(timeline.layers.length, 4);
    assert.equal(timeline.layers[1].kind, "group");
    assert.equal(timeline.layers[2].parentId, timeline.layers[1].id);
    assert.equal(timeline.layers[3].parentId, timeline.layers[1].id);

    core.history.undo();
    assert.equal(core.getSnapshot().document!.timeline!.layers.length, 1);

    core.imageEditing.applyPhaseMapGroup([{ name: "PhaseMap", pixels: phaseMap }], "Group", 0);
    const singleTimeline = core.getSnapshot().document!.timeline!;
    assert.equal(singleTimeline.layers.length, 2);
    assert.equal(singleTimeline.layers[1].kind, "image");
    assert.equal(singleTimeline.layers[1].parentId, null);
  });

  it("creates standalone sRGB projects and validates RGB sRGB storage requirements", () => {
    const frame0 = solid(2, 2, [10, 20, 30, 255]);
    const frame1 = solid(2, 2, [40, 50, 60, 255]);
    const animProject = createPhaseProject(
      [
        { pixels: frame0, duration: 90 },
        { pixels: frame1, duration: 110 },
      ],
      "Phase",
      "Transition",
    );
    assert.equal(animProject.timeline!.colorDepth, 32);
    assert.deepEqual(animProject.timeline!.colorProfile, { type: "srgb" });
    assert.equal(animProject.timeline!.frames.length, 2);
    assert.equal(animProject.timeline!.tags?.[0].name, "Transition");
    assert.notEqual(animProject.image.data, frame0.data);

    const mapProject = createPhaseMapProject(
      [
        { name: "PhaseMap", pixels: frame0 },
        { name: "Normal", pixels: frame1 },
      ],
      120,
    );
    assert.equal(mapProject.timeline!.layers.length, 2);
    assert.equal(mapProject.timeline!.frames[0].duration, 120);

    const rgbDoc = new RasterEditor(frame0).getSnapshot().document!;
    assert.equal(canStorePhaseLayer(rgbDoc), true);
    assert.equal(
      canStorePhaseLayer({
        ...rgbDoc,
        timeline: { ...rgbDoc.timeline!, colorDepth: 8 },
      }),
      false,
    );
    assert.equal(
      canStorePhaseLayer({
        ...rgbDoc,
        timeline: { ...rgbDoc.timeline!, colorProfile: { type: "srgb", gamma: 2.2 } },
      }),
      false,
    );
  });
});
