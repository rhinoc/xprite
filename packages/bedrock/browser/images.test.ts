import { deflateSync, inflateSync } from "node:zlib";

import { crc32 } from "$common/crc32";
import { joinBytes } from "$common/join-bytes";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  decodeImageBlob,
  encodeImageBlob,
  encodePngBlob,
  ImageDecodeError,
  ImageDimensionError,
  ImageEncodingFormat,
} from "$/images";

function chunk(name: string, data: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(data.length + 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(name), 4);
  bytes.set(data, 8);
  view.setUint32(bytes.length - 4, crc32(bytes.subarray(4, bytes.length - 4)));
  return bytes;
}

function png(
  samples: number[],
  { width = 1, height = 1, type = 6, bits = 8, interlace = 0, chunks = [] as Uint8Array[] } = {},
): Uint8Array {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([bits, type, 0, 0, interlace], 8);
  return joinBytes([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk("IHDR", header),
    ...chunks,
    chunk("IDAT", deflateSync(Uint8Array.from(samples))),
    chunk("IEND", new Uint8Array()),
  ]);
}

function blob(bytes: Uint8Array, type = "image/png"): Blob {
  return new Blob([new Uint8Array(bytes).buffer], { type });
}

afterEach(() => vi.unstubAllGlobals());

describe("PNG browser imports", () => {
  it("retains every source channel at all alpha levels without a canvas round trip", async () => {
    // Includes hidden RGB and translucent channels that premultiplication cannot round-trip.
    const pixels = Array.from({ length: 256 }, (_, alpha) => [17, 35, 71, alpha]).flat();
    const browserDecoder = vi.fn(() => {
      throw new Error("PNG must bypass the canvas decoder");
    });
    vi.stubGlobal("createImageBitmap", browserDecoder);
    const source = png([0, ...pixels], { width: 256 });
    // Detect the PNG signature even when the supplied MIME type is empty or incorrect.
    for (const mime of ["image/png", "", "application/octet-stream", "image/jpeg"]) {
      const image = await decodeImageBlob(blob(source, mime));
      expect([image.width, image.height]).toEqual([256, 1]);
      expect(Array.from(image.data)).toEqual(pixels);
    }
    expect(browserDecoder).not.toHaveBeenCalled();
  });

  it("skips exact PNG inflate when DecompressionStream is missing instead of throwing ReferenceError", async () => {
    const source = png([0, 17, 35, 71, 255], { width: 1 });
    vi.stubGlobal("DecompressionStream", undefined);
    vi.stubGlobal("createImageBitmap", undefined);
    await expect(decodeImageBlob(blob(source))).rejects.toSatisfy((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      return /Unable to decode image blob/.test(message) && !/DecompressionStream/.test(message);
    });
  });

  it("expands packed palette samples and preserves tRNS alpha and working RGB", async () => {
    const source = png([0, 0b00011011], {
      width: 4,
      type: 3,
      bits: 2,
      chunks: [
        chunk("PLTE", Uint8Array.of(17, 35, 71, 3, 5, 7, 11, 13, 15, 19, 21, 23)),
        chunk("tRNS", Uint8Array.of(0, 128, 254)),
        chunk("gAMA", Uint8Array.of(0, 1, 134, 160)),
      ],
    });
    expect(Array.from((await decodeImageBlob(blob(source))).data)).toEqual([
      17, 35, 71, 0, 3, 5, 7, 128, 11, 13, 15, 254, 19, 21, 23, 255,
    ]);
  });

  it("reads grayscale, grayscale alpha, RGB transparency and 16-bit samples", async () => {
    const cases = [
      {
        source: png([0, 0b01000000], { bits: 1, type: 0, width: 2 }),
        expected: [0, 0, 0, 255, 255, 255, 255, 255],
      },
      { source: png([0, 17, 128], { type: 4 }), expected: [17, 17, 17, 128] },
      {
        source: png([0, 17, 35, 71], {
          type: 2,
          chunks: [chunk("tRNS", Uint8Array.of(0, 17, 0, 35, 0, 71))],
        }),
        expected: [17, 35, 71, 0],
      },
      { source: png([0, 17, 1, 35, 2, 71, 3, 128, 4], { bits: 16 }), expected: [17, 35, 71, 128] },
    ];
    for (const { source, expected } of cases)
      expect(Array.from((await decodeImageBlob(blob(source))).data)).toEqual(expected);
  });

  it("reconstructs Sub, Up, Average and Paeth rows", async () => {
    // Two RGB pixels per row; filter predictors refer to already reconstructed bytes.
    const source = png(
      [
        1, 10, 20, 30, 30, 30, 30, 2, 1, 2, 3, 4, 5, 6, 3, 5, 9, 13, 17, 18, 19, 4, 1, 2, 3, 4, 5,
        6,
      ],
      { width: 2, height: 4, type: 2 },
    );
    expect(Array.from((await decodeImageBlob(blob(source))).data)).toEqual([
      10, 20, 30, 255, 40, 50, 60, 255, 11, 22, 33, 255, 44, 55, 66, 255, 10, 20, 29, 255, 44, 55,
      66, 255, 11, 22, 32, 255, 48, 60, 72, 255,
    ]);
  });

  it("decodes all seven Adam7 passes, including empty passes in small images", async () => {
    const values = [
      0,
      1,
      2,
      3,
      128, // (0,0), pass 1
      0,
      5,
      6,
      7,
      128, // (2,0), pass 4
      0,
      13,
      14,
      15,
      128,
      17,
      18,
      19,
      128, // (0,2), (2,2), pass 5
      0,
      9,
      10,
      11,
      128, // (1,0), pass 6
      0,
      21,
      22,
      23,
      128, // (1,2), pass 6
      0,
      25,
      26,
      27,
      128,
      29,
      30,
      31,
      128,
      33,
      34,
      35,
      128, // row 1, pass 7
    ];
    const image = await decodeImageBlob(blob(png(values, { width: 3, height: 3, interlace: 1 })));
    expect(Array.from(image.data)).toEqual([
      1, 2, 3, 128, 9, 10, 11, 128, 5, 6, 7, 128, 25, 26, 27, 128, 29, 30, 31, 128, 33, 34, 35, 128,
      13, 14, 15, 128, 21, 22, 23, 128, 17, 18, 19, 128,
    ]);
  });

  it("checks all dimension limits before decompressing or allocating image pixels", async () => {
    const source = png([], { width: 10, height: 20 });
    for (const options of [
      { maxDimension: 19 },
      { maxWidth: 9 },
      { maxHeight: 19 },
      { maxPixels: 199 },
    ])
      await expect(decodeImageBlob(blob(source), options)).rejects.toBeInstanceOf(
        ImageDimensionError,
      );
    await expect(decodeImageBlob(blob(source), { maxPixels: 0 })).rejects.toThrow(RangeError);
  });

  it("rejects broken PNGs and short or oversized inflation without falling back to canvas", async () => {
    const decoder = vi.fn();
    vi.stubGlobal("createImageBitmap", decoder);
    const broken = png([0, 17, 35, 71, 128]);
    broken[broken.length - 1] ^= 1;
    const cases = [
      broken,
      broken.subarray(0, 12),
      png([0, 17, 35, 71]),
      png([0, 17, 35, 71, 128, 0]),
      png([5, 17, 35, 71, 128]),
    ];
    for (const source of cases) await expect(decodeImageBlob(blob(source))).rejects.toThrow();
    expect(decoder).not.toHaveBeenCalled();
  });

  it("continues to use browser decoding and release bitmaps for other formats", async () => {
    const data = Uint8ClampedArray.of(17, 35, 71, 128);
    const close = vi.fn();
    const decoder = vi.fn(async () => ({ width: 1, height: 1, close }));
    vi.stubGlobal("createImageBitmap", decoder);
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext() {
          return { drawImage() {}, getImageData: () => ({ data }) };
        }
      },
    );
    const source = new Blob(["not a PNG"], { type: "image/jpeg" });
    expect((await decodeImageBlob(source)).data).toEqual(data);
    expect(decoder).toHaveBeenCalledWith(source);
    expect(close).toHaveBeenCalledOnce();
  });

  it("decodes PNGs with the injected inflater when DecompressionStream is unavailable", async () => {
    vi.stubGlobal("DecompressionStream", undefined);
    const pixels = [17, 35, 71, 128, 99, 120, 200, 0];
    const source = png([0, ...pixels], { width: 2, height: 1 });
    const browserDecoder = vi.fn(() => {
      throw new Error("should use injected PNG inflater");
    });
    vi.stubGlobal("createImageBitmap", browserDecoder);
    const decoded = await decodeImageBlob(blob(source), {
      inflate: (compressed) => new Uint8Array(inflateSync(compressed)),
    });
    expect([decoded.width, decoded.height]).toEqual([2, 1]);
    expect(Array.from(decoded.data)).toEqual(pixels);
    expect(browserDecoder).not.toHaveBeenCalled();
  });

  it("falls back to browser decoding for PNGs when both DecompressionStream and inflate are absent", async () => {
    vi.stubGlobal("DecompressionStream", undefined);
    const data = Uint8ClampedArray.of(17, 35, 71, 255);
    const close = vi.fn();
    const decoder = vi.fn(async () => ({ width: 1, height: 1, close }));
    vi.stubGlobal("createImageBitmap", decoder);
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext() {
          return { drawImage() {}, getImageData: () => ({ data }) };
        }
      },
    );
    const source = png([0, 17, 35, 71, 255]);
    const decoded = await decodeImageBlob(blob(source));
    expect(decoded.data).toEqual(data);
    expect(decoder).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });

  it("throws ImageDecodeError when both createImageBitmap and Image fail to decode a non-image blob", async () => {
    vi.stubGlobal("createImageBitmap", async () => {
      throw new Error("The source image could not be decoded.");
    });
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
    const error = await decodeImageBlob(
      new Blob(['{"hello":"world"}'], { type: "application/json" }),
    ).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ImageDecodeError);
    expect((error as ImageDecodeError).mimeType).toBe("application/json");
  });
});

