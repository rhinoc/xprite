import { describe, expect, it } from "vitest";

import {
  decodeAseprite,
  decodeAsepriteSync,
  preflightAseprite,
  readAsepriteChunkRanges,
  AsepriteCodecError,
} from "$/import-export/aseprite/decode";
import { encodeAseprite, encodeAsepriteSync } from "$/import-export/aseprite/encode";
import { AsepriteCelType, AsepriteIssueCode } from "$/import-export/aseprite/model";
import { asepriteFromProject } from "$/import-export/aseprite/project";

function fixture() {
  const image = { width: 1, height: 1, data: new Uint8ClampedArray([17, 23, 41, 255]) };
  const sprite = asepriteFromProject({
    image,
    timeline: {
      activeLayer: 0,
      activeFrame: 0,
      layers: [{ id: "layer", name: "Layer", visible: true, locked: false, opacity: 255 }],
      frames: [{ duration: 100, cels: [{ pixels: image, x: 0, y: 0, opacity: 255, zIndex: 0 }] }],
    },
  });
  sprite.userData = { text: "Retain authored metadata" };
  sprite.frames.push({
    index: 1,
    duration: 200,
    cels: [{ ...sprite.frames[0].cels[0], type: AsepriteCelType.Linked, linkedFrame: 0 }],
    chunks: [],
  });
  return sprite;
}

