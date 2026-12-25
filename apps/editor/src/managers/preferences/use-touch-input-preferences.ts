import { useSyncExternalStore } from "react";

import { DEFAULT_TOUCH_INPUT_PREFERENCES } from "$/managers/preferences/touch-input-preferences";
import { useOptionalEditorRuntimeManagerContext } from "$/managers/workspace/editor-runtime-context";

const subscribeEmpty = () => () => {};
const getDefaults = () => DEFAULT_TOUCH_INPUT_PREFERENCES;
const getFalse = () => false;

/** Workspace preferences are canonical; components only read a stable snapshot. */
export function useTouchInputPreferences() {
  const runtime = useOptionalEditorRuntimeManagerContext();
  return useSyncExternalStore(
    runtime?.workspace.subscribe ?? subscribeEmpty,
    runtime?.workspace.getTouchInputPreferences ?? getDefaults,
    getDefaults,
  );
}

/** True only while an active touch/pen stroke is drawing and dimming is enabled. */
export function useTouchDrawingChromeDimmed() {
  const runtime = useOptionalEditorRuntimeManagerContext();
  const preferences = useTouchInputPreferences();
  const touchDrawing = useSyncExternalStore(
    runtime ? runtime.uiStore.subscribe : subscribeEmpty,
    () => runtime?.uiStore.getState().touchDrawing ?? false,
    getFalse,
  );
  return preferences.dimPanelsWhileDrawing && touchDrawing;
}
