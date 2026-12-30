import { Suspense, useEffect, useState } from "react";

import {
  DocumentFeatureActionsProvider,
  DocumentFeatureDialogs,
} from "$/components/dialogs/document-feature-dialogs";
import { EffectActionsProvider, EffectDialogsHost } from "$/components/dialogs/effect-actions";
import { GridActionsProvider, GridSettingsHost } from "$/components/dialogs/grid-settings";
import {
  NormalMapActionsProvider,
  NormalMapDialogsHost,
} from "$/components/normal-maps/normal-map-actions";
import { PhaseActionsProvider, PhaseDialogsHost } from "$/components/phase/phase-actions";
import { useEditorLayout } from "$/components/shared/editor-layout-context";
import { lazyChunk } from "$/components/shared/lazy-chunk";
import { preloadableLazy } from "$/components/shared/preloadable-lazy";
import { DocumentLoadingState } from "$/components/shell/document-loading-state";
import { useEditorActions } from "$/components/shell/editor-actions";
import { EditorMenubar } from "$/components/shell/editor-menubar";
import type { WorkspaceTabDropPreview } from "$/components/shell/editor-view/document-stage";
import { EditorWorkflows } from "$/components/shell/editor-workflows";
import {
  AnimationActionsProvider,
  AnimationDialogsHost,
} from "$/components/timeline/animation-actions";
import {
  LayerCommandActionsProvider,
  LayerCommandHost,
} from "$/components/timeline/layer-command-actions";
import { TimelineActionsProvider } from "$/components/timeline/timeline-actions";
import { ColorProfileProvider } from "$/components/tools/color-profile";
import {
  SelectionActionsProvider,
  SelectionDialogsHost,
} from "$/components/tools/selection-actions";
import { EditorDocumentTabs } from "$/components/workspace/editor-document-tabs-host";
import { EditorHomeView } from "$/components/workspace/home-view";
import { useUiLanguage, tUi } from "$/i18n";
import { useEditorFields } from "$/managers/editor/editor-state-manager";
import { useEditorChromePreferences } from "$/managers/shell/editor-chrome-preferences-context";
import { useEditorDocumentView } from "$/managers/shell/editor-document-view";
import { HelpDocumentTab } from "$/managers/shell/help";
import { useEditorLocation } from "$/managers/shell/use-editor-location";
import { DockEdge } from "$/managers/workspace/dock-edge";
import type {
  WorkspaceDockNode,
  WorkspacePaneSnapshot,
} from "$/managers/workspace/document-workspace";
import type { AppearanceMode, AppearanceTheme } from "@xprite/editor-ui/appearance";
import type { TabDragPoint } from "@xprite/ui";

import "$/components/shell/editor-view/workspace-docking.module.css";
import { hitElement, clientRect } from "@xprite/ui/utils";

const APP_NAME = "Xprite";
const documentStageLazy = preloadableLazy(() =>
  import("$/components/shell/editor-view/document-stage").then(
    (module) => module.EditorDocumentStage,
  ),
);
const EditorDocumentStage = documentStageLazy.Component;

/** Preload the canvas/tools/timeline workspace chunk ahead of document entry. */
export function preloadDocumentStage() {
  return documentStageLazy.preload();
}

const recoveryViewLazy = preloadableLazy(() =>
  import("$/components/workspace/recovery-view").then((module) => module.EditorRecoveryView),
);
const EditorRecoveryView = recoveryViewLazy.Component;
const UserGuideView = lazyChunk(() =>
  import("$/components/workspace/user-guide-view").then((module) => ({
    default: module.UserGuideView,
  })),
);

const removePaneForPreview = (
  node: WorkspaceDockNode,
  paneId: string,
): WorkspaceDockNode | null => {
  if (node.kind === "pane") return node.id === paneId ? null : node;
  const first = removePaneForPreview(node.first, paneId);
  const second = removePaneForPreview(node.second, paneId);
  if (!first) return second;
  if (!second) return first;
  return { ...node, first, second };
};

const workspacePaneRect = (
  node: WorkspaceDockNode,
  paneId: string,
  rect: { left: number; top: number; width: number; height: number },
): { left: number; top: number; width: number; height: number } | null => {
  if (node.kind === "pane") return node.id === paneId ? rect : null;
  const horizontal = node.axis === "horizontal";
  const extent = horizontal ? rect.width : rect.height;
  const available = Math.max(0, extent - 4);
  const firstSize = available * node.ratio;
  const first = horizontal ? { ...rect, width: firstSize } : { ...rect, height: firstSize };
  const second = horizontal
    ? { ...rect, left: rect.left + firstSize + 4, width: available - firstSize }
    : { ...rect, top: rect.top + firstSize + 4, height: available - firstSize };
  return (
    workspacePaneRect(node.first, paneId, first) ?? workspacePaneRect(node.second, paneId, second)
  );
};

