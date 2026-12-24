import type { ExportRecord } from "$/managers/files/export-preferences";
import type { ExportArtifact } from "$/managers/ports/export-output";
import type { RasterExportPort } from "$/managers/ports/raster-export";
import type { WebpExportPort } from "$/managers/ports/webp-export";
import { downloadBlob } from "@xprite/bedrock/browser/file-system";
import type { encodeImageBlob, encodePngBlob } from "@xprite/bedrock/browser/images";
import type { JsonStoragePort } from "@xprite/bedrock/browser/json-storage";

export async function downloadExportArtifact({ name, blob }: ExportArtifact): Promise<void> {
  downloadBlob(blob, name);
}

export interface ExportExecutionPorts {
  webp?: WebpExportPort;
  raster?: RasterExportPort;
  encodePng?: typeof encodePngBlob;
  encodeImage?: typeof encodeImageBlob;
  save?(artifact: ExportArtifact): Promise<void>;
  storage?: JsonStoragePort;
  rememberExport?(record: ExportRecord): void;
}

export enum SpriteSheetOutputFormat {
  Png = "png",
  Jpeg = "jpeg",
  Gif = "gif",
  Webp = "webp",
  Apng = "apng",
}

export class UnsupportedSpriteSheetOutputFormatError extends Error {
  constructor() {
    super("Unsupported sprite sheet output format.");
    this.name = "UnsupportedSpriteSheetOutputFormatError";
  }
}

export class SpriteSheetOutputEncoderUnavailableError extends Error {
  constructor(readonly format: SpriteSheetOutputFormat) {
    super(`The ${format} sprite sheet encoder is unavailable.`);
    this.name = "SpriteSheetOutputEncoderUnavailableError";
  }
}
