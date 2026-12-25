import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";

import { FileToolShell } from "$/components/shared/file-tool-shell";
import { ToolHelp } from "$/components/shared/tool-help";
import { useToolTranslation } from "$/managers/locale/tool-language";
import { VIEWER_TOOL } from "$/managers/tools/tool-catalog";
import {
  ViewerStatus,
  ViewerExportFormat,
  type ViewerManager,
} from "$/managers/viewer/viewer-manager";
import { VIEWER_EXPORT_HELP, ViewerHelpSection } from "@xprite/growth-content/tools";

const PLAYBACK_RAF_THRESHOLD_MS = 24;
const PLAYBACK_WAKE_LEAD_MS = 10;

const loadViewerPreview = () =>
  import("$/components/viewer/viewer-preview").then((module) => ({
    default: module.ViewerPreview,
  }));
const LazyViewerPreview = lazy(loadViewerPreview);

export function ViewerPage({ manager }: { manager: ViewerManager }) {
  const t = useToolTranslation();

  const snapshot = useSyncExternalStore(
    manager.subscribe,
    manager.getSnapshot,
    manager.getSnapshot,
  );
  const busy = snapshot.status === ViewerStatus.Loading;
  const ready = snapshot.pixels !== null;
  useEffect(() => {
    if (!snapshot.playing) return;
    let handle = 0;
    let timer: ReturnType<typeof window.setTimeout> | null = null;
    let previous: number | null = null;
    const clearScheduled = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      if (handle) {
        cancelAnimationFrame(handle);
        handle = 0;
      }
    };
    const scheduleNext = () => {
      if (document.hidden || handle || timer !== null) return;
      const delay = manager.nextFrameDelay();
      if (delay === null) return;
      if (delay > PLAYBACK_RAF_THRESHOLD_MS) {
        timer = window.setTimeout(
          () => {
            timer = null;
            if (!document.hidden && !handle) handle = requestAnimationFrame(tick);
          },
          Math.max(1, Math.floor(delay - PLAYBACK_WAKE_LEAD_MS)),
        );
      } else {
        handle = requestAnimationFrame(tick);
      }
    };
    const tick = (now: number) => {
      handle = 0;
      if (document.hidden) {
        previous = null;
        return;
      }
      if (previous !== null) manager.advance(Math.max(0, now - previous));
      previous = now;
      scheduleNext();
    };
    const start = () => {
      if (handle || timer !== null || document.hidden) return;
      previous = performance.now();
      scheduleNext();
    };
    const visibility = () => {
      if (document.hidden) {
        clearScheduled();
        previous = null;
      } else start();
    };
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      clearScheduled();
    };
  }, [snapshot.playing, manager]);
  return (
    <FileToolShell
      tool={VIEWER_TOOL}
      help={<ToolHelp id={ViewerHelpSection.Overview} content={VIEWER_EXPORT_HELP} />}
      filename={snapshot.name}
      busy={busy}
      ready={ready}
      error={snapshot.error}
      onOpen={(file) => {
        void loadViewerPreview();
        return manager.open(file);
      }}
      onExample={() => {
        void loadViewerPreview();
        return manager.openExample();
      }}
      onReset={() => manager.clear()}
      flow={{
        exportDisabled: !ready || snapshot.exporting || snapshot.openingEditor,
        editMore: {
          run: () => void manager.openEditor(),
          disabled: snapshot.openingEditor,
          label: t("Edit this file in Xprite"),
        },
        exportFormats: [
          {
            id: "gif",
            label: t("Export animation (.gif)"),
            disabled: !snapshot.animated,
            run: () => void manager.exportFile(ViewerExportFormat.Gif),
          },
          {
            id: "png",
            label: t("Export current frame (.png)"),
            run: () => void manager.exportFile(ViewerExportFormat.Png),
          },
        ],
      }}
    >
      {ready && (
        <Suspense fallback={null}>
          <LazyViewerPreview key={snapshot.name} manager={manager} snapshot={snapshot} />
        </Suspense>
      )}
    </FileToolShell>
  );
}
