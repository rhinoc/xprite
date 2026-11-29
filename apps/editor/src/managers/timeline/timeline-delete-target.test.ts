import { describe, expect, it } from "vitest";

import {
  TimelineDeleteKind,
  resolveTimelineDeleteTarget,
} from "$/managers/timeline/timeline-delete-target";
import type { SpriteTimeline } from "$/managers/timeline/timeline-presentation";

function createTimeline(options?: {
  layerCount?: number;
  frameCount?: number;
  activeLayer?: number;
  activeFrame?: number;
  range?: SpriteTimeline["range"];
  layers?: SpriteTimeline["layers"];
}): SpriteTimeline {
  const layerCount = options?.layers?.length ?? options?.layerCount ?? 3;
  const frameCount = options?.frameCount ?? 4;
  const layers =
    options?.layers ??
    Array.from({ length: layerCount }, (_, index) => ({
      id: `layer-${index + 1}`,
      name: `Layer ${index + 1}`,
      visible: true,
      locked: false,
      opacity: 255,
      flags: 3,
    }));
  const frames = Array.from({ length: frameCount }, () => ({
    duration: 100,
    cels: Array.from({ length: layers.length }, () => null),
  }));
  return {
    layers,
    frames,
    activeLayer: options?.activeLayer ?? 0,
    activeFrame: options?.activeFrame ?? 0,
    range: options?.range,
  };
}

describe("resolveTimelineDeleteTarget", () => {
  it("deletes selected single and multiple frames when a frame range is active", () => {
    const timeline = createTimeline({
      range: { kind: "frames", frames: [1, 2], layers: [0, 1, 2] },
    });

    const target = resolveTimelineDeleteTarget(timeline, true, TimelineDeleteKind.Layers);
    expect(target).toEqual({
      kind: TimelineDeleteKind.Frames,
      range: { kind: "frames", frames: [1, 2], layers: [0, 1, 2] },
      disabled: false,
    });
  });

  it("disables frame deletion when all frames are selected", () => {
    const timeline = createTimeline({
      frameCount: 2,
      range: { kind: "frames", frames: [0, 1], layers: [0, 1, 2] },
    });

    const target = resolveTimelineDeleteTarget(timeline, true, null);
    expect(target.kind).toBe(TimelineDeleteKind.Frames);
    expect(target.disabled).toBe(true);
  });

  it("deletes selected frames when cels are selected, including multi-frame cel ranges", () => {
    const timeline = createTimeline({
      range: { kind: "cels", frames: [0, 2], layers: [1] },
    });

    const target = resolveTimelineDeleteTarget(timeline, true, TimelineDeleteKind.Layers);
    expect(target).toEqual({
      kind: TimelineDeleteKind.Frames,
      range: { kind: "frames", frames: [0, 2], layers: [0, 1, 2] },
      disabled: false,
    });
  });

  it("deletes selected single and multiple layers when a layer range is active", () => {
    const timeline = createTimeline({
      range: { kind: "layers", layers: [0, 2], frames: [0, 1, 2, 3] },
    });

    const target = resolveTimelineDeleteTarget(timeline, true, TimelineDeleteKind.Frames);
    expect(target).toEqual({
      kind: TimelineDeleteKind.Layers,
      range: { kind: "layers", layers: [0, 2], frames: [0, 1, 2, 3] },
      disabled: false,
    });
  });

  it("disables layer deletion when selected group subtrees cover every layer", () => {
    const timeline = createTimeline({
      layers: [
        {
          id: "group-1",
          name: "Group 1",
          kind: "group",
          parentId: null,
          visible: true,
          locked: false,
          opacity: 255,
          flags: 3,
        },
        {
          id: "layer-1",
          name: "Layer 1",
          parentId: "group-1",
          visible: true,
          locked: false,
          opacity: 255,
          flags: 3,
        },
      ],
      range: { kind: "layers", layers: [0], frames: [0, 1, 2, 3] },
    });

    const target = resolveTimelineDeleteTarget(timeline, true, null);
    expect(target.kind).toBe(TimelineDeleteKind.Layers);
    expect(target.disabled).toBe(true);
  });

  it("retains the last selection kind after a deletion clears range and does not jump kinds", () => {
    const oneFrameLeft = createTimeline({
      layerCount: 3,
      frameCount: 1,
      activeLayer: 1,
      activeFrame: 0,
    });

    const afterDeletingFrames = resolveTimelineDeleteTarget(
      oneFrameLeft,
      true,
      TimelineDeleteKind.Frames,
    );
    expect(afterDeletingFrames.kind).toBe(TimelineDeleteKind.Frames);
    expect(afterDeletingFrames.disabled).toBe(true);

    const oneLayerLeft = createTimeline({
      layerCount: 1,
      frameCount: 4,
      activeLayer: 0,
      activeFrame: 2,
    });

    const afterDeletingLayers = resolveTimelineDeleteTarget(
      oneLayerLeft,
      true,
      TimelineDeleteKind.Layers,
    );
    expect(afterDeletingLayers.kind).toBe(TimelineDeleteKind.Layers);
    expect(afterDeletingLayers.disabled).toBe(true);
  });

  it("falls back to active frame or active layer when there is no range or history", () => {
    const multiFrameOnly = createTimeline({ layerCount: 1, frameCount: 3, activeFrame: 2 });
    expect(resolveTimelineDeleteTarget(multiFrameOnly, true, null)).toEqual({
      kind: TimelineDeleteKind.Frames,
      range: { kind: "frames", frames: [2], layers: [0] },
      disabled: false,
    });

    const multiLayerOnly = createTimeline({ layerCount: 3, frameCount: 1, activeLayer: 1 });
    expect(resolveTimelineDeleteTarget(multiLayerOnly, true, null)).toEqual({
      kind: TimelineDeleteKind.Layers,
      range: { kind: "layers", layers: [1], frames: [0] },
      disabled: false,
    });

    const singleCel = createTimeline({ layerCount: 1, frameCount: 1 });
    expect(resolveTimelineDeleteTarget(singleCel, true, null).disabled).toBe(true);
    expect(resolveTimelineDeleteTarget(multiFrameOnly, false, null).disabled).toBe(true);
  });
});
