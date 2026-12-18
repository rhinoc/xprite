import {
  PROB_INIT,
  RangeDecoder,
  RangeEncoder,
  updateProbability,
} from "$/import-export/sharing/range-coder";

const MAX_LAYER_HISTORY = 8;
const MAX_MV_CANDIDATES = 4;
const MV_SEARCH_RADIUS = 2;
const MV_SAMPLE_DIVISOR = 16;
const MIN_TEMPORAL_MATCH_RATE = 0.25;
const TEMPORAL_MASK_MATCH_RATE = 0.72;
const TEMPORAL_MASK_NON_LEFT_RATE = 0.06;
const MAX_MOTION_VECTOR = 65_535;
const LOCAL_ESCAPE_PALETTE_LIMIT = 64;
const GLOBAL_FREQ_STEP = 4;
const GLOBAL_FREQ_LIMIT = 4096;
const LOCAL_FREQ_STEP = 4;
const LOCAL_FREQ_LIMIT = 512;
const LOCAL_W_WEIGHT = 4;
const LOCAL_N_WEIGHT = 3;
const SLOT_FREQ_STEP = 12;
const SLOT_FREQ_LIMIT = 4096;
const SLOT_COUNT_SPATIAL = 8;
const SLOT_COUNT_JOINT = 9;
const SPATIAL_CONTEXT_COUNT = 64;
const JOINT_CONTEXT_COUNT = 256;
const TEMPORAL_MASK_CONTEXTS = 64;
const TEMPORAL_ADAPT_RATE = 4;
const BINARY_ADAPT_RATE = 5;
const RESIDUAL_ZERO_RATE = 4;
const RESIDUAL_CONTEXT_COUNT = 8;
const RESIDUAL_EXP_BITS = 8;
const RESIDUAL_MAX_EXP = 7;
const LRU_CACHE_SIZE = 16;
const LRU_CACHE_BITS = 4;
const LRU_TREE_SIZE = 1 << LRU_CACHE_BITS;
const RGBA_CONTEXT_COUNT = 64;
const BYTE_MASK = 255;
const SIGNED_BYTE_LIMIT = 128;
const BYTE_MODULUS = 256;
const GRAYSCALE_CHANNELS = 2;
const SHIFT_G = 8;
const SHIFT_B = 16;
const SHIFT_A = 24;
const RUN_BUCKET_1 = 2;
const RUN_BUCKET_2 = 6;
const PRUN_BUCKET_1 = 3;
const PRUN_BUCKET_2 = 10;
const GRAD_T1 = 2;
const GRAD_T2 = 5;
const GRAD_T3 = 10;
const GRAD_T4 = 20;
const GRAD_T5 = 40;
const GRAD_T6 = 80;
const MODE_MASK = 3;
const REF_SHIFT = 2;
const REF_MASK = 7;
const ZIGZAG_SIGN_BIT = 1;
const VARINT_MASK = 127;
const VARINT_CONTINUATION = 128;
const VARINT_BITS = 7;
const MAX_VARINT_BYTES = 4;

enum CelTemporalMode {
  None = 0,
  ExactDuplicate = 1,
  JointSlot = 2,
  TemporalMask = 3,
}

export interface ContextCelMeta {
  width: number;
  height: number;
  x: number;
  y: number;
  layer: number;
}

interface CelTemporalPlan {
  mode: CelTemporalMode;
  refIndex: number;
  dx: number;
  dy: number;
}

interface IndexedHistoryEntry {
  pixels: Uint8Array;
  width: number;
  height: number;
  x: number;
  y: number;
}

interface RgbaHistoryEntry {
  pixels: Uint32Array;
  width: number;
  height: number;
  x: number;
  y: number;
}

interface SlotModel {
  freqs: Uint16Array;
  total: number;
}

function encodeZigZag(value: number): number {
  return value >= 0 ? value * 2 : -value * 2 - 1;
}

function decodeZigZag(value: number): number {
  return value & ZIGZAG_SIGN_BIT ? -((value + 1) / 2) : value / 2;
}

function writeVarint(out: number[], value: number): void {
  do {
    const rest = Math.floor(value / VARINT_CONTINUATION);
    out.push((value & VARINT_MASK) | (rest ? VARINT_CONTINUATION : 0));
    value = rest;
  } while (value);
}

function readVarint(data: Uint8Array, state: { offset: number }): number {
  let value = 0;
  for (let index = 0; index < MAX_VARINT_BYTES; index++) {
    if (state.offset >= data.length) throw new Error("Invalid share data.");
    const byte = data[state.offset++];
    value += (byte & VARINT_MASK) * 2 ** (index * VARINT_BITS);
    if (!(byte & VARINT_CONTINUATION)) return value;
  }
  throw new Error("Invalid share data.");
}

function writePlans(plans: readonly CelTemporalPlan[]): Uint8Array {
  const out: number[] = [];
  for (const plan of plans) {
    out.push((plan.mode & MODE_MASK) | ((plan.refIndex & REF_MASK) << REF_SHIFT));
    if (plan.mode === CelTemporalMode.JointSlot || plan.mode === CelTemporalMode.TemporalMask) {
      writeVarint(out, encodeZigZag(plan.dx));
      writeVarint(out, encodeZigZag(plan.dy));
    }
  }
  return new Uint8Array(out);
}

function readPlans(
  data: Uint8Array,
  count: number,
): { plans: CelTemporalPlan[]; payload: Uint8Array } {
  const state = { offset: 0 };
  const plans: CelTemporalPlan[] = [];
  for (let index = 0; index < count; index++) {
    if (state.offset >= data.length) throw new Error("Invalid share data.");
    const header = data[state.offset++];
    const mode = (header & MODE_MASK) as CelTemporalMode;
    const refIndex = (header >>> REF_SHIFT) & REF_MASK;
    let dx = 0;
    let dy = 0;
    if (mode === CelTemporalMode.JointSlot || mode === CelTemporalMode.TemporalMask) {
      dx = decodeZigZag(readVarint(data, state));
      dy = decodeZigZag(readVarint(data, state));
      if (Math.abs(dx) > MAX_MOTION_VECTOR || Math.abs(dy) > MAX_MOTION_VECTOR)
        throw new Error("Invalid share data.");
    }
    plans.push({ mode, refIndex, dx, dy });
  }
  return { plans, payload: data.subarray(state.offset) };
}

function concatBytes(prefix: Uint8Array, body: Uint8Array): Uint8Array {
  const result = new Uint8Array(prefix.length + body.length);
  result.set(prefix, 0);
  result.set(body, prefix.length);
  return result;
}