const documentSplitPreviewRect = (
  tree: WorkspaceDockNode,
  panes: readonly WorkspacePaneSnapshot[],
  sourcePaneId: string,
  documentId: string,
  targetPaneId: string,
  edge: DockEdge,
  width: number,
  height: number,
) => {
  const source = panes.find((pane) => pane.id === sourcePaneId && pane.tabs.includes(documentId));
  if (sourcePaneId === targetPaneId && (source?.tabs.length ?? 0) < 2) return null;
  const candidateTree =
    sourcePaneId !== targetPaneId && source?.tabs.length === 1
      ? (removePaneForPreview(tree, sourcePaneId) ?? tree)
      : tree;
  const target = workspacePaneRect(candidateTree, targetPaneId, {
    left: 0,
    top: 0,
    width,
    height,
  });
  if (!target) return null;
  const horizontal = edge === DockEdge.Left || edge === DockEdge.Right;
  const before = edge === DockEdge.Left || edge === DockEdge.Top;
  const extent = horizontal ? target.width : target.height;
  const available = Math.max(0, extent - 4);
  const newPaneRatio = targetPaneId === "main" ? 0.3 : 0.5;
  const firstRatio = before ? newPaneRatio : 1 - newPaneRatio;
  const firstSize = available * firstRatio;
  const newPaneSize = before ? firstSize : available - firstSize;
  return horizontal
    ? {
        left: before ? target.left : target.left + firstSize + 4,
        top: target.top,
        width: newPaneSize,
        height: target.height,
      }
    : {
        left: target.left,
        top: before ? target.top : target.top + firstSize + 4,
        width: target.width,
        height: newPaneSize,
      };
};

const workspacePaneById = (paneId: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-workspace-pane-id]")].find(
    (pane) => pane.dataset.workspacePaneId === paneId,
  );

/** Shared view tree composes the workspace and Home page inside app-owned runtime contexts. */
export function EditorView({
  appearanceMode,
  onAppearanceModeChange,
  persistAppearanceMode,
  appearanceTheme,
  onAppearanceThemeChange,
  persistAppearanceTheme,
}: {
  home?: boolean;
  appearanceMode: AppearanceMode;
  onAppearanceModeChange: (mode: AppearanceMode) => void;
  persistAppearanceMode: (mode: AppearanceMode) => void;
  appearanceTheme: AppearanceTheme;
  onAppearanceThemeChange: (theme: AppearanceTheme) => void;
  persistAppearanceTheme: (theme: AppearanceTheme) => void;
}) {
  return (
    <GridActionsProvider>
      <AnimationActionsProvider>
        <EffectActionsProvider>
          <NormalMapActionsProvider>
            <PhaseActionsProvider>
              <LayerCommandActionsProvider>
                <SelectionActionsProvider>
                  <DocumentFeatureActionsProvider>
                    <TimelineActionsProvider>
                      <EditorWorkflows
                        appearanceMode={appearanceMode}
                        onAppearanceModeChange={onAppearanceModeChange}
                        persistAppearanceMode={persistAppearanceMode}
                        appearanceTheme={appearanceTheme}
                        onAppearanceThemeChange={onAppearanceThemeChange}
                        persistAppearanceTheme={persistAppearanceTheme}
                      >
                        <DocumentScene />
                      </EditorWorkflows>
                    </TimelineActionsProvider>
                  </DocumentFeatureActionsProvider>
                </SelectionActionsProvider>
              </LayerCommandActionsProvider>
            </PhaseActionsProvider>
          </NormalMapActionsProvider>
        </EffectActionsProvider>
      </AnimationActionsProvider>
    </GridActionsProvider>
  );
}

