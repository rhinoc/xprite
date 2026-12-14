import type { ToolWheelInput } from "$/managers/ports/preview";
import type { Rgba } from "@xprite/editor-core/base";
import type { PixelBuffer } from "@xprite/editor-core/base";
import type { PaletteBrowserChoice } from "@xprite/editor-ui/palette/model";
import type {
  PixelateOptions,
  PixelationAlgorithm,
  PixelationSize,
  PixelGridAnalysis,
} from "@xprite/pixelate";
export type PixelationAiOutlineMode = 1 | 2 | 3;

export interface PixelationAiProgress {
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

interface PixelationAiRequest {
  targetLong: number;
  outlineMode: PixelationAiOutlineMode;
  seed: number;
}

interface PixelationAiPort {
  checkSupport?(): Promise<boolean>;
  redraw(
    image: PixelBuffer,
    options: PixelationAiRequest,
    callbacks?: {
      onProgress?: (progress: PixelationAiProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<{ pixels: PixelBuffer; elapsedMs: number }>;
  dispose(): Promise<void> | void;
}

export interface PixelationPort {
  readWheel(event: WheelEvent): ToolWheelInput;
  paletteResources(): { choices: readonly PaletteBrowserChoice[] };
  detectGrid(
    image: PixelBuffer,
    algorithm?: PixelationAlgorithm,
    size?: PixelationSize,
  ): Promise<PixelGridAnalysis>;
  read(file: File): Promise<PixelBuffer>;
  example(): Promise<File>;
  convert(image: PixelBuffer, options: PixelateOptions): Promise<PixelBuffer>;
  ai?: PixelationAiPort;
  save(pixels: PixelBuffer, name: string): Promise<void>;
  edit(pixels: PixelBuffer, name: string, palette?: readonly Rgba[]): Promise<void>;
  /** Start the background worker as a file starts opening, so its startup overlaps the read. */
  prepare(): void;
  dispose(): void;
}
