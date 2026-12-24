import { tUi } from "$/i18n";
import { exportDocumentSpriteSheet } from "$/managers/files/export-animation";
import { ExporterGroup, type ExporterDefinition } from "$/managers/files/exporter-registry";
import { SheetExporterId } from "$/managers/files/exporters/sheet-id";
import { hasExportableTileset, tilesetExportSource } from "$/managers/files/tileset-export-source";
import { colorProfileToSrgb, workingColorProfile } from "@xprite/editor-core/color";
import { SheetLayout } from "@xprite/editor-core/import-export";
import type { SpriteSheetOptions } from "@xprite/editor-core/import-export";

export { SheetExporterId };
export interface SheetExporterSource {
  documentKey: string;
  initialSource: "sprite" | "tilesets";
  preview(result: { pixels: import("@xprite/editor-core/base").PixelBuffer } | null): void;
}

export function normalizeSheetExportOptions(value: unknown): SpriteSheetOptions | null {
  if (!value || typeof value !== "object") return null;
  const options = value as SpriteSheetOptions;
  if (typeof options.name !== "string" || typeof options.dataName !== "string") return null;
  return {
    ...options,
    layout: Object.values(SheetLayout).includes(options.layout) ? options.layout : SheetLayout.Rows,
  };
}

export function sheetExporterDefinition(
  id: SheetExporterId,
): ExporterDefinition<SheetExporterSource, SpriteSheetOptions> {
  const tiles = id === SheetExporterId.Tileset;
  return {
    id,
    label: () => tUi(tiles ? "ui.tileset" : "ui.sprite.sheet"),
    group: ExporterGroup.Sheets,
    initialSize: { width: 562, height: 282 },
    helpUrl: "https://www.aseprite.org/docs/sprite-sheet/#export",
    available: ({ document }) => !tiles || hasExportableTileset(document),
    normalizeOptions: normalizeSheetExportOptions,
    canRepeat: ({ document }, options) =>
      options.source !== "tilesets" || hasExportableTileset(document),
    createSource: ({ documentKey, preview }) => ({
      documentKey,
      initialSource: tiles ? "tilesets" : "sprite",
      preview: (result) => preview(result?.pixels ?? null),
    }),
    async execute({ document }, options, ports) {
      const source = options.source === "tilesets" ? tilesetExportSource(document) : document;
      const result = await exportDocumentSpriteSheet(source, options, ports);
      return {
        names: result.names,
        ...(options.openGenerated
          ? {
              generated: {
                pixels: result.pixels,
                palette: source.palette?.map((color) =>
                  colorProfileToSrgb(color, workingColorProfile(source.timeline)),
                ),
                name: options.name,
              },
            }
          : {}),
      };
    },
  };
}
