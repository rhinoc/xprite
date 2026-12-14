import {
  CANVAS_IMAGE_MAX_DIMENSION,
  CANVAS_IMAGE_MAX_PIXELS,
  PORTABLE_IMAGE_LIMITS,
  imageDimensionsWithinLimits,
  type ImageDimensionLimits,
} from "$common/image-dimensions";
import { hasPngSignature, readPng, type PngSource } from "$common/png";
import {
  PNG_SIGNATURE,
  createPixelBufferRowSource,
  pngChunkParts,
  pngEndChunk,
  pngFilteredStrip,
  pngHeaderChunk,
  pngStripRowCount,
  storeDeflateStrips,
  type RgbaRowSource,
} from "$common/png-encode";

export interface RgbaImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Conservative limits used before allocating a canvas or an RGBA buffer. */
export const DEFAULT_IMAGE_MAX_DIMENSION = CANVAS_IMAGE_MAX_DIMENSION;
export const DEFAULT_IMAGE_MAX_PIXELS = CANVAS_IMAGE_MAX_PIXELS;

export interface ImageDecodeOptions {
  /** Maximum width or height. Defaults to {@link DEFAULT_IMAGE_MAX_DIMENSION}. */
  maxDimension?: number;
  /** Optional independent width limit. */
  maxWidth?: number;
  /** Optional independent height limit. */
  maxHeight?: number;
  /** Maximum number of pixels. Defaults to {@link DEFAULT_IMAGE_MAX_PIXELS}. */
  maxPixels?: number;
  /** Optional fallback zlib inflater for PNGs when `DecompressionStream` is unavailable. */
  inflate?: (bytes: Uint8Array, expected: number) => Uint8Array | Promise<Uint8Array>;
}

/** Error raised when an image would exceed the browser adapter's allocation limits. */
export class ImageDimensionError extends Error {
  readonly width: number;
  readonly height: number;

  constructor(width: number, height: number, message: string) {
    super(message);
    this.name = "ImageDimensionError";
    this.width = width;
    this.height = height;
  }
}

/** Error raised when the browser cannot decode a blob as a supported image. */
export class ImageDecodeError extends Error {
  readonly mimeType: string;
  readonly cause?: unknown;

  constructor(mimeType: string, message: string, cause?: unknown) {
    super(message);
    this.name = "ImageDecodeError";
    this.mimeType = mimeType;
    if (cause !== undefined) this.cause = cause;
  }
}

class BrowserImageElementDecodeError extends Error {}

const PNG_HEADER_BYTES = 33;

type CanvasSurface = HTMLCanvasElement | OffscreenCanvas;
type Canvas2dContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string") return error;
  return "unknown browser error";
}

function revokeObjectUrl(url: string): void {
  if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(url);
  }
}

function limitsFor(
  options: ImageDecodeOptions,
): Required<Pick<ImageDecodeOptions, "maxDimension" | "maxWidth" | "maxHeight" | "maxPixels">> {
  const maxDimension = options.maxDimension ?? DEFAULT_IMAGE_MAX_DIMENSION;
  const maxWidth = options.maxWidth ?? maxDimension;
  const maxHeight = options.maxHeight ?? maxDimension;
  const maxPixels = options.maxPixels ?? DEFAULT_IMAGE_MAX_PIXELS;
  for (const [name, value] of Object.entries({
    maxDimension,
    maxWidth,
    maxHeight,
    maxPixels,
  })) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new RangeError(`${name} must be a positive safe integer`);
    }
  }
  return { maxDimension, maxWidth, maxHeight, maxPixels };
}

function assertImageDimensions(
  width: number,
  height: number,
  options: ImageDecodeOptions = {},
): void {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new ImageDimensionError(
      width,
      height,
      `Decoded image has invalid dimensions ${width} × ${height}`,
    );
  }
  const limits = limitsFor(options);
  if (
    width > limits.maxDimension ||
    height > limits.maxDimension ||
    !imageDimensionsWithinLimits(width, height, limits)
  ) {
    throw new ImageDimensionError(
      width,
      height,
      `Decoded image ${width} × ${height} exceeds the configured limit ` +
        `${limits.maxWidth} × ${limits.maxHeight} (${limits.maxPixels} pixels)`,
    );
  }
}

function createCanvas(width: number, height: number): CanvasSurface {
  const OffscreenCanvasConstructor = globalThis.OffscreenCanvas;
  if (typeof OffscreenCanvasConstructor === "function") {
    return new OffscreenCanvasConstructor(width, height);
  }
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  throw new Error("This browser does not provide a canvas for image decoding or encoding");
}

