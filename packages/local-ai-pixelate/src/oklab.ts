import {
  AI_PIXELATE_DEFAULT_LONG_SIDE,
  AI_PIXELATE_DEFAULT_SEED,
  AI_PIXELATE_MAX_SIDE,
  AI_PIXELATE_MIN_SIDE,
} from "$/types";
import type { PixelBuffer } from "@xprite/editor-core/base";

const AB_SCALE = 3.0;
const NEUTRAL_GRAY = 127.5 / 255.0;
const ALPHA_TRANSPARENT_THRESHOLD = 245;
const MIN_GRID_SIDE = 12;
const MIN_PADDED_SIDE = 16;
const PAD_MULTIPLE = 8;
const INPUT_SCALE = 4;

export interface ExactArGrid {
  gw: number;
  gh: number;
  pw: number;
  ph: number;
  ox: number;
  oy: number;
  h4: number;
  w4: number;
}

export interface PreprocessedInput extends ExactArGrid {
  xRgb: Float32Array;
  xA: Float32Array;
  isTrans: boolean;
}

export function clampAiLongSide(targetLong: number | undefined): number {
  const value = Math.round(targetLong ?? AI_PIXELATE_DEFAULT_LONG_SIDE);
  if (!Number.isFinite(value)) return AI_PIXELATE_DEFAULT_LONG_SIDE;
  return Math.max(AI_PIXELATE_MIN_SIDE, Math.min(AI_PIXELATE_MAX_SIDE, value));
}

export function clampAiPixelateSize(
  source: { width: number; height: number },
  width: number,
  height: number,
): { width: number; height: number; longSide: number } {
  const grid = computeExactArGrid(source.width, source.height, Math.max(width, height));
  return { width: grid.gw, height: grid.gh, longSide: Math.max(grid.gw, grid.gh) };
}

export function nextAiPixelateSeed(current: number): number {
  return (current * 7 + 13) % 997 || AI_PIXELATE_DEFAULT_SEED;
}

export function computeExactArGrid(
  sourceWidth: number,
  sourceHeight: number,
  targetLong?: number,
): ExactArGrid {
  const longSide = clampAiLongSide(targetLong);
  let gw: number;
  let gh: number;
  if (sourceWidth >= sourceHeight) {
    gw = Math.max(MIN_GRID_SIDE, longSide);
    gh = Math.max(MIN_GRID_SIDE, Math.round((gw * sourceHeight) / Math.max(1, sourceWidth)));
  } else {
    gh = Math.max(MIN_GRID_SIDE, longSide);
    gw = Math.max(MIN_GRID_SIDE, Math.round((gh * sourceWidth) / Math.max(1, sourceHeight)));
  }
  const pw = Math.max(MIN_PADDED_SIDE, Math.ceil(gw / PAD_MULTIPLE) * PAD_MULTIPLE);
  const ph = Math.max(MIN_PADDED_SIDE, Math.ceil(gh / PAD_MULTIPLE) * PAD_MULTIPLE);
  const ox = Math.floor((pw - gw) / 2);
  const oy = Math.floor((ph - gh) / 2);
  return { gw, gh, pw, ph, ox, oy, h4: ph * INPUT_SCALE, w4: pw * INPUT_SCALE };
}

function createCanvas2d(
  width: number,
  height: number,
): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
} {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (ctx) return { canvas, ctx };
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to initialize 2D canvas context for AI pixelation.");
  return { canvas, ctx };
}

function resizeRgbaHighQuality(
  source: PixelBuffer,
  dstWidth: number,
  dstHeight: number,
  compositeOnWhite: boolean,
): Uint8ClampedArray {
  const src = createCanvas2d(source.width, source.height);
  const clamped = new Uint8ClampedArray(source.data.length);
  clamped.set(source.data);
  src.ctx.putImageData(new ImageData(clamped, source.width, source.height), 0, 0);

  const dst = createCanvas2d(dstWidth, dstHeight);
  dst.ctx.imageSmoothingEnabled = true;
  dst.ctx.imageSmoothingQuality = "high";
  if (compositeOnWhite) {
    dst.ctx.fillStyle = "#ffffff";
    dst.ctx.fillRect(0, 0, dstWidth, dstHeight);
  }
  dst.ctx.drawImage(src.canvas as CanvasImageSource, 0, 0, dstWidth, dstHeight);
  return dst.ctx.getImageData(0, 0, dstWidth, dstHeight).data;
}

