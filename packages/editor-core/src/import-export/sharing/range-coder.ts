const RANGE_INIT = 0xffffffff;
const RANGE_TOP = 0x01000000;
const CARRY_BASE = 0x100000000;
const LOW_BYTE_THRESHOLD = 0xff000000;
const LOW_24_MASK = 0x00ffffff;
const BYTE_SHIFT = 24;
const BYTE_MULTIPLIER = 256;
const BYTE_MASK = 0xff;
const FLUSH_BYTES = 5;
const HEADER_BYTES = 5;
const CODE_INIT_BYTES = 4;

const PROB_BITS = 12;
const PROB_SCALE = 1 << PROB_BITS;
export const PROB_INIT = PROB_SCALE >>> 1;

export function updateProbability(
  probabilities: Uint16Array,
  index: number,
  bit: number,
  rate: number,
): void {
  const current = probabilities[index];
  probabilities[index] = bit
    ? current + ((PROB_SCALE - current) >>> rate)
    : current - (current >>> rate);
}

/** Carry-buffered 32-bit range encoder using exact integer arithmetic. */
export class RangeEncoder {
  private low = 0;
  private range = RANGE_INIT;
  private cache = 0;
  private cacheSize = 1;
  private readonly output: number[] = [];

  private shiftLow(): void {
    const carry = Math.floor(this.low / CARRY_BASE);
    const low32 = this.low - carry * CARRY_BASE;
    if (low32 < LOW_BYTE_THRESHOLD || carry !== 0) {
      let byte = this.cache;
      do {
        this.output.push((byte + carry) & BYTE_MASK);
        byte = BYTE_MASK;
      } while (--this.cacheSize > 0);
      this.cache = (low32 >>> BYTE_SHIFT) & BYTE_MASK;
    }
    this.cacheSize++;
    this.low = (low32 & LOW_24_MASK) * BYTE_MULTIPLIER;
  }

  encodeBit(bit: number, probability: number): void {
    const bound = (this.range >>> PROB_BITS) * probability;
    if (bit) {
      this.range = bound;
    } else {
      this.low += bound;
      this.range -= bound;
    }
    while (this.range < RANGE_TOP) {
      this.range = (this.range * BYTE_MULTIPLIER) >>> 0;
      this.shiftLow();
    }
  }

  encodeSymbol(cumulative: number, frequency: number, total: number): void {
    const step = Math.floor(this.range / total);
    this.low += cumulative * step;
    this.range = frequency * step;
    while (this.range < RANGE_TOP) {
      this.range = (this.range * BYTE_MULTIPLIER) >>> 0;
      this.shiftLow();
    }
  }

  finish(): Uint8Array {
    for (let index = 0; index < FLUSH_BYTES; index++) this.shiftLow();
    return new Uint8Array(this.output);
  }
}

/** Matching 32-bit range decoder with strict stream validation. */
export class RangeDecoder {
  private code = 0;
  private range = RANGE_INIT;
  private offset = 0;
  private overRead = false;

  constructor(private readonly data: Uint8Array) {
    if (data.length < HEADER_BYTES || data[0] !== 0) throw new Error("Invalid share data.");
    this.offset = 1;
    for (let index = 0; index < CODE_INIT_BYTES; index++) {
      this.code = (this.code * BYTE_MULTIPLIER + this.nextByte()) >>> 0;
    }
  }

  private nextByte(): number {
    if (this.offset >= this.data.length) {
      this.overRead = true;
      return 0;
    }
    return this.data[this.offset++];
  }

  verifyEnd(): void {
    if (this.overRead || this.offset !== this.data.length || this.code !== 0)
      throw new Error("Invalid share data.");
  }

  decodeBit(probability: number): number {
    const bound = (this.range >>> PROB_BITS) * probability;
    let bit: number;
    if (this.code < bound) {
      bit = 1;
      this.range = bound;
    } else {
      bit = 0;
      this.code = (this.code - bound) >>> 0;
      this.range = (this.range - bound) >>> 0;
    }
    while (this.range < RANGE_TOP) {
      this.range = (this.range * BYTE_MULTIPLIER) >>> 0;
      this.code = (this.code * BYTE_MULTIPLIER + this.nextByte()) >>> 0;
    }
    return bit;
  }

  decodeTarget(total: number): { target: number; step: number } {
    const step = Math.floor(this.range / total);
    if (step <= 0) throw new Error("Invalid share data.");
    const target = Math.floor(this.code / step);
    if (target >= total) throw new Error("Invalid share data.");
    return { target, step };
  }

  consumeSymbol(cumulative: number, frequency: number, step: number): void {
    this.code = (this.code - cumulative * step) >>> 0;
    this.range = (frequency * step) >>> 0;
    while (this.range < RANGE_TOP) {
      this.range = (this.range * BYTE_MULTIPLIER) >>> 0;
      this.code = (this.code * BYTE_MULTIPLIER + this.nextByte()) >>> 0;
    }
  }
}
