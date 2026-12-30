import { Suspense, useCallback, useEffect, useRef, type ReactNode } from "react";

import { createCanvasCommandContext } from "$/components/canvas/create-canvas-command-context";
import { useSceneBounds } from "$/components/canvas/scene-bounds";
import { readActiveEditorCanvas } from "$/components/canvas/use-editor-canvas-geometry";
import { Alert } from "$/components/dialogs/alert";
import { useEffectActions } from "$/components/dialogs/effect-actions";
import { FormDialog } from "$/components/dialogs/form-dialog";
import {
  useEditorWorkflowBoundary,
  useEditorWorkflowHandlers,
} from "$/components/shared/editor-workflow-boundary";
import { lazyChunk } from "$/components/shared/lazy-chunk";
import { preloadableLazy, preloadWhenIdle } from "$/components/shared/preloadable-lazy";
import { EditorActionsContext } from "$/components/shell/editor-actions";
import { useAnimationActions } from "$/components/timeline/animation-actions";
import { useTimelineActions } from "$/components/timeline/timeline-actions";
import { tUi } from "$/i18n";
import { ClipboardRegion } from "$/managers/clipboard";
import { useEditorFields } from "$/managers/editor/editor-state-manager";
import { VideoImportStage } from "$/managers/files/video-import-state";
import { loadBundledPalettePresets } from "$/managers/palette/palette-actions-model";
import { useEditorPreferences } from "$/managers/preferences/use-editor-preferences";
import { formatEditorColor } from "$/managers/tools/color-control";
import {
  MIN_SEQUENCE_FRAME_DURATION_MS,
  MAX_SEQUENCE_FRAME_DURATION_MS,
} from "$/managers/workspace/file-import-plan";
import {
  useEditorWorkflows,
  type EditorWorkflowOptions,
} from "$/managers/workspace/use-editor-workflows";
import { MultiImageImportMode } from "$/managers/workspace/workflows/use-file-import-workflows";
import { Button, Text, TextVariant, TooltipProvider } from "@xprite/ui";
import { clientPoint } from "@xprite/ui/utils";

import styles from "$/components/shell/editor-workflows.module.css";

const newSpriteDialog = preloadableLazy(() =>
  import("$/components/dialogs/new-sprite-dialog").then((module) => module.NewSpriteDialog),
);
const NewSpriteDialog = newSpriteDialog.Component;
const PixelationDialog = lazyChunk(() =>
  Promise.all([import("$/components/dialogs/pixelation-dialog"), loadBundledPalettePresets()]).then(
    ([module]) => ({
      default: module.PixelationDialog,
    }),
  ),
);
const TilemapDialog = lazyChunk(() =>
  import("$/components/tools/tilemap-controls").then((module) => ({
    default: module.TilemapDialog,
  })),
);
const VideoImportDialog = lazyChunk(() =>
  import("$/components/dialogs/video-import").then((module) => ({
    default: module.VideoImportDialog,
  })),
);
const preferencesDialog = preloadableLazy(() =>
  import("$/components/dialogs/preferences-dialog").then((module) => module.PreferencesDialog),
);
const PreferencesDialog = preferencesDialog.Component;
const saveAsDialog = preloadableLazy(() =>
  import("$/components/dialogs/save-as").then((module) => module.SaveAsDialog),
);
const SaveAsDialog = saveAsDialog.Component;
// The default output panel loads with the window, so the first open is not an empty frame.
const exportDialog = preloadableLazy(() =>
  Promise.all([
    import("$/components/dialogs/export-dialog"),
    import("$/components/dialogs/export-dialog/exporters").then((module) =>
      module.preloadDefaultExporterPanel(),
    ),
  ]).then(([module]) => module.ExportDialog),
);
const ExportDialog = exportDialog.Component;
const shareProjectDialog = preloadableLazy(() =>
  import("$/components/dialogs/share-project").then((module) => module.ShareProjectDialog),
);
const ShareProjectDialog = shareProjectDialog.Component;

