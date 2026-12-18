import { deflateSync, Inflate } from "fflate";

import { Writer } from "$/import-export/aseprite/binary-writer";
import {
  decodeIndexedContextCels,
  decodeRgbaContextCels,
  encodeIndexedContextCels,
  encodeRgbaContextCels,
  medPredict,
  type ContextCelMeta,
} from "$/import-export/sharing/pixel-context-codec";
import { crc32 } from "@xprite/bedrock/common/crc32";
import { decodeUtf8 } from "@xprite/bedrock/common/utf8";

const FILE_HEADER_BYTES = 128;
const FRAME_HEADER_BYTES = 16;
const CHUNK_HEADER_BYTES = 6;
const CEL_HEADER_BYTES = 26;
const CEL_CHUNK = 0x2005;
const PALETTE_CHUNK = 0x2019;
const PALETTE_HEADER_BYTES = 26;
const PALETTE_ENTRY_BYTES = 6;
const PALETTE_FIRST_OFFSET = 10;
const PALETTE_LAST_OFFSET = 14;
const ASE_MAGIC_OFFSET = 4;
const ASE_FRAME_COUNT_OFFSET = 6;
const ASE_DEPTH_OFFSET = 12;
const FRAME_MAGIC_OFFSET = 4;
const CHUNK_TYPE_OFFSET = 4;
const CEL_LAYER_OFFSET = 6;
const CEL_X_OFFSET = 8;
const CEL_Y_OFFSET = 10;
const CEL_TYPE_OFFSET = 13;
const CEL_WIDTH_OFFSET = 22;
const CEL_HEIGHT_OFFSET = 24;
const PIXEL_WIDTH_BACK_OFFSET = 4;
const PIXEL_HEIGHT_BACK_OFFSET = 2;
const PIXEL_Y_BACK_OFFSET = 16;
const PIXEL_X_BACK_OFFSET = 18;
const PIXEL_LAYER_BACK_OFFSET = 20;
const ASE_MAGIC = 0xa5e0;
const FRAME_MAGIC = 0xf1fa;
const CHANNEL_BITS = 8;
const BYTE_MASK = 255;
const GRAYSCALE_CHANNELS = 2;
const RGBA_CHANNELS = 4;
const RGB_CHANNELS = 3;
const SHIFT_G = 8;
const SHIFT_B = 16;
const SHIFT_A = 24;
const MAX_PALETTE = 256;
const MAX_BITPACK_PALETTE = 16;
const MAX_WIDE_PALETTE = 4096;
const TILE_SIZES = [8, 16, 32] as const;
const RGBA_TILE_SIZE = 16;
const WIDE_INDEX_BYTES = 2;
const MAX_NAME_BYTES = 256;
const TINY_ASE_BYTES = 4096;
const VARINT_BITS = 7;
const VARINT_MASK = 127;
const VARINT_CONTINUATION = 128;
const MAX_VARINT_BYTES = 4;
const META_DEFLATE_LEVEL = 9;
const META_STORED = 0;
const META_DEFLATED = 1;
const META_OVERHEAD_BYTES = 65_536;
const INFLATE_CHUNK_BYTES = 128;

enum Packing {
  Original,
  Planar,
  PlanarDelta,
  Indexed,
  IndexedDelta,
  IndexedBytes,
  IndexedLayerDelta,
  TiledPlanar,
  TiledIndexed,
  WideIndexed,
  IndexedContext,
  RgbaContext,
  IndexedCanvasLayerDelta,
  PlanarSubGreenMed,
}

interface PixelRange {
  offset: number;
  length: number;
  width: number;
  height: number;
  x: number;
  y: number;
  layer: number;
}

interface LayerSamples {
  samples: Uint8Array;
  width: number;
  height: number;
  x: number;
  y: number;
}

/** True when a packed candidate already contains entropy-coded pixel data and
 * does not benefit from outer Zstd/DEFLATE compression. */
export function isPrecompressedShareCandidate(data: Uint8Array): boolean {
  return data.length > 0 && (data[0] === Packing.IndexedContext || data[0] === Packing.RgbaContext);
}

function variable(writer: Writer, value: number): void {
  do {
    const rest = Math.floor(value / VARINT_CONTINUATION);
    writer.u8((value & VARINT_MASK) | (rest ? VARINT_CONTINUATION : 0));
    value = rest;
  } while (value);
}

class Reader {
  offset = 0;
  constructor(readonly data: Uint8Array) {}
  bytes(length: number): Uint8Array {
    if (!Number.isSafeInteger(length) || length < 0 || length > this.data.length - this.offset)
      throw new Error("Invalid share data.");
    const value = this.data.subarray(this.offset, this.offset + length);
    this.offset += length;
    return value;
  }
  byte(): number {
    return this.bytes(1)[0];
  }
  integer(length: number): number {
    const bytes = this.bytes(length);
    let value = 0;
    for (let index = 0; index < length; index++)
      value += bytes[index] * 2 ** (index * CHANNEL_BITS);
    return value;
  }
  variable(): number {
    let value = 0;
    for (let index = 0; index < MAX_VARINT_BYTES; index++) {
      const byte = this.byte();
      value += (byte & VARINT_MASK) * 2 ** (index * VARINT_BITS);
      if (!(byte & VARINT_CONTINUATION)) return value;
    }
    throw new Error("Invalid share data.");
  }
}

function writeCompressedMeta(writer: Writer, meta: Uint8Array): void {
  const deflated = deflateSync(meta, { level: META_DEFLATE_LEVEL });
  if (deflated.length < meta.length) {
    writer.u8(META_DEFLATED);
    variable(writer, deflated.length);
    writer.bytes(deflated);
  } else {
    writer.u8(META_STORED);
    variable(writer, meta.length);
    writer.bytes(meta);
  }
}

