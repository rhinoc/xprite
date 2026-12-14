import { Fragment, useMemo, useRef, useState } from "react";

import { useSceneBounds } from "$/components/canvas/scene-bounds";
import { EditorDialog } from "$/components/dialogs/overlay";
import { ImportAdvanced } from "$/components/dialogs/pixelation-dialog/import-advanced";
import { ImportCompare } from "$/components/dialogs/pixelation-dialog/import-compare";
import {
  ImportMode,
  type ImportModeValue,
} from "$/components/dialogs/pixelation-dialog/import-mode";
import {
  computePixelationDialogHeight,
  computePixelationPreviewHeight,
  DIALOG_MIN_WIDTH,
  DIALOG_WIDTH,
  FIELD_LABEL_HEIGHT,
  FOOTER_HEIGHT,
  FOOTER_STACK_HEIGHT,
  FRAME_STEPPER_HEIGHT,
  GAP,
  HINT_HEIGHT,
  OPTION_HEIGHT,
  ROW_HEIGHT,
  SECTION_GAP,
  SECTION_HEIGHT,
} from "$/components/dialogs/pixelation-dialog/pixelation-dialog-layout";
import { tUi, tUiSource, useUiLanguage } from "$/i18n";
import { useAiPixelationSession } from "$/managers/import/ai-pixelation-context";
import {
  DEFAULT_REMOVE_BACKGROUND,
  removeBackground,
  RemoveBackgroundMode,
  sampleKeyColor,
  type RemoveBackgroundSettings,
} from "$/managers/import/remove-background";
import type { AiPixelationOutlineMode } from "$/managers/ports/ai-pixelation";
import {
  isRememberedPixelationAlgorithm,
  OutlinePrepass,
  PixelationAlgorithm,
} from "$/managers/preferences/file-preferences";
import type { useEditorWorkflows } from "$/managers/workspace/use-editor-workflows";
import {
  effectivePixelationSize,
  PixelationSlot,
  pixelationLabelKey,
  usePixelationBase,
} from "@xprite/editor-ui";
import {
  FontRole,
  TextAlignment,
  Button,
  Checkbox,
  CheckboxMode,
  CheckboxShape,
  Combobox,
  Divider,
  Slider,
  Text,
  TextVariant,
  defaultActionProps,
  useModalFocus,
  ScrollArea,
} from "@xprite/ui";
import { FIELD_ROW_HEIGHT, RASTER_SCALE, UI_SCALE_Y } from "@xprite/ui/canvas";
import { useElementSize, viewportContentSize } from "@xprite/ui/utils";

import styles from "$/components/dialogs/pixelation-dialog/pixelation-dialog.module.css";

type Workflow = Pick<
  ReturnType<typeof useEditorWorkflows>,
  | "pending"
  | "pixelationOptions"
  | "pixelationPreview"
  | "pixelationPreviewing"
  | "pixelationError"
  | "setPixelationOptions"
  | "setImportAlgorithm"
  | "setImportPreviewFrame"
  | "setFilePreferences"
  | "getFilePreferences"
  | "busy"
  | "discardEmptyImport"
  | "acceptOriginalImport"
  | "acceptPixelatedImport"
>;

const BUTTON_WIDTH = 120;
const BUTTON_GAP = 8;
const SIZE_SEPARATOR = 16;
/** Classic themed vertical track (scrollbar_size 12 × artwork scale 2), in scene units. */
const VERTICAL_SCROLLBAR_TRACK = 24;
/** The dialog has no palette browser; everything else of the shared base controls is here. */
const HIDDEN_SLOTS: ReadonlySet<PixelationSlot> = new Set([
  PixelationSlot.Palette,
  PixelationSlot.PaletteMenu,
]);
/** Width of the Limit colors checkbox in its row; the colour count sits to its right. */
const LIMIT_SHARE = 0.55;
const COUNT_LABEL_SHARE = 0.2;

