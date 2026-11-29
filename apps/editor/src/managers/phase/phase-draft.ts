import {
  GroundPhaseMode,
  LayerRole,
  ParticleKind,
  PHASE_PRESETS,
  PhasePresetId,
  resolvePhasePreset,
  SceneProjection,
  type PhaseBakeOptions,
  type PhaseEvaluateOptions,
  type PhasePresetConfig,
  type PhaseSurfaceConfig,
} from "@xprite/editor-core/image-editing";

export enum PhaseDialogTab {
  Effect = "effect",
  Scene = "scene",
  Output = "output",
}

export enum PhasePreviewView {
  Original = "original",
  Result = "result",
  Compare = "compare",
  PhaseMap = "phase-map",
}

export enum PhaseOutputKind {
  Static = "static",
  Transition = "transition",
  Loop = "loop",
  PhaseMaps = "phase-maps",
}

export enum PhaseOutputDestination {
  CurrentLayer = "current-layer",
  NewSprite = "new-sprite",
  AppendFrames = "append-frames",
}

export const PHASE_LIMITS = {
  progressMin: 0,
  progressMax: 100,
  windAngleMin: 0,
  windAngleMax: 355,
  windStrengthMin: 0,
  windStrengthMax: 100,
  windScatterMin: 0,
  windScatterMax: 100,
  paintedLightAngleMin: 0,
  paintedLightAngleMax: 359,
  paintedLightInfluenceMin: 0,
  paintedLightInfluenceMax: 100,
  seedMin: 0,
  seedMax: 99999,
  frameCountMin: 2,
  frameCountMax: 120,
  frameDurationMin: 20,
  frameDurationMax: 2000,
  surfaceMin: 0,
  surfaceMax: 100,
} as const;

const PHASE_DEFAULTS = {
  preset: PhasePresetId.WinterSnow,
  progress: 78,
  windAngle: 135,
  windStrength: 35,
  windScatter: 68,
  particles: true,
  preservePalette: true,
  adaptiveRamp: true,
  morphology: true,
  layeredCoupling: true,
  toroidal: false,
  projection: SceneProjection.Auto,
  manualPaintedLightAngle: false,
  paintedLightAngle: 135,
  paintedLightInfluence: 60,
  seed: 0,
  frameCount: 16,
  frameDuration: 100,
  fromProgress: 0,
  toProgress: 100,
  includeNormalMap: false,
  createTag: true,
} as const;

const DEFAULT_SURFACE_PERCENT: Readonly<Record<keyof PhaseSurfaceConfig, number>> = {
  roofSlopeDepth: 58,
  gableArchSlope: 36,
  tierSensitivity: 72,
  celBandContrast: 55,
  sideCling: 32,
  cliffDrape: 52,
  microReliefWeight: 48,
  roadClearance: 54,
};

export interface PhaseSettings {
  preset: PhasePresetId;
  progress: number;
  windAngle: number;
  windStrength: number;
  windScatter: number;
  particles: boolean;
  preservePalette: boolean;
  adaptiveRamp: boolean;
  morphology: boolean;
  layeredCoupling: boolean;
  toroidal: boolean;
  projection: SceneProjection;
  manualPaintedLightAngle: boolean;
  paintedLightAngle: number;
  paintedLightInfluence: number;
  seed: number;
  surface: Partial<PhaseSurfaceConfig>;
}

export interface PhaseOutputSettings {
  kind: PhaseOutputKind;
  destination: PhaseOutputDestination;
  frameCount: number;
  frameDuration: number;
  fromProgress: number;
  toProgress: number;
  includeNormalMap: boolean;
  createTag: boolean;
}

const WEATHER_PRESET_SET: ReadonlySet<string> = new Set([
  PhasePresetId.WinterSnow,
  PhasePresetId.AutumnLeaves,
  PhasePresetId.DesertSand,
  PhasePresetId.NightRain,
]);
const REGISTERED_PRESET_IDS = Object.keys(PHASE_PRESETS) as PhasePresetId[];
export const WEATHER_PRESET_IDS = REGISTERED_PRESET_IDS.filter((id) => WEATHER_PRESET_SET.has(id));
export const TRANSFORMATION_PRESET_IDS = REGISTERED_PRESET_IDS.filter(
  (id) => !WEATHER_PRESET_SET.has(id),
);

export const ALL_LAYER_ROLES: readonly LayerRole[] = [
  LayerRole.Auto,
  LayerRole.Backdrop,
  LayerRole.Ground,
  LayerRole.Water,
  LayerRole.Path,
  LayerRole.WaterProp,
  LayerRole.Prop,
  LayerRole.Canopy,
];

const PERCENT = 100;
const MAX_STAGE = 4;

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : fallback;
}

