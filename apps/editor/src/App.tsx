import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createBrowserAiPixelator } from "$/adapters/pixelation/browser-ai-pixelation";
import { createBrowserEditorHostPorts } from "$/adapters/platform/browser-editor-host";
import { createBrowserPwaPort } from "$/adapters/pwa/browser-pwa";
import { createBrowserReplayPort } from "$/adapters/replay/browser-replay";
import { BrowserReplayStorage } from "$/adapters/replay/browser-replay-storage";
import { DEFAULT_PROJECT_DATABASE_NAME } from "$/adapters/storage/project-storage/indexeddb";
import { RecoverySettingsStore } from "$/adapters/storage/recovery-settings-store";
import { EditorSurface } from "$/components/canvas/editor-surface";
import { ReplayHost } from "$/components/replay/replay-host";
import { editorUiTheme } from "$/components/shared/editor-themes";
import { EditorStartup } from "$/components/shell/editor-startup";
import { EditorView, preloadDocumentStage } from "$/components/shell/editor-view";
import { PwaNotifications } from "$/components/shell/pwa";
import { ColorProfileProvider } from "$/components/tools/color-profile";
import { currentUiLanguage, targetUiLanguage, tUi, tUiSource, useUiLanguage } from "$/i18n";
import { ColorSourcesProvider } from "$/managers/colors/color-sources";
import { useDiagnosticsPort } from "$/managers/diagnostics/diagnostics-context";
import { EditorProvider } from "$/managers/editor/editor-state-manager";
import { createEditorUiStore } from "$/managers/editor/editor-ui-store";
import type { EditorTab } from "$/managers/editor/editor-ui-store";
import {
  automaticViewTransition,
  EditorViewChangeReason,
} from "$/managers/editor/editor-view-transition";
import { ExporterRegistry } from "$/managers/files/exporter-registry";
import { ExporterRegistryProvider } from "$/managers/files/exporter-registry-context";
import { PROJECT_SHARE_LIMITS } from "$/managers/files/sharing-policy";
import { AiPixelationProvider } from "$/managers/import/ai-pixelation-provider";
import { CanvasInputProvider } from "$/managers/input/canvas-input-context";
import { useWheelDevicePreferences } from "$/managers/input/use-wheel-device-preferences";
import { WheelDeviceProvider } from "$/managers/input/wheel-device-context";
import { NormalMapProcessingProvider } from "$/managers/normal-maps/processing-context";
import { PhaseProcessingProvider } from "$/managers/phase/processing-context";
import { EditorPlatformProvider } from "$/managers/platform/editor-platform-context";
import { AGENT_DOCUMENTATION_FILE, AGENT_GLOBAL_NAME } from "$/managers/ports/agent-tools";
import { DiagnosticSource, type DiagnosticsPort } from "$/managers/ports/diagnostics";
import type {
  EditorHostFactory,
  EditorHostPorts,
  EditorInitialProject,
} from "$/managers/ports/editor-host";
import type { NormalMapProcessingPort } from "$/managers/ports/normal-map-processing";
import type { PhaseProcessingPort } from "$/managers/ports/phase-processing";
import type { PwaPort } from "$/managers/ports/pwa";
import { PwaProvider } from "$/managers/pwa/pwa-context";
import { PwaManager } from "$/managers/pwa/pwa-manager";
import { ReplayProvider } from "$/managers/replay/replay-context";
import { ReplayManager } from "$/managers/replay/replay-manager";
import { EditorChromePreferencesManager } from "$/managers/shell/editor-chrome-preferences";
import { EditorChromePreferencesProvider } from "$/managers/shell/editor-chrome-preferences-context";
import { ProjectRepository } from "$/managers/storage/project-repository";
import { reportingSessionPorts } from "$/managers/telemetry/reporting-session-ports";
import { useTelemetry } from "$/managers/telemetry/telemetry-context";
import type { TelemetryManager } from "$/managers/telemetry/telemetry-manager";
import { FontCatalogProvider } from "$/managers/tools/font-catalog-context";
import { FontCatalogManager } from "$/managers/tools/font-catalog-manager";
import { DocumentWorkspace } from "$/managers/workspace/document-workspace";
import { EditorRuntimeManagerProvider } from "$/managers/workspace/editor-runtime-context";
import { useEditorRuntime } from "$/managers/workspace/use-editor-runtime";
import { WorkspaceLifetime } from "$/managers/workspace/workspace-lifetime";
import { WorkspaceRecovery } from "$/managers/workspace/workspace-recovery";
import { randomId } from "@xprite/bedrock/browser/runtime-crypto";
import {
  AppearanceMode,
  type AppearanceTheme,
  type ResolvedAppearance,
} from "@xprite/editor-ui/appearance";
import { asepriteTheme, UiColorScheme, UIProvider, useSystemColorScheme } from "@xprite/ui";
import { preloadUiAssets } from "@xprite/ui/assets";

