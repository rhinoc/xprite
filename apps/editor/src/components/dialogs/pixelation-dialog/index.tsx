import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { useSceneBounds } from "$/components/canvas/scene-bounds";
import { EditorDialog } from "$/components/dialogs/overlay";
import { ImportAdvanced } from "$/components/dialogs/pixelation-dialog/import-advanced";
import { ImportCompare } from "$/components/dialogs/pixelation-dialog/import-compare";
import {
  ImportMode,
  type PixelationDialogMode,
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
  OPTION_GRID_HEIGHT,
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
  buildStrategyTransition,
  effectivePixelationSize,
  isGridDetectionMissing,
  PixelationSlot,
  PixelationStrategy,
  pixelationLabelKey,
  resolveConvertStrategy,
  strategyCapabilities,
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
> & {
  importBatch?: { index: number; total: number; name: string } | null;
};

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
const DEFAULT_CONVERT_COLORS = 18;

export function PixelationDialog({ workflow }: { workflow: Workflow }) {
  useUiLanguage();
  const pending = workflow.pending;
  const sceneBounds = useSceneBounds();
  const [action, setAction] = useState<PixelationDialogMode | null>(null);
  const [rememberChoice, setRememberChoice] = useState(false);
  const [applyToRemaining, setApplyToRemaining] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [removeBg, setRemoveBg] = useState<RemoveBackgroundSettings>(DEFAULT_REMOVE_BACKGROUND);
  const [pickingColor, setPickingColor] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const parameterViewport = useRef<HTMLDivElement>(null);
  const limitColorsCustomizedRef = useRef(false);
  const parameterSize = useElementSize(parameterViewport);
  const importBatch = workflow.importBatch ?? null;
  const remainingBatchCount =
    importBatch && importBatch.total > 1 ? Math.max(0, importBatch.total - importBatch.index) : 0;
  useEffect(() => {
    if (!remainingBatchCount) setApplyToRemaining(false);
  }, [remainingBatchCount]);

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

  const chosen: PixelationDialogMode = action ?? workflow.getFilePreferences().importLastAction;
  const isFix = chosen === "fix-pixel-art";
  const isPixelate = chosen === "pixelate";
  const aiRedraw = chosen === "ai-redraw";
  const pixelate = isFix || isPixelate;
  const effectiveSize = effectivePixelationSize(workflow.pixelationOptions, pending?.grid);
  const aiPostprocess = useMemo(
    () => ({
      reduceColors: workflow.pixelationOptions.reduceColors,
      maxColors: workflow.pixelationOptions.maxColors,
      paletteColorMode: workflow.pixelationOptions.paletteColorMode,
      palette: workflow.pixelationOptions.palette,
      dither: workflow.pixelationOptions.dither,
      removeNoise: workflow.pixelationOptions.removeNoise,
    }),
    [
      workflow.pixelationOptions.reduceColors,
      workflow.pixelationOptions.maxColors,
      workflow.pixelationOptions.paletteColorMode,
      workflow.pixelationOptions.palette,
      workflow.pixelationOptions.dither,
      workflow.pixelationOptions.removeNoise,
    ],
  );
  const ai = useAiPixelationSession({
    active: !!pending && aiRedraw,
    source: pending?.pixels ?? null,
    targetWidth: effectiveSize.width,
    targetHeight: effectiveSize.height,
    postprocessSettings: aiPostprocess,
  });

  const base = usePixelationBase({
    settings: workflow.pixelationOptions,
    algorithm: pending?.algorithm ?? PixelationAlgorithm.Auto,
    grid: pending?.grid ?? undefined,
    sourceSize: pending?.pixels ?? { width: 1, height: 1 },
    busy: workflow.busy,
    aiMode: aiRedraw,
    hidden: HIDDEN_SLOTS,
    translate: (text, values) => tUiSource(pixelationLabelKey(text), values),
    onChange: (patch) => {
      if (
        patch.reduceColors !== undefined ||
        patch.maxColors !== undefined ||
        patch.palette !== undefined ||
        patch.paletteColorMode !== undefined ||
        patch.dither !== undefined
      ) {
        limitColorsCustomizedRef.current = true;
      }
      workflow.setPixelationOptions(patch);
    },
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
  const hasMultiFrame = pending.frameCount > 1;
  const allowAi = ai.available && !hasMultiFrame;
  const showAdvanced = advanced && pixelate;
  const showApplyToRemaining = remainingBatchCount > 0 && !aiRedraw;
  // Silent import only applies to unmodified single-file originals; batch imports offer apply-to-remaining instead.
  const showRemember = !showApplyToRemaining && !pixelate && !aiRedraw && !removeBg.enabled;
  const showFooterCheckbox = showApplyToRemaining || showRemember;
  const selectedAlgorithm = pending.algorithm;
  const colorPicker = workflow.pixelationOptions.colorPicker;
  const canImport =
    !workflow.busy &&
    (!pixelate || (!workflow.pixelationPreviewing && !!workflow.pixelationPreview)) &&
    (!aiRedraw || (!ai.loading && !!ai.preview));

  /** Every confirmed pick becomes the default next time; the checkbox only turns the question off for Keep as is. */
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
        ...(showRemember && rememberChoice ? { importAsk: false } : {}),
      });
    }
    const transform: Parameters<Workflow["acceptOriginalImport"]>[0] = removeBg.enabled
      ? (pixels) =>
          pixels === removeBgSource && processedPreview
            ? processedPreview
            : removeBackground(pixels, removeBgOptions)
      : undefined;
    if (aiRedraw && ai.preview) {
      const aiResult = removeBg.enabled && processedPreview ? processedPreview : ai.preview;
      workflow.acceptOriginalImport(() => aiResult);
      return;
    }
    const commitOptions =
      showApplyToRemaining && applyToRemaining ? { applyToRemaining: true } : undefined;
    if (pixelate) workflow.acceptPixelatedImport(transform, commitOptions);
    else workflow.acceptOriginalImport(transform, commitOptions);
  };

  const convertStrategy = resolveConvertStrategy(workflow.pixelationOptions);
  const caps = strategyCapabilities(isFix ? PixelationStrategy.GridRecovery : convertStrategy);
  const showGridSource = showAdvanced && isFix && base[PixelationSlot.GridSource].visible;
  const showLineGuide =
    showAdvanced && caps.showLineGuide && base[PixelationSlot.LineGuide].visible;
  const showKuwahara = showAdvanced && caps.showKuwahara;
  const showOutlineStrength = showAdvanced && caps.showOutlineStrength;
  const showDither = (showAdvanced || aiRedraw) && workflow.pixelationOptions.reduceColors;
  const noGridError =
    isFix &&
    workflow.pixelationError ===
      "No consistent pixel grid was detected. Turn off Automatic grid and choose cell sizes.";
  const pixelateMessage = noGridError
    ? tUi("import.dialog.no.grid.detected")
    : workflow.pixelationError
      ? tUiSource(workflow.pixelationError)
      : isFix &&
          isGridDetectionMissing(pending.grid, selectedAlgorithm) &&
          !workflow.pixelationPreviewing
        ? tUi("import.dialog.no.grid.detected")
        : null;
  const message = aiRedraw ? ai.error : pixelate ? pixelateMessage : null;
  const aiStatus = (() => {
    if (!aiRedraw || !ai.progress) return undefined;
    if (ai.progress.stage === "downloading") {
      const loadedMb = (ai.progress.loadedBytes / (1024 * 1024)).toFixed(1);
      const totalMb = (ai.progress.totalBytes / (1024 * 1024)).toFixed(1);
      return `${tUi("import.dialog.ai.downloading")} (${loadedMb} / ${totalMb} MB)…`;
    }
    if (ai.progress.stage === "initializing") return tUi("import.dialog.ai.initializing");
    if (ai.progress.stage === "running" && ai.progress.totalSteps) {
      return `${tUi("import.dialog.ai.running")} (${ai.progress.step ?? 0}/${ai.progress.totalSteps})…`;
    }
    return undefined;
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
  const optionHeight = allowAi ? OPTION_GRID_HEIGHT : OPTION_HEIGHT;
  const dialogHeight = computePixelationDialogHeight({
    availableHeight,
    hasMultiFrame,
    showRemember: showFooterCheckbox,
    hasMessage: !!message,
    hasFourModes: allowAi,
    showPixelateControls: pixelate,
    showAiControls: aiRedraw,
    showAdvanced,
    isGrid: caps.isGrid,
    showGridSource,
    showLineGuide,
    showKuwahara,
    showOutlineStrength,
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
  const dialogTitle =
    importBatch && importBatch.total > 1
      ? tUi("import.dialog.title.batch", {
          index: importBatch.index,
          total: importBatch.total,
        })
      : tUi("import.dialog.title");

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
      title={dialogTitle}
      bounds={bounds}
      onOpenChange={(open) => {
        if (!open) workflow.discardEmptyImport();
      }}
    >
      {({ clientBounds: client }) => {
        const previewHeight = computePixelationPreviewHeight(client.height, {
          showAdvanced: showAdvanced || aiRedraw,
          hasMultiFrame,
          showRemember: showFooterCheckbox,
        });
        const frameStepperSpace = hasMultiFrame ? FRAME_STEPPER_HEIGHT + GAP : 0;
        const footerSpace = showFooterCheckbox ? FOOTER_STACK_HEIGHT : FOOTER_HEIGHT;
        const parameterTop = previewHeight + frameStepperSpace + GAP;
        const parameterHeight = Math.max(0, client.height - parameterTop - footerSpace - GAP);
        const width = parameterSize.width || Math.max(0, client.width - VERTICAL_SCROLLBAR_TRACK);
        let y = 0;
        const at = (height: number, extra = 0) => {
          const top = y;
          y += height + extra;
          return { x: client.x, y: client.y + top, width, height };
        };
        const sectionBounds = at(SECTION_HEIGHT, SECTION_GAP);
        const optionY = y;
        y += optionHeight + GAP;
        const hintBounds = message ? at(HINT_HEIGHT, GAP) : null;
        const primaryLabel = pixelate ? at(FIELD_LABEL_HEIGHT) : null;
        const primaryCombo = pixelate ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const sizeLabel = pixelate || aiRedraw ? at(FIELD_LABEL_HEIGHT) : null;
        const sizeRow = pixelate || aiRedraw ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const aiOutlineLabel = aiRedraw ? at(FIELD_LABEL_HEIGHT) : null;
        const aiOutlineRow = aiRedraw ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const advancedRow = aiRedraw ? null : at(ROW_HEIGHT, GAP);
        const gridSourceLabel = showGridSource ? at(FIELD_LABEL_HEIGHT) : null;
        const gridSourceCombo = showGridSource ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const pickerLabel = showAdvanced && isFix ? at(FIELD_LABEL_HEIGHT) : null;
        const pickerCombo = showAdvanced && isFix ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const lineGuideLabel = showLineGuide ? at(FIELD_LABEL_HEIGHT) : null;
        const lineGuideCombo = showLineGuide ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const kuwaharaRow = showKuwahara ? at(ROW_HEIGHT, GAP) : null;
        const outlineRow = showOutlineStrength ? at(ROW_HEIGHT, GAP) : null;
        const limitRow = showAdvanced || aiRedraw ? at(ROW_HEIGHT, GAP) : null;
        const ditherLabel = showDither ? at(FIELD_LABEL_HEIGHT) : null;
        const ditherCombo = showDither ? at(FIELD_ROW_HEIGHT, GAP) : null;
        const noiseRow = showAdvanced || aiRedraw ? at(ROW_HEIGHT, GAP) : null;
        const removeBgRow = at(ROW_HEIGHT, GAP);
        const removeModeRow = removeBg.enabled ? at(ROW_HEIGHT, GAP) : null;
        const removeTolRow = removeBg.enabled ? at(ROW_HEIGHT, GAP) : null;
        const removePickRow =
          removeBg.enabled && removeBg.mode === RemoveBackgroundMode.Manual
            ? at(ROW_HEIGHT, GAP)
            : null;
        const parameterContentHeight = y;
        const footerCheckboxRow = showFooterCheckbox
          ? {
              x: client.x,
              y: client.y + client.height - FOOTER_STACK_HEIGHT,
              width: client.width,
              height: ROW_HEIGHT,
            }
          : null;
        const footerY = client.y + client.height - FOOTER_HEIGHT;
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
                  preparing: aiStatus ?? tUi("import.dialog.preparing"),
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
                showFixPixelArt
                allowAi={allowAi}
                disabled={workflow.busy}
                bounds={{ x: client.x, y: client.y + optionY, width, height: optionHeight }}
                relativeTo={client}
                onChange={(value) => {
                  setAction(value);
                  if (value === "import-as-is") {
                    setAdvanced(false);
                    return;
                  }
                  setRememberChoice(false);
                  if (value === "ai-redraw") {
                    setAdvanced(false);
                    return;
                  }
                  const targetStrategy =
                    value === "fix-pixel-art" ? PixelationStrategy.GridRecovery : convertStrategy;
                  const transition = buildStrategyTransition(
                    targetStrategy,
                    workflow.pixelationOptions,
                    pending.grid,
                    isFix,
                  );
                  const modeColorDefaults = limitColorsCustomizedRef.current
                    ? {}
                    : value === "fix-pixel-art"
                      ? { reduceColors: false }
                      : { reduceColors: true, maxColors: DEFAULT_CONVERT_COLORS };
                  workflow.setPixelationOptions({
                    ...transition.settings,
                    ...modeColorDefaults,
                  });
                  if (transition.algorithm) {
                    const outputSize = pending.grid?.reliable
                      ? { width: pending.grid.width, height: pending.grid.height }
                      : {
                          width: workflow.pixelationOptions.targetWidth,
                          height: workflow.pixelationOptions.targetHeight,
                        };
                    void workflow.setImportAlgorithm(
                      transition.algorithm,
                      transition.algorithm === PixelationAlgorithm.CustomSize
                        ? outputSize
                        : undefined,
                    );
                  }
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
              {primaryLabel && primaryCombo && (
                <>
                  <Text
                    variant={TextVariant.Control}
                    text={
                      base[isFix ? PixelationSlot.Algorithm : PixelationSlot.Strategy].label ?? ""
                    }
                    bounds={primaryLabel}
                    relativeTo={client}
                  />
                  {base[isFix ? PixelationSlot.Algorithm : PixelationSlot.Strategy].render({
                    bounds: primaryCombo,
                    relativeTo: client,
                  })}
                </>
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
              {pickerLabel && pickerCombo && (
                <>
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
                </>
              )}
              {lineGuideLabel && lineGuideCombo && (
                <>
                  <Text
                    variant={TextVariant.Control}
                    text={base[PixelationSlot.LineGuide].label ?? ""}
                    bounds={lineGuideLabel}
                    relativeTo={client}
                  />
                  {base[PixelationSlot.LineGuide].render({
                    bounds: lineGuideCombo,
                    relativeTo: client,
                  })}
                </>
              )}
              {kuwaharaRow &&
                base[PixelationSlot.Kuwahara].render({
                  bounds: kuwaharaRow,
                  relativeTo: client,
                })}
              {outlineRow && (
                <>
                  <Text
                    variant={TextVariant.Control}
                    text={tUi("ui.outline.protection")}
                    bounds={{
                      ...outlineRow,
                      width: Math.round(outlineRow.width * 0.4),
                    }}
                    relativeTo={client}
                  />
                  <Slider
                    aria-label={tUi("ui.outline.protection")}
                    bounds={{
                      ...outlineRow,
                      x: outlineRow.x + Math.round(outlineRow.width * 0.4) + GAP,
                      width: outlineRow.width - Math.round(outlineRow.width * 0.4) - GAP,
                    }}
                    relativeTo={client}
                    value={workflow.pixelationOptions.outlineStrength}
                    min={0}
                    max={100}
                    disabled={workflow.busy}
                    label={`${workflow.pixelationOptions.outlineStrength}`}
                    onValueChange={(outlineStrength) =>
                      workflow.setPixelationOptions({
                        outlineStrength: Math.round(outlineStrength),
                      })
                    }
                  />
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
                  if (enabled) setRememberChoice(false);
                  else setPickingColor(false);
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
            {footerCheckboxRow && (
              <Checkbox
                label={
                  showApplyToRemaining
                    ? tUi("import.dialog.apply.remaining", { count: remainingBatchCount })
                    : tUi("import.dialog.remember")
                }
                checked={showApplyToRemaining ? applyToRemaining : rememberChoice}
                onCheckedChange={showApplyToRemaining ? setApplyToRemaining : setRememberChoice}
                bounds={footerCheckboxRow}
                relativeTo={client}
              />
            )}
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
