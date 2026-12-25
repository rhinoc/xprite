import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { EditorViewport } from "$/components/canvas/editor-viewport";
import { EditorColorbar } from "$/components/palette/editor-colorbar";
import { EditorPalette } from "$/components/palette/editor-palette";
import {
  MAX_COLORBAR_WIDTH,
  MIN_COLORBAR_WIDTH,
  useEditorLayout,
} from "$/components/shared/editor-layout-context";
import { lazyChunk } from "$/components/shared/lazy-chunk";
import { useEditorActions } from "$/components/shell/editor-actions";
import { EditorStatusbar } from "$/components/shell/editor-statusbar-host";
import { TimelineView } from "$/components/timeline/editor-timeline";
import { TimelineDialogs } from "$/components/timeline/timeline-dialogs";
import { ColorProfileProvider } from "$/components/tools/color-profile";
import { EditorContextBar } from "$/components/tools/editor-context-bar";
import { EditorToolRail } from "$/components/tools/editor-tool-rail";
import { TouchShortcutRail } from "$/components/tools/touch-editor-controls";
import { EditorDocumentTabs } from "$/components/workspace/editor-document-tabs-host";
import {
  WorkspacePanelDock,
  type WorkspacePanelId,
} from "$/components/workspace/workspace-panel-dock";
import { tUi } from "$/i18n";
import { useEditorFields } from "$/managers/editor/editor-state-manager";
import { useTilesetInspectorView } from "$/managers/inspector/tileset-view";
import { readDefaultPalette } from "$/managers/palette/presets";
import { useTouchDrawingChromeDimmed } from "$/managers/preferences/use-touch-input-preferences";
import { useEditorChromePreferences } from "$/managers/shell/editor-chrome-preferences-context";
import { useEditorDocumentView } from "$/managers/shell/editor-document-view";
import type {
  WorkspaceDockNode,
  WorkspacePaneSnapshot,
} from "$/managers/workspace/document-workspace";
import { EditorDocumentPane } from "$/managers/workspace/editor-document-pane";
import { WORKSPACE_WINDOW_GAP } from "$/managers/workspace/workspace-panel-geometry";
import { useWorkspaceResizeScheduler } from "$/managers/workspace/workspace-resize-scheduler";
import examplePreview from "@xprite/site-assets/showcase/ipad/hello/hello-frame-01.png?url";
import { ScrollArea, Splitter, SplitterDirection, type TabDragPoint } from "@xprite/ui";
import { clientRect, layoutSize, PointerDragAxis, PointerResizeGesture } from "@xprite/ui/utils";

const EditorTileset = lazyChunk(() =>
  import("$/components/inspector/editor-tileset").then((module) => ({
    default: module.EditorTileset,
  })),
);

export type WorkspaceTabDropPreview = {
  paneId: string;
  kind: "split" | "merge";
  rect: { left: number; top: number; width: number; height: number };
};

