export const MAX_DIAGNOSTIC_RECORDS = 200;
export const DIAGNOSTIC_RETENTION_DAYS = 7;

export enum PwaDiagnosticStage {
  Register = "register",
  Activation = "activation",
  Status = "status",
  Prepare = "prepare",
  Update = "update",
  Install = "install",
  Persistence = "persistence",
  /** A build resource the worker could not fetch or verify. */
  Fetch = "fetch",
  /** A lazily loaded build chunk that failed to load in this page. */
  Chunk = "chunk",
}

export enum PwaFailure {
  Timeout = "timeout",
  InvalidResponse = "invalid-response",
  MessageError = "message-error",
  PostMessage = "post-message",
  CacheNotReady = "cache-not-ready",
  NoWorker = "no-worker",
  Integrity = "integrity",
  Network = "network",
  HttpStatus = "http-status",
  ChunkLoad = "chunk-load",
}

export enum FileWriteStage {
  Permission = "permission",
  Write = "write",
}

export enum GlobalErrorStage {
  WindowError = "window-error",
}

export enum GlobalErrorScriptKind {
  Asset = "asset",
  SameOriginScript = "same-origin-script",
  DocumentUrl = "document-url",
  External = "external",
  Unknown = "unknown",
}

export enum ImportRejectionReason {
  UnsupportedFormat = "unsupported-format",
  EmptyFile = "empty-file",
  InvalidAsepriteHeader = "invalid-aseprite-header",
}

/**
 * The user declined write access to a file they opened. The editor tells them; it is their
 * choice, not a defect, so it is kept in local diagnostics but not reported as an exception.
 */
export const FILE_WRITE_PERMISSION_ERROR_NAME = "FileWritePermissionError";

/**
 * The user selected an empty file or a format this browser cannot decode as a project or image.
 * The editor tells them; it is expected user input, not a defect, so it stays in local diagnostics
 * and is recorded as an expected operation outcome instead of an exception.
 */
export const UNSUPPORTED_IMPORT_FILE_ERROR_NAME = "UnsupportedImportFileError";

export const ASEPRITE_CODEC_ERROR_NAME = "AsepriteCodecError";

export enum DiagnosticSource {
  ReactBoundary = "react-boundary",
  GlobalError = "global-error",
  UnhandledRejection = "unhandled-rejection",
  ServiceWorker = "service-worker",
  Session = "session",
  ImportWorker = "import-worker",
  RecoveryWorker = "recovery-worker",
  Workspace = "workspace",
}

export enum WorkspaceDiagnosticAction {
  WorkspaceReady = "workspace-ready",
  DocumentCreated = "document-created",
  SourceImportStarted = "source-import-started",
  SourceImportCompleted = "source-import-completed",
  BrowserProjectOpened = "browser-project-opened",
  ProjectRecovered = "project-recovered",
  RecentImageOpened = "recent-image-opened",
  ClosedDocumentReopened = "closed-document-reopened",
  DocumentClosed = "document-closed",
  BrowserProjectSaved = "browser-project-saved",
  BrowserProjectSavedAs = "browser-project-saved-as",
  InteractionBlocked = "interaction-blocked",
}

export enum InteractionBlocker {
  AboutDialog = "about-dialog",
  SupportDialog = "support-dialog",
  FeedbackDialog = "feedback-dialog",
  InputDialog = "input-dialog",
  NewTilemapDialog = "new-tilemap-dialog",
  PreferencesDialog = "preferences-dialog",
  SaveAsDialog = "save-as-dialog",
  NewDocumentDialog = "new-document-dialog",
  DuplicateSpriteDialog = "duplicate-sprite-dialog",
  KeyboardShortcutsDialog = "keyboard-shortcuts-dialog",
  OutputDialog = "output-dialog",
  DeleteRecoveryDialog = "delete-recovery-dialog",
  DeleteBrowserCopyDialog = "delete-browser-copy-dialog",
  SequenceImportDialog = "sequence-import-dialog",
  VideoImportDialog = "video-import-dialog",
  ImportConfirmation = "import-confirmation",
  ReplacementConfirmation = "replacement-confirmation",
  ErrorDialog = "error-dialog",
  ExitConfirmation = "exit-confirmation",
  ExportBusy = "export-busy",
  SaveAsBusy = "save-as-busy",
  RecoveryBusy = "recovery-busy",
  ClosingSaveBusy = "closing-save-busy",
  ImportBatch = "import-batch",
  SessionBusy = "session-busy",
  SessionSaving = "session-saving",
  SessionPromptError = "session-prompt-error",
  SessionPromptReplacement = "session-prompt-replacement",
  SessionPromptPixelation = "session-prompt-pixelation",
  SessionUnavailable = "session-unavailable",
}

