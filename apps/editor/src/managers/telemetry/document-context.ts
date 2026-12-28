import { TelemetryImportMode, type TelemetryProperties } from "$/managers/ports/telemetry";
import type { DocumentWorkspace } from "$/managers/workspace/document-workspace";
import type { EditorDocument } from "@xprite/editor-core/document";
import type {
  PixelationAlgorithm,
  PixelationMode,
  PixelGridAnalysis,
  PixelationSettings,
} from "@xprite/pixelate";

// Keep enum values local so telemetry startup does not statically pull @xprite/pixelate.
const PIXELATION_MODE_RECOVER_GRID = "recover-grid" as PixelationMode;
const PIXELATION_ALGORITHM_CUSTOM_SIZE = "custom-size" as PixelationAlgorithm;
const PIXELATION_ALGORITHM_RESIZE = "resize" as PixelationAlgorithm;

export function documentTelemetryContext(document: EditorDocument | null): TelemetryProperties {
  if (!document) return {};
  return {
    canvas_width: document.width,
    canvas_height: document.height,
    layer_count: document.timeline?.layers.length ?? 1,
    frame_count: document.timeline?.frames.length ?? 1,
    palette_color_count: document.palette?.length ?? 0,
    file_format: document.format ?? "unknown",
  };
}

/** Reads canonical state only when emitting an event; never retains artwork or names. */
export function workspaceTelemetryContext(
  workspace: DocumentWorkspace,
  slotId = workspace.active.id,
): TelemetryProperties {
  const slot = workspace.getSlot(slotId);
  const snapshot = slot?.core.getSnapshot();
  const document = snapshot?.document ?? null;
  return {
    open_document_count: workspace.getSnapshot().tabs.length,
    document_dirty: Boolean(document && snapshot?.dirty),
    ...documentTelemetryContext(document),
    ...(slot && document ? { palette_color_count: slot.core.getSnapshot().palette.length } : {}),
  };
}

const KNOWN_FILE_FORMATS = new Set([
  "ase",
  "aseprite",
  "psd",
  "psb",
  "png",
  "apng",
  "gif",
  "jpg",
  "jpeg",
  "webp",
  "mp4",
  "webm",
  "mov",
  "m4v",
  "mkv",
  "ogv",
  "json",
  "pdf",
]);

export function telemetryFileFormat(name: string): string {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return KNOWN_FILE_FORMATS.has(extension)
    ? extension === "ase"
      ? "aseprite"
      : extension === "jpeg"
        ? "jpg"
        : extension
    : "unknown";
}

/** Matches PixelationBaseControls / resolvePixelationStrategy: real grid recovery vs general pixelation. */
export function telemetryImportMode(
  settings: Readonly<PixelationSettings>,
  grid?: PixelGridAnalysis | null,
  algorithm?: PixelationAlgorithm,
): TelemetryImportMode.Pixelate | TelemetryImportMode.RecoverGrid {
  if (settings.mode !== PIXELATION_MODE_RECOVER_GRID) return TelemetryImportMode.Pixelate;
  if (!settings.autoGrid) return TelemetryImportMode.RecoverGrid;
  const activeAlgorithm = grid?.algorithm ?? algorithm;
  const isRealGrid = Boolean(
    grid?.reliable &&
    activeAlgorithm !== PIXELATION_ALGORITHM_CUSTOM_SIZE &&
    activeAlgorithm !== PIXELATION_ALGORITHM_RESIZE,
  );
  return isRealGrid ? TelemetryImportMode.RecoverGrid : TelemetryImportMode.Pixelate;
}