function pixelsEqual(a: Uint8Array | Uint32Array, b: Uint8Array | Uint32Array): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

function chooseTemporalPlan<T extends Uint8Array | Uint32Array>(
  pixels: T,
  meta: ContextCelMeta,
  history: readonly { pixels: T; width: number; height: number; x: number; y: number }[],
  allowTemporalMask: boolean,
): CelTemporalPlan {
  if (!history.length) return { mode: CelTemporalMode.None, refIndex: 0, dx: 0, dy: 0 };

  for (let refIndex = 0; refIndex < history.length; refIndex++) {
    const entry = history[refIndex];
    if (
      entry.width === meta.width &&
      entry.height === meta.height &&
      pixelsEqual(pixels, entry.pixels)
    ) {
      return { mode: CelTemporalMode.ExactDuplicate, refIndex, dx: 0, dy: 0 };
    }
  }

  const stepY = Math.max(1, Math.floor(meta.height / MV_SAMPLE_DIVISOR));
  const stepX = Math.max(1, Math.floor(meta.width / MV_SAMPLE_DIVISOR));
  const candidates = Math.min(history.length, MAX_MV_CANDIDATES);

  let bestRef = 0;
  let bestDx = 0;
  let bestDy = 0;
  let bestHits = -1;
  let bestSampled = 1;
  let bestNonLeftHits = 0;

  for (let refIndex = 0; refIndex < candidates; refIndex++) {
    const ref = history[refIndex];
    const baseDx = meta.x - ref.x;
    const baseDy = meta.y - ref.y;
    for (let oy = -MV_SEARCH_RADIUS; oy <= MV_SEARCH_RADIUS; oy++) {
      for (let ox = -MV_SEARCH_RADIUS; ox <= MV_SEARCH_RADIUS; ox++) {
        const cdx = baseDx + ox;
        const cdy = baseDy + oy;
        let hits = 0;
        let nonLeftHits = 0;
        let sampled = 0;
        for (let y = 0; y < meta.height; y += stepY) {
          const py = y + cdy;
          if (py < 0 || py >= ref.height) continue;
          const row = y * meta.width;
          const refRow = py * ref.width;
          for (let x = 0; x < meta.width; x += stepX) {
            const px = x + cdx;
            if (px < 0 || px >= ref.width) continue;
            sampled++;
            const current = pixels[row + x];
            if (current === ref.pixels[refRow + px]) {
              hits++;
              if (x > 0 && current !== pixels[row + x - 1]) nonLeftHits++;
            }
          }
        }
        if (sampled > 0 && hits > bestHits) {
          bestHits = hits;
          bestSampled = sampled;
          bestNonLeftHits = nonLeftHits;
          bestRef = refIndex;
          bestDx = cdx;
          bestDy = cdy;
        }
      }
    }
  }

  const matchRate = bestHits / bestSampled;
  if (bestHits <= 0 || matchRate < MIN_TEMPORAL_MATCH_RATE) {
    return { mode: CelTemporalMode.None, refIndex: 0, dx: 0, dy: 0 };
  }
  const nonLeftRate = bestNonLeftHits / bestSampled;
  const mode =
    allowTemporalMask &&
    matchRate >= TEMPORAL_MASK_MATCH_RATE &&
    nonLeftRate >= TEMPORAL_MASK_NON_LEFT_RATE
      ? CelTemporalMode.TemporalMask
      : CelTemporalMode.JointSlot;
  return { mode, refIndex: bestRef, dx: bestDx, dy: bestDy };
}

function pushHistory<T>(history: T[], entry: T): void {
  history.unshift(entry);
  if (history.length > MAX_LAYER_HISTORY) history.pop();
}

function runBucket(runLength: number): number {
  if (runLength === 0) return 0;
  if (runLength < RUN_BUCKET_1) return 1;
  if (runLength < RUN_BUCKET_2) return 2;
  return 3;
}

function temporalRunBucket(runLength: number): number {
  if (runLength === 0) return 0;
  if (runLength < PRUN_BUCKET_1) return 1;
  if (runLength < PRUN_BUCKET_2) return 2;
  return 3;
}

function createSlotTable(contextCount: number, slotCount: number): SlotModel[] {
  return Array.from({ length: contextCount }, () => {
    const freqs = new Uint16Array(slotCount);
    freqs.fill(1);
    return { freqs, total: slotCount };
  });
}

function updateSlotModel(model: SlotModel, chosenSlot: number, slotCount: number): void {
  model.freqs[chosenSlot] += SLOT_FREQ_STEP;
  model.total += SLOT_FREQ_STEP;
  if (model.total >= SLOT_FREQ_LIMIT) {
    let total = 0;
    for (let slot = 0; slot < slotCount; slot++) {
      model.freqs[slot] = (model.freqs[slot] + 1) >>> 1;
      total += model.freqs[slot];
    }
    model.total = total;
  }
}

interface EscapeModels {
  globalFreq: Uint16Array;
  globalTotal: number;
  wFreq: Uint16Array[] | null;
  nFreq: Uint16Array[] | null;
  wTotal: Uint16Array | null;
  nTotal: Uint16Array | null;
}

function createEscapeModels(paletteSize: number): EscapeModels {
  const globalFreq = new Uint16Array(paletteSize);
  globalFreq.fill(1);
  const useLocal = paletteSize <= LOCAL_ESCAPE_PALETTE_LIMIT;
  return {
    globalFreq,
    globalTotal: paletteSize,
    wFreq: useLocal
      ? Array.from({ length: paletteSize }, () => new Uint16Array(paletteSize))
      : null,
    nFreq: useLocal
      ? Array.from({ length: paletteSize }, () => new Uint16Array(paletteSize))
      : null,
    wTotal: useLocal ? new Uint16Array(paletteSize) : null,
    nTotal: useLocal ? new Uint16Array(paletteSize) : null,
  };
}

