import {
  PhaseProcessingFailure,
  PhaseProcessingOperation,
  type PhaseBakedMapEntry,
  type PhaseProcessingResult,
} from "$/managers/ports/phase-processing";
import { UINT8_MAX, type PixelBuffer } from "@xprite/editor-core/base";
import {
  createScenePhaseBaker,
  evaluateSceneFrame,
  type LayerGBuffer25D,
  type PhaseBakeOptions,
  type PhaseEvaluateOptions,
  type SceneLayerInput,
  type ScenePhaseBake,
  type ScenePhaseBaker,
} from "@xprite/editor-core/image-editing";

export type PhaseWorkerRequest = { id: number } & (
  | {
      operation: PhaseProcessingOperation.Bake;
      sceneKey: string;
      layers?: readonly SceneLayerInput[];
      options: PhaseBakeOptions;
      evaluate: PhaseEvaluateOptions;
      includeGpuScene: boolean;
    }
  | {
      operation: PhaseProcessingOperation.Evaluate;
      options: PhaseEvaluateOptions;
    }
  | {
      operation: PhaseProcessingOperation.ReadMaps;
    }
);

export type PhaseWorkerResponse = { id: number } & (PhaseProcessingResult | { error: string });

interface WorkerScope {
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<PhaseWorkerRequest>) => void,
  ): void;
  postMessage(message: PhaseWorkerResponse, transfer?: Transferable[]): void;
}

const PHASE_TONE_VISUAL_STEP = 50;
const EMPTY_FLOAT32 = new Float32Array(0);
const EMPTY_INT32 = new Int32Array(0);
const EMPTY_UINT8 = new Uint8Array(0);
const scope = globalThis as unknown as WorkerScope;

let currentSceneKey = "";
let baker: ScenePhaseBaker | null = null;
let lastBaked: ScenePhaseBake | null = null;

function buildPhaseMapPreview(baked: ScenePhaseBake): PixelBuffer {
  const { width, height, bakes } = baked;
  const count = width * height;
  const data = new Uint8ClampedArray(count * 4);
  for (let layerIndex = 0; layerIndex < bakes.length; layerIndex++) {
    const pm = bakes[layerIndex].phaseMapTexture.data;
    for (let i = 0; i < count; i++) {
      const at = i * 4;
      if (pm[at + 3] === 0) continue;
      data[at] = pm[at];
      data[at + 1] = Math.min(UINT8_MAX, pm[at + 1] * PHASE_TONE_VISUAL_STEP);
      data[at + 2] = pm[at + 2];
      data[at + 3] = UINT8_MAX;
    }
  }
  return { width, height, data };
}

function estimateConsensusLightAngle(baked: ScenePhaseBake): number | null {
  for (const layer of baked.layers) {
    if (layer.effectiveLightAngle !== null) return layer.effectiveLightAngle;
  }
  return null;
}

