import { useEffect, useState } from "react";

import type { UiMessageKey } from "$/i18n";
import { useCanvasInputController } from "$/managers/input/canvas-input-context";
import { FingerMode } from "$/managers/input/controllers/pointer-controller";
import { useOptionalEditorRuntimeManagerContext } from "$/managers/workspace/editor-runtime-context";

const INPUT_MODE_NOTICE_DURATION_MS = 2500;
const TOUCH_GESTURE_NOTICE_DURATION_MS = 1400;

export interface ActiveInputNotice {
  key: UiMessageKey;
  values?: Record<string, string | number>;
  durationMs: number;
  id: number;
}

/** Announce drawing policy changes and tactile touch-gesture confirmations. */
export function useInputModeNotice() {
  const controller = useCanvasInputController();
  const runtime = useOptionalEditorRuntimeManagerContext();
  const [notice, setNotice] = useState<ActiveInputNotice | null>(null);

  useEffect(() => {
    let sequence = 1;
    return controller?.subscribeFingerMode(() => {
      const snapshot = controller.getSnapshot();
      setNotice({
        id: -sequence++,
        durationMs: INPUT_MODE_NOTICE_DURATION_MS,
        key:
          snapshot.fingerMode === FingerMode.Auto && snapshot.penDetected
            ? "ui.input.mode.pen.detected"
            : snapshot.effectiveFingerMode === FingerMode.Cursor
              ? "ui.input.mode.finger.cursor"
              : snapshot.effectiveFingerMode === FingerMode.Pan
                ? "ui.input.mode.finger.pan"
                : "ui.input.mode.finger.draw",
      });
    });
  }, [controller]);

  useEffect(() => {
    if (!runtime) return;
    let lastId = runtime.uiStore.getState().touchGestureNotice?.id ?? 0;
    return runtime.uiStore.subscribe((state) => {
      const next = state.touchGestureNotice;
      if (!next || next.id === lastId) return;
      lastId = next.id;
      setNotice({
        id: next.id,
        key: next.key,
        values: next.values,
        durationMs: TOUCH_GESTURE_NOTICE_DURATION_MS,
      });
    });
  }, [runtime]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setNotice((current) => (current?.id === notice.id ? null : current));
      if (notice.id > 0) runtime?.uiStore.getState().clearTouchGestureNotice(notice.id);
    }, notice.durationMs);
    return () => clearTimeout(timer);
  }, [notice, runtime]);

  return notice ? { key: notice.key, values: notice.values } : null;
}