export interface WorkspaceDiagnosticEvent {
  readonly action: WorkspaceDiagnosticAction;
  readonly blockers?: readonly InteractionBlocker[];
  readonly slotId?: string;
  readonly projectId?: string;
  readonly previousProjectId?: string;
  readonly recentId?: string;
  readonly documentName?: string;
  readonly width?: number;
  readonly height?: number;
  readonly result?: string;
}

interface WorkspaceDiagnosticOpenDocument {
  readonly slotId: string;
  readonly projectId: string | null;
  readonly documentName: string;
  readonly width: number;
  readonly height: number;
  readonly active: boolean;
  readonly modified: boolean;
}

export interface BrowserProjectDiagnosticEntry {
  readonly projectId: string;
  readonly name: string;
  readonly updatedAt: number;
  readonly width: number;
  readonly height: number;
  readonly storageBackend: string;
  readonly isOpen: boolean;
  readonly slotId?: string;
  readonly lastSlotId?: string;
}

export interface WorkspaceDiagnosticSnapshot {
  readonly activeSlotId: string;
  readonly openDocuments: readonly WorkspaceDiagnosticOpenDocument[];
  readonly browserProjects: readonly BrowserProjectDiagnosticEntry[];
  readonly duplicateNameGroups: readonly {
    readonly name: string;
    readonly count: number;
    readonly projectIds: readonly string[];
  }[];
}

export interface DiagnosticRecord {
  readonly id: string;
  readonly timestamp: number;
  readonly source: DiagnosticSource;
  readonly name: string;
  readonly message: string;
  readonly stack?: string;
  readonly componentStack?: string;
  readonly context?: string;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly workspaceEvent?: WorkspaceDiagnosticEvent;
}

export interface DiagnosticCaptureDetails {
  context?: string;
  componentStack?: string;
  details?: Readonly<Record<string, unknown>>;
}

export interface RuntimeCapabilitySnapshot {
  readonly openFilePicker: boolean;
  readonly saveFilePicker: boolean;
  readonly opfs: boolean;
  readonly indexedDb: boolean;
  readonly workers: boolean;
  readonly compressionStream: boolean;
  readonly offscreenCanvas: boolean;
  readonly imageBitmap: boolean;
}

/** Local diagnostic capture and export capability supplied by the browser adapter. */
export interface DiagnosticsPort {
  capture(reason: unknown, source: DiagnosticSource, details?: DiagnosticCaptureDetails): void;
  recordWorkspaceEvent(event: WorkspaceDiagnosticEvent): void;
  setWorkspaceSnapshotProvider(provider: (() => Promise<WorkspaceDiagnosticSnapshot>) | null): void;
  getRuntimeCapabilities(): RuntimeCapabilitySnapshot;
  getRecent(): Promise<readonly DiagnosticRecord[]>;
  clear(): Promise<void>;
  exportLogs(): Promise<number>;
  /** Hosts without file downloads may supply a report for an in-page viewer. */
  readReport?(): Promise<string>;
}

/** Fixed, privacy-safe outcomes of a single same-origin worker-script probe. */
export enum PwaScriptProbeOutcome {
  Http = "http",
  Redirect = "redirect",
  Network = "network",
  Timeout = "timeout",
  Cancelled = "cancelled",
  Offline = "offline",
  Unavailable = "unavailable",
}