const ImportSpriteSheetDialog = lazyChunk(() =>
  import("$/components/dialogs/sprite-sheet-dialog").then((module) => ({
    default: module.ImportSpriteSheetDialog,
  })),
);
const ColorPicker = lazyChunk(() =>
  import("$/components/tools/color-picker").then((module) => ({ default: module.ColorPicker })),
);
const TextDialog = lazyChunk(() =>
  import("$/components/dialogs/text-dialog").then((module) => ({ default: module.TextDialog })),
);
const duplicateSpriteDialog = preloadableLazy(() =>
  import("$/components/dialogs/duplicate-sprite-dialog").then(
    (module) => module.DuplicateSpriteDialog,
  ),
);
const DuplicateSpriteDialog = duplicateSpriteDialog.Component;
const keyboardShortcutsDialog = preloadableLazy(() =>
  import("$/components/dialogs/keyboard-shortcuts").then(
    (module) => module.EditorKeyboardShortcutsDialog,
  ),
);
const KeyboardShortcutsDialog = keyboardShortcutsDialog.Component;
const EXPORTER_IDLE_PRELOAD_DELAY_MS = 3_000;
/** Dialogs whose first open fetched and parsed a large chunk on demand (UX audit M3). */
const IDLE_PRELOADED_DIALOGS = [
  newSpriteDialog.preload,
  exportDialog.preload,
  preferencesDialog.preload,
  keyboardShortcutsDialog.preload,
];
const aboutDialog = preloadableLazy(() =>
  import("$/components/dialogs/about").then((module) => module.AboutDialog),
);
const AboutDialog = aboutDialog.Component;
const supportDialog = preloadableLazy(() =>
  import("$/components/dialogs/support").then((module) => module.SupportDialog),
);
const SupportDialog = supportDialog.Component;
const feedbackDialog = preloadableLazy(() =>
  import("$/components/dialogs/feedback").then((module) => module.FeedbackDialog),
);
const FeedbackDialog = feedbackDialog.Component;

/** Preload File-menu dialogs and sharing helper when the File menu opens. */
export function preloadFileDialogs() {
  void newSpriteDialog.preload().catch(() => {});
  void saveAsDialog.preload().catch(() => {});
  void exportDialog.preload().catch(() => {});
  void shareProjectDialog.preload().catch(() => {});
  void import("$/managers/files/project-sharing").catch(() => {});
}

/** Preload Edit-menu settings/shortcut dialogs when the Edit menu opens. */
export function preloadEditDialogs() {
  void preferencesDialog.preload().catch(() => {});
  void keyboardShortcutsDialog.preload().catch(() => {});
}

/** Preload Sprite-menu dialogs when the Sprite menu opens. */
export function preloadSpriteDialogs() {
  void duplicateSpriteDialog.preload().catch(() => {});
}

/** Preload Help-menu dialogs when the Help menu opens. */
export function preloadHelpDialogs() {
  void aboutDialog.preload().catch(() => {});
  void supportDialog.preload().catch(() => {});
  void feedbackDialog.preload().catch(() => {});
}

type EditorWorkflowsProps = Omit<
  EditorWorkflowOptions,
  | "timelineActions"
  | "animationActions"
  | "effectActions"
  | "sceneBounds"
  | "getCommandContext"
  | "clearPointer"
> & { children: ReactNode };

function clipboardRegionAt(target: EventTarget | null): ClipboardRegion | null {
  if (!(target instanceof Element)) return null;
  if (target.closest("[data-tileset-panel]")) return ClipboardRegion.Tileset;
  if (target.closest('[data-ui-region="palette"]')) return ClipboardRegion.Palette;
  if (target.closest('[data-ui-region="timeline"]')) return ClipboardRegion.Timeline;
  if (target.matches("canvas[data-editor-canvas]")) return ClipboardRegion.Canvas;
  return null;
}

