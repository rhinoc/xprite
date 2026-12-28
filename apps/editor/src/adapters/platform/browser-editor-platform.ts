import { sharedAgentPreviewDirectory } from "$/adapters/agent/preview-directory";
import { browserColorSampling } from "$/adapters/colors/browser-color-sampling";
import { createBrowserExportOutputPort } from "$/adapters/files/browser-export-output";
import { decodeImage } from "$/adapters/files/images";
import { createBrowserHapticsPort } from "$/adapters/input/browser-haptics";
import { browserPointerSamples } from "$/adapters/input/browser-pointer-samples";
import { connectBrowserStylusTouchDefaults } from "$/adapters/input/browser-stylus-touch";
import { BrowserWheelInput } from "$/adapters/input/browser-wheel";
import { debugInput, type DebugInputEvent } from "$/adapters/input/debug-input-log";
import {
  editorCursor,
  paintingCrosshairPixels,
  selectionHandleCursor,
} from "$/adapters/input/editor-cursors";
import { browserKeyboardLikelyAvailable } from "$/adapters/input/keyboard-capability";
import { createPaintingCursorRenderer } from "$/adapters/input/painting-cursors";
import { releaseEditorFocus } from "$/adapters/input/release-editor-focus";
import { createBrowserEditorLocation } from "$/adapters/platform/browser-editor-location";
import { createBrowserStartupScreen } from "$/adapters/platform/browser-startup-screen";
import { createBrowserLocalFontsPort } from "$/adapters/rendering/browser-local-fonts";
import { rasterizeEditorTextFont } from "$/adapters/rendering/editor-font";
import { ReferenceViewportCache } from "$/adapters/rendering/reference-viewport-cache";
import { createBrowserShortcutFilePort } from "$/adapters/shortcuts/browser-shortcut-files";
import { IndexedDbUserPresets } from "$/adapters/storage/indexeddb/user-presets";
import type { AnimalCrossingExportPort } from "$/managers/ports/animal-crossing-export";
import type { ExportOutputPort } from "$/managers/ports/export-output";
import {
  EditorPrimaryModifier,
  type EditorCursorName,
  type EditorPlatformPorts,
} from "$/managers/ports/platform";
import type { RasterExportPort } from "$/managers/ports/raster-export";
import type { ProjectSharingPort } from "$/managers/ports/sharing";
import type { WebpExportPort } from "$/managers/ports/webp-export";
import { createJsonStorage } from "@xprite/bedrock/browser/json-storage";
import { browserLocalStorage } from "@xprite/bedrock/browser/localstorage";
import { cursorStyle, type CursorName } from "@xprite/ui/cursor";

function browserCursorName(name: EditorCursorName | string): CursorName {
  return name as CursorName;
}

function createLazyRasterExportPort(): RasterExportPort {
  let portPromise: Promise<RasterExportPort> | null = null;
  const load = () =>
    (portPromise ??= import("$/adapters/files/raster-export").then(
      ({ createBrowserRasterExportPort }) => createBrowserRasterExportPort(),
      (error: unknown) => {
        portPromise = null;
        throw error;
      },
    ));
  return {
    encodePngPlan: (plan, options) => load().then((port) => port.encodePngPlan(plan, options)),
    encodePngBuffer: (pixels, options) =>
      load().then((port) => port.encodePngBuffer(pixels, options)),
    encodeJpegPlan: (plan, qualityPercent, options) =>
      load().then((port) => port.encodeJpegPlan(plan, qualityPercent, options)),
    encodeJpegBuffer: (pixels, qualityPercent, options) =>
      load().then((port) => port.encodeJpegBuffer(pixels, qualityPercent, options)),
    encodeGifSources: (frames, options) =>
      load().then((port) => port.encodeGifSources(frames, options)),
    encodeGifBuffer: (pixels, options) =>
      load().then((port) => port.encodeGifBuffer(pixels, options)),
  };
}

function createLazyAnimalCrossingExportPort(
  exportOutput: ExportOutputPort,
): AnimalCrossingExportPort {
  let loadedPort: AnimalCrossingExportPort | null = null;
  let portPromise: Promise<AnimalCrossingExportPort> | null = null;
  const load = () =>
    (portPromise ??= import("$/adapters/files/browser-animal-crossing-export").then(
      ({ createBrowserAnimalCrossingExportPort }) => {
        loadedPort = createBrowserAnimalCrossingExportPort(exportOutput);
        return loadedPort;
      },
      (error: unknown) => {
        portPromise = null;
        throw error;
      },
    ));
  return {
    preview: (pixels, settings, selected, signal) =>
      load().then((port) => port.preview(pixels, settings, selected, signal)),
    releasePreview: (pixels) => loadedPort?.releasePreview(pixels),
    save: (result, name) => load().then((port) => port.save(result, name)),
    saveQr: (pixels, name) => load().then((port) => port.saveQr(pixels, name)),
  };
}

