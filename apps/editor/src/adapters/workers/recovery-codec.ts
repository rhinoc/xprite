import type { AsepriteFileOptions } from "$/adapters/files/aseprite-files";
import { compressRecoveryBytes } from "$/adapters/workers/recovery-compression";
import type { EditorPersistenceSnapshot } from "@xprite/editor-core/document";
import type { AsepriteEncodeOptions } from "@xprite/editor-core/import-export/aseprite";
import {
  decodeRecoveryEnvelope,
  decodeRecoverySnapshot as decodeSnapshot,
  encodeRecoverySnapshot as encodeSnapshot,
} from "@xprite/editor-core/import-export/recovery";

type BrowserRecoveryDecodeOptions = Pick<
  AsepriteFileOptions,
  "inflate" | "decompressionStream" | "maxInflatedBytes" | "maxProjectBytes" | "onSourceBytes"
>;

/** Browser defaults around the portable recovery codec. Compression and optional
 * stream inflation belong to the host; envelopes and document reconstruction do not. */
export function encodeRecoverySnapshot(
  snapshot: EditorPersistenceSnapshot,
  deflate: NonNullable<AsepriteEncodeOptions["deflate"]> = compressRecoveryBytes,
): Promise<Uint8Array> {
  return encodeSnapshot(snapshot, deflate);
}

export async function decodeRecoverySnapshot(
  bytes: Uint8Array,
  options: BrowserRecoveryDecodeOptions = {},
): Promise<EditorPersistenceSnapshot> {
  const { metadata, project } = decodeRecoveryEnvelope(bytes);
  try {
    options.onSourceBytes?.(project.slice());
    let inflate = options.inflate;
    if (!inflate && (options.decompressionStream || options.maxInflatedBytes !== undefined)) {
      const { inflateAsepriteDeflate } = await import("$/adapters/files/aseprite-files");
      inflate = (compressed, expected) => inflateAsepriteDeflate(compressed, expected, options);
    }
    return await decodeSnapshot(bytes, {
      maxProjectBytes: options.maxProjectBytes,
      inflate,
      takeInflatedOwnership: !options.inflate,
      deferPixels: !options.inflate,
    });
  } catch (reason) {
    const { annotateAsepriteDecodeFailure } = await import("$/adapters/files/aseprite-files");
    throw await annotateAsepriteDecodeFailure(reason, project, metadata.name);
  }
}
