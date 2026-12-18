import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  FIXED_POINT_16_16_MAX_VALUE,
  FIXED_POINT_16_16_MIN_VALUE,
  INT16_MAX,
  INT16_MIN,
} from "$/base/numeric-constants";
import { RasterEditor } from "$/editor/RasterEditor";
import {
  asepriteFromProject,
  decodeAsepriteProject,
  decodeAsepriteSync,
  encodeAseprite,
  encodeAsepriteSync,
  projectFromAseprite,
  projectFromDocument,
} from "$/import-export/aseprite";
import { decodeRecoverySnapshot, encodeRecoverySnapshot } from "$/import-export/recovery/codec";
import {
  LAYER_REFERENCE,
  renderTimelineFrame,
  renderTimelineViewport,
  type SpriteTimeline,
} from "$/timeline";

function rgbaImage(width: number, height: number, color: [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set(color, i);
  return { width, height, data };
}

describe("Reference layer coordinates and Aseprite save/restore boundaries", () => {
  it("preserves subpixel reference position and round-trips through Aseprite and recovery codecs after fractional drags", async () => {
    const editor = new RasterEditor(rgbaImage(16, 16, [0, 0, 0, 0]));
    editor.sprite.addReferenceLayer(rgbaImage(4, 4, [240, 40, 20, 255]), "Ref");
    editor.drawing.settings.setSettings({ tool: "move", autoSelectLayer: false });

    const refLayerIndex = editor.getSnapshot().document!.timeline!.activeLayer;
    const beforeBounds = {
      ...editor.getSnapshot().document!.timeline!.frames[0].cels[refLayerIndex]!.preciseBounds!,
    };

    // Drag with positive and negative fractional offsets across two separate gestures.
    editor.pointerDown({ x: 2, y: 2 });
    editor.pointerMove({ x: 3.25, y: 0.75 });
    editor.pointerUp({ x: 3.25, y: 0.75 });

    editor.pointerDown({ x: 4, y: 4 });
    editor.pointerMove({ x: 3.5, y: 4.5 });
    editor.pointerUp({ x: 3.5, y: 4.5 });

    const doc = editor.getSnapshot().document!;
    const refCel = doc.timeline!.frames[0].cels[refLayerIndex]!;
    const expectedX = beforeBounds.x + 1.25 - 0.5;
    const expectedY = beforeBounds.y - 1.25 + 0.5;

    assert.equal(Number.isInteger(refCel.x), true);
    assert.equal(Number.isInteger(refCel.y), true);
    assert.equal(refCel.x, Math.trunc(expectedX) || 0);
    assert.equal(refCel.y, Math.trunc(expectedY) || 0);
    assert.equal(refCel.preciseBounds!.x, expectedX);
    assert.equal(refCel.preciseBounds!.y, expectedY);

    const frameBefore = renderTimelineFrame(doc.timeline!, doc.width, doc.height, 0);
    const viewportBefore = renderTimelineViewport(doc.timeline!, {
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      zoom: 2,
    });

    const project = projectFromDocument(doc);
    const encoded = await encodeAseprite(
      asepriteFromProject(project, { preserveGroupMetadata: true }),
    );
    const reopened = await decodeAsepriteProject(encoded, { fileName: "ref.aseprite" });
    const reopenedCel = reopened.timeline.frames[0].cels[refLayerIndex]!;

    assert.equal(reopenedCel.x, refCel.x);
    assert.equal(reopenedCel.y, refCel.y);
    assert.deepEqual(reopenedCel.preciseBounds, refCel.preciseBounds);

    const frameAfter = renderTimelineFrame(reopened.timeline, doc.width, doc.height, 0);
    const viewportAfter = renderTimelineViewport(reopened.timeline, {
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      zoom: 2,
    });
    assert.deepEqual(frameAfter.data, frameBefore.data);
    assert.deepEqual(viewportAfter.data, viewportBefore.data);

    // Also verify recovery snapshot round-trip.
    const snapshot = editor.getCommittedPersistenceSnapshot()!;
    const recoveryBytes = await encodeRecoverySnapshot(snapshot, async (bytes) => bytes);
    const restored = await decodeRecoverySnapshot(recoveryBytes);
    const restoredCel = restored.document.timeline!.frames[0].cels[refLayerIndex]!;
    assert.equal(restoredCel.x, refCel.x);
    assert.equal(restoredCel.y, refCel.y);
    assert.deepEqual(restoredCel.preciseBounds, refCel.preciseBounds);
  });

  it("creates preciseBounds when moving a loaded reference layer that initially lacked preciseBounds", async () => {
    const editor = new RasterEditor();
    const refPixels = rgbaImage(4, 3, [20, 180, 250, 255]);
    const timeline: SpriteTimeline = {
      activeFrame: 0,
      activeLayer: 0,
      layers: [
        {
          id: "ref",
          name: "Reference",
          kind: "image",
          visible: true,
          locked: false,
          opacity: 255,
          flags: 3 | LAYER_REFERENCE,
        },
      ],
      frames: [
        {
          duration: 100,
          cels: [{ pixels: refPixels, x: 2, y: -3, opacity: 255, zIndex: 0 }],
        },
      ],
    };
    editor.document.loadTimeline(timeline, 16, 16, "no-bounds.aseprite");
    editor.drawing.settings.setSettings({ tool: "move", autoSelectLayer: false });

    editor.pointerDown({ x: 3, y: 3 });
    editor.pointerMove({ x: 3.5, y: 2.25 });
    editor.pointerUp({ x: 3.5, y: 2.25 });

    const doc = editor.getSnapshot().document!;
    const cel = doc.timeline!.frames[0].cels[0]!;
    assert.equal(cel.x, 2);
    assert.equal(cel.y, -3);
    assert.deepEqual(cel.preciseBounds, { x: 2.5, y: -3.75, width: 4, height: 3 });

    const bytes = await encodeAseprite(asepriteFromProject(projectFromDocument(doc)));
    const reopened = await decodeAsepriteProject(bytes, { fileName: "no-bounds.aseprite" });
    assert.equal(reopened.timeline.frames[0].cels[0]!.x, 2);
    assert.equal(reopened.timeline.frames[0].cels[0]!.y, -3);
    assert.deepEqual(reopened.timeline.frames[0].cels[0]!.preciseBounds, {
      x: 2.5,
      y: -3.75,
      width: 4,
      height: 3,
    });
  });

  it("sanitizes corrupted legacy floating-point and out-of-range cel coordinates in asepriteFromProject without mutating input", () => {
    const pixel = rgbaImage(2, 2, [10, 20, 30, 255]);
    const project = {
      image: rgbaImage(8, 8, [0, 0, 0, 0]),
      timeline: {
        activeFrame: 0,
        activeLayer: 0,
        layers: [
          {
            id: "ref-no-bounds",
            name: "RefNoBounds",
            kind: "image" as const,
            visible: true,
            locked: false,
            opacity: 255,
            flags: 3 | LAYER_REFERENCE,
          },
          {
            id: "ref-with-bounds",
            name: "RefWithBounds",
            kind: "image" as const,
            visible: true,
            locked: false,
            opacity: 255,
            flags: 3 | LAYER_REFERENCE,
          },
          {
            id: "ref-extreme",
            name: "RefExtreme",
            kind: "image" as const,
            visible: true,
            locked: false,
            opacity: 255,
            flags: 3 | LAYER_REFERENCE,
          },
          {
            id: "regular-corrupt",
            name: "RegularCorrupt",
            kind: "image" as const,
            visible: true,
            locked: false,
            opacity: 255,
            flags: 3,
          },
          {
            id: "regular-nan",
            name: "RegularNaN",
            kind: "image" as const,
            visible: true,
            locked: false,
            opacity: 255,
            flags: 3,
          },
        ],
        frames: [
          {
            duration: 100,
            cels: [
              // v0.1.38 corrupted reference cel without preciseBounds
              { pixels: pixel, x: 1.25, y: -0.75, opacity: 255, zIndex: 0 },
              // v0.1.38 corrupted reference cel with preciseBounds
              {
                pixels: pixel,
                x: 1.25,
                y: -1.75,
                preciseBounds: { x: 2.5, y: -2.25, width: 3.5, height: 4.5 },
                opacity: 255,
                zIndex: 0,
              },
              // Extreme out-of-range reference preciseBounds
              {
                pixels: pixel,
                x: 90_000.5,
                y: -90_000.5,
                preciseBounds: { x: 90_000.5, y: -90_000.5, width: 50_000, height: 0 },
                opacity: 255,
                zIndex: 0,
              },
              // Out-of-range float regular cel
              { pixels: pixel, x: 40_000.75, y: -40_000.25, opacity: 255, zIndex: 0 },
              // NaN regular cel
              {
                pixels: pixel,
                x: Number.NaN,
                y: Number.POSITIVE_INFINITY,
                opacity: 255,
                zIndex: 0,
              },
            ],
          },
        ],
      },
    };

    const snapshotBefore = {
      refNoBoundsX: project.timeline.frames[0].cels[0]!.x,
      refNoBoundsPrecise: project.timeline.frames[0].cels[0]!.preciseBounds,
      regularX: project.timeline.frames[0].cels[3]!.x,
    };

    const sprite = asepriteFromProject(project);
    const bytes = encodeAsepriteSync(sprite);
    const reopened = projectFromAseprite(decodeAsepriteSync(bytes));
    const cels = reopened.timeline.frames[0].cels;

    // Input was not mutated.
    assert.equal(project.timeline.frames[0].cels[0]!.x, snapshotBefore.refNoBoundsX);
    assert.equal(
      project.timeline.frames[0].cels[0]!.preciseBounds,
      snapshotBefore.refNoBoundsPrecise,
    );
    assert.equal(project.timeline.frames[0].cels[3]!.x, snapshotBefore.regularX);

    // Reference cel without preciseBounds preserves fractional coordinates via synthesized preciseBounds.
    assert.equal(cels[0]!.x, 1);
    assert.equal(cels[0]!.y, 0);
    assert.deepEqual(cels[0]!.preciseBounds, { x: 1.25, y: -0.75, width: 2, height: 2 });

    // Reference cel with preciseBounds aligns integer cel.x/y to preciseBounds.
    assert.equal(cels[1]!.x, 2);
    assert.equal(cels[1]!.y, -2);
    assert.deepEqual(cels[1]!.preciseBounds, { x: 2.5, y: -2.25, width: 3.5, height: 4.5 });

    // Extreme reference bounds clamp cleanly to signed 16.16 fixed-point and INT16 without overflow.
    assert.equal(cels[2]!.x, INT16_MAX);
    assert.equal(cels[2]!.y, INT16_MIN);
    assert.equal(cels[2]!.preciseBounds!.x, FIXED_POINT_16_16_MAX_VALUE);
    assert.equal(cels[2]!.preciseBounds!.y, FIXED_POINT_16_16_MIN_VALUE);
    assert.equal(cels[2]!.preciseBounds!.width, FIXED_POINT_16_16_MAX_VALUE);
    assert.equal(cels[2]!.preciseBounds!.height, 2);

    // Regular out-of-range and NaN cels clamp cleanly to legal INT16 integers.
    assert.equal(cels[3]!.x, INT16_MAX);
    assert.equal(cels[3]!.y, INT16_MIN);
    assert.equal(cels[4]!.x, 0);
    assert.equal(cels[4]!.y, INT16_MAX);
  });

  it("saturates out-of-range preciseBounds in encodeAsepriteSync without int32 wraparound", () => {
    const pixel = rgbaImage(1, 1, [255, 0, 0, 255]);
    const sprite = asepriteFromProject({
      image: pixel,
      timeline: {
        activeFrame: 0,
        activeLayer: 0,
        layers: [
          {
            id: "ref",
            name: "Ref",
            kind: "image",
            visible: true,
            locked: false,
            opacity: 255,
            flags: 3 | LAYER_REFERENCE,
          },
        ],
        frames: [{ duration: 100, cels: [{ pixels: pixel, x: 0, y: 0, opacity: 255, zIndex: 0 }] }],
      },
    });
    sprite.frames[0].cels[0].preciseBounds = {
      x: 50_000,
      y: -50_000,
      width: 50_000,
      height: 1e-9,
    };

    const decoded = decodeAsepriteSync(encodeAsepriteSync(sprite));
    const bounds = decoded.frames[0].cels[0].preciseBounds!;
    assert.equal(bounds.x, FIXED_POINT_16_16_MAX_VALUE);
    assert.equal(bounds.y, FIXED_POINT_16_16_MIN_VALUE);
    assert.equal(bounds.width, FIXED_POINT_16_16_MAX_VALUE);
    assert.ok(bounds.height > 0);
  });
});
