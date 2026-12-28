import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { tUi, useUiLanguage, type UiMessageKey } from "$/i18n";
import {
  useDialogEditorSource,
  type DialogEditorTarget,
} from "$/managers/dialogs/internal-editor-source";
import {
  initialNormalMapFrameScope,
  NORMAL_FRAME_TAG_PREFIX,
  NormalMapFrameScope,
  pickNormalMapPreviewFrame,
  resolveNormalMapFrames,
  resolveSelectedTimelineFrames,
} from "$/managers/normal-maps/normal-map-batch";
import {
  resolveNormalMapSourceDocument,
  type NormalMapRealDocumentRecord,
} from "$/managers/normal-maps/normal-map-source";
import { runPhaseAnimationBatch, runPhaseStaticFramesBatch } from "$/managers/phase/phase-batch";
import {
  ALL_LAYER_ROLES,
  buildPhaseBakeOptions,
  buildPhaseEvaluateOptions,
  PhaseDialogTab,
  PhaseOutputDestination,
  PhaseOutputKind,
  PhasePreviewView,
  PHASE_LIMITS,
  presetSupportsParticles,
  presetSupportsWind,
  surfacePercentValue,
  TRANSFORMATION_PRESET_IDS,
  WEATHER_PRESET_IDS,
  type PhaseOutputSettings,
  type PhaseSettings,
} from "$/managers/phase/phase-draft";
import { PhasePreferences } from "$/managers/phase/phase-preferences";
import { usePhaseProcessor, usePhaseProcessorFactory } from "$/managers/phase/processing-context";
import { TelemetryFeature, TelemetryFeatureAction } from "$/managers/ports/telemetry";
import { useTelemetry } from "$/managers/telemetry/telemetry-context";
import { useEditorRuntimeManagerContext } from "$/managers/workspace/editor-runtime-context";
import type { PixelBuffer, PixelMask } from "@xprite/editor-core/base";
import {
  canStorePhaseLayer,
  createPhaseMapProject,
  createPhaseProject,
  extractPhaseSceneInputs,
  inferLayerPhaseRole,
  LayerRole,
  listPhaseSourceLayers,
  PHASE_PRESETS,
  PhaseDocumentError,
  PhaseDocumentErrorCode,
  PhasePresetId,
  PhaseSelectionMaskMode,
  PhaseSourceMode,
  SceneProjection,
  type PhaseEvaluateOptions,
  type PhaseLayerRoleAssignment,
  type PhaseMapLayerEntry,
  type PhaseSurfaceConfig,
  type ScenePhaseBake,
} from "@xprite/editor-core/image-editing";
import { LAYER_REFERENCE, timelineTags } from "@xprite/editor-core/timeline";

export type PhaseSurfaceKey = keyof PhaseSurfaceConfig;

export {
  PhaseDialogTab,
  PhaseOutputDestination,
  PhaseOutputKind,
  PhasePreviewView,
  PHASE_LIMITS,
  PhaseSelectionMaskMode,
  PhaseSourceMode,
  LayerRole,
  PhasePresetId,
  SceneProjection,
  surfacePercentValue,
  type PhaseOutputSettings,
  type PhaseSettings,
};

const SOURCE_LAYERED = "@layered";
const SOURCE_MERGED = "@merged";
const PRESET_SEPARATOR = "@preset-sep";
const TILED_BOTH_AXES = 3;
const BATCH_PROGRESS_DELAY_MS = 150;
const MS_PER_SECOND = 1000;
const PERCENT = 100;
const GENERATED_TEXTURE_LAYER_NAME =
  /(^normal(?: map)?$|[ _-]normal(?:s| map)?$|_n$|(?:^|[ _-])light[ _-]mask$|(?:^|[ _-])phase(?:[ _-]maps?)?$)/i;

const PRESET_LABEL_KEYS: Readonly<Record<PhasePresetId, UiMessageKey>> = {
  [PhasePresetId.WinterSnow]: "phase.preset.winterSnow",
  [PhasePresetId.AutumnLeaves]: "phase.preset.autumnLeaves",
  [PhasePresetId.DesertSand]: "phase.preset.desertSand",
  [PhasePresetId.NightRain]: "phase.preset.nightRain",
  [PhasePresetId.VolcanicAsh]: "phase.preset.volcanicAsh",
  [PhasePresetId.ForestMoss]: "phase.preset.forestMoss",
  [PhasePresetId.StonePetrify]: "phase.preset.stonePetrify",
  [PhasePresetId.EmberDissolve]: "phase.preset.emberDissolve",
};

const ROLE_LABEL_KEYS: Readonly<Record<LayerRole, UiMessageKey>> = {
  [LayerRole.Auto]: "phase.role.auto",
  [LayerRole.Backdrop]: "phase.role.backdrop",
  [LayerRole.Ground]: "phase.role.ground",
  [LayerRole.Water]: "phase.role.water",
  [LayerRole.Path]: "phase.role.path",
  [LayerRole.WaterProp]: "phase.role.waterProp",
  [LayerRole.Prop]: "phase.role.prop",
  [LayerRole.Canopy]: "phase.role.canopy",
};

export interface PhaseLayerRoleItem {
  id: string;
  name: string;
  included: boolean;
  role: LayerRole;
  grounded: boolean;
  canGround: boolean;
}

export interface PhaseChoiceOption {
  value: string;
  label: string;
  disabled?: boolean;
  separator?: boolean;
  translateLabel?: boolean;
}

interface DocumentPhaseAssociations {
  documentKey: string | number | null;
  outputLayers: Map<string, string>;
  generatedIds: Set<string>;
  roleOverrides: Record<string, Partial<PhaseLayerRoleAssignment>>;
}

