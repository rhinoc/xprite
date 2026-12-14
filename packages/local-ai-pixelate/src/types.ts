import type { PixelBuffer } from "@xprite/editor-core/base";

export const AI_PIXELATE_MODEL_VERSION = "xpixel-v5";
export const AI_PIXELATE_MIN_SIDE = 16;
export const AI_PIXELATE_MAX_SIDE = 128;
export const AI_PIXELATE_DEFAULT_LONG_SIDE = 64;
export const AI_PIXELATE_DEFAULT_SEED = 42;
export const AI_PIXELATE_STEPS = 4;
export const LOCAL_DEV_MODEL_ENDPOINT = "/__local-ai-models";
export const DEFAULT_PROD_MODEL_BASE_URL = "https://models.xprite.cc";

export enum AiOutlineMode {
  None = 1,
  Standard = 2,
  Bold = 3,
}

export enum AiModelVariant {
  Q8F16 = "q8f16",
  Q8 = "q8",
}

export enum AiPixelateStage {
  Idle = "idle",
  Checking = "checking",
  Downloading = "downloading",
  Initializing = "initializing",
  Running = "running",
  Ready = "ready",
  Unsupported = "unsupported",
  Error = "error",
}

export interface AiPixelateProgress {
  stage: AiPixelateStage;
  loadedBytes: number;
  totalBytes: number;
  variant?: AiModelVariant;
  step?: number;
  totalSteps?: number;
}

export interface AiPixelateOptions {
  /** Target output long edge in pixels, clamped to [16, 128]. */
  targetLong?: number;
  /** Outline style conditioned natively during training. */
  outlineMode?: AiOutlineMode;
  /** Deterministic Gaussian initial noise seed. */
  seed?: number;
  /** Explicit alpha treatment; defaults to auto-detecting source transparency. */
  transparent?: "auto" | "rgba" | "rgb";
}

export interface AiPixelateResult {
  pixels: PixelBuffer;
  elapsedMs: number;
  variant: AiModelVariant;
  seed: number;
}

export interface WebGpuSupport {
  supported: boolean;
  shaderF16: boolean;
  reason?: string;
}

export interface LocalAiPixelatorConfig {
  /** Base URL hosting `<modelVersion>/*.onnx`, e.g. `https://models.xprite.cc` or `/__local-ai-models`. */
  modelBaseUrl?: string;
  modelVersion?: string;
}

export interface LocalAiPixelator {
  checkSupport(): Promise<WebGpuSupport>;
  redraw(
    source: PixelBuffer,
    options?: AiPixelateOptions,
    callbacks?: {
      onProgress?: (progress: AiPixelateProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<AiPixelateResult>;
  dispose(): Promise<void>;
}
