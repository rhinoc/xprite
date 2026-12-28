import { useMemo } from "react";
import { useStore } from "zustand";

import { useEditorManagerContext } from "$/managers/editor/editor-state-manager";

export function useColorSelectorPreferences() {
  const { uiStore } = useEditorManagerContext();
  const preferences = useStore(uiStore, (state) => state.colorSelectorPreferences);
  const setPreferences = useStore(uiStore, (state) => state.setColorSelectorPreferences);
  return useMemo(
    () => ({
      ...preferences,
      setPreferences,
    }),
    [preferences, setPreferences],
  );
}