function updateEscapeModels(
  models: EscapeModels,
  symbol: number,
  west: number,
  north: number,
  paletteSize: number,
): void {
  models.globalFreq[symbol] += GLOBAL_FREQ_STEP;
  models.globalTotal += GLOBAL_FREQ_STEP;
  if (models.globalTotal >= GLOBAL_FREQ_LIMIT) {
    let total = 0;
    for (let s = 0; s < paletteSize; s++) {
      models.globalFreq[s] = (models.globalFreq[s] + 1) >>> 1;
      total += models.globalFreq[s];
    }
    models.globalTotal = total;
  }
  if (models.wFreq && models.nFreq && models.wTotal && models.nTotal) {
    const wf = models.wFreq[west];
    wf[symbol] += LOCAL_FREQ_STEP;
    models.wTotal[west] += LOCAL_FREQ_STEP;
    if (models.wTotal[west] >= LOCAL_FREQ_LIMIT) {
      let total = 0;
      for (let s = 0; s < paletteSize; s++) {
        wf[s] >>>= 1;
        total += wf[s];
      }
      models.wTotal[west] = total;
    }
    const nf = models.nFreq[north];
    nf[symbol] += LOCAL_FREQ_STEP;
    models.nTotal[north] += LOCAL_FREQ_STEP;
    if (models.nTotal[north] >= LOCAL_FREQ_LIMIT) {
      let total = 0;
      for (let s = 0; s < paletteSize; s++) {
        nf[s] >>>= 1;
        total += nf[s];
      }
      models.nTotal[north] = total;
    }
  }
}

function temporalMaskContext(
  maskBuffer: Uint8Array,
  index: number,
  x: number,
  y: number,
  width: number,
  pRun: number,
): number {
  const leftMatch = x > 0 ? maskBuffer[index - 1] : 1;
  const upMatch = y > 0 ? maskBuffer[index - width] : leftMatch;
  const upLeftMatch = x > 0 && y > 0 ? maskBuffer[index - width - 1] : upMatch;
  const upRightMatch = x + 1 < width && y > 0 ? maskBuffer[index - width + 1] : upMatch;
  return (
    leftMatch |
    (upMatch << 1) |
    (upLeftMatch << 2) |
    (upRightMatch << 3) |
    (temporalRunBucket(pRun) << 4)
  );
}

function fillIndexedCandidates(
  candidates: Int16Array,
  isJoint: boolean,
  temporal: number,
  west: number,
  north: number,
  northWest: number,
  northEast: number,
  westWest: number,
  northNorth: number,
  prevRunColor: number,
  runLength: number,
): { candidateCount: number; slotCount: number; ctx: number } {
  if (isJoint) {
    candidates[0] = temporal;
    candidates[1] = west;
    candidates[2] = north;
    candidates[3] = northWest;
    candidates[4] = northEast;
    candidates[5] = westWest;
    candidates[6] = northNorth;
    candidates[7] = prevRunColor;
    return {
      candidateCount: SLOT_COUNT_JOINT - 1,
      slotCount: SLOT_COUNT_JOINT,
      ctx:
        (west === north ? 1 : 0) |
        ((north === northWest ? 1 : 0) << 1) |
        ((west === northWest ? 1 : 0) << 2) |
        ((north === northEast ? 1 : 0) << 3) |
        ((temporal >= 0 && west === temporal ? 1 : 0) << 4) |
        ((temporal >= 0 && north === temporal ? 1 : 0) << 5) |
        (runBucket(runLength) << 6),
    };
  }
  candidates[0] = west;
  candidates[1] = north;
  candidates[2] = northWest;
  candidates[3] = northEast;
  candidates[4] = westWest;
  candidates[5] = northNorth;
  candidates[6] = prevRunColor;
  return {
    candidateCount: SLOT_COUNT_SPATIAL - 1,
    slotCount: SLOT_COUNT_SPATIAL,
    ctx:
      (west === north ? 1 : 0) |
      ((north === northWest ? 1 : 0) << 1) |
      ((west === northWest ? 1 : 0) << 2) |
      ((north === northEast ? 1 : 0) << 3) |
      (runBucket(runLength) << 4),
  };
}

function rgbaMatchContext(
  west: number,
  north: number,
  northWest: number,
  runLength: number,
): number {
  return (
    (west === 0 ? 1 : 0) |
    ((north === 0 ? 1 : 0) << 1) |
    ((west === north ? 1 : 0) << 2) |
    ((north === northWest ? 1 : 0) << 3) |
    (runBucket(runLength) << 4)
  );
}

