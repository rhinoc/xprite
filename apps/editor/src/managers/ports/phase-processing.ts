import type { PixelBuffer } from "@xprite/editor-core/base";
import type {
  PhaseBakeOptions,
  PhaseEvaluateOptions,
  SceneLayerInput,
  ScenePhaseBake,
} from "@xprite/editor-core/image-editing";

export enum PhaseProcessingOperation {
  Bake = "bake",
  Evaluate = "evaluate",
  ReadMaps = "read-maps",
}

export enum PhaseProcessingFailure {
  SceneUnavailable = "scene-unavailable",
}

export interface PhaseBakedMapEntry {
  layerId: string;
  name: string;
  phaseMap: PixelBuffer;
  normalMap: PixelBuffer;
}

export interface PhaseBakeInput {
  operation: PhaseProcessingOperation.Bake;
  sceneKey: string;
  layers: readonly SceneLayerInput[];
  options: PhaseBakeOptions;
  evaluate: PhaseEvaluateOptions;
  includeGpuScene: boolean;
}

export interface PhaseBakeResult {
  operation: PhaseProcessingOperation.Bake;
  pixels: PixelBuffer;
  phaseMapPreview: PixelBuffer;
  estimatedLightAngle: number | null;
  gpuScene: ScenePhaseBake | null;
  layerCount: number;
  width: number;
  height: number;
}

export interface PhaseEvaluateResult {
  operation: PhaseProcessingOperation.Evaluate;
  pixels: PixelBuffer;
}

export interface PhaseReadMapsResult {
  operation: PhaseProcessingOperation.ReadMaps;
  maps: readonly PhaseBakedMapEntry[];
}

export type PhaseProcessingResult = PhaseBakeResult | PhaseEvaluateResult | PhaseReadMapsResult;

export interface PhaseProcessingPort {
  bake(input: Omit<PhaseBakeInput, "operation">): Promise<PhaseBakeResult>;
  evaluate(options: PhaseEvaluateOptions): Promise<PhaseEvaluateResult>;
  readMaps(): Promise<PhaseReadMapsResult>;
  dispose(): void;
}

export type PhaseProcessingFactory = () => PhaseProcessingPort;