describe("Aseprite scan reuse and input ownership", () => {
  it("inspects once before inflating and retains linked cels and authored metadata", async () => {
    const input = await encodeAseprite(fixture(), {
      compress: true,
      // Cels are stored compressed only when that is smaller, so the fake deflate drops a byte
      // and the fake inflate below restores the known pixel.
      deflate: (bytes) => bytes.slice(0, -1),
    });
    const sequence: string[] = [];
    const sprite = await decodeAseprite(input, {
      takeOwnership: true,
      onPreflight(result) {
        sequence.push("inspect");
        expect(result.ok).toBe(true);
        expect(result.header).toMatchObject({ width: 1, height: 1, frames: 2 });
      },
      inflate(bytes, expected) {
        sequence.push("inflate");
        expect(sequence[0]).toBe("inspect");
        expect(expected).toBe(4);
        expect(bytes.byteLength).toBe(3);
        return new Uint8Array([17, 23, 41, 255]);
      },
    });
    expect(sequence).toEqual(["inspect", "inflate"]);
    expect(sprite.frames[0].cels[0].pixels).toEqual(new Uint8Array([17, 23, 41, 255]));
    expect(sprite.frames[1].cels[0].pixels).toBe(sprite.frames[0].cels[0].pixels);
    expect(sprite.userData?.text).toBe("Retain authored metadata");
    input.fill(0);
    expect(sprite.frames[0].cels[0].pixels).toEqual(new Uint8Array([17, 23, 41, 255]));
    const reopened = decodeAsepriteSync(encodeAsepriteSync(sprite));
    expect(reopened.userData).toEqual(sprite.userData);
    expect(reopened.frames[1].cels[0].linkedFrame).toBe(0);
  });

  it("keeps borrowed bytes and inspection diagnostics separate from the validated scan", async () => {
    const bytes = encodeAsepriteSync(fixture());
    const sprite = await decodeAseprite(bytes, {
      onPreflight(result) {
        bytes.fill(0);
        result.header!.width = 500;
        result.issues.length = 0;
      },
    });
    expect(sprite.width).toBe(1);
    expect(sprite.userData?.text).toBe("Retain authored metadata");
    expect(sprite.frames[0].cels[0].pixels).toEqual(new Uint8Array([17, 23, 41, 255]));
  });

  it("cannot clear fatal resource issues through the inspection callback", async () => {
    const bytes = encodeAsepriteSync(fixture());
    let inflated = false;
    await expect(
      decodeAseprite(bytes, {
        limits: { maxDecodedBytes: 3 },
        onPreflight(result) {
          expect(result.ok).toBe(false);
          result.ok = true;
          result.issues.length = 0;
        },
        inflate: () => {
          inflated = true;
          return new Uint8Array(4);
        },
      }),
    ).rejects.toBeInstanceOf(AsepriteCodecError);
    expect(inflated).toBe(false);
  });

  it("uses the same safe inspection contract for synchronous decoding", () => {
    const encoded = encodeAsepriteSync(fixture());
    const padded = new Uint8Array(encoded.length + 8);
    padded.set(encoded, 4);
    const input = padded.subarray(4, encoded.length + 4);
    const sprite = decodeAsepriteSync(input, { onPreflight: () => input.fill(0) });
    expect(sprite.width).toBe(1);
    expect(sprite.frames[0].cels[0].pixels).toEqual(new Uint8Array([17, 23, 41, 255]));
  });

  it("attaches structured AsepriteIssueCode on readAsepriteChunkRanges and cel inflate mismatch", async () => {
    let truncatedError: unknown;
    try {
      readAsepriteChunkRanges(new Uint8Array(16));
    } catch (error) {
      truncatedError = error;
    }
    expect(truncatedError).toBeInstanceOf(AsepriteCodecError);
    expect((truncatedError as AsepriteCodecError).issues).toEqual([
      expect.objectContaining({ code: AsepriteIssueCode.Truncated, fatal: true }),
    ]);

    const encoded = encodeAsepriteSync(fixture());
    const zeroFileSize = new Uint8Array(encoded);
    new DataView(zeroFileSize.buffer).setUint32(0, 0, true);
    let boundaryError: unknown;
    try {
      readAsepriteChunkRanges(zeroFileSize);
    } catch (error) {
      boundaryError = error;
    }
    expect(boundaryError).toBeInstanceOf(AsepriteCodecError);
    expect((boundaryError as AsepriteCodecError).issues).toEqual([
      expect.objectContaining({ code: AsepriteIssueCode.InvalidHeader, fatal: true }),
    ]);

    const compressed = await encodeAseprite(fixture(), {
      compress: true,
      deflate: (bytes) => bytes.slice(0, -1),
    });
    await expect(
      decodeAseprite(compressed, {
        inflate: () => new Uint8Array(2),
      }),
    ).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.InvalidData, fatal: true })],
    });
  });

  it("advances legacy palette packet cursors and rejects cumulative out-of-range packets", () => {
    const buildSingleFrame = (chunks: Array<{ type: number; payload: Uint8Array }>) => {
      const chunksBytes = chunks.reduce((sum, chunk) => sum + 6 + chunk.payload.length, 0);
      const frameSize = 16 + chunksBytes;
      const totalSize = 128 + frameSize;
      const bytes = new Uint8Array(totalSize);
      const view = new DataView(bytes.buffer);
      view.setUint32(0, totalSize, true);
      view.setUint16(4, 0xa5e0, true);
      view.setUint16(6, 1, true);
      view.setUint16(8, 1, true);
      view.setUint16(10, 1, true);
      view.setUint16(12, 32, true);
      view.setUint16(32, 8, true);
      view.setUint32(128, frameSize, true);
      view.setUint16(132, 0xf1fa, true);
      view.setUint16(134, chunks.length, true);
      view.setUint16(136, 100, true);
      let offset = 144;
      for (const chunk of chunks) {
        view.setUint32(offset, 6 + chunk.payload.length, true);
        view.setUint16(offset + 4, chunk.type, true);
        bytes.set(chunk.payload, offset + 6);
        offset += 6 + chunk.payload.length;
      }
      return bytes;
    };

    // Two packets in an 8-entry legacy palette: packet 0 writes indices 1..2,
    // packet 1 skips 2 entries after index 2 and writes index 5.
    const validLegacy = new Uint8Array([
      2,
      0, // 2 packets
      1,
      2, // skip 1, count 2 -> indices 1, 2
      10,
      20,
      30,
      40,
      50,
      60,
      2,
      1, // skip 2 after index 2 -> index 5, count 1
      70,
      80,
      90,
    ]);
    const sprite = decodeAsepriteSync(buildSingleFrame([{ type: 4, payload: validLegacy }]));
    expect(sprite.palette?.entries[1]).toEqual({ red: 10, green: 20, blue: 30, alpha: 255 });
    expect(sprite.palette?.entries[2]).toEqual({ red: 40, green: 50, blue: 60, alpha: 255 });
    expect(sprite.palette?.entries[5]).toEqual({ red: 70, green: 80, blue: 90, alpha: 255 });

    // Packet 0 writes 5 entries (0..4); packet 1 skips 1 -> index 6 and writes 3 (6..8 > 8).
    const overflowLegacy = new Uint8Array([
      2, 0, 0, 5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 1, 3, 16, 17, 18, 19, 20, 21,
      22, 23, 24,
    ]);
    const overflowScan = preflightAseprite(
      buildSingleFrame([{ type: 4, payload: overflowLegacy }]),
    );
    expect(overflowScan.ok).toBe(false);
  });

  it("rejects empty compressed tilemap cels and mismatched cel/layer types during preflight", () => {
    const buildWithLayerAndCel = (layerType: number, celPayload: Uint8Array) => {
      const layerPayload = new Uint8Array(layerType === 2 ? 22 : 18);
      const layerView = new DataView(layerPayload.buffer);
      layerView.setUint16(0, 3, true); // visible | editable
      layerView.setUint16(2, layerType, true);
      layerView.setUint8(12, 255);
      const chunks = [
        { type: 0x2004, payload: layerPayload },
        { type: 0x2005, payload: celPayload },
      ];
      const frameSize = 16 + chunks.reduce((sum, chunk) => sum + 6 + chunk.payload.length, 0);
      const totalSize = 128 + frameSize;
      const bytes = new Uint8Array(totalSize);
      const view = new DataView(bytes.buffer);
      view.setUint32(0, totalSize, true);
      view.setUint16(4, 0xa5e0, true);
      view.setUint16(6, 1, true);
      view.setUint16(8, 4, true);
      view.setUint16(10, 4, true);
      view.setUint16(12, 32, true);
      view.setUint32(128, frameSize, true);
      view.setUint16(132, 0xf1fa, true);
      view.setUint16(134, chunks.length, true);
      view.setUint16(136, 100, true);
      let offset = 144;
      for (const chunk of chunks) {
        view.setUint32(offset, 6 + chunk.payload.length, true);
        view.setUint16(offset + 4, chunk.type, true);
        bytes.set(chunk.payload, offset + 6);
        offset += 6 + chunk.payload.length;
      }
      return bytes;
    };

    // Empty compressed tilemap cel payload (no zlib bytes after tile masks)
    const emptyTilemapCel = new Uint8Array(16 + 4 + 28);
    const tileView = new DataView(emptyTilemapCel.buffer);
    tileView.setUint16(0, 0, true); // layer 0
    tileView.setUint16(7, 3, true); // CEL_COMPRESSED_TILEMAP
    tileView.setUint16(16, 1, true); // width
    tileView.setUint16(18, 1, true); // height
    tileView.setUint16(20, 32, true); // 32-bit tiles
    tileView.setUint32(22, 0x1fffffff, true); // tile id mask
    expect(preflightAseprite(buildWithLayerAndCel(2, emptyTilemapCel)).ok).toBe(false);

    // Tilemap cel placed on an ordinary image layer
    const withData = new Uint8Array(emptyTilemapCel.length + 6);
    withData.set(emptyTilemapCel);
    expect(preflightAseprite(buildWithLayerAndCel(0, withData)).ok).toBe(false);

    // Raw cel placed on a group layer
    const groupCel = new Uint8Array(16 + 4 + 4);
    const groupView = new DataView(groupCel.buffer);
    groupView.setUint16(0, 0, true);
    groupView.setUint16(7, 0, true); // CEL_RAW
    groupView.setUint16(16, 1, true);
    groupView.setUint16(18, 1, true);
    expect(preflightAseprite(buildWithLayerAndCel(1, groupCel)).ok).toBe(false);
  });
});