export function preprocessSourceBuffer(
  source: PixelBuffer,
  targetLong?: number,
  transparent: "auto" | "rgba" | "rgb" = "auto",
): PreprocessedInput {
  let hasAlpha = false;
  for (let i = 3; i < source.data.length; i += 4) {
    if (source.data[i]! < ALPHA_TRANSPARENT_THRESHOLD) {
      hasAlpha = true;
      break;
    }
  }
  const isTrans = transparent === "rgba" ? true : transparent === "rgb" ? false : hasAlpha;
  const grid = computeExactArGrid(source.width, source.height, targetLong);
  const scaledW = grid.gw * INPUT_SCALE;
  const scaledH = grid.gh * INPUT_SCALE;
  const rgba = resizeRgbaHighQuality(source, scaledW, scaledH, !isTrans && hasAlpha);

  const plane4 = grid.h4 * grid.w4;
  const xRgb = new Float32Array(3 * plane4);
  const xA = new Float32Array(plane4);

  if (isTrans) {
    xRgb.fill(NEUTRAL_GRAY);
    xA.fill(0.0);
    for (let y = 0; y < scaledH; y++) {
      const dy = grid.oy * INPUT_SCALE + y;
      for (let x = 0; x < scaledW; x++) {
        const dx = grid.ox * INPUT_SCALE + x;
        const si = (y * scaledW + x) * 4;
        const di = dy * grid.w4 + dx;
        const a = rgba[si + 3]! / 255.0;
        const inv = 1.0 - a;
        xA[di] = a;
        xRgb[di] = (rgba[si]! / 255.0) * a + NEUTRAL_GRAY * inv;
        xRgb[plane4 + di] = (rgba[si + 1]! / 255.0) * a + NEUTRAL_GRAY * inv;
        xRgb[2 * plane4 + di] = (rgba[si + 2]! / 255.0) * a + NEUTRAL_GRAY * inv;
      }
    }
  } else {
    xA.fill(1.0);
    for (let dy = 0; dy < grid.h4; dy++) {
      const sy = Math.max(0, Math.min(scaledH - 1, dy - grid.oy * INPUT_SCALE));
      for (let dx = 0; dx < grid.w4; dx++) {
        const sx = Math.max(0, Math.min(scaledW - 1, dx - grid.ox * INPUT_SCALE));
        const si = (sy * scaledW + sx) * 4;
        const di = dy * grid.w4 + dx;
        xRgb[di] = rgba[si]! / 255.0;
        xRgb[plane4 + di] = rgba[si + 1]! / 255.0;
        xRgb[2 * plane4 + di] = rgba[si + 2]! / 255.0;
      }
    }
  }

  return { ...grid, xRgb, xA, isTrans };
}

function linearToSrgb(value: number): number {
  if (value <= 0.0031308) return value * 12.92;
  return 1.055 * Math.pow(Math.max(value, 1e-12), 1.0 / 2.4) - 0.055;
}

export function oklabModelToPixelBuffer(
  yData: Float32Array,
  grid: ExactArGrid,
  isTrans: boolean,
): PixelBuffer {
  const plane = grid.ph * grid.pw;
  const out = new Uint8ClampedArray(grid.gw * grid.gh * 4);
  for (let py = 0; py < grid.gh; py++) {
    for (let px = 0; px < grid.gw; px++) {
      const idx = (grid.oy + py) * grid.pw + (grid.ox + px);
      const L = Math.max(0, Math.min(1, (yData[idx]! + 1.0) * 0.5));
      const a = yData[plane + idx]! / AB_SCALE;
      const b = yData[2 * plane + idx]! / AB_SCALE;
      const lRoot = L + 0.3963377774 * a + 0.2158037573 * b;
      const mRoot = L - 0.1055613458 * a - 0.0638541728 * b;
      const sRoot = L - 0.0894841775 * a - 1.291485548 * b;
      const l = lRoot * lRoot * lRoot;
      const m = mRoot * mRoot * mRoot;
      const s = sRoot * sRoot * sRoot;
      const rLin = Math.max(0, Math.min(1, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s));
      const gLin = Math.max(
        0,
        Math.min(1, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      );
      const bLin = Math.max(0, Math.min(1, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s));
      const offset = (py * grid.gw + px) * 4;
      out[offset] = Math.round(Math.max(0, Math.min(1, linearToSrgb(rLin))) * 255);
      out[offset + 1] = Math.round(Math.max(0, Math.min(1, linearToSrgb(gLin))) * 255);
      out[offset + 2] = Math.round(Math.max(0, Math.min(1, linearToSrgb(bLin))) * 255);
      out[offset + 3] = isTrans ? (yData[3 * plane + idx]! >= 0.0 ? 255 : 0) : 255;
    }
  }
  return { width: grid.gw, height: grid.gh, data: out };
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randnFloat32(length: number, seed: number): Float32Array {
  const rng = mulberry32(seed);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 2) {
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    const radius = Math.sqrt(-2.0 * Math.log(u1));
    const theta = 2.0 * Math.PI * u2;
    out[i] = radius * Math.cos(theta);
    if (i + 1 < length) out[i + 1] = radius * Math.sin(theta);
  }
  return out;
}

export function nearestUpscaleBuffer(
  source: PixelBuffer,
  targetWidth: number,
  targetHeight: number,
): PixelBuffer {
  if (source.width === targetWidth && source.height === targetHeight) return source;
  const out = new Uint8ClampedArray(targetWidth * targetHeight * 4);
  for (let y = 0; y < targetHeight; y++) {
    const sy = Math.min(source.height - 1, Math.floor((y * source.height) / targetHeight));
    for (let x = 0; x < targetWidth; x++) {
      const sx = Math.min(source.width - 1, Math.floor((x * source.width) / targetWidth));
      const si = (sy * source.width + sx) * 4;
      const di = (y * targetWidth + x) * 4;
      out[di] = source.data[si]!;
      out[di + 1] = source.data[si + 1]!;
      out[di + 2] = source.data[si + 2]!;
      out[di + 3] = source.data[si + 3]!;
    }
  }
  return { width: targetWidth, height: targetHeight, data: out };
}