function context2d(canvas: CanvasSurface, purpose: "decode" | "encode"): Canvas2dContext {
  let context: Canvas2dContext | null = null;
  try {
    context = canvas.getContext("2d", {
      willReadFrequently: purpose === "decode",
    }) as Canvas2dContext | null;
  } catch {
    // Older canvas implementations reject the options dictionary.
    context = canvas.getContext("2d") as Canvas2dContext | null;
  }
  if (!context)
    throw new Error(`This browser could not create a 2D canvas context for image ${purpose}`);
  return context;
}

function sourceDimensions(source: CanvasImageSource): {
  width: number;
  height: number;
} {
  const candidate = source as CanvasImageSource & {
    width?: number;
    height?: number;
    naturalWidth?: number;
    naturalHeight?: number;
  };
  const width = candidate.naturalWidth || candidate.width || 0;
  const height = candidate.naturalHeight || candidate.height || 0;
  return { width, height };
}

function releaseCanvas(canvas: CanvasSurface): void {
  canvas.width = 0;
  canvas.height = 0;
}

function toImageData(context: Canvas2dContext, pixels: RgbaImageData): ImageData {
  if (
    typeof ImageData === "function" &&
    pixels.data instanceof Uint8ClampedArray &&
    pixels.data.buffer instanceof ArrayBuffer
  ) {
    try {
      return new ImageData(
        pixels.data as Uint8ClampedArray<ArrayBuffer>,
        pixels.width,
        pixels.height,
      );
    } catch {
      // Fall back to context allocation when a host environment rejects ImageData wrapping.
    }
  }
  const imageData = context.createImageData(pixels.width, pixels.height);
  imageData.data.set(pixels.data);
  return imageData;
}

function rasterize(source: CanvasImageSource, options: ImageDecodeOptions): RgbaImageData {
  const { width, height } = sourceDimensions(source);
  assertImageDimensions(width, height, options);
  const canvas = createCanvas(width, height);
  const context = context2d(canvas, "decode");
  try {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    return {
      width,
      height,
      data: pixels instanceof Uint8ClampedArray ? pixels : new Uint8ClampedArray(pixels),
    };
  } catch (error) {
    if (error instanceof ImageDimensionError) throw error;
    throw new Error(`Could not read decoded image pixels: ${describeError(error)}`);
  } finally {
    releaseCanvas(canvas);
  }
}

function loadImageFallback(blob: Blob): Promise<HTMLImageElement> {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return Promise.reject(new Error("Image decoding fallback needs URL.createObjectURL"));
  }
  const source = URL.createObjectURL(blob);
  let image: HTMLImageElement;
  try {
    if (typeof Image === "function") image = new Image();
    else if (typeof document !== "undefined") image = document.createElement("img");
    else throw new Error("Image decoding fallback needs the browser Image element");
  } catch (error) {
    revokeObjectUrl(source);
    return Promise.reject(error);
  }
  return new Promise<HTMLImageElement>((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(
        new BrowserImageElementDecodeError(
          "The browser Image element could not decode the image blob",
        ),
      );
    try {
      image.src = source;
    } catch (error) {
      reject(error);
    }
  }).finally(() => {
    revokeObjectUrl(source);
  });
}

function supportsDeflateDecompressionStream(): boolean {
  return (
    typeof globalThis.DecompressionStream === "function" &&
    typeof globalThis.ReadableStream === "function"
  );
}

function toArrayBufferBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return bytes.buffer instanceof ArrayBuffer
    ? (bytes as Uint8Array<ArrayBuffer>)
    : new Uint8Array(bytes);
}

/** Inflate into a fixed buffer for Adam7 interlaced PNGs so malformed streams cannot exceed their declared size. */
async function inflatePng(bytes: Uint8Array, expected: number): Promise<Uint8Array> {
  const stream = new Blob([toArrayBufferBytes(bytes)])
    .stream()
    .pipeThrough(new globalThis.DecompressionStream("deflate"));
  const reader = stream.getReader();
  const output = new Uint8Array(expected);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > expected)
        throw new Error("PNG samples exceed the declared size.");
      output.set(value, offset);
      offset += value.length;
    }
    if (offset !== expected) throw new Error("Incomplete PNG samples.");
    return output;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** Stream non-interlaced PNG scanlines straight into the final RGBA buffer without a full-image inflated copy. */
