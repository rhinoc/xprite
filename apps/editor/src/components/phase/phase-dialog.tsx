import { FormDialog, type FormField } from "$/components/dialogs/form-dialog";
import { PhaseError } from "$/components/phase/phase-error";
import { PhaseLayerRoles } from "$/components/phase/phase-layer-roles";
import { PhasePreview } from "$/components/phase/phase-preview";
import { tUi } from "$/i18n";
import {
  PhaseDialogTab,
  PhaseOutputDestination,
  PhaseOutputKind,
  PhasePresetId,
  PhasePreviewView,
  PhaseSelectionMaskMode,
  PhaseSourceMode,
  PHASE_LIMITS,
  SceneProjection,
  surfacePercentValue,
  type PhaseManager,
  type PhaseSurfaceKey,
} from "$/managers/phase/phase-manager";
import {
  Button,
  ControlFlow,
  FontRole,
  Input,
  ProgressBar,
  Slider,
  Text,
  TextVariant,
} from "@xprite/ui";
import { RASTER_SCALE } from "@xprite/ui/canvas";

import styles from "$/components/phase/phase.module.css";

const DIALOG_WIDTH = 680;
const DIALOG_HEIGHT = 740;
const DEFAULT_SLIDER_SIZE = { width: 160, height: 16 };
const WIND_ANGLE_STEP = 5;
const MAX_RANDOM_SEED = 99999;