function readCompressedMeta(reader: Reader, maxBytes: number): Uint8Array {
  const method = reader.byte();
  const length = reader.variable();
  const raw = reader.bytes(length);
  if (method === META_STORED) {
    if (raw.length > maxBytes) throw new Error("Invalid share data.");
    return raw;
  }
  if (method !== META_DEFLATED || !raw.length) throw new Error("Invalid share data.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const inflate = new Inflate((chunk) => {
    size += chunk.length;
    if (size > maxBytes)
      throw new Error("This shared project is too large. Export a file instead.");
    chunks.push(chunk);
  });
  for (let offset = 0; offset < raw.length; offset += INFLATE_CHUNK_BYTES) {
    inflate.push(
      raw.subarray(offset, offset + INFLATE_CHUNK_BYTES),
      offset + INFLATE_CHUNK_BYTES >= raw.length,
    );
  }
  const output = new Uint8Array(size);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  return output;
}

/** Find only raw image cels. All other ASE bytes, including opaque metadata,
 * ICC profiles, linked cels and compressed tilesets, remain untouched. */
function pixelRanges(data: Uint8Array): { channels: number; ranges: PixelRange[] } {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.length < FILE_HEADER_BYTES || view.getUint16(ASE_MAGIC_OFFSET, true) !== ASE_MAGIC)
    throw new Error("Invalid share data.");
  const channels = view.getUint16(ASE_DEPTH_OFFSET, true) / CHANNEL_BITS;
  if (![1, GRAYSCALE_CHANNELS, RGBA_CHANNELS].includes(channels))
    throw new Error("Invalid share data.");
  const ranges: PixelRange[] = [];
  let frame = FILE_HEADER_BYTES;
  for (let index = 0; index < view.getUint16(ASE_FRAME_COUNT_OFFSET, true); index++) {
    if (
      frame + FRAME_HEADER_BYTES > data.length ||
      view.getUint16(frame + FRAME_MAGIC_OFFSET, true) !== FRAME_MAGIC
    )
      throw new Error("Invalid share data.");
    const end = frame + view.getUint32(frame, true);
    if (end > data.length || end < frame + FRAME_HEADER_BYTES)
      throw new Error("Invalid share data.");
    let chunk = frame + FRAME_HEADER_BYTES;
    while (chunk < end) {
      if (chunk + CHUNK_HEADER_BYTES > end) throw new Error("Invalid share data.");
      const length = view.getUint32(chunk, true);
      if (length < CHUNK_HEADER_BYTES || chunk + length > end)
        throw new Error("Invalid share data.");
      if (
        view.getUint16(chunk + CHUNK_TYPE_OFFSET, true) === CEL_CHUNK &&
        length >= CEL_HEADER_BYTES &&
        view.getUint16(chunk + CEL_TYPE_OFFSET, true) === 0
      ) {
        const width = view.getUint16(chunk + CEL_WIDTH_OFFSET, true);
        const height = view.getUint16(chunk + CEL_HEIGHT_OFFSET, true);
        const pixels = width * height * channels;
        if (pixels !== length - CEL_HEADER_BYTES) throw new Error("Invalid share data.");
        if (pixels)
          ranges.push({
            offset: chunk + CEL_HEADER_BYTES,
            length: pixels,
            width,
            height,
            x: view.getInt16(chunk + CEL_X_OFFSET, true),
            y: view.getInt16(chunk + CEL_Y_OFFSET, true),
            layer: view.getUint16(chunk + CEL_LAYER_OFFSET, true),
          });
      }
      chunk += length;
    }
    frame = end;
  }
  if (frame !== data.length) throw new Error("Invalid share data.");
  return { channels, ranges };
}

function readRgba32(data: Uint8Array, offset: number): number {
  return (
    (data[offset] |
      (data[offset + 1] << SHIFT_G) |
      (data[offset + 2] << SHIFT_B) |
      (data[offset + 3] << SHIFT_A)) >>>
    0
  );
}

function writeRgba32(data: Uint8Array, offset: number, value: number): void {
  data[offset] = value & BYTE_MASK;
  data[offset + 1] = (value >>> SHIFT_G) & BYTE_MASK;
  data[offset + 2] = (value >>> SHIFT_B) & BYTE_MASK;
  data[offset + 3] = (value >>> SHIFT_A) & BYTE_MASK;
}

function palettesFor(
  data: Uint8Array,
  ranges: readonly PixelRange[],
  limit = MAX_PALETTE,
): readonly Map<number, number>[] {
  const palette = new Map<number, number>();
  const frequency = new Uint32Array(limit);
  for (const range of ranges)
    for (let at = range.offset; at < range.offset + range.length; at += RGBA_CHANNELS) {
      const color = readRgba32(data, at);
      let index = palette.get(color);
      if (index === undefined) {
        if (palette.size === limit) return [];
        index = palette.size;
        palette.set(color, index);
      }
      frequency[index]++;
    }
  const ordered = [...palette.keys()].sort(
    (a, b) => frequency[palette.get(b)!] - frequency[palette.get(a)!],
  );
  return [palette, new Map(ordered.map((color, index) => [color, index]))];
}

function singleChannelSampleMap(
  data: Uint8Array,
  ranges: readonly PixelRange[],
): { toIndex: Uint8Array; toSample: Uint8Array } {
  const frequency = new Uint32Array(MAX_PALETTE);
  for (const range of ranges) {
    const end = range.offset + range.length;
    for (let at = range.offset; at < end; at++) frequency[data[at]]++;
  }
  const present: number[] = [];
  for (let sample = 0; sample < MAX_PALETTE; sample++) {
    if (frequency[sample] > 0) present.push(sample);
  }
  present.sort((a, b) => frequency[b] - frequency[a]);
  const toSample = Uint8Array.from(present);
  const toIndex = new Uint8Array(MAX_PALETTE);
  for (let index = 0; index < toSample.length; index++) toIndex[toSample[index]] = index;
  return { toIndex, toSample };
}

function previousLayerSample(
  previous: LayerSamples | undefined,
  sample: number,
  width: number,
): number {
  if (!previous) return 0;
  const x = sample % width;
  const y = Math.floor(sample / width);
  return x < previous.width && y < previous.height ? previous.samples[y * previous.width + x] : 0;
}