/** 2D + temporal context-adaptive range encoder for palettized or native 8-bit indexed cels. */
export function encodeIndexedContextCels(
  cels: readonly (ContextCelMeta & { pixels: Uint8Array })[],
  paletteSize: number,
): Uint8Array {
  const encoder = new RangeEncoder();
  const plans: CelTemporalPlan[] = [];
  const layerHistory = new Map<number, IndexedHistoryEntry[]>();

  const temporalProbs = new Uint16Array(TEMPORAL_MASK_CONTEXTS).fill(PROB_INIT);
  const spatialSlots = createSlotTable(SPATIAL_CONTEXT_COUNT, SLOT_COUNT_SPATIAL);
  const jointSlots = createSlotTable(JOINT_CONTEXT_COUNT, SLOT_COUNT_JOINT);
  const escape = createEscapeModels(paletteSize);

  const excluded = new Uint8Array(paletteSize);
  const excludedList = new Int16Array(SLOT_COUNT_JOINT + 1);
  const activeSlots = new Uint8Array(SLOT_COUNT_JOINT);
  const candidates = new Int16Array(SLOT_COUNT_JOINT - 1);

  for (const cel of cels) {
    let history = layerHistory.get(cel.layer);
    if (!history) {
      history = [];
      layerHistory.set(cel.layer, history);
    }
    const plan = chooseTemporalPlan(cel.pixels, cel, history, true);
    plans.push(plan);

    if (plan.mode === CelTemporalMode.ExactDuplicate) {
      pushHistory(history, {
        pixels: cel.pixels,
        width: cel.width,
        height: cel.height,
        x: cel.x,
        y: cel.y,
      });
      continue;
    }

    const ref =
      plan.mode === CelTemporalMode.JointSlot || plan.mode === CelTemporalMode.TemporalMask
        ? history[plan.refIndex]
        : null;
    const isJoint = plan.mode === CelTemporalMode.JointSlot;
    const isMask = plan.mode === CelTemporalMode.TemporalMask;
    const maskBuffer = isMask ? new Uint8Array(cel.width * cel.height) : null;
    const { pixels, width, height } = cel;
    let runLength = 0;
    let pRun = 0;

    for (let y = 0; y < height; y++) {
      let prevRunColor = 0;
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const index = row + x;
        const color = pixels[index];
        const west = x > 0 ? pixels[index - 1] : 0;
        const north = y > 0 ? pixels[index - width] : west;
        const northWest = x > 0 && y > 0 ? pixels[index - width - 1] : north;
        const northEast = x + 1 < width && y > 0 ? pixels[index - width + 1] : north;
        const westWest = x > 1 ? pixels[index - 2] : west;
        const northNorth = y > 1 ? pixels[index - 2 * width] : north;

        let temporal = -1;
        if (ref) {
          const rx = x + plan.dx;
          const ry = y + plan.dy;
          if (rx >= 0 && rx < ref.width && ry >= 0 && ry < ref.height) {
            temporal = ref.pixels[ry * ref.width + rx];
          }
        }

        let excludedCount = 0;
        if (isMask && temporal >= 0) {
          const pCtx = temporalMaskContext(maskBuffer!, index, x, y, width, pRun);
          const hit = color === temporal ? 1 : 0;
          encoder.encodeBit(hit, temporalProbs[pCtx]);
          updateProbability(temporalProbs, pCtx, hit, TEMPORAL_ADAPT_RATE);
          maskBuffer![index] = hit;
          if (hit) {
            pRun++;
            if (color === west) runLength++;
            else {
              if (x > 0) prevRunColor = west;
              runLength = 0;
            }
            continue;
          }
          pRun = 0;
          excluded[temporal] = 1;
          excludedList[excludedCount++] = temporal;
        }

        const { candidateCount, slotCount, ctx } = fillIndexedCandidates(
          candidates,
          isJoint,
          temporal,
          west,
          north,
          northWest,
          northEast,
          westWest,
          northNorth,
          prevRunColor,
          runLength,
        );
        const slotModel = isJoint ? jointSlots[ctx] : spatialSlots[ctx];

        const escapeSlot = candidateCount;
        let chosenSlot = escapeSlot;
        for (let slot = 0; slot < candidateCount; slot++) {
          const value = candidates[slot];
          if (value >= 0 && !excluded[value]) {
            excluded[value] = 1;
            excludedList[excludedCount++] = value;
            activeSlots[slot] = 1;
            if (value === color && chosenSlot === escapeSlot) chosenSlot = slot;
          } else {
            activeSlots[slot] = 0;
          }
        }
        activeSlots[escapeSlot] = excludedCount < paletteSize ? 1 : 0;

        let cumulative = 0;
        let symbolFreq = 0;
        let total = 0;
        for (let slot = 0; slot < slotCount; slot++) {
          if (!activeSlots[slot]) continue;
          const freq = slotModel.freqs[slot];
          if (slot < chosenSlot) cumulative += freq;
          else if (slot === chosenSlot) symbolFreq = freq;
          total += freq;
        }
        if (total > symbolFreq) encoder.encodeSymbol(cumulative, symbolFreq, total);
        updateSlotModel(slotModel, chosenSlot, slotCount);

        if (chosenSlot === escapeSlot) {
          const wf = escape.wFreq ? escape.wFreq[west] : null;
          const nf = escape.nFreq ? escape.nFreq[north] : null;
          let escCum = 0;
          let escFreq = 0;
          let escTotal = 0;
          for (let sym = 0; sym < paletteSize; sym++) {
            if (excluded[sym]) continue;
            const freq =
              escape.globalFreq[sym] +
              (wf && nf ? wf[sym] * LOCAL_W_WEIGHT + nf[sym] * LOCAL_N_WEIGHT : 0);
            if (sym < color) escCum += freq;
            else if (sym === color) escFreq = freq;
            escTotal += freq;
          }
          if (escTotal > escFreq) encoder.encodeSymbol(escCum, escFreq, escTotal);
          updateEscapeModels(escape, color, west, north, paletteSize);
        }

        for (let k = 0; k < excludedCount; k++) excluded[excludedList[k]] = 0;

        if (color === west) runLength++;
        else {
          if (x > 0) prevRunColor = west;
          runLength = 0;
        }
      }
    }

    pushHistory(history, {
      pixels: cel.pixels,
      width: cel.width,
      height: cel.height,
      x: cel.x,
      y: cel.y,
    });
  }

  return concatBytes(writePlans(plans), encoder.finish());
}