const PROJECT_DATABASE_NAME = DEFAULT_PROJECT_DATABASE_NAME;
const EMBEDDED_HOST_ENABLED = "true";
const defaultHostFactory =
  import.meta.env.VITE_EMBEDDED_HOST === EMBEDDED_HOST_ENABLED
    ? undefined
    : createBrowserEditorHostPorts;

function createLazyNormalMapProcessor(): NormalMapProcessingPort {
  let disposed = false;
  let instance: NormalMapProcessingPort | null = null;
  let loading: Promise<NormalMapProcessingPort> | null = null;
  const load = () => {
    if (disposed) return Promise.reject(new Error("Normal map processing is closed"));
    return (loading ??= import("$/adapters/workers/normal-map-client").then(
      ({ createBrowserNormalMapProcessor }) => {
        const created = createBrowserNormalMapProcessor();
        if (disposed) {
          created.dispose();
          throw new Error("Normal map processing is closed");
        }
        instance = created;
        return created;
      },
      (error: unknown) => {
        loading = null;
        throw error;
      },
    ));
  };
  return {
    process: (input) => load().then((processor) => processor.process(input)),
    dispose: () => {
      disposed = true;
      instance?.dispose();
      instance = null;
    },
  };
}

function createLazyPhaseProcessor(): PhaseProcessingPort {
  let disposed = false;
  let instance: PhaseProcessingPort | null = null;
  let loading: Promise<PhaseProcessingPort> | null = null;
  const load = () => {
    if (disposed) return Promise.reject(new Error("Phase processing is closed"));
    return (loading ??= import("$/adapters/workers/phase-client").then(
      ({ createBrowserPhaseProcessor }) => {
        const created = createBrowserPhaseProcessor();
        if (disposed) {
          created.dispose();
          throw new Error("Phase processing is closed");
        }
        instance = created;
        return created;
      },
      (error: unknown) => {
        loading = null;
        throw error;
      },
    ));
  };
  return {
    bake: (input) => load().then((processor) => processor.bake(input)),
    evaluate: (options) => load().then((processor) => processor.evaluate(options)),
    readMaps: () => load().then((processor) => processor.readMaps()),
    dispose: () => {
      disposed = true;
      instance?.dispose();
      instance = null;
    },
  };
}

const loadBrowserNormalMapLightRenderer = () =>
  import("$/adapters/rendering/normal-map-light-renderer").then(
    ({ createBrowserNormalMapLightRenderer }) => createBrowserNormalMapLightRenderer,
  );

const loadBrowserPhaseWebGLRenderer = () =>
  import("$/adapters/rendering/phase-webgl-renderer").then(
    ({ createBrowserPhaseWebGLRenderer }) => createBrowserPhaseWebGLRenderer,
  );

function createEditorWorkspace(
  host: EditorHostPorts,
  diagnostics: DiagnosticsPort,
  telemetry: TelemetryManager,
) {
  const createId = randomId;
  const platform = host.platform;
  const codec = host.createCodec();
  const recovery = new WorkspaceRecovery({
    repository: new ProjectRepository(host.createProjectStorage()),
    codec,
    settingsStore: new RecoverySettingsStore(PROJECT_DATABASE_NAME, platform.preferences),
    createId,
    inputDiagnostics: platform.canvasInput,
  });
  const workspace = new DocumentWorkspace({
    ports: reportingSessionPorts(host.createSessions(codec), telemetry),
    recovery,
    createId,
    preferenceStorage: platform.preferences,
    shortcutFiles: platform.shortcutFiles,
    primaryModifier: platform.input.primaryModifier,
    userPresetStorage: platform.userPresets,
    diagnostics,
    onSessionError: (reason, operation) =>
      diagnostics.capture(reason, DiagnosticSource.Session, { context: operation }),
  });
  diagnostics.setWorkspaceSnapshotProvider(() => workspace.getDiagnosticsSnapshot());
  telemetry.bindWorkspace(workspace);
  return workspace;
}