function previousCanvasLayerSample(
  previous: LayerSamples | undefined,
  sample: number,
  width: number,
  celX: number,
  celY: number,
): number {
  if (!previous) return 0;
  const x = (sample % width) + celX - previous.x;
  const y = Math.floor(sample / width) + celY - previous.y;
  return x >= 0 && x < previous.width && y >= 0 && y < previous.height
    ? previous.samples[y * previous.width + x]
    : 0;
}

/** Self-inverse delta that maps unchanged pixels to 0 while leaving changed pixels intact. */
function involutionDelta(value: number, reference: number): number {
  if (value === reference) return 0;
  if (value === 0) return reference;
  return value;
}

/** Tiled traversal with partial edge tiles, without a pixel-order allocation. */
function tiledPixel(sequence: number, width: number, height: number, tile: number): number {
  const y = Math.floor(sequence / (width * tile)) * tile;
  const rows = Math.min(tile, height - y);
  const within = sequence - y * width;
  const x = Math.floor(within / (rows * tile)) * tile;
  const columns = Math.min(tile, width - x);
  const local = within - x * rows;
  return (y + Math.floor(local / columns)) * width + x + (local % columns);
}

function hasAnyHiddenRgb(data: Uint8Array, ranges: readonly PixelRange[]): boolean {
  for (const range of ranges) {
    const end = range.offset + range.length;
    for (let at = range.offset; at < end; at += RGBA_CHANNELS) {
      if (!data[at + 3] && (data[at] || data[at + 1] || data[at + 2])) return true;
    }
  }
  return false;
}

function transformUniformPaletteEntries(
  buffer: Uint8Array,
  offset: number,
  count: number,
  inverse: boolean,
): void {
  const size = count * PALETTE_ENTRY_BYTES;
  const copy = buffer.subarray(offset, offset + size).slice();
  if (!inverse) {
    let prevG = 0;
    let prevRG = 0;
    let prevBG = 0;
    for (let index = 0; index < count; index++) {
      const src = index * PALETTE_ENTRY_BYTES;
      const r = copy[src + 2];
      const g = copy[src + 3];
      const b = copy[src + 4];
      const rg = (r - g) & BYTE_MASK;
      const bg = (b - g) & BYTE_MASK;
      buffer[offset + index] = copy[src];
      buffer[offset + count + index] = copy[src + 1];
      buffer[offset + count * 2 + index] = copy[src + 5];
      buffer[offset + count * 3 + index] = (g - prevG) & BYTE_MASK;
      buffer[offset + count * 4 + index] = (rg - prevRG) & BYTE_MASK;
      buffer[offset + count * 5 + index] = (bg - prevBG) & BYTE_MASK;
      prevG = g;
      prevRG = rg;
      prevBG = bg;
    }
  } else {
    let prevG = 0;
    let prevRG = 0;
    let prevBG = 0;
    for (let index = 0; index < count; index++) {
      const dst = offset + index * PALETTE_ENTRY_BYTES;
      const g = (prevG + copy[count * 3 + index]) & BYTE_MASK;
      const rg = (prevRG + copy[count * 4 + index]) & BYTE_MASK;
      const bg = (prevBG + copy[count * 5 + index]) & BYTE_MASK;
      buffer[dst] = copy[index];
      buffer[dst + 1] = copy[count + index];
      buffer[dst + 2] = (g + rg) & BYTE_MASK;
      buffer[dst + 3] = g;
      buffer[dst + 4] = (g + bg) & BYTE_MASK;
      buffer[dst + 5] = copy[count * 2 + index];
      prevG = g;
      prevRG = rg;
      prevBG = bg;
    }
  }
}

/** Reversibly planarize and delta-code uniform 6-byte palette chunk entries. */
function findUniformPaletteChunks(data: Uint8Array): { offset: number; count: number }[] {
  const chunks: { offset: number; count: number }[] = [];
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.length < FILE_HEADER_BYTES || view.getUint16(ASE_MAGIC_OFFSET, true) !== ASE_MAGIC)
    return chunks;
  let frame = FILE_HEADER_BYTES;
  const frameCount = view.getUint16(ASE_FRAME_COUNT_OFFSET, true);
  for (let index = 0; index < frameCount; index++) {
    if (
      frame + FRAME_HEADER_BYTES > data.length ||
      view.getUint16(frame + FRAME_MAGIC_OFFSET, true) !== FRAME_MAGIC
    )
      return chunks;
    const end = frame + view.getUint32(frame, true);
    if (end > data.length || end < frame + FRAME_HEADER_BYTES) return chunks;
    let chunk = frame + FRAME_HEADER_BYTES;
    while (chunk < end) {
      if (chunk + CHUNK_HEADER_BYTES > end) return chunks;
      const length = view.getUint32(chunk, true);
      if (length < CHUNK_HEADER_BYTES || chunk + length > end) return chunks;
      if (
        view.getUint16(chunk + CHUNK_TYPE_OFFSET, true) === PALETTE_CHUNK &&
        length >= PALETTE_HEADER_BYTES
      ) {
        const first = view.getUint32(chunk + PALETTE_FIRST_OFFSET, true);
        const last = view.getUint32(chunk + PALETTE_LAST_OFFSET, true);
        if (last >= first) {
          const count = last - first + 1;
          if (count >= 2 && length === PALETTE_HEADER_BYTES + count * PALETTE_ENTRY_BYTES) {
            chunks.push({ offset: chunk + PALETTE_HEADER_BYTES, count });
          }
        }
      }
      chunk += length;
    }
    frame = end;
  }
  return chunks;
}

function transformUniformPaletteChunks(data: Uint8Array, inverse: boolean): void {
  for (const chunk of findUniformPaletteChunks(data)) {
    transformUniformPaletteEntries(data, chunk.offset, chunk.count, inverse);
  }
}

