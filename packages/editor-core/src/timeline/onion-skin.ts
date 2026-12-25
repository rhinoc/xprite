import { UINT8_MAX } from "$/base/numeric-constants";
import type { PixelBuffer } from "$/base/primitives";
import { blendNormalAt, mulUn8 } from "$/canvas/blend-modes";
import {
  normalizeOnionSkin,
  onionSkinFrames,
  type OnionSkinSettings,
} from "$/timeline/animation-options";
import { layerSubtree } from "$/timeline/layer-operations";
import type { SpriteTimeline, TimelineLayer } from "$/timeline/timeline";
import { layerAncestors, isBackgroundLayer, LAYER_REFERENCE } from "$/timeline/timeline";
import {
  renderTimelineViewport,
  type TimelineViewport,
  type TimelineViewportOverlay,
} from "$/timeline/viewport-renderer";

const ONION_SKIN_CACHE_BUDGET_BYTES = 16 * 1024 * 1024;

const over = (target: PixelBuffer, source: PixelBuffer) => {
  const dst = target.data;
  const src = source.data;
  for (let i = 0; i < dst.length; i += 4) {
    const sa = src[i + 3];
    if (sa === 0) continue;
    if (dst[i + 3] === 0 || sa === UINT8_MAX) {
      dst[i] = src[i];
      dst[i + 1] = src[i + 1];
      dst[i + 2] = src[i + 2];
      dst[i + 3] = sa;
    } else {
      blendNormalAt(dst, i, src, i, UINT8_MAX);
    }
  }
};

const cloneBuffer = (buffer: PixelBuffer): PixelBuffer => ({
  width: buffer.width,
  height: buffer.height,
  data: new Uint8ClampedArray(buffer.data),
});

/** Source rgba_blender_{red,blue}_tint uses Rec.709 integer luma. */
export function tintOnionPixels(pixels: PixelBuffer, previous: boolean): PixelBuffer {
  const data = pixels.data.slice();
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.trunc((data[i] * 2126 + data[i + 1] * 7152 + data[i + 2] * 722) / 10000),
      half = Math.trunc(v / 2),
      tint = Math.trunc((UINT8_MAX + v) / 2);
    data[i] = previous ? tint : half;
    data[i + 1] = half;
    data[i + 2] = previous ? half : tint;
  }
  return { ...pixels, data };
}

const filterLayers = (
  t: SpriteTimeline,
  keep: (layer: TimelineLayer, index: number) => boolean,
): SpriteTimeline => ({
  ...t,
  layers: t.layers.map((l, i) => (l.kind === "group" || keep(l, i) ? l : { ...l, visible: false })),
});

function selectedOnionLayerIndices(t: SpriteTimeline, currentLayer: boolean): Set<number> {
  return new Set(
    currentLayer
      ? [
          ...layerSubtree(t, t.activeLayer),
          ...layerAncestors(t, t.activeLayer).map((l) => t.layers.indexOf(l)),
        ]
      : t.layers.map((_, i) => i),
  );
}

function renderGhostFrameBuffer(
  t: SpriteTimeline,
  view: TimelineViewport,
  s: OnionSkinSettings,
  selected: ReadonlySet<number>,
  ghost: { frame: number; offset: number; opacity: number },
): PixelBuffer {
  const layers = t.layers.map((layer, index) => ({
    ...layer,
    visible:
      layer.visible &&
      selected.has(index) &&
      !(layer.flags & LAYER_REFERENCE) &&
      (!isBackgroundLayer(layer) || (s.position === "in-front" && ghost.opacity < UINT8_MAX)),
    blendMode: 0,
    opacity: layer.kind === "group" ? layer.opacity : mulUn8(layer.opacity, ghost.opacity),
  }));
  const pixels = new Map<PixelBuffer, PixelBuffer>();
  const ghostFrame = t.frames[ghost.frame];
  const cels =
    s.type === "red-blue"
      ? ghostFrame.cels.map((cel) => {
          if (!cel) return null;
          let tinted = pixels.get(cel.pixels);
          if (!tinted) {
            tinted = tintOnionPixels(cel.pixels, ghost.offset < 0);
            pixels.set(cel.pixels, tinted);
          }
          return { ...cel, pixels: tinted };
        })
      : ghostFrame.cels;
  const plan = {
    ...t,
    layers,
    frames: t.frames.map((f, i) => (i === ghost.frame ? { ...f, cels } : f)),
  };
  return renderTimelineViewport(plan, view, ghost.frame);
}

