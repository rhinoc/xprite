import {
  layerSubtree,
  type SpriteTimeline,
  type TimelineRange,
} from "$/managers/timeline/timeline-presentation";

export enum TimelineDeleteKind {
  Frames = "frames",
  Layers = "layers",
}

export interface TimelineDeleteTarget {
  readonly kind: TimelineDeleteKind;
  readonly range: TimelineRange;
  readonly disabled: boolean;
}

export function deleteKindForRange(range: TimelineRange | undefined): TimelineDeleteKind | null {
  if (!range) return null;
  return range.kind === "layers" ? TimelineDeleteKind.Layers : TimelineDeleteKind.Frames;
}

export function removedLayerCount(timeline: SpriteTimeline, layers: readonly number[]): number {
  return new Set(
    layers
      .filter((index) => index >= 0 && index < timeline.layers.length)
      .flatMap((index) => layerSubtree(timeline, index)),
  ).size;
}

function uniqueIndices(indices: readonly number[], limit: number): number[] {
  return [...new Set(indices.filter((index) => index >= 0 && index < limit))];
}

/**
 * Resolves the timeline header delete button target from the current selection.
 * Layer selections delete layers, frame/cel selections delete frames, and multi-selection
 * is preserved for both. When no explicit range is active, the previous selection kind is
 * retained so repeated deletes never jump across frames and layers.
 */
export function resolveTimelineDeleteTarget(
  timeline: SpriteTimeline,
  active: boolean,
  fallbackKind: TimelineDeleteKind | null,
): TimelineDeleteTarget {
  const allLayers = timeline.layers.map((_, index) => index);
  const allFrames = timeline.frames.map((_, index) => index);
  const range = timeline.range;
  const kind =
    deleteKindForRange(range) ??
    fallbackKind ??
    (timeline.frames.length > 1
      ? TimelineDeleteKind.Frames
      : timeline.layers.length > 1
        ? TimelineDeleteKind.Layers
        : TimelineDeleteKind.Frames);

  if (kind === TimelineDeleteKind.Layers) {
    const activeLayer = Math.max(0, Math.min(timeline.layers.length - 1, timeline.activeLayer));
    const selectedLayers =
      range?.kind === "layers"
        ? uniqueIndices(range.layers, timeline.layers.length)
        : timeline.layers.length > 0
          ? [activeLayer]
          : [];
    const removed = removedLayerCount(timeline, selectedLayers);
    return {
      kind,
      range: { kind: "layers", layers: selectedLayers, frames: allFrames },
      disabled: !active || selectedLayers.length === 0 || removed >= timeline.layers.length,
    };
  }

  const activeFrame = Math.max(0, Math.min(timeline.frames.length - 1, timeline.activeFrame));
  const selectedFrames =
    range && (range.kind === "frames" || range.kind === "cels")
      ? uniqueIndices(range.frames, timeline.frames.length)
      : timeline.frames.length > 0
        ? [activeFrame]
        : [];
  return {
    kind,
    range: { kind: "frames", frames: selectedFrames, layers: allLayers },
    disabled:
      !active || selectedFrames.length === 0 || selectedFrames.length >= timeline.frames.length,
  };
}