export function EditorWorkflows(props: EditorWorkflowsProps) {
  const { children, ...options } = props;
  const editorPreferences = useEditorPreferences();
  const timelineActions = useTimelineActions();
  const animationActions = useAnimationActions();
  const effectActions = useEffectActions();
  const sceneBounds = useSceneBounds();
  const workflowBoundary = useEditorWorkflowBoundary();
  const rootElement = workflowBoundary.root;
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const clearPointer = useCallback(() => {
    pointer.current = null;
  }, []);
  const getCommandContext = useCallback(() => {
    const canvas = readActiveEditorCanvas(rootElement.current);
    if (!canvas?.surface) return undefined;
    return createCanvasCommandContext(canvas.surface, canvas.rect, pointer.current);
  }, [rootElement]);
  const {
    workspaceSnapshot,
    appearanceMode,
    onAppearanceModeChange,
    persistAppearanceMode,
    appearanceTheme,
    onAppearanceThemeChange,
    persistAppearanceTheme,
    wheelDevice,
    setWheelDevice,
    detectedWheelDevice,
    editor,
    workflow,
    input,
    setClipboardRegion,
    newDialog,
    duplicateSpriteOpen,
    setDuplicateSpriteOpen,
    keyboardShortcutsOpen,
    setKeyboardShortcutsOpen,
    aboutOpen,
    setAboutOpen,
    supportOpen,
    setSupportOpen,
    supportOption,
    openSupportFromAbout,
    feedback,
    openHelpLink,
    newTilemapDialog,
    setNewTilemapDialog,
    preferencesOpen,
    setPreferencesOpen,
    resetPreferences,
    exitNotice,
    setExitNotice,
    dialog,
    setDialog,
    colorTarget,
    text,
    textSize,
    registry,
    exportContext,
    exportPanels,
    setModuleBusy,
    rememberExporterOptions,
    shareSource,
    setShareSource,
    closeExport,
    exportDestination,
    selectExportDestination,
    exportBusy,
    openSpriteSheetFile,
    sheetImport,
    setSheetImport,
    closingSaveBusy,
    deleteRecoveryIds,
    setDeleteRecoveryIds,
    deleteBrowserCopyItem,
    deleteBrowserCopyBusy,
    closeDeleteBrowserCopy,
    recoveryState,
    saveAsOpen,
    saveAsBusy,
    saveAsTarget,
    closeSaveAs,
    saveProjectAs,
    performExporter,
    performSheetImport,
    deleteRecovery,
    deleteBrowserCopy,
    state,
    busy,
    replacement,
    pending,
    newSize,
    suggestedNewSpriteBaseName,
    pixelationOptions,
    pixelationPreview,
    pixelationPreviewing,
    pixelationError,
    error,
    canSaveErrorAs,
    saveErrorAs,
    requestImport,
    videoImport,
    videoImportManager,
    sequenceImport,
    sequenceDuration,
    setSequenceDuration,
    cancelSequenceImport,
    confirmSequenceImport,
    multiImageImport,
    multiImageMode,
    setMultiImageMode,
    cancelMultiImageImport,
    confirmMultiImageImport,
    cancelFileImport,
    actions,
    handleCanvasPointerDown,
    handleNewSpriteOpenChange,
    updateNewSpriteSize,
    createNewSprite,
    duplicateCurrentSprite,
    cancelReplacement,
    saveReplacement,
    discardReplacement,
    discardEmptyImport,
    setPixelationOptions,
    setImportAlgorithm,
    setImportPreviewFrame,
    acceptOriginalImport,
    acceptPixelatedImport,
    updateRecoverySettings,
    getUndoOptions,
    updateUndoOptions,
    updateComposeGroups,
    updateSliceUseKeys,
    getGuideSlicePreferences,
    setGuideSlicePreferences,
    getEditorPreferences,
    setEditorPreferences,
    getCursorPreferences,
    setCursorPreferences,
    getCanvasDisplayPreferences,
    setCanvasDisplayPreferences,
    getCanvasDisplayDefaults,
    setCanvasDisplayDefaults,
    getGridBoundsPreferences,
    getGridBoundsDefaults,
    setGridBoundsPreferences,
    setGridBoundsDefaults,
    getFilePreferences,
    setFilePreferences,
    touchInputPreferences,
    updateTouchInputPreferences,
    validateText,
    acceptText,
    dismissError,
  } = useEditorWorkflows({
    ...options,
    timelineActions,
    animationActions,
    effectActions,
    sceneBounds,
    getCommandContext,
    clearPointer,
  });
  const { tab: activeEditorTab } = useEditorFields(["tab"]);
  useEffect(() => {
    if (activeEditorTab !== "document") return;
    const cancelDialogs = preloadWhenIdle(IDLE_PRELOADED_DIALOGS);
    let cancelExporters: (() => void) | undefined;
    const exporterTimer = window.setTimeout(() => {
      cancelExporters = preloadWhenIdle([() => registry.ensureLoaded()]);
    }, EXPORTER_IDLE_PRELOAD_DELAY_MS);
    return () => {
      cancelDialogs();
      window.clearTimeout(exporterTimer);
      cancelExporters?.();
    };
  }, [activeEditorTab, registry]);
  useEditorWorkflowHandlers({
    onFocusCapture: (event) => {
      const region = clipboardRegionAt(event.target);
      if (region) setClipboardRegion(region);
    },
    onPointerDownCapture: (event) => {
      const region = clipboardRegionAt(event.target);
      if (region) setClipboardRegion(region);
      if (
        event.target instanceof HTMLCanvasElement &&
        event.target.hasAttribute("data-editor-canvas")
      ) {
        handleCanvasPointerDown();
      }
    },
    onPointerMoveCapture: (event) => {
      pointer.current = { x: clientPoint(event).x, y: clientPoint(event).y };
    },
    onDragOver: (e) => {
      if (e.dataTransfer.types.includes("Files")) e.preventDefault();
    },
    onDrop: (e) => {
      e.preventDefault();
      if (
        aboutOpen ||
        supportOpen ||
        dialog ||
        preferencesOpen ||
        saveAsOpen ||
        deleteBrowserCopyItem ||
        newDialog ||
        sequenceImport ||
        multiImageImport ||
        videoImport.stage !== VideoImportStage.Idle ||
        pending ||
        replacement ||
        error ||
        exitNotice
      )
        return;
      requestImport(Array.from(e.dataTransfer.files));
    },
  });
  return (
    <TooltipProvider delay={editorPreferences.tooltipDelay}>
      <EditorActionsContext.Provider value={actions}>
        <input
          ref={input}
          hidden
          type="file"
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            requestImport(files);
          }}
        />
        {children}
        {videoImport.stage !== VideoImportStage.Idle && videoImportManager.active && (
          <Suspense fallback={null}>
            <VideoImportDialog manager={videoImportManager.active} onCancel={cancelFileImport} />
          </Suspense>
        )}
        <FormDialog
          open={!!sequenceImport}
          onOpenChange={(open) => {
            if (!open) cancelSequenceImport();
          }}
          title={tUi("ui.import.png.sequence.title")}
          message={tUi("ui.import.png.sequence.message", {
            sequences:
              sequenceImport?.groups
                .map((group) => `${group.name} (${group.sources.length})`)
                .join(", ") ?? "",
          })}
          fields={[
            {
              type: "number",
              key: "duration",
              label: tUi("ui.import.png.sequence.duration"),
              value: sequenceDuration,
              min: MIN_SEQUENCE_FRAME_DURATION_MS,
              max: MAX_SEQUENCE_FRAME_DURATION_MS,
              onChange: setSequenceDuration,
            },
          ]}
          actions={[
            { label: tUi("ui.cancel"), onClick: cancelSequenceImport },
            {
              label: tUi("ui.import.files.separately"),
              onClick: () => confirmSequenceImport(false),
            },
            {
              label: tUi("ui.import.png.sequence.as.animation"),
              onClick: () => confirmSequenceImport(true),
            },
          ]}
        />
        <FormDialog
          open={!!multiImageImport}
          onOpenChange={(open) => {
            if (!open) cancelMultiImageImport();
          }}
          title={tUi("ui.import.images.layers.title")}
          message={tUi("ui.import.images.multi.message", {
            value1: multiImageImport?.imageSources.length ?? 0,
            value2: multiImageImport?.imageSources.map((source) => source.name).join(", ") ?? "",
          })}
          fields={[
            {
              type: "select",
              key: "mode",
              label: tUi("ui.import.images.mode"),
              value: multiImageMode,
              onChange: (value) => setMultiImageMode(value as MultiImageImportMode),
              options: [
                {
                  value: MultiImageImportMode.Frames,
                  label: tUi("ui.import.images.as.frames"),
                },
                ...(multiImageImport?.canImportAsLayers
                  ? [
                      {
                        value: MultiImageImportMode.Layers,
                        label: tUi("ui.import.images.as.layers"),
                      },
                    ]
                  : []),
                {
                  value: MultiImageImportMode.Separate,
                  label: tUi("ui.import.files.separately"),
                },
              ],
            },
            ...(multiImageMode === MultiImageImportMode.Frames
              ? [
                  {
                    type: "number" as const,
                    key: "duration",
                    label: tUi("ui.import.png.sequence.duration"),
                    value: sequenceDuration,
                    min: MIN_SEQUENCE_FRAME_DURATION_MS,
                    max: MAX_SEQUENCE_FRAME_DURATION_MS,
                    onChange: setSequenceDuration,
                  },
                ]
              : []),
          ]}
          actions={[
            { label: tUi("ui.cancel"), onClick: cancelMultiImageImport },
            {
              label: tUi("ui.open"),
              onClick: () => confirmMultiImageImport(),
            },
          ]}
        />
        {newTilemapDialog && (
          <Suspense fallback={null}>
            <TilemapDialog convert={false} onClose={() => setNewTilemapDialog(false)} />
          </Suspense>
        )}
        <Alert
          open={!!deleteRecoveryIds}
          onOpenChange={(open) => {
            if (!open) setDeleteRecoveryIds(null);
          }}
          title="Warning"
          messageLines={[
            tUi("ui.do.you.really.want.to.delete.the.selected.backup.s", {
              value1: deleteRecoveryIds?.length ?? 0,
            }),
          ]}
          actions={[
            {
              label: "Yes",
              onClick: () => {
                void deleteRecovery();
              },
            },
            { label: "No", onClick: () => setDeleteRecoveryIds(null) },
          ]}
        />
        <Alert
          open={!!deleteBrowserCopyItem}
          onOpenChange={(open) => {
            if (!open) closeDeleteBrowserCopy();
          }}
          title={tUi("ui.home.delete.browser.copy")}
          messageLines={[
            tUi("ui.home.delete.browser.copy.confirm", { name: deleteBrowserCopyItem?.name ?? "" }),
            tUi("ui.home.delete.browser.copy.scope"),
            tUi("ui.home.delete.browser.copy.original.file.unchanged"),
          ]}
          defaultActionIndex={1}
          actions={[
            {
              label: tUi("ui.delete"),
              disabled: deleteBrowserCopyBusy,
              onClick: () => {
                void deleteBrowserCopy();
              },
            },
            {
              label: tUi("ui.cancel"),
              disabled: deleteBrowserCopyBusy,
              onClick: closeDeleteBrowserCopy,
            },
          ]}
        />
        {sheetImport && (
          <Suspense fallback={null}>
            <ImportSpriteSheetDialog
              image={sheetImport.image}
              onClose={() => setSheetImport(null)}
              onImport={performSheetImport}
              onSelectFile={() => {
                setSheetImport(null);
                openSpriteSheetFile();
              }}
            />
          </Suspense>
        )}
        {shareSource && (
          <Suspense fallback={null}>
            <ShareProjectDialog source={shareSource} onClose={() => setShareSource(null)} />
          </Suspense>
        )}
        {exportContext && (
          <Suspense fallback={null}>
            <ExportDialog
              registry={registry}
              context={exportContext}
              panels={exportPanels}
              destination={exportDestination}
              onDestinationChange={selectExportDestination}
              onModuleBusyChange={setModuleBusy}
              onExported={rememberExporterOptions}
              execute={performExporter}
              filePreferences={getFilePreferences()}
              busy={exportBusy}
              onClose={closeExport}
            />
          </Suspense>
        )}
        {newDialog && (
          <Suspense fallback={null}>
            <NewSpriteDialog
              open={newDialog && workflow.prompt === null}
              onOpenChange={(open) => {
                handleNewSpriteOpenChange(open);
              }}
              suggestedBaseName={suggestedNewSpriteBaseName}
              width={newSize.width}
              height={newSize.height}
              onWidthChange={(width) => updateNewSpriteSize({ width })}
              onHeightChange={(height) => updateNewSpriteSize({ height })}
              onAccept={createNewSprite}
              onHelp={() =>
                window.open(
                  "https://www.aseprite.org/docs/new-sprite/",
                  "_blank",
                  "noopener,noreferrer",
                )
              }
            />
          </Suspense>
        )}
        {duplicateSpriteOpen && state.document && (
          <Suspense fallback={null}>
            <DuplicateSpriteDialog
              open={duplicateSpriteOpen}
              sourceName={state.document.name}
              suggestedName={tUi("ui.copy.of", { value1: state.document.name })}
              onClose={() => setDuplicateSpriteOpen(false)}
              onDuplicate={duplicateCurrentSprite}
            />
          </Suspense>
        )}
        {aboutOpen && (
          <Suspense fallback={null}>
            <AboutDialog
              open={aboutOpen}
              onOpenChange={setAboutOpen}
              onOpenLink={openHelpLink}
              onSupport={openSupportFromAbout}
            />
          </Suspense>
        )}
        {supportOpen && (
          <Suspense fallback={null}>
            <SupportDialog
              open={supportOpen}
              onOpenChange={setSupportOpen}
              onOption={supportOption}
            />
          </Suspense>
        )}
        {feedback.open && (
          <Suspense fallback={null}>
            <FeedbackDialog manager={feedback} />
          </Suspense>
        )}
        {keyboardShortcutsOpen && (
          <Suspense fallback={null}>
            <KeyboardShortcutsDialog
              open={keyboardShortcutsOpen}
              onOpenChange={setKeyboardShortcutsOpen}
            />
          </Suspense>
        )}
        <Alert
          open={!!replacement && !error}
          onOpenChange={(open) => {
            if (!open) {
              cancelReplacement();
            }
          }}
          title="Warning"
          messageLines={[
            "Saving changes to the sprite",
            tUi("ui.before", {
              value1: state.document?.name ?? "Untitled",
              value2: replacement?.kind === "exit" ? tUi("ui.quitting") : tUi("ui.closing"),
            }),
          ]}
          actions={[
            {
              label: "Save",
              mnemonicIndex: 0,
              disabled: workflow.saving || closingSaveBusy,
              onClick: () => {
                saveReplacement();
              },
            },
            {
              label: "Don't Save",
              mnemonicIndex: 2,
              disabled:
                workflow.saving ||
                closingSaveBusy ||
                recoveryState.documents[workspaceSnapshot.activeId]?.status === "saving",
              onClick: () => {
                discardReplacement();
              },
            },
            {
              label: "Cancel",
              mnemonicIndex: 0,
              onClick: () => {
                cancelReplacement();
              },
            },
          ]}
        />
        {!!pending && !error && (
          <Suspense fallback={null}>
            <PixelationDialog
              workflow={{
                pending,
                importBatch: workspaceSnapshot.importBatch,
                pixelationOptions,
                pixelationPreview,
                pixelationPreviewing,
                pixelationError,
                setPixelationOptions,
                setImportAlgorithm,
                setImportPreviewFrame,
                setFilePreferences,
                getFilePreferences,
                busy,
                discardEmptyImport,
                acceptOriginalImport,
                acceptPixelatedImport,
              }}
            />
          </Suspense>
        )}
        {saveAsOpen && (
          <Suspense fallback={null}>
            <SaveAsDialog
              open={saveAsOpen}
              documentName={state.document?.name ?? "xprite.ase"}
              defaultFormat={getFilePreferences().saveDefaultExtension as "aseprite" | "png"}
              saveTarget={saveAsTarget}
              busy={saveAsBusy}
              onOpenChange={(open) => {
                if (!open) closeSaveAs();
              }}
              onSave={saveProjectAs}
            />
          </Suspense>
        )}
        {preferencesOpen && (
          <Suspense fallback={null}>
            <PreferencesDialog
              open={preferencesOpen && workflow.prompt === null}
              onOpenChange={setPreferencesOpen}
              onReset={resetPreferences}
              appearanceMode={appearanceMode}
              onAppearanceModeChange={onAppearanceModeChange}
              appearanceTheme={appearanceTheme}
              onAppearanceThemeChange={onAppearanceThemeChange}
              onApply={() => {
                persistAppearanceMode(appearanceMode);
                persistAppearanceTheme(appearanceTheme);
              }}
              onAccept={() => {
                persistAppearanceMode(appearanceMode);
                persistAppearanceTheme(appearanceTheme);
              }}
              recoverySettings={recoveryState.settings}
              onRecoverySettingsChange={(settings) => {
                updateRecoverySettings(settings);
              }}
              undoOptions={getUndoOptions()}
              onUndoOptionsChange={updateUndoOptions}
              composeGroups={!!state.settings.composeGroups}
              onComposeGroupsChange={updateComposeGroups}
              sliceUseKeys={!!state.settings.sliceUseKeys}
              onSliceUseKeysChange={updateSliceUseKeys}
              guideSlicePreferences={getGuideSlicePreferences()}
              onGuideSlicePreferencesChange={setGuideSlicePreferences}
              editorPreferences={getEditorPreferences()}
              onEditorPreferencesChange={setEditorPreferences}
              cursorPreferences={getCursorPreferences()}
              onCursorPreferencesChange={setCursorPreferences}
              canvasDisplayPreferences={getCanvasDisplayPreferences()}
              onCanvasDisplayPreferencesChange={setCanvasDisplayPreferences}
              canvasDisplayDefaults={getCanvasDisplayDefaults()}
              onCanvasDisplayDefaultsChange={setCanvasDisplayDefaults}
              gridBoundsPreferences={getGridBoundsPreferences()}
              gridBoundsDefaults={getGridBoundsDefaults()}
              onGridBoundsPreferencesChange={setGridBoundsPreferences}
              onGridBoundsDefaultsChange={setGridBoundsDefaults}
              hasActiveDocument={Boolean(state.document)}
              filePreferences={getFilePreferences()}
              onFilePreferencesChange={setFilePreferences}
              selectionPreferences={editor.selectionPreferences}
              onSelectionPreferencesChange={editor.setSelectionPreferences}
              timelineInteractionPreferences={editor.timelineInteractionPreferences}
              onTimelineInteractionPreferencesChange={editor.setTimelineInteractionPreferences}
              defaultTimelineFirstFrame={editor.timelinePanelDefaults.firstFrame}
              onDefaultTimelineFirstFrameChange={editor.setDefaultTimelineFirstFrame}
              canClearRecentFiles={actions.canClearRecentFiles}
              onClearRecentFiles={actions.clearRecentFiles}
              agentPreviewStatus={actions.agentPreviewStatus}
              onConnectAgentPreviewDirectory={actions.connectAgentPreviewDirectory}
              onDisconnectAgentPreviewDirectory={actions.disconnectAgentPreviewDirectory}
              touchInputPreferences={touchInputPreferences}
              onTouchInputPreferencesChange={updateTouchInputPreferences}
              wheelDevice={wheelDevice}
              onWheelDeviceChange={setWheelDevice}
              detectedWheelDevice={detectedWheelDevice}
              onHelp={() =>
                window.open(
                  "https://www.aseprite.org/docs/preferences/",
                  "_blank",
                  "noopener,noreferrer",
                )
              }
              onLanguageHelp={() =>
                window.open("https://www.aseprite.org/languages/", "_blank", "noopener,noreferrer")
              }
            />
          </Suspense>
        )}
        {dialog === "text" && (
          <Suspense fallback={null}>
            <TextDialog
              open={dialog === "text" && workflow.prompt === null}
              onOpenChange={(open) => {
                if (!open) setDialog(null);
              }}
              text={text}
              fontSize={textSize}
              fontName={state.settings.textFontFamily}
              bold={state.settings.textBold}
              italic={state.settings.textItalic}
              antialias={state.settings.textAntialias}
              color={formatEditorColor(state.settings.foreground)}
              disabled={!state.settings.font}
              validateText={validateText}
              onAccept={acceptText}
            />
          </Suspense>
        )}
        {dialog === "color" && (
          <Suspense fallback={null}>
            <ColorPicker
              key={colorTarget}
              anchor={{
                x: 4,
                y: (colorTarget === "foreground" ? 952 : 990) + sceneBounds.height - 1050,
                width: 148,
                height: 30,
              }}
              open={dialog === "color" && workflow.prompt === null}
              onOpenChange={(open) => {
                if (!open) setDialog(null);
              }}
              title={colorTarget === "foreground" ? "Foreground Color" : "Background Color"}
              showCloseButton
              value={formatEditorColor(state.settings[colorTarget])}
              onValueChange={(value) =>
                colorTarget === "foreground"
                  ? editor.setForeground(value)
                  : editor.setBackground(value)
              }
              onScreenColorChange={(value) => editor.setSampledColor(colorTarget, value)}
            />
          </Suspense>
        )}
        <FormDialog
          open={!!error}
          onOpenChange={(open) => {
            if (!open) {
              dismissError();
            }
          }}
          title="Image Editor"
          message={error}
          fields={[]}
          actions={[
            ...(canSaveErrorAs ? [{ label: "Save As...", onClick: saveErrorAs }] : []),
            {
              label: "OK",
              onClick: () => {
                dismissError();
              },
            },
          ]}
        />
        <FormDialog
          open={exitNotice}
          onOpenChange={setExitNotice}
          title="Exit"
          fields={[]}
          message="Your document is closed. This browser cannot close a user-opened tab; use the browser tab's close control to exit."
          actions={[{ label: "OK", onClick: () => setExitNotice(false) }]}
        />
        {(busy || workspaceSnapshot.importBatch) &&
          !(pending && !error) &&
          videoImport.stage === VideoImportStage.Idle && (
            <div className={styles.busy}>
              <span role="status">
                <Text variant={TextVariant.Inline} scale={2}>
                  {workspaceSnapshot.importBatch
                    ? tUi("ui.import.batch.progress", workspaceSnapshot.importBatch)
                    : tUi("ui.reading.image")}
                </Text>
              </span>
              {workspaceSnapshot.importBatch && (
                <Button onClick={cancelFileImport}>{tUi("ui.import.batch.cancel")}</Button>
              )}
            </div>
          )}
      </EditorActionsContext.Provider>
    </TooltipProvider>
  );
}
