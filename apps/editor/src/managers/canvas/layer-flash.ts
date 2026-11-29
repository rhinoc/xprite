import {
  effectiveLayerVisible,
  LAYER_REFERENCE,
  layerSubtree,
  UINT8_MAX,
  type EditorDocument,
  type EditorSnapshot,
  type PixelBuffer,
} from "@xprite/editor-core";

export const LAYER_FLASH_DURATION_MS = 260;
const LAYER_FLASH_ATTACK_MS = 45;
const LAYER_FLASH_INITIAL_INTENSITY = 0.35;
const LAYER_FLASH_DECAY_EXPONENT = 1.8;
const LAYER_FLASH_MAX_ALPHA = 0.62;
const RGBA_CHANNELS = 4;
const ALPHA_CHANNEL_OFFSET = 3;

export interface LayerFlashMask {
  readonly pixels: PixelBuffer;
  readonly x: number;
  readonly y: number;
}

export interface ActiveLayerFlash {
  readonly id: number;
  readonly mask: LayerFlashMask;
  readonly alpha: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

interface FlashMaskSource {
  readonly pixels: PixelBuffer;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly scaled: boolean;
}

/** Smooth flash opacity curve: immediate subtle onset, brief peak, smooth ease-out decay. */
export function layerFlashAlpha(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs >= LAYER_FLASH_DURATION_MS)
    return 0;
  let intensity: number;
  if (elapsedMs < LAYER_FLASH_ATTACK_MS) {
    intensity =
      LAYER_FLASH_INITIAL_INTENSITY +
      (1 - LAYER_FLASH_INITIAL_INTENSITY) * (elapsedMs / LAYER_FLASH_ATTACK_MS);
  } else {
    const remaining =
      1 - (elapsedMs - LAYER_FLASH_ATTACK_MS) / (LAYER_FLASH_DURATION_MS - LAYER_FLASH_ATTACK_MS);
    intensity = Math.pow(Math.max(0, remaining), LAYER_FLASH_DECAY_EXPONENT);
  }
  return intensity * LAYER_FLASH_MAX_ALPHA;
}

function collectFlashMaskSources(document: EditorDocument): FlashMaskSource[] {
  const timeline = document.timeline;
  if (!timeline) {
    if (!document.layer.visible) return [];
    return [
      {
        pixels: document.layer.pixels,
        x: document.layer.x,
        y: document.layer.y,
        width: document.layer.pixels.width,
        height: document.layer.pixels.height,
        scaled: false,
      },
    ];
  }

  const activeLayer = timeline.activeLayer;
  const layer = timeline.layers[activeLayer];
  const frame = timeline.frames[timeline.activeFrame];
  if (!layer || !frame || !effectiveLayerVisible(timeline, activeLayer)) return [];

  const targetIndices =
    layer.kind === "group"
      ? layerSubtree(timeline, activeLayer).filter(
          (index) =>
            index !== activeLayer &&
            timeline.layers[index]?.kind !== "group" &&
            effectiveLayerVisible(timeline, index),
        )
      : [activeLayer];

  const sources: FlashMaskSource[] = [];
  for (const index of targetIndices) {
    const targetLayer = timeline.layers[index];
    const cel = frame.cels[index];
    if (!targetLayer || !cel) continue;
    if (
      index === activeLayer &&
      targetLayer.kind === "tilemap" &&
      document.layer.pixels !== cel.pixels
    ) {
      sources.push({
        pixels: document.layer.pixels,
        x: document.layer.x,
        y: document.layer.y,
        width: document.layer.pixels.width,
        height: document.layer.pixels.height,
        scaled: false,
      });
    } else if ((targetLayer.flags & LAYER_REFERENCE) !== 0 && cel.preciseBounds) {
      sources.push({
        pixels: cel.pixels,
        x: cel.preciseBounds.x,
        y: cel.preciseBounds.y,
        width: cel.preciseBounds.width,
        height: cel.preciseBounds.height,
        scaled: true,
      });
    } else {
      sources.push({
        pixels: cel.pixels,
        x: cel.x,
        y: cel.y,
        width: cel.pixels.width,
        height: cel.pixels.height,
        scaled: false,
      });
    }
  }
  return sources;
}