/** Matching decoder for `encodeIndexedContextCels`. */
export function decodeIndexedContextCels(
  data: Uint8Array,
  cels: readonly ContextCelMeta[],
  paletteSize: number,
): Uint8Array[] {
  const { plans, payload } = readPlans(data, cels.length);
  const decoder = new RangeDecoder(payload);
  const layerHistory = new Map<number, IndexedHistoryEntry[]>();
  const results: Uint8Array[] = [];

  const temporalProbs = new Uint16Array(TEMPORAL_MASK_CONTEXTS).fill(PROB_INIT);
  const spatialSlots = createSlotTable(SPATIAL_CONTEXT_COUNT, SLOT_COUNT_SPATIAL);
  const jointSlots = createSlotTable(JOINT_CONTEXT_COUNT, SLOT_COUNT_JOINT);
  const escape = createEscapeModels(paletteSize);

  const excluded = new Uint8Array(paletteSize);
  const excludedList = new Int16Array(SLOT_COUNT_JOINT + 1);
  const activeSlots = new Uint8Array(SLOT_COUNT_JOINT);
  const candidates = new Int16Array(SLOT_COUNT_JOINT - 1);

  for (let celIndex = 0; celIndex < cels.length; celIndex++) {
    const cel = cels[celIndex];
    const plan = plans[celIndex];
    let history = layerHistory.get(cel.layer);
    if (!history) {
      history = [];
      layerHistory.set(cel.layer, history);
    }

    if (plan.mode === CelTemporalMode.ExactDuplicate) {
      const ref = history[plan.refIndex];
      if (!ref || ref.width !== cel.width || ref.height !== cel.height)
        throw new Error("Invalid share data.");
      const copy = ref.pixels.slice();
      results.push(copy);
      pushHistory(history, {
        pixels: copy,
        width: cel.width,
        height: cel.height,
        x: cel.x,
        y: cel.y,
      });
      continue;
    }

    const isJoint = plan.mode === CelTemporalMode.JointSlot;
    const isMask = plan.mode === CelTemporalMode.TemporalMask;
    const ref = isJoint || isMask ? history[plan.refIndex] : null;
    if ((isJoint || isMask) && !ref) throw new Error("Invalid share data.");

    const { width, height } = cel;
    const pixels = new Uint8Array(width * height);
    const maskBuffer = isMask ? new Uint8Array(width * height) : null;
    let runLength = 0;
    let pRun = 0;

    for (let y = 0; y < height; y++) {
      let prevRunColor = 0;
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const index = row + x;
        const west = x > 0 ? pixels[index - 1] : 0;
        const north = y > 0 ? pixels[index - width] : west;
        const northWest = x > 0 && y > 0 ? pixels[index - width - 1] : north;
        const northEast = x + 1 < width && y > 0 ? pixels[index - width + 1] : north;
        const westWest = x > 1 ? pixels[index - 2] : west;
        const northNorth = y > 1 ? pixels[index - 2 * width] : north;

        let temporal = -1;
        if (ref) {
          const rx = x + plan.dx;
          const ry = y + plan.dy;
          if (rx >= 0 && rx < ref.width && ry >= 0 && ry < ref.height) {
            temporal = ref.pixels[ry * ref.width + rx];
          }
        }

        let excludedCount = 0;
        if (isMask && temporal >= 0) {
          const pCtx = temporalMaskContext(maskBuffer!, index, x, y, width, pRun);
          const hit = decoder.decodeBit(temporalProbs[pCtx]);
          updateProbability(temporalProbs, pCtx, hit, TEMPORAL_ADAPT_RATE);
          maskBuffer![index] = hit;
          if (hit) {
            pixels[index] = temporal;
            pRun++;
            if (temporal === west) runLength++;
            else {
              if (x > 0) prevRunColor = west;
              runLength = 0;
            }
            continue;
          }
          pRun = 0;
          excluded[temporal] = 1;
          excludedList[excludedCount++] = temporal;
        }

        const { candidateCount, slotCount, ctx } = fillIndexedCandidates(
          candidates,
          isJoint,
          temporal,
          west,
          north,
          northWest,
          northEast,
          westWest,
          northNorth,
          prevRunColor,
          runLength,
        );
        const slotModel = isJoint ? jointSlots[ctx] : spatialSlots[ctx];

        const escapeSlot = candidateCount;
        let activeCount = 0;
        let chosenSlot = escapeSlot;
        for (let slot = 0; slot < candidateCount; slot++) {
          const value = candidates[slot];
          if (value >= 0 && !excluded[value]) {
            excluded[value] = 1;
            excludedList[excludedCount++] = value;
            activeSlots[slot] = 1;
            activeCount++;
            chosenSlot = slot;
          } else {
            activeSlots[slot] = 0;
          }
        }
        activeSlots[escapeSlot] = excludedCount < paletteSize ? 1 : 0;
        if (activeSlots[escapeSlot]) {
          activeCount++;
          chosenSlot = escapeSlot;
        }
        if (activeCount === 0) throw new Error("Invalid share data.");

        if (activeCount > 1) {
          let total = 0;
          for (let slot = 0; slot < slotCount; slot++) {
            if (activeSlots[slot]) total += slotModel.freqs[slot];
          }
          const { target, step } = decoder.decodeTarget(total);
          let cumulative = 0;
          for (let slot = 0; slot < slotCount; slot++) {
            if (!activeSlots[slot]) continue;
            const freq = slotModel.freqs[slot];
            if (target < cumulative + freq) {
              chosenSlot = slot;
              decoder.consumeSymbol(cumulative, freq, step);
              break;
            }
            cumulative += freq;
          }
        }
        updateSlotModel(slotModel, chosenSlot, slotCount);

        let color: number;
        if (chosenSlot < escapeSlot) {
          color = candidates[chosenSlot];
        } else {
          const wf = escape.wFreq ? escape.wFreq[west] : null;
          const nf = escape.nFreq ? escape.nFreq[north] : null;
          let escTotal = 0;
          let available = 0;
          let lastSym = 0;
          for (let sym = 0; sym < paletteSize; sym++) {
            if (excluded[sym]) continue;
            escTotal +=
              escape.globalFreq[sym] +
              (wf && nf ? wf[sym] * LOCAL_W_WEIGHT + nf[sym] * LOCAL_N_WEIGHT : 0);
            lastSym = sym;
            available++;
          }
          if (available === 0) throw new Error("Invalid share data.");
          color = lastSym;
          if (available > 1) {
            const { target, step } = decoder.decodeTarget(escTotal);
            let escCum = 0;
            for (let sym = 0; sym < paletteSize; sym++) {
              if (excluded[sym]) continue;
              const freq =
                escape.globalFreq[sym] +
                (wf && nf ? wf[sym] * LOCAL_W_WEIGHT + nf[sym] * LOCAL_N_WEIGHT : 0);
              if (target < escCum + freq) {
                color = sym;
                decoder.consumeSymbol(escCum, freq, step);
                break;
              }
              escCum += freq;
            }
          }
          updateEscapeModels(escape, color, west, north, paletteSize);
        }

        pixels[index] = color;
        for (let k = 0; k < excludedCount; k++) excluded[excludedList[k]] = 0;

        if (color === west) runLength++;
        else {
          if (x > 0) prevRunColor = west;
          runLength = 0;
        }
      }
    }

    results.push(pixels);
    pushHistory(history, {
      pixels,
      width: cel.width,
      height: cel.height,
      x: cel.x,
      y: cel.y,
    });
  }

  decoder.verifyEnd();
  return results;
}

class ResidualCoder {
  private readonly zero = new Uint16Array(RESIDUAL_CONTEXT_COUNT).fill(PROB_INIT);
  private readonly sign = new Uint16Array(RESIDUAL_CONTEXT_COUNT).fill(PROB_INIT);
  private readonly exp = new Uint16Array(RESIDUAL_CONTEXT_COUNT * RESIDUAL_EXP_BITS).fill(
    PROB_INIT,
  );
  private readonly mantissa = new Uint16Array(RESIDUAL_CONTEXT_COUNT * RESIDUAL_EXP_BITS).fill(
    PROB_INIT,
  );

  encode(encoder: RangeEncoder, ctx: number, diff: number): void {
    const isZero = diff === 0 ? 1 : 0;
    encoder.encodeBit(isZero, this.zero[ctx]);
    updateProbability(this.zero, ctx, isZero, RESIDUAL_ZERO_RATE);
    if (isZero) return;
    const negative = diff < 0 ? 1 : 0;
    encoder.encodeBit(negative, this.sign[ctx]);
    updateProbability(this.sign, ctx, negative, BINARY_ADAPT_RATE);
    const magnitude = (negative ? -diff : diff) - 1;
    let k = 0;
    let base = 0;
    let span = 1;
    while (magnitude >= base + span) {
      const expIndex = ctx * RESIDUAL_EXP_BITS + k;
      encoder.encodeBit(1, this.exp[expIndex]);
      updateProbability(this.exp, expIndex, 1, BINARY_ADAPT_RATE);
      base += span;
      span <<= 1;
      k++;
    }
    if (k < RESIDUAL_MAX_EXP) {
      const expIndex = ctx * RESIDUAL_EXP_BITS + k;
      encoder.encodeBit(0, this.exp[expIndex]);
      updateProbability(this.exp, expIndex, 0, BINARY_ADAPT_RATE);
    }
    const remainder = magnitude - base;
    for (let bitIndex = k - 1; bitIndex >= 0; bitIndex--) {
      const bit = (remainder >>> bitIndex) & 1;
      const mantIndex = ctx * RESIDUAL_EXP_BITS + Math.min(RESIDUAL_MAX_EXP, bitIndex);
      encoder.encodeBit(bit, this.mantissa[mantIndex]);
      updateProbability(this.mantissa, mantIndex, bit, BINARY_ADAPT_RATE);
    }
  }