function writeLiteralWithPaletteTransform(
  writer: Writer,
  data: Uint8Array,
  start: number,
  end: number,
  paletteChunks: readonly { offset: number; count: number }[],
): void {
  let hasOverlap = false;
  for (const chunk of paletteChunks) {
    if (chunk.offset >= start && chunk.offset + chunk.count * PALETTE_ENTRY_BYTES <= end) {
      hasOverlap = true;
      break;
    }
  }
  if (!hasOverlap) {
    writer.bytes(data.subarray(start, end));
    return;
  }
  const copy = data.subarray(start, end).slice();
  for (const chunk of paletteChunks) {
    if (chunk.offset >= start && chunk.offset + chunk.count * PALETTE_ENTRY_BYTES <= end) {
      transformUniformPaletteEntries(copy, chunk.offset - start, chunk.count, false);
    }
  }
  writer.bytes(copy);
}

function encodeContextCandidate(
  mode: Packing.IndexedContext | Packing.RgbaContext,
  data: Uint8Array,
  name: string,
  checksum: number,
  channels: number,
  ranges: readonly PixelRange[],
  palette?: Map<number, number>,
): Uint8Array {
  const writer = new Writer();
  writer.u8(mode);
  writer.string(name, MAX_NAME_BYTES);
  writer.u32(checksum);
  writer.u32(data.length);

  const meta = new Writer();
  meta.u8(channels);
  variable(meta, ranges.length);

  let sampleTable: Uint8Array | undefined;
  let sampleToIndex: Uint8Array | undefined;
  if (mode === Packing.IndexedContext) {
    if (channels === RGBA_CHANNELS) {
      variable(meta, palette!.size);
      for (const color of palette!.keys()) meta.u32(color);
    } else {
      const mapped = singleChannelSampleMap(data, ranges);
      sampleTable = mapped.toSample;
      sampleToIndex = mapped.toIndex;
      variable(meta, sampleTable.length);
      meta.bytes(sampleTable);
    }
  }

  const paletteChunks = findUniformPaletteChunks(data);
  let cursor = 0;
  for (const range of ranges) {
    variable(meta, range.offset - cursor);
    writeLiteralWithPaletteTransform(meta, data, cursor, range.offset, paletteChunks);
    variable(meta, range.length);
    cursor = range.offset + range.length;
  }
  writeLiteralWithPaletteTransform(meta, data, cursor, data.length, paletteChunks);
  writeCompressedMeta(writer, meta.toBytes());

  let pixelStream: Uint8Array;
  if (mode === Packing.IndexedContext) {
    const cels = ranges.map((range) => {
      const count = range.length / channels;
      const pixels = new Uint8Array(count);
      if (channels === RGBA_CHANNELS) {
        for (let index = 0; index < count; index++) {
          pixels[index] = palette!.get(readRgba32(data, range.offset + index * RGBA_CHANNELS))!;
        }
      } else {
        for (let index = 0; index < count; index++) {
          pixels[index] = sampleToIndex![data[range.offset + index]];
        }
      }
      return {
        width: range.width,
        height: range.height,
        x: range.x,
        y: range.y,
        layer: range.layer,
        pixels,
      };
    });
    const paletteSize = channels === RGBA_CHANNELS ? palette!.size : sampleTable!.length;
    pixelStream = encodeIndexedContextCels(cels, paletteSize);
  } else {
    const cels = ranges.map((range) => {
      const count = range.length / channels;
      const pixels = new Uint32Array(count);
      if (channels === RGBA_CHANNELS) {
        for (let index = 0; index < count; index++) {
          pixels[index] = readRgba32(data, range.offset + index * RGBA_CHANNELS);
        }
      } else {
        for (let index = 0; index < count; index++) {
          const at = range.offset + index * GRAYSCALE_CHANNELS;
          pixels[index] = (data[at] | (data[at + 1] << SHIFT_G)) >>> 0;
        }
      }
      return {
        width: range.width,
        height: range.height,
        x: range.x,
        y: range.y,
        layer: range.layer,
        pixels,
      };
    });
    pixelStream = encodeRgbaContextCels(cels, channels);
  }

  variable(writer, pixelStream.length);
  writer.bytes(pixelStream);
  return writer.toBytes();
}

function encodePlanarSubGreenMedCandidate(
  data: Uint8Array,
  name: string,
  checksum: number,
  ranges: readonly PixelRange[],
): Uint8Array {
  const writer = new Writer();
  writer.u8(Packing.PlanarSubGreenMed);
  writer.string(name, MAX_NAME_BYTES);
  writer.u32(checksum);
  writer.u32(data.length);
  writer.u8(RGBA_CHANNELS);
  variable(writer, ranges.length);
  const skipZeroAlpha = hasAnyHiddenRgb(data, ranges) ? 0 : 1;
  writer.u8(skipZeroAlpha);

  let cursor = 0;
  for (const range of ranges) {
    variable(writer, range.offset - cursor);
    writer.bytes(data.subarray(cursor, range.offset));
    variable(writer, range.length);
    const pixels = range.length / RGBA_CHANNELS;
    const { width, height } = range;
    const alphaPlane = new Uint8Array(pixels);
    const gPlane = new Uint8Array(pixels);
    const rgPlane = new Uint8Array(pixels);
    const bgPlane = new Uint8Array(pixels);
    let opaqueCount = 0;
    for (let index = 0; index < pixels; index++) {
      const at = range.offset + index * RGBA_CHANNELS;
      const r = data[at];
      const g = data[at + 1];
      const b = data[at + 2];
      const a = data[at + 3];
      alphaPlane[index] = a;
      gPlane[index] = g;
      rgPlane[index] = (r - g) & BYTE_MASK;
      bgPlane[index] = (b - g) & BYTE_MASK;
      if (!skipZeroAlpha || a !== 0) opaqueCount++;
    }
    variable(writer, opaqueCount);
    const encoded = new Uint8Array(pixels + opaqueCount * RGB_CHANNELS);
    let rgbCursor = 0;
    const gOffset = pixels;
    const rgOffset = pixels + opaqueCount;
    const bgOffset = pixels + opaqueCount * 2;
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const index = row + x;
        const wA = x > 0 ? alphaPlane[index - 1] : 0;
        const nA = y > 0 ? alphaPlane[index - width] : 0;
        const nwA = x > 0 && y > 0 ? alphaPlane[index - width - 1] : 0;
        encoded[index] = (alphaPlane[index] - medPredict(wA, nA, nwA)) & BYTE_MASK;
        if (!skipZeroAlpha || alphaPlane[index] !== 0) {
          const wG = x > 0 ? gPlane[index - 1] : 0;
          const nG = y > 0 ? gPlane[index - width] : 0;
          const nwG = x > 0 && y > 0 ? gPlane[index - width - 1] : 0;
          encoded[gOffset + rgbCursor] = (gPlane[index] - medPredict(wG, nG, nwG)) & BYTE_MASK;

          const wRG = x > 0 ? rgPlane[index - 1] : 0;
          const nRG = y > 0 ? rgPlane[index - width] : 0;
          const nwRG = x > 0 && y > 0 ? rgPlane[index - width - 1] : 0;
          encoded[rgOffset + rgbCursor] = (rgPlane[index] - medPredict(wRG, nRG, nwRG)) & BYTE_MASK;

          const wBG = x > 0 ? bgPlane[index - 1] : 0;
          const nBG = y > 0 ? bgPlane[index - width] : 0;
          const nwBG = x > 0 && y > 0 ? bgPlane[index - width - 1] : 0;
          encoded[bgOffset + rgbCursor] = (bgPlane[index] - medPredict(wBG, nBG, nwBG)) & BYTE_MASK;
          rgbCursor++;
        }
      }
    }
    writer.bytes(encoded);
    cursor = range.offset + range.length;
  }
  writer.bytes(data.subarray(cursor));
  return writer.toBytes();
}