export function EditorDocumentStage({
  compactWorkspaceLayout,
  rootPaneId,
  dropPreview,
  onDragMove,
  onDragEnd,
  workspaceLayoutOpen,
  onWorkspaceLayoutOpenChange,
  filename,
  dimensions,
}: {
  compactWorkspaceLayout: boolean;
  rootPaneId: string;
  dropPreview: WorkspaceTabDropPreview | null;
  onDragMove: (sourcePaneId: string) => (id: string, point: TabDragPoint) => void;
  onDragEnd: (
    sourcePaneId: string,
  ) => (id: string, point: TabDragPoint, cancelled: boolean) => void;
  workspaceLayoutOpen: boolean;
  onWorkspaceLayoutOpenChange: (open: boolean) => void;
  filename: string;
  dimensions: string;
}) {
  const editor = useEditorFields(["setTimelinePosition", "timelinePosition", "timelineVisible"]);
  const chromePreferences = useEditorChromePreferences();
  const { hasTileset } = useTilesetInspectorView();
  const {
    width: editorWidth,
    colorbarWidth,
    colorbarSplitPosition,
    setColorbarWidth,
    setColorbarSplitPosition,
    workspaceLayoutConfiguration,
  } = useEditorLayout();
  const shortcutPanelVisible = chromePreferences.showShortcutToolbar;
  const touchDrawingChromeDimmed = useTouchDrawingChromeDimmed();
  const actions = useEditorActions()!;

  const workspacePanelDefaults = {
    timelinePosition: editor.timelinePosition ?? "bottom",
    colorbarRatio: editorWidth > 0 ? colorbarWidth / editorWidth : 0.16,
    colorbarSplitPosition: colorbarSplitPosition / 100,
  } as const;

  const workspacePanelContent = useCallback(
    (id: WorkspacePanelId): ReactNode => {
      if (id === "shortcuts")
        return <TouchShortcutRail showShortcutToolbar={chromePreferences.showShortcutToolbar} />;
      if (id === "tools") return <EditorToolRail />;
      if (id === "context")
        return (
          <div className="xse-workspace-context-panel">
            <EditorContextBar />
          </div>
        );
      if (id === "palette") return <EditorPalette colors={readDefaultPalette()} panelDocked />;
      if (id === "timeline") return <TimelineView renderDialogs={false} docked />;
      if (id === "picker") return <EditorColorbar />;
      return (
        <Suspense fallback={null}>
          <EditorTileset />
        </Suspense>
      );
    },
    [chromePreferences.showShortcutToolbar],
  );

  const viewport = (
    <WorkspaceViewportTree
      tree={actions.workspaceDockTree}
      panes={actions.workspacePanes}
      rootPaneId={rootPaneId}
      dropPreview={dropPreview}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onSelectTab={actions.selectPaneTab}
      onReorderTab={actions.reorderDocumentTab}
      onActivatePane={actions.activateWorkspacePane}
      onResizeSplit={actions.resizeWorkspaceSplit}
    />
  );

  return (
    <>
      <div
        className={
          compactWorkspaceLayout
            ? "xse-touch-composition xse-touch-main xse-compact-editor-layout"
            : "xse-touch-composition xse-touch-main"
        }
      >
        <ScrollArea
          className="xse-editor-workspace"
          contentClassName="xse-editor-workspace-content"
          scrollX={workspaceLayoutConfiguration.surface.workspaceOverflow === "auto"}
          scrollY={workspaceLayoutConfiguration.surface.workspaceOverflow === "auto"}
        >
          <div className="xse-editor-document-dock">
            <WorkspacePanelDock
              renderCanvas={() => <div className="xse-workspace-canvas-content">{viewport}</div>}
              renderPanel={workspacePanelContent}
              tilesetAvailable={hasTileset}
              timelineVisible={editor.timelineVisible}
              timelinePosition={editor.timelinePosition ?? "bottom"}
              onTimelinePositionChange={editor.setTimelinePosition}
              layoutEditing={workspaceLayoutOpen}
              onLayoutEditingChange={onWorkspaceLayoutOpenChange}
              layoutDefaults={workspacePanelDefaults}
              shortcutPanelVisible={shortcutPanelVisible}
              touchDrawing={touchDrawingChromeDimmed}
              onSplitRatioChange={(target, ratio, extent) => {
                if (target === "colorbar-width")
                  setColorbarWidth(
                    Math.min(
                      MAX_COLORBAR_WIDTH,
                      Math.max(
                        MIN_COLORBAR_WIDTH,
                        ratio * Math.max(1, extent - WORKSPACE_WINDOW_GAP),
                      ),
                    ),
                  );
                else if (target === "colorbar-split-position")
                  setColorbarSplitPosition(ratio * 100);
              }}
            />
          </div>
        </ScrollArea>
      </div>
      <TimelineDialogs />
      <EditorStatusbar filename={filename} dimensions={dimensions} directory="Browser document" />
    </>
  );
}