function isPhasePresetId(value: unknown): value is PhasePresetId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PHASE_PRESETS, value);
}

function isSceneProjection(value: unknown): value is SceneProjection {
  return (
    value === SceneProjection.Auto ||
    value === SceneProjection.TopDown ||
    value === SceneProjection.SideView
  );
}

function isPhaseOutputKind(value: unknown): value is PhaseOutputKind {
  return (
    value === PhaseOutputKind.Static ||
    value === PhaseOutputKind.Transition ||
    value === PhaseOutputKind.Loop ||
    value === PhaseOutputKind.PhaseMaps
  );
}

function isPhaseOutputDestination(value: unknown): value is PhaseOutputDestination {
  return (
    value === PhaseOutputDestination.CurrentLayer ||
    value === PhaseOutputDestination.NewSprite ||
    value === PhaseOutputDestination.AppendFrames
  );
}

export function defaultPhaseSettings(): PhaseSettings {
  return {
    preset: PHASE_DEFAULTS.preset,
    progress: PHASE_DEFAULTS.progress,
    windAngle: PHASE_DEFAULTS.windAngle,
    windStrength: PHASE_DEFAULTS.windStrength,
    windScatter: PHASE_DEFAULTS.windScatter,
    particles: PHASE_DEFAULTS.particles,
    preservePalette: PHASE_DEFAULTS.preservePalette,
    adaptiveRamp: PHASE_DEFAULTS.adaptiveRamp,
    morphology: PHASE_DEFAULTS.morphology,
    layeredCoupling: PHASE_DEFAULTS.layeredCoupling,
    toroidal: PHASE_DEFAULTS.toroidal,
    projection: PHASE_DEFAULTS.projection,
    manualPaintedLightAngle: PHASE_DEFAULTS.manualPaintedLightAngle,
    paintedLightAngle: PHASE_DEFAULTS.paintedLightAngle,
    paintedLightInfluence: PHASE_DEFAULTS.paintedLightInfluence,
    seed: PHASE_DEFAULTS.seed,
    surface: {},
  };
}

export function defaultPhaseOutputSettings(): PhaseOutputSettings {
  return {
    kind: PhaseOutputKind.Static,
    destination: PhaseOutputDestination.CurrentLayer,
    frameCount: PHASE_DEFAULTS.frameCount,
    frameDuration: PHASE_DEFAULTS.frameDuration,
    fromProgress: PHASE_DEFAULTS.fromProgress,
    toProgress: PHASE_DEFAULTS.toProgress,
    includeNormalMap: PHASE_DEFAULTS.includeNormalMap,
    createTag: PHASE_DEFAULTS.createTag,
  };
}

export function normalizePhaseSettings(raw: unknown): PhaseSettings {
  const defaults = defaultPhaseSettings();
  if (!raw || typeof raw !== "object") return defaults;
  const src = raw as Partial<Record<keyof PhaseSettings, unknown>>;
  return {
    preset: isPhasePresetId(src.preset) ? src.preset : defaults.preset,
    progress: clampInt(
      src.progress,
      defaults.progress,
      PHASE_LIMITS.progressMin,
      PHASE_LIMITS.progressMax,
    ),
    windAngle: clampInt(
      src.windAngle,
      defaults.windAngle,
      PHASE_LIMITS.windAngleMin,
      PHASE_LIMITS.windAngleMax,
    ),
    windStrength: clampInt(
      src.windStrength,
      defaults.windStrength,
      PHASE_LIMITS.windStrengthMin,
      PHASE_LIMITS.windStrengthMax,
    ),
    windScatter: clampInt(
      src.windScatter,
      defaults.windScatter,
      PHASE_LIMITS.windScatterMin,
      PHASE_LIMITS.windScatterMax,
    ),
    particles: typeof src.particles === "boolean" ? src.particles : defaults.particles,
    preservePalette:
      typeof src.preservePalette === "boolean" ? src.preservePalette : defaults.preservePalette,
    adaptiveRamp: typeof src.adaptiveRamp === "boolean" ? src.adaptiveRamp : defaults.adaptiveRamp,
    morphology: typeof src.morphology === "boolean" ? src.morphology : defaults.morphology,
    layeredCoupling:
      typeof src.layeredCoupling === "boolean" ? src.layeredCoupling : defaults.layeredCoupling,
    toroidal: typeof src.toroidal === "boolean" ? src.toroidal : defaults.toroidal,
    projection: isSceneProjection(src.projection) ? src.projection : defaults.projection,
    manualPaintedLightAngle:
      typeof src.manualPaintedLightAngle === "boolean"
        ? src.manualPaintedLightAngle
        : defaults.manualPaintedLightAngle,
    paintedLightAngle: clampInt(
      src.paintedLightAngle,
      defaults.paintedLightAngle,
      PHASE_LIMITS.paintedLightAngleMin,
      PHASE_LIMITS.paintedLightAngleMax,
    ),
    paintedLightInfluence: clampInt(
      src.paintedLightInfluence,
      defaults.paintedLightInfluence,
      PHASE_LIMITS.paintedLightInfluenceMin,
      PHASE_LIMITS.paintedLightInfluenceMax,
    ),
    seed: clampInt(src.seed, defaults.seed, PHASE_LIMITS.seedMin, PHASE_LIMITS.seedMax),
    surface: {},
  };
}

