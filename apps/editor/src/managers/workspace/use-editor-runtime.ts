import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { prepareUiLanguage } from "$/i18n";
import { useEditorPlatformPorts } from "$/managers/platform/editor-platform-context";
import {
  TelemetryFeature,
  TelemetryFeatureAction,
  TelemetryStartupStage,
  TelemetryStartupStatus,
} from "$/managers/ports/telemetry";
import { useTelemetry } from "$/managers/telemetry/telemetry-context";
import type { DocumentWorkspace } from "$/managers/workspace/document-workspace";
import type { WorkspaceLifetime } from "$/managers/workspace/workspace-lifetime";
import { workingColorProfile } from "@xprite/editor-core/color";
import {
  resolveAppearanceMode,
  readAppearanceMode,
  readAppearanceTheme,
  AppearanceMode,
  APPEARANCE_MODE_STORAGE_KEY,
  APPEARANCE_THEME_STORAGE_KEY,
  type AppearanceTheme,
  type ResolvedAppearance,
} from "@xprite/editor-ui/appearance";

export type EditorUiAssetsPreloader = (
  appearance: ResolvedAppearance,
  theme: AppearanceTheme,
) => Promise<unknown>;
export type EditorRuntimeStartup = "loading" | "ready" | "error";

/** Owns workspace startup, persistence flushing, and disposal for one editor app instance. */
export function useEditorRuntime(
  workspace: DocumentWorkspace,
  systemAppearanceMode: ResolvedAppearance,
  preloadUiAssets: EditorUiAssetsPreloader,
  workspaceLifetime: WorkspaceLifetime,
) {
  const platform = useEditorPlatformPorts();
  const telemetry = useTelemetry();
  if (!platform) throw new Error("Editor runtime requires platform ports");
  const { preferences: preferenceStorage } = platform;
  const workspaceSnapshot = useSyncExternalStore(
    workspace.subscribe,
    workspace.getSnapshot,
    workspace.getSnapshot,
  );
  const active = workspace.active;
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>(() =>
    readAppearanceMode(preferenceStorage),
  );
  const appearanceModeRef = useRef(appearanceMode);
  appearanceModeRef.current = appearanceMode;
  const resolvedAppearance = resolveAppearanceMode(appearanceMode, systemAppearanceMode);
  const appearance: ResolvedAppearance = resolvedAppearance;
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;
  const [appearanceTheme, setAppearanceTheme] = useState<AppearanceTheme>(() =>
    readAppearanceTheme(preferenceStorage),
  );
  const themeRef = useRef(appearanceTheme);
  themeRef.current = appearanceTheme;
  const committedThemeRef = useRef(appearanceTheme);
  const changeAppearanceMode = useCallback((mode: AppearanceMode) => setAppearanceMode(mode), []);
  const changeAppearanceTheme = useCallback(
    (theme: AppearanceTheme) => setAppearanceTheme(theme),
    [],
  );
  const persistAppearanceMode = useCallback(
    (mode: AppearanceMode) => {
      appearanceModeRef.current = mode;
      try {
        preferenceStorage.setItem(APPEARANCE_MODE_STORAGE_KEY, mode);
      } catch {
        /* Keep the in-session preference. */
      }
    },
    [preferenceStorage],
  );
  const persistAppearanceTheme = useCallback(
    (theme: AppearanceTheme) => {
      const changed = theme !== committedThemeRef.current;
      committedThemeRef.current = theme;
      try {
        preferenceStorage.setItem(APPEARANCE_THEME_STORAGE_KEY, theme);
      } catch {
        /* Keep the in-session preference. */
      }
      if (changed) {
        telemetry.featureUsed(TelemetryFeature.Theme, TelemetryFeatureAction.Select, {
          theme,
          appearance_mode: appearanceModeRef.current,
        });
      }
    },
    [preferenceStorage, telemetry],
  );
  const colorProfile = useSyncExternalStore(
    active.core.subscribe,
    () => workingColorProfile(active.core.getSnapshot().document?.timeline),
    () => undefined,
  );
  const [startup, setStartup] = useState<EditorRuntimeStartup>("loading");

  useEffect(() => {
    let live = true;
    void preloadUiAssets(appearance, appearanceTheme).then(
      () => {
        if (live) active.core.canvas.setView({ appearance });
      },
      (reason) => {
        if (live) active.session.reportError(reason);
      },
    );
    return () => {
      live = false;
    };
  }, [active.core, active.session, preloadUiAssets, appearance, appearanceTheme]);

  const lifetime = useRef(0);
  useEffect(() => {
    const generation = ++lifetime.current;
    let live = true;
    telemetry.startup(TelemetryStartupStage.Workspace, TelemetryStartupStatus.Started);
    telemetry.startup(TelemetryStartupStage.UiAssets, TelemetryStartupStatus.Started);
    const assets = preloadUiAssets(appearanceRef.current, themeRef.current).catch((reason) => {
      if (live) telemetry.startup(TelemetryStartupStage.UiAssets, TelemetryStartupStatus.Failed);
      throw reason;
    });
    const initialized = workspaceLifetime.initialize(workspace).then(
      () => {
        if (live)
          telemetry.startup(TelemetryStartupStage.Workspace, TelemetryStartupStatus.Completed);
      },
      (reason) => {
        if (live) telemetry.startup(TelemetryStartupStage.Workspace, TelemetryStartupStatus.Failed);
        throw reason;
      },
    );
    void Promise.all([prepareUiLanguage(), initialized, assets])
      .then(async () => {
        let readyAppearance = appearanceRef.current;
        let readyTheme = themeRef.current;
        try {
          do {
            await preloadUiAssets(readyAppearance, readyTheme);
            if (readyAppearance === appearanceRef.current && readyTheme === themeRef.current) break;
            readyAppearance = appearanceRef.current;
            readyTheme = themeRef.current;
          } while (live);
        } catch (reason) {
          if (live)
            telemetry.startup(TelemetryStartupStage.UiAssets, TelemetryStartupStatus.Failed);
          throw reason;
        }
        if (live) {
          telemetry.startup(TelemetryStartupStage.UiAssets, TelemetryStartupStatus.Completed);
          workspace.active.core.canvas.setView({ appearance: readyAppearance });
          setStartup("ready");
          workspace.startBackgroundInitialization();
        }
      })
      .catch((reason) => {
        if (!live) return;
        workspace.active.session.reportError(reason);
        setStartup("error");
      });
    return () => {
      live = false;
      queueMicrotask(() => {
        if (lifetime.current === generation) void workspaceLifetime.retire(workspace);
      });
    };
  }, [preloadUiAssets, workspace, workspaceLifetime, telemetry]);

  useEffect(() => {
    const flush = () => {
      void workspace.flushRecovery().catch(() => {});
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [workspace]);

  return {
    workspace,
    workspaceSnapshot,
    active,
    colorProfile,
    startup,
    appearanceMode,
    systemAppearance: systemAppearanceMode,
    resolvedAppearance,
    appearance,
    appearanceTheme,
    changeAppearanceMode,
    changeAppearanceTheme,
    persistAppearanceMode,
    persistAppearanceTheme,
  };
}
