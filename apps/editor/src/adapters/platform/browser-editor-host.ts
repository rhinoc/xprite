import { rememberEditorImport, takeFilesRecent } from "$/adapters/files/files-library";
import { createBrowserEditorPlatformPorts } from "$/adapters/platform/browser-editor-platform";
import { BrowserSessionPorts } from "$/adapters/session/browser-session-ports";
import { DEFAULT_FILE_HANDLES_DATABASE_NAME } from "$/adapters/storage/indexeddb/file-handles";
import { DEFAULT_RECENT_DATABASE_NAME } from "$/adapters/storage/indexeddb/recents";
import { createBrowserProjectStorage } from "$/adapters/storage/project-storage";
import { DEFAULT_PROJECT_DATABASE_NAME } from "$/adapters/storage/project-storage/indexeddb";
import { takeViewerProject } from "$/adapters/viewer/editor-transfer";
import { RecoveryCodecClient } from "$/adapters/workers/recovery-codec-client";
import { DiagnosticSource } from "$/managers/ports/diagnostics";
import type { EditorHostFactory, EditorInitialProject } from "$/managers/ports/editor-host";
import type { ShareLimits } from "$/managers/ports/sharing";

// Keep the URL hash prefix local so startup does not statically pull the sharing/QR codec.
const SHARE_FRAGMENT_PREFIX = "#share=";

function takeSharedProjectIfPresent(
  limits: ShareLimits,
): Promise<EditorInitialProject | null> | null {
  if (typeof window === "undefined" || !window.location.hash.startsWith(SHARE_FRAGMENT_PREFIX))
    return null;
  return import("$/adapters/sharing/browser-project-sharing").then(
    ({ takeSharedProject }) => takeSharedProject(limits) ?? null,
  );
}

export const createBrowserEditorHostPorts: EditorHostFactory = (diagnostics) => ({
  takeInitialProject: (limits) => takeSharedProjectIfPresent(limits) ?? takeViewerProject(),
  takeInitialRecent: takeFilesRecent,
  platform: createBrowserEditorPlatformPorts(),
  createSessions: (codec) =>
    new BrowserSessionPorts({
      databaseName: DEFAULT_RECENT_DATABASE_NAME,
      fileHandleDatabaseName: DEFAULT_FILE_HANDLES_DATABASE_NAME,
      diagnostics,
      codec: codec instanceof RecoveryCodecClient ? codec : undefined,
      onImportFile: (file) => void rememberEditorImport(file),
    }),
  createProjectStorage: () =>
    createBrowserProjectStorage({ databaseName: DEFAULT_PROJECT_DATABASE_NAME }),
  createCodec: () =>
    new RecoveryCodecClient({
      onFatalError: (error) => diagnostics.capture(error, DiagnosticSource.RecoveryWorker),
    }),
});
