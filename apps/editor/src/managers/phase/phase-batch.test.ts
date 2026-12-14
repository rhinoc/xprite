import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  NORMAL_FRAME_TAG_PREFIX,
  NormalMapFrameScope,
} from "$/managers/normal-maps/normal-map-batch";
import { runPhaseAnimationBatch, runPhaseStaticFramesBatch } from "$/managers/phase/phase-batch";
import {
  buildPhaseBakeOptions,
  buildPhaseEvaluateOptions,
  defaultPhaseOutputSettings,
  defaultPhaseSettings,
  normalizePhaseOutputSettings,
  normalizePhaseSettings,
  PHASE_LIMITS,
  PhaseOutputDestination,
  PhaseOutputKind,
  presetSupportsParticles,
  presetSupportsWind,
  surfacePercentValue,
} from "$/managers/phase/phase-draft";
import { PhasePreferences } from "$/managers/phase/phase-preferences";
import {
  PhaseProcessingOperation,
  type PhaseBakeInput,
  type PhaseProcessingPort,
} from "$/managers/ports/phase-processing";
import { createJsonStorage } from "@xprite/bedrock/browser/json-storage";
import type { PixelBuffer } from "@xprite/editor-core/base";
import {
  LayerRole,
  PhasePresetId,
  SceneProjection,
  type PhaseEvaluateOptions,
  type SceneLayerInput,
} from "@xprite/editor-core/image-editing";

const pixel = (r: number): PixelBuffer => ({
  width: 1,
  height: 1,
  data: new Uint8ClampedArray([r, 128, 255, 255]),
});

function memoryStorage() {
  const values = new Map<string, string>();
  return createJsonStorage({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  });
}

function createFakeProcessor() {
  const bakeCalls: Array<Omit<PhaseBakeInput, "operation">> = [];
  const evaluateCalls: PhaseEvaluateOptions[] = [];
  let counter = 1;
  const port: PhaseProcessingPort = {
    bake: async (input) => {
      bakeCalls.push(input);
      const out = pixel(counter++);
      return {
        operation: PhaseProcessingOperation.Bake,
        pixels: out,
        phaseMapPreview: out,
        estimatedLightAngle: 135,
        gpuScene: null,
        layerCount: input.layers.length,
        width: 1,
        height: 1,
      };
    },
    evaluate: async (options) => {
      evaluateCalls.push(options);
      return {
        operation: PhaseProcessingOperation.Evaluate,
        pixels: pixel(counter++),
      };
    },
    readMaps: async () => ({
      operation: PhaseProcessingOperation.ReadMaps,
      maps: [],
    }),
    dispose: () => {},
  };
  return { port, bakeCalls, evaluateCalls };
}

