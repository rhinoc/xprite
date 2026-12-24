import { animalCrossingExporter } from "$/components/dialogs/export-dialog/exporters/animal-crossing";
import { beadExporter } from "$/components/dialogs/export-dialog/exporters/beads";
import { imageExporter } from "$/components/dialogs/export-dialog/exporters/image";
import {
  spriteSheetExporter,
  tilesetExporter,
} from "$/components/dialogs/export-dialog/exporters/sheet";
import type { RegisteredExporter } from "$/managers/files/exporter-registry";

export const defaultExporters: readonly RegisteredExporter[] = [
  imageExporter,
  spriteSheetExporter,
  tilesetExporter,
  animalCrossingExporter,
  beadExporter,
];