/** Pack only the typed arrays consumed by `@xprite/phase/webgl` and `evaluateCollidingParticles`. */
function packGpuScene(baked: ScenePhaseBake): { scene: ScenePhaseBake; transfer: ArrayBuffer[] } {
  const transfer: ArrayBuffer[] = [];
  const cloneU8 = (source: Uint8Array): Uint8Array => {
    const copy = source.slice();
    transfer.push(copy.buffer);
    return copy;
  };
  const cloneU8C = (source: Uint8ClampedArray): Uint8ClampedArray => {
    const copy = source.slice();
    transfer.push(copy.buffer);
    return copy;
  };
  const cloneF32 = (source: Float32Array): Float32Array => {
    const copy = source.slice();
    transfer.push(copy.buffer);
    return copy;
  };
  const cloneF64 = (source: Float64Array): Float64Array => {
    const copy = source.slice();
    transfer.push(copy.buffer);
    return copy;
  };

  const layers: LayerGBuffer25D[] = baked.layers.map((layer) => ({
    id: layer.id,
    name: layer.name,
    role: layer.role,
    zIndex: layer.zIndex,
    visible: layer.visible,
    grounded: layer.grounded,
    phaseMask: layer.phaseMask ? cloneU8(layer.phaseMask) : undefined,
    width: layer.width,
    height: layer.height,
    pixels: {
      width: layer.pixels.width,
      height: layer.pixels.height,
      data: cloneU8C(layer.pixels.data),
    },
    foreground: cloneU8(layer.foreground),
    foregroundArea: layer.foregroundArea,
    luminance: EMPTY_FLOAT32,
    minLuminance: layer.minLuminance,
    luminanceRange: layer.luminanceRange,
    pixL: EMPTY_FLOAT32,
    pixA: EMPTY_FLOAT32,
    pixB: EMPTY_FLOAT32,
    labels: EMPTY_INT32,
    clusters: [],
    thinOutline: EMPTY_UINT8,
    dominantOutlineColor: layer.dominantOutlineColor,
    silhouetteDistance: cloneF32(layer.silhouetteDistance),
    paintedLightSignal: EMPTY_FLOAT32,
    estimatedLightAngle: layer.estimatedLightAngle,
    estimatedLightFit: layer.estimatedLightFit,
    effectiveLightAngle: layer.effectiveLightAngle,
    heightField: EMPTY_FLOAT32,
    normalX: EMPTY_FLOAT32,
    normalY: EMPTY_FLOAT32,
    normalZ: EMPTY_FLOAT32,
    geomNormalX: EMPTY_FLOAT32,
    geomNormalY: EMPTY_FLOAT32,
    geomNormalZ: EMPTY_FLOAT32,
    normalMap: {
      width: layer.normalMap.width,
      height: layer.normalMap.height,
      data: cloneU8C(layer.normalMap.data),
    },
    curvature: EMPTY_FLOAT32,
    cavity: EMPTY_FLOAT32,
    ledgeRows: EMPTY_FLOAT32,
    maxCapDepth: EMPTY_FLOAT32,
    collisionLedge: cloneU8(layer.collisionLedge),
  }));

  const coupling = {
    width: baked.coupling.width,
    height: baked.coupling.height,
    shelter: cloneF32(baked.coupling.shelter),
    contactAo: cloneF32(baked.coupling.contactAo),
    pathMask: EMPTY_FLOAT32,
    groundMask: EMPTY_UINT8,
    groundSupportEdge: EMPTY_UINT8,
    waterMask: EMPTY_UINT8,
    shoreDistance: cloneF32(baked.coupling.shoreDistance),
    maxShoreDistance: baked.coupling.maxShoreDistance,
    projection: baked.coupling.projection,
    layerIncidentOcclusion: baked.coupling.layerIncidentOcclusion.map(cloneF32),
    sideViewMaxOccluderZ: baked.coupling.sideViewMaxOccluderZ
      ? cloneF64(baked.coupling.sideViewMaxOccluderZ)
      : null,
  };

  const bakes = baked.bakes.map((bake) => ({
    layerId: bake.layerId,
    role: bake.role,
    stageMap: cloneU8(bake.stageMap),
    continuousRank: cloneU8(bake.continuousRank),
    toneMap: cloneU8(bake.toneMap),
    crackMap: cloneU8(bake.crackMap),
    extrudeKind: cloneU8(bake.extrudeKind),
    extrudeStage: cloneU8(bake.extrudeStage),
    extrudeRank: cloneU8(bake.extrudeRank),
    extrudeTone: cloneU8(bake.extrudeTone),
    elevatedPathMask: bake.elevatedPathMask ? cloneU8(bake.elevatedPathMask) : undefined,
    phaseMapTexture: { width: 0, height: 0, data: new Uint8ClampedArray(0) },
  }));

  return {
    scene: {
      width: baked.width,
      height: baked.height,
      preset: baked.preset,
      windAngle: baked.windAngle,
      windStrength: baked.windStrength,
      layeredCoupling: baked.layeredCoupling,
      toroidal: baked.toroidal,
      layers,
      coupling,
      bakes,
    },
    transfer,
  };
}

scope.addEventListener("message", ({ data }) => {
  try {
    if (data.operation === PhaseProcessingOperation.Bake) {
      if (data.layers) {
        baker = createScenePhaseBaker(data.layers);
        currentSceneKey = data.sceneKey;
      } else if (!baker || currentSceneKey !== data.sceneKey) {
        throw new Error(PhaseProcessingFailure.SceneUnavailable);
      }
      const baked = baker.bake(data.options);
      lastBaked = baked;
      const pixels = evaluateSceneFrame(baked, data.evaluate);
      const phaseMapPreview = buildPhaseMapPreview(baked);
      const transfer: Transferable[] = [
        pixels.data.buffer as ArrayBuffer,
        phaseMapPreview.data.buffer as ArrayBuffer,
      ];
      let gpuScene: ScenePhaseBake | null = null;
      if (data.includeGpuScene) {
        const packed = packGpuScene(baked);
        gpuScene = packed.scene;
        transfer.push(...packed.transfer);
      }
      scope.postMessage(
        {
          id: data.id,
          operation: PhaseProcessingOperation.Bake,
          pixels,
          phaseMapPreview,
          estimatedLightAngle: estimateConsensusLightAngle(baked),
          gpuScene,
          layerCount: baked.layers.length,
          width: baked.width,
          height: baked.height,
        },
        transfer,
      );
      return;
    }

    if (data.operation === PhaseProcessingOperation.Evaluate) {
      if (!lastBaked) throw new Error(PhaseProcessingFailure.SceneUnavailable);
      const pixels = evaluateSceneFrame(lastBaked, data.options);
      scope.postMessage(
        {
          id: data.id,
          operation: PhaseProcessingOperation.Evaluate,
          pixels,
        },
        [pixels.data.buffer as ArrayBuffer],
      );
      return;
    }

    if (!lastBaked) throw new Error(PhaseProcessingFailure.SceneUnavailable);
    const transfer: Transferable[] = [];
    const maps: PhaseBakedMapEntry[] = lastBaked.layers.map((layer, index) => {
      const phaseData = lastBaked!.bakes[index].phaseMapTexture.data.slice();
      const normalData = layer.normalMap.data.slice();
      transfer.push(phaseData.buffer, normalData.buffer);
      return {
        layerId: layer.id,
        name: layer.name,
        phaseMap: { width: layer.width, height: layer.height, data: phaseData },
        normalMap: { width: layer.width, height: layer.height, data: normalData },
      };
    });
    scope.postMessage(
      {
        id: data.id,
        operation: PhaseProcessingOperation.ReadMaps,
        maps,
      },
      transfer,
    );
  } catch (error) {
    scope.postMessage({
      id: data.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
});