describe("portable streaming PNG encoder and canvas copy hygiene", () => {
  it("encodes translucent and wide (>16384px) PNGs losslessly without touching a browser canvas", async () => {
    vi.stubGlobal("OffscreenCanvas", undefined);
    vi.stubGlobal("document", undefined);
    const width = 20_480;
    const height = 2;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let x = 0; x < width; x++) {
      const top = x * 4;
      const bottom = (width + x) * 4;
      const r = x & 0xff;
      const g = (x >>> 3) & 0xff;
      const b = (x >>> 6) & 0xff;
      const a = x & 0xff;
      data[top] = r;
      data[top + 1] = g;
      data[top + 2] = b;
      data[top + 3] = a;
      // Row 1 is identical to row 0 to exercise the all-zero Up filter path.
      data[bottom] = r;
      data[bottom + 1] = g;
      data[bottom + 2] = b;
      data[bottom + 3] = a;
    }
    const encoded = await encodePngBlob({ width, height, data });
    expect(encoded.type).toBe("image/png");
    // Default maxDimension stays 16,384 so wide images require an explicit option override.
    await expect(decodeImageBlob(encoded)).rejects.toBeInstanceOf(ImageDimensionError);
    const decoded = await decodeImageBlob(encoded, { maxDimension: 32_768 });
    expect([decoded.width, decoded.height]).toEqual([width, height]);
    expect(decoded.data).toEqual(data);
    await expect(
      encodePngBlob({ width: 32_769, height: 1, data: new Uint8ClampedArray(32_769 * 4) }),
    ).rejects.toBeInstanceOf(ImageDimensionError);
  });

  it("streams non-interlaced PNG decode across all color types, depths, and filters without full-image inflation buffer", async () => {
    const palette = chunk("PLTE", Uint8Array.of(12, 34, 56, 78, 90, 123, 200, 150, 100, 5, 10, 15));
    const cases = [
      {
        source: png([0, 0b10000000, 2, 0b01000000], {
          width: 2,
          height: 2,
          type: 0,
          bits: 1,
          chunks: [chunk("tRNS", Uint8Array.of(0, 0))],
        }),
        expected: [255, 255, 255, 255, 0, 0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255],
      },
      {
        source: png([0, 0x0f, 1, 0x10], { width: 2, height: 2, type: 0, bits: 4 }),
        expected: [0, 0, 0, 255, 255, 255, 255, 255, 17, 17, 17, 255, 0, 0, 0, 255],
      },
      {
        source: png(
          [0, 0x00, 0x01, 0x10, 0x02, 0x20, 0x03, 4, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
          {
            width: 1,
            height: 2,
            type: 2,
            bits: 16,
            chunks: [chunk("tRNS", Uint8Array.of(0x00, 0x01, 0x10, 0x02, 0x20, 0x03))],
          },
        ),
        expected: [0, 0x10, 0x20, 0, 0, 0x10, 0x20, 0],
      },
      {
        source: png([0, 0, 1, 3, 2, 1], {
          width: 2,
          height: 2,
          type: 3,
          bits: 8,
          chunks: [palette, chunk("tRNS", Uint8Array.of(0, 128))],
        }),
        expected: [12, 34, 56, 0, 78, 90, 123, 128, 200, 150, 100, 255, 200, 150, 100, 255],
      },
      {
        source: png([0, 0x40, 0x00, 0x80, 0x00], { width: 1, height: 1, type: 4, bits: 16 }),
        expected: [0x40, 0x40, 0x40, 0x80],
      },
    ];
    for (const { source, expected } of cases) {
      expect(Array.from((await decodeImageBlob(blob(source))).data)).toEqual(expected);
    }
  });

  it("wraps RGBA buffers without createImageData copy and releases canvas storage after encoding", async () => {
    const createImageData = vi.fn(() => {
      throw new Error("should wrap Uint8ClampedArray with ImageData instead of copying");
    });
    const putImageData = vi.fn();
    const createdCanvases: { width: number; height: number }[] = [];
    vi.stubGlobal(
      "ImageData",
      class FakeImageData {
        constructor(
          readonly data: Uint8ClampedArray,
          readonly width: number,
          readonly height: number,
        ) {}
      },
    );
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        constructor(
          public width: number,
          public height: number,
        ) {
          createdCanvases.push(this);
        }
        getContext() {
          return { createImageData, putImageData };
        }
        async convertToBlob({ type }: { type: string }) {
          return new Blob(["jpg"], { type });
        }
      },
    );
    const pixels = { width: 2, height: 1, data: Uint8ClampedArray.of(1, 2, 3, 255, 4, 5, 6, 255) };
    const encoded = await encodeImageBlob(pixels, ImageEncodingFormat.Jpeg, 0.9);
    expect(encoded.type).toBe("image/jpeg");
    expect(createImageData).not.toHaveBeenCalled();
    expect(putImageData).toHaveBeenCalledOnce();
    expect(createdCanvases[0]?.width).toBe(0);
    expect(createdCanvases[0]?.height).toBe(0);
  });
});