/** Generate competing reversible representations; no quantization, flattening
 * or RGBA color-mode conversion is applied to the editable document. */
export function* sharedAsepriteCandidates(data: Uint8Array, name: string): Generator<Uint8Array> {
  const { channels, ranges } = pixelRanges(data);
  const checksum = crc32(data);
  const palettes = channels === RGBA_CHANNELS && ranges.length ? palettesFor(data, ranges) : [];
  const candidates: { mode: Packing; palette?: Map<number, number>; tile?: number }[] = [];

  if (!ranges.length) {
    candidates.push({ mode: Packing.Original });
  } else if (channels === RGBA_CHANNELS && palettes.length) {
    const frequencyPalette = palettes[1];
    candidates.push({ mode: Packing.IndexedContext, palette: frequencyPalette });
    candidates.push({ mode: Packing.IndexedBytes, palette: frequencyPalette });
    if (ranges.length > 1) {
      candidates.push({ mode: Packing.IndexedCanvasLayerDelta, palette: frequencyPalette });
    }
    for (const tile of TILE_SIZES) {
      candidates.push({ mode: Packing.TiledIndexed, tile, palette: frequencyPalette });
    }
    if (palettes[0].size <= MAX_BITPACK_PALETTE) {
      candidates.push({ mode: Packing.Indexed, palette: frequencyPalette });
    }
    if (data.length <= TINY_ASE_BYTES) {
      candidates.push({ mode: Packing.Original });
    }
  } else if (channels === RGBA_CHANNELS) {
    candidates.push({ mode: Packing.RgbaContext });
    candidates.push({ mode: Packing.PlanarSubGreenMed });
    const widePalettes = palettesFor(data, ranges, MAX_WIDE_PALETTE);
    if (widePalettes.length) {
      candidates.push({ mode: Packing.WideIndexed, palette: widePalettes[1] });
    }
    candidates.push(
      { mode: Packing.Planar },
      { mode: Packing.TiledPlanar, tile: RGBA_TILE_SIZE },
      { mode: Packing.Original },
    );
  } else if (channels === 1) {
    candidates.push({ mode: Packing.IndexedContext });
    if (ranges.length > 1) {
      candidates.push({ mode: Packing.IndexedCanvasLayerDelta });
    }
    for (const tile of TILE_SIZES) {
      candidates.push({ mode: Packing.TiledPlanar, tile });
    }
    candidates.push({ mode: Packing.Original });
  } else {
    candidates.push(
      { mode: Packing.RgbaContext },
      { mode: Packing.Planar },
      { mode: Packing.Original },
    );
  }

  for (const { mode, palette, tile } of candidates) {
    if (mode !== Packing.Original && !ranges.length) continue;
    if (mode === Packing.IndexedContext || mode === Packing.RgbaContext) {
      yield encodeContextCandidate(mode, data, name, checksum, channels, ranges, palette);
      continue;
    }
    if (mode === Packing.PlanarSubGreenMed) {
      yield encodePlanarSubGreenMedCandidate(data, name, checksum, ranges);
      continue;
    }
    const writer = new Writer();
    writer.u8(mode);
    writer.string(name, MAX_NAME_BYTES);
    writer.u32(checksum);
    writer.u32(data.length);
    if (mode === Packing.Original) {
      writer.bytes(data);
      yield writer.toBytes();
      continue;
    }
    writer.u8(channels);
    variable(writer, ranges.length);
    if (tile) writer.u8(tile);
    const indexed = !!palette;
    const delta = mode === Packing.PlanarDelta || mode === Packing.IndexedDelta;
    const layerDelta = mode === Packing.IndexedLayerDelta;
    const canvasLayerDelta = mode === Packing.IndexedCanvasLayerDelta;
    const wide = mode === Packing.WideIndexed;
    const byteIndices =
      mode === Packing.IndexedBytes ||
      layerDelta ||
      canvasLayerDelta ||
      mode === Packing.TiledIndexed;
    const bits = indexed && !byteIndices ? Math.ceil(Math.log2(palette!.size)) : CHANNEL_BITS;
    if (indexed) {
      variable(writer, palette!.size);
      for (const color of palette!.keys()) writer.u32(color);
    }
    let cursor = 0;
    let previous: Uint8Array | Uint16Array | undefined;
    const layers = new Map<number, LayerSamples>();
    for (const range of ranges) {
      variable(writer, range.offset - cursor);
      writer.bytes(data.subarray(cursor, range.offset));
      variable(writer, range.length);
      const pixels = range.length / channels;
      const samples = indexed
        ? wide
          ? new Uint16Array(pixels)
          : new Uint8Array(pixels)
        : data.subarray(range.offset, range.offset + range.length);
      if (indexed)
        for (let pixel = 0; pixel < pixels; pixel++)
          samples[pixel] = palette!.get(readRgba32(data, range.offset + pixel * channels))!;
      const encoded = new Uint8Array(
        wide
          ? pixels * WIDE_INDEX_BYTES
          : indexed
            ? Math.ceil((pixels * bits) / CHANNEL_BITS)
            : range.length,
      );
      for (let sample = 0; sample < samples.length; sample++) {
        const sourceSample = tile
          ? indexed
            ? tiledPixel(sample, range.width, range.height, tile)
            : tiledPixel(Math.floor(sample / channels), range.width, range.height, tile) *
                channels +
              (sample % channels)
          : sample;
        const rawValue = samples[sourceSample];
        const value = canvasLayerDelta
          ? involutionDelta(
              rawValue,
              previousCanvasLayerSample(
                layers.get(range.layer),
                sample,
                range.width,
                range.x,
                range.y,
              ),
            )
          : rawValue ^
            (layerDelta
              ? previousLayerSample(layers.get(range.layer), sample, range.width)
              : delta && previous?.length === samples.length
                ? previous[sample]
                : 0);
        if (wide) {
          encoded[sample] = value;
          encoded[pixels + sample] = value >>> CHANNEL_BITS;
        } else if (indexed && bits) {
          const bit = sample * bits;
          encoded[Math.floor(bit / CHANNEL_BITS)] |= value << (bit % CHANNEL_BITS);
          if ((bit % CHANNEL_BITS) + bits > CHANNEL_BITS)
            encoded[Math.floor(bit / CHANNEL_BITS) + 1] |=
              value >>> (CHANNEL_BITS - (bit % CHANNEL_BITS));
        } else if (!indexed)
          encoded[(sample % channels) * pixels + Math.floor(sample / channels)] = value;
      }
      writer.bytes(encoded);
      previous = samples;
      if (layerDelta || canvasLayerDelta)
        layers.set(range.layer, {
          samples: samples as Uint8Array,
          width: range.width,
          height: range.height,
          x: range.x,
          y: range.y,
        });
      cursor = range.offset + range.length;
    }
    writer.bytes(data.subarray(cursor));
    yield writer.toBytes();
  }
}

