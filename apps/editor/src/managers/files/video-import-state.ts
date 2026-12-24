import {
  VideoImportPhase,
  type VideoImportMetadata,
  type VideoImportProgress,
  type VideoImportSettings,
} from "$/managers/ports/video-import";
import type { PixelGridAnalysis } from "@xprite/pixelate";

export enum VideoImportStage {
  Idle = "idle",
  Loading = "loading",
  Ready = "ready",
  Importing = "importing",
  Error = "error",
}

export interface VideoImportSnapshot {
  stage: VideoImportStage;
  name: string;
  metadata: VideoImportMetadata | null;
  grid: PixelGridAnalysis | null;
  analyzing: boolean;
  outputSize: { width: number; height: number };
  settings: VideoImportSettings | null;
  previewUrl: string | null;
  previewTime: number;
  previewing: boolean;
  playing: boolean;
  thumbnails: readonly (string | null)[];
  previewError: string | null;
  error: string | null;
  validationError: string | null;
  frameCount: number;
  progress: VideoImportProgress;
}

export const IDLE_VIDEO_IMPORT_SNAPSHOT: VideoImportSnapshot = {
  stage: VideoImportStage.Idle,
  name: "",
  metadata: null,
  grid: null,
  analyzing: false,
  outputSize: { width: 1, height: 1 },
  settings: null,
  previewUrl: null,
  previewTime: 0,
  previewing: false,
  playing: false,
  thumbnails: [],
  previewError: null,
  error: null,
  validationError: null,
  frameCount: 0,
  progress: { phase: VideoImportPhase.Reading, completed: 0, total: 0, fraction: 0 },
};

export function videoProjectFileName(name: string): string {
  return `${name.replace(/\.[^.]+$/, "") || "Video"}.aseprite`;
}