function DocumentScene() {
  const language = useUiLanguage();
  const editor = useEditorFields([
    "openTab",
    "openTabs",
    "previewVisible",
    "setNotice",
    "setPreviewVisible",
    "setTimelineInteractionPreferences",
    "setTimelinePanelPreferences",
    "setTimelinePanelPreferencesAsDefaults",
    "setTimelinePosition",
    "tab",
    "timelineInteractionPreferences",
    "timelinePanelPreferences",
    "timelinePosition",
    "timelineVisible",
  ]);
  const chromePreferences = useEditorChromePreferences();
  const { document: activeDocument, dirty } = useEditorDocumentView();
  useEffect(() => {
    document.title =
      editor.tab === "document" && activeDocument
        ? `${activeDocument.name} | ${APP_NAME}`
        : tUi("ui.online.pixel.art.editor.animation.tool", { value1: APP_NAME });
  }, [activeDocument?.name, editor.tab, language]);
  const { workspaceLayoutConfiguration } = useEditorLayout();
  const compactWorkspaceLayout =
    workspaceLayoutConfiguration.panelLayout.defaultArrangement === "stacked";
  const actions = useEditorActions()!;
  const hasDocuments = actions.documentTabs.length > 0;
  useEditorLocation(editor.tab, editor.openTab, hasDocuments);
  const activeTabName = actions.documentTabs.find(
    (tab) => tab.id === actions.activeDocumentId,
  )?.name;
  const name = activeDocument?.name ?? activeTabName ?? "Untitled";
  const [dropPreview, setDropPreview] = useState<WorkspaceTabDropPreview | null>(null);
  const [workspaceLayoutOpen, setWorkspaceLayoutOpen] = useState(false);
  const rootPaneId = actions.workspaceRootPaneId;
  const rootPane =
    actions.workspacePanes.find((pane) => pane.id === rootPaneId) ?? actions.workspacePanes[0];
  const documentMode = editor.tab === "document" && hasDocuments && !actions.recoveryOpen;
  const guideSelected = editor.tab === HelpDocumentTab.Guide;
  const isHomePage = !guideSelected && !documentMode;
  const documentMenuToggle = !chromePreferences.showEditorMenuBar ? (
    <EditorMenubar presentation="rail" />
  ) : undefined;
  const workspaceLayoutAvailable = documentMode;
  useEffect(() => {
    if (!workspaceLayoutAvailable) setWorkspaceLayoutOpen(false);
  }, [workspaceLayoutAvailable]);

  // Warm the canvas/tools/timeline workspace immediately after first paint so opening or
  // creating a sprite transitions straight to canvas editing without waiting on a fetch.
  useEffect(() => {
    if (!isHomePage) return;
    let raf = requestAnimationFrame(() => {
      raf = 0;
      void preloadDocumentStage().catch(() => {});
    });
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isHomePage]);

  const edgeAt = (x: number, y: number): { paneId: string; edge: DockEdge } | null => {
    for (const node of document.querySelectorAll<HTMLElement>("[data-workspace-pane-id]")) {
      const paneId = node.dataset.workspacePaneId;
      const content = node.querySelector<HTMLElement>(".xse-workspace-pane-content");
      const rect = clientRect(content);
      if (!rect) continue;
      if (!paneId || x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) continue;
      const left = x - rect.left,
        top = y - rect.top,
        right = rect.right - x,
        bottom = rect.bottom - y;
      const threshold = Math.min(32, rect.width / 2, rect.height / 2);
      if (left < threshold && left < right && left < top && left < bottom)
        return { paneId, edge: DockEdge.Left };
      if (top < threshold && top < left && top < right && top < bottom)
        return { paneId, edge: DockEdge.Top };
      if (right < threshold && right < left && right < top && right < bottom)
        return { paneId, edge: DockEdge.Right };
      if (bottom < threshold && bottom < left && bottom < right && bottom < top)
        return { paneId, edge: DockEdge.Bottom };
      return null;
    }
    return null;
  };
  const onTabDragMove = (sourcePaneId: string) => (id: string, point: TabDragPoint) => {
    if (!documentMode || !actions.documentTabs.some((tab) => tab.id === id) || !point.floating) {
      setDropPreview((current) => (current ? null : current));
      return;
    }
    const target = hitElement({ x: point.x, y: point.y }, document);
    const targetStrip =
      target instanceof Element
        ? target.closest<HTMLElement>(".xse-document-tabs[data-ui-tab-pane]")
        : null;
    const stripPaneId = targetStrip?.dataset.uiTabPane;
    const viewportTree = document.querySelector<HTMLElement>(".xse-workspace-viewport-tree");
    const viewportRect = clientRect(viewportTree);
    let next: WorkspaceTabDropPreview | null = null;
    if (stripPaneId && stripPaneId !== sourcePaneId && viewportRect) {
      const mergePane = workspacePaneById(stripPaneId);
      if (mergePane) {
        const rect = clientRect(mergePane);
        next = {
          paneId: stripPaneId,
          kind: "merge",
          rect: {
            left: (rect.left - viewportRect.left) / chromePreferences.uiElementScale,
            top: (rect.top - viewportRect.top) / chromePreferences.uiElementScale,
            width: rect.width / chromePreferences.uiElementScale,
            height: rect.height / chromePreferences.uiElementScale,
          },
        };
      }
    } else if (!stripPaneId) {
      const edgeDrop = edgeAt(point.x, point.y);
      if (!edgeDrop || !viewportRect) {
        next = null;
      } else {
        const rect = documentSplitPreviewRect(
          actions.workspaceDockTree,
          actions.workspacePanes,
          sourcePaneId,
          id,
          edgeDrop.paneId,
          edgeDrop.edge,
          viewportRect.width / chromePreferences.uiElementScale,
          viewportRect.height / chromePreferences.uiElementScale,
        );
        if (rect) next = { paneId: edgeDrop.paneId, kind: "split", rect };
      }
    } else {
      next = null;
    }
    setDropPreview((current) =>
      current?.paneId === next?.paneId &&
      current?.kind === next?.kind &&
      current?.rect.left === next?.rect.left &&
      current?.rect.top === next?.rect.top &&
      current?.rect.width === next?.rect.width &&
      current?.rect.height === next?.rect.height
        ? current
        : next,
    );
  };
  const onTabDragEnd =
    (sourcePaneId: string) => (id: string, point: TabDragPoint, cancelled: boolean) => {
      setDropPreview(null);
      if (cancelled || !point.floating || !actions.documentTabs.some((tab) => tab.id === id))
        return;
      const target = hitElement({ x: point.x, y: point.y }, document);
      const targetStrip =
        target instanceof Element
          ? target.closest<HTMLElement>(".xse-document-tabs[data-ui-tab-pane]")
          : null;
      const targetPaneId = targetStrip?.dataset.uiTabPane;
      if (targetPaneId) {
        if (targetPaneId === sourcePaneId) return;
        const tabNode =
          target instanceof Element ? target.closest<HTMLElement>("[data-ui-tab-value]") : null;
        const targetId = tabNode?.dataset.uiTabValue;
        const rect = clientRect(tabNode);
        const before = !rect || point.x < rect.left + rect.width / 2;
        actions.moveDocumentTab(id, targetPaneId, targetId, before);
        return;
      }
      const drop = edgeAt(point.x, point.y);
      if (drop) actions.splitDocumentTab(id, drop.paneId, drop.edge);
    };
  const timelinePosition = editor.timelinePosition ?? "bottom";
  const recoveryView = (
    <EditorRecoveryView
      items={actions.recoveryItems ?? []}
      selectedIds={actions.recoverySelectedIds ?? []}
      onSelectionChange={actions.selectRecoveryProjects!}
      loading={actions.recoveryLoading}
      busy={actions.recoveryBusy}
      onRecover={actions.recoverProjects!}
      onRefresh={actions.refreshRecovery!}
      onDelete={actions.deleteRecoveryProjects}
    />
  );
  const homeView = (
    <EditorHomeView
      files={actions.recentFiles}
      onNew={actions.new}
      onOpen={actions.open}
      onAbout={actions.about}
      onSupport={actions.canOpenModal ? actions.support : undefined}
      onSettings={actions.canOpenModal ? actions.preferences : undefined}
      onFeedback={actions.canOpenModal ? actions.feedback : undefined}
      onOpenRecent={actions.openRecent}
      onRecover={actions.recoverFiles}
      onPinRecent={actions.pinRecent}
      onDownloadRecent={actions.downloadRecent}
      downloadRecentDisabled={
        actions.downloadRecentBusy || actions.deleteBrowserCopyBusy || !actions.canStartInteraction
      }
      onDeleteBrowserCopy={actions.deleteBrowserCopy}
      deleteBrowserCopyDisabled={
        actions.deleteBrowserCopyBusy || actions.downloadRecentBusy || !actions.canStartInteraction
      }
    />
  );
  const documentTabs = rootPane ? (
    <EditorDocumentTabs
      filename={name}
      modified={dirty}
      paneId={rootPane.id}
      visibleDocumentIds={rootPane.tabs}
      activeDocumentId={rootPane.activeId}
      onDocumentTabSelect={(id) => actions.selectPaneTab(rootPane.id, id)}
      onDocumentTabReorder={(id, targetId, paneId) =>
        actions.reorderDocumentTab(id, targetId, paneId)
      }
      leadingContent={documentMenuToggle}
      showWorkspaceLayoutButton={documentMode}
      workspaceLayoutOpen={workspaceLayoutOpen}
      workspaceLayoutDisabled={!workspaceLayoutAvailable}
      onWorkspaceLayoutToggle={() => setWorkspaceLayoutOpen((open) => !open)}
      onTabDragMove={onTabDragMove(rootPane.id)}
      onTabDragEnd={onTabDragEnd(rootPane.id)}
    />
  ) : (
    <EditorDocumentTabs
      filename={name}
      modified={dirty}
      leadingContent={documentMenuToggle}
      showWorkspaceLayoutButton={documentMode}
      workspaceLayoutOpen={workspaceLayoutOpen}
      workspaceLayoutDisabled={!workspaceLayoutAvailable}
      onWorkspaceLayoutToggle={() => setWorkspaceLayoutOpen((open) => !open)}
    />
  );
  const nonDocumentMain = (
    <div
      className={
        compactWorkspaceLayout
          ? "xse-touch-composition xse-touch-main xse-compact-editor-layout"
          : "xse-touch-composition xse-touch-main"
      }
    >
      {editor.openTabs.includes(HelpDocumentTab.Guide) && (
        <Suspense
          fallback={
            guideSelected ? (
              <div className="xse-workspace-pane">
                <DocumentLoadingState />
              </div>
            ) : null
          }
        >
          <UserGuideView hidden={!guideSelected} />
        </Suspense>
      )}
      {guideSelected ? null : actions.recoveryOpen ? (
        <Suspense
          fallback={
            <div className="xse-workspace-pane">
              <DocumentLoadingState />
            </div>
          }
        >
          {recoveryView}
        </Suspense>
      ) : (
        homeView
      )}
    </div>
  );
  const documentStageFallback = (
    <div
      className={
        compactWorkspaceLayout
          ? "xse-touch-composition xse-touch-main xse-compact-editor-layout"
          : "xse-touch-composition xse-touch-main"
      }
    >
      <div className="xse-workspace-pane">
        <DocumentLoadingState />
      </div>
    </div>
  );
  return (
    <ColorProfileProvider profile={activeDocument?.colorProfile}>
      {chromePreferences.showEditorMenuBar && <EditorMenubar presentation="bar" />}
      <div className="xse-fixed-document-header">{documentTabs}</div>
      {documentMode ? (
        <>
          {editor.openTabs.includes(HelpDocumentTab.Guide) && (
            <Suspense fallback={null}>
              <UserGuideView hidden />
            </Suspense>
          )}
          <Suspense fallback={documentStageFallback}>
            <EditorDocumentStage
              compactWorkspaceLayout={compactWorkspaceLayout}
              rootPaneId={rootPane?.id ?? rootPaneId}
              dropPreview={dropPreview}
              onDragMove={onTabDragMove}
              onDragEnd={onTabDragEnd}
              workspaceLayoutOpen={workspaceLayoutOpen}
              onWorkspaceLayoutOpenChange={setWorkspaceLayoutOpen}
              filename={name}
              dimensions={
                activeDocument ? `${activeDocument.width} x ${activeDocument.height}` : ""
              }
            />
          </Suspense>
        </>
      ) : (
        nonDocumentMain
      )}
      <GridSettingsHost enabled={documentMode} />
      <EffectDialogsHost enabled={documentMode} />
      <NormalMapDialogsHost enabled={documentMode} />
      <PhaseDialogsHost enabled={documentMode} />
      <AnimationDialogsHost
        enabled={documentMode}
        previewOpen={editor.previewVisible}
        onPreviewOpenChange={editor.setPreviewVisible}
        timelinePosition={timelinePosition}
        onTimelinePositionChange={editor.setTimelinePosition}
        timelinePanelPreferences={editor.timelinePanelPreferences}
        onTimelinePanelPreferencesChange={editor.setTimelinePanelPreferences}
        onSetTimelinePanelPreferencesAsDefaults={editor.setTimelinePanelPreferencesAsDefaults}
        timelineInteractionPreferences={editor.timelineInteractionPreferences}
        onTimelineInteractionPreferencesChange={editor.setTimelineInteractionPreferences}
      />
      <LayerCommandHost enabled={documentMode} onError={editor.setNotice} />
      <SelectionDialogsHost enabled={documentMode} />
      <DocumentFeatureDialogs enabled={documentMode} />
    </ColorProfileProvider>
  );
}