export function normalizePhaseOutputSettings(raw: unknown): PhaseOutputSettings {
  const defaults = defaultPhaseOutputSettings();
  if (!raw || typeof raw !== "object") return defaults;
  const src = raw as Partial<Record<keyof PhaseOutputSettings, unknown>>;
  return {
    kind: isPhaseOutputKind(src.kind) ? src.kind : defaults.kind,
    destination: isPhaseOutputDestination(src.destination) ? src.destination : defaults.destination,
    frameCount: clampInt(
      src.frameCount,
      defaults.frameCount,
      PHASE_LIMITS.frameCountMin,
      PHASE_LIMITS.frameCountMax,
    ),
    frameDuration: clampInt(
      src.frameDuration,
      defaults.frameDuration,
      PHASE_LIMITS.frameDurationMin,
      PHASE_LIMITS.frameDurationMax,
    ),
    fromProgress: clampInt(
      src.fromProgress,
      defaults.fromProgress,
      PHASE_LIMITS.progressMin,
      PHASE_LIMITS.progressMax,
    ),
    toProgress: clampInt(
      src.toProgress,
      defaults.toProgress,
      PHASE_LIMITS.progressMin,
      PHASE_LIMITS.progressMax,
    ),
    includeNormalMap:
      typeof src.includeNormalMap === "boolean" ? src.includeNormalMap : defaults.includeNormalMap,
    createTag: typeof src.createTag === "boolean" ? src.createTag : defaults.createTag,
  };
}

function presetConfig(presetId: PhasePresetId): PhasePresetConfig {
  return resolvePhasePreset(presetId);
}

export function presetSupportsParticles(presetId: PhasePresetId): boolean {
  return presetConfig(presetId).particleKind !== ParticleKind.None;
}

export function presetSupportsWind(presetId: PhasePresetId): boolean {
  const mode = presetConfig(presetId).operators?.groundMode;
  return mode !== GroundPhaseMode.GeodesicWavefront && mode !== GroundPhaseMode.PyrolysisWavefront;
}

export function surfacePercentValue(
  settings: PhaseSettings,
  key: keyof PhaseSurfaceConfig,
): number {
  const override = settings.surface[key];
  if (typeof override === "number" && Number.isFinite(override)) {
    return Math.round(override * PERCENT);
  }
  const presetVal = presetConfig(settings.preset).surface?.[key];
  if (typeof presetVal === "number" && Number.isFinite(presetVal)) {
    return Math.round(presetVal * PERCENT);
  }
  return DEFAULT_SURFACE_PERCENT[key];
}

export function buildPhaseBakeOptions(settings: PhaseSettings): PhaseBakeOptions {
  const hasSurfaceOverrides = Object.keys(settings.surface).length > 0;
  return {
    preset: settings.preset,
    windAngle: settings.windAngle,
    windStrength: settings.windStrength / PERCENT,
    windScatter: settings.windScatter / PERCENT,
    ...(settings.manualPaintedLightAngle ? { paintedLightAngle: settings.paintedLightAngle } : {}),
    paintedLightInfluence: settings.paintedLightInfluence,
    projection: settings.projection,
    layeredCoupling: settings.layeredCoupling,
    morphology: settings.morphology,
    toroidal: settings.toroidal,
    adaptiveRamp: settings.adaptiveRamp,
    ...(hasSurfaceOverrides ? { surface: settings.surface } : {}),
    seed: settings.seed,
  };
}

export function buildPhaseEvaluateOptions(
  settings: PhaseSettings,
  overrides: { progress?: number; time?: number; loopDuration?: number } = {},
): PhaseEvaluateOptions {
  const progress = Math.max(
    PHASE_LIMITS.progressMin,
    Math.min(PHASE_LIMITS.progressMax, overrides.progress ?? settings.progress),
  );
  const ratio = progress / PERCENT;
  return {
    stage: ratio * MAX_STAGE,
    frontProgress: ratio,
    time: overrides.time ?? 0,
    ...(overrides.loopDuration !== undefined ? { loopDuration: overrides.loopDuration } : {}),
    preservePalette: settings.preservePalette,
    particles: settings.particles && presetSupportsParticles(settings.preset),
  };
}
