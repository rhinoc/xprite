import { deflateSync, Inflate } from "fflate";

import type { ShareCompressionOptions } from "@xprite/editor-core/import-export";

const ZSTD_MAGIC = 0xfd2fb528;
const ZSTD_SCREEN_LEVEL = 6;
const ZSTD_LEVEL = 19;
const ZSTD_HIGH_LEVEL = 20;
const ZSTD_MAX_LEVEL = 22;
const MAX_HIGH_COMPRESSION_BYTES = 2 * 1024 * 1024;
const MAX_FINAL_COMPRESSION_BYTES = 1024 * 1024;
const DEFLATE_SCREEN_LEVEL = 6;
const DEFLATE_LEVEL = 9;
const INFLATE_INPUT_CHUNK_BYTES = 128;
const CONTENT_SIZE_LENGTHS = [0, 2, 4, 8];
const DICTIONARY_LENGTHS = [0, 1, 2, 4];
const ZSTD_SINGLE_SEGMENT = 32;
const ZSTD_RESERVED_BITS = 24;
const ZSTD_CONTENT_SIZE_SHIFT = 6;
const TWO_BYTE_CONTENT_SIZE_OFFSET = 256;
const BYTE_BITS = 8;

enum ShareCompression {
  Stored,
  Deflate,
  Zstd,
}

let zstdModule: Promise<typeof import("@bokuweb/zstd-wasm")> | undefined;
function zstd() {
  zstdModule ??= import("@bokuweb/zstd-wasm")
    .then(async (module) => {
      await module.init();
      return module;
    })
    .catch((error: unknown) => {
      zstdModule = undefined;
      throw error;
    });
  return zstdModule;
}

function wrapCompressed(method: ShareCompression, payload: Uint8Array): Uint8Array {
  const result = new Uint8Array(payload.length + 1);
  result[0] = method;
  result.set(payload, 1);
  return result;
}

export async function smallestShareCompression(
  input: Uint8Array,
  options?: ShareCompressionOptions,
): Promise<Uint8Array> {
  if (options?.precompressed) return wrapCompressed(ShareCompression.Stored, input);
  let method = ShareCompression.Stored;
  let bytes = input;
  let usedZstd = false;
  // Screen candidates quickly with Zstd when WebAssembly is available; top
  // finalists are refined at maximum levels once candidate ranking is complete.
  try {
    const compressed = (await zstd()).compress(input, ZSTD_SCREEN_LEVEL);
    usedZstd = true;
    if (compressed.length < bytes.length) {
      method = ShareCompression.Zstd;
      bytes = compressed;
    }
  } catch {
    // DEFLATE is implemented in JavaScript and does not require WebAssembly.
  }
  if (!usedZstd) {
    const deflated = deflateSync(input, { level: DEFLATE_SCREEN_LEVEL });
    if (deflated.length < bytes.length) {
      method = ShareCompression.Deflate;
      bytes = deflated;
    }
  }
  return wrapCompressed(method, bytes);
}

/** Spend the higher compression cost only on the top screened finalists. */
export async function refineShareCompression(
  input: Uint8Array,
  best: Uint8Array,
): Promise<Uint8Array> {
  const deflated = deflateSync(input, { level: DEFLATE_LEVEL });
  if (deflated.length + 1 < best.length) {
    best = wrapCompressed(ShareCompression.Deflate, deflated);
  }
  try {
    const module = await zstd();
    const levels = [ZSTD_LEVEL];
    if (input.length <= MAX_HIGH_COMPRESSION_BYTES) levels.push(ZSTD_HIGH_LEVEL);
    if (input.length <= MAX_FINAL_COMPRESSION_BYTES) levels.push(ZSTD_MAX_LEVEL);
    for (const level of levels) {
      const bytes = module.compress(input, level);
      if (bytes.length + 1 >= best.length) continue;
      best = wrapCompressed(ShareCompression.Zstd, bytes);
    }
  } catch {
    // The ordinary JavaScript result remains usable without WASM.
  }
  return best;
}

/** Reject unknown/unbounded frame sizes before the library allocates a WASM heap.
 * Its native ZSTD_decompress uses this verified size as the output capacity. */
function validateZstdSize(bytes: Uint8Array, maxBytes: number): void {
  if (bytes.length < 6) throw new Error("Invalid share data.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== ZSTD_MAGIC) throw new Error("Invalid share data.");
  const descriptor = bytes[4];
  if (descriptor & ZSTD_RESERVED_BITS) throw new Error("Invalid share data.");
  const single = !!(descriptor & ZSTD_SINGLE_SEGMENT);
  const flag = descriptor >>> ZSTD_CONTENT_SIZE_SHIFT;
  const length = flag === 0 && single ? 1 : CONTENT_SIZE_LENGTHS[flag];
  const offset = 5 + (single ? 0 : 1) + DICTIONARY_LENGTHS[descriptor & 3];
  if (!length || offset + length > bytes.length) throw new Error("Invalid share data.");
  let size = 0;
  for (let index = 0; index < length; index++)
    size += bytes[offset + index] * 2 ** (index * BYTE_BITS);
  if (length === 2) size += TWO_BYTE_CONTENT_SIZE_OFFSET;
  if (!Number.isSafeInteger(size) || size > maxBytes)
    throw new Error("This shared project is too large. Export a file instead.");
  // Non-single-segment frames may otherwise request a huge decoder window.
  if (!single) {
    const window = bytes[5];
    const base = 2 ** (10 + (window >>> 3));
    if (base + (base / 8) * (window & 7) > maxBytes) throw new Error("Invalid share data.");
  }
}

export async function decompressShare(input: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  const bytes = input.subarray(1);
  if (input[0] === ShareCompression.Stored) {
    if (bytes.length > maxBytes) throw new Error("Invalid share data.");
    return bytes;
  }
  if (input[0] === ShareCompression.Zstd) {
    validateZstdSize(bytes, maxBytes);
    return (await zstd()).decompress(bytes, { defaultHeapSize: maxBytes });
  }
  if (input[0] !== ShareCompression.Deflate) throw new Error("Invalid share data.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const inflate = new Inflate((chunk) => {
    size += chunk.length;
    if (size > maxBytes)
      throw new Error("This shared project is too large. Export a file instead.");
    chunks.push(chunk);
  });
  for (let offset = 0; offset < bytes.length; offset += INFLATE_INPUT_CHUNK_BYTES)
    inflate.push(
      bytes.subarray(offset, offset + INFLATE_INPUT_CHUNK_BYTES),
      offset + INFLATE_INPUT_CHUNK_BYTES >= bytes.length,
    );
  if (!bytes.length) throw new Error("Invalid share data.");
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
