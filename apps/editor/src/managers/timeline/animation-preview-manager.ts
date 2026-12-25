import { useState } from "react";

import {
  AnimationPreviewPlayer,
  convertPixelsToSrgb,
  documentToScreen,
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