function presetDisplayName(presetId: PhasePresetId): string {
  const key = PRESET_LABEL_KEYS[presetId];
  return key ? tUi(key) : (PHASE_PRESETS[presetId]?.name ?? presetId);
}

function phaseFailureMessage(error: unknown): string {
  if (error instanceof PhaseDocumentError) {
    switch (error.code) {
      case PhaseDocumentErrorCode.SourceMissing:
        return tUi("phase.error.sourceMissing");
      case PhaseDocumentErrorCode.OutputLocked:
        return tUi("phase.error.outputLocked");
      case PhaseDocumentErrorCode.LayerLimit:
        return tUi("phase.error.layerLimit");
      case PhaseDocumentErrorCode.FrameLimit:
        return tUi("phase.error.frameLimit");
    }
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return tUi("phase.processing.failed");
}

function selectionSignature(selection: PixelMask | null): string {
  if (!selection) return "none";
  const data = selection.data;
  const len = data.length;
  let checksum = 0;
  const stride = Math.max(1, Math.floor(len / 32));
  for (let i = 0; i < len; i += stride) checksum = ((checksum << 5) - checksum + data[i]) | 0;
  return `${selection.x},${selection.y},${selection.width}x${selection.height}:${len}:${checksum}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

const PHASE_PREFERENCES_KEY = "phase";

/** Coordinates 2.5D scene extraction, worker baking, WebGL2 preview, and output workflows. */
export function usePhaseManager(enabled: boolean) {
  const language = useUiLanguage();
  const source = useDialogEditorSource();
  const { workspace } = useEditorRuntimeManagerContext();
  const phasePreferences = workspace.getScopedPreferences(
    PHASE_PREFERENCES_KEY,
    (storage) => new PhasePreferences(storage),
  );
  const telemetry = useTelemetry();
  const createProcessor = usePhaseProcessorFactory();

  const [target, setTarget] = useState<DialogEditorTarget | null>(null);
  const [tab, setTab] = useState<PhaseDialogTab>(PhaseDialogTab.Effect);
  const [view, setView] = useState<PhasePreviewView>(PhasePreviewView.Result);
  const [playing, setPlaying] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [settings, setSettingsState] = useState<PhaseSettings>(() => phasePreferences.settings);
  const [output, setOutputState] = useState<PhaseOutputSettings>(() => phasePreferences.output);
  const [sourceChoice, setSourceChoice] = useState<string>(SOURCE_LAYERED);
  const [selectionMode, setSelectionMode] = useState<PhaseSelectionMaskMode>(
    PhaseSelectionMaskMode.Inside,
  );
  const [roleOverrides, setRoleOverrides] = useState<
    Record<string, Partial<PhaseLayerRoleAssignment>>
  >({});
  const [frameScope, setFrameScopeState] = useState<string>(() => phasePreferences.frameScope);
  const [selectedFramesSnapshot, setSelectedFramesSnapshot] = useState<number[]>([]);
  const [previewFrameState, setPreviewFrameState] = useState(0);

  const [bakedState, setBakedState] = useState<{
    pixels: PixelBuffer | null;
    phaseMapPreview: PixelBuffer | null;
    gpuScene: ScenePhaseBake | null;
    estimatedLightAngle: number | null;
    layerCount: number;
  }>({
    pixels: null,
    phaseMapPreview: null,
    gpuScene: null,
    estimatedLightAngle: null,
    layerCount: 0,
  });
  const [cpuPixels, setCpuPixels] = useState<PixelBuffer | null>(null);
  const [baking, setBaking] = useState(false);
  const [workerError, setWorkerError] = useState("");
  const [applyError, setApplyError] = useState("");
  const [appliedSignature, setAppliedSignature] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number } | null>(
    null,
  );
  const [batchProgressVisible, setBatchProgressVisible] = useState(false);

  const batchController = useRef<{ abort(): void } | null>(null);
  const currentTimeGetter = useRef<() => number>(() => 0);
  const bakeRequestId = useRef(0);
  const evalRequestId = useRef(0);

  const associations = useRef(new WeakMap<object, DocumentPhaseAssociations>());
  let association = source.core ? associations.current.get(source.core) : undefined;
  if (source.core && (!association || association.documentKey !== source.documentKey)) {
    association = {
      documentKey: source.documentKey,
      outputLayers: new Map(),
      generatedIds: new Set(),
      roleOverrides: {},
    };
    associations.current.set(source.core, association);
  }

  const lastRealSource = useRef<NormalMapRealDocumentRecord | null>(null);
  const resolvedSource = resolveNormalMapSourceDocument(
    source.core,
    source.snapshot,
    source.owner,
    source.documentKey,
    lastRealSource.current,
  );
  lastRealSource.current = resolvedSource.realRecord;
  const document = resolvedSource.document;
  const pixelRevision = resolvedSource.pixelRevision;
  const timeline = document?.timeline;
  const activeFrame = timeline?.activeFrame ?? 0;
  const frameCount = timeline?.frames.length ?? 1;
  const layers = timeline?.layers ?? [];
  const open = enabled && !!target && source.isCurrentTarget(target);
  const batchRunning = batchProgress !== null;
  const canStoreInCurrentDocument = document ? canStorePhaseLayer(document) : true;
  const hasSelection = !!document?.selection;

  const { processor: previewProcessor, failure: processorFailure } = usePhaseProcessor(open);

  useEffect(() => () => batchController.current?.abort(), []);

  useEffect(() => {
    batchController.current?.abort();
    setTarget(null);
    setApplyError("");
    setWorkerError("");
    setAppliedSignature(null);
    setPlaying(false);
  }, [source.owner, source.documentKey]);

  useEffect(() => {
    if (!enabled) {
      batchController.current?.abort();
      setTarget(null);
      setPlaying(false);
    }
  }, [enabled]);

  // Persist role overrides per document in session memory.
  useEffect(() => {
    if (association) association.roleOverrides = roleOverrides;
  }, [association, roleOverrides]);

  const tags = useMemo(
    () =>
      timeline
        ? timelineTags(timeline).map((tag) => ({ name: tag.name, from: tag.from, to: tag.to }))
        : [],
    [timeline],
  );

  const validSelectedFrames = useMemo(
    () => selectedFramesSnapshot.filter((index) => index >= 0 && index < frameCount),
    [selectedFramesSnapshot, frameCount],
  );

  const effectiveFrameScope = useMemo(() => {
    if (frameCount <= 1) return NormalMapFrameScope.Current;
    if (frameScope === NormalMapFrameScope.Selected && validSelectedFrames.length === 0)
      return phasePreferences.frameScope;
    if (
      frameScope.startsWith(NORMAL_FRAME_TAG_PREFIX) &&
      !tags.some((tag) => `${NORMAL_FRAME_TAG_PREFIX}${tag.name}` === frameScope)
    )
      return NormalMapFrameScope.Current;
    return frameScope;
  }, [frameCount, frameScope, validSelectedFrames.length, tags, phasePreferences]);

  const targetFrames = useMemo(
    () =>
      resolveNormalMapFrames(
        effectiveFrameScope,
        frameCount,
        activeFrame,
        validSelectedFrames,
        tags,
      ),
    [effectiveFrameScope, frameCount, activeFrame, validSelectedFrames, tags],
  );

  const previewFrame = useMemo(
    () => pickNormalMapPreviewFrame(targetFrames, previewFrameState, activeFrame),
    [targetFrames, previewFrameState, activeFrame],
  );
  const previewFrameIndex = Math.max(0, targetFrames.indexOf(previewFrame));

  const excludedIds = useMemo(() => {
    const autoExcluded = layers
      .filter((layer) => GENERATED_TEXTURE_LAYER_NAME.test(layer.name))
      .map((layer) => layer.id);
    return [...new Set([...autoExcluded, ...(association ? association.generatedIds : [])])];
  }, [layers, association]);
  const excludedKey = excludedIds.join("\n");

  const layerStructureKey = useMemo(
    () =>
      layers
        .map(
          (layer) =>
            `${layer.id}:${layer.name}:${layer.visible}:${layer.opacity}:${layer.parentId}:${layer.blendMode}:${layer.kind ?? ""}`,
        )
        .join("\n"),
    [layers],
  );

  const visibleSourceLayers = useMemo(
    () => (document ? listPhaseSourceLayers(document, excludedIds) : []),
    [document, excludedKey, layerStructureKey],
  );

  const sourceMode: PhaseSourceMode =
    sourceChoice === SOURCE_LAYERED
      ? PhaseSourceMode.Layered
      : sourceChoice === SOURCE_MERGED
        ? PhaseSourceMode.Merged
        : PhaseSourceMode.Layer;
  const sourceLayerId = sourceMode === PhaseSourceMode.Layer ? sourceChoice : null;

  const layerRoleItems = useMemo<PhaseLayerRoleItem[]>(() => {
    const total = visibleSourceLayers.length;
    // Display top-to-bottom to match Xprite's Timeline layer stack.
    return [...visibleSourceLayers]
      .map((layer, stackIndex) => {
        const override = roleOverrides[layer.id];
        const role = override?.role ?? inferLayerPhaseRole(layer, stackIndex, total);
        const canGround = role === LayerRole.Prop || role === LayerRole.Auto;
        return {
          id: layer.id,
          name: layer.name,
          included: override?.included !== false,
          role,
          grounded: canGround ? (override?.grounded ?? true) : false,
          canGround,
        };
      })
      .reverse();
  }, [visibleSourceLayers, roleOverrides]);

  const roleOverridesKey = useMemo(
    () =>
      layerRoleItems
        .map((item) => `${item.id}:${item.included ? 1 : 0}:${item.role}:${item.grounded ? 1 : 0}`)
        .join("|"),
    [layerRoleItems],
  );

  const selKey = useMemo(
    () =>
      hasSelection ? `${selectionMode}:${selectionSignature(document?.selection ?? null)}` : "none",
    [hasSelection, selectionMode, document?.selection],
  );

  const extraction = useMemo(() => {
    if (!open || !document) return { scene: null, error: "" };
    try {
      const scene = extractPhaseSceneInputs(document, previewFrame, {
        mode: sourceMode,
        layerId: sourceLayerId,
        excludedIds,
        layerOverrides: roleOverrides,
        selectionMode: hasSelection ? selectionMode : PhaseSelectionMaskMode.Ignore,
      });
      return { scene, error: "" };
    } catch (error) {
      return { scene: null, error: phaseFailureMessage(error) };
    }
  }, [
    open,
    document,
    source.owner,
    source.documentKey,
    pixelRevision,
    layerStructureKey,
    previewFrame,
    sourceMode,
    sourceLayerId,
    excludedKey,
    roleOverridesKey,
    selKey,
    hasSelection,
    selectionMode,
    roleOverrides,
    excludedIds,
  ]);

  const sceneKey = useMemo(
    () =>
      `${source.documentKey ?? ""}|${pixelRevision}|${previewFrame}|${sourceChoice}|${roleOverridesKey}|${selKey}`,
    [source.documentKey, pixelRevision, previewFrame, sourceChoice, roleOverridesKey, selKey],
  );

  const bakeOptions = useMemo(() => buildPhaseBakeOptions(settings), [settings]);
  const bakeKey = useMemo(() => JSON.stringify(bakeOptions), [bakeOptions]);

  const loopDuration =
    output.kind === PhaseOutputKind.Loop
      ? (Math.max(2, output.frameCount) * Math.max(20, output.frameDuration)) / MS_PER_SECOND
      : undefined;

  const evaluateOptions = useMemo(
    () => buildPhaseEvaluateOptions(settings, loopDuration !== undefined ? { loopDuration } : {}),
    [
      settings.progress,
      settings.preservePalette,
      settings.particles,
      settings.preset,
      loopDuration,
    ],
  );

  const latestEvaluateRef = useRef(evaluateOptions);
  latestEvaluateRef.current = evaluateOptions;

  // Bake in the worker whenever scene inputs or bake-affecting parameters change.
  useEffect(() => {
    if (!open || !extraction.scene) {
      setBaking(false);
      return;
    }
    const port = previewProcessor.current;
    if (!port) {
      if (processorFailure.current) setWorkerError(phaseFailureMessage(processorFailure.current));
      return;
    }
    const reqId = ++bakeRequestId.current;
    setBaking(true);
    setWorkerError("");
    void port
      .bake({
        sceneKey,
        layers: extraction.scene.layers,
        options: bakeOptions,
        evaluate: {
          ...latestEvaluateRef.current,
          time: currentTimeGetter.current(),
        },
        includeGpuScene: true,
      })
      .then((result) => {
        if (bakeRequestId.current !== reqId) return;
        setBakedState({
          pixels: result.pixels,
          phaseMapPreview: result.phaseMapPreview,
          gpuScene: result.gpuScene,
          estimatedLightAngle: result.estimatedLightAngle,
          layerCount: result.layerCount,
        });
        setCpuPixels(result.pixels);
        setBaking(false);
      })
      .catch((error: unknown) => {
        if (bakeRequestId.current !== reqId || isAbortError(error)) return;
        setBaking(false);
        setWorkerError(phaseFailureMessage(error));
      });
  }, [open, extraction.scene, sceneKey, bakeKey, bakeOptions, previewProcessor, processorFailure]);

  const evaluateOnCpu = useCallback(
    (nextOptions: PhaseEvaluateOptions) => {
      const port = previewProcessor.current;
      if (!open || !port) return;
      const reqId = ++evalRequestId.current;
      void port
        .evaluate(nextOptions)
        .then((result) => {
          if (evalRequestId.current !== reqId) return;
          setCpuPixels(result.pixels);
        })
        .catch((error: unknown) => {
          if (evalRequestId.current !== reqId || isAbortError(error)) return;
          setWorkerError(phaseFailureMessage(error));
        });
    },
    [open, previewProcessor],
  );

  const supportsParticles = presetSupportsParticles(settings.preset);
  const supportsWind = presetSupportsWind(settings.preset);

  useEffect(() => {
    if (!supportsParticles && playing) setPlaying(false);
  }, [supportsParticles, playing]);

  const effectiveDestination = useMemo<PhaseOutputDestination>(() => {
    if (output.kind === PhaseOutputKind.Transition || output.kind === PhaseOutputKind.Loop) {
      if (!canStoreInCurrentDocument) return PhaseOutputDestination.NewSprite;
      return output.destination === PhaseOutputDestination.AppendFrames
        ? PhaseOutputDestination.AppendFrames
        : PhaseOutputDestination.NewSprite;
    }
    if (!canStoreInCurrentDocument) return PhaseOutputDestination.NewSprite;
    return output.destination === PhaseOutputDestination.NewSprite
      ? PhaseOutputDestination.NewSprite
      : PhaseOutputDestination.CurrentLayer;
  }, [output.kind, output.destination, canStoreInCurrentDocument]);

  const currentApplySignature = useMemo(
    () =>
      JSON.stringify({
        sceneKey,
        bakeKey,
        progress: settings.progress,
        particles: settings.particles,
        preservePalette: settings.preservePalette,
        output: { ...output, destination: effectiveDestination },
        frameScope: effectiveFrameScope,
      }),
    [
      sceneKey,
      bakeKey,
      settings.progress,
      settings.particles,
      settings.preservePalette,
      output,
      effectiveDestination,
      effectiveFrameScope,
    ],
  );

  const openDialog = useCallback(() => {
    if (!enabled || !source.core?.imageEditing.beginPhase()) return;
    const currentDoc = source.core.getSnapshot().document;
    const currentView = source.core.getSnapshot().view;
    if (!currentDoc?.timeline) return;
    const initialPrefs = phasePreferences;
    const savedSettings = initialPrefs.settings;
    const savedOutput = initialPrefs.output;
    const nextSelected = resolveSelectedTimelineFrames(currentDoc.timeline);
    const nextScope = initialNormalMapFrameScope(
      currentDoc.timeline.frames.length,
      nextSelected,
      initialPrefs.frameScope,
    );
    const currentGeneratedIds = association ? [...association.generatedIds] : [];
    const currentAutoExcluded = currentDoc.timeline.layers
      .filter((layer) => GENERATED_TEXTURE_LAYER_NAME.test(layer.name))
      .map((layer) => layer.id);
    const initialExcluded = [...new Set([...currentAutoExcluded, ...currentGeneratedIds])];
    const availableLeafLayers = listPhaseSourceLayers(currentDoc, initialExcluded);

    setSettingsState({
      ...savedSettings,
      toroidal: currentView.tiledMode === TILED_BOTH_AXES ? true : savedSettings.toroidal,
    });
    setOutputState(savedOutput);
    setSourceChoice(availableLeafLayers.length >= 2 ? SOURCE_LAYERED : SOURCE_MERGED);
    setSelectionMode(
      currentDoc.selection ? PhaseSelectionMaskMode.Inside : PhaseSelectionMaskMode.Ignore,
    );
    setRoleOverrides(association?.roleOverrides ?? {});
    setSelectedFramesSnapshot(nextSelected);
    setFrameScopeState(nextScope);
    setPreviewFrameState(currentDoc.timeline.activeFrame);
    setTab(PhaseDialogTab.Effect);
    setView(PhasePreviewView.Result);
    setPlaying(false);
    setApplyError("");
    setWorkerError("");
    setAppliedSignature(null);
    setTarget(source.target);
    telemetry.featureUsed(TelemetryFeature.EnvironmentPhase, TelemetryFeatureAction.Open);
  }, [enabled, source.core, source.target, phasePreferences, association, telemetry]);

  const closeDialog = useCallback(() => {
    batchController.current?.abort();
    setPlaying(false);
    setTarget(null);
  }, []);

  const cancelBatch = useCallback(() => {
    batchController.current?.abort();
  }, []);

  const setSettings = useCallback((patch: Partial<PhaseSettings>) => {
    setSettingsState((current) => ({ ...current, ...patch }));
    setApplyError("");
  }, []);

  const selectPreset = useCallback((preset: PhasePresetId) => {
    setSettingsState((current) => ({ ...current, preset, surface: {} }));
    setApplyError("");
  }, []);

  const setSurfaceOverride = useCallback((key: keyof PhaseSurfaceConfig, percent: number) => {
    const clamped = Math.max(PHASE_LIMITS.surfaceMin, Math.min(PHASE_LIMITS.surfaceMax, percent));
    setSettingsState((current) => ({
      ...current,
      surface: { ...current.surface, [key]: clamped / PERCENT },
    }));
    setApplyError("");
  }, []);

  const resetSurfaceOverrides = useCallback(() => {
    setSettingsState((current) => ({ ...current, surface: {} }));
  }, []);

  const setOutput = useCallback((patch: Partial<PhaseOutputSettings>) => {
    setOutputState((current) => {
      const next = { ...current, ...patch };
      if (patch.kind && patch.kind !== current.kind && !patch.destination) {
        next.destination =
          patch.kind === PhaseOutputKind.Transition || patch.kind === PhaseOutputKind.Loop
            ? PhaseOutputDestination.NewSprite
            : PhaseOutputDestination.CurrentLayer;
      }
      return next;
    });
    setApplyError("");
  }, []);

  const setLayerRole = useCallback((layerId: string, role: LayerRole) => {
    setRoleOverrides((current) => ({
      ...current,
      [layerId]: { ...current[layerId], role },
    }));
  }, []);

  const setLayerIncluded = useCallback((layerId: string, included: boolean) => {
    setRoleOverrides((current) => ({
      ...current,
      [layerId]: { ...current[layerId], included },
    }));
  }, []);

  const setLayerGrounded = useCallback((layerId: string, grounded: boolean) => {
    setRoleOverrides((current) => ({
      ...current,
      [layerId]: { ...current[layerId], grounded },
    }));
  }, []);

  const resetLayerRoles = useCallback(() => {
    setRoleOverrides({});
  }, []);

  const stepPreviewFrame = useCallback(
    (delta: number) => {
      if (targetFrames.length <= 1) return;
      const nextIndex = (previewFrameIndex + delta + targetFrames.length) % targetFrames.length;
      setPreviewFrameState(targetFrames[nextIndex]);
    },
    [targetFrames, previewFrameIndex],
  );

  const registerTimeGetter = useCallback((getter: () => number) => {
    currentTimeGetter.current = getter;
  }, []);

  const apply = useCallback(
    async (closeOnSuccess = false): Promise<boolean> => {
      if (
        batchController.current ||
        baking ||
        !open ||
        !target ||
        !source.isCurrentTarget(target) ||
        !source.core ||
        !extraction.scene ||
        !bakedState.pixels
      ) {
        return false;
      }
      const activeCore = source.core;
      const startTarget = target;
      const startRevision = activeCore.getContentRevision();
      const currentDoc = activeCore.getSnapshot().document;
      if (!currentDoc?.timeline) return false;

      const capturedSettings: PhaseSettings = {
        ...settings,
        surface: { ...settings.surface },
      };
      const capturedOutput: PhaseOutputSettings = {
        ...output,
        destination: effectiveDestination,
      };
      const capturedPresetName = presetDisplayName(capturedSettings.preset);
      const capturedScope = effectiveFrameScope;
      const capturedFrames = [...targetFrames];
      const capturedTime = currentTimeGetter.current();
      const capturedSceneKey = sceneKey;
      const capturedLayers = extraction.scene.layers;
      const capturedExcluded = [...excludedIds];
      const capturedRoleOverrides = { ...roleOverrides };
      const capturedSourceMode = sourceMode;
      const capturedSourceLayerId = sourceLayerId;
      const capturedSelectionMode = hasSelection ? selectionMode : PhaseSelectionMaskMode.Ignore;
      const capturedApplySig = currentApplySignature;
      const baseSlug = currentDoc.name.replace(/\.[^.]+$/, "");
      const layerName = tUi("phase.output.layerName", { value1: capturedPresetName });

      const finishSuccess = (createdId?: string, outputMapKey?: string) => {
        if (createdId && association) {
          association.generatedIds.add(createdId);
          if (outputMapKey) association.outputLayers.set(outputMapKey, createdId);
        }
        const rememberedScope = frameCount > 1 ? capturedScope : undefined;
        phasePreferences.accepted(capturedSettings, capturedOutput, rememberedScope);
        setApplyError("");
        setAppliedSignature(capturedApplySig);
        telemetry.featureUsed(TelemetryFeature.EnvironmentPhase, TelemetryFeatureAction.Apply, {
          preset: capturedSettings.preset,
          output_kind: capturedOutput.kind,
          destination: capturedOutput.destination,
          source_mode: capturedSourceMode,
          frame_count: capturedFrames.length,
        });
        if (closeOnSuccess) {
          setPlaying(false);
          setTarget(null);
        }
        return true;
      };

      const stillValid = () =>
        source.isCurrentTarget(startTarget) && activeCore.getContentRevision() === startRevision;

      // 1. Game-engine PhaseMap export (reads already-baked maps from preview worker).
      if (capturedOutput.kind === PhaseOutputKind.PhaseMaps) {
        const port = previewProcessor.current;
        if (!port) {
          setApplyError(tUi("phase.processing.failed"));
          return false;
        }
        try {
          const { maps } = await port.readMaps();
          if (!stillValid()) return false;
          const entries: PhaseMapLayerEntry[] = [];
          for (const entry of maps) {
            entries.push({
              name:
                maps.length > 1
                  ? tUi("phase.output.phaseMapLayer", { value1: entry.name })
                  : tUi("phase.output.phaseMapSingle"),
              pixels: entry.phaseMap,
            });
            if (capturedOutput.includeNormalMap) {
              entries.push({
                name:
                  maps.length > 1
                    ? tUi("phase.output.normalMapLayer", { value1: entry.name })
                    : tUi("phase.output.normalMapSingle"),
                pixels: entry.normalMap,
              });
            }
          }
          const groupName = tUi("phase.output.phaseMapGroup", { value1: capturedPresetName });
          if (
            capturedOutput.destination === PhaseOutputDestination.CurrentLayer &&
            canStorePhaseLayer(currentDoc)
          ) {
            const id = activeCore.imageEditing.applyPhaseMapGroup(entries, groupName, previewFrame);
            if (!id) return false;
            return finishSuccess(id);
          }
          const project = createPhaseMapProject(
            entries,
            currentDoc.timeline.frames[previewFrame]?.duration ?? 100,
          );
          workspace.createDocumentFromProject(
            project,
            `${baseSlug}-${capturedSettings.preset}-phasemap.aseprite`,
          );
          return finishSuccess();
        } catch (error) {
          setApplyError(phaseFailureMessage(error));
          return false;
        }
      }

      // 2. Static single frame fast path (deterministic CPU evaluation at live preview timestamp).
      if (capturedOutput.kind === PhaseOutputKind.Static && capturedFrames.length === 1) {
        try {
          let pixels = bakedState.pixels;
          if (previewProcessor.current && capturedTime > 0) {
            const evaluated = await previewProcessor.current.evaluate(
              buildPhaseEvaluateOptions(capturedSettings, { time: capturedTime }),
            );
            pixels = evaluated.pixels;
          }
          if (!stillValid()) return false;
          const targetFrame = capturedFrames[0];
          const outputKey = `${capturedSourceMode}:${capturedSourceLayerId ?? ""}:${capturedSettings.preset}`;
          if (
            capturedOutput.destination === PhaseOutputDestination.CurrentLayer &&
            canStorePhaseLayer(currentDoc)
          ) {
            const existing = association?.outputLayers.get(outputKey);
            const validExisting = currentDoc.timeline.layers.some((layer) => layer.id === existing)
              ? existing
              : undefined;
            const id = activeCore.imageEditing.applyPhaseLayer(
              [{ frame: targetFrame, pixels }],
              layerName,
              validExisting,
            );
            if (!id) return false;
            return finishSuccess(id, outputKey);
          }
          const project = createPhaseProject(
            [
              {
                pixels,
                duration: currentDoc.timeline.frames[targetFrame]?.duration ?? 100,
              },
            ],
            layerName,
          );
          workspace.createDocumentFromProject(
            project,
            `${baseSlug}-${capturedSettings.preset}.aseprite`,
          );
          return finishSuccess();
        } catch (error) {
          setApplyError(phaseFailureMessage(error));
          return false;
        }
      }

      // 3. Multi-frame static batch OR Transition / Loop animation generation in a dedicated cancellable worker.
      const batchProcessor = createProcessor?.() ?? null;
      if (!batchProcessor) {
        setApplyError(tUi("phase.processing.failed"));
        return false;
      }
      const abortController = new AbortController();
      batchController.current = {
        abort: () => {
          abortController.abort();
          batchProcessor.dispose();
        },
      };
      const totalCount =
        capturedOutput.kind === PhaseOutputKind.Static
          ? capturedFrames.length
          : capturedOutput.frameCount;
      setApplyError("");
      setBatchProgress({ completed: 0, total: totalCount });
      setBatchProgressVisible(false);
      const progressTimer = setTimeout(() => {
        if (!abortController.signal.aborted) setBatchProgressVisible(true);
      }, BATCH_PROGRESS_DELAY_MS);

      try {
        if (capturedOutput.kind === PhaseOutputKind.Static) {
          const durations = capturedFrames.map(
            (frameIndex) => currentDoc.timeline!.frames[frameIndex]?.duration ?? 100,
          );
          const frameOutputs = await runPhaseStaticFramesBatch({
            frames: capturedFrames,
            durations,
            settings: capturedSettings,
            extractFrame: (frameIndex) => {
              const extracted = extractPhaseSceneInputs(currentDoc, frameIndex, {
                mode: capturedSourceMode,
                layerId: capturedSourceLayerId,
                excludedIds: capturedExcluded,
                layerOverrides: capturedRoleOverrides,
                selectionMode: capturedSelectionMode,
              });
              return {
                sceneKey: `${capturedSceneKey}|batch-frame-${frameIndex}`,
                layers: extracted.layers,
              };
            },
            processor: batchProcessor,
            signal: abortController.signal,
            onProgress: (completed, total) => {
              if (!abortController.signal.aborted) setBatchProgress({ completed, total });
            },
          });
          if (abortController.signal.aborted || !stillValid()) return false;
          const outputKey = `${capturedSourceMode}:${capturedSourceLayerId ?? ""}:${capturedSettings.preset}`;
          if (
            capturedOutput.destination === PhaseOutputDestination.CurrentLayer &&
            canStorePhaseLayer(currentDoc)
          ) {
            const existing = association?.outputLayers.get(outputKey);
            const validExisting = currentDoc.timeline.layers.some((layer) => layer.id === existing)
              ? existing
              : undefined;
            const id = activeCore.imageEditing.applyPhaseLayer(
              frameOutputs,
              layerName,
              validExisting,
            );
            if (!id) return false;
            return finishSuccess(id, outputKey);
          }
          const project = createPhaseProject(
            frameOutputs
              .filter(
                (item): item is { frame: number; pixels: PixelBuffer } => item.pixels !== null,
              )
              .map((item) => ({
                pixels: item.pixels,
                duration: currentDoc.timeline!.frames[item.frame]?.duration ?? 100,
              })),
            layerName,
          );
          workspace.createDocumentFromProject(
            project,
            `${baseSlug}-${capturedSettings.preset}.aseprite`,
          );
          return finishSuccess();
        }

        // Transition or Looping animation
        const animationFrames = await runPhaseAnimationBatch({
          sceneKey: capturedSceneKey,
          layers: capturedLayers,
          settings: capturedSettings,
          output: capturedOutput,
          processor: batchProcessor,
          signal: abortController.signal,
          onProgress: (completed, total) => {
            if (!abortController.signal.aborted) setBatchProgress({ completed, total });
          },
        });
        if (abortController.signal.aborted || !stillValid()) return false;
        const tagName = capturedOutput.createTag ? capturedPresetName : undefined;
        if (
          capturedOutput.destination === PhaseOutputDestination.AppendFrames &&
          canStorePhaseLayer(currentDoc)
        ) {
          const id = activeCore.imageEditing.applyPhaseAnimation(
            animationFrames,
            layerName,
            tagName,
          );
          if (!id) return false;
          return finishSuccess(id);
        }
        const project = createPhaseProject(animationFrames, layerName, tagName);
        workspace.createDocumentFromProject(
          project,
          `${baseSlug}-${capturedSettings.preset}.aseprite`,
        );
        return finishSuccess();
      } catch (error) {
        if (abortController.signal.aborted || isAbortError(error)) return false;
        setApplyError(phaseFailureMessage(error));
        return false;
      } finally {
        clearTimeout(progressTimer);
        batchProcessor.dispose();
        batchController.current = null;
        setBatchProgress(null);
        setBatchProgressVisible(false);
      }
    },
    [
      baking,
      open,
      target,
      source,
      extraction.scene,
      bakedState.pixels,
      settings,
      output,
      effectiveDestination,
      effectiveFrameScope,
      targetFrames,
      sceneKey,
      excludedIds,
      roleOverrides,
      sourceMode,
      sourceLayerId,
      hasSelection,
      selectionMode,
      currentApplySignature,
      association,
      frameCount,
      workspace,
      previewProcessor,
      telemetry,
      previewFrame,
      createProcessor,
    ],
  );

  const presetChoices = useMemo<PhaseChoiceOption[]>(
    () => [
      ...WEATHER_PRESET_IDS.map((id) => ({
        value: id,
        label: presetDisplayName(id),
        translateLabel: false,
      })),
      { value: PRESET_SEPARATOR, label: "", separator: true, translateLabel: false },
      ...TRANSFORMATION_PRESET_IDS.map((id) => ({
        value: id,
        label: presetDisplayName(id),
        translateLabel: false,
      })),
    ],
    [language],
  );

  const sourceChoices = useMemo<PhaseChoiceOption[]>(() => {
    const individualLayers = layers
      .filter((layer) => !(layer.flags & LAYER_REFERENCE) && !excludedIds.includes(layer.id))
      .map((layer) => ({
        value: layer.id,
        label: layer.name,
        translateLabel: false,
      }));
    return [
      {
        value: SOURCE_LAYERED,
        label: tUi("phase.source.layered", { value1: visibleSourceLayers.length }),
        disabled: visibleSourceLayers.length === 0,
        translateLabel: false,
      },
      {
        value: SOURCE_MERGED,
        label: tUi("phase.source.merged"),
        translateLabel: false,
      },
      ...individualLayers,
    ];
  }, [layers, excludedIds, visibleSourceLayers.length, language]);

  const roleChoices = useMemo<PhaseChoiceOption[]>(
    () =>
      ALL_LAYER_ROLES.map((role) => ({
        value: role,
        label: tUi(ROLE_LABEL_KEYS[role]),
        translateLabel: false,
      })),
    [language],
  );

  const projectionChoices = useMemo<PhaseChoiceOption[]>(
    () => [
      { value: SceneProjection.Auto, label: tUi("phase.projection.auto"), translateLabel: false },
      {
        value: SceneProjection.TopDown,
        label: tUi("phase.projection.topDown"),
        translateLabel: false,
      },
      {
        value: SceneProjection.SideView,
        label: tUi("phase.projection.sideView"),
        translateLabel: false,
      },
    ],
    [language],
  );

  const selectionChoices = useMemo<PhaseChoiceOption[]>(
    () => [
      {
        value: PhaseSelectionMaskMode.Inside,
        label: tUi("phase.selection.inside"),
        translateLabel: false,
      },
      {
        value: PhaseSelectionMaskMode.Catch,
        label: tUi("phase.selection.catch"),
        translateLabel: false,
      },
      {
        value: PhaseSelectionMaskMode.Ignore,
        label: tUi("phase.selection.ignore"),
        translateLabel: false,
      },
    ],
    [language],
  );

  const outputKindChoices = useMemo<PhaseChoiceOption[]>(
    () => [
      { value: PhaseOutputKind.Static, label: tUi("phase.output.static"), translateLabel: false },
      {
        value: PhaseOutputKind.Transition,
        label: tUi("phase.output.transition"),
        translateLabel: false,
      },
      { value: PhaseOutputKind.Loop, label: tUi("phase.output.loop"), translateLabel: false },
      {
        value: PhaseOutputKind.PhaseMaps,
        label: tUi("phase.output.phaseMaps"),
        translateLabel: false,
      },
    ],
    [language],
  );

  const destinationChoices = useMemo<PhaseChoiceOption[]>(() => {
    if (output.kind === PhaseOutputKind.Transition || output.kind === PhaseOutputKind.Loop) {
      return [
        {
          value: PhaseOutputDestination.NewSprite,
          label: tUi("phase.destination.newSprite"),
          translateLabel: false,
        },
        {
          value: PhaseOutputDestination.AppendFrames,
          label: tUi("phase.destination.appendFrames"),
          disabled: !canStoreInCurrentDocument,
          translateLabel: false,
        },
      ];
    }
    return [
      {
        value: PhaseOutputDestination.CurrentLayer,
        label: tUi("phase.destination.currentLayer"),
        disabled: !canStoreInCurrentDocument,
        translateLabel: false,
      },
      {
        value: PhaseOutputDestination.NewSprite,
        label: tUi("phase.destination.newSprite"),
        translateLabel: false,
      },
    ];
  }, [output.kind, canStoreInCurrentDocument, language]);

  const frameScopeChoices = useMemo<PhaseChoiceOption[]>(
    () => [
      {
        value: NormalMapFrameScope.Current,
        label: tUi("normal.frames.current", { value1: activeFrame + 1 }),
        translateLabel: false,
      },
      {
        value: NormalMapFrameScope.All,
        label: tUi("normal.frames.all", { value1: frameCount }),
        translateLabel: false,
      },
      {
        value: NormalMapFrameScope.Selected,
        label:
          validSelectedFrames.length > 0
            ? tUi("normal.frames.selected", { value1: validSelectedFrames.length })
            : tUi("normal.frames.selectedEmpty"),
        disabled: validSelectedFrames.length === 0,
        translateLabel: false,
      },
      ...tags.map((tag) => {
        const from = Math.max(0, Math.min(frameCount - 1, tag.from));
        const to = Math.max(from, Math.min(frameCount - 1, tag.to));
        return {
          value: `${NORMAL_FRAME_TAG_PREFIX}${tag.name}`,
          label: tUi("normal.frames.tag", { value1: tag.name, value2: to - from + 1 }),
          translateLabel: false,
        };
      }),
    ],
    [activeFrame, frameCount, validSelectedFrames.length, tags, language],
  );

  const error = applyError || extraction.error || workerError;
  const canApply =
    !batchRunning &&
    !baking &&
    !error &&
    !!extraction.scene &&
    !!bakedState.pixels &&
    appliedSignature !== currentApplySignature;

  return {
    open,
    canOpen: enabled && !!document,
    openDialog,
    closeDialog,
    tab,
    setTab,
    view,
    setView,
    playing,
    setPlaying,
    advancedOpen,
    setAdvancedOpen,
    settings,
    setSettings,
    selectPreset,
    setSurfaceOverride,
    resetSurfaceOverrides,
    hasSurfaceOverrides: Object.keys(settings.surface).length > 0,
    output: { ...output, destination: effectiveDestination },
    setOutput,
    sourceChoice,
    setSourceChoice,
    sourceMode,
    selectionMode,
    setSelectionMode,
    hasSelection,
    layerRoleItems,
    setLayerRole,
    setLayerIncluded,
    setLayerGrounded,
    resetLayerRoles,
    frameScope: effectiveFrameScope,
    setFrameScope: setFrameScopeState,
    showFrameScope: frameCount > 1 && output.kind === PhaseOutputKind.Static,
    targetFrameCount: output.kind === PhaseOutputKind.Static ? targetFrames.length : 1,
    previewFrame,
    previewFrameIndex,
    stepPreviewFrame,
    originalPixels: extraction.scene?.original ?? null,
    resultPixels: cpuPixels ?? bakedState.pixels,
    phaseMapPixels: bakedState.phaseMapPreview,
    gpuScene: bakedState.gpuScene,
    evaluateOptions,
    loopDuration,
    evaluateOnCpu,
    registerTimeGetter,
    estimatedLightAngle: bakedState.estimatedLightAngle,
    layerCount: bakedState.layerCount,
    baking,
    supportsWind,
    supportsParticles,
    canStoreInCurrentDocument,
    presetChoices,
    sourceChoices,
    roleChoices,
    projectionChoices,
    selectionChoices,
    outputKindChoices,
    destinationChoices,
    frameScopeChoices,
    batchRunning,
    batchProgress: batchProgressVisible ? batchProgress : null,
    cancelBatch,
    apply,
    canApply,
    error,
  };
}

export type PhaseManager = ReturnType<typeof usePhaseManager>;
