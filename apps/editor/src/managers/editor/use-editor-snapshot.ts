import { useCallback, useRef, useSyncExternalStore } from "react";

import type { RasterEditor } from "@xprite/editor-core";
import type { EditorSnapshot, ViewSettings } from "@xprite/editor-core";

type EditorSource = Pick<RasterEditor, "subscribe" | "getSnapshot">;
const emptySubscribe = () => () => {};

export enum EditorSnapshotScope {
  Full = "full",
  Chrome = "chrome",
  Timeline = "timeline",
  Menu = "menu",
  Workflows = "workflows",
  Palette = "palette",
}

function sameChromeTimeline(a: EditorSnapshot, b: EditorSnapshot) {
  const old = a.document?.timeline,
    next = b.document?.timeline;
  return (
    old === next ||
    (old?.activeFrame === next?.activeFrame &&
      old?.activeLayer === next?.activeLayer &&
      old?.frames.length === next?.frames.length &&
      old?.layers.length === next?.layers.length)
  );
}

function sameView(a: ViewSettings, b: ViewSettings, includePan: boolean) {
  return Object.keys(a).every((key) =>
    key === "pan"
      ? !includePan || (a.pan.x === b.pan.x && a.pan.y === b.pan.y)
      : a[key as keyof ViewSettings] === b[key as keyof ViewSettings],
  );
}

/** Subscribe to a derived editor value and re-render only when it changes. */
export function useEditorSelector<T>(
  core: EditorSource | null,
  select: (snapshot: EditorSnapshot | null) => T,
  equal: (previous: T, next: T) => boolean = Object.is,
): T {
  const selectRef = useRef(select);
  selectRef.current = select;
  const equalRef = useRef(equal);
  equalRef.current = equal;
  const cache = useRef<{ core: EditorSource | null; value: T } | null>(null);
  const get = useCallback(() => {
    const next = selectRef.current(core ? core.getSnapshot() : null);
    if (cache.current && cache.current.core === core && equalRef.current(cache.current.value, next))
      return cache.current.value;
    cache.current = { core, value: next };
    return next;
  }, [core]);
  return useSyncExternalStore(core?.subscribe ?? emptySubscribe, get, get);
}

/** Subscribe to the editor's render-facing snapshot while ignoring pointer-only changes. */
export function useEditorSnapshot(
  core: EditorSource | null,
  includePan = false,
  scope = EditorSnapshotScope.Full,
) {
  const cache = useRef<{ core: EditorSource; value: EditorSnapshot } | null>(null);
  const get = useCallback(() => {
    if (!core) return null;
    const next = core.getSnapshot();
    const old = cache.current?.core === core ? cache.current.value : null;
    if (
      scope === EditorSnapshotScope.Timeline &&
      old &&
      old.playing === next.playing &&
      old.document?.id === next.document?.id &&
      old.document?.timeline === next.document?.timeline &&
      old.document?.width === next.document?.width &&
      old.document?.height === next.document?.height &&
      old.view.onionSkin === next.view.onionSkin &&
      old.view.playback === next.view.playback
    )
      return old;
    if (
      scope === EditorSnapshotScope.Menu &&
      old &&
      old.playing === next.playing &&
      old.document?.id === next.document?.id &&
      old.document?.selection === next.document?.selection &&
      old.document?.layer.visible === next.document?.layer.visible &&
      old.document?.layer.locked === next.document?.layer.locked &&
      old.document?.timeline === next.document?.timeline &&
      old.defaultDocumentView === next.defaultDocumentView &&
      sameView(old.view, next.view, false) &&
      old.settings.symmetryEnabled === next.settings.symmetryEnabled &&
      old.settings.selectionKeepAfterClear === next.settings.selectionKeepAfterClear &&
      (old.settings.tool === "slice") === (next.settings.tool === "slice") &&
      old.selectedSliceIds === next.selectedSliceIds &&
      old.canUndo === next.canUndo &&
      old.canRedo === next.canRedo &&
      Boolean(old.floatingPaste) === Boolean(next.floatingPaste)
    )
      return old;
    if (
      scope === EditorSnapshotScope.Workflows &&
      old &&
      old.playing === next.playing &&
      old.document?.id === next.document?.id &&
      old.document?.name === next.document?.name &&
      old.error === next.error &&
      old.view.playback?.speed === next.view.playback?.speed &&
      old.canUndo === next.canUndo &&
      old.canRedo === next.canRedo &&
      old.settings.composeGroups === next.settings.composeGroups &&
      old.settings.sliceUseKeys === next.settings.sliceUseKeys &&
      old.settings.textFontFamily === next.settings.textFontFamily &&
      old.settings.textBold === next.settings.textBold &&
      old.settings.textItalic === next.settings.textItalic &&
      old.settings.textAntialias === next.settings.textAntialias &&
      old.settings.foreground === next.settings.foreground &&
      old.settings.background === next.settings.background &&
      old.settings.font === next.settings.font
    )
      return old;
    if (
      scope === EditorSnapshotScope.Palette &&
      old &&
      old.document?.id === next.document?.id &&
      old.document?.name === next.document?.name &&
      old.document?.timeline?.activeLayer === next.document?.timeline?.activeLayer &&
      old.document?.timeline?.layers === next.document?.timeline?.layers &&
      old.document?.timeline?.tilesets === next.document?.timeline?.tilesets &&
      old.document?.timeline?.colorDepth === next.document?.timeline?.colorDepth &&
      old.document?.timeline?.transparentIndex === next.document?.timeline?.transparentIndex &&
      old.document?.timeline?.asepriteSource?.header.transparentIndex ===
        next.document?.timeline?.asepriteSource?.header.transparentIndex &&
      old.palette === next.palette &&
      old.settings.tilemapMode === next.settings.tilemapMode
    )
      return old;
    if (
      old &&
      old.playing === next.playing &&
      old.document?.id === next.document?.id &&
      (scope === EditorSnapshotScope.Chrome
        ? sameChromeTimeline(old, next)
        : old.document?.timeline === next.document?.timeline) &&
      old.settings === next.settings &&
      old.defaultDocumentView === next.defaultDocumentView &&
      sameView(old.view, next.view, includePan) &&
      old.palette === next.palette &&
      old.canUndo === next.canUndo &&
      old.canRedo === next.canRedo &&
      old.dirty === next.dirty &&
      old.error === next.error &&
      Boolean(old.floatingPaste) === Boolean(next.floatingPaste) &&
      old.document?.selection === next.document?.selection &&
      old.document?.name === next.document?.name &&
      old.document?.width === next.document?.width &&
      old.document?.height === next.document?.height &&
      old.document?.layer.visible === next.document?.layer.visible &&
      old.document?.layer.locked === next.document?.layer.locked
    )
      return old;
    cache.current = { core, value: next };
    return next;
  }, [core, includePan, scope]);
  return useSyncExternalStore(core?.subscribe ?? emptySubscribe, get, get);
}
