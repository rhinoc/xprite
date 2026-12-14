import type { PixelBuffer } from "@xprite/editor-core/base";
import type { PhaseEvaluateOptions, ScenePhaseBake } from "@xprite/editor-core/image-editing";

export interface PhaseWebGLRendererPort {
  setScene(scene: ScenePhaseBake, original?: PixelBuffer): void;
  render(options: PhaseEvaluateOptions): void;
  dispose(): void;
}

export type PhaseWebGLRendererFactory = (
  canvas: HTMLCanvasElement,
) => PhaseWebGLRendererPort | null;
