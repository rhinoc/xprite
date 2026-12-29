import type { PixelBuffer, Rgba } from "$/base/primitives";
import { createAsepriteSpriteProject } from "$/color/conversion";
import { syncTimeline } from "$/document/document";
import { cloneEditorProject, isImmutableEditorProject } from "$/document/project";
import { validateBitmapText } from "$/drawing/text/text";
import {
  isCommittedPersistenceSnapshot,
  projectFromCommittedPersistenceSnapshot,
} from "$/editor/persistence-snapshot";
import { RasterEditor } from "$/editor/RasterEditor";
import type { EditorSnapshot } from "$/editor/types";
import { rasterAnimationProject } from "$/import-export/image/animation";
import { resolvePixelatedProjectPalette } from "$/session/pixelated-frames-palette";
import {
  RecentImageStore,
  createBlankImage,
  type RecentImageStoreOptions,
} from "$/session/recent-images";
import type {
  EditorSessionPorts,
  EditorSessionSnapshot,
  SessionBatchImportRecipe,
  SessionProject,
  SessionSource,
  SessionInitialOptions,
  SessionSize,
  RecentIdentityPort,
  SessionWriteResult,
} from "$/session/types";
import { SessionOperation, SessionOutcome, SessionSaveIntent } from "$/session/types";
import {
  renderTimelineFrame,
  type SpriteTimeline,
  type TimelineCel,
  type TimelineFrame,
} from "$/timeline/timeline";
import type {
  PixelationSettings,
  PixelArtAnalysis,
  PixelGridAnalysis,
  PixelationSize,
  PixelArtClassification,
  PixelationAlgorithm,
  PixelationMode,
  PixelationMethod,
  PixelationDither,
  PaletteColorMode,
  LineGuideMode,
  CellColorPicker,
  OutlinePrepass,
} from "@xprite/pixelate";

const PIXEL_ART_LIKELY = "likely-pixel-art" as PixelArtClassification;
const PIXEL_ART_UNCERTAIN = "uncertain" as PixelArtClassification;
const PIXELATION_ALGORITHM_AUTO = "auto" as PixelationAlgorithm;
const PIXELATION_ALGORITHM_CUSTOM_SIZE = "custom-size" as PixelationAlgorithm;
const PIXELATION_ALGORITHM_RESIZE = "resize" as PixelationAlgorithm;
const PIXELATION_MODE_CONVERT = "convert" as PixelationMode;
const PIXELATION_MODE_RECOVER_GRID = "recover-grid" as PixelationMode;
const PIXELATION_METHOD_CRISP = "crisp" as PixelationMethod;
const PIXELATION_DITHER_NONE = "none" as PixelationDither;
const PALETTE_COLOR_MODE_FIXED = "fixed" as PaletteColorMode;
const LINE_GUIDE_MODE_REPLACE = "replace" as LineGuideMode;
const CELL_COLOR_PICKER_MOST_COMMON = "most-common" as CellColorPicker;
const CELL_COLOR_PICKER_CONTRAST = "contrast" as CellColorPicker;
const OUTLINE_PREPASS_NONE = "none" as OutlinePrepass;

type PixelateRuntimeModule = {
  pixelate: typeof import("@xprite/pixelate");
  defaultImportPixelationSettings: typeof import("$/import-export/image/import-pixelation-settings").defaultImportPixelationSettings;
};

let cachedPixelateRuntime: PixelateRuntimeModule | null = null;
let loadingPixelateRuntime: Promise<PixelateRuntimeModule> | null = null;

function loadPixelateRuntime(): Promise<PixelateRuntimeModule> {
  if (cachedPixelateRuntime) return Promise.resolve(cachedPixelateRuntime);
  return (loadingPixelateRuntime ??= Promise.all([
    import("@xprite/pixelate"),
    import("$/import-export/image/import-pixelation-settings"),
  ]).then(
    ([pixelate, importSettings]) => {
      cachedPixelateRuntime = {
        pixelate,
        defaultImportPixelationSettings: importSettings.defaultImportPixelationSettings,
      };
      return cachedPixelateRuntime;
    },
    (error: unknown) => {
      loadingPixelateRuntime = null;
      throw error;
    },
  ));
}

function initialIdlePixelationSettings(): PixelationSettings {
  return {
    mode: PIXELATION_MODE_CONVERT,
    reduceColors: true,
    outlineStrength: 50,
    kuwahara: true,
    prepass: OUTLINE_PREPASS_NONE,
    lineGuide: LINE_GUIDE_MODE_REPLACE,
    colorPicker: CELL_COLOR_PICKER_CONTRAST,
    autoGrid: true,
    gridCellWidth: 8,
    gridCellHeight: 8,
    targetWidth: 64,
    targetHeight: 64,
    maxColors: 18,
    method: PIXELATION_METHOD_CRISP,
    blockPicker: false,
    preserveDimensions: false,
    removeNoise: false,
    lockAspectRatio: true,
    dither: PIXELATION_DITHER_NONE,
    paletteColorMode: PALETTE_COLOR_MODE_FIXED,
    palette: null,
    paletteName: "",
  };
}

type Checkpoint = Pick<
  EditorSnapshot,
  | "pixelRevision"
  | "palette"
  | "floatingPaste"
  | "preview"
  | "dirty"
  | "inlineText"
  | "selectionTransform"
> & { layerState: string };
function layerState(state: EditorSnapshot) {
  const layer = state.document?.layer;
  return layer
    ? JSON.stringify([
        layer.name,
        layer.x,
        layer.y,
        layer.visible,
        layer.locked,
        layer.pixels.width,
        layer.pixels.height,
      ])
    : "";
}
interface Candidate {
  sourcePalette: readonly Rgba[];
  grid?: PixelGridAnalysis;
  recentIdentity?: string;
  recentAlias?: string;
  pixels: PixelBuffer;
  name: string;
  classification: PixelArtClassification;
  checkpoint: Checkpoint;
  project?: SessionProject;
}
type Replacement<S> =
  | { kind: "source"; source: SessionSource<S> }
  | { kind: "candidate"; candidate: Candidate }
  | { kind: "accepted"; candidate: Candidate; pixels: PixelBuffer; palette?: readonly Rgba[] }
  | { kind: "new"; size: SessionSize }
  | { kind: "recent"; id: string; name: string }
  | { kind: "close"; exit: boolean };
const RGBA_CHANNELS = 4;
function padCelToCanvas(
  pixels: PixelBuffer,
  x: number,
  y: number,
  canvasWidth: number,
  canvasHeight: number,
): PixelBuffer {
  if (x === 0 && y === 0 && pixels.width === canvasWidth && pixels.height === canvasHeight)
    return pixels;
  const data = new Uint8ClampedArray(canvasWidth * canvasHeight * RGBA_CHANNELS);
  const srcXStart = Math.max(0, -x);
  const srcYStart = Math.max(0, -y);
  const srcXEnd = Math.min(pixels.width, canvasWidth - x);
  const srcYEnd = Math.min(pixels.height, canvasHeight - y);
  const copyWidth = srcXEnd - srcXStart;
  if (copyWidth > 0 && srcYEnd > srcYStart) {
    const rowBytes = copyWidth * RGBA_CHANNELS;
    for (let srcY = srcYStart; srcY < srcYEnd; srcY++) {
      const srcOffset = (srcY * pixels.width + srcXStart) * RGBA_CHANNELS;
      const destOffset = ((srcY + y) * canvasWidth + (srcXStart + x)) * RGBA_CHANNELS;
      data.set(pixels.data.subarray(srcOffset, srcOffset + rowBytes), destOffset);
    }
  }
  return { width: canvasWidth, height: canvasHeight, data };
}

const IMPORT_GEOMETRY_OPTIONS: ReadonlySet<keyof PixelationSettings> = new Set([
  "mode",
  "autoGrid",
  "gridCellWidth",
  "gridCellHeight",
  "targetWidth",
  "targetHeight",
  "lockAspectRatio",
  "preserveDimensions",
]);
const messageOf = (reason: unknown): string =>
  reason instanceof Error
    ? reason.message
    : typeof reason === "object" && reason !== null && "message" in reason
      ? String(reason.message)
      : String(reason);
const cancelled = (reason: unknown) =>
  typeof reason === "object" && reason !== null && "name" in reason && reason.name === "AbortError";