function WorkspaceViewportTree({
  tree,
  panes,
  rootPaneId,
  dropPreview,
  onDragMove,
  onDragEnd,
  onSelectTab,
  onReorderTab,
  onActivatePane,
  onResizeSplit,
}: {
  tree: WorkspaceDockNode;
  panes: readonly WorkspacePaneSnapshot[];
  rootPaneId: string;
  dropPreview: WorkspaceTabDropPreview | null;
  onDragMove: (paneId: string) => (id: string, point: TabDragPoint) => void;
  onDragEnd: (paneId: string) => (id: string, point: TabDragPoint, cancelled: boolean) => void;
  onSelectTab: (paneId: string, id: string) => void;
  onReorderTab: (id: string, targetId: string, paneId?: string) => void;
  onActivatePane: (paneId: string) => void;
  onResizeSplit: (splitId: string, ratio: number) => void;
}) {
  const actions = useEditorActions()!;
  const renderNode = (node: WorkspaceDockNode): ReactNode => {
    if (node.kind === "split") {
      const first = renderNode(node.first),
        second = renderNode(node.second);
      const horizontal = node.axis === "horizontal";
      return (
        <div
          key={node.id}
          className="xse-workspace-split"
          data-axis={node.axis}
          style={
            horizontal
              ? {
                  gridTemplateColumns: `minmax(0, ${node.ratio}fr) 4px minmax(0, ${1 - node.ratio}fr)`,
                }
              : {
                  gridTemplateRows: `minmax(0, ${node.ratio}fr) 4px minmax(0, ${1 - node.ratio}fr)`,
                }
          }
        >
          {first}
          <WorkspaceSplitHandle node={node} onResize={onResizeSplit} />
          {second}
        </div>
      );
    }
    const pane = panes.find((item) => item.id === node.id);
    if (!pane) return null;
    const filename =
      actions.documentTabs.find((tab) => tab.id === pane.activeId)?.name ?? "Untitled";
    const modified = actions.documentTabs.find((tab) => tab.id === pane.activeId)?.modified;
    return (
      <section
        key={pane.id}
        className="xse-workspace-pane"
        data-workspace-pane-id={pane.id}
        data-active={actions.activeDocumentId === pane.activeId}
        onPointerDownCapture={() => onActivatePane(pane.id)}
      >
        {pane.activeId ? (
          <EditorDocumentPane documentId={pane.activeId}>
            <WorkspacePaneDocument>
              {pane.id !== rootPaneId && (
                <EditorDocumentTabs
                  filename={filename}
                  modified={modified}
                  paneId={pane.id}
                  visibleDocumentIds={pane.tabs}
                  activeDocumentId={pane.activeId}
                  showGlobalTabs={false}
                  showWorkspaceControls={false}
                  onDocumentTabSelect={(id) => onSelectTab(pane.id, id)}
                  onDocumentTabReorder={(id, targetId, paneId) =>
                    onReorderTab(id, targetId, paneId)
                  }
                  onTabDragMove={onDragMove(pane.id)}
                  onTabDragEnd={onDragEnd(pane.id)}
                />
              )}
              <div className="xse-workspace-pane-content">
                <EditorViewport
                  src={examplePreview}
                  previewSrc={examplePreview}
                  alt={tUi("ui.sprite.canvas.2", { value1: filename })}
                />
              </div>
            </WorkspacePaneDocument>
          </EditorDocumentPane>
        ) : null}
      </section>
    );
  };
  return (
    <div className="xse-workspace-viewport-tree">
      {renderNode(tree)}
      {dropPreview && (
        <div
          className="xse-workspace-drop-mask"
          data-preview-kind={dropPreview.kind}
          data-preview-pane={dropPreview.paneId}
          style={{
            left: dropPreview.rect.left,
            top: dropPreview.rect.top,
            width: dropPreview.rect.width,
            height: dropPreview.rect.height,
            pointerEvents: "none",
          }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function WorkspacePaneDocument({ children }: { children: ReactNode }) {
  const { document } = useEditorDocumentView();
  return <ColorProfileProvider profile={document?.colorProfile}>{children}</ColorProfileProvider>;
}

function WorkspaceSplitHandle({
  node,
  onResize,
}: {
  node: Extract<WorkspaceDockNode, { kind: "split" }>;
  onResize: (id: string, ratio: number) => void;
}) {
  const resizeScheduler = useWorkspaceResizeScheduler();
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;
  const drag = useRef<{
    pointer: number;
    host: HTMLElement;
    gesture: PointerResizeGesture;
    ratio: number;
    moved: boolean;
  } | null>(null);
  const update = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const horizontal = node.axis === "horizontal";
    const candidate = current.gesture.valueAt(event);
    if (candidate === null) return;
    const ratio = Math.min(0.85, Math.max(0.15, candidate));
    resizeScheduler.schedule(() => {
      if (current.ratio === ratio) return;
      current.ratio = ratio;
      current.moved = true;
      const tracks = `minmax(0, ${ratio}fr) 4px minmax(0, ${1 - ratio}fr)`;
      if (horizontal) current.host.style.gridTemplateColumns = tracks;
      else current.host.style.gridTemplateRows = tracks;
    });
  };
  const finish = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    if (event.type === "pointerup") update(event);
    resizeScheduler.flush();
    drag.current = null;
    if (current.moved) onResizeRef.current(node.id, current.ratio);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };
  useEffect(() => {
    const end = () => {
      resizeScheduler.flush();
      const current = drag.current;
      drag.current = null;
      if (current?.moved) onResizeRef.current(node.id, current.ratio);
    };
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("blur", end);
      end();
    };
  }, [node.id, resizeScheduler]);
  const step = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const towardFirst =
      node.axis === "horizontal" ? event.key === "ArrowLeft" : event.key === "ArrowUp";
    const towardSecond =
      node.axis === "horizontal" ? event.key === "ArrowRight" : event.key === "ArrowDown";
    if (towardFirst || towardSecond) {
      event.preventDefault();
      onResize(node.id, node.ratio + (towardSecond ? 0.02 : -0.02));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      onResize(node.id, event.key === "Home" ? 0.15 : 0.85);
    }
  };
  return (
    <Splitter
      className="xse-workspace-splitter"
      direction={
        node.axis === "horizontal" ? SplitterDirection.Horizontal : SplitterDirection.Vertical
      }
      aria-valuemin={15}
      aria-valuemax={85}
      aria-valuenow={Math.round(node.ratio * 100)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const host = event.currentTarget.parentElement;
        if (!host || drag.current) return;
        const horizontal = node.axis === "horizontal";
        const rect = clientRect(host);
        const extent = horizontal ? layoutSize(host).width : layoutSize(host).height;
        drag.current = {
          pointer: event.pointerId,
          host,
          gesture: new PointerResizeGesture(event, {
            axis: horizontal ? PointerDragAxis.Horizontal : PointerDragAxis.Vertical,
            initialValue: node.ratio,
            pixelsPerUnit:
              (Math.max(1, extent - 4) * (horizontal ? rect.width : rect.height)) /
              Math.max(1, extent),
          }),
          ratio: node.ratio,
          moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={update}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onKeyDown={step}
    />
  );
}