  decode(decoder: RangeDecoder, ctx: number): number {
    const isZero = decoder.decodeBit(this.zero[ctx]);
    updateProbability(this.zero, ctx, isZero, RESIDUAL_ZERO_RATE);
    if (isZero) return 0;
    const negative = decoder.decodeBit(this.sign[ctx]);
    updateProbability(this.sign, ctx, negative, BINARY_ADAPT_RATE);
    let k = 0;
    let base = 0;
    let span = 1;
    while (k < RESIDUAL_MAX_EXP) {
      const expIndex = ctx * RESIDUAL_EXP_BITS + k;
      const bit = decoder.decodeBit(this.exp[expIndex]);
      updateProbability(this.exp, expIndex, bit, BINARY_ADAPT_RATE);
      if (!bit) break;
      base += span;
      span <<= 1;
      k++;
    }
    let remainder = 0;
    for (let bitIndex = k - 1; bitIndex >= 0; bitIndex--) {
      const mantIndex = ctx * RESIDUAL_EXP_BITS + Math.min(RESIDUAL_MAX_EXP, bitIndex);
      const bit = decoder.decodeBit(this.mantissa[mantIndex]);
      updateProbability(this.mantissa, mantIndex, bit, BINARY_ADAPT_RATE);
      remainder = (remainder << 1) | bit;
    }
    const magnitude = base + remainder + 1;
    return negative ? -magnitude : magnitude;
  }
}

export function medPredict(west: number, north: number, northWest: number): number {
  const min = west < north ? west : north;
  const max = west > north ? west : north;
  if (northWest >= max) return min;
  if (northWest <= min) return max;
  return west + north - northWest;
}

function wrapSignedByte(value: number): number {
  const unsigned = value & BYTE_MASK;
  return unsigned >= SIGNED_BYTE_LIMIT ? unsigned - BYTE_MODULUS : unsigned;
}

function gradientBucket(west: number, north: number, northWest: number): number {
  const gradient = Math.abs(west - northWest) + Math.abs(north - northWest);
  if (gradient === 0) return 0;
  if (gradient <= GRAD_T1) return 1;
  if (gradient <= GRAD_T2) return 2;
  if (gradient <= GRAD_T3) return 3;
  if (gradient <= GRAD_T4) return 4;
  if (gradient <= GRAD_T5) return 5;
  if (gradient <= GRAD_T6) return 6;
  return 7;
}

function updateLru(lru: Uint32Array, length: number, pixel: number): number {
  if (pixel === 0) return length;
  let position = -1;
  for (let index = 0; index < length; index++) {
    if (lru[index] === pixel) {
      position = index;
      break;
    }
  }
  if (position < 0) {
    if (length < LRU_CACHE_SIZE) length++;
    position = length - 1;
  }
  for (let index = position; index > 0; index--) lru[index] = lru[index - 1];
  lru[0] = pixel;
  return length;
}