function sameCacheKey(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}

function buildGhostCacheKey(
  t: SpriteTimeline,
  view: TimelineViewport,
  s: OnionSkinSettings,
  frame: number,
  selected: ReadonlySet<number>,
  ghosts: readonly { frame: number; offset: number; opacity: number }[],
): { key: unknown[]; hasLinkedGhost: boolean } {
  const activeFrameData = t.frames[frame];
  const activePixels = new Set<PixelBuffer>();
  if (activeFrameData) {
    for (const cel of activeFrameData.cels) {
      if (cel) activePixels.add(cel.pixels);
    }
  }
  let hasLinkedGhost = false;
  const key: unknown[] = [
    view.x,
    view.y,
    view.width,
    view.height,
    view.zoom,
    frame,
    s.type,
    s.position,
    s.previousFrames,
    s.nextFrames,
    s.opacityBase,
    s.opacityStep,
    s.loopTag,
    s.currentLayer,
    t.composeGroups,
    s.currentLayer ? t.activeLayer : -1,
    s.loopTag ? t.tags : null,
    t.layers.length,
  ];
  for (let i = 0; i < t.layers.length; i++) {
    const layer = t.layers[i];
    key.push(
      layer.id,
      layer.kind,
      layer.parentId,
      layer.visible,
      layer.opacity,
      layer.flags,
      selected.has(i),
    );
  }
  key.push(ghosts.length);
  for (const ghost of ghosts) {
    key.push(ghost.frame, ghost.offset, ghost.opacity);
    const ghostFrame = t.frames[ghost.frame];
    for (let i = 0; i < t.layers.length; i++) {
      if (!selected.has(i) || !t.layers[i].visible) continue;
      const cel = ghostFrame?.cels[i];
      if (cel) {
        if (activePixels.has(cel.pixels)) hasLinkedGhost = true;
        key.push(cel, cel.pixels, cel.x, cel.y, cel.opacity, cel.zIndex);
      } else {
        key.push(null);
      }
    }
  }
  return { key, hasLinkedGhost };
}

/** Caches rendered onion-skin ghost frames across live strokes on the active frame
 * with O(1) peak memory in behind mode and a strict byte budget in in-front mode. */
export class OnionSkinLayerCache {
  private behindKey: unknown[] = [];
  private behindBase: PixelBuffer | null = null;
  private frontKey: unknown[] = [];
  private frontBuffers: PixelBuffer[] = [];

  clear(): void {
    this.behindKey = [];
    this.behindBase = null;
    this.frontKey = [];
    this.frontBuffers = [];
  }

  render(
    t: SpriteTimeline,
    view: TimelineViewport,
    settings: OnionSkinSettings,
    frame = t.activeFrame,
    overlay?: TimelineViewportOverlay,
  ): PixelBuffer {
    return renderOnionSkin(t, view, settings, frame, overlay, this);
  }