function EditorApplication({
  workspace,
  workspaceLifetime,
  uiStore,
  home,
  initialTab,
  initialProject,
  initialRecent,
}: {
  workspace: DocumentWorkspace;
  workspaceLifetime: WorkspaceLifetime;
  uiStore: ReturnType<typeof createEditorUiStore>;
  home: boolean;
  initialTab: EditorTab;
  initialProject?: Promise<EditorInitialProject | Error | null> | null;
  initialRecent?: string | null;
}) {
  const systemColorScheme = useSystemColorScheme();
  const systemAppearance =
    systemColorScheme === UiColorScheme.Dark ? AppearanceMode.Dark : AppearanceMode.Light;
  const preloadEditorUiAssets = useCallback(
    (appearance: ResolvedAppearance, theme: AppearanceTheme) => {
      const colorScheme =
        appearance === AppearanceMode.Dark ? UiColorScheme.Dark : UiColorScheme.Light;
      const uiTheme = editorUiTheme(theme);
      const targetLanguage = targetUiLanguage();
      const primary = preloadUiAssets(colorScheme, targetLanguage, uiTheme);
      // The text tool draws with the Aseprite font, whichever skin the interface uses;
      // warm it in the background after the active theme is ready.
      if (uiTheme !== asepriteTheme) {
        void primary.then(() =>
          preloadUiAssets(colorScheme, targetLanguage, asepriteTheme).catch(() => {}),
        );
      }
      return primary;
    },
    [],
  );
  const runtime = useEditorRuntime(
    workspace,
    systemAppearance,
    preloadEditorUiAssets,
    workspaceLifetime,
  );
  const telemetry = useTelemetry();
  const initialProjectImported = useRef(false);
  const wheelDevice = useWheelDevicePreferences();
  const [replay] = useState(
    () =>
      new ReplayManager(workspace, uiStore, createBrowserReplayPort(), new BrowserReplayStorage()),
  );

  useEffect(() => {
    if (runtime.startup !== "ready") return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void Promise.all([
      import("$/managers/agent/agent-tools-manager"),
      import("$/adapters/agent/browser-agent-tools"),
    ])
      .then(([{ AgentToolsManager }, { createBrowserAgentToolsPort }]) => {
        if (cancelled) return;
        const agent = new AgentToolsManager(
          workspace,
          createBrowserAgentToolsPort(),
          (transition) => uiStore.getState().setTab("document", transition),
        );
        stop = agent.start();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [runtime.startup, workspace, uiStore]);

  const [initialProjectPending, setInitialProjectPending] = useState(Boolean(initialProject));
  const [initialRecentPending, setInitialRecentPending] = useState(Boolean(initialRecent));

  useEffect(() => {
    if (runtime.startup !== "ready" || !initialProject || initialProjectImported.current) return;
    let cancelled = false;
    void initialProject
      .then((result) => {
        if (cancelled || initialProjectImported.current) return;
        initialProjectImported.current = true;
        if (result instanceof Error) workspace.active.session.reportError(result);
        else if (result) {
          workspace.createDocumentFromProject(result.project, result.name);
          uiStore
            .getState()
            .setTab("document", automaticViewTransition(EditorViewChangeReason.DocumentOpened));
        }
      })
      .catch((reason) => {
        if (cancelled || initialProjectImported.current) return;
        initialProjectImported.current = true;
        workspace.active.session.reportError(reason);
      })
      .finally(() => {
        if (!cancelled) setInitialProjectPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [runtime.startup, initialProject, workspace, uiStore]);

  const initialRecentOpened = useRef(false);
  useEffect(() => {
    if (runtime.startup !== "ready" || !initialRecent || initialRecentOpened.current) return;
    initialRecentOpened.current = true;
    const opening = workspace.openRecent(initialRecent);
    if (workspace.getSnapshot().tabs.length > 0 && workspace.isRecentFileOpen(initialRecent)) {
      uiStore
        .getState()
        .setTab("document", automaticViewTransition(EditorViewChangeReason.DocumentOpened));
    }
    void opening
      .then((opened) => {
        if (opened)
          uiStore
            .getState()
            .setTab("document", automaticViewTransition(EditorViewChangeReason.DocumentOpened));
      })
      .catch((reason) => {
        workspace.active.session.reportError(reason);
      })
      .finally(() => {
        setInitialRecentPending(false);
      });
  }, [runtime.startup, initialRecent, workspace, uiStore]);

  useEffect(() => {
    if (initialTab === "document" || initialProject || initialRecent) {
      void preloadDocumentStage().catch(() => {});
    }
  }, [initialTab, initialProject, initialRecent]);

  useEffect(() => {
    if (runtime.startup === "ready") {
      telemetry.markReady({
        appearance_mode: runtime.appearanceMode,
        appearance_theme: runtime.appearanceTheme,
        flash_layer: workspace.getEditorPreferences().flashLayer,
      });
    }
  }, [runtime.startup, runtime.appearanceMode, runtime.appearanceTheme, workspace, telemetry]);

  useEffect(() => {
    if (
      runtime.startup === "ready" &&
      !initialProjectPending &&
      !initialRecentPending &&
      runtime.workspaceSnapshot.tabs.length === 0
    )
      uiStore
        .getState()
        .openTab("home", automaticViewTransition(EditorViewChangeReason.NoDocuments));
  }, [
    runtime.startup,
    initialProjectPending,
    initialRecentPending,
    runtime.workspaceSnapshot.tabs.length,
    uiStore,
  ]);

  const language = currentUiLanguage();
  const content = useMemo(
    () => (
      <EditorRuntimeManagerProvider
        value={{
          workspace,
          active: runtime.active,
          uiStore,
        }}
      >
        <WheelDeviceProvider {...wheelDevice}>
          <CanvasInputProvider controller={workspace.inputController}>
            <UIProvider
              colorScheme={
                runtime.appearance === AppearanceMode.Dark
                  ? UiColorScheme.Dark
                  : UiColorScheme.Light
              }
              theme={editorUiTheme(runtime.appearanceTheme)}
              language={language}
              translateKey={(key) => tUi(key as Parameters<typeof tUi>[0])}
              translateSource={tUiSource}
            >
              <ColorProfileProvider profile={runtime.colorProfile}>
                <ColorSourcesProvider>
                  <EditorProvider
                    core={runtime.active.core}
                    initialTab={initialTab}
                    uiStore={uiStore}
                  >
                    <ReplayProvider manager={replay}>
                      <EditorSurface
                        label={tUi("ui.pixel.editor.browser.use", {
                          api: `window.${AGENT_GLOBAL_NAME}`,
                          path: `${import.meta.env.BASE_URL}${AGENT_DOCUMENTATION_FILE}`,
                        })}
                      >
                        <EditorView
                          home={home}
                          appearanceMode={runtime.appearanceMode}
                          onAppearanceModeChange={runtime.changeAppearanceMode}
                          persistAppearanceMode={runtime.persistAppearanceMode}
                          appearanceTheme={runtime.appearanceTheme}
                          onAppearanceThemeChange={runtime.changeAppearanceTheme}
                          persistAppearanceTheme={runtime.persistAppearanceTheme}
                        />
                        <PwaNotifications />
                        <ReplayHost />
                      </EditorSurface>
                    </ReplayProvider>
                  </EditorProvider>
                </ColorSourcesProvider>
              </ColorProfileProvider>
            </UIProvider>
          </CanvasInputProvider>
        </WheelDeviceProvider>
      </EditorRuntimeManagerProvider>
    ),
    [
      workspace,
      replay,
      uiStore,
      home,
      initialTab,
      language,
      runtime.active,
      runtime.appearance,
      runtime.colorProfile,
      runtime.appearanceMode,
      runtime.changeAppearanceMode,
      runtime.persistAppearanceMode,
      runtime.appearanceTheme,
      runtime.changeAppearanceTheme,
      runtime.persistAppearanceTheme,
      wheelDevice.device,
      wheelDevice.detected,
      wheelDevice.setDevice,
      wheelDevice.reportDetected,
    ],
  );
  return runtime.startup === "ready" ? content : <EditorStartup state={runtime.startup} />;
}

export default function App({
  createHost,
  workspaceLifetime: suppliedWorkspaceLifetime,
  pwaPort: suppliedPwaPort,
}: {
  createHost?: EditorHostFactory;
  workspaceLifetime?: WorkspaceLifetime;
  pwaPort?: PwaPort;
} = {}) {
  useUiLanguage();
  const diagnostics = useDiagnosticsPort();
  const telemetry = useTelemetry();
  const [workspaceLifetime] = useState(() => suppliedWorkspaceLifetime ?? new WorkspaceLifetime());
  const [host] = useState(() => {
    const factory = createHost ?? defaultHostFactory;
    if (!factory) throw new Error("Editor host is required for this build target");
    return factory(diagnostics);
  });
  const platform = host.platform;
  const [initialProject, setInitialProject] = useState<Promise<
    EditorInitialProject | Error | null
  > | null>(null);
  const [initialRecent, setInitialRecent] = useState<string | null>(null);
  const initialProjectRequested = useRef(false);
  useEffect(() => {
    if (initialProjectRequested.current) return;
    initialProjectRequested.current = true;
    setInitialRecent(host.takeInitialRecent?.() ?? null);
    const incoming = host.takeInitialProject?.(PROJECT_SHARE_LIMITS);
    if (incoming)
      setInitialProject(
        incoming.catch((reason: unknown) =>
          reason instanceof Error ? reason : new Error("Unable to open the viewer file."),
        ),
      );
  }, [host]);
  const [chromePreferences] = useState(
    () =>
      new EditorChromePreferencesManager(
        platform.preferences,
        platform.input.keyboardLikelyAvailable,
      ),
  );
  const home = chromePreferences.getSnapshot().showHomeTabOnStart;
  const initialTab: EditorTab = home ? "home" : "document";
  const [workspace] = useState(() => createEditorWorkspace(host, diagnostics, telemetry));
  const [pwa] = useState(
    () =>
      new PwaManager({
        port:
          suppliedPwaPort ??
          createBrowserPwaPort({ enabled: false, baseUrl: import.meta.env.BASE_URL }),
        preferences: platform.preferences,
      }),
  );
  useEffect(() => pwa.start(), [pwa]);
  const exporters = useMemo(
    () =>
      ExporterRegistry.lazy(() =>
        import("$/components/dialogs/export-dialog/exporters").then(
          (module) => module.defaultExporters,
        ),
      ),
    [],
  );
  const [fontCatalog] = useState(() => new FontCatalogManager(platform.font.localFonts));
  useEffect(() => fontCatalog.start(), [fontCatalog]);
  const [uiStore] = useState(() =>
    createEditorUiStore(initialTab, platform.preferences, platform.navigation.location?.read()),
  );

  return (
    <ExporterRegistryProvider registry={exporters}>
      <EditorPlatformProvider ports={platform}>
        <NormalMapProcessingProvider
          createProcessor={createLazyNormalMapProcessor}
          loadLightRenderer={loadBrowserNormalMapLightRenderer}
        >
          <PhaseProcessingProvider
            createProcessor={createLazyPhaseProcessor}
            loadWebGLRenderer={loadBrowserPhaseWebGLRenderer}
          >
            <AiPixelationProvider createPixelator={createBrowserAiPixelator}>
              <FontCatalogProvider manager={fontCatalog}>
                <EditorChromePreferencesProvider manager={chromePreferences}>
                  <PwaProvider manager={pwa}>
                    <EditorApplication
                      workspace={workspace}
                      workspaceLifetime={workspaceLifetime}
                      uiStore={uiStore}
                      home={home}
                      initialTab={initialTab}
                      initialProject={initialProject}
                      initialRecent={initialRecent}
                    />
                  </PwaProvider>
                </EditorChromePreferencesProvider>
              </FontCatalogProvider>
            </AiPixelationProvider>
          </PhaseProcessingProvider>
        </NormalMapProcessingProvider>
      </EditorPlatformProvider>
    </ExporterRegistryProvider>
  );
}
