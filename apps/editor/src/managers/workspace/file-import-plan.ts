import type { SessionSource } from "@xprite/editor-core/session";

export const DEFAULT_SEQUENCE_FRAME_DURATION_MS = 100;
export const MIN_SEQUENCE_FRAME_DURATION_MS = 1;
export const MAX_SEQUENCE_FRAME_DURATION_MS = 65535;
const RASTER_LAYER_IMAGE_EXTENSION = /\.(?:png|webp|jpe?g|bmp|gif|avif)$/i;

export enum FileImportKind {
  Document = "document",
  PngSequence = "png-sequence",
  ImageFrames = "image-frames",
  ImageLayers = "image-layers",
}

export type FileImportItem =
  | { kind: FileImportKind.Document; source: SessionSource<string> }
  | {
      kind: FileImportKind.PngSequence;
      name: string;
      sources: readonly SessionSource<string>[];
      durationMs: number;
    }
  | {
      kind: FileImportKind.ImageFrames;
      name: string;
      sources: readonly SessionSource<string>[];
      durationMs: number;
    }
  | {
      kind: FileImportKind.ImageLayers;
      name: string;
      sources: readonly SessionSource<string>[];
    };

export interface NumberedPngGroup {
  name: string;
  sources: readonly SessionSource<string>[];
}

/** Only selected files can participate; browsers cannot enumerate their siblings. */
export function numberedPngGroups(sources: readonly SessionSource<string>[]): NumberedPngGroup[] {
  const candidates = new Map<
    string,
    { prefix: string; files: { source: SessionSource<string>; number: bigint }[] }
  >();
  for (const source of sources) {
    const match = /^(.*?)(\d+)\.png$/i.exec(source.name);
    if (!match) continue;
    // Prefix casing is significant: two differently named assets must stay separate.
    const prefix = match[1];
    const group = candidates.get(prefix) ?? { prefix, files: [] };
    group.files.push({ source, number: BigInt(match[2]) });
    candidates.set(prefix, group);
  }
  return (
    [...candidates.values()]
      .filter((group) => group.files.length > 1)
      // Duplicate frame numbers are ambiguous, so open those files independently.
      .filter(
        (group) => new Set(group.files.map((file) => file.number)).size === group.files.length,
      )
      .map((group) => ({
        name: `${group.prefix.replace(/[-_. ]+$/, "") || "Animation"}.aseprite`,
        sources: group.files
          .sort((left, right) =>
            left.number < right.number ? -1 : left.number > right.number ? 1 : 0,
          )
          .map((file) => file.source),
      }))
  );
}

export function fileImportPlan(
  sources: readonly SessionSource<string>[],
  groups: readonly NumberedPngGroup[] = [],
  durationMs = DEFAULT_SEQUENCE_FRAME_DURATION_MS,
): FileImportItem[] {
  const groupBySource = new Map(
    groups.flatMap((group) => group.sources.map((source) => [source.source, group] as const)),
  );
  const emitted = new Set<NumberedPngGroup>();
  return sources.flatMap((source): FileImportItem[] => {
    const group = groupBySource.get(source.source);
    if (!group) return [{ kind: FileImportKind.Document, source }];
    if (emitted.has(group)) return [];
    emitted.add(group);
    return [
      { kind: FileImportKind.PngSequence, name: group.name, sources: group.sources, durationMs },
    ];
  });
}

const NATURAL_FILENAME_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/** Sort raster sources by filename in natural numeric order (e.g. frame2 < frame10). */
function sortImageSourcesNaturally(
  sources: readonly SessionSource<string>[],
): SessionSource<string>[] {
  return [...sources].sort((left, right) =>
    NATURAL_FILENAME_COLLATOR.compare(left.name, right.name),
  );
}

/** Detect when multi-selected raster files look like a numbered animation sequence (any image format). */
export function looksLikeNumberedImageSequence(sources: readonly SessionSource<string>[]): boolean {
  if (sources.length < 2) return false;
  const prefixes = new Set<string>();
  const numbers = new Set<bigint>();
  for (const source of sources) {
    const match = /^(.*?)(\d+)\.[^.]+$/i.exec(source.name);
    if (!match) return false;
    prefixes.add(match[1]);
    numbers.add(BigInt(match[2]));
  }
  return prefixes.size === 1 && numbers.size === sources.length;
}

/** Multiple raster images can be imported as animation frames, stacked layers, or separate tabs. */
export function multiImageCandidates(
  sources: readonly SessionSource<string>[],
): SessionSource<string>[] {
  const images = sources.filter((source) => RASTER_LAYER_IMAGE_EXTENSION.test(source.name));
  return images.length >= 2 ? images : [];
}

function groupedProjectName(sources: readonly SessionSource<string>[], fallback: string): string {
  const first = sources[0]?.name ?? "";
  const numbered = /^(.*?)\d+\.[^.]+$/i.exec(first);
  const stripped = (numbered ? numbered[1] : first.replace(/\.[^.]+$/, ""))
    .replace(/[-_. ]+$/, "")
    .replace(/^\d+[-_. ]+/, "")
    .trim();
  return `${stripped || fallback}.aseprite`;
}

export function fileFramesImportPlan(
  sources: readonly SessionSource<string>[],
  frameSources: readonly SessionSource<string>[],
  durationMs = DEFAULT_SEQUENCE_FRAME_DURATION_MS,
): FileImportItem[] {
  if (frameSources.length < 2) return fileImportPlan(sources);
  const ordered = sortImageSourcesNaturally(frameSources);
  const grouped = new Set(ordered.map((source) => source.source));
  const projectName = groupedProjectName(ordered, "Animation");
  let emitted = false;
  return sources.flatMap((source): FileImportItem[] => {
    if (!grouped.has(source.source)) return [{ kind: FileImportKind.Document, source }];
    if (emitted) return [];
    emitted = true;
    return [{ kind: FileImportKind.ImageFrames, name: projectName, sources: ordered, durationMs }];
  });
}

export function fileLayersImportPlan(
  sources: readonly SessionSource<string>[],
  layerSources: readonly SessionSource<string>[],
): FileImportItem[] {
  if (layerSources.length < 2) return fileImportPlan(sources);
  const grouped = new Set(layerSources.map((source) => source.source));
  const projectName = groupedProjectName(layerSources, "Layered");
  let emitted = false;
  return sources.flatMap((source): FileImportItem[] => {
    if (!grouped.has(source.source)) return [{ kind: FileImportKind.Document, source }];
    if (emitted) return [];
    emitted = true;
    return [{ kind: FileImportKind.ImageLayers, name: projectName, sources: layerSources }];
  });
}

export function importItemSources(item: FileImportItem): readonly SessionSource<string>[] {
  return item.kind === FileImportKind.Document ? [item.source] : item.sources;
}