async function decodePngSource(source: PngSource): Promise<RgbaImageData> {
  const rowDecoder = source.createRowDecoder();
  if (!rowDecoder) {
    return source.decode(await inflatePng(source.compressed, source.inflatedByteLength));
  }
  const stream = new Blob([toArrayBufferBytes(source.compressed)])
    .stream()
    .pipeThrough(new globalThis.DecompressionStream("deflate"));
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      rowDecoder.push(value);
    }
    return rowDecoder.finish();
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** Decode PNG source RGBA exactly; use the browser canvas decoder for other image formats. */
export async function decodeImageBlob(
  blob: Blob,
  options: ImageDecodeOptions = {},
): Promise<RgbaImageData> {
  if (!(blob instanceof Blob)) throw new TypeError("decodeImageBlob expects a Blob");
  // Validate option values even when the preferred decoder is unavailable.
  limitsFor(options);
  // Canvas premultiplies alpha: reading it back can change translucent RGB and grid detection.
  const header = new Uint8Array(await blob.slice(0, PNG_HEADER_BYTES).arrayBuffer());
  if (hasPngSignature(header)) {
    if (header.length < PNG_HEADER_BYTES) throw new Error("Incomplete PNG header.");
    const view = new DataView(header.buffer);
    assertImageDimensions(view.getUint32(16), view.getUint32(20), options);
    // Exact PNG inflate needs DecompressionStream (or an injected inflate fallback);
    // Safari < 16.4 (and some WebViews) lack DecompressionStream, so fall through to
    // the bitmap/canvas path when neither is available.
    if (supportsDeflateDecompressionStream() || options.inflate) {
      const source = readPng(new Uint8Array(await blob.arrayBuffer()))!;
      if (supportsDeflateDecompressionStream()) return decodePngSource(source);
      const inflated = await options.inflate!(source.compressed, source.inflatedByteLength);
      if (inflated.length !== source.inflatedByteLength)
        throw new Error("PNG samples do not match the declared size.");
      return source.decode(inflated);
    }
  }
  const bitmapDecoder = globalThis.createImageBitmap;
  let bitmapError: unknown;
  let bitmapDecodeFailed = false;
  if (typeof bitmapDecoder === "function") {
    try {
      let bitmap: ImageBitmap;
      try {
        bitmap = await bitmapDecoder(blob);
      } catch (error) {
        bitmapDecodeFailed = true;
        throw error;
      }
      try {
        return rasterize(bitmap, options);
      } finally {
        bitmap.close?.();
      }
    } catch (error) {
      if (error instanceof ImageDimensionError) throw error;
      bitmapError = error;
    }
  }

  try {
    return rasterize(await loadImageFallback(blob), options);
  } catch (fallbackError) {
    if (fallbackError instanceof ImageDimensionError) throw fallbackError;
    const details = bitmapError
      ? ` createImageBitmap failed: ${describeError(bitmapError)}; fallback failed: ${describeError(fallbackError)}`
      : ` ${describeError(fallbackError)}`;
    const message = `Unable to decode image blob${blob.type ? ` (${blob.type})` : ""}.${details}`;
    if (
      fallbackError instanceof BrowserImageElementDecodeError &&
      (bitmapError === undefined || bitmapDecodeFailed)
    ) {
      throw new ImageDecodeError(blob.type, message, fallbackError);
    }
    throw new Error(message);
  }
}

export function validateRgbaImage(pixels: RgbaImageData): void {
  if (!pixels || !Number.isSafeInteger(pixels.width) || !Number.isSafeInteger(pixels.height)) {
    throw new TypeError("PNG encoding expects an RGBA image with integer dimensions");
  }
  assertImageDimensions(pixels.width, pixels.height);
  const expected = pixels.width * pixels.height * 4;
  if (!pixels.data || pixels.data.length !== expected) {
    throw new TypeError(
      `PNG encoding expects ${expected} RGBA bytes, received ${pixels.data?.length ?? 0}`,
    );
  }
}

export enum ImageEncodingFormat {
  Png = "image/png",
  Jpeg = "image/jpeg",
  Webp = "image/webp",
}

/** Encode straight RGBA pixels. Unsupported MIME types must not silently become PNG. */
export async function encodeImageBlob(
  pixels: RgbaImageData,
  format: ImageEncodingFormat,
  quality?: number,
): Promise<Blob> {
  validateRgbaImage(pixels);
  if (!Object.values(ImageEncodingFormat).includes(format))
    throw new RangeError("Unsupported image encoding format");
  if (quality !== undefined && (!Number.isFinite(quality) || quality < 0 || quality > 1))
    throw new RangeError("Image encoding quality must be between 0 and 1");
  const canvas = createCanvas(pixels.width, pixels.height);
  const context = context2d(canvas, "encode");
  let blob: Blob;
  try {
    try {
      context.putImageData(toImageData(context, pixels), 0, 0);
    } catch (error) {
      throw new Error(`Could not place image pixels on the canvas: ${describeError(error)}`);
    }
    try {
      const offscreen = canvas as OffscreenCanvas;
      if (typeof offscreen.convertToBlob === "function") {
        blob = await offscreen.convertToBlob({ type: format, quality });
      } else {
        const htmlCanvas = canvas as HTMLCanvasElement;
        if (typeof htmlCanvas.toBlob !== "function")
          throw new Error("This browser does not provide a canvas encoder");
        blob = await new Promise<Blob>((resolve, reject) => {
          htmlCanvas.toBlob(
            (result) =>
              result ? resolve(result) : reject(new Error("The canvas returned no image Blob")),
            format,
            quality,
          );
        });
      }
    } catch (error) {
      throw new Error(`Could not encode ${format}: ${describeError(error)}`);
    }
  } finally {
    releaseCanvas(canvas);
  }
  if (blob.type.toLowerCase() !== format)
    throw new Error(`This browser does not support ${format} encoding`);
  return blob;
}

