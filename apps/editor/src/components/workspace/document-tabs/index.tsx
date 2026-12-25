import { useEffect, useMemo, useRef, useState } from "react";

import "$/components/workspace/document-tabs/document-tabs.module.css";
import type { MouseEvent, ReactNode } from "react";

import { useEditorLayout } from "$/components/shared/editor-layout-context";
import { useEditorActions } from "$/components/shell/editor-actions";
import { WORKSPACE_LAYOUT_SELECTOR_WIDTH } from "$/components/workspace/workspace-layout-selector";
import { tUi } from "$/i18n";
import type { useEditor } from "$/managers/editor/editor-state-manager";
import type { EditorTab } from "$/managers/editor/editor-ui-store";
import { useBrowserFullscreen, toggleBrowserFullscreen } from "$/managers/shell/browser-fullscreen";
import { HelpDocumentTab } from "$/managers/shell/help";
import { ContextMenu, Tabs, useUi, type TabDragPoint, type TabItem, Icon } from "@xprite/ui";
import { useElementSize } from "@xprite/ui/utils";

type Editor = Pick<
  ReturnType<typeof useEditor>,
  "closeTab" | "openTab" | "openTabs" | "setTab" | "tab"
>;
const WORKSPACE_LAYOUT_BUTTON_WIDTH = 32;
const FULLSCREEN_BUTTON_WIDTH = 32;
const DOCUMENT_FLAG_WIDTH = 32;
const DOCUMENT_MENU_TOGGLE_WIDTH = 32;
const RECOVERY_TAB_ID = "recovery";

export interface DocumentTab {
  id: string;
  name: string;
  modified?: boolean;
}