export function PhaseDialog({ manager }: { manager: PhaseManager }) {
  const { settings, output, batchRunning: locked } = manager;

  const sliderField = (
    key: string,
    label: string,
    value: number,
    min: number,
    max: number,
    unit: string,
    onChange: (next: number) => void,
    disabled = false,
    step = 1,
  ): FormField => ({
    key,
    label,
    type: "custom",
    disabled: locked || disabled,
    render: (placement) => (
      <Slider
        {...(placement.bounds
          ? placement
          : { pixelSize: placement.pixelSize ?? DEFAULT_SLIDER_SIZE })}
        value={value}
        label={`${value}${unit}`}
        min={min}
        max={max}
        aria-label={label}
        disabled={locked || disabled}
        onValueChange={(next) =>
          onChange(step > 1 ? Math.round(next / step) * step : Math.round(next))
        }
      />
    ),
  });

  const surfaceSlider = (key: PhaseSurfaceKey, label: string): FormField =>
    sliderField(
      `surface-${key}`,
      label,
      surfacePercentValue(settings, key),
      PHASE_LIMITS.surfaceMin,
      PHASE_LIMITS.surfaceMax,
      "%",
      (value) => manager.setSurfaceOverride(key, value),
    );

  const accept = () => {
    if (manager.canApply) void manager.apply(true);
    else if (!manager.baking && !locked && !manager.error) manager.closeDialog();
  };

  const windDisabled = !manager.supportsWind;
  const windAngleDisabled = windDisabled || settings.windStrength === 0;
  const isAnimationOutput =
    output.kind === PhaseOutputKind.Transition || output.kind === PhaseOutputKind.Loop;

  const effectFields: FormField[] = [
    {
      key: "preset",
      label: tUi("phase.preset"),
      type: "select",
      value: settings.preset,
      options: manager.presetChoices,
      disabled: locked,
      onChange: (value) => manager.selectPreset(value as PhasePresetId),
    },
    sliderField(
      "progress",
      tUi("phase.progress"),
      settings.progress,
      PHASE_LIMITS.progressMin,
      PHASE_LIMITS.progressMax,
      "%",
      (progress) => manager.setSettings({ progress }),
    ),
    sliderField(
      "wind-angle",
      tUi("phase.wind.angle"),
      settings.windAngle,
      PHASE_LIMITS.windAngleMin,
      PHASE_LIMITS.windAngleMax,
      "°",
      (windAngle) => manager.setSettings({ windAngle }),
      windAngleDisabled,
      WIND_ANGLE_STEP,
    ),
    sliderField(
      "wind-strength",
      tUi("phase.wind.strength"),
      settings.windStrength,
      PHASE_LIMITS.windStrengthMin,
      PHASE_LIMITS.windStrengthMax,
      "%",
      (windStrength) => manager.setSettings({ windStrength }),
      windDisabled,
    ),
    {
      key: "particles",
      label: tUi("phase.particles"),
      type: "checkbox",
      value: settings.particles && manager.supportsParticles,
      disabled: locked || !manager.supportsParticles,
      onChange: (particles) => manager.setSettings({ particles }),
    },
    {
      key: "preserve-palette",
      label: tUi("phase.preservePalette"),
      type: "checkbox",
      value: settings.preservePalette,
      disabled: locked,
      onChange: (preservePalette) => manager.setSettings({ preservePalette }),
    },
    {
      key: "adaptive-ramp",
      label: tUi("phase.adaptiveRamp"),
      type: "checkbox",
      value: settings.adaptiveRamp,
      disabled: locked,
      onChange: (adaptiveRamp) => manager.setSettings({ adaptiveRamp }),
    },
    {
      key: "morphology",
      label: tUi("phase.morphology"),
      type: "checkbox",
      value: settings.morphology,
      disabled: locked,
      onChange: (morphology) => manager.setSettings({ morphology }),
    },
    {
      key: "advanced-toggle",
      label: "",
      type: "custom",
      fullWidth: true,
      render: () => (
        <div className={styles.advancedToggleRow}>
          <Button
            text={tUi(manager.advancedOpen ? "phase.advanced.hide" : "phase.advanced.show")}
            font={FontRole.Compact}
            part="button_normal"
            hotPart="button_hot"
            disabled={locked}
            aria-expanded={manager.advancedOpen}
            onClick={() => manager.setAdvancedOpen(!manager.advancedOpen)}
          />
          {manager.advancedOpen && manager.hasSurfaceOverrides && (
            <Button
              text={tUi("phase.surface.reset")}
              font={FontRole.Compact}
              part="button_normal"
              hotPart="button_hot"
              disabled={locked}
              onClick={manager.resetSurfaceOverrides}
            />
          )}
        </div>
      ),
    },
    ...(manager.advancedOpen
      ? ([
          sliderField(
            "wind-scatter",
            tUi("phase.wind.scatter"),
            settings.windScatter,
            PHASE_LIMITS.windScatterMin,
            PHASE_LIMITS.windScatterMax,
            "%",
            (windScatter) => manager.setSettings({ windScatter }),
            windDisabled,
          ),
          {
            key: "manual-light",
            label:
              manager.estimatedLightAngle !== null && !settings.manualPaintedLightAngle
                ? tUi("phase.light.autoDetected", {
                    value1: Math.round(manager.estimatedLightAngle),
                  })
                : tUi("phase.light.manual"),
            type: "checkbox",
            value: settings.manualPaintedLightAngle,
            disabled: locked,
            onChange: (manualPaintedLightAngle) =>
              manager.setSettings({
                manualPaintedLightAngle,
                ...(manualPaintedLightAngle && manager.estimatedLightAngle !== null
                  ? { paintedLightAngle: Math.round(manager.estimatedLightAngle) }
                  : {}),
              }),
          },
          sliderField(
            "painted-light-angle",
            tUi("normal.painted.angle"),
            settings.paintedLightAngle,
            PHASE_LIMITS.paintedLightAngleMin,
            PHASE_LIMITS.paintedLightAngleMax,
            "°",
            (paintedLightAngle) => manager.setSettings({ paintedLightAngle }),
            !settings.manualPaintedLightAngle,
          ),
          sliderField(
            "painted-light-influence",
            tUi("normal.painted.influence"),
            settings.paintedLightInfluence,
            PHASE_LIMITS.paintedLightInfluenceMin,
            PHASE_LIMITS.paintedLightInfluenceMax,
            "%",
            (paintedLightInfluence) => manager.setSettings({ paintedLightInfluence }),
          ),
          {
            key: "seed",
            label: tUi("phase.seed"),
            type: "custom",
            disabled: locked,
            render: (placement) => (
              <div className={styles.seedRow}>
                <div className={styles.seedInput}>
                  <Input
                    pixelSize={placement.pixelSize ?? DEFAULT_SLIDER_SIZE}
                    aria-label={tUi("phase.seed")}
                    value={String(settings.seed)}
                    inputMode="numeric"
                    disabled={locked}
                    onCommit={(raw) => {
                      const parsed = Number(raw);
                      if (Number.isFinite(parsed)) {
                        manager.setSettings({
                          seed: Math.max(
                            PHASE_LIMITS.seedMin,
                            Math.min(PHASE_LIMITS.seedMax, Math.round(parsed)),
                          ),
                        });
                      }
                    }}
                  />
                </div>
                <Button
                  text={tUi("phase.seed.random")}
                  font={FontRole.Compact}
                  part="button_normal"
                  hotPart="button_hot"
                  disabled={locked}
                  onClick={() =>
                    manager.setSettings({
                      seed: Math.floor(Math.random() * MAX_RANDOM_SEED),
                    })
                  }
                />
              </div>
            ),
          },
          surfaceSlider("roofSlopeDepth", tUi("phase.surface.roofSlopeDepth")),
          surfaceSlider("gableArchSlope", tUi("phase.surface.gableArchSlope")),
          surfaceSlider("tierSensitivity", tUi("phase.surface.tierSensitivity")),
          surfaceSlider("sideCling", tUi("phase.surface.sideCling")),
          surfaceSlider("cliffDrape", tUi("phase.surface.cliffDrape")),
          surfaceSlider("roadClearance", tUi("phase.surface.roadClearance")),
        ] satisfies FormField[])
      : []),
  ];

  const sceneFields: FormField[] = [
    {
      key: "source",
      label: tUi("normal.source"),
      type: "select",
      value: manager.sourceChoice,
      options: manager.sourceChoices,
      disabled: locked,
      onChange: manager.setSourceChoice,
    },
    ...(manager.hasSelection
      ? [
          {
            key: "selection-mode",
            label: tUi("phase.selection"),
            type: "select" as const,
            value: manager.selectionMode,
            options: manager.selectionChoices,
            disabled: locked,
            onChange: (value: string) => manager.setSelectionMode(value as PhaseSelectionMaskMode),
          },
        ]
      : []),
    {
      key: "projection",
      label: tUi("phase.projection"),
      type: "select",
      value: settings.projection,
      options: manager.projectionChoices,
      disabled: locked,
      onChange: (value) => manager.setSettings({ projection: value as SceneProjection }),
    },
    {
      key: "layered-coupling",
      label: tUi("phase.layeredCoupling"),
      type: "checkbox",
      value: settings.layeredCoupling,
      disabled: locked || manager.sourceMode !== PhaseSourceMode.Layered,
      onChange: (layeredCoupling) => manager.setSettings({ layeredCoupling }),
    },
    {
      key: "toroidal",
      label: tUi("phase.toroidal"),
      type: "checkbox",
      value: settings.toroidal,
      disabled: locked,
      onChange: (toroidal) => manager.setSettings({ toroidal }),
    },
    ...(manager.sourceMode === PhaseSourceMode.Layered && manager.layerRoleItems.length > 0
      ? [
          {
            key: "layer-roles",
            label: tUi("phase.roles.section"),
            type: "custom" as const,
            fullWidth: true,
            render: () => <PhaseLayerRoles manager={manager} disabled={locked} />,
          },
        ]
      : []),
  ];

  const outputFields: FormField[] = [
    {
      key: "output-kind",
      label: tUi("phase.output.kind"),
      type: "select",
      value: output.kind,
      options: manager.outputKindChoices,
      disabled: locked,
      onChange: (value) => manager.setOutput({ kind: value as PhaseOutputKind }),
    },
    {
      key: "output-destination",
      label: tUi("phase.destination"),
      type: "select",
      value: output.destination,
      options: manager.destinationChoices,
      disabled: locked,
      onChange: (value) => manager.setOutput({ destination: value as PhaseOutputDestination }),
    },
    ...(manager.showFrameScope
      ? [
          {
            key: "frames",
            label: tUi("normal.frames"),
            type: "select" as const,
            value: manager.frameScope,
            options: manager.frameScopeChoices,
            disabled: locked,
            onChange: manager.setFrameScope,
          },
        ]
      : []),
    ...(isAnimationOutput
      ? ([
          {
            key: "frame-count",
            label: tUi("phase.animation.frameCount"),
            type: "number",
            value: output.frameCount,
            min: PHASE_LIMITS.frameCountMin,
            max: PHASE_LIMITS.frameCountMax,
            step: 1,
            disabled: locked,
            onChange: (frameCount) => manager.setOutput({ frameCount }),
          },
          {
            key: "frame-duration",
            label: tUi("phase.animation.frameDuration"),
            type: "number",
            value: output.frameDuration,
            min: PHASE_LIMITS.frameDurationMin,
            max: PHASE_LIMITS.frameDurationMax,
            step: 10,
            disabled: locked,
            onChange: (frameDuration) => manager.setOutput({ frameDuration }),
          },
          ...(output.kind === PhaseOutputKind.Transition
            ? [
                sliderField(
                  "from-progress",
                  tUi("phase.animation.fromProgress"),
                  output.fromProgress,
                  PHASE_LIMITS.progressMin,
                  PHASE_LIMITS.progressMax,
                  "%",
                  (fromProgress) => manager.setOutput({ fromProgress }),
                ),
                sliderField(
                  "to-progress",
                  tUi("phase.animation.toProgress"),
                  output.toProgress,
                  PHASE_LIMITS.progressMin,
                  PHASE_LIMITS.progressMax,
                  "%",
                  (toProgress) => manager.setOutput({ toProgress }),
                ),
              ]
            : []),
          {
            key: "create-tag",
            label: tUi("phase.animation.createTag"),
            type: "checkbox",
            value: output.createTag,
            disabled: locked,
            onChange: (createTag) => manager.setOutput({ createTag }),
          },
        ] satisfies FormField[])
      : []),
    ...(output.kind === PhaseOutputKind.PhaseMaps
      ? [
          {
            key: "include-normal",
            label: tUi("phase.maps.includeNormal"),
            type: "checkbox" as const,
            value: output.includeNormalMap,
            disabled: locked,
            onChange: (includeNormalMap: boolean) => manager.setOutput({ includeNormalMap }),
          },
        ]
      : []),
  ];

  const activeFields =
    manager.tab === PhaseDialogTab.Effect
      ? effectFields
      : manager.tab === PhaseDialogTab.Scene
        ? sceneFields
        : outputFields;

  const activeSections =
    manager.tab === PhaseDialogTab.Effect
      ? [
          { before: "preserve-palette", text: tUi("phase.section.style") },
          ...(manager.advancedOpen
            ? [{ before: "surface-roofSlopeDepth", text: tUi("phase.section.surface") }]
            : []),
        ]
      : manager.tab === PhaseDialogTab.Scene &&
          manager.sourceMode === PhaseSourceMode.Layered &&
          manager.layerRoleItems.length > 0
        ? [{ before: "layer-roles", text: tUi("phase.roles.section") }]
        : undefined;

  const batchProgressText = manager.batchProgress
    ? tUi("phase.batch.progress", {
        value1: manager.batchProgress.completed,
        value2: manager.batchProgress.total,
      })
    : "";

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          if (locked) manager.cancelBatch();
          else manager.closeDialog();
        }
      }}
      title={tUi("phase.dialog.title")}
      submitOnEnter={false}
      width={DIALOG_WIDTH}
      height={DIALOG_HEIGHT}
      scrollFields
      layoutMode="flow"
      beforeFields={
        <div className={styles.previewSection}>
          <PhasePreview manager={manager} />
          <div className={styles.previewBar}>
            <ControlFlow className={styles.viewModes} style={{ gap: 0, flexWrap: "nowrap" }}>
              {[
                { value: PhasePreviewView.Original, label: tUi("phase.view.original") },
                { value: PhasePreviewView.Result, label: tUi("phase.view.result") },
                { value: PhasePreviewView.Compare, label: tUi("phase.view.compare") },
                { value: PhasePreviewView.PhaseMap, label: tUi("phase.view.phaseMap") },
              ].map(({ value, label }) => (
                <Button
                  key={value}
                  text={label}
                  aria-label={label}
                  font={FontRole.Compact}
                  part="buttonset_item_normal"
                  hotPart="buttonset_item_hot"
                  selected={manager.view === value}
                  aria-pressed={manager.view === value}
                  onClick={() => manager.setView(value)}
                />
              ))}
            </ControlFlow>

            <div className={styles.previewControls}>
              <Button
                icon={manager.playing ? "ani_stop" : "ani_play"}
                tintIcon
                aria-label={tUi(manager.playing ? "phase.preview.pause" : "phase.preview.play")}
                part="buttonset_item_normal"
                hotPart="buttonset_item_hot"
                selected={manager.playing}
                aria-pressed={manager.playing}
                disabled={
                  locked ||
                  !manager.supportsParticles ||
                  !settings.particles ||
                  (manager.view !== PhasePreviewView.Result &&
                    manager.view !== PhasePreviewView.Compare)
                }
                onClick={() => manager.setPlaying(!manager.playing)}
              />

              {manager.targetFrameCount > 1 && (
                <div className={styles.frameStepper}>
                  <Button
                    icon="ani_previous"
                    tintIcon
                    aria-label={tUi("normal.preview.prevFrame")}
                    part="buttonset_item_normal"
                    hotPart="buttonset_item_hot"
                    disabled={locked}
                    onClick={() => manager.stepPreviewFrame(-1)}
                  />
                  <span className={styles.frameStepperLabel}>
                    <Text variant={TextVariant.Inline} scale={RASTER_SCALE}>
                      {tUi("normal.preview.frame", {
                        value1: manager.previewFrame + 1,
                        value2: manager.previewFrameIndex + 1,
                        value3: manager.targetFrameCount,
                      })}
                    </Text>
                  </span>
                  <Button
                    icon="ani_next"
                    tintIcon
                    aria-label={tUi("normal.preview.nextFrame")}
                    part="buttonset_item_normal"
                    hotPart="buttonset_item_hot"
                    disabled={locked}
                    onClick={() => manager.stepPreviewFrame(1)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className={styles.tabBar} role="tablist" aria-label={tUi("phase.dialog.title")}>
            <div className={styles.tabLine} aria-hidden="true" />
            <div className={styles.tabsInner}>
              {[
                { value: PhaseDialogTab.Effect, label: tUi("phase.tab.effect") },
                { value: PhaseDialogTab.Scene, label: tUi("phase.tab.scene") },
                { value: PhaseDialogTab.Output, label: tUi("phase.tab.output") },
              ].map(({ value, label }) => (
                <Button
                  key={value}
                  text={label}
                  role="tab"
                  aria-selected={manager.tab === value}
                  selected={manager.tab === value}
                  part="buttonset_item_normal"
                  hotPart="buttonset_item_hot"
                  pushedPart="buttonset_item_pushed"
                  selectedPart="buttonset_item_hot"
                  disabled={locked}
                  onClick={() => manager.setTab(value)}
                />
              ))}
            </div>
            <div className={styles.tabLine} aria-hidden="true" />
          </div>
        </div>
      }
      fields={activeFields}
      sections={activeSections}
      beforeActions={
        <>
          {!manager.canStoreInCurrentDocument && manager.tab === PhaseDialogTab.Output && (
            <div className={styles.noteText}>
              <Text variant={TextVariant.Inline} scale={RASTER_SCALE} wrap>
                {tUi("phase.output.rgbNotice")}
              </Text>
            </div>
          )}
          {manager.batchProgress && (
            <div className={styles.batchProgress}>
              <Text variant={TextVariant.Inline} scale={RASTER_SCALE}>
                {batchProgressText}
              </Text>
              <ProgressBar
                label={batchProgressText}
                value={manager.batchProgress.completed / Math.max(1, manager.batchProgress.total)}
              />
            </div>
          )}
        </>
      }
      overlay={<PhaseError error={manager.error} />}
      actions={[
        {
          label: "OK",
          onClick: accept,
          disabled: locked || manager.baking || !!manager.error,
        },
        {
          label: "Apply",
          onClick: () => {
            void manager.apply(false);
          },
          disabled: !manager.canApply,
        },
        {
          label: locked ? tUi("phase.batch.stop") : "Cancel",
          onClick: locked ? manager.cancelBatch : manager.closeDialog,
        },
      ]}
    />
  );
}
