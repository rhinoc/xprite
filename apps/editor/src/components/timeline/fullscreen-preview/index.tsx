import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useSceneBounds } from "$/components/canvas/scene-bounds";
import { tUi } from "$/i18n";
import {
  canFastPanFullscreenPreview,
  previewSpriteOrigin,
  renderTimelineFrameSrgb,
  renderTimelinePreview,
} from "$/managers/timeline/animation-preview-manager";
import {
  fullscreenPreviewKeyAction,
  FullscreenPreviewKeyAction,
} from "$/managers/timeline/fullscreen-preview";
import type { TimelineSnapshot } from "$/managers/timeline/timeline-manager";
import { parseEditorColor } from "$/managers/tools/color-control";
import { CanvasSurface, createUiPortal } from "@xprite/ui";
import { useUiAssets } from "@xprite/ui/assets";
import { surfaceLayout } from "@xprite/ui/canvas";
import { clientDeltaToLocal, clientPoint, isImeKeyboardEvent } from "@xprite/ui/utils";

import styles from "$/components/timeline/fullscreen-preview/fullscreen-preview.module.css";

const PREVIEW_CHECKER_DARK = "#808080";
const PREVIEW_CHECKER_LIGHT = "#c0c0c0";
const PREVIEW_OUTLINE_COLOR = "#000000";
const PREVIEW_OUTLINE_WIDTH = 2;
const PREVIEW_CHECKER_STEP = 32;

export interface FullscreenPreviewProps {
  snapshot: TimelineSnapshot;
  onClose(): void;
  onStepFrame(action: FullscreenPreviewKeyAction): void;
}

/**
 * Aseprite FullscreenPreview (F8, cmd_fullscreen_preview.cpp): the sprite at the editor zoom over
 * the whole window. Moving the mouse pans; frame navigation keys change the frame; a click or any
 * other key closes it.
 */
export function FullscreenPreview({ snapshot, onClose, onStepFrame }: FullscreenPreviewProps) {
  const scene = useSceneBounds();
  const assets = useUiAssets();
  const [pan, setPan] = useState(() => ({ ...(snapshot.view.pan ?? { x: 0, y: 0 }) }));
  const last = useRef<{ x: number; y: number } | null>(null);
  const callbacks = useRef({ onClose, onStepFrame });
  callbacks.current = { onClose, onStepFrame };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (isImeKeyboardEvent(event)) return;
      event.preventDefault();
      event.stopPropagation();
      // Keys arrive at the window before any control; this surface owns them while open.
      const action = fullscreenPreviewKeyAction(event.key);
      if (action === FullscreenPreviewKeyAction.Close) callbacks.current.onClose();
      else callbacks.current.onStepFrame(action);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const document = snapshot.document;
  const timeline = document?.timeline;
  const zoom = snapshot.view.zoom;
  const fastPan =
    !!document &&
    !!timeline &&
    canFastPanFullscreenPreview(timeline, timeline.activeFrame, document, zoom);
  const spriteCanvas = useMemo(() => {
    if (!fastPan || !document || !timeline || typeof globalThis.document === "undefined")
      return null;
    const pixels = renderTimelineFrameSrgb(timeline, timeline.activeFrame, document);
    const offscreen = globalThis.document.createElement("canvas");
    offscreen.width = pixels.width;
    offscreen.height = pixels.height;
    const context = offscreen.getContext("2d");
    if (context && pixels.width > 0 && pixels.height > 0) {
      context.putImageData(
        new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height),
        0,
        0,
      );
    }
    return offscreen;
  }, [fastPan, document, timeline, timeline?.activeFrame, snapshot.pixelRevision]);
  const width = Math.max(1, Math.round(scene.width));
  const height = Math.max(1, Math.round(scene.height));
  const faceColor = assets?.style.colors.editor_face;
  const paint = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!faceColor || !document || !timeline) return;
      if (!spriteCanvas) {
        const pixels = renderTimelinePreview(
          timeline,
          timeline.activeFrame,
          document,
          { width, height },
          zoom,
          pan,
          parseEditorColor(faceColor),
        );
        ctx.putImageData(
          new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height),
          0,
          0,
        );
        return;
      }
      const origin = previewSpriteOrigin({ width, height }, document, zoom, pan);
      const spriteWidth = document.width * zoom * 2;
      const spriteHeight = document.height * zoom * 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = faceColor;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = PREVIEW_OUTLINE_COLOR;
      ctx.fillRect(
        origin.x - PREVIEW_OUTLINE_WIDTH,
        origin.y - PREVIEW_OUTLINE_WIDTH,
        spriteWidth + PREVIEW_OUTLINE_WIDTH * 2,
        spriteHeight + PREVIEW_OUTLINE_WIDTH * 2,
      );
      ctx.save();
      ctx.beginPath();
      ctx.rect(origin.x, origin.y, spriteWidth, spriteHeight);
      ctx.clip();
      ctx.fillStyle = PREVIEW_CHECKER_DARK;
      ctx.fillRect(origin.x, origin.y, spriteWidth, spriteHeight);
      const cell = PREVIEW_CHECKER_STEP * zoom;
      if (cell > 0) {
        ctx.fillStyle = PREVIEW_CHECKER_LIGHT;
        const startX = Math.max(0, Math.floor((0 - origin.x) / cell));
        const endX = Math.min(Math.ceil(spriteWidth / cell), Math.ceil((width - origin.x) / cell));
        const startY = Math.max(0, Math.floor((0 - origin.y) / cell));
        const endY = Math.min(
          Math.ceil(spriteHeight / cell),
          Math.ceil((height - origin.y) / cell),
        );
        for (let cy = startY; cy < endY; cy++) {
          for (let cx = startX; cx < endX; cx++) {
            if ((cx + cy) & 1) ctx.fillRect(origin.x + cx * cell, origin.y + cy * cell, cell, cell);
          }
        }
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spriteCanvas, origin.x, origin.y, spriteWidth, spriteHeight);
      ctx.restore();
    },
    [faceColor, document, timeline, spriteCanvas, width, height, zoom, pan],
  );
  if (!document || !timeline) return null;
  const bounds = { x: 0, y: 0, width: scene.width, height: scene.height };
  return createUiPortal(
    <div
      className={styles.root}
      role="dialog"
      aria-modal="true"
      aria-label={tUi("ui.animation.fullscreen")}
      onPointerMove={(event) => {
        const point = clientPoint(event);
        const previous = last.current;
        last.current = point;
        if (!previous) return;
        const delta = clientDeltaToLocal(event.currentTarget, {
          x: point.x - previous.x,
          y: point.y - previous.y,
        });
        setPan((current) => ({
          x: current.x + delta.x / 2,
          y: current.y + delta.y / 2,
        }));
      }}
      onPointerUp={() => onClose()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <CanvasSurface
        bounds={bounds}
        style={{ position: "absolute", ...surfaceLayout(bounds) }}
        aria-label={tUi("ui.animation.fullscreen.canvas")}
        paint={paint}
      />
    </div>,
    globalThis.document.body,
  );
}