function restoreContextPayload(
  mode: Packing.IndexedContext | Packing.RgbaContext,
  reader: Reader,
  length: number,
  maxBytes: number,
): Uint8Array {
  const metaBytes = readCompressedMeta(reader, maxBytes + META_OVERHEAD_BYTES);
  const meta = new Reader(metaBytes);
  const channels = meta.byte();
  if (
    mode === Packing.IndexedContext
      ? ![1, RGBA_CHANNELS].includes(channels)
      : ![GRAYSCALE_CHANNELS, RGBA_CHANNELS].includes(channels)
  )
    throw new Error("Invalid share data.");
  const count = meta.variable();
  if (count > Math.floor(length / CEL_HEADER_BYTES)) throw new Error("Invalid share data.");

  let paletteSize = 0;
  let paletteBytes: Uint8Array | undefined;
  let sampleTable: Uint8Array | undefined;
  if (mode === Packing.IndexedContext) {
    paletteSize = meta.variable();
    if (paletteSize < 1 || paletteSize > MAX_PALETTE) throw new Error("Invalid share data.");
    if (channels === RGBA_CHANNELS) paletteBytes = meta.bytes(paletteSize * RGBA_CHANNELS);
    else sampleTable = meta.bytes(paletteSize);
  }

  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  const cels: (ContextCelMeta & { offset: number; pixelBytes: number })[] = [];
  let cursor = 0;
  for (let range = 0; range < count; range++) {
    const literal = meta.variable();
    if (literal > length - cursor) throw new Error("Invalid share data.");
    bytes.set(meta.bytes(literal), cursor);
    cursor += literal;
    const pixelBytes = meta.variable();
    if (!pixelBytes || pixelBytes > length - cursor || pixelBytes % channels)
      throw new Error("Invalid share data.");
    if (cursor < CEL_HEADER_BYTES) throw new Error("Invalid share data.");
    const width = view.getUint16(cursor - PIXEL_WIDTH_BACK_OFFSET, true);
    const height = view.getUint16(cursor - PIXEL_HEIGHT_BACK_OFFSET, true);
    const x = view.getInt16(cursor - PIXEL_X_BACK_OFFSET, true);
    const y = view.getInt16(cursor - PIXEL_Y_BACK_OFFSET, true);
    const layer = view.getUint16(cursor - PIXEL_LAYER_BACK_OFFSET, true);
    if (!width || !height || width * height * channels !== pixelBytes)
      throw new Error("Invalid share data.");
    cels.push({ width, height, x, y, layer, offset: cursor, pixelBytes });
    cursor += pixelBytes;
  }
  bytes.set(meta.bytes(length - cursor), cursor);
  if (meta.offset !== metaBytes.length) throw new Error("Invalid share data.");
  transformUniformPaletteChunks(bytes, true);

  const streamLength = reader.variable();
  const stream = reader.bytes(streamLength);

  if (mode === Packing.IndexedContext) {
    const decoded = decodeIndexedContextCels(stream, cels, paletteSize);
    for (let index = 0; index < cels.length; index++) {
      const cel = cels[index];
      const pixels = decoded[index];
      if (channels === RGBA_CHANNELS) {
        for (let p = 0; p < pixels.length; p++) {
          const entry = pixels[p] * RGBA_CHANNELS;
          bytes.set(
            paletteBytes!.subarray(entry, entry + RGBA_CHANNELS),
            cel.offset + p * RGBA_CHANNELS,
          );
        }
      } else {
        for (let p = 0; p < pixels.length; p++) {
          bytes[cel.offset + p] = sampleTable![pixels[p]];
        }
      }
    }
  } else {
    const decoded = decodeRgbaContextCels(stream, cels, channels);
    for (let index = 0; index < cels.length; index++) {
      const cel = cels[index];
      const pixels = decoded[index];
      if (channels === RGBA_CHANNELS) {
        for (let p = 0; p < pixels.length; p++) {
          writeRgba32(bytes, cel.offset + p * RGBA_CHANNELS, pixels[p]);
        }
      } else {
        for (let p = 0; p < pixels.length; p++) {
          const at = cel.offset + p * GRAYSCALE_CHANNELS;
          bytes[at] = pixels[p] & BYTE_MASK;
          bytes[at + 1] = (pixels[p] >>> SHIFT_G) & BYTE_MASK;
        }
      }
    }
  }

  return bytes;
}