describe("phase draft normalization and option builders", () => {
  it("clamps numeric bounds and falls back on invalid presets, projections, and outputs", () => {
    const settings = normalizePhaseSettings({
      preset: "not-a-preset",
      progress: 999,
      windAngle: -20,
      windStrength: 42.6,
      windScatter: Number.NaN,
      particles: false,
      projection: "invalid",
      manualPaintedLightAngle: true,
      paintedLightAngle: 400,
      seed: 1234567,
    });
    assert.equal(settings.preset, defaultPhaseSettings().preset);
    assert.equal(settings.progress, PHASE_LIMITS.progressMax);
    assert.equal(settings.windAngle, PHASE_LIMITS.windAngleMin);
    assert.equal(settings.windStrength, 43);
    assert.equal(settings.windScatter, defaultPhaseSettings().windScatter);
    assert.equal(settings.particles, false);
    assert.equal(settings.projection, SceneProjection.Auto);
    assert.equal(settings.manualPaintedLightAngle, true);
    assert.equal(settings.paintedLightAngle, PHASE_LIMITS.paintedLightAngleMax);
    assert.equal(settings.seed, PHASE_LIMITS.seedMax);

    const output = normalizePhaseOutputSettings({
      kind: PhaseOutputKind.Loop,
      destination: "unknown",
      frameCount: 1,
      frameDuration: 9999,
      fromProgress: -5,
      toProgress: 120,
      includeNormalMap: true,
      createTag: false,
    });
    assert.equal(output.kind, PhaseOutputKind.Loop);
    assert.equal(output.destination, PhaseOutputDestination.CurrentLayer);
    assert.equal(output.frameCount, PHASE_LIMITS.frameCountMin);
    assert.equal(output.frameDuration, PHASE_LIMITS.frameDurationMax);
    assert.equal(output.fromProgress, PHASE_LIMITS.progressMin);
    assert.equal(output.toProgress, PHASE_LIMITS.progressMax);
    assert.equal(output.includeNormalMap, true);
    assert.equal(output.createTag, false);
  });

  it("maps settings into bake/evaluate options and respects preset capabilities", () => {
    const settings = {
      ...defaultPhaseSettings(),
      preset: PhasePresetId.WinterSnow,
      progress: 50,
      windStrength: 40,
      windScatter: 80,
      manualPaintedLightAngle: true,
      paintedLightAngle: 210,
      surface: { roofSlopeDepth: 0.75 },
    };
    assert.equal(surfacePercentValue(settings, "roofSlopeDepth"), 75);
    assert.equal(presetSupportsParticles(PhasePresetId.WinterSnow), true);
    assert.equal(presetSupportsWind(PhasePresetId.WinterSnow), true);

    const bake = buildPhaseBakeOptions(settings);
    assert.equal(bake.windStrength, 0.4);
    assert.equal(bake.windScatter, 0.8);
    assert.equal(bake.paintedLightAngle, 210);
    assert.deepEqual(bake.surface, { roofSlopeDepth: 0.75 });

    const evaluated = buildPhaseEvaluateOptions(settings, { time: 0.5, loopDuration: 2 });
    assert.equal(evaluated.stage, 2);
    assert.equal(evaluated.frontProgress, 0.5);
    assert.equal(evaluated.time, 0.5);
    assert.equal(evaluated.loopDuration, 2);
    assert.equal(evaluated.particles, true);
  });
});

