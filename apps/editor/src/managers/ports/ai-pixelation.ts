import type { PixelBuffer } from "@xprite/editor-core/base";

export type AiPixelationOutlineMode = 1 | 2 | 3;

export interface AiPixelationProgress {
  stage:
    | "idle"
    | "checking"
    | "downloading"
    | "initializing"
    | "running"
    | "ready"
    | "unsupported"
    | "error";
  loadedBytes: number;
  totalBytes: number;
  step?: number;
  totalSteps?: number;
}

interface AiPixelationRequest {
  targetLong: number;
  outlineMode: AiPixelationOutlineMode;
  seed: number;
}

interface AiPixelationResult {
  pixels: PixelBuffer;
  elapsedMs: number;
}

export interface AiPixelationPort {
  checkSupport(): Promise<boolean>;
  redraw(
    image: PixelBuffer,
    options: AiPixelationRequest,
    callbacks?: {
      onProgress?: (progress: AiPixelationProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<AiPixelationResult>;
  dispose(): Promise<void> | void;
}

export type AiPixelationFactory = () => AiPixelationPort;