/** Probe the actual encoder instead of relying on canvas/API presence. */
export async function isImageEncodingSupported(format: ImageEncodingFormat): Promise<boolean> {
  try {
    await encodeImageBlob({ width: 1, height: 1, data: new Uint8ClampedArray(4) }, format);
    return true;
  } catch {
    return false;
  }
}

function assertPortableDimensions(
  width: number,
  height: number,
  limits: Readonly<ImageDimensionLimits> = PORTABLE_IMAGE_LIMITS,
): void {
  if (!imageDimensionsWithinLimits(width, height, limits)) {
    throw new ImageDimensionError(
      width,
      height,
      `Image ${width} × ${height} exceeds the portable encoder limit ` +
        `${limits.maxWidth} × ${limits.maxHeight} (${limits.maxPixels} pixels)`,
    );
  }
}

/** Stream filtered PNG scanlines through CompressionStream("deflate") in bounded-memory strips. */
export async function compressPngScanlines(
  source: RgbaRowSource,
  limits: Readonly<ImageDimensionLimits> = PORTABLE_IMAGE_LIMITS,
): Promise<Uint8Array<ArrayBuffer>[]> {
  assertPortableDimensions(source.width, source.height, limits);
  const stripRows = pngStripRowCount(source.width);
  const scratchRow = new Uint8Array(source.width * 4);
  if (typeof CompressionStream === "function" && typeof ReadableStream === "function") {
    let nextY = 0;
    const readable = new ReadableStream<Uint8Array<ArrayBuffer>>({
      pull(controller) {
        if (nextY >= source.height) {
          controller.close();
          return;
        }
        const rowCount = Math.min(stripRows, source.height - nextY);
        const strip = pngFilteredStrip(source, nextY, rowCount, scratchRow);
        nextY += rowCount;
        controller.enqueue(strip);
      },
    });
    const compressedStream = readable.pipeThrough(new CompressionStream("deflate"));
    const reader = compressedStream.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.byteLength > 0) {
          chunks.push(
            value.buffer instanceof ArrayBuffer
              ? (value as Uint8Array<ArrayBuffer>)
              : new Uint8Array(value),
          );
        }
      }
      return chunks;
    } finally {
      reader.releaseLock();
    }
  }
  function* generateStrips(): Generator<Uint8Array<ArrayBuffer>> {
    for (let y = 0; y < source.height; y += stripRows) {
      yield pngFilteredStrip(source, y, Math.min(stripRows, source.height - y), scratchRow);
    }
  }
  return storeDeflateStrips(generateStrips());
}

/** Encode a streaming RGBA row source as a lossless PNG Blob without allocating a 2D canvas. */
export async function encodePngRowSource(
  source: RgbaRowSource,
  limits: Readonly<ImageDimensionLimits> = PORTABLE_IMAGE_LIMITS,
): Promise<Blob> {
  const compressed = await compressPngScanlines(source, limits);
  const parts: BlobPart[] = [PNG_SIGNATURE, pngHeaderChunk(source.width, source.height)];
  for (const chunk of compressed) {
    if (chunk.byteLength > 0) parts.push(...pngChunkParts("IDAT", chunk));
  }
  parts.push(pngEndChunk());
  return new Blob(parts, { type: ImageEncodingFormat.Png });
}

/** Encode RGBA image data as a PNG Blob using the portable streaming PNG encoder. */
export async function encodePngBlob(pixels: RgbaImageData): Promise<Blob> {
  if (!pixels || !Number.isSafeInteger(pixels.width) || !Number.isSafeInteger(pixels.height)) {
    throw new TypeError("PNG encoding expects an RGBA image with integer dimensions");
  }
  assertPortableDimensions(pixels.width, pixels.height, PORTABLE_IMAGE_LIMITS);
  const expected = pixels.width * pixels.height * 4;
  if (!pixels.data || pixels.data.length !== expected) {
    throw new TypeError(
      `PNG encoding expects ${expected} RGBA bytes, received ${pixels.data?.length ?? 0}`,
    );
  }
  return encodePngRowSource(createPixelBufferRowSource(pixels), PORTABLE_IMAGE_LIMITS);
}
