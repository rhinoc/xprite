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

/** Caches rendered onion-skin ghost frames across live strokes on the active frame. */
export class OnionSkinLayerCache {
  private ghostKey: unknown[] = [];
  private ghostBuffers: PixelBuffer[] = [];
  private behindKey: unknown[] = [];
  private behindBase: PixelBuffer | null = null;

  clear(): void {
    this.ghostKey = [];
    this.ghostBuffers = [];
    this.behindKey = [];
    this.behindBase = null;
  }

  render(
    t: SpriteTimeline,
    view: TimelineViewport,
    settings: OnionSkinSettings,
    frame = t.activeFrame,
    overlay?: TimelineViewportOverlay,
  ): PixelBuffer {
    const s = normalizeOnionSkin(settings);
    if (!s.active || t.frames.length < 2) return renderTimelineViewport(t, view, frame, overlay);

    const selected = selectedOnionLayerIndices(t, s.currentLayer);
    const ghosts = onionSkinFrames(t, s, frame);
    const activeFrameData = t.frames[frame];
    const activePixels = new Set<PixelBuffer>();
    if (activeFrameData) {
      for (const cel of activeFrameData.cels) {
        if (cel) activePixels.add(cel.pixels);
      }
    }

    let hasLinkedGhost = false;
    const ghostKey: unknown[] = [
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
      ghostKey.push(
        layer.id,
        layer.kind,
        layer.parentId,
        layer.visible,
        layer.opacity,
        layer.flags,
        selected.has(i),
      );
    }
    ghostKey.push(ghosts.length);
    for (const ghost of ghosts) {
      ghostKey.push(ghost.frame, ghost.offset, ghost.opacity);
      const ghostFrame = t.frames[ghost.frame];
      for (let i = 0; i < t.layers.length; i++) {
        if (!selected.has(i) || !t.layers[i].visible) continue;
        const cel = ghostFrame?.cels[i];
        if (cel) {
          if (activePixels.has(cel.pixels)) hasLinkedGhost = true;
          ghostKey.push(cel, cel.pixels, cel.x, cel.y, cel.opacity, cel.zIndex);
        } else {
          ghostKey.push(null);
        }
      }
    }

    let ghostBuffers: PixelBuffer[];
    if (!hasLinkedGhost && sameCacheKey(this.ghostKey, ghostKey)) {
      ghostBuffers = this.ghostBuffers;
    } else {
      ghostBuffers = ghosts.map((ghost) => renderGhostFrameBuffer(t, view, s, selected, ghost));
      if (hasLinkedGhost) {
        this.ghostKey = [];
        this.ghostBuffers = [];
        this.behindKey = [];
        this.behindBase = null;
      } else {
        this.ghostKey = ghostKey;
        this.ghostBuffers = ghostBuffers;
      }
    }

    if (s.position === "behind") {
      const editingBackground = isBackgroundLayer(t.layers[t.activeLayer]);
      const bgKey: unknown[] = [ghostBuffers];
      if (!editingBackground && activeFrameData) {
        for (let i = 0; i < t.layers.length; i++) {
          const layer = t.layers[i];
          if (!isBackgroundLayer(layer) || !layer.visible) continue;
          const cel = activeFrameData.cels[i];
          bgKey.push(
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
      let base: PixelBuffer;
      if (
        !hasLinkedGhost &&
        !editingBackground &&
        this.behindBase &&
        sameCacheKey(this.behindKey, bgKey)
      ) {
        base = {
          width: this.behindBase.width,
          height: this.behindBase.height,
          data: new Uint8ClampedArray(this.behindBase.data),
        };
      } else {
        base = renderTimelineViewport(
          filterLayers(t, (l) => isBackgroundLayer(l)),
          view,
          frame,
        );
        for (const ghostBuffer of ghostBuffers) over(base, ghostBuffer);
        if (!hasLinkedGhost && !editingBackground) {
          this.behindKey = bgKey;
          this.behindBase = {
            width: base.width,
            height: base.height,
            data: new Uint8ClampedArray(base.data),
          };
        } else {
          this.behindKey = [];
          this.behindBase = null;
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
    for (const ghostBuffer of ghostBuffers) over(current, ghostBuffer);
    return current;
  }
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
  const s = normalizeOnionSkin(settings);
  if (!s.active || t.frames.length < 2) return renderTimelineViewport(t, view, frame, overlay);
  const current =
    s.position === "behind"
      ? renderTimelineViewport(
          filterLayers(t, (l) => isBackgroundLayer(l)),
          view,
          frame,
        )
      : renderTimelineViewport(t, view, frame, overlay);
  const selected = selectedOnionLayerIndices(t, s.currentLayer);
  for (const ghost of onionSkinFrames(t, s, frame)) {
    over(current, renderGhostFrameBuffer(t, view, s, selected, ghost));
  }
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
