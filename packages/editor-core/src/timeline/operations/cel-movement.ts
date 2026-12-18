import type { PixelMask, Point } from "$/base/primitives";
import { clampCelCoordinate, clampPreciseBounds } from "$/timeline/cel-bounds";
import { layerSubtree } from "$/timeline/layer-operations";
import { validTimelineRange } from "$/timeline/tags";
import {
  effectiveLayerVisible,
  isBackgroundLayer,
  layerAncestors,
  LAYER_LOCK_MOVE,
  LAYER_REFERENCE,
} from "$/timeline/timeline";
import type { SpriteTimeline, TimelineCel } from "$/timeline/types";

function editableHierarchy(timeline: SpriteTimeline, index: number): boolean {
  const layer = timeline.layers[index];
  return (
    !!layer && !layer.locked && layerAncestors(timeline, index).every((parent) => !parent.locked)
  );
}

/** Groups are valid movement entry points even though they have no paintable cel. */
export function canMoveTimelineLayer(timeline: SpriteTimeline, index: number): boolean {
  const layer = timeline.layers[index];
  return (
    !!layer &&
    effectiveLayerVisible(timeline, index) &&
    editableHierarchy(timeline, index) &&
    !(layer.flags & LAYER_LOCK_MOVE) &&
    !isBackgroundLayer(layer)
  );
}

/** The timeline range when one is active, otherwise the active cel. */
export function timelineCelSites(timeline: SpriteTimeline, useTimelineRange: boolean) {
  const range =
    useTimelineRange && timeline.range && validTimelineRange(timeline, timeline.range)
      ? timeline.range
      : null;
  const frames = !range
    ? [timeline.activeFrame]
    : range.kind === "layers"
      ? timeline.frames.map((_, index) => index)
      : range.frames;
  const roots = !range
    ? [timeline.activeLayer]
    : range.kind === "frames"
      ? timeline.layers.map((_, index) => index)
      : range.layers;
  const layers = new Set(roots.flatMap((index) => layerSubtree(timeline, index)));
  return { frames, layers };
}

export function isLayerInCelMovementRange(
  timeline: SpriteTimeline,
  index: number,
  useTimelineRange = true,
): boolean {
  return !!(
    useTimelineRange &&
    timeline.range &&
    validTimelineRange(timeline, timeline.range) &&
    timelineCelSites(timeline, true).layers.has(index)
  );
}

/** Shared image identity: linked cels alias one image. */
export function timelineCelIdentity(cel: TimelineCel): object {
  return cel.asepriteSamples ?? cel.tilemap ?? cel.pixels;
}

function roundedOffset(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** Captures one frozen target set. Linked aliases share movement, including outside the range. */
export class TimelineCelMovement {
  private offset: Point = { x: 0, y: 0 };
  private moved = false;

  private constructor(
    private readonly timeline: SpriteTimeline,
    private readonly targets: ReadonlyMap<number, ReadonlySet<object>>,
  ) {}

  static create(timeline: SpriteTimeline, useTimelineRange = true): TimelineCelMovement | null {
    if (!canMoveTimelineLayer(timeline, timeline.activeLayer)) return null;
    const sites = timelineCelSites(timeline, useTimelineRange);
    const targets = new Map<number, Set<object>>();
    for (const layer of sites.layers) {
      const item = timeline.layers[layer];
      if (
        item.kind === "group" ||
        !editableHierarchy(timeline, layer) ||
        item.flags & LAYER_LOCK_MOVE ||
        isBackgroundLayer(item)
      )
        continue;
      for (const frame of sites.frames) {
        const cel = timeline.frames[frame].cels[layer];
        if (!cel) continue;
        const images = targets.get(layer) ?? new Set<object>();
        images.add(timelineCelIdentity(cel));
        targets.set(layer, images);
      }
    }
    return targets.size ? new TimelineCelMovement(timeline, targets) : null;
  }

  render(offset: Point, grid?: { width: number; height: number }): SpriteTimeline {
    const offsetX = Number.isFinite(offset.x) ? offset.x : 0;
    const offsetY = Number.isFinite(offset.y) ? offset.y : 0;
    const hasReference = [...this.targets.keys()].some(
      (layer) => !!(this.timeline.layers[layer].flags & LAYER_REFERENCE),
    );
    this.moved ||= hasReference
      ? offsetX !== 0 || offsetY !== 0
      : roundedOffset(offsetX) !== 0 || roundedOffset(offsetY) !== 0;
    const dx =
      grid && Number.isFinite(grid.width) && grid.width > 0
        ? Math.round(offsetX / grid.width) * grid.width
        : offsetX;
    const dy =
      grid && Number.isFinite(grid.height) && grid.height > 0
        ? Math.round(offsetY / grid.height) * grid.height
        : offsetY;
    this.offset = { x: dx, y: dy };
    if (dx === 0 && dy === 0) return this.timeline;
    let moved = false;
    const frames = this.timeline.frames.map((frame) => {
      let changed = false;
      const cels = frame.cels.map((cel, layer) => {
        if (!cel || !this.targets.get(layer)?.has(timelineCelIdentity(cel))) return cel;
        const precise = !!(this.timeline.layers[layer].flags & LAYER_REFERENCE);
        if (precise) {
          const baseBounds = cel.preciseBounds ?? {
            x: cel.x,
            y: cel.y,
            width: cel.pixels.width,
            height: cel.pixels.height,
          };
          const preciseBounds = clampPreciseBounds(
            {
              ...baseBounds,
              x: baseBounds.x + dx,
              y: baseBounds.y + dy,
            },
            baseBounds,
          );
          const nextX = clampCelCoordinate(preciseBounds.x);
          const nextY = clampCelCoordinate(preciseBounds.y);
          if (
            cel.preciseBounds &&
            preciseBounds.x === cel.preciseBounds.x &&
            preciseBounds.y === cel.preciseBounds.y &&
            preciseBounds.width === cel.preciseBounds.width &&
            preciseBounds.height === cel.preciseBounds.height &&
            nextX === cel.x &&
            nextY === cel.y
          )
            return cel;
          changed = true;
          moved = true;
          return {
            ...cel,
            x: nextX,
            y: nextY,
            preciseBounds,
          };
        }
        const stepX = roundedOffset(dx);
        const stepY = roundedOffset(dy);
        if (stepX === 0 && stepY === 0) return cel;
        const nextX = clampCelCoordinate(cel.x + stepX);
        const nextY = clampCelCoordinate(cel.y + stepY);
        if (nextX === cel.x && nextY === cel.y) return cel;
        changed = true;
        moved = true;
        return {
          ...cel,
          x: nextX,
          y: nextY,
          ...(cel.preciseBounds
            ? {
                preciseBounds: clampPreciseBounds(
                  {
                    ...cel.preciseBounds,
                    x: cel.preciseBounds.x + (nextX - cel.x),
                    y: cel.preciseBounds.y + (nextY - cel.y),
                  },
                  cel.preciseBounds,
                ),
              }
            : {}),
        };
      });
      return changed ? { ...frame, cels } : frame;
    });
    return moved ? { ...this.timeline, frames } : this.timeline;
  }

  hasMoved(): boolean {
    return this.moved;
  }

  moveSelection(selection: PixelMask | null): PixelMask | null {
    const x = roundedOffset(this.offset.x),
      y = roundedOffset(this.offset.y);
    return selection && (x !== 0 || y !== 0)
      ? { ...selection, x: selection.x + x, y: selection.y + y }
      : selection;
  }
}