/** 2D + temporal context-adaptive range encoder for high-color RGBA (4ch) or Grayscale (2ch). */
export function encodeRgbaContextCels(
  cels: readonly (ContextCelMeta & { pixels: Uint32Array })[],
  channels: number,
): Uint8Array {
  const encoder = new RangeEncoder();
  const plans: CelTemporalPlan[] = [];
  const layerHistory = new Map<number, RgbaHistoryEntry[]>();
  const grayscale = channels === GRAYSCALE_CHANNELS;

  const probZero = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probTemporal = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probWest = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probNorth = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probNorthWest = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probNorthEast = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probCacheHit = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const cacheIndexProbs = new Uint16Array(LRU_TREE_SIZE).fill(PROB_INIT);

  const modelA = new ResidualCoder();
  const modelG = new ResidualCoder();
  const modelR = new ResidualCoder();
  const modelB = new ResidualCoder();

  const lru = new Uint32Array(LRU_CACHE_SIZE);
  let lruLength = 0;
  const tested = new Uint32Array(6);

  for (const cel of cels) {
    let history = layerHistory.get(cel.layer);
    if (!history) {
      history = [];
      layerHistory.set(cel.layer, history);
    }
    const plan = chooseTemporalPlan(cel.pixels, cel, history, false);
    plans.push(plan);

    if (plan.mode === CelTemporalMode.ExactDuplicate) {
      pushHistory(history, {
        pixels: cel.pixels,
        width: cel.width,
        height: cel.height,
        x: cel.x,
        y: cel.y,
      });
      continue;
    }

    const ref = plan.mode === CelTemporalMode.JointSlot ? history[plan.refIndex] : null;
    const { pixels, width, height } = cel;
    let runLength = 0;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const index = row + x;
        const px = pixels[index];
        const west = x > 0 ? pixels[index - 1] : 0;
        const north = y > 0 ? pixels[index - width] : west;
        const northWest = x > 0 && y > 0 ? pixels[index - width - 1] : north;
        const northEast = x + 1 < width && y > 0 ? pixels[index - width + 1] : north;

        let hasTemporal = false;
        let temporal = 0;
        if (ref) {
          const rx = x + plan.dx;
          const ry = y + plan.dy;
          if (rx >= 0 && rx < ref.width && ry >= 0 && ry < ref.height) {
            hasTemporal = true;
            temporal = ref.pixels[ry * ref.width + rx];
          }
        }

        const ctx = rgbaMatchContext(west, north, northWest, runLength);

        let testedCount = 0;
        const tryMatch = (candidate: number, probs: Uint16Array): boolean => {
          for (let k = 0; k < testedCount; k++) {
            if (tested[k] === candidate) return false;
          }
          const hit = px === candidate ? 1 : 0;
          encoder.encodeBit(hit, probs[ctx]);
          updateProbability(probs, ctx, hit, BINARY_ADAPT_RATE);
          if (hit) return true;
          tested[testedCount++] = candidate;
          return false;
        };

        let matched = false;
        if (tryMatch(0, probZero)) matched = true;
        else if (hasTemporal && tryMatch(temporal, probTemporal)) matched = true;
        else if (tryMatch(west, probWest)) matched = true;
        else if (tryMatch(north, probNorth)) matched = true;
        else if (tryMatch(northWest, probNorthWest)) matched = true;
        else if (tryMatch(northEast, probNorthEast)) matched = true;

        if (!matched) {
          let cacheIndex = -1;
          for (let k = 0; k < lruLength; k++) {
            if (lru[k] === px) {
              cacheIndex = k;
              break;
            }
          }
          const cacheHit = cacheIndex >= 0 ? 1 : 0;
          encoder.encodeBit(cacheHit, probCacheHit[ctx]);
          updateProbability(probCacheHit, ctx, cacheHit, BINARY_ADAPT_RATE);
          if (cacheHit) {
            let tree = 1;
            for (let bitIndex = LRU_CACHE_BITS - 1; bitIndex >= 0; bitIndex--) {
              const bit = (cacheIndex >>> bitIndex) & 1;
              encoder.encodeBit(bit, cacheIndexProbs[tree]);
              updateProbability(cacheIndexProbs, tree, bit, BINARY_ADAPT_RATE);
              tree = (tree << 1) | bit;
            }
          } else if (grayscale) {
            const luma = px & BYTE_MASK;
            const alpha = (px >>> SHIFT_G) & BYTE_MASK;
            const wA = (west >>> SHIFT_G) & BYTE_MASK;
            const nA = (north >>> SHIFT_G) & BYTE_MASK;
            const nwA = (northWest >>> SHIFT_G) & BYTE_MASK;
            modelA.encode(
              encoder,
              gradientBucket(wA, nA, nwA),
              wrapSignedByte(alpha - medPredict(wA, nA, nwA)),
            );
            const effW = west !== 0 ? west : north !== 0 ? north : northWest;
            const effN = north !== 0 ? north : west !== 0 ? west : northWest;
            const effNW = northWest !== 0 ? northWest : effW;
            const wL = effW & BYTE_MASK;
            const nL = effN & BYTE_MASK;
            const nwL = effNW & BYTE_MASK;
            modelG.encode(
              encoder,
              gradientBucket(wL, nL, nwL),
              wrapSignedByte(luma - medPredict(wL, nL, nwL)),
            );
          } else {
            const r = px & BYTE_MASK;
            const g = (px >>> SHIFT_G) & BYTE_MASK;
            const b = (px >>> SHIFT_B) & BYTE_MASK;
            const a = (px >>> SHIFT_A) & BYTE_MASK;
            const wA = (west >>> SHIFT_A) & BYTE_MASK;
            const nA = (north >>> SHIFT_A) & BYTE_MASK;
            const nwA = (northWest >>> SHIFT_A) & BYTE_MASK;
            modelA.encode(
              encoder,
              gradientBucket(wA, nA, nwA),
              wrapSignedByte(a - medPredict(wA, nA, nwA)),
            );

            const effW = west !== 0 ? west : north !== 0 ? north : northWest;
            const effN = north !== 0 ? north : west !== 0 ? west : northWest;
            const effNW = northWest !== 0 ? northWest : effW;

            const wG = (effW >>> SHIFT_G) & BYTE_MASK;
            const nG = (effN >>> SHIFT_G) & BYTE_MASK;
            const nwG = (effNW >>> SHIFT_G) & BYTE_MASK;
            modelG.encode(
              encoder,
              gradientBucket(wG, nG, nwG),
              wrapSignedByte(g - medPredict(wG, nG, nwG)),
            );

            const wRG = (effW & BYTE_MASK) - wG;
            const nRG = (effN & BYTE_MASK) - nG;
            const nwRG = (effNW & BYTE_MASK) - nwG;
            modelR.encode(
              encoder,
              gradientBucket(wRG, nRG, nwRG),
              wrapSignedByte(r - g - medPredict(wRG, nRG, nwRG)),
            );

            const wBG = ((effW >>> SHIFT_B) & BYTE_MASK) - wG;
            const nBG = ((effN >>> SHIFT_B) & BYTE_MASK) - nG;
            const nwBG = ((effNW >>> SHIFT_B) & BYTE_MASK) - nwG;
            modelB.encode(
              encoder,
              gradientBucket(wBG, nBG, nwBG),
              wrapSignedByte(b - g - medPredict(wBG, nBG, nwBG)),
            );
          }
        }

        lruLength = updateLru(lru, lruLength, px);
        runLength = px === west ? runLength + 1 : 0;
      }
    }

    pushHistory(history, {
      pixels: cel.pixels,
      width: cel.width,
      height: cel.height,
      x: cel.x,
      y: cel.y,
    });
  }

  return concatBytes(writePlans(plans), encoder.finish());
}

