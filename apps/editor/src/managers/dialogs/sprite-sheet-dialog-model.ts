import { useRef } from "react";

import { useDialogEditorSource } from "$/managers/dialogs/internal-editor-source";
import { SheetExporterId, normalizeSheetExportOptions } from "$/managers/files/exporters/sheet";
import { tilesetExportSource } from "$/managers/files/tileset-export-source";
import { timelineTags } from "@xprite/editor-core";
import type { PixelBuffer } from "@xprite/editor-core";
import { INT16_MIN, MAX_IMAGE_DIMENSION } from "@xprite/editor-core/base";
import {
  canImportSpriteSheet,
  changeImportSpriteSheetOptions,
  defaultImportSpriteSheetOptions,
  defaultSpriteSheetOptions,
  renderSpriteSheet,
  SheetLayout,
  spriteSheetTileCounts,
  AsepriteTagDirection,
} from "@xprite/editor-core/import-export";
import type {
  ImportSpriteSheetOptions,
  SpriteSheetOptions,
  SpriteSheetResult,
} from "@xprite/editor-core/import-export";

export const SpriteSheetLayoutChoice = Object.freeze({
  Horizontal: SheetLayout.Horizontal,
  Vertical: SheetLayout.Vertical,
  Rows: SheetLayout.Rows,
  Columns: SheetLayout.Columns,
  Packed: SheetLayout.Packed,
});
export const SPRITE_SHEET_ORIGIN_MIN = INT16_MIN;
export const SPRITE_SHEET_DIMENSION_MAX = MAX_IMAGE_DIMENSION;
export type SpriteSheetDialogOptions = SpriteSheetOptions;
export type ImportSpriteSheetDialogOptions = ImportSpriteSheetOptions;
export type SpriteSheetPreviewResult = SpriteSheetResult;
export interface SpriteSheetImageView extends Pick<PixelBuffer, "width" | "height" | "data"> {}

const EMPTY_SPRITE_SHEET_OPTIONS: SpriteSheetDialogOptions = {
  source: "sprite",
  name: "untitled.png",
  dataName: "untitled.json",
  scalePercent: 100,
  area: "canvas",
  layers: "visible",
  frame: 0,
  frames: "all",
  direction: AsepriteTagDirection.Forward,
  layout: SheetLayout.Rows,
  constraint: "none",
  constraintWidth: 1,
  constraintHeight: 1,
  borderPadding: 0,
  shapePadding: 0,
  innerPadding: 0,
  trimSprite: false,
  trimCels: false,
  trimByGrid: false,
  tagnameFormat: "{tag}",
  extrude: false,
  mergeDuplicates: false,
  powerOfTwo: false,
  splitLayers: false,
  splitTags: false,
  dataFormat: "hash",
  imageEnabled: false,
  dataEnabled: false,
  listLayers: true,
  listTags: true,
  listSlices: true,
  filenameFormat: "{title} {frame}.{extension}",
  openGenerated: false,
};

export function createImportSpriteSheetOptions(image: SpriteSheetImageView) {
  return defaultImportSpriteSheetOptions(image);
}

export function updateImportSpriteSheetOptions<K extends keyof ImportSpriteSheetDialogOptions>(
  image: SpriteSheetImageView,
  options: ImportSpriteSheetDialogOptions,
  key: K,
  value: ImportSpriteSheetDialogOptions[K],
) {
  return changeImportSpriteSheetOptions(image, options, key, value);
}

export function getImportSpriteSheetTileCounts(
  image: Pick<SpriteSheetImageView, "width" | "height">,
  options: ImportSpriteSheetDialogOptions,
) {
  return spriteSheetTileCounts(image, options);
}

export function canImportSpriteSheetOptions(
  image: Pick<SpriteSheetImageView, "width" | "height">,
  options: ImportSpriteSheetDialogOptions,
) {
  return canImportSpriteSheet(image, options);
}

export function useSpriteSheetDialogModel(documentKey?: string) {
  const source = useDialogEditorSource(documentKey);
  // Canvas previews publish a temporary sheet document; continue rendering the original source.
  const document = useRef(source.document).current;
  const exportPreferences = source.exportPreferences;
  const view = document
    ? {
        name: document.name,
        tags: document.timeline ? timelineTags(document.timeline).map((tag) => tag.name) : [],
      }
    : { name: "Untitled", tags: [] as string[] };
  return {
    document: view,
    available: !!document,
    createInitialOptions(
      initialSource?: SpriteSheetDialogOptions["source"],
    ): SpriteSheetDialogOptions {
      const remembered = normalizeSheetExportOptions(
        exportPreferences.options?.[
          initialSource === "tilesets" ? SheetExporterId.Tileset : SheetExporterId.SpriteSheet
        ],
      );
      const options = document
        ? remembered
          ? {
              ...structuredClone(remembered),
              frame: document.timeline?.activeFrame ?? 0,
              area:
                remembered.area === "selection" && document.selection
                  ? ("selection" as const)
                  : ("canvas" as const),
            }
          : {
              ...defaultSpriteSheetOptions(document),
              name: `${document.name.trim().replace(/\.[^.]*$/, "") || "untitled"}.png`,
              imageEnabled: true,
            }
        : EMPTY_SPRITE_SHEET_OPTIONS;
      return initialSource
        ? {
            ...options,
            source: initialSource,
            ...(initialSource === "tilesets"
              ? { layers: "selected" as const, frames: "current" as const }
              : {}),
          }
        : options;
    },
    renderPreview(options: SpriteSheetDialogOptions): SpriteSheetPreviewResult | null {
      if (!document) return null;
      return renderSpriteSheet(
        options.source === "tilesets" ? tilesetExportSource(document) : document,
        options,
      );
    },
  };
}
