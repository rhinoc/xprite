import assert from "node:assert/strict";

import { describe, it } from "vitest";

import { RasterEditor } from "$/editor/RasterEditor";
import { encodeAsepriteSync } from "$/import-export/aseprite/encode";
import {
  AsepriteCelType,
  AsepriteLayerType,
  type AsepriteSprite,
} from "$/import-export/aseprite/model";
import { asepriteFromProject, projectFromDocument } from "$/import-export/aseprite/project";
import {
  isPrecompressedShareCandidate,
  sharedAsepriteCandidates,
  restoreSharedAseprite,
} from "$/import-export/sharing/aseprite-packing";

const WIDTH = 17;
const HEIGHT = 19;

function fixture(colors: number, cleanTransparent = false): Uint8Array {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let index = 0; index < WIDTH * HEIGHT; index++) {
    const color = index % colors;
    const opaque = color % 3 !== 0;
    if (!opaque && cleanTransparent) {
      data.set([0, 0, 0, 0], index * 4);
    } else {
      data.set([color & 255, color >>> 8, (color * 17) & 255, opaque ? 255 : 0], index * 4);
    }
  }
  const editor = new RasterEditor({ width: WIDTH, height: HEIGHT, data });
  const sprite = asepriteFromProject(projectFromDocument(editor.getSnapshot().document!));
  const frame = sprite.frames[0];
  sprite.frames = [
    frame,
    {
      ...frame,
      index: 1,
      duration: 125,
      cels: frame.cels.map((cel) => ({
        ...cel,
        x: 2,
        y: -1,
        pixels:
          colors === 1
            ? cel.pixels?.slice()
            : cel.pixels?.map((byte, index, pixels) => pixels[(index + 4) % pixels.length]),
      })),
    },
    {
      ...frame,
      index: 2,
      duration: 125,
      cels: frame.cels.map((cel) => ({
        ...cel,
        pixels: cel.pixels?.slice(),
      })),
    },
  ];
  return encodeAsepriteSync(sprite);
}

function lowDepthFixture(depth: 8 | 16): Uint8Array {
  const channels = depth / 8;
  const pixelCount = WIDTH * HEIGHT;
  const first = new Uint8Array(pixelCount * channels);
  const second = new Uint8Array(pixelCount * channels);
  for (let index = 0; index < pixelCount; index++) {
    if (channels === 1) {
      first[index] = (index % 7) * 3;
      second[index] = index < 20 ? 11 : first[index];
    } else {
      first[index * 2] = (index * 7) & 255;
      first[index * 2 + 1] = index % 5 === 0 ? 0 : 255;
      second[index * 2] = index < 25 ? (index * 13) & 255 : first[index * 2];
      second[index * 2 + 1] = first[index * 2 + 1];
    }
  }
  const sprite: AsepriteSprite = {
    width: WIDTH,
    height: HEIGHT,
    depth,
    flags: 1,
    header: {
      speed: 100,
      next: 0,
      frit: 0,
      transparentIndex: 0,
      ignore: [0, 0, 0],
      ncolors: depth === 8 ? 32 : 0,
      pixelWidth: 1,
      pixelHeight: 1,
      gridX: 0,
      gridY: 0,
      gridWidth: 16,
      gridHeight: 16,
    },
    palette:
      depth === 8
        ? {
            entries: Array.from({ length: 32 }, (_, index) => ({
              red: (index * 8) & 255,
              green: (index * 16) & 255,
              blue: (index * 24) & 255,
              alpha: 255,
            })),
          }
        : undefined,
    layers: [
      {
        index: 0,
        name: "Layer 1",
        type: AsepriteLayerType.Image,
        flags: 1,
        visible: true,
        editable: true,
        lockMovement: false,
        background: false,
        preferLinkedCels: false,
        collapsed: false,
        reference: false,
        childLevel: 0,
        defaultWidth: 0,
        defaultHeight: 0,
        blendMode: 0,
        opacity: 255,
      },
    ],
    frames: [
      {
        index: 0,
        duration: 100,
        cels: [
          {
            layerIndex: 0,
            x: 0,
            y: 0,
            opacity: 255,
            type: AsepriteCelType.Raw,
            zIndex: 0,
            width: WIDTH,
            height: HEIGHT,
            asepritePixels: first,
          },
        ],
      },
      {
        index: 1,
        duration: 100,
        cels: [
          {
            layerIndex: 0,
            x: 1,
            y: 0,
            opacity: 255,
            type: AsepriteCelType.Raw,
            zIndex: 0,
            width: WIDTH,
            height: HEIGHT,
            asepritePixels: second,
          },
        ],
      },
      {
        index: 2,
        duration: 100,
        cels: [
          {
            layerIndex: 0,
            x: 0,
            y: 0,
            opacity: 255,
            type: AsepriteCelType.Raw,
            zIndex: 0,
            width: WIDTH,
            height: HEIGHT,
            asepritePixels: first.slice(),
          },
        ],
      },
    ],
    tags: [],
    chunks: [],
  };
  return encodeAsepriteSync(sprite);
}

describe("reversible share packing", () => {
  it.each([1, 2, 3, 8, 16, 17, 64, 128, 256, 257, 512])(
    "preserves every ASE byte, hidden RGB and animation with %i colors",
    (colors) => {
      const original = fixture(colors);
      let sawPrecompressed = false;
      for (const packed of sharedAsepriteCandidates(original, "中文🎨.aseprite")) {
        if (isPrecompressedShareCandidate(packed)) sawPrecompressed = true;
        const restored = restoreSharedAseprite(packed, original.length);
        assert.equal(restored.name, "中文🎨.aseprite");
        assert.deepEqual(restored.bytes, original);
      }
      assert.equal(sawPrecompressed, true);
    },
  );

  it("preserves clean-transparent high-color sprites across alpha-skip and context modes", () => {
    const original = fixture(300, true);
    for (const packed of sharedAsepriteCandidates(original, "clean.aseprite")) {
      const restored = restoreSharedAseprite(packed, original.length);
      assert.equal(restored.name, "clean.aseprite");
      assert.deepEqual(restored.bytes, original);
    }
  });

  it.each([8, 16] as const)(
    "preserves native %i-bit ASE sprites with shifted and duplicate cels",
    (depth) => {
      const original = lowDepthFixture(depth);
      let sawPrecompressed = false;
      for (const packed of sharedAsepriteCandidates(original, `depth-${depth}.aseprite`)) {
        if (isPrecompressedShareCandidate(packed)) sawPrecompressed = true;
        const restored = restoreSharedAseprite(packed, original.length);
        assert.equal(restored.name, `depth-${depth}.aseprite`);
        assert.deepEqual(restored.bytes, original);
      }
      assert.equal(sawPrecompressed, true);
    },
  );

  it("rejects truncated, altered, trailing and oversized payloads", () => {
    for (const original of [fixture(16), fixture(300, true), lowDepthFixture(8)]) {
      for (const packed of sharedAsepriteCandidates(original, "sprite.aseprite")) {
        assert.throws(() =>
          restoreSharedAseprite(packed.subarray(0, packed.length - 1), original.length),
        );
        const changed = packed.slice();
        changed[changed.length - 1] ^= 1;
        assert.throws(() => restoreSharedAseprite(changed, original.length));
        assert.throws(() => restoreSharedAseprite(new Uint8Array([...packed, 0]), original.length));
        assert.throws(() => restoreSharedAseprite(packed, original.length - 1));
      }
    }
  });
});