  /** @internal */
  renderCached(
    t: SpriteTimeline,
    view: TimelineViewport,
    s: OnionSkinSettings,
    frame: number,
    overlay: TimelineViewportOverlay | undefined,
    selected: ReadonlySet<number>,
    ghosts: readonly { frame: number; offset: number; opacity: number }[],
  ): PixelBuffer {
    const { key: ghostKey, hasLinkedGhost } = buildGhostCacheKey(
      t,
      view,
      s,
      frame,
      selected,
      ghosts,
    );
    const viewBytes = view.width * view.height * 4;

    if (s.position === "behind") {
      const editingBackground = isBackgroundLayer(t.layers[t.activeLayer]);
      const activeFrameData = t.frames[frame];
      const behindKey = [...ghostKey];
      if (!editingBackground && activeFrameData) {
        for (let i = 0; i < t.layers.length; i++) {
          const layer = t.layers[i];
          if (!isBackgroundLayer(layer) || !layer.visible) continue;
          const cel = activeFrameData.cels[i];
          behindKey.push(
            i,
            layer.opacity,
            layer.blendMode,
            cel,
            cel?.pixels,
            cel?.x,
            cel?.y,
            cel?.opacity,
            cel?.zIndex,
          );
        }
      }
      const canCache =
        !hasLinkedGhost && !editingBackground && viewBytes <= ONION_SKIN_CACHE_BUDGET_BYTES;
      let base: PixelBuffer;
      if (canCache && this.behindBase && sameCacheKey(this.behindKey, behindKey)) {
        base = cloneBuffer(this.behindBase);
      } else {
        base = renderTimelineViewport(
          filterLayers(t, (l) => isBackgroundLayer(l)),
          view,
          frame,
        );
        for (const ghost of ghosts) over(base, renderGhostFrameBuffer(t, view, s, selected, ghost));
        if (canCache) {
          this.frontKey = [];
          this.frontBuffers = [];
          this.behindKey = behindKey;
          this.behindBase = cloneBuffer(base);
        } else {
          this.clear();
        }
      }
      over(
        base,
        renderTimelineViewport(
          filterLayers(t, (l) => !isBackgroundLayer(l)),
          view,
          frame,
          overlay,
        ),
      );
      return base;
    }

    const current = renderTimelineViewport(t, view, frame, overlay);
    const canCacheFront =
      !hasLinkedGhost && ghosts.length * viewBytes <= ONION_SKIN_CACHE_BUDGET_BYTES;
    if (canCacheFront && sameCacheKey(this.frontKey, ghostKey)) {
      for (const buffer of this.frontBuffers) over(current, buffer);
    } else if (canCacheFront) {
      const buffers: PixelBuffer[] = [];
      for (const ghost of ghosts) {
        const buffer = renderGhostFrameBuffer(t, view, s, selected, ghost);
        buffers.push(buffer);
        over(current, buffer);
      }
      this.behindKey = [];
      this.behindBase = null;
      this.frontKey = ghostKey;
      this.frontBuffers = buffers;
    } else {
      this.clear();
      for (const ghost of ghosts)
        over(current, renderGhostFrameBuffer(t, view, s, selected, ghost));
    }
    return current;
  }
}

function renderOnionSkin(
  t: SpriteTimeline,
  view: TimelineViewport,
  settings: OnionSkinSettings,
  frame: number,
  overlay: TimelineViewportOverlay | undefined,
  cache?: OnionSkinLayerCache,
): PixelBuffer {
  const s = normalizeOnionSkin(settings);
  if (!s.active || t.frames.length < 2) return renderTimelineViewport(t, view, frame, overlay);
  const selected = selectedOnionLayerIndices(t, s.currentLayer);
  const ghosts = onionSkinFrames(t, s, frame);
  if (cache) return cache.renderCached(t, view, s, frame, overlay, selected, ghosts);
  const current =
    s.position === "behind"
      ? renderTimelineViewport(
          filterLayers(t, (l) => isBackgroundLayer(l)),
          view,
          frame,
        )
      : renderTimelineViewport(t, view, frame, overlay);
  for (const ghost of ghosts) over(current, renderGhostFrameBuffer(t, view, s, selected, ghost));
  if (s.position === "behind")
    over(
      current,
      renderTimelineViewport(
        filterLayers(t, (l) => !isBackgroundLayer(l)),
        view,
        frame,
        overlay,
      ),
    );
  return current;
}

/** View-only renderer; callers must never use onion pixels for export/eyedropper.
 * Aseprite layering is background → behind ghosts → transparent sprite → front
 * ghosts. Per-layer global opacity is multiplied before the normal/tint blend. */
export function renderOnionSkinViewport(
  t: SpriteTimeline,
  view: TimelineViewport,
  settings: OnionSkinSettings,
  frame = t.activeFrame,
  overlay?: TimelineViewportOverlay,
): PixelBuffer {
  return renderOnionSkin(t, view, settings, frame, overlay);
}