/** Build a white alpha-silhouette mask for the active layer (or visible group subtree) clipped to document bounds. */
export function buildLayerFlashMask(document: EditorDocument): LayerFlashMask | null {
  if (document.width <= 0 || document.height <= 0) return null;
  const sources = collectFlashMaskSources(document);
  if (!sources.length) return null;

  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  for (const source of sources) {
    if (
      source.width <= 0 ||
      source.height <= 0 ||
      source.pixels.width <= 0 ||
      source.pixels.height <= 0
    )
      continue;
    const sourceLeft = Math.max(0, Math.floor(source.x));
    const sourceTop = Math.max(0, Math.floor(source.y));
    const sourceRight = Math.min(document.width, Math.ceil(source.x + source.width));
    const sourceBottom = Math.min(document.height, Math.ceil(source.y + source.height));
    if (sourceRight <= sourceLeft || sourceBottom <= sourceTop) continue;
    if (sourceLeft < left) left = sourceLeft;
    if (sourceTop < top) top = sourceTop;
    if (sourceRight > right) right = sourceRight;
    if (sourceBottom > bottom) bottom = sourceBottom;
  }

  if (right <= left || bottom <= top) return null;

  const maskWidth = right - left;
  const maskHeight = bottom - top;
  const data = new Uint8ClampedArray(maskWidth * maskHeight * RGBA_CHANNELS);
  let hasOpaquePixels = false;

  for (const source of sources) {
    const srcWidth = source.pixels.width;
    const srcHeight = source.pixels.height;
    if (source.width <= 0 || source.height <= 0 || srcWidth <= 0 || srcHeight <= 0) continue;
    const sourceLeft = Math.max(left, Math.floor(source.x));
    const sourceTop = Math.max(top, Math.floor(source.y));
    const sourceRight = Math.min(right, Math.ceil(source.x + source.width));
    const sourceBottom = Math.min(bottom, Math.ceil(source.y + source.height));
    if (sourceRight <= sourceLeft || sourceBottom <= sourceTop) continue;

    const srcData = source.pixels.data;
    const unscaled = !source.scaled && Number.isInteger(source.x) && Number.isInteger(source.y);
    if (unscaled) {
      const originX = source.x;
      const originY = source.y;
      for (let docY = sourceTop; docY < sourceBottom; docY++) {
        const srcRowOffset = (docY - originY) * srcWidth;
        const dstRowOffset = (docY - top) * maskWidth;
        for (let docX = sourceLeft; docX < sourceRight; docX++) {
          const alpha =
            srcData[(srcRowOffset + (docX - originX)) * RGBA_CHANNELS + ALPHA_CHANNEL_OFFSET];
          if (alpha === 0) continue;
          const dstIndex = (dstRowOffset + (docX - left)) * RGBA_CHANNELS;
          if (alpha > data[dstIndex + ALPHA_CHANNEL_OFFSET]) {
            data[dstIndex] = UINT8_MAX;
            data[dstIndex + 1] = UINT8_MAX;
            data[dstIndex + 2] = UINT8_MAX;
            data[dstIndex + ALPHA_CHANNEL_OFFSET] = alpha;
            hasOpaquePixels = true;
          }
        }
      }
    } else {
      for (let docY = sourceTop; docY < sourceBottom; docY++) {
        const srcY = Math.max(
          0,
          Math.min(
            srcHeight - 1,
            Math.floor(((docY + 0.5 - source.y) / source.height) * srcHeight),
          ),
        );
        const srcRowOffset = srcY * srcWidth;
        const dstRowOffset = (docY - top) * maskWidth;
        for (let docX = sourceLeft; docX < sourceRight; docX++) {
          const srcX = Math.max(
            0,
            Math.min(srcWidth - 1, Math.floor(((docX + 0.5 - source.x) / source.width) * srcWidth)),
          );
          const alpha = srcData[(srcRowOffset + srcX) * RGBA_CHANNELS + ALPHA_CHANNEL_OFFSET];
          if (alpha === 0) continue;
          const dstIndex = (dstRowOffset + (docX - left)) * RGBA_CHANNELS;
          if (alpha > data[dstIndex + ALPHA_CHANNEL_OFFSET]) {
            data[dstIndex] = UINT8_MAX;
            data[dstIndex + 1] = UINT8_MAX;
            data[dstIndex + 2] = UINT8_MAX;
            data[dstIndex + ALPHA_CHANNEL_OFFSET] = alpha;
            hasOpaquePixels = true;
          }
        }
      }
    }
  }

  if (!hasOpaquePixels) return null;
  return {
    pixels: { width: maskWidth, height: maskHeight, data },
    x: left,
    y: top,
  };
}