/** Matching decoder for `encodeRgbaContextCels`. */
export function decodeRgbaContextCels(
  data: Uint8Array,
  cels: readonly ContextCelMeta[],
  channels: number,
): Uint32Array[] {
  const { plans, payload } = readPlans(data, cels.length);
  const decoder = new RangeDecoder(payload);
  const layerHistory = new Map<number, RgbaHistoryEntry[]>();
  const results: Uint32Array[] = [];
  const grayscale = channels === GRAYSCALE_CHANNELS;

  const probZero = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probTemporal = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probWest = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probNorth = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probNorthWest = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probNorthEast = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const probCacheHit = new Uint16Array(RGBA_CONTEXT_COUNT).fill(PROB_INIT);
  const cacheIndexProbs = new Uint16Array(LRU_TREE_SIZE).fill(PROB_INIT);

  const modelA = new ResidualCoder();
  const modelG = new ResidualCoder();
  const modelR = new ResidualCoder();
  const modelB = new ResidualCoder();

  const lru = new Uint32Array(LRU_CACHE_SIZE);
  let lruLength = 0;
  const tested = new Uint32Array(6);

  for (let celIndex = 0; celIndex < cels.length; celIndex++) {
    const cel = cels[celIndex];
    const plan = plans[celIndex];
    let history = layerHistory.get(cel.layer);
    if (!history) {
      history = [];
      layerHistory.set(cel.layer, history);
    }

    if (plan.mode === CelTemporalMode.ExactDuplicate) {
      const ref = history[plan.refIndex];
      if (!ref || ref.width !== cel.width || ref.height !== cel.height)
        throw new Error("Invalid share data.");
      const copy = ref.pixels.slice();
      results.push(copy);
      pushHistory(history, {
        pixels: copy,
        width: cel.width,
        height: cel.height,
        x: cel.x,
        y: cel.y,
      });
      continue;
    }

    if (plan.mode === CelTemporalMode.TemporalMask) throw new Error("Invalid share data.");
    const ref = plan.mode === CelTemporalMode.JointSlot ? history[plan.refIndex] : null;
    if (plan.mode === CelTemporalMode.JointSlot && !ref) throw new Error("Invalid share data.");

    const { width, height } = cel;
    const pixels = new Uint32Array(width * height);
    let runLength = 0;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const index = row + x;
        const west = x > 0 ? pixels[index - 1] : 0;
        const north = y > 0 ? pixels[index - width] : west;
        const northWest = x > 0 && y > 0 ? pixels[index - width - 1] : north;
        const northEast = x + 1 < width && y > 0 ? pixels[index - width + 1] : north;

        let hasTemporal = false;
        let temporal = 0;
        if (ref) {
          const rx = x + plan.dx;
          const ry = y + plan.dy;
          if (rx >= 0 && rx < ref.width && ry >= 0 && ry < ref.height) {
            hasTemporal = true;
            temporal = ref.pixels[ry * ref.width + rx];
          }
        }

        const ctx = rgbaMatchContext(west, north, northWest, runLength);

        let testedCount = 0;
        let px = 0;
        let matched = false;

        const tryDecodeMatch = (candidate: number, probs: Uint16Array): boolean => {
          for (let k = 0; k < testedCount; k++) {
            if (tested[k] === candidate) return false;
          }
          const hit = decoder.decodeBit(probs[ctx]);
          updateProbability(probs, ctx, hit, BINARY_ADAPT_RATE);
          if (hit) {
            px = candidate;
            return true;
          }
          tested[testedCount++] = candidate;
          return false;
        };

        if (tryDecodeMatch(0, probZero)) matched = true;
        else if (hasTemporal && tryDecodeMatch(temporal, probTemporal)) matched = true;
        else if (tryDecodeMatch(west, probWest)) matched = true;
        else if (tryDecodeMatch(north, probNorth)) matched = true;
        else if (tryDecodeMatch(northWest, probNorthWest)) matched = true;
        else if (tryDecodeMatch(northEast, probNorthEast)) matched = true;

        if (!matched) {
          const cacheHit = decoder.decodeBit(probCacheHit[ctx]);
          updateProbability(probCacheHit, ctx, cacheHit, BINARY_ADAPT_RATE);
          if (cacheHit) {
            let tree = 1;
            let cacheIndex = 0;
            for (let bitIndex = LRU_CACHE_BITS - 1; bitIndex >= 0; bitIndex--) {
              const bit = decoder.decodeBit(cacheIndexProbs[tree]);
              updateProbability(cacheIndexProbs, tree, bit, BINARY_ADAPT_RATE);
              tree = (tree << 1) | bit;
              cacheIndex = (cacheIndex << 1) | bit;
            }
            if (cacheIndex >= lruLength) throw new Error("Invalid share data.");
            px = lru[cacheIndex];
          } else if (grayscale) {
            const wA = (west >>> SHIFT_G) & BYTE_MASK;
            const nA = (north >>> SHIFT_G) & BYTE_MASK;
            const nwA = (northWest >>> SHIFT_G) & BYTE_MASK;
            const alpha =
              (medPredict(wA, nA, nwA) + modelA.decode(decoder, gradientBucket(wA, nA, nwA))) &
              BYTE_MASK;

            const effW = west !== 0 ? west : north !== 0 ? north : northWest;
            const effN = north !== 0 ? north : west !== 0 ? west : northWest;
            const effNW = northWest !== 0 ? northWest : effW;
            const wL = effW & BYTE_MASK;
            const nL = effN & BYTE_MASK;
            const nwL = effNW & BYTE_MASK;
            const luma =
              (medPredict(wL, nL, nwL) + modelG.decode(decoder, gradientBucket(wL, nL, nwL))) &
              BYTE_MASK;
            px = (luma | (alpha << SHIFT_G)) >>> 0;
          } else {
            const wA = (west >>> SHIFT_A) & BYTE_MASK;
            const nA = (north >>> SHIFT_A) & BYTE_MASK;
            const nwA = (northWest >>> SHIFT_A) & BYTE_MASK;
            const a =
              (medPredict(wA, nA, nwA) + modelA.decode(decoder, gradientBucket(wA, nA, nwA))) &
              BYTE_MASK;

            const effW = west !== 0 ? west : north !== 0 ? north : northWest;
            const effN = north !== 0 ? north : west !== 0 ? west : northWest;
            const effNW = northWest !== 0 ? northWest : effW;

            const wG = (effW >>> SHIFT_G) & BYTE_MASK;
            const nG = (effN >>> SHIFT_G) & BYTE_MASK;
            const nwG = (effNW >>> SHIFT_G) & BYTE_MASK;
            const g =
              (medPredict(wG, nG, nwG) + modelG.decode(decoder, gradientBucket(wG, nG, nwG))) &
              BYTE_MASK;

            const wRG = (effW & BYTE_MASK) - wG;
            const nRG = (effN & BYTE_MASK) - nG;
            const nwRG = (effNW & BYTE_MASK) - nwG;
            const r =
              (g +
                medPredict(wRG, nRG, nwRG) +
                modelR.decode(decoder, gradientBucket(wRG, nRG, nwRG))) &
              BYTE_MASK;

            const wBG = ((effW >>> SHIFT_B) & BYTE_MASK) - wG;
            const nBG = ((effN >>> SHIFT_B) & BYTE_MASK) - nG;
            const nwBG = ((effNW >>> SHIFT_B) & BYTE_MASK) - nwG;
            const b =
              (g +
                medPredict(wBG, nBG, nwBG) +
                modelB.decode(decoder, gradientBucket(wBG, nBG, nwBG))) &
              BYTE_MASK;

            px = (r | (g << SHIFT_G) | (b << SHIFT_B) | (a << SHIFT_A)) >>> 0;
          }
        }

        pixels[index] = px;
        lruLength = updateLru(lru, lruLength, px);
        runLength = px === west ? runLength + 1 : 0;
      }
    }

    results.push(pixels);
    pushHistory(history, {
      pixels,
      width: cel.width,
      height: cel.height,
      x: cel.x,
      y: cel.y,
    });
  }

  decoder.verifyEnd();
  return results;
}
