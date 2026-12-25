import { useCallback, useRef } from "react";

import { useEditorFields, type EditorTool } from "$/managers/editor/editor-state-manager";
import { useEditorPlatformPorts } from "$/managers/platform/editor-platform-context";
import { HapticFeedbackKind } from "$/managers/ports/haptics";
import { useOptionalEditorRuntimeManagerContext } from "$/managers/workspace/editor-runtime-context";

export { SpringToolController } from "$/managers/input/controllers/spring-tool";

export interface ToolRailModel {
  tool: EditorTool;
  previousTool: EditorTool | null;
  foreground: string;
  switchToPreviousTool(): void;
  setTool(value: EditorTool): void;
  beginTemporaryTool(tool: EditorTool, label: string): void;
  endTemporaryTool(restoreTool: EditorTool): void;
  previewVisible: boolean;
  setPreviewVisible(value: boolean | ((current: boolean) => boolean)): void;
  timelineVisible: boolean;
  setTimelineVisible(value: boolean | ((current: boolean) => boolean)): void;
}

/** State and commands needed by the desktop tool rail. */
export function useToolRailModel(): ToolRailModel {
  const editor = useEditorFields([
    "tool",
    "previousTool",
    "foreground",
    "setTool",
    "previewVisible",
    "setPreviewVisible",
    "timelineVisible",
    "setTimelineVisible",
  ]);
  const runtime = useOptionalEditorRuntimeManagerContext();
  const platform = useEditorPlatformPorts();
  const preservedPreviousTool = useRef<EditorTool | null>(null);
  const beginTemporaryTool = useCallback(
    (tool: EditorTool, label: string) => {
      preservedPreviousTool.current = runtime?.uiStore.getState().previousTool ?? null;
      editor.setTool(tool);
      if (runtime?.workspace.getTouchInputPreferences().hapticsEnabled)
        platform?.input.haptics?.trigger(HapticFeedbackKind.Selection);
      runtime?.uiStore
        .getState()
        .showTouchGestureNotice("ui.touch.temporary.tool", { tool: label });
    },
    [editor, platform?.input.haptics, runtime],
  );
  const endTemporaryTool = useCallback(
    (restoreTool: EditorTool) => {
      const previous = preservedPreviousTool.current;
      preservedPreviousTool.current = null;
      editor.setTool(restoreTool);
      runtime?.uiStore.getState().setPreviousTool(previous);
    },
    [editor, runtime],
  );
  return {
    tool: editor.tool,
    previousTool: editor.previousTool,
    foreground: editor.foreground,
    switchToPreviousTool: () => {
      if (editor.previousTool) editor.setTool(editor.previousTool);
    },
    setTool: editor.setTool,
    beginTemporaryTool,
    endTemporaryTool,
    previewVisible: editor.previewVisible,
    setPreviewVisible: editor.setPreviewVisible,
    timelineVisible: editor.timelineVisible,
    setTimelineVisible: editor.setTimelineVisible,
  };
}