interface ActiveFlashRecord {
  readonly id: number;
  readonly startLayerX: number;
  readonly startLayerY: number;
  readonly startedAt: number;
  readonly mask: LayerFlashMask;
}

/** Tracks per-canvas layer selection changes and advances the transient flash animation. */
export class LayerFlashTracker {
  private lastDocumentId: number | null = null;
  private lastLayerId: string | null = null;
  private lastFrame = -1;
  private lastPersistenceRevision = -1;
  private nextFlashId = 1;
  private active: ActiveFlashRecord | null = null;

  reset(): void {
    this.lastDocumentId = null;
    this.lastLayerId = null;
    this.lastFrame = -1;
    this.lastPersistenceRevision = -1;
    this.active = null;
  }

  update(snapshot: EditorSnapshot, enabled: boolean, now: number): ActiveLayerFlash | null {
    const doc = snapshot.document;
    if (!doc) {
      this.reset();
      return null;
    }

    const timeline = doc.timeline;
    const layerId = timeline
      ? (timeline.layers[timeline.activeLayer]?.id ?? String(timeline.activeLayer))
      : doc.layer.name;
    const frame = timeline?.activeFrame ?? 0;
    const docId = doc.id ?? null;

    if (this.lastDocumentId !== docId) {
      this.lastDocumentId = docId;
      this.lastLayerId = layerId;
      this.lastFrame = frame;
      this.lastPersistenceRevision = snapshot.persistenceRevision;
      this.active = null;
      return null;
    }

    const layerChanged = layerId !== this.lastLayerId;
    const frameChanged = frame !== this.lastFrame;
    const persistenceChanged = snapshot.persistenceRevision !== this.lastPersistenceRevision;

    this.lastLayerId = layerId;
    this.lastFrame = frame;
    this.lastPersistenceRevision = snapshot.persistenceRevision;

    if (!enabled || snapshot.playing) {
      this.active = null;
      return null;
    }

    const previewAllowsFlash = !snapshot.preview || snapshot.preview.tool === "move";
    if (layerChanged && !persistenceChanged && previewAllowsFlash) {
      const mask = buildLayerFlashMask(doc);
      this.active = mask
        ? {
            id: this.nextFlashId++,
            startLayerX: doc.layer.x,
            startLayerY: doc.layer.y,
            startedAt: now,
            mask,
          }
        : null;
    } else if (
      this.active &&
      (persistenceChanged ||
        frameChanged ||
        !previewAllowsFlash ||
        !!snapshot.floatingPaste ||
        !!snapshot.inlineText)
    ) {
      this.active = null;
    }

    if (!this.active) return null;
    const alpha = layerFlashAlpha(now - this.active.startedAt);
    if (alpha <= 0) {
      this.active = null;
      return null;
    }

    return {
      id: this.active.id,
      mask: this.active.mask,
      alpha,
      offsetX: doc.layer.x - this.active.startLayerX,
      offsetY: doc.layer.y - this.active.startLayerY,
    };
  }
}