describe("phase batch execution", () => {
  const sampleLayers: readonly SceneLayerInput[] = [
    {
      id: "layer-1",
      name: "Ground",
      role: LayerRole.Ground,
      zIndex: 0,
      visible: true,
      pixels: pixel(10),
    },
  ];

  it("accumulates frame times across static batch frames and reports progress", async () => {
    const { port, bakeCalls } = createFakeProcessor();
    const progress: Array<[number, number]> = [];
    const controller = new AbortController();

    const results = await runPhaseStaticFramesBatch({
      frames: [0, 2, 4],
      durations: [100, 250, 150],
      settings: defaultPhaseSettings(),
      extractFrame: (frame) => ({ sceneKey: `scene-${frame}`, layers: sampleLayers }),
      processor: port,
      signal: controller.signal,
      onProgress: (completed, total) => progress.push([completed, total]),
    });

    assert.equal(results.length, 3);
    assert.deepEqual(
      bakeCalls.map((call) => [call.sceneKey, call.evaluate.time]),
      [
        ["scene-0", 0],
        ["scene-2", 0.1],
        ["scene-4", 0.35],
      ],
    );
    assert.deepEqual(progress, [
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it("bakes once and evaluates remaining frames for transition and loop animations", async () => {
    const transition = createFakeProcessor();
    const transitionFrames = await runPhaseAnimationBatch({
      sceneKey: "scene-transition",
      layers: sampleLayers,
      settings: { ...defaultPhaseSettings(), progress: 60 },
      output: {
        ...defaultPhaseOutputSettings(),
        kind: PhaseOutputKind.Transition,
        frameCount: 3,
        frameDuration: 100,
        fromProgress: 0,
        toProgress: 100,
      },
      processor: transition.port,
      signal: new AbortController().signal,
    });
    assert.equal(transitionFrames.length, 3);
    assert.equal(transition.bakeCalls.length, 1);
    assert.equal(transition.evaluateCalls.length, 2);
    assert.equal(transition.bakeCalls[0].evaluate.frontProgress, 0);
    assert.equal(transition.evaluateCalls[0].frontProgress, 0.5);
    assert.equal(transition.evaluateCalls[1].frontProgress, 1);
    assert.equal(transition.bakeCalls[0].evaluate.loopDuration, undefined);

    const loop = createFakeProcessor();
    const loopFrames = await runPhaseAnimationBatch({
      sceneKey: "scene-loop",
      layers: sampleLayers,
      settings: { ...defaultPhaseSettings(), progress: 75 },
      output: {
        ...defaultPhaseOutputSettings(),
        kind: PhaseOutputKind.Loop,
        frameCount: 4,
        frameDuration: 125,
      },
      processor: loop.port,
      signal: new AbortController().signal,
    });
    assert.equal(loopFrames.length, 4);
    assert.equal(loop.bakeCalls[0].evaluate.frontProgress, 0.75);
    assert.equal(loop.bakeCalls[0].evaluate.loopDuration, 0.5);
    assert.deepEqual(
      loop.evaluateCalls.map((call) => [call.frontProgress, call.time, call.loopDuration]),
      [
        [0.75, 0.125, 0.5],
        [0.75, 0.25, 0.5],
        [0.75, 0.375, 0.5],
      ],
    );
  });

  it("aborts cleanly mid-batch when cancelled", async () => {
    const controller = new AbortController();
    const { port, bakeCalls } = createFakeProcessor();
    const abortingPort: PhaseProcessingPort = {
      ...port,
      bake: async (input) => {
        const result = await port.bake(input);
        controller.abort();
        return result;
      },
    };
    await assert.rejects(
      runPhaseStaticFramesBatch({
        frames: [0, 1],
        durations: [100, 100],
        settings: defaultPhaseSettings(),
        extractFrame: (frame) => ({ sceneKey: `s-${frame}`, layers: sampleLayers }),
        processor: abortingPort,
        signal: controller.signal,
      }),
      (error: unknown) => error instanceof Error && error.name === "AbortError",
    );
    assert.equal(bakeCalls.length, 1);
  });
});

describe("phase preferences", () => {
  it("persists accepted settings, ignores transient frame scopes, and resets to defaults", () => {
    const storage = memoryStorage();
    const prefs = new PhasePreferences(storage);
    assert.equal(prefs.frameScope, NormalMapFrameScope.Current);

    const nextSettings = {
      ...defaultPhaseSettings(),
      preset: PhasePresetId.NightRain,
      progress: 64,
    };
    const nextOutput = {
      ...defaultPhaseOutputSettings(),
      kind: PhaseOutputKind.Loop,
      frameCount: 12,
    };
    prefs.accepted(nextSettings, nextOutput, NormalMapFrameScope.All);
    assert.equal(prefs.frameScope, NormalMapFrameScope.All);

    // Transient scopes should not overwrite remembered frameScope.
    prefs.accepted(nextSettings, nextOutput, NormalMapFrameScope.Selected);
    prefs.accepted(nextSettings, nextOutput, `${NORMAL_FRAME_TAG_PREFIX}Idle`);
    assert.equal(prefs.frameScope, NormalMapFrameScope.All);

    const restored = new PhasePreferences(storage);
    assert.equal(restored.settings.preset, PhasePresetId.NightRain);
    assert.equal(restored.settings.progress, 64);
    assert.equal(restored.output.kind, PhaseOutputKind.Loop);
    assert.equal(restored.output.frameCount, 12);
    assert.equal(restored.frameScope, NormalMapFrameScope.All);

    restored.reset();
    assert.equal(restored.settings.preset, defaultPhaseSettings().preset);
    assert.equal(restored.output.kind, defaultPhaseOutputSettings().kind);
    assert.equal(restored.frameScope, NormalMapFrameScope.Current);
  });
});