function createLazyProjectSharingPort(): ProjectSharingPort {
  let loadedPort: ProjectSharingPort | null = null;
  let portPromise: Promise<ProjectSharingPort> | null = null;
  const load = () =>
    (portPromise ??= import("$/adapters/sharing/browser-project-sharing").then(
      ({ createBrowserProjectSharing }) => {
        loadedPort = createBrowserProjectSharing();
        return loadedPort;
      },
      (error: unknown) => {
        portPromise = null;
        throw error;
      },
    ));
  return {
    canCopy: typeof navigator.clipboard?.writeText === "function",
    create: (source, limits, signal) => load().then((port) => port.create(source, limits, signal)),
    release: (artifact) => loadedPort?.release(artifact),
    copy: (url) => load().then((port) => port.copy(url)),
    downloadQr: (artifact, name) => {
      if (loadedPort) loadedPort.downloadQr(artifact, name);
      else void load().then((port) => port.downloadQr(artifact, name));
    },
  };
}

function createLazyWebpExportPort(): WebpExportPort {
  let portPromise: Promise<WebpExportPort> | null = null;
  const load = () =>
    (portPromise ??= import("$/adapters/files/webp-export").then(
      ({ createBrowserWebpExportPort }) => createBrowserWebpExportPort(),
      (error: unknown) => {
        portPromise = null;
        throw error;
      },
    ));
  return {
    supportsLossless: () => typeof Worker === "function",
    encode: (frames, options) => load().then((port) => port.encode(frames, options)),
  };
}

/** Concrete browser capabilities wired once by the editor application root. */
export function createBrowserEditorPlatformPorts(): EditorPlatformPorts {
  const primaryModifier = /Mac|iPhone|iPad|iPod/i.test(navigator.platform)
    ? EditorPrimaryModifier.Command
    : EditorPrimaryModifier.Control;
  const exportOutput = createBrowserExportOutputPort();
  return {
    startupScreen: createBrowserStartupScreen(),
    navigation: {
      location: createBrowserEditorLocation(),
      openExternal: (url) => {
        window.open(url, "_blank", "noopener,noreferrer");
      },
    },
    colorSampling: browserColorSampling,
    preferences: createJsonStorage(browserLocalStorage),
    userPresets: new IndexedDbUserPresets(),
    shortcutFiles: createBrowserShortcutFilePort(primaryModifier),
    files: {
      exportOutput,
      raster: createLazyRasterExportPort(),
      savePaletteFile: (request) =>
        import("$/adapters/files/palette-files").then(({ saveBrowserPaletteFile }) =>
          saveBrowserPaletteFile(request),
        ),
      decodePaletteImageBytes: (bytes, name) =>
        import("$/adapters/files/palette-files").then(({ decodeBrowserPaletteImage }) =>
          decodeBrowserPaletteImage(bytes, name),
        ),
      animalCrossingExport: createLazyAnimalCrossingExportPort(exportOutput),
      sharing:
        !__XPRITE_ITCH__ && typeof Worker === "function"
          ? createLazyProjectSharingPort()
          : undefined,
      decodeAsepriteBlob: (blob, fileName) =>
        import("$/adapters/files/aseprite-files").then(({ decodeAsepriteBlob }) =>
          decodeAsepriteBlob(blob, fileName),
        ),
      decodeImageBlob: decodeImage,
      selectReferenceImage: (signal) =>
        import("$/adapters/files/reference-image").then(({ createReferenceImageSelector }) =>
          createReferenceImageSelector(decodeImage)(signal),
        ),
      webp: createLazyWebpExportPort(),
    },
    input: {
      keyboardLikelyAvailable: browserKeyboardLikelyAvailable(),
      primaryModifier,
      haptics: createBrowserHapticsPort(),
      releaseEditorFocus,
      cursorStyle: (name, fallback) => cursorStyle(browserCursorName(name), fallback),
    },
    canvasRendering: {
      createReferenceCache: () => new ReferenceViewportCache(),
    },
    wheelInput: new BrowserWheelInput(),
    canvasInput: {
      connectStylusTouchDefaults: connectBrowserStylusTouchDefaults,
      pointerSamples: browserPointerSamples,
      cursors: {
        createPaintingCursorRenderer,
        cursorStyle: (name, fallback) => cursorStyle(browserCursorName(name), fallback),
        editorCursor,
        selectionHandleCursor,
        paintingCrosshairPixels,
      },
      debugInput: (kind, event, details, options) =>
        debugInput(kind, event, details as Partial<DebugInputEvent> | undefined, options),
    },
    font: {
      localFonts: createBrowserLocalFontsPort(),
      rasterize: rasterizeEditorTextFont,
    },
    agentPreview: {
      status: async () => {
        const directory = sharedAgentPreviewDirectory();
        if (!directory.supported) return { state: "unavailable" };
        const handle = await directory.granted();
        return handle ? { state: "connected", name: handle.name } : { state: "disconnected" };
      },
      connect: async () => (await sharedAgentPreviewDirectory().connect()) !== null,
      disconnect: () => sharedAgentPreviewDirectory().disconnect(),
    },
  };
}