const RECENT_PERSISTENCE_RETRY_DELAYS_MS = [1_000, 3_000] as const;

/** Application use cases with injected IO. Construction has no effects; snapshots
 * expose immutable pixel buffers for pending previews; no React, DOM, File, Worker or ambient timer enters this layer. */
export class EditorSession<Source> {
  private readonly recent: RecentImageStore;
  private readonly listeners = new Set<() => void>();
  private readonly ownedSources = new Map<Source, number>();
  private generation = 0;
  private disposed = false;
  private bootstrapping = false;
  private bootstrapPromise: Promise<void> | null = null;
  private candidate: Candidate | null = null;
  private previewVersion = 0;
  private algorithmVersion = 0;
  private analyzedAlgorithmVersion = -1;
  private deferAnalysis = false;
  private gridOptionsCustomized = false;
  private processingOptionsCustomized = false;
  private importSize: PixelationSize | undefined;
  private readonly importAnalyses = new Map<string, Promise<PixelArtAnalysis>>();
  private replacement: Replacement<Source> | null = null;
  private hydration: Promise<void> | null = null;
  private persistence = Promise.resolve();
  private pendingPersistence = 0;
  private persistenceVersion = 0;
  private persistenceAvailable = true;
  private persistenceRetryTimer: { handle: unknown } | null = null;
  private persistenceRetryError: EditorSessionSnapshot["error"] = null;
  private activeRecentId: string | null = null;
  private lastSaveMethod: Exclude<SessionWriteResult, { cancelled: true }>["method"] | null = null;
  private recentHydrated = false;
  private recentClearGeneration = 0;
  private recentLimitVersion = 0;
  private acceptedNewSize: SessionSize = { width: 64, height: 64 };
  private state: EditorSessionSnapshot;
  constructor(
    private activeEditor: RasterEditor,
    private readonly ports: EditorSessionPorts<Source>,
    recentOptions?: RecentImageStoreOptions,
    sharedRecent?: RecentImageStore,
    private readonly documentKey = "session",
    private readonly onError?: (reason: unknown, operation: SessionOperation) => void,
    private readonly recentIdentities?: RecentIdentityPort,
  ) {
    this.recent = sharedRecent ?? new RecentImageStore(recentOptions);
    this.state = {
      busy: false,
      saving: false,
      pendingImport: null,
      replacement: null,
      pixelationOptions: initialIdlePixelationSettings(),
      pixelationPreview: null,
      pixelationPalette: [],
      pixelationPreviewing: false,
      pixelationError: null,

      newSize: { ...this.acceptedNewSize },
      error: null,
      notice: "",
      recentFiles: [],
      documentActivation: 0,
      documentActivationKind: "initial",
      exitRequests: 0,
      persisting: false,
      prompt: null,
    };
  }
  get editor(): RasterEditor {
    return this.activeEditor;
  }
  /** A document has one IO session; its selected editing view owns staged edits. */
  selectView(editor: RasterEditor): void {
    const currentId = this.activeEditor.getSnapshot().document?.id;
    if (currentId !== editor.getSnapshot().document?.id)
      throw new Error("Cannot select a view of a different document");
    this.activeEditor = editor;
  }
  getSnapshot = (): EditorSessionSnapshot => this.state;
  subscribe = (listener: () => void) => {
    if (this.disposed) return () => {};
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(patch: Partial<EditorSessionSnapshot>) {
    if (this.disposed) return;
    const next = { ...this.state, ...patch };
    next.prompt = next.error
      ? "error"
      : next.replacement
        ? "replacement"
        : next.pendingImport
          ? "pixelation"
          : null;
    this.state = next;
    for (const listener of this.listeners) listener();
  }
  private valid(generation: number) {
    return !this.disposed && generation === this.generation;
  }
  private checkpoint(): Checkpoint {
    const state = this.editor.getSnapshot();
    return {
      pixelRevision: state.pixelRevision,
      palette: state.palette,
      floatingPaste: state.floatingPaste,
      preview: state.preview,
      dirty: state.dirty,
      inlineText: state.inlineText,
      selectionTransform: state.selectionTransform,
      layerState: layerState(state),
    };
  }
  private release(source: Source, owner?: number) {
    if (owner !== undefined && this.ownedSources.get(source) !== owner) return;
    if (!this.ownedSources.delete(source)) return;
    try {
      this.ports.releaseSource?.(source);
    } catch {
      /* Resource cleanup must not authorize a document replacement. */
    }
  }
  private invalidate(except?: Source) {
    ++this.generation;
    ++this.previewVersion;
    ++this.algorithmVersion;
    this.analyzedAlgorithmVersion = -1;
    this.deferAnalysis = false;
    this.gridOptionsCustomized = false;
    this.processingOptionsCustomized = false;
    this.importSize = undefined;
    this.importAnalyses.clear();
    this.previewQueued = false;
    for (const source of this.ownedSources.keys()) if (source !== except) this.release(source);
    this.candidate = null;
    this.replacement = null;
    this.publish({
      busy: false,
      pendingImport: null,
      replacement: null,
      pixelationPreview: null,
      pixelationPalette: [],
      pixelationPreviewing: false,
      pixelationError: null,
    });
    return this.generation;
  }
  private hasUnsavedWork() {
    const state = this.editor.getSnapshot();
    return state.dirty || this.editor.hasPendingDocumentEdit();
  }
  private changedSince(before: Checkpoint) {
    const now = this.editor.getSnapshot();
    return (
      (now.pixelRevision !== before.pixelRevision ||
        now.palette !== before.palette ||
        now.floatingPaste !== before.floatingPaste ||
        now.inlineText !== before.inlineText ||
        now.selectionTransform !== before.selectionTransform ||
        now.dirty !== before.dirty ||
        layerState(now) !== before.layerState ||
        (!!now.preview && now.preview !== before.preview)) &&
      this.hasUnsavedWork()
    );
  }
  reportError(reason: unknown, operation: SessionOperation = SessionOperation.Editor) {
    if (this.disposed) return;
    try {
      this.onError?.(reason, operation);
    } catch {
      // Error reporting must not change the editor operation's result.
    }
    this.publish({ error: { operation, message: messageOf(reason) } });
  }
  clearError() {
    if (this.state.error) this.publish({ error: null });
  }
  clearNotice() {
    if (this.state.notice) this.publish({ notice: "" });
  }
  /** Hydration precedes import recording, so an early import cannot erase older persisted files. */
  refreshRecent() {
    const recentFiles = this.recent.getList();
    if (JSON.stringify(recentFiles) !== JSON.stringify(this.state.recentFiles))
      this.publish({ recentFiles });
  }
  setRecentItemsLimit(limit: number) {
    this.recent.setLimit(limit);
    this.refreshRecent();
    const version = ++this.recentLimitVersion;
    if (this.recentHydrated) {
      this.persistRecent();
      return;
    }
    const clearGeneration = this.recentClearGeneration;
    // Changing a preference before Home has its catalog must not publish an
    // empty replacement. Hydration applies the latest limit without loading pixels.
    void this.restoreRecent().then(() => {
      if (
        this.disposed ||
        version !== this.recentLimitVersion ||
        clearGeneration !== this.recentClearGeneration
      )
        return;
      this.persistRecent();
    });
  }
  /** An explicit clear is authoritative, including an empty persisted list. */
  clearRecentFiles() {
    this.cancelRecentPersistenceRetry();
    this.recentClearGeneration++;
    this.recentHydrated = true;
    this.recent.clear();
    this.refreshRecent();
  }
  /** The workspace persists selective removal after draining all shared writers. */
  removeRecentFiles(ids: readonly string[]) {
    this.cancelRecentPersistenceRetry();
    this.recentClearGeneration++;
    this.recentHydrated = true;
    for (const id of ids) this.recent.remove(id);
    this.refreshRecent();
  }
  getActiveRecentId() {
    return this.activeRecentId;
  }
  isRecentHydrated(): boolean {
    return this.recentHydrated;
  }
  /** Reattach a recovered workspace document to its persisted recent-file identity. */
  restoreRecentIdentity(id: string) {
    if (this.editor.getSnapshot().document) this.activeRecentId = id;
  }
  /** Record the active document in the shared recent list under a stable identity. */
  async rememberCurrentDocument(identity: string | null): Promise<string | null> {
    const editor = this.editor;
    const documentId = editor.getSnapshot().document?.id;
    if (documentId === undefined) return null;
    await this.restoreRecent();
    const document = editor.getSnapshot().document;
    if (this.disposed || !document || document.id !== documentId) return null;
    const image = document.timeline ? editor.canvas.composite() : editor.canvas.exportComposite();
    const project = document.timeline
      ? { image, timeline: document.timeline, palette: document.palette }
      : undefined;
    this.activeRecentId = this.remember(image, document.name, identity, project);
    await this.flushPersistence();
    return this.activeRecentId;
  }
  restoreRecent(): Promise<void> {
    if (this.recentHydrated) {
      this.refreshRecent();
      return Promise.resolve();
    }
    if (this.recent.getList().length) {
      this.recentHydrated = true;
      this.refreshRecent();
      return Promise.resolve();
    }
    if (this.hydration) return this.hydration;
    const clearGeneration = this.recentClearGeneration;
    this.hydration = (async () => {
      if (!this.ports.listRecentImages) {
        this.recentHydrated = true;
        return;
      }
      try {
        const images = await this.ports.listRecentImages();
        if (this.disposed) return;
        if (clearGeneration !== this.recentClearGeneration) return;
        this.recent.restoreCatalog(images);
        this.recentHydrated = true;
        this.publish({ recentFiles: this.recent.getList() });
      } catch (reason) {
        this.persistenceAvailable = false;
        if (!this.disposed) this.reportError(reason, SessionOperation.Recent);
      }
    })();
    return this.hydration;
  }
  flushPersistence(): Promise<void> {
    return this.persistence;
  }
  /** A workspace catalog replacement must invalidate delayed writes before it is queued. */
  cancelRecentPersistenceRetry() {
    this.cancelPersistenceRetry();
    this.persistenceVersion++;
  }
  private cancelPersistenceRetry() {
    if (this.persistenceRetryTimer) {
      this.ports.recentPersistenceRetry?.cancel(this.persistenceRetryTimer.handle);
      this.persistenceRetryTimer = null;
    }
  }
  private persistRecent(retryAttempt = 0) {
    this.cancelPersistenceRetry();
    if (this.disposed || !this.ports.saveRecentImages || !this.persistenceAvailable) return;
    const capturedImages = this.recent.getPersistenceSnapshot();
    const version = ++this.persistenceVersion;
    this.pendingPersistence++;
    this.publish({ persisting: true });
    this.persistence = this.persistence
      .then(async () => {
        if (retryAttempt > 0 && (this.disposed || version !== this.persistenceVersion)) return;
        const images = retryAttempt > 0 ? this.recent.getPersistenceSnapshot() : capturedImages;
        await this.ports.saveRecentImages!(images, { retry: retryAttempt > 0 });
        this.recent.confirmPersistence(images);
        if (version === this.persistenceVersion && this.persistenceRetryError) {
          if (this.state.error === this.persistenceRetryError) this.clearError();
          this.persistenceRetryError = null;
        }
      })
      .catch((reason) => {
        if (this.disposed || version !== this.persistenceVersion) return;
        this.reportError(reason, SessionOperation.Recent);
        this.persistenceRetryError = this.state.error;
        const retry = this.ports.recentPersistenceRetry;
        const delay = RECENT_PERSISTENCE_RETRY_DELAYS_MS[retryAttempt];
        if (!retry || delay === undefined || !retry.shouldRetry(reason)) return;
        this.persistenceRetryTimer = {
          handle: retry.schedule(() => {
            if (this.disposed || version !== this.persistenceVersion) return;
            this.persistenceRetryTimer = null;
            // Capture the shared catalog again: another document may have saved meanwhile.
            this.persistRecent(retryAttempt + 1);
          }, delay),
        };
      })
      .finally(() => {
        this.pendingPersistence--;
        this.publish({ persisting: this.pendingPersistence > 0 });
      });
  }
  private remember(
    image: PixelBuffer,
    name: string,
    identity?: string | null,
    project?: SessionProject,
    immutable = false,
  ) {
    const id =
      immutable || isImmutableEditorProject(project)
        ? this.recent.recordImmutable(image, name, identity, project)
        : this.recent.record(image, name, identity, project);
    this.publish({ recentFiles: this.recent.getList() });
    if (id) this.persistRecent();
    return id;
  }
  private install(
    image: PixelBuffer,
    name: string,
    activate = true,
    palette?: readonly Rgba[],
    record = true,
    project?: SessionProject,
    recentIdentity: string | null = null,
    recentAlias: string | null = null,
  ): SessionOutcome {
    if (project)
      this.editor.document.loadTimeline(
        project.timeline,
        image.width,
        image.height,
        name,
        project.palette ?? palette,
      );
    else this.editor.document.loadImage(image, name, palette);
    this.activeRecentId = record ? this.remember(image, name, recentIdentity, project) : null;
    if (this.activeRecentId && recentAlias)
      this.recentIdentities?.link(recentAlias, this.activeRecentId);
    this.candidate = null;
    this.replacement = null;
    this.publish({
      pendingImport: null,
      replacement: null,
      busy: false,
      documentActivation: this.state.documentActivation + (activate ? 1 : 0),
      documentActivationKind: activate ? "replace" : this.state.documentActivationKind,
    });
    return SessionOutcome.Created;
  }
  /** A hidden initial document must not activate the Document tab over Home. */
  initialize(source: SessionSource<Source>, options: SessionInitialOptions = {}): Promise<void> {
    if (this.disposed || this.generation > 0) {
      if (!this.ownedSources.has(source.source)) this.ports.releaseSource?.(source.source);
      return Promise.resolve();
    }
    if (this.bootstrapping) {
      if (!this.ownedSources.has(source.source)) this.ports.releaseSource?.(source.source);
      return this.bootstrapPromise ?? Promise.resolve();
    }
    this.bootstrapping = true;
    this.ownedSources.set(source.source, this.generation);
    const generation = this.generation;
    if (options.foreground || options.background)
      this.editor.drawing.settings.setSettings({
        ...(options.foreground ? { foreground: options.foreground } : {}),
        ...(options.background ? { background: options.background } : {}),
      });
    this.bootstrapPromise = (async () => {
      try {
        if (options.rememberInitial !== false && this.ports.listRecentImages)
          await this.restoreRecent();
        if (!this.valid(generation)) return;
        const project = this.ports.decodeProject
          ? await this.ports.decodeProject(source.source)
          : null;
        const pixels = project ? project.image : await this.ports.decode(source.source);
        if (!this.valid(generation)) return;
        if (options.rememberOnly) {
          if (options.rememberInitial !== false)
            this.remember(
              pixels,
              source.name,
              options.initialRecentId ?? null,
              project ?? undefined,
            );
        } else {
          this.install(
            pixels,
            source.name,
            false,
            project?.palette ?? options.palette,
            options.rememberInitial !== false &&
              (!!options.initialRecentId || this.state.recentFiles.length === 0),
            project ?? undefined,
            options.initialRecentId ?? null,
          );
        }
        if (options.awaitPersistence !== false) await this.flushPersistence();
      } catch (reason) {
        if (this.valid(generation)) this.reportError(reason, SessionOperation.Initialization);
      } finally {
        this.release(source.source, generation);
      }
    })();
    return this.bootstrapPromise;
  }
  requestImport(source: SessionSource<Source>): Promise<SessionOutcome> {
    if (this.disposed) {
      this.ports.releaseSource?.(source.source);
      return Promise.resolve(SessionOutcome.Ignored);
    }
    this.invalidate(source.source);
    this.ownedSources.set(source.source, this.generation);
    this.clearError();
    if (this.hasUnsavedWork()) {
      this.askReplacement({ kind: "source", source });
      return Promise.resolve(SessionOutcome.Confirmation);
    }
    return this.readImport(source);
  }
  private async readImport(source: SessionSource<Source>): Promise<SessionOutcome> {
    const generation = this.generation,
      before = this.checkpoint();
    this.publish({ busy: true, error: null });
    try {
      if (this.ports.listRecentImages) await this.restoreRecent();
      if (!this.valid(generation)) return SessionOutcome.Ignored;
      const project = this.ports.decodeProject
        ? await this.ports.decodeProject(source.source)
        : null;
      const pixels = project ? project.image : await this.ports.decode(source.source);
      const recentAlias = await this.ports.identifySource?.(source.source);
      const recentIdentity = recentAlias
        ? (this.recentIdentities?.resolve(recentAlias) ?? recentAlias)
        : null;
      if (!this.valid(generation)) return SessionOutcome.Ignored;
      this.release(source.source, generation);

      // Open immediately; the preview owns the analysis and shares its result with import.
      const candidate: Candidate = {
        sourcePalette: (source.palette ?? this.editor.getSnapshot().palette).map(
          (color) => [...color] as Rgba,
        ),
        pixels,
        name: source.name,
        classification: project ? PIXEL_ART_LIKELY : PIXEL_ART_UNCERTAIN,
        checkpoint: before,
        ...(recentIdentity ? { recentIdentity } : {}),
        ...(recentAlias ? { recentAlias } : {}),
        ...(project ? { project } : {}),
      };

      this.candidate = candidate;

      // Ensure the pixelation engine is loaded before opening the import dialog or applying rules.
      if (!cachedPixelateRuntime) await loadPixelateRuntime();
      if (!this.valid(generation)) return SessionOutcome.Ignored;

      if (this.changedSince(before)) {
        this.askReplacement({ kind: "candidate", candidate });
        return SessionOutcome.Confirmation;
      }

      // Show dialog (or auto-import if conditions are met).
      const outcome = this.offerCandidate(candidate);
      await this.flushPersistence();
      return outcome;
    } catch (reason) {
      if (this.valid(generation)) this.reportError(reason, SessionOperation.Import);
      return this.valid(generation) ? SessionOutcome.Error : SessionOutcome.Ignored;
    } finally {
      if (this.valid(generation)) {
        this.release(source.source);
        this.publish({ busy: false });
      }
    }
  }
  private requirePixelateRuntime(): PixelateRuntimeModule {
    if (!cachedPixelateRuntime)
      throw new Error("Pixelation engine has not been initialized for this import");
    return cachedPixelateRuntime;
  }
  /** The remembered grid algorithm; anything unknown (e.g. from an older build) means Auto. */
  private importAlgorithm(): PixelationAlgorithm {
    const { getAllAlgorithms, getListedAlgorithms, pixelationMethodOf } =
      this.requirePixelateRuntime().pixelate;
    const remembered = getAllAlgorithms().find(
      (id) => id === this.ports.getImportPreference?.()?.algorithm,
    );
    return remembered && getListedAlgorithms().includes(pixelationMethodOf(remembered))
      ? remembered
      : PIXELATION_ALGORITHM_AUTO;
  }
  /** The remembered per-cell colour rule; anything unknown means the default. */
  private importColorPicker(): CellColorPicker {
    const { getAllColorPickers } = this.requirePixelateRuntime().pixelate;
    const remembered = this.ports.getImportPreference?.()?.colorPicker;
    return getAllColorPickers().find((id) => id === remembered) ?? CELL_COLOR_PICKER_MOST_COMMON;
  }
  private defaultOptions(candidate: Candidate) {
    return this.requirePixelateRuntime().defaultImportPixelationSettings(
      candidate.pixels,
      candidate.grid,
      this.importColorPicker(),
    );
  }
  private gridOptions(candidate: Candidate, grid: PixelGridAnalysis): PixelationSettings {
    const { applyPixelationGrid } = this.requirePixelateRuntime().pixelate;
    const current = this.state.pixelationOptions;
    const located = this.gridOptionsCustomized
      ? current
      : applyPixelationGrid(current, grid, candidate.pixels);
    const processing = this.processingOptionsCustomized
      ? current
      : this.defaultOptions({ ...candidate, grid });
    return {
      ...located,
      kuwahara: processing.kuwahara,
      outlineStrength: processing.outlineStrength,
      prepass: processing.prepass,
      lineGuide: processing.lineGuide,
      colorPicker: processing.colorPicker,
      reduceColors: processing.reduceColors,
      maxColors: processing.maxColors,
      method: processing.method,
      blockPicker: processing.blockPicker,
    };
  }
  private offerCandidate(candidate: Candidate): SessionOutcome {
    // Real editor projects (decoded .ase/.aseprite or .psd/.psb documents) are layered documents,
    // not pictures to classify: open them directly, no import dialog and no silent preference.
    if (candidate.project?.timeline.asepriteSource || candidate.project?.directOpen)
      return this.install(
        candidate.pixels,
        candidate.name,
        true,
        candidate.project?.palette,
        true,
        candidate.project,
        candidate.recentIdentity ?? null,
        candidate.recentAlias ?? null,
      );
    const pref = this.ports.getImportPreference?.();
    if (pref?.choice === "always-import-as-is")
      return this.install(
        candidate.pixels,
        candidate.name,
        true,
        candidate.project?.palette,
        true,
        candidate.project,
        candidate.recentIdentity ?? null,
        candidate.recentAlias ?? null,
      );
    if (candidate.classification === PIXEL_ART_LIKELY && !candidate.grid?.reliable && !pref)
      return this.install(
        candidate.pixels,
        candidate.name,
        true,
        candidate.project?.palette,
        true,
        candidate.project,
        candidate.recentIdentity ?? null,
        candidate.recentAlias ?? null,
      );
    const deferPreview = pref?.action === "import-as-is";
    const deferAnalysis = deferPreview || pref?.action === "pixelate";
    this.deferAnalysis = deferAnalysis;
    this.candidate = candidate;
    const initialAlgorithm =
      pref?.action === "pixelate" ? PIXELATION_ALGORITHM_CUSTOM_SIZE : this.importAlgorithm();
    const initialOptions =
      pref?.action === "pixelate"
        ? this.requirePixelateRuntime().defaultImportPixelationSettings(
            candidate.pixels,
            {
              reliable: false,
              confidence: 0,
              cellWidth: 8,
              cellHeight: 8,
              width: Math.max(1, Math.round(candidate.pixels.width / 8)),
              height: Math.max(1, Math.round(candidate.pixels.height / 8)),
              offsetX: 0,
              offsetY: 0,
            },
            this.importColorPicker(),
          )
        : pref?.action === "fix-pixel-art"
          ? { ...this.defaultOptions(candidate), mode: PIXELATION_MODE_RECOVER_GRID }
          : this.defaultOptions(candidate);
    this.publish({
      busy: false,
      replacement: null,
      pendingImport: {
        sourcePalette: candidate.sourcePalette,
        grid: candidate.grid ?? null,
        algorithm: initialAlgorithm,
        pixels: candidate.pixels,
        name: candidate.name,
        width: candidate.pixels.width,
        height: candidate.pixels.height,
        classification: candidate.classification,
        frameCount: candidate.project?.timeline.frames.length ?? 1,
        previewFrame: 0,
      },
      pixelationOptions: initialOptions,
      pixelationPreview: null,
      pixelationPalette: [],
      pixelationPreviewing: false,
      pixelationError: null,
    });
    if (!deferPreview) void this.previewPixelation();
    return SessionOutcome.Pending;
  }
  private askReplacement(intent: Replacement<Source>) {
    this.replacement = intent;
    this.candidate = null;
    const kind =
      intent.kind === "close"
        ? intent.exit
          ? "exit"
          : "close"
        : intent.kind === "new"
          ? "new"
          : intent.kind === "recent"
            ? "recent"
            : "import";
    const name =
      intent.kind === "close"
        ? (this.editor.getSnapshot().document?.name ?? "")
        : intent.kind === "new"
          ? "Sprite-0001.png"
          : intent.kind === "source"
            ? intent.source.name
            : intent.kind === "recent"
              ? intent.name
              : intent.candidate.name;
    this.publish({
      replacement: { kind, name },
      pendingImport: null,
      busy: false,
    });
  }
  async confirmReplacement(): Promise<SessionOutcome> {
    if (this.disposed || !this.replacement) return SessionOutcome.Ignored;
    const intent = this.replacement;
    this.replacement = null;
    this.publish({ replacement: null, error: null });
    if (intent.kind === "close") return this.completeClose(intent.exit);
    if (intent.kind === "source") return this.readImport(intent.source);
    if (intent.kind === "new") return this.createNew(intent.size);
    if (intent.kind === "recent") return this.loadRecent(intent.id);
    intent.candidate.checkpoint = this.checkpoint();
    try {
      return intent.kind === "accepted"
        ? this.install(
            intent.pixels,
            intent.candidate.name,
            true,
            intent.palette ?? intent.candidate.project?.palette,
            true,
            intent.candidate.project,
            intent.candidate.recentIdentity ?? null,
            intent.candidate.recentAlias ?? null,
          )
        : this.offerCandidate(intent.candidate);
    } catch (reason) {
      this.reportError(reason, SessionOperation.Import);
      return SessionOutcome.Error;
    }
  }
  cancelReplacement() {
    if (!this.disposed) this.invalidate();
  }
  cancelImport() {
    if (!this.disposed) this.invalidate();
  }
  setPixelationOptions(options: Partial<PixelationSettings>) {
    if (this.disposed || this.state.busy || !this.candidate) return;
    const current = this.state.pixelationOptions;
    for (const key of Object.keys(options) as (keyof PixelationSettings)[]) {
      if (options[key] === undefined) continue;
      if (IMPORT_GEOMETRY_OPTIONS.has(key)) this.gridOptionsCustomized = true;
      else this.processingOptionsCustomized = true;
    }
    // Switching the pre-pass off brings back the colour rule remembered for plain imports.
    const patch =
      options.prepass === OUTLINE_PREPASS_NONE &&
      current.prepass !== OUTLINE_PREPASS_NONE &&
      options.colorPicker === undefined
        ? { ...options, colorPicker: this.importColorPicker() }
        : options;
    const { updatePixelationSettings } = this.requirePixelateRuntime().pixelate;
    const next = updatePixelationSettings(current, patch, this.candidate.pixels);
    if (options.mode !== undefined) {
      if (options.reduceColors === undefined) next.reduceColors = current.reduceColors;
      if (options.colorPicker === undefined && options.prepass === undefined)
        next.colorPicker = current.colorPicker;
    }
    this.publish({
      pixelationOptions: next,
      pixelationPreview: null,
      pixelationPalette: [],
    });
    void this.previewPixelation();
  }
  /**
   * Switch the grid algorithm for the pending import: detect with that registry entry, then preview
   * what it recovers. A grid that is not reliable falls back to the plain Convert (resize) preview.
   */
  async setImportAlgorithm(algorithm: PixelationAlgorithm, size?: PixelationSize): Promise<void> {
    const pending = this.state.pendingImport;
    const candidate = this.candidate;
    if (this.disposed || this.state.busy || !candidate || !pending) return;
    const { getAllAlgorithms, updatePixelationSettings } = (await loadPixelateRuntime()).pixelate;
    if (!getAllAlgorithms().includes(algorithm)) return;
    if (
      pending.algorithm === algorithm &&
      this.analyzedAlgorithmVersion === this.algorithmVersion &&
      this.importSize?.width === size?.width &&
      this.importSize?.height === size?.height &&
      !this.state.pixelationError
    ) {
      await this.previewTask;
      return;
    }
    ++this.algorithmVersion;
    if (algorithm !== PIXELATION_ALGORITHM_CUSTOM_SIZE && algorithm !== PIXELATION_ALGORITHM_RESIZE)
      this.deferAnalysis = false;
    this.gridOptionsCustomized = false;
    this.importSize = size ? { ...size } : undefined;
    this.candidate = { ...candidate, grid: undefined };
    // Keep explicit custom dimensions on the draft options so Custom Size still resizes even
    // when an analyzer returns no reliable grid.
    const pixelationOptions = size
      ? updatePixelationSettings(
          this.state.pixelationOptions,
          { targetWidth: size.width, targetHeight: size.height },
          candidate.pixels,
        )
      : this.state.pixelationOptions;
    this.publish({
      pendingImport: { ...pending, algorithm, grid: null },
      pixelationOptions,
      pixelationPreview: null,
      pixelationPalette: [],
    });
    await this.previewPixelation();
  }

  /** Switch which animation frame the pending import dialog previews before committing. */
  setImportPreviewFrame(frame: number): void {
    const pending = this.state.pendingImport;
    const candidate = this.candidate;
    if (this.disposed || this.state.busy || !candidate || !pending) return;
    const frameCount = pending.frameCount;
    if (frameCount <= 1 || !Number.isFinite(frame)) return;
    const nextFrame = ((Math.trunc(frame) % frameCount) + frameCount) % frameCount;
    if (nextFrame === pending.previewFrame) return;
    const pixels = this.candidateFramePixels(candidate, nextFrame);
    this.publish({
      pendingImport: { ...pending, previewFrame: nextFrame, pixels },
      pixelationPreview: null,
      pixelationPalette: [],
    });
    void this.previewPixelation();
  }

  private candidateFramePixels(candidate: Candidate, frameIndex: number): PixelBuffer {
    const project = candidate.project;
    if (!project || frameIndex <= 0) return candidate.pixels;
    const clamped = Math.max(0, Math.min(project.timeline.frames.length - 1, frameIndex));
    if (clamped === 0) return candidate.pixels;
    return renderTimelineFrame(
      project.timeline,
      project.image.width,
      project.image.height,
      clamped,
      undefined,
      false,
    );
  }

  private analyzeImport(
    candidate: Candidate,
    algorithm: PixelationAlgorithm,
    pixels: PixelBuffer = candidate.pixels,
    frameIndex = 0,
  ) {
    const size = this.importSize;
    const key = `${frameIndex}:${algorithm}:${size?.width ?? ""}:${size?.height ?? ""}`;
    const cached = this.importAnalyses.get(key);
    if (cached) return cached;
    const analysis = this.ports.analyze(pixels, { algorithm, ...(size ? { size } : {}) });
    const pending: Promise<PixelArtAnalysis> = analysis.catch((reason: unknown) => {
      if (this.importAnalyses.get(key) === pending) this.importAnalyses.delete(key);
      throw reason;
    });
    this.importAnalyses.set(key, pending);
    return pending;
  }

  /** Keep one preview pipeline running and coalesce edits into its newest pending request. */
  private previewTask: Promise<void> | null = null;
  private previewQueued = false;
  private previewPixelation(): Promise<void> {
    ++this.previewVersion;
    this.previewQueued = true;
    this.publish({ pixelationPreviewing: true, pixelationError: null });
    if (!this.previewTask) this.previewTask = this.drainPreviews();
    return this.previewTask;
  }
  private async drainPreviews() {
    try {
      while (this.previewQueued && !this.disposed) {
        this.previewQueued = false;
        await this.runPreviewPixelation();
      }
    } finally {
      this.previewTask = null;
    }
  }
  private async runPreviewPixelation() {
    const candidate = this.candidate;
    if (!candidate || this.disposed) return;
    const version = this.previewVersion,
      algorithmVersion = this.algorithmVersion,
      generation = this.generation;
    try {
      const pending = this.state.pendingImport;
      const skipDeferredAnalysis =
        this.deferAnalysis && this.state.pixelationOptions.mode === PIXELATION_MODE_CONVERT;
      if (pending && !skipDeferredAnalysis && this.analyzedAlgorithmVersion !== algorithmVersion) {
        this.deferAnalysis = false;
        const analysis = await this.analyzeImport(
          candidate,
          pending.algorithm,
          pending.pixels,
          pending.previewFrame,
        );
        if (
          !this.valid(generation) ||
          algorithmVersion !== this.algorithmVersion ||
          this.candidate?.pixels !== candidate.pixels
        )
          return;
        this.analyzedAlgorithmVersion = algorithmVersion;
        this.candidate = { ...this.candidate, ...analysis };
        const current = this.state.pendingImport;
        const fallbackGrid: PixelGridAnalysis = {
          reliable: false,
          confidence: 0,
          cellWidth: 8,
          cellHeight: 8,
          width: Math.max(1, Math.round(candidate.pixels.width / 8)),
          height: Math.max(1, Math.round(candidate.pixels.height / 8)),
          offsetX: 0,
          offsetY: 0,
        };
        this.publish({
          pendingImport: current
            ? { ...current, grid: analysis.grid ?? null, classification: analysis.classification }
            : current,
          pixelationOptions: this.gridOptions(this.candidate, analysis.grid ?? fallbackGrid),
        });
      }
      if (!this.valid(generation) || version !== this.previewVersion || this.previewQueued) return;
      const current = this.candidate;
      if (!current) return;
      const settings = this.state.pixelationOptions;
      const sourcePixels = this.state.pendingImport?.pixels ?? current.pixels;
      const { pixelationSettingsOptions, extractPixelationPalette } = (await loadPixelateRuntime())
        .pixelate;
      const options = pixelationSettingsOptions(settings, sourcePixels, current.grid);
      const pixels = await this.ports.pixelate(sourcePixels, options);
      if (this.valid(generation) && version === this.previewVersion)
        this.publish({
          pixelationPreview: pixels,
          pixelationPreviewing: false,
          pixelationPalette:
            settings.reduceColors && settings.palette
              ? settings.palette
              : extractPixelationPalette(pixels).map((entry) => entry.color),
        });
    } catch (reason) {
      if (this.valid(generation) && version === this.previewVersion)
        this.publish({
          pixelationPreview: null,
          pixelationPalette: [],
          pixelationPreviewing: false,
          pixelationError: reason instanceof Error ? reason.message : String(reason),
        });
    }
  }

  setNewSize(size: Partial<SessionSize>) {
    if (!this.disposed) this.publish({ newSize: { ...this.state.newSize, ...size } });
  }
  /** NewFile stores dimensions only after OK; opening/cancelling restores that accepted preference. */
  resetNewSizeDraft() {
    if (!this.disposed) this.publish({ newSize: { ...this.acceptedNewSize } });
  }
  /**
   * Keep-as-is import. An optional transform processes every frame before installation.
   */
  acceptOriginal(transform?: (pixels: PixelBuffer) => PixelBuffer): SessionOutcome {
    if (this.disposed || !this.candidate) return SessionOutcome.Ignored;
    let candidate = this.candidate;
    this.invalidate();
    try {
      const image = transform?.(candidate.pixels) ?? candidate.pixels;
      const project = candidate.project;
      if (project && transform) {
        const timeline = project.timeline;
        candidate = {
          ...candidate,
          project: {
            ...project,
            image,
            timeline: {
              ...timeline,
              frames: timeline.frames.map((frame) => ({
                ...frame,
                cels: frame.cels.map((cel) => {
                  if (!cel) return cel;
                  const pixels = cel.pixels === candidate.pixels ? image : transform(cel.pixels);
                  return { ...cel, pixels };
                }),
              })),
            },
          },
        };
      }
      if (this.changedSince(candidate.checkpoint)) {
        this.askReplacement({ kind: "accepted", candidate, pixels: image });
        return SessionOutcome.Confirmation;
      }
      return this.install(
        image,
        candidate.name,
        true,
        candidate.project?.palette,
        true,
        candidate.project,
        candidate.recentIdentity ?? null,
        candidate.recentAlias ?? null,
      );
    } catch (reason) {
      this.reportError(reason, SessionOperation.Import);
      return SessionOutcome.Error;
    }
  }
  /**
   * Pixelate & import. An optional transform processes each pixelated frame.
   */
  async pixelate(
    options?: Partial<PixelationSettings>,
    transform?: (pixels: PixelBuffer) => PixelBuffer,
  ): Promise<SessionOutcome> {
    if (this.disposed || !this.candidate || this.state.busy) return SessionOutcome.Ignored;
    if (options) this.setPixelationOptions(options);
    let candidate = this.candidate,
      generation = this.generation;
    let completionGeneration = generation;
    this.publish({ busy: true, error: null });
    try {
      let pixels = this.state.pixelationPreview;
      if (!pixels) {
        await (this.previewTask ?? this.previewPixelation());
        if (!this.valid(generation)) return SessionOutcome.Ignored;
        pixels = this.state.pixelationPreview;
        if (!pixels)
          throw new Error(this.state.pixelationError ?? "No pixelation preview is available.");
      }
      if (!this.valid(generation)) return SessionOutcome.Ignored;
      const acceptedPalette =
        this.state.pixelationOptions.reduceColors && this.state.pixelationOptions.palette
          ? this.state.pixelationOptions.palette
          : undefined;
      // A project candidate (animated GIF/WebP, image sequence) installs its timeline, not the
      // preview pixels: pixelate every frame with the same options so the document matches
      // what the dialog showed.
      if (candidate.project) {
        const previewFrame = this.state.pendingImport?.previewFrame ?? 0;
        const pixelatedProject = await this.pixelateProject(
          candidate,
          pixels,
          previewFrame,
          transform,
        );
        candidate = {
          ...candidate,
          project: pixelatedProject,
        };
        if (!this.valid(generation)) return SessionOutcome.Ignored;
        pixels = pixelatedProject.image;
      } else if (transform) {
        pixels = transform(pixels);
      }
      this.invalidate();
      completionGeneration = this.generation;
      if (this.changedSince(candidate.checkpoint)) {
        this.askReplacement({ kind: "accepted", candidate, pixels, palette: acceptedPalette });
        return SessionOutcome.Confirmation;
      }
      return this.install(
        pixels,
        candidate.name,
        true,
        acceptedPalette,
        true,
        candidate.project,
        candidate.recentIdentity ?? null,
        candidate.recentAlias ?? null,
      );
    } catch (reason) {
      if (this.valid(completionGeneration)) this.reportError(reason, SessionOperation.Pixelate);
      return this.valid(completionGeneration) ? SessionOutcome.Error : SessionOutcome.Ignored;
    } finally {
      if (this.valid(completionGeneration)) this.publish({ busy: false });
    }
  }
  /**
   * Apply a previously confirmed batch import recipe to the current pending import without
   * waiting for manual dialog confirmation. Reuses the exact detected grid when source
   * dimensions match; otherwise adapts grid recovery or target sizing to the new image.
   */
  async applyBatchImport(recipe: SessionBatchImportRecipe): Promise<SessionOutcome> {
    const candidate = this.candidate;
    const pending = this.state.pendingImport;
    if (this.disposed || !candidate || !pending || this.state.busy) return SessionOutcome.Ignored;
    if (recipe.action === "import-as-is") return this.acceptOriginal(recipe.transform);

    const sameDimensions =
      candidate.pixels.width === recipe.sourceWidth &&
      candidate.pixels.height === recipe.sourceHeight;
    if (sameDimensions) {
      ++this.algorithmVersion;
      this.analyzedAlgorithmVersion = this.algorithmVersion;
      this.gridOptionsCustomized = true;
      this.processingOptionsCustomized = true;
      this.candidate = { ...candidate, grid: recipe.grid ?? undefined };
      this.publish({
        pendingImport: { ...pending, algorithm: recipe.algorithm, grid: recipe.grid },
        pixelationOptions: { ...recipe.pixelationOptions },
        pixelationPreview: null,
        pixelationPalette: [],
      });
      await this.previewPixelation();
      return this.pixelate(undefined, recipe.transform);
    }

    if (recipe.pixelationOptions.mode === PIXELATION_MODE_RECOVER_GRID) {
      const { updatePixelationSettings } = (await loadPixelateRuntime()).pixelate;
      this.processingOptionsCustomized = true;
      const processingPatch: Partial<PixelationSettings> = {
        colorPicker: recipe.pixelationOptions.colorPicker,
        kuwahara: recipe.pixelationOptions.kuwahara,
        prepass: recipe.pixelationOptions.prepass,
        lineGuide: recipe.pixelationOptions.lineGuide,
        reduceColors: recipe.pixelationOptions.reduceColors,
        maxColors: recipe.pixelationOptions.maxColors,
        palette: recipe.pixelationOptions.palette,
        paletteName: recipe.pixelationOptions.paletteName,
        dither: recipe.pixelationOptions.dither,
        removeNoise: recipe.pixelationOptions.removeNoise,
      };
      this.publish({
        pixelationOptions: updatePixelationSettings(
          this.state.pixelationOptions,
          processingPatch,
          candidate.pixels,
        ),
        pixelationPreview: null,
        pixelationPalette: [],
      });
      if (pending.algorithm === recipe.algorithm) {
        ++this.algorithmVersion;
        this.gridOptionsCustomized = false;
        this.importSize = undefined;
        this.candidate = { ...candidate, grid: undefined };
        this.publish({
          pendingImport: { ...pending, grid: null },
          pixelationPreview: null,
          pixelationPalette: [],
        });
        await this.previewPixelation();
      } else {
        await this.setImportAlgorithm(recipe.algorithm);
      }
      return this.pixelate(undefined, recipe.transform);
    }

    ++this.algorithmVersion;
    this.analyzedAlgorithmVersion = this.algorithmVersion;
    this.gridOptionsCustomized = true;
    this.processingOptionsCustomized = true;
    this.candidate = { ...candidate, grid: undefined };
    const { updatePixelationSettings } = (await loadPixelateRuntime()).pixelate;
    this.publish({
      pendingImport: { ...pending, algorithm: recipe.algorithm, grid: null },
      pixelationOptions: updatePixelationSettings(
        this.state.pixelationOptions,
        recipe.pixelationOptions,
        candidate.pixels,
      ),
      pixelationPreview: null,
      pixelationPalette: [],
    });
    await this.previewPixelation();
    return this.pixelate(undefined, recipe.transform);
  }
  /**
   * Rebuild an imported project's timeline with every frame (and every layer when multi-layer)
   * pixelated under the exact same grid & settings. Frame durations, loop count, and multi-layer
   * hierarchy survive, and the document palette is resolved across all pixelated cels.
   */
  private async pixelateProject(
    candidate: Candidate,
    previewPixels: PixelBuffer,
    previewFrame: number,
    transform?: (pixels: PixelBuffer) => PixelBuffer,
  ): Promise<SessionProject> {
    const project = candidate.project!;
    const settings = this.state.pixelationOptions;
    const { timeline } = project;
    if (timeline.layers.length > 1) {
      return this.pixelateLayeredProject(candidate, previewPixels, transform);
    }
    const { pixelationSettingsOptions } = (await loadPixelateRuntime()).pixelate;
    const frames = [] as { pixels: PixelBuffer; durationMs: number }[];
    for (const [index, frame] of timeline.frames.entries()) {
      let pixels = previewPixels;
      if (index !== previewFrame) {
        const composite = this.candidateFramePixels(candidate, index);
        pixels = await this.ports.pixelate(
          composite,
          pixelationSettingsOptions(settings, composite, candidate.grid),
        );
      }
      if (this.disposed) break;
      frames.push({ pixels: transform?.(pixels) ?? pixels, durationMs: frame.duration });
    }
    if (this.disposed || !frames.length) return project;
    const palette = resolvePixelatedProjectPalette(
      frames.map((frame) => frame.pixels),
      settings,
    );
    return {
      ...rasterAnimationProject({
        ...(timeline.loopCount === undefined ? {} : { loopCount: timeline.loopCount }),
        width: previewPixels.width,
        height: previewPixels.height,
        frames,
      }),
      palette,
    };
  }
  private async pixelateLayeredProject(
    candidate: Candidate,
    previewPixels: PixelBuffer,
    transform?: (pixels: PixelBuffer) => PixelBuffer,
  ): Promise<SessionProject> {
    const project = candidate.project!;
    const settings = this.state.pixelationOptions;
    const { timeline } = project;
    const canvasWidth = project.image.width;
    const canvasHeight = project.image.height;
    const { pixelationSettingsOptions } = (await loadPixelateRuntime()).pixelate;
    const allCels: PixelBuffer[] = [];
    const nextFrames: TimelineFrame[] = [];
    for (const frame of timeline.frames) {
      const nextCels: (TimelineCel | null)[] = [];
      for (const cel of frame.cels) {
        if (!cel) {
          nextCels.push(null);
          continue;
        }
        const source = padCelToCanvas(cel.pixels, cel.x, cel.y, canvasWidth, canvasHeight);
        let pixels = await this.ports.pixelate(
          source,
          pixelationSettingsOptions(settings, source, candidate.grid),
        );
        if (this.disposed) break;
        if (transform) pixels = transform(pixels);
        allCels.push(pixels);
        nextCels.push({
          pixels,
          x: 0,
          y: 0,
          opacity: cel.opacity,
          zIndex: cel.zIndex,
        });
      }
      if (this.disposed) break;
      nextFrames.push({ duration: frame.duration, cels: nextCels });
    }
    if (this.disposed || !nextFrames.length) return project;
    const targetWidth = allCels[0]?.width ?? previewPixels.width;
    const targetHeight = allCels[0]?.height ?? previewPixels.height;
    const palette = resolvePixelatedProjectPalette(
      allCels.length ? allCels : [previewPixels],
      settings,
    );
    const nextTimeline: SpriteTimeline = {
      ...(timeline.loopCount === undefined ? {} : { loopCount: timeline.loopCount }),
      colorDepth: 32,
      ...(timeline.colorProfile ? { colorProfile: timeline.colorProfile } : {}),
      activeFrame: Math.min(timeline.activeFrame, nextFrames.length - 1),
      activeLayer: Math.min(timeline.activeLayer, timeline.layers.length - 1),
      layers: timeline.layers.map((layer) => ({ ...layer })),
      frames: nextFrames,
    };
    return {
      image: renderTimelineFrame(nextTimeline, targetWidth, targetHeight, 0, undefined, false),
      timeline: nextTimeline,
      palette,
    };
  }
  requestNew(size: SessionSize = this.state.newSize): SessionOutcome {
    if (this.disposed) return SessionOutcome.Ignored;
    this.acceptedNewSize = { ...size };
    this.invalidate();
    this.publish({ newSize: { ...size }, error: null });
    if (this.hasUnsavedWork()) {
      this.askReplacement({ kind: "new", size: { ...size } });
      return SessionOutcome.Confirmation;
    }
    return this.createNew(size);
  }
  private createNew(size: SessionSize): SessionOutcome {
    try {
      const image = createBlankImage(size.width, size.height);
      if (size.colorDepth !== undefined || size.background !== undefined) {
        const project = createAsepriteSpriteProject(
          size.width,
          size.height,
          size.colorDepth ?? 32,
          size.background ?? "transparent",
          size.palette ?? this.editor.getSnapshot().palette,
        );
        return this.install(
          project.image,
          "Sprite-0001.aseprite",
          true,
          project.palette,
          false,
          project,
        );
      }
      return this.install(image, "Sprite-0001.png", true, undefined, false);
    } catch (reason) {
      this.reportError(reason, SessionOperation.New);
      return SessionOutcome.Error;
    }
  }
  async openRecent(id: string): Promise<SessionOutcome> {
    if (this.disposed) return SessionOutcome.Ignored;
    const item = this.state.recentFiles.find((item) => item.id === id);
    if (!item) return SessionOutcome.Ignored;
    this.invalidate();
    this.clearError();
    // A matching stable file identity activates the existing document; equal names alone do not.
    if (this.activeRecentId === item.id && this.editor.getSnapshot().document?.name === item.name) {
      this.publish({
        documentActivation: this.state.documentActivation + 1,
        documentActivationKind: "activate",
      });
      return SessionOutcome.Activated;
    }
    if (this.hasUnsavedWork()) {
      this.askReplacement({ kind: "recent", id, name: item.name });
      return SessionOutcome.Confirmation;
    }
    return this.loadRecent(id);
  }
  private async loadRecent(id: string): Promise<SessionOutcome> {
    const generation = this.generation;
    const clearGeneration = this.recentClearGeneration;
    this.publish({ busy: true });
    try {
      const item = this.state.recentFiles.find((item) => item.id === id);
      let pixels = this.recent.read(id),
        project = this.recent.readProject(id);
      if (item && !pixels && this.ports.readRecentImage) {
        const snapshot = await this.ports.readRecentImage(id);
        if (!this.valid(generation) || clearGeneration !== this.recentClearGeneration)
          return SessionOutcome.Ignored;
        if (!snapshot || !this.recent.cache(snapshot)) return SessionOutcome.Ignored;
        pixels = snapshot.image;
        project = snapshot.project ?? null;
      }
      if (!item || !pixels) return SessionOutcome.Ignored;
      const outcome = this.install(
        pixels,
        item.name,
        true,
        project?.palette,
        false,
        project ?? undefined,
      );
      this.activeRecentId = id;
      return outcome;
    } catch (reason) {
      if (this.valid(generation)) this.reportError(reason, SessionOperation.Recent);
      return this.valid(generation) ? SessionOutcome.Error : SessionOutcome.Ignored;
    } finally {
      if (this.valid(generation)) this.publish({ busy: false });
    }
  }
  hasUnsavedChanges(): boolean {
    return this.hasUnsavedWork();
  }
  requestClose(exit = false, guardUnsaved = this.hasUnsavedWork()): SessionOutcome {
    if (this.disposed) return SessionOutcome.Ignored;
    this.invalidate();
    this.clearError();
    if (this.editor.getSnapshot().document && guardUnsaved) {
      this.askReplacement({ kind: "close", exit });
      return SessionOutcome.Confirmation;
    }
    return this.completeClose(exit);
  }
  private completeClose(exit: boolean): SessionOutcome {
    this.editor.document.close();
    this.activeRecentId = null;
    this.publish({
      documentActivation: this.state.documentActivation + 1,
      documentActivationKind: "close",
      exitRequests: this.state.exitRequests + (exit ? 1 : 0),
      replacement: null,
      pendingImport: null,
    });
    return SessionOutcome.Closed;
  }
  /** Save must finish successfully and leave no newer edits before the pending intent may run. */
  async saveAndContinue(): Promise<SessionOutcome> {
    const intent = this.replacement,
      generation = this.generation;
    if (!intent || this.disposed) return SessionOutcome.Ignored;
    const result = await this.save(SessionSaveIntent.Save);
    if (!this.valid(generation) || this.replacement !== intent) return SessionOutcome.Ignored;
    if (result !== SessionOutcome.Created) return result;
    if (this.hasUnsavedWork()) return SessionOutcome.Confirmation;
    return this.confirmReplacement();
  }
  canSave(): boolean {
    return (
      !this.disposed &&
      !this.state.busy &&
      !this.state.saving &&
      !!this.editor.getSnapshot().document
    );
  }
  getLastSaveMethod() {
    return this.lastSaveMethod;
  }
  /** Do not open a second interactive workflow over asynchronous IO or a domain prompt. */
  canStartInteraction(): boolean {
    return !this.disposed && !this.state.busy && !this.state.saving && this.state.prompt === null;
  }
  async save(
    intent: SessionSaveIntent = SessionSaveIntent.Save,
    suggestedName?: string,
  ): Promise<SessionOutcome> {
    if (!this.canSave()) return SessionOutcome.Ignored;
    this.lastSaveMethod = null;
    const editor = this.editor;
    if (editor.getSnapshot().inlineText && !editor.drawing.text.commitInlineText()) {
      this.reportError(
        editor.getSnapshot().error ??
          "The current text could not be applied. Unlock the layer or cancel the text edit.",
        SessionOperation.Save,
      );
      return SessionOutcome.Error;
    }
    if (editor.getSnapshot().floatingPaste && !editor.clipboard.commitFloatingPaste())
      return SessionOutcome.Error;
    const before = editor.getSnapshot(),
      beforeRecentId = this.activeRecentId;
    if (!before.document) return SessionOutcome.Ignored;
    this.publish({ saving: true });
    try {
      const timeline = before.document.timeline;
      const requiresProject =
        !!timeline &&
        (before.document.format === "aseprite" ||
          !!timeline.asepriteSource ||
          timeline.layers.some((layer) => layer.kind === "tilemap") ||
          timeline.layers.length > 1 ||
          timeline.frames.length > 1);
      const needsProject =
        intent !== SessionSaveIntent.Export &&
        !!timeline &&
        (requiresProject || !!this.ports.writeProject);
      // Aseprite reference layers are editing guides: display previews may include them,
      // flattened PNG output must use the export renderer.
      let project: SessionProject | undefined;
      if (needsProject) {
        if (!this.ports.writeProject)
          throw new Error("This session cannot save an Aseprite or animated sprite project.");
        const committed = !editor.hasPendingDocumentEdit()
          ? editor.getCommittedPersistenceSnapshot()
          : null;
        // Reuse already detached committed buffers, with current navigation.
        // An active edit retains a fresh isolated snapshot of its exact live
        // state. Neither path lends mutable document buffers to an async port.
        if (committed && isCommittedPersistenceSnapshot(committed))
          project = projectFromCommittedPersistenceSnapshot(committed, timeline!);
        else {
          const image = editor.canvas.composite();
          syncTimeline(before.document);
          // A staged tilemap projection may exist only in the active layer.
          // Retain its exact export raster before the async format picker; the
          // ordinary committed path can generate PNG lazily from its timeline.
          const pendingProject: SessionProject = {
            image,
            timeline: before.document.timeline!,
            palette: before.document.palette,
            pngImage: editor.canvas.exportComposite(),
          };
          project = cloneEditorProject(pendingProject);
        }
      }
      const pixels = project?.image ?? editor.canvas.exportComposite();
      // These browser write ports are invoked before the first await so a
      // File System Access picker retains the originating user activation.
      const writeName = suggestedName?.trim() || before.document.name;
      const result = project
        ? await this.ports.writeProject!(project, writeName, intent, this.documentKey)
        : await this.ports.write(pixels, writeName, intent, this.documentKey);
      if (this.disposed) return SessionOutcome.Ignored;
      if ("cancelled" in result) return SessionOutcome.Cancelled;
      this.lastSaveMethod = result.method;
      if (this.ports.listRecentImages) await this.restoreRecent();
      if (this.disposed) return SessionOutcome.Ignored;
      const now = editor.getSnapshot();
      const writeRecentId = result.recentIdentity
        ? (this.recentIdentities?.resolve(result.recentIdentity) ?? result.recentIdentity)
        : null;
      const recentIdentity =
        intent === SessionSaveIntent.Export
          ? null
          : intent === SessionSaveIntent.SaveAs
            ? writeRecentId
            : writeRecentId && writeRecentId !== beforeRecentId
              ? writeRecentId
              : (beforeRecentId ?? writeRecentId);
      // The file has already been written. A memory failure while generating
      // the optional recent-file preview must not turn a successful save into
      // a failed save or leave the document incorrectly marked dirty.
      let savedRecent: string | null = null;
      try {
        savedRecent = this.remember(pixels, result.name, recentIdentity, project, true);
      } catch (reason) {
        this.reportError(reason, SessionOperation.Recent);
      }
      if (savedRecent && intent !== SessionSaveIntent.Export && result.recentIdentity)
        this.recentIdentities?.link(result.recentIdentity, savedRecent);
      if (
        now.document !== null &&
        now.document.id === before.document.id &&
        now.document.name === before.document.name &&
        now.persistenceRevision === before.persistenceRevision &&
        !editor.hasPendingDocumentEdit() &&
        now.floatingPaste === before.floatingPaste &&
        now.inlineText === before.inlineText &&
        now.selectionTransform === before.selectionTransform
      ) {
        if (intent !== SessionSaveIntent.Export) {
          editor.history.markSaved(result.name, result.format ?? (project ? "aseprite" : "png"));
          this.activeRecentId = savedRecent;
        }
      }
      await this.flushPersistence();
      if (this.disposed) return SessionOutcome.Ignored;
      this.publish({
        notice: result.downloadFallback
          ? "The selected location could not be saved. A copy download was started."
          : `${result.method === "download" ? "Downloaded" : "Saved"} ${result.name}`,
      });
      return SessionOutcome.Created;
    } catch (reason) {
      if (this.disposed) return SessionOutcome.Ignored;
      if (cancelled(reason)) return SessionOutcome.Cancelled;
      this.reportError(reason, SessionOperation.Save);
      return SessionOutcome.Error;
    } finally {
      if (!this.disposed) this.publish({ saving: false });
    }
  }
  validateText(text: string): string | null {
    const font = this.editor.getSnapshot().settings.font;
    return font ? validateBitmapText(text, font) : "Select a bitmap font before adding text.";
  }
  acceptText(text: string, scale: number, color: Rgba, viewport: SessionSize): boolean {
    if (this.disposed) return false;
    if (!text) {
      this.editor.drawing.settings.setSettings({ text: "", textScale: scale });
      return true;
    }
    const error = this.validateText(text);
    if (error) {
      this.reportError(error, SessionOperation.Text);
      return false;
    }
    const accepted = this.editor.drawing.text.beginTextPasteInViewport(
      text,
      scale,
      viewport,
      color,
    );
    if (!accepted) {
      const error = this.editor.getSnapshot().error;
      if (error) this.reportError(error, SessionOperation.Text);
    }
    return accepted;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelPersistenceRetry();
    ++this.generation;
    this.importAnalyses.clear();
    this.previewQueued = false;
    this.candidate = null;
    this.replacement = null;
    for (const source of this.ownedSources.keys()) this.release(source);
    this.listeners.clear();
    this.ports.dispose?.();
  }
}