function restorePlanarSubGreenMed(reader: Reader, length: number): Uint8Array {
  const channels = reader.byte();
  if (channels !== RGBA_CHANNELS) throw new Error("Invalid share data.");
  const count = reader.variable();
  if (count > Math.floor(length / CEL_HEADER_BYTES)) throw new Error("Invalid share data.");
  const skipZeroAlpha = reader.byte();
  if (skipZeroAlpha !== 0 && skipZeroAlpha !== 1) throw new Error("Invalid share data.");

  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  let cursor = 0;
  for (let range = 0; range < count; range++) {
    const literal = reader.variable();
    if (literal > length - cursor) throw new Error("Invalid share data.");
    bytes.set(reader.bytes(literal), cursor);
    cursor += literal;
    const pixelBytes = reader.variable();
    if (!pixelBytes || pixelBytes > length - cursor || pixelBytes % RGBA_CHANNELS)
      throw new Error("Invalid share data.");
    if (cursor < CEL_HEADER_BYTES) throw new Error("Invalid share data.");
    const width = view.getUint16(cursor - PIXEL_WIDTH_BACK_OFFSET, true);
    const height = view.getUint16(cursor - PIXEL_HEIGHT_BACK_OFFSET, true);
    const pixels = pixelBytes / RGBA_CHANNELS;
    if (!width || !height || width * height !== pixels) throw new Error("Invalid share data.");
    const opaqueCount = reader.variable();
    if (opaqueCount > pixels) throw new Error("Invalid share data.");
    const encoded = reader.bytes(pixels + opaqueCount * RGB_CHANNELS);
    const alphaPlane = new Uint8Array(pixels);
    const gPlane = new Uint8Array(pixels);
    const rgPlane = new Uint8Array(pixels);
    const bgPlane = new Uint8Array(pixels);
    let rgbCursor = 0;
    const gOffset = pixels;
    const rgOffset = pixels + opaqueCount;
    const bgOffset = pixels + opaqueCount * 2;
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const index = row + x;
        const wA = x > 0 ? alphaPlane[index - 1] : 0;
        const nA = y > 0 ? alphaPlane[index - width] : 0;
        const nwA = x > 0 && y > 0 ? alphaPlane[index - width - 1] : 0;
        const a = (encoded[index] + medPredict(wA, nA, nwA)) & BYTE_MASK;
        alphaPlane[index] = a;
        const at = cursor + index * RGBA_CHANNELS;
        if (!skipZeroAlpha || a !== 0) {
          if (rgbCursor >= opaqueCount) throw new Error("Invalid share data.");
          const wG = x > 0 ? gPlane[index - 1] : 0;
          const nG = y > 0 ? gPlane[index - width] : 0;
          const nwG = x > 0 && y > 0 ? gPlane[index - width - 1] : 0;
          const g = (encoded[gOffset + rgbCursor] + medPredict(wG, nG, nwG)) & BYTE_MASK;
          gPlane[index] = g;

          const wRG = x > 0 ? rgPlane[index - 1] : 0;
          const nRG = y > 0 ? rgPlane[index - width] : 0;
          const nwRG = x > 0 && y > 0 ? rgPlane[index - width - 1] : 0;
          const rg = (encoded[rgOffset + rgbCursor] + medPredict(wRG, nRG, nwRG)) & BYTE_MASK;
          rgPlane[index] = rg;

          const wBG = x > 0 ? bgPlane[index - 1] : 0;
          const nBG = y > 0 ? bgPlane[index - width] : 0;
          const nwBG = x > 0 && y > 0 ? bgPlane[index - width - 1] : 0;
          const bg = (encoded[bgOffset + rgbCursor] + medPredict(wBG, nBG, nwBG)) & BYTE_MASK;
          bgPlane[index] = bg;

          bytes[at] = (g + rg) & BYTE_MASK;
          bytes[at + 1] = g;
          bytes[at + 2] = (g + bg) & BYTE_MASK;
          bytes[at + 3] = a;
          rgbCursor++;
        } else {
          bytes[at] = 0;
          bytes[at + 1] = 0;
          bytes[at + 2] = 0;
          bytes[at + 3] = 0;
        }
      }
    }
    if (rgbCursor !== opaqueCount) throw new Error("Invalid share data.");
    cursor += pixelBytes;
  }
  bytes.set(reader.bytes(length - cursor), cursor);
  return bytes;
}

