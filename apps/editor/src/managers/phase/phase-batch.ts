import {
  buildPhaseBakeOptions,
  buildPhaseEvaluateOptions,
  PhaseOutputKind,
  type PhaseOutputSettings,
  type PhaseSettings,
} from "$/managers/phase/phase-draft";
import type { PhaseProcessingPort } from "$/managers/ports/phase-processing";
import type { PixelBuffer } from "@xprite/editor-core/base";
import type {
  PhaseAnimationFrame,
  PhaseFrameOutput,
  SceneLayerInput,
} from "@xprite/editor-core/image-editing";

const MS_PER_SECOND = 1000;

function abortError(): DOMException {
  return new DOMException("Phase generation cancelled", "AbortError");
}

export async function runPhaseStaticFramesBatch({
  frames,
  durations,
  settings,
  extractFrame,
  processor,
  signal,
  onProgress,
}: {
  frames: readonly number[];
  durations: readonly number[];
  settings: PhaseSettings;
  extractFrame: (frame: number) => { sceneKey: string; layers: readonly SceneLayerInput[] };
  processor: PhaseProcessingPort;
  signal: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}): Promise<PhaseFrameOutput[]> {
  const bakeOptions = buildPhaseBakeOptions(settings);
  const results: PhaseFrameOutput[] = [];
  let elapsedMs = 0;
  for (let index = 0; index < frames.length; index++) {
    if (signal.aborted) throw abortError();
    const frame = frames[index];
    const extracted = extractFrame(frame);
    const evaluateOptions = buildPhaseEvaluateOptions(settings, {
      time: elapsedMs / MS_PER_SECOND,
    });
    const baked = await processor.bake({
      sceneKey: extracted.sceneKey,
      layers: extracted.layers,
      options: bakeOptions,
      evaluate: evaluateOptions,
      includeGpuScene: false,
    });
    if (signal.aborted) throw abortError();
    results.push({ frame, pixels: baked.pixels });
    elapsedMs += Math.max(1, durations[index] ?? 100);
    onProgress?.(index + 1, frames.length);
  }
  return results;
}

export async function runPhaseAnimationBatch({
  sceneKey,
  layers,
  settings,
  output,
  processor,
  signal,
  onProgress,
}: {
  sceneKey: string;
  layers: readonly SceneLayerInput[];
  settings: PhaseSettings;
  output: PhaseOutputSettings;
  processor: PhaseProcessingPort;
  signal: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}): Promise<PhaseAnimationFrame[]> {
  const total = Math.max(2, output.frameCount);
  const duration = Math.max(20, output.frameDuration);
  const isLoop = output.kind === PhaseOutputKind.Loop;
  const loopDuration = isLoop ? (total * duration) / MS_PER_SECOND : undefined;
  const bakeOptions = buildPhaseBakeOptions(settings);
  const frames: PhaseAnimationFrame[] = [];

  for (let index = 0; index < total; index++) {
    if (signal.aborted) throw abortError();
    const t = total > 1 ? index / (total - 1) : 1;
    const progress = isLoop
      ? settings.progress
      : output.fromProgress + (output.toProgress - output.fromProgress) * t;
    const time = (index * duration) / MS_PER_SECOND;
    const evaluateOptions = buildPhaseEvaluateOptions(settings, {
      progress,
      time,
      loopDuration,
    });

    let pixels: PixelBuffer;
    if (index === 0) {
      const baked = await processor.bake({
        sceneKey,
        layers,
        options: bakeOptions,
        evaluate: evaluateOptions,
        includeGpuScene: false,
      });
      pixels = baked.pixels;
    } else {
      const evaluated = await processor.evaluate(evaluateOptions);
      pixels = evaluated.pixels;
    }
    if (signal.aborted) throw abortError();
    frames.push({ pixels, duration });
    onProgress?.(index + 1, total);
  }

  return frames;
}