export function PixelationDialog({ workflow }: { workflow: Workflow }) {
  useUiLanguage();
  const pending = workflow.pending;
  const sceneBounds = useSceneBounds();
  const [action, setAction] = useState<ImportModeValue | null>(null);
  const [rememberChoice, setRememberChoice] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [removeBg, setRemoveBg] = useState<RemoveBackgroundSettings>(DEFAULT_REMOVE_BACKGROUND);
  const [pickingColor, setPickingColor] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const parameterViewport = useRef<HTMLDivElement>(null);
  const parameterSize = useElementSize(parameterViewport);

  useModalFocus({
    open: !!pending,
    rootRef,
    onKeyDown: (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (pickingColor) {
        setPickingColor(false);
        return;
      }
      workflow.discardEmptyImport();
    },
  });

  const hasMultiFrame = (pending?.frameCount ?? 1) > 1;
  const preliminaryAi = !hasMultiFrame && action === "ai-redraw";
  const effectiveSize = effectivePixelationSize(workflow.pixelationOptions, pending?.grid);
  const ai = useAiPixelationSession({
    active: preliminaryAi && !!pending,
    source: pending?.pixels ?? null,
    targetWidth: effectiveSize.width,
    targetHeight: effectiveSize.height,
    postprocessSettings: workflow.pixelationOptions,
  });

  const allowAi = ai.available && !hasMultiFrame;
  const chosen: ImportModeValue =
    action && (action !== "ai-redraw" || allowAi)
      ? action
      : workflow.getFilePreferences().importLastAction === "import-as-is"
        ? "import-as-is"
        : "pixelate";
  const pixelate = chosen === "pixelate";
  const aiRedraw = chosen === "ai-redraw";

  const base = usePixelationBase({
    settings: workflow.pixelationOptions,
    algorithm: pending?.algorithm ?? PixelationAlgorithm.Auto,
    grid: pending?.grid ?? undefined,
    sourceSize: pending?.pixels ?? { width: 1, height: 1 },
    busy: workflow.busy,
    aiMode: aiRedraw,
    hidden: HIDDEN_SLOTS,
    translate: (text, values) => tUiSource(pixelationLabelKey(text), values),
    onChange: workflow.setPixelationOptions,
    onAlgorithm: (algorithm, size) => void workflow.setImportAlgorithm(algorithm, size),
  });

  const removeBgOptions = useMemo(
    () => ({
      mode: removeBg.mode,
      tolerance: removeBg.tolerance,
      keyColor: removeBg.keyColor,
    }),
    [removeBg.mode, removeBg.tolerance, removeBg.keyColor],
  );
  /** Source the classical remover runs on: AI or pixelated preview, else the original. */
  const removeBgSource = aiRedraw
    ? ai.preview
    : pixelate
      ? workflow.pixelationPreview
      : (pending?.pixels ?? null);
  const processedPreview = useMemo(() => {
    if (!removeBg.enabled || !removeBgSource) return null;
    return removeBackground(removeBgSource, removeBgOptions);
  }, [removeBg.enabled, removeBgSource, removeBgOptions]);
  const displayResult = removeBg.enabled
    ? processedPreview
    : aiRedraw
      ? ai.preview
      : pixelate
        ? workflow.pixelationPreview
        : null;
  const showCompare = pixelate || aiRedraw || removeBg.enabled;

  if (!pending) return null;
  const showCommonControls = pixelate || aiRedraw;
  const showAiControls = aiRedraw;
  const showAdvancedToggle = pixelate;
  const showAdvanced = advanced && pixelate;
  const selectedAlgorithm = pending.algorithm;
  const colorPicker = workflow.pixelationOptions.colorPicker;
  const canImport =
    !workflow.busy &&
    (!pixelate || (!workflow.pixelationPreviewing && !!workflow.pixelationPreview)) &&
    (!aiRedraw || (!ai.loading && !!ai.preview));

  /** Every confirmed pick becomes the default next time; the checkbox only turns the question off. */
  const confirm = () => {
    if (!canImport) return;
    if (!aiRedraw) {
      workflow.setFilePreferences({
        ...workflow.getFilePreferences(),
        importLastAction: chosen,
        // "Resize only" is a one-off choice; persisting it would silently shrink later imports.
        ...(isRememberedPixelationAlgorithm(selectedAlgorithm)
          ? { importPixelationAlgorithm: selectedAlgorithm }
          : {}),
        // Plain imports start with this colour rule; outline pre-passes keep their own selection.
        ...(workflow.pixelationOptions.prepass === OutlinePrepass.None
          ? { importColorPicker: colorPicker }
          : {}),
        // The silent Pixelate path ("Don't ask me again") repeats this import's saved settings.
        ...(pixelate
          ? {
              importPixelation: {
                prepass: workflow.pixelationOptions.prepass,
                lineGuide: workflow.pixelationOptions.lineGuide,
                colorPicker,
                reduceColors: workflow.pixelationOptions.reduceColors,
                maxColors: workflow.pixelationOptions.maxColors,
                dither: workflow.pixelationOptions.dither,
                removeNoise: workflow.pixelationOptions.removeNoise,
              },
            }
          : {}),
        ...(rememberChoice ? { importAsk: false } : {}),
      });
    }
    if (aiRedraw && ai.preview) {
      const finalAi = removeBg.enabled && processedPreview ? processedPreview : ai.preview;
      workflow.acceptOriginalImport(() => finalAi);
      return;
    }
    const transform: Parameters<Workflow["acceptOriginalImport"]>[0] = removeBg.enabled
      ? (pixels) =>
          pixels === removeBgSource && processedPreview
            ? processedPreview
            : removeBackground(pixels, removeBgOptions)
      : undefined;
    if (pixelate) workflow.acceptPixelatedImport(transform);
    else workflow.acceptOriginalImport(transform);
  };

  const showGridSource = showAdvanced && base[PixelationSlot.GridSource].visible;
  const showDither = showCommonControls && workflow.pixelationOptions.reduceColors;
  const pixelateMessage = workflow.pixelationError ? tUiSource(workflow.pixelationError) : null;
  const message = aiRedraw ? ai.error : pixelate ? pixelateMessage : null;
  const preparingLabel = (() => {
    if (aiRedraw && ai.progress) {
      if (ai.progress.stage === "downloading") {
        const loadedMb = (ai.progress.loadedBytes / (1024 * 1024)).toFixed(1);
        const totalMb = (ai.progress.totalBytes / (1024 * 1024)).toFixed(1);
        return `${tUi("import.dialog.ai.downloading")} (${loadedMb}/${totalMb} MB)…`;
      }
      if (ai.progress.stage === "initializing") {
        return tUi("import.dialog.ai.initializing");
      }
      if (ai.progress.stage === "running" && ai.progress.totalSteps) {
        return `${tUi("import.dialog.ai.running")} (${ai.progress.step ?? 0}/${ai.progress.totalSteps})…`;
      }
    }
    return tUi("import.dialog.preparing");
  })();
  const viewportHeight =
    typeof window === "undefined" ? 0 : Math.floor(viewportContentSize(window).height / UI_SCALE_Y);
  const availableHeight =
    viewportHeight > 0 && sceneBounds.height > 0
      ? Math.min(sceneBounds.height, viewportHeight)
      : viewportHeight > 0
        ? viewportHeight
        : sceneBounds.height;
  const dialogWidth = Math.min(DIALOG_WIDTH, Math.max(DIALOG_MIN_WIDTH, sceneBounds.width));
  const dialogHeight = computePixelationDialogHeight({
    availableHeight,
    hasMultiFrame,
    hasMessage: !!message,
    showAdvanced,
    showCommonControls,
    showAiControls,
    showAdvancedToggle,
    showGridSource,
    showDither,
    removeBgEnabled: removeBg.enabled,
    removeBgManual: removeBg.mode === RemoveBackgroundMode.Manual,
  });
  const bounds = {
    x: sceneBounds.x + Math.round((sceneBounds.width - dialogWidth) / 2),
    y: sceneBounds.y + Math.max(0, Math.round((sceneBounds.height - dialogHeight) / 2)),
    width: dialogWidth,
    height: dialogHeight,
  };

  return (
    <EditorDialog
      open
      onRootRef={(node) => {
        rootRef.current = node;
      }}
      modal
      constrainToViewport
      scrollX={false}
      scrollY={false}
      resizable={false}
      title={tUi("import.dialog.title")}
      bounds={bounds}
      onOpenChange={(open) => {
        if (!open) workflow.discardEmptyImport();
      }}
    >
      {({ clientBounds: client }) => {
        const width = parameterSize.width || Math.max(0, client.width - VERTICAL_SCROLLBAR_TRACK);
        let y = 0;
        const at = (height: number, extra = 0) => {
          const top = y;
          y += height + extra;
          return { x: client.x, y: client.y + top, width, height };
        };
        const sectionBounds = at(SECTION_HEIGHT, SECTION_GAP);
        const optionY = y;
        y += OPTION_HEIGHT + GAP;
        const hintBounds = message ? at(HINT_HEIGHT, GAP) : null;
        // Shared Size (Width x Height) outside Advanced for both Pixelate & AI Redraw
        const sizeLabel = showCommonControls ? at(FIELD_LABEL_HEIGHT) : null;
        const sizeRow = showCommonControls ? at(FIELD_ROW_HEIGHT, GAP) : null;
        // AI Outline + Re-roll directly visible
        const aiOutlineLabel = showAiControls ? at(FIELD_LABEL_HEIGHT) : null;
        const aiOutlineRow = showAiControls ? at(FIELD_ROW_HEIGHT, GAP) : null;
        // Shared Limit colors (+ Dither) directly visible for both Pixelate & AI Redraw
        const limitRow = showCommonControls ? at(ROW_HEIGHT, GAP) : null;
        const ditherLabel = showDither ? at(FIELD_LABEL_HEIGHT) : null;
        const ditherCombo = showDither ? at(FIELD_ROW_HEIGHT, GAP) : null;
        // Remove noise directly visible in AI mode (no hidden Advanced needed)
        const aiNoiseRow = showAiControls ? at(ROW_HEIGHT, GAP) : null;
        // Classic Pixelate Advanced drawer
        const advancedRow = showAdvancedToggle ? at(ROW_HEIGHT, GAP) : null;
        const algorithmLabel = showAdvanced ? at(FIELD_LABEL_HEIGHT) : null;
        const algorithmCombo = showAdvanced ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const gridSourceLabel = showGridSource ? at(FIELD_LABEL_HEIGHT) : null;
        const gridSourceCombo = showGridSource ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const pickerLabel = showAdvanced ? at(FIELD_LABEL_HEIGHT) : null;
        const pickerCombo = showAdvanced ? at(FIELD_ROW_HEIGHT, GAP) : null;
        // Outline pre-pass and, for PixelOE + lines, its line guide share one row.
        const prepassLabel = showAdvanced ? at(FIELD_LABEL_HEIGHT) : null;
        const prepassCombo = showAdvanced ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const classicNoiseRow = showAdvanced ? at(ROW_HEIGHT, GAP) : null;
        const noiseRow = aiNoiseRow ?? classicNoiseRow;
        const removeBgRow = at(ROW_HEIGHT, GAP);
        const removeModeRow = removeBg.enabled ? at(ROW_HEIGHT, GAP) : null;
        const removeTolRow = removeBg.enabled ? at(ROW_HEIGHT, GAP) : null;
        const removePickRow =
          removeBg.enabled && removeBg.mode === RemoveBackgroundMode.Manual
            ? at(ROW_HEIGHT, GAP)
            : null;
        const parameterContentHeight = y;
        const previewHeight = computePixelationPreviewHeight(client.height, {
          showAdvanced: showAdvanced || showAiControls,
          hasMultiFrame,
          parameterContentHeight,
        });
        const frameStepperSpace = hasMultiFrame ? FRAME_STEPPER_HEIGHT + GAP : 0;
        const parameterTop = previewHeight + frameStepperSpace + GAP;
        const parameterHeight = Math.max(
          0,
          client.height - parameterTop - FOOTER_STACK_HEIGHT - GAP,
        );
        const rememberRow = {
          x: client.x,
          y: client.y + client.height - FOOTER_STACK_HEIGHT,
          width: client.width,
          height: ROW_HEIGHT,
        };
        const footerY = rememberRow.y + ROW_HEIGHT + GAP;
        const buttonWidth = Math.min(
          BUTTON_WIDTH,
          Math.max(72, Math.floor((client.width - BUTTON_GAP) / 2)),
        );
        return (
          <>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: client.width,
                height: previewHeight,
              }}
            >
              <ImportCompare
                original={pending.pixels}
                result={displayResult}
                width={client.width}
                height={previewHeight}
                comparing={showCompare}
                updating={(pixelate && workflow.pixelationPreviewing) || (aiRedraw && ai.loading)}
                picking={pickingColor}
                onPick={(x, y) => {
                  if (!removeBgSource) return;
                  const key = sampleKeyColor(removeBgSource, x, y);
                  if (!key) return;
                  setRemoveBg((prev) => ({ ...prev, keyColor: key }));
                  setPickingColor(false);
                }}
                labels={{
                  original: tUi("import.dialog.original"),
                  result: removeBg.enabled
                    ? tUi("import.dialog.remove.background.result")
                    : aiRedraw
                      ? tUi("import.dialog.ai.result.label")
                      : tUi("import.dialog.result.label"),
                  preparing: preparingLabel,
                  slider: tUi("import.dialog.slider"),
                }}
              />
            </div>
            {hasMultiFrame && (
              <div
                className={styles.frameStepper}
                style={{
                  position: "absolute",
                  left: 0,
                  top: previewHeight + GAP,
                  width: client.width,
                  height: FRAME_STEPPER_HEIGHT,
                }}
              >
                <Button
                  icon="ani_previous"
                  tintIcon
                  aria-label={tUi("normal.preview.prevFrame")}
                  part="buttonset_item_normal"
                  hotPart="buttonset_item_hot"
                  disabled={workflow.busy}
                  onClick={() => workflow.setImportPreviewFrame(pending.previewFrame - 1)}
                />
                <span className={styles.frameStepperLabel}>
                  <Text variant={TextVariant.Inline} scale={RASTER_SCALE}>
                    {tUi("normal.preview.frame", {
                      value1: pending.previewFrame + 1,
                      value2: pending.previewFrame + 1,
                      value3: pending.frameCount,
                    })}
                  </Text>
                </span>
                <Button
                  icon="ani_next"
                  tintIcon
                  aria-label={tUi("normal.preview.nextFrame")}
                  part="buttonset_item_normal"
                  hotPart="buttonset_item_hot"
                  disabled={workflow.busy}
                  onClick={() => workflow.setImportPreviewFrame(pending.previewFrame + 1)}
                />
              </div>
            )}
            <ScrollArea
              scrollX={false}
              scrollY
              reserveScrollbarGutter
              viewportRef={parameterViewport}
              viewportProps={{
                role: "region",
                "aria-label": tUi("ui.import.options"),
                "data-ui-pixelation-fields": "",
              }}
              style={{
                position: "absolute",
                left: 0,
                top: parameterTop,
                width: client.width,
                height: parameterHeight,
              }}
              contentStyle={{
                width: "100%",
                height: parameterContentHeight,
                minWidth: 0,
                minHeight: 0,
              }}
            >
              <Divider
                text={tUi("import.dialog.result")}
                bounds={sectionBounds}
                relativeTo={client}
              />
              <ImportMode
                value={chosen}
                allowAi={allowAi}
                disabled={workflow.busy}
                bounds={{ x: client.x, y: client.y + optionY, width, height: OPTION_HEIGHT }}
                relativeTo={client}
                onChange={(value) => {
                  setAction(value);
                  if (value === "import-as-is") setAdvanced(false);
                }}
              />
              {message && hintBounds && (
                <Text
                  variant={TextVariant.Control}
                  text={message}
                  wrap
                  bounds={hintBounds}
                  relativeTo={client}
                />
              )}
              {sizeLabel && sizeRow && (
                <>
                  {([PixelationSlot.Width, PixelationSlot.Height] as const).map((slot, index) => {
                    const half = Math.floor((sizeRow.width - SIZE_SEPARATOR) / 2);
                    const x = index === 0 ? 0 : half + SIZE_SEPARATOR;
                    const w = index === 0 ? half : sizeRow.width - half - SIZE_SEPARATOR;
                    return (
                      <Fragment key={slot}>
                        <Text
                          variant={TextVariant.Control}
                          text={base[slot].label ?? ""}
                          bounds={{ ...sizeLabel, x: sizeLabel.x + x, width: w }}
                          relativeTo={client}
                        />
                        {base[slot].render({
                          bounds: { ...sizeRow, x: sizeRow.x + x, width: w },
                          relativeTo: client,
                        })}
                      </Fragment>
                    );
                  })}
                  <Text
                    variant={TextVariant.Control}
                    text="×"
                    bounds={{
                      ...sizeRow,
                      x: sizeRow.x + Math.floor((sizeRow.width - SIZE_SEPARATOR) / 2),
                      width: SIZE_SEPARATOR,
                      y: sizeRow.y + 8,
                      height: 14,
                    }}
                    align={TextAlignment.Center}
                    relativeTo={client}
                  />
                </>
              )}
              {aiOutlineLabel &&
                aiOutlineRow &&
                (() => {
                  const outlineHalf = Math.floor((aiOutlineRow.width - GAP) * 0.62);
                  const rerollX = outlineHalf + GAP;
                  const rerollW = aiOutlineRow.width - rerollX;
                  return (
                    <>
                      <Text
                        variant={TextVariant.Control}
                        text={tUi("import.dialog.ai.outline")}
                        bounds={{ ...aiOutlineLabel, width: outlineHalf }}
                        relativeTo={client}
                      />
                      <Combobox
                        aria-label={tUi("import.dialog.ai.outline")}
                        value={String(ai.outlineMode)}
                        disabled={workflow.busy}
                        options={[
                          { value: "1", label: tUi("import.dialog.ai.outline.none") },
                          { value: "2", label: tUi("import.dialog.ai.outline.standard") },
                          { value: "3", label: tUi("import.dialog.ai.outline.bold") },
                        ]}
                        bounds={{ ...aiOutlineRow, width: outlineHalf }}
                        relativeTo={client}
                        onValueChange={(value) =>
                          ai.setOutlineMode(Number(value) as AiPixelationOutlineMode)
                        }
                      />
                      <Button
                        text={`${tUi("import.dialog.ai.reroll")} #${ai.seed}`}
                        font={FontRole.Compact}
                        part="button_normal"
                        hotPart="button_hot"
                        disabled={workflow.busy || ai.loading}
                        bounds={{ ...aiOutlineRow, x: aiOutlineRow.x + rerollX, width: rerollW }}
                        relativeTo={client}
                        onClick={ai.reroll}
                      />
                    </>
                  );
                })()}
              {advancedRow && (
                <ImportAdvanced
                  open={showAdvanced}
                  disabled={!pixelate}
                  onChange={setAdvanced}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: advancedRow.y - client.y,
                    width,
                    height: advancedRow.height,
                  }}
                />
              )}
              {algorithmLabel && algorithmCombo && pickerLabel && pickerCombo && (
                <>
                  <Text
                    variant={TextVariant.Control}
                    text={base[PixelationSlot.Algorithm].label ?? ""}
                    bounds={algorithmLabel}
                    relativeTo={client}
                  />
                  {base[PixelationSlot.Algorithm].render({
                    bounds: algorithmCombo,
                    relativeTo: client,
                  })}
                  {gridSourceLabel && gridSourceCombo && (
                    <>
                      <Text
                        variant={TextVariant.Control}
                        text={base[PixelationSlot.GridSource].label ?? ""}
                        bounds={gridSourceLabel}
                        relativeTo={client}
                      />
                      {base[PixelationSlot.GridSource].render({
                        bounds: gridSourceCombo,
                        relativeTo: client,
                      })}
                    </>
                  )}
                  <Text
                    variant={TextVariant.Control}
                    text={base[PixelationSlot.ColorPicker].label ?? ""}
                    bounds={pickerLabel}
                    relativeTo={client}
                  />
                  {base[PixelationSlot.ColorPicker].render({
                    bounds: pickerCombo,
                    relativeTo: client,
                  })}
                  {prepassLabel &&
                    prepassCombo &&
                    ([PixelationSlot.Prepass, PixelationSlot.LineGuide] as const).map(
                      (slot, index) => {
                        if (!base[slot].visible) return null;
                        const half = Math.floor((prepassCombo.width - GAP) / 2);
                        const x = index === 0 ? 0 : half + GAP;
                        const w = index === 0 ? half : prepassCombo.width - half - GAP;
                        return (
                          <Fragment key={slot}>
                            <Text
                              variant={TextVariant.Control}
                              text={base[slot].label ?? ""}
                              bounds={{ ...prepassLabel, x: prepassLabel.x + x, width: w }}
                              relativeTo={client}
                            />
                            {base[slot].render({
                              bounds: { ...prepassCombo, x: prepassCombo.x + x, width: w },
                              relativeTo: client,
                            })}
                          </Fragment>
                        );
                      },
                    )}
                </>
              )}
              {limitRow && (
                <>
                  {base[PixelationSlot.LimitColors].render({
                    bounds: { ...limitRow, width: Math.round(limitRow.width * LIMIT_SHARE) },
                    relativeTo: client,
                  })}
                  {base[PixelationSlot.Colors].visible && (
                    <>
                      <Text
                        variant={TextVariant.Control}
                        text={base[PixelationSlot.Colors].label ?? ""}
                        bounds={{
                          ...limitRow,
                          x: limitRow.x + Math.round(limitRow.width * LIMIT_SHARE) + GAP,
                          width: Math.round(limitRow.width * COUNT_LABEL_SHARE),
                        }}
                        relativeTo={client}
                      />
                      {base[PixelationSlot.Colors].render({
                        bounds: {
                          ...limitRow,
                          x:
                            limitRow.x +
                            Math.round(limitRow.width * (LIMIT_SHARE + COUNT_LABEL_SHARE)) +
                            2 * GAP,
                          width:
                            limitRow.width -
                            Math.round(limitRow.width * (LIMIT_SHARE + COUNT_LABEL_SHARE)) -
                            2 * GAP,
                        },
                        relativeTo: client,
                      })}
                    </>
                  )}
                </>
              )}
              {ditherLabel && ditherCombo && base[PixelationSlot.Dither].visible && (
                <>
                  <Text
                    variant={TextVariant.Control}
                    text={base[PixelationSlot.Dither].label ?? ""}
                    bounds={ditherLabel}
                    relativeTo={client}
                  />
                  {base[PixelationSlot.Dither].render({
                    bounds: ditherCombo,
                    relativeTo: client,
                  })}
                </>
              )}
              {noiseRow && (
                <Checkbox
                  label={tUi("ui.remove.noise")}
                  checked={workflow.pixelationOptions.removeNoise}
                  disabled={workflow.busy}
                  onCheckedChange={(removeNoise) => workflow.setPixelationOptions({ removeNoise })}
                  bounds={noiseRow}
                  relativeTo={client}
                />
              )}
              <Checkbox
                label={tUi("import.dialog.remove.background")}
                checked={removeBg.enabled}
                onCheckedChange={(enabled) => {
                  setRemoveBg((prev) => ({ ...prev, enabled }));
                  if (!enabled) setPickingColor(false);
                }}
                bounds={removeBgRow}
                relativeTo={client}
              />
              {removeModeRow && (
                <>
                  <Checkbox
                    mode={CheckboxMode.Radio}
                    shape={CheckboxShape.Round}
                    label={tUi("import.dialog.remove.background.auto")}
                    checked={removeBg.mode === RemoveBackgroundMode.Auto}
                    onCheckedChange={() => {
                      setRemoveBg((prev) => ({ ...prev, mode: RemoveBackgroundMode.Auto }));
                      setPickingColor(false);
                    }}
                    bounds={{ ...removeModeRow, width: Math.floor(removeModeRow.width / 2) }}
                    relativeTo={client}
                  />
                  <Checkbox
                    mode={CheckboxMode.Radio}
                    shape={CheckboxShape.Round}
                    label={tUi("import.dialog.remove.background.manual")}
                    checked={removeBg.mode === RemoveBackgroundMode.Manual}
                    onCheckedChange={() =>
                      setRemoveBg((prev) => ({
                        ...prev,
                        mode: RemoveBackgroundMode.Manual,
                        keyColor: prev.keyColor,
                      }))
                    }
                    bounds={{
                      ...removeModeRow,
                      x: removeModeRow.x + Math.floor(removeModeRow.width / 2),
                      width: Math.ceil(removeModeRow.width / 2),
                    }}
                    relativeTo={client}
                  />
                </>
              )}
              {removeTolRow && (
                <>
                  <Text
                    variant={TextVariant.Control}
                    text={tUi("import.dialog.remove.background.tolerance")}
                    bounds={{
                      ...removeTolRow,
                      width: Math.round(removeTolRow.width * 0.4),
                    }}
                    relativeTo={client}
                  />
                  <Slider
                    aria-label={tUi("import.dialog.remove.background.tolerance")}
                    bounds={{
                      ...removeTolRow,
                      x: removeTolRow.x + Math.round(removeTolRow.width * 0.4) + GAP,
                      width: removeTolRow.width - Math.round(removeTolRow.width * 0.4) - GAP,
                    }}
                    relativeTo={client}
                    value={removeBg.tolerance}
                    min={0}
                    max={120}
                    label={
                      removeBg.mode === RemoveBackgroundMode.Auto
                        ? tUi("import.dialog.remove.background.auto.tol")
                        : String(removeBg.tolerance)
                    }
                    disabled={removeBg.mode === RemoveBackgroundMode.Auto}
                    onValueChange={(tolerance) => setRemoveBg((prev) => ({ ...prev, tolerance }))}
                  />
                </>
              )}
              {removePickRow && (
                <Button
                  text={
                    pickingColor
                      ? tUi("import.dialog.remove.background.picking")
                      : tUi("import.dialog.remove.background.pick")
                  }
                  font={FontRole.Compact}
                  part="button_normal"
                  hotPart="button_hot"
                  bounds={removePickRow}
                  relativeTo={client}
                  selected={pickingColor}
                  onClick={() => setPickingColor((on) => !on)}
                />
              )}
            </ScrollArea>
            <Checkbox
              label={tUi("import.dialog.remember")}
              checked={!aiRedraw && rememberChoice}
              disabled={aiRedraw}
              onCheckedChange={setRememberChoice}
              bounds={rememberRow}
              relativeTo={client}
            />
            <Button
              text={tUi("import.dialog.import")}
              {...defaultActionProps()}
              font={FontRole.Primary}
              part="button_normal"
              hotPart="button_hot"
              focusedPart="button_focused"
              pushedPart="button_selected"
              disabled={!canImport}
              bounds={{
                x: client.x + client.width - 2 * buttonWidth - BUTTON_GAP,
                y: footerY,
                width: buttonWidth,
                height: FOOTER_HEIGHT,
              }}
              relativeTo={client}
              onClick={confirm}
            />
            <Button
              text={tUi("ui.cancel")}
              font={FontRole.Primary}
              part="button_normal"
              hotPart="button_hot"
              focusedPart="button_focused"
              pushedPart="button_selected"
              bounds={{
                x: client.x + client.width - buttonWidth,
                y: footerY,
                width: buttonWidth,
                height: FOOTER_HEIGHT,
              }}
              relativeTo={client}
              onClick={workflow.discardEmptyImport}
            />
          </>
        );
      }}
    </EditorDialog>
  );
}