/** Bounded, exact reconstruction followed by CRC and ASE structure checks. */
export function restoreSharedAseprite(
  data: Uint8Array,
  maxBytes: number,
): { bytes: Uint8Array; name: string } {
  const reader = new Reader(data);
  const mode = reader.byte();
  if (!Object.values(Packing).includes(mode)) throw new Error("Invalid share data.");
  const nameLength = reader.integer(2);
  if (nameLength > MAX_NAME_BYTES) throw new Error("Invalid share data.");
  const name = decodeUtf8(reader.bytes(nameLength));
  const checksum = reader.integer(4);
  const length = reader.integer(4);
  if (length < FILE_HEADER_BYTES || length > maxBytes)
    throw new Error("This shared project is too large. Export a file instead.");
  let bytes: Uint8Array;
  if (mode === Packing.Original) bytes = reader.bytes(length).slice();
  else if (mode === Packing.IndexedContext || mode === Packing.RgbaContext)
    bytes = restoreContextPayload(mode, reader, length, maxBytes);
  else if (mode === Packing.PlanarSubGreenMed) bytes = restorePlanarSubGreenMed(reader, length);
  else {
    const channels = reader.byte();
    if (![1, GRAYSCALE_CHANNELS, RGBA_CHANNELS].includes(channels))
      throw new Error("Invalid share data.");
    const count = reader.variable();
    if (count > Math.floor(length / CEL_HEADER_BYTES)) throw new Error("Invalid share data.");
    const canvasLayerDelta = mode === Packing.IndexedCanvasLayerDelta;
    const indexed =
      mode === Packing.Indexed ||
      mode === Packing.IndexedDelta ||
      mode === Packing.IndexedBytes ||
      mode === Packing.IndexedLayerDelta ||
      mode === Packing.TiledIndexed ||
      mode === Packing.WideIndexed ||
      (canvasLayerDelta && channels === RGBA_CHANNELS);
    const tiled = mode === Packing.TiledPlanar || mode === Packing.TiledIndexed;
    const tile = tiled ? reader.byte() : 0;
    if (tiled && !TILE_SIZES.includes(tile as (typeof TILE_SIZES)[number]))
      throw new Error("Invalid share data.");
    const delta = mode === Packing.PlanarDelta || mode === Packing.IndexedDelta;
    const layerDelta = mode === Packing.IndexedLayerDelta;
    const wide = mode === Packing.WideIndexed;
    const byteIndices =
      mode === Packing.IndexedBytes ||
      layerDelta ||
      canvasLayerDelta ||
      mode === Packing.TiledIndexed;
    const paletteSize = indexed ? reader.variable() : 0;
    if (
      indexed &&
      (channels !== RGBA_CHANNELS ||
        paletteSize < 1 ||
        paletteSize > (wide ? MAX_WIDE_PALETTE : MAX_PALETTE))
    )
      throw new Error("Invalid share data.");
    const palette = reader.bytes(paletteSize * RGBA_CHANNELS);
    const bits = indexed && !byteIndices ? Math.ceil(Math.log2(paletteSize)) : CHANNEL_BITS;
    bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    let cursor = 0;
    let previous: Uint8Array | Uint16Array | undefined;
    const layers = new Map<number, LayerSamples>();
    for (let range = 0; range < count; range++) {
      const literal = reader.variable();
      if (literal > length - cursor) throw new Error("Invalid share data.");
      bytes.set(reader.bytes(literal), cursor);
      cursor += literal;
      const pixelBytes = reader.variable();
      if (!pixelBytes || pixelBytes > length - cursor || pixelBytes % channels)
        throw new Error("Invalid share data.");
      const pixels = pixelBytes / channels;
      let width = pixels;
      let height = 1;
      let celX = 0;
      let celY = 0;
      let layer = 0;
      if (layerDelta || canvasLayerDelta || tiled) {
        if (cursor < CEL_HEADER_BYTES) throw new Error("Invalid share data.");
        width = view.getUint16(cursor - PIXEL_WIDTH_BACK_OFFSET, true);
        height = view.getUint16(cursor - PIXEL_HEIGHT_BACK_OFFSET, true);
        celX = view.getInt16(cursor - PIXEL_X_BACK_OFFSET, true);
        celY = view.getInt16(cursor - PIXEL_Y_BACK_OFFSET, true);
        layer = view.getUint16(cursor - PIXEL_LAYER_BACK_OFFSET, true);
        if (!width || !height || width * height !== pixels) throw new Error("Invalid share data.");
      }
      const encoded = reader.bytes(
        wide
          ? pixels * WIDE_INDEX_BYTES
          : indexed
            ? Math.ceil((pixels * bits) / CHANNEL_BITS)
            : pixelBytes,
      );
      const samples = wide
        ? new Uint16Array(pixels)
        : new Uint8Array(indexed ? pixels : pixelBytes);
      for (let sample = 0; sample < samples.length; sample++) {
        const bit = sample * bits;
        const at = Math.floor(bit / CHANNEL_BITS);
        const value = wide
          ? encoded[sample] | (encoded[pixels + sample] << CHANNEL_BITS)
          : indexed
            ? bits
              ? ((encoded[at] | ((encoded[at + 1] ?? 0) << CHANNEL_BITS)) >>>
                  (bit % CHANNEL_BITS)) &
                (2 ** bits - 1)
              : 0
            : encoded[(sample % channels) * pixels + Math.floor(sample / channels)];
        samples[sample] = canvasLayerDelta
          ? involutionDelta(
              value,
              previousCanvasLayerSample(layers.get(layer), sample, width, celX, celY),
            )
          : value ^
            (layerDelta
              ? previousLayerSample(layers.get(layer), sample, width)
              : delta && previous?.length === samples.length
                ? previous[sample]
                : 0);
        const destination = tiled
          ? indexed
            ? tiledPixel(sample, width, height, tile)
            : tiledPixel(Math.floor(sample / channels), width, height, tile) * channels +
              (sample % channels)
          : sample;
        if (indexed) {
          if (samples[sample] >= paletteSize) throw new Error("Invalid share data.");
          bytes.set(
            palette.subarray(samples[sample] * channels, (samples[sample] + 1) * channels),
            cursor + destination * channels,
          );
        } else bytes[cursor + destination] = samples[sample];
      }
      previous = samples;
      if (layerDelta || canvasLayerDelta)
        layers.set(layer, {
          samples: samples as Uint8Array,
          width,
          height,
          x: celX,
          y: celY,
        });
      cursor += pixelBytes;
    }
    bytes.set(reader.bytes(length - cursor), cursor);
  }
  if (reader.offset !== data.length || crc32(bytes) !== checksum)
    throw new Error("The share link is incomplete or damaged.");
  pixelRanges(bytes);
  return { bytes, name };
}
