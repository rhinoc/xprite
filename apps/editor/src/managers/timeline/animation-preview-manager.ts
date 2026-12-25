import { useState } from "react";

import {
  startPlaybackLoop,
  type DemandPlaybackOptions,
} from "@xprite/bedrock/browser/playback-scheduler";
import {
  AnimationPreviewPlayer,
  convertPixelsToSrgb,
  documentToScreen,
  effectiveLayerVisible,
  hasVisibleReferenceLayers,
  renderAnimationPreview,
  renderTimelineFrame,
  workingColorProfile,
  type PlaybackSettings,
  type Point,
  type SpriteTimeline,
} from "@xprite/editor-core";

/** Playback commands exposed to the animation preview view. */
function createAnimationPreviewController() {
  const player = new AnimationPreviewPlayer();
  return {
    get frame() {
      return player.frame;
    },
    get playing() {
      return player.playing;
    },
    sync: (frame: number) => player.sync(frame),
    stop: (settings: PlaybackSettings) => player.stop(settings),
    play: (timeline: SpriteTimeline, settings: PlaybackSettings, frame?: number) =>
      player.play(timeline, settings, frame),
    advance: (timeline: SpriteTimeline, elapsed: number, settings: PlaybackSettings) =>
      player.advance(timeline, elapsed, settings),
    nextFrameDelay: (timeline: SpriteTimeline, settings: PlaybackSettings) =>
      player.nextFrameDelay(timeline, settings),
  };
}

export function useAnimationPreviewManager() {
  const [controller] = useState(createAnimationPreviewController);
  return controller;
}

export function startAnimationPreviewLoop(options: DemandPlaybackOptions): () => void {
  return startPlaybackLoop(options);
}

/** True when fullscreen panning via cached document-resolution drawImage matches
 * viewport sampling (no reference layers, no out-of-bounds cels, integer display scale). */
export function canFastPanFullscreenPreview(
  timeline: SpriteTimeline,
  frame: number,
  document: { width: number; height: number },
  zoom: number,
): boolean {
  if (hasVisibleReferenceLayers(timeline) || !Number.isInteger(zoom * 2) || zoom <= 0) return false;
  const frameData = timeline.frames[frame];
  if (!frameData) return false;
  for (let i = 0; i < timeline.layers.length; i++) {
    if (!effectiveLayerVisible(timeline, i)) continue;
    const cel = frameData.cels[i];
    if (!cel) continue;
    const b = cel.preciseBounds ?? {
      x: cel.x,
      y: cel.y,
      width: cel.pixels.width,
      height: cel.pixels.height,
    };
    if (b.x < 0 || b.y < 0 || b.x + b.width > document.width || b.y + b.height > document.height)
      return false;
  }
  return true;
}

/** Render the selected timeline frame for the preview surface. */
export function renderTimelinePreview(...args: Parameters<typeof renderAnimationPreview>) {
  return renderAnimationPreview(...args);
}

/** Render a document-resolution sRGB frame for hardware-accelerated panning in fullscreen preview. */
export function renderTimelineFrameSrgb(
  timeline: SpriteTimeline,
  frame: number,
  document: { width: number; height: number },
) {
  return convertPixelsToSrgb(
    renderTimelineFrame(timeline, document.width, document.height, frame),
    workingColorProfile(timeline),
  );
}

export function previewSpriteOrigin(
  viewport: { width: number; height: number },
  document: { width: number; height: number },
  zoom: number,
  pan: Point,
): Point {
  const origin = documentToScreen(
    { x: 0, y: 0 },
    { width: viewport.width / 2, height: viewport.height / 2 },
    document,
    { zoom, pan },
  );
  return { x: Math.trunc(origin.x) * 2, y: Math.trunc(origin.y) * 2 };
}