export function DocumentTabs({
  editor,
  recoveryTabOpen = false,
  recoverySelected = false,
  onRecoverySelect,
  onRecoveryClose,
  filename,
  modified = false,
  documentTabs,
  activeDocumentId,
  onDocumentTabSelect,
  onDocumentTabClose,
  onDocumentTabDuplicate,
  onDocumentTabReorder,
  onNewDocument,
  paneId,
  visibleDocumentIds,
  leadingContent,
  showGlobalTabs = true,
  showWorkspaceControls = true,
  showWorkspaceLayoutButton = true,
  workspaceLayoutOpen = false,
  workspaceLayoutDisabled = false,
  onWorkspaceLayoutToggle,
  onDragMove,
  onDragEnd,
}: {
  editor: Editor;
  recoveryTabOpen?: boolean;
  recoverySelected?: boolean;
  onRecoverySelect?: () => void;
  onRecoveryClose?: () => void;
  filename: string;
  modified?: boolean;
  documentTabs?: readonly DocumentTab[];
  activeDocumentId?: string;
  onDocumentTabSelect?: (id: string) => void;
  onDocumentTabClose?: (id: string) => void;
  onDocumentTabDuplicate?: (id: string) => void;
  onDocumentTabReorder?: (id: string, targetId: string, paneId?: string) => void;
  onNewDocument?: () => void;
  paneId?: string;
  visibleDocumentIds?: readonly string[];
  leadingContent?: ReactNode;
  showGlobalTabs?: boolean;
  showWorkspaceControls?: boolean;
  showWorkspaceLayoutButton?: boolean;
  workspaceLayoutOpen?: boolean;
  workspaceLayoutDisabled?: boolean;
  onWorkspaceLayoutToggle?: () => void;
  onDragMove?: (id: string, point: TabDragPoint) => void;
  onDragEnd?: (id: string, point: TabDragPoint, cancelled: boolean) => void;
}) {
  const { sceneWidth } = useEditorLayout();
  const stripHostRef = useRef<HTMLDivElement>(null);
  const measuredStrip = useElementSize(stripHostRef);
  const stripWidth = showGlobalTabs
    ? sceneWidth
    : measuredStrip.ready
      ? Math.max(0, Math.round(measuredStrip.width))
      : 0;
  const actions = useEditorActions();
  const { style } = useUi();
  const fullscreen = useBrowserFullscreen();
  const [contextTab, setContextTab] = useState("home");
  const sourceTabs = useMemo(
    () =>
      documentTabs
        ? [
            ...(showGlobalTabs && editor.openTabs.includes("home") ? ["home"] : []),
            ...(recoveryTabOpen ? [RECOVERY_TAB_ID] : []),
            ...(showGlobalTabs && editor.openTabs.includes(HelpDocumentTab.Guide)
              ? [HelpDocumentTab.Guide]
              : []),
            ...(visibleDocumentIds ?? documentTabs.map((tab) => tab.id)),
          ]
        : [...editor.openTabs, ...(recoveryTabOpen ? [RECOVERY_TAB_ID] : [])],
    [documentTabs, editor.openTabs, showGlobalTabs, visibleDocumentIds, recoveryTabOpen],
  );
  const [tabOrder, setTabOrder] = useState<string[]>([]);
  useEffect(() => {
    setTabOrder((order) => order.filter((tab) => sourceTabs.includes(tab)));
  }, [sourceTabs]);
  const tabs = useMemo(() => {
    const ordered = [
      ...tabOrder.filter((tab) => sourceTabs.includes(tab)),
      ...sourceTabs.filter((tab) => !tabOrder.includes(tab)),
    ];
    if (!documentTabs || !tabOrder.length) return ordered;
    // Keep utility tabs in their local positions while documents follow the pane order.
    const documentIds = new Set(documentTabs.map((tab) => tab.id));
    const documents = sourceTabs.filter((id) => documentIds.has(id));
    let index = 0;
    return ordered.map((id) => (documentIds.has(id) ? documents[index++] : id));
  }, [documentTabs, sourceTabs, tabOrder]);
  const infoFor = (id: string) => documentTabs?.find((tab) => tab.id === id);
  const activeTab = recoverySelected
    ? RECOVERY_TAB_ID
    : documentTabs
      ? editor.tab !== "document"
        ? editor.tab
        : activeDocumentId || documentTabs[0]?.id || "home"
      : editor.tab;
  const selectTab = (id: string) => {
    if (id === RECOVERY_TAB_ID) onRecoverySelect?.();
    else if (id === "home" || id === HelpDocumentTab.Guide) editor.openTab(id);
    else if (documentTabs) onDocumentTabSelect?.(id);
    else editor.openTab(id as EditorTab);
  };
  const closeTab = (id: string) => {
    if (id === RECOVERY_TAB_ID) onRecoveryClose?.();
    else if (id === "home" || id === HelpDocumentTab.Guide) editor.closeTab(id);
    else if (documentTabs) onDocumentTabClose?.(id);
    else editor.closeTab(id as EditorTab);
  };
  const items: TabItem[] = tabs.map((id) => {
    const home = id === "home";
    const recovery = id === RECOVERY_TAB_ID;
    const guide = id === HelpDocumentTab.Guide;
    const document = infoFor(id);
    return {
      id,
      label: home
        ? "Home"
        : recovery
          ? "Recover Files"
          : guide
            ? tUi("ui.user.guide")
            : (document?.name ?? filename),
      modified: home || recovery || guide ? false : (document?.modified ?? modified),
      closable: true,
      translateLabel: home || recovery,
      ...(home
        ? {
            icon: {
              active: "tab_home_icon_active" as const,
              inactive: "tab_home_icon_normal" as const,
            },
          }
        : {}),
    };
  });
  const trailingContentWidth = showWorkspaceControls
    ? DOCUMENT_FLAG_WIDTH +
      FULLSCREEN_BUTTON_WIDTH +
      (showWorkspaceLayoutButton
        ? WORKSPACE_LAYOUT_BUTTON_WIDTH +
          (workspaceLayoutOpen ? WORKSPACE_LAYOUT_SELECTOR_WIDTH : 0)
        : 0)
    : 0;
  const trailingContent = showWorkspaceControls ? (
    <span
      className="xse-document-tab-controls"
      style={{ flexBasis: trailingContentWidth, width: trailingContentWidth }}
    >
      {showWorkspaceLayoutButton && (
        <span
          className="xse-workspace-layout-combo-slot"
          data-workspace-layout-combo-slot=""
          data-open={workspaceLayoutOpen ? "true" : undefined}
        />
      )}
      {showWorkspaceLayoutButton && (
        <button
          type="button"
          className="xse-layout-button"
          data-workspace-layout-trigger=""
          data-open={workspaceLayoutOpen ? "true" : undefined}
          aria-label={tUi("ui.workspace.layout")}
          title={tUi("ui.workspace.layout")}
          aria-pressed={workspaceLayoutOpen}
          disabled={workspaceLayoutDisabled || !onWorkspaceLayoutToggle}
          onClick={onWorkspaceLayoutToggle}
        >
          <span className="xse-layout-icon-frame" aria-hidden="true">
            <Icon
              kind="icon_layout"
              className="xse-layout-icon"
              color="var(--xse-layout-button-icon-color, var(--xse-window-menuitem-normal-text, currentColor))"
              x={0}
              y={0}
              scale={2}
            />
          </span>
        </button>
      )}
      <button
        type="button"
        className="xse-layout-button xse-fullscreen-button"
        data-fullscreen-trigger=""
        data-active={fullscreen ? "true" : undefined}
        aria-label={tUi(fullscreen ? "ui.fullscreen.exit" : "ui.fullscreen")}
        title={tUi(fullscreen ? "ui.fullscreen.exit" : "ui.fullscreen")}
        aria-pressed={fullscreen}
        onClick={() => void toggleBrowserFullscreen()}
      >
        <span className="xse-fullscreen-icon-frame" aria-hidden="true">
          <Icon
            kind={fullscreen ? "icon_fullscreen_exit" : "icon_fullscreen"}
            className="xse-fullscreen-icon"
            color="var(--xse-layout-button-icon-color, var(--xse-window-menuitem-normal-text, currentColor))"
            x={0}
            y={0}
            scale={2}
          />
        </span>
      </button>
      <span className="xse-document-notifications">
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: DOCUMENT_FLAG_WIDTH,
            height: "100%",
            background: style.colors.flag_active,
          }}
        />
        <Icon kind="flag_highlight" x={0} y={0} scale={2} />
        <button
          type="button"
          className="xse-notifications-button"
          aria-label={tUi("feedback.open")}
          title={tUi("feedback.open")}
          disabled={!actions?.canOpenModal}
          onClick={() => actions?.feedback()}
        />
      </span>
    </span>
  ) : null;
  const leadingControl = leadingContent ? (
    <span className="xse-document-tab-menu-controls">{leadingContent}</span>
  ) : null;
  const leadingContentWidth = leadingContent ? DOCUMENT_MENU_TOGGLE_WIDTH : 0;
  const tabsElement = (
    <ContextMenu
      label="Document tab menu"
      longPressTarget="[data-ui-tab-value]"
      items={[
        { label: "Close", onSelect: () => closeTab(contextTab) },
        ...(contextTab !== "home" &&
        contextTab !== RECOVERY_TAB_ID &&
        contextTab !== HelpDocumentTab.Guide
          ? [
              {
                label: "Duplicate View",
                disabled: !onDocumentTabDuplicate,
                onSelect: () => onDocumentTabDuplicate?.(contextTab),
              },
              { label: "Open with OS", separator: true, disabled: true },
              { label: "Open in Folder", disabled: true },
              { label: "Copy Path", separator: true, disabled: true },
            ]
          : []),
      ]}
      onContextMenu={(event: MouseEvent<HTMLDivElement>) => {
        const id = (event.target as Element).closest<HTMLElement>("[data-ui-tab-value]")?.dataset
          .uiTabValue;
        if (id) setContextTab(id);
        else event.preventDefault();
      }}
    >
      {(getTargetProps) => (
        <Tabs
          {...getTargetProps()}
          className="xse-document-tabs"
          tabs={items}
          value={activeTab}
          width={stripWidth}
          leadingContent={leadingControl}
          leadingContentWidth={leadingContentWidth}
          trailingContentWidth={trailingContentWidth}
          paneId={paneId}
          aria-label="Document tabs and workspace controls"
          tabListAriaLabel="Documents"
          onDragMove={(id, point) => {
            if (id !== RECOVERY_TAB_ID && id !== HelpDocumentTab.Guide) onDragMove?.(id, point);
          }}
          onDragEnd={(id, point, cancelled) => {
            if (id !== RECOVERY_TAB_ID && id !== HelpDocumentTab.Guide)
              onDragEnd?.(id, point, cancelled);
          }}
          onValueChange={selectTab}
          onClose={closeTab}
          onDoubleClickEmpty={onNewDocument}
          onReorder={(id, target) => {
            const from = tabs.indexOf(id);
            const to = tabs.indexOf(target);
            if (from < 0 || to < 0 || from === to) return;
            const next = [...tabs];
            next.splice(from, 1);
            next.splice(to, 0, id);
            setTabOrder(next);
            if (
              id !== "home" &&
              target !== "home" &&
              id !== RECOVERY_TAB_ID &&
              target !== RECOVERY_TAB_ID &&
              id !== HelpDocumentTab.Guide &&
              target !== HelpDocumentTab.Guide
            )
              onDocumentTabReorder?.(id, target, paneId);
          }}
          trailingContent={trailingContent}
        />
      )}
    </ContextMenu>
  );
  if (showGlobalTabs) return tabsElement;
  return (
    <div ref={stripHostRef} style={{ flex: "0 0 auto", width: "100%", minWidth: 0 }}>
      {tabsElement}
    </div>
  );
}
