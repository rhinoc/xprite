import { afterEach, describe, expect, it, vi } from "vitest";

import { localizeAsepriteRejection } from "$/adapters/files/aseprite-errors";
import { decodeAsepriteBlob, inflateAsepriteDeflate } from "$/adapters/files/aseprite-files";
import { changeUiLanguage } from "$/i18n";
import {
  AsepriteCodecError,
  AsepriteIssueCode,
  asepriteFromProject,
  encodeAsepriteSync,
} from "@xprite/editor-core/import-export";

const WORKER_BOUNDARY_TEST_BYTES = 64 * 1024;

afterEach(async () => {
  vi.unstubAllGlobals();
  await changeUiLanguage("en");
});
describe("Aseprite rejection hints", () => {
  it.each([
    [AsepriteIssueCode.ResourceLimit, "resource limits"],
    [AsepriteIssueCode.Truncated, "incomplete"],
    [AsepriteIssueCode.UnsupportedCel, "unsupported feature"],
    [AsepriteIssueCode.InvalidChunk, "structure"],
  ])("shows a safe reason for %s", (code, text) => {
    const issues = [
      {
        code,
        message: "/Users/private/secret.aseprite parser bytes=" + "x".repeat(10000),
        fatal: true,
      },
    ];
    const error = new AsepriteCodecError("raw private message", issues);
    expect(localizeAsepriteRejection(error)).toBe(error);
    expect(error.message).toContain(text);
    expect(error.message).not.toMatch(/secret|private|parser|bytes=/);
    expect(error.issues).toBe(issues);
  });
  it("localizes the fixed hint and preserves unexpected non-codec exceptions", async () => {
    await changeUiLanguage("zh-CN");
    const error = new AsepriteCodecError("raw", [
      { code: AsepriteIssueCode.Truncated, message: "private", fatal: true },
    ]);
    localizeAsepriteRejection(error);
    expect(error.message).toContain("不完整");
    const unexpected = new Error("network");
    expect(localizeAsepriteRejection(unexpected)).toBe(unexpected);
  });
});

it("preserves a structured worker preflight reason through the real import boundary", async () => {
  vi.stubGlobal("fetch", undefined);
  vi.stubGlobal(
    "Worker",
    class {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror = null;
      onmessageerror = null;
      terminate() {}
      postMessage() {
        queueMicrotask(() =>
          this.onmessage?.({
            data: {
              ok: false,
              message: "Aseprite preflight rejected this file",
              issues: [
                {
                  code: AsepriteIssueCode.UnsupportedCel,
                  message: "raw private data",
                  fatal: true,
                },
              ],
            },
          }),
        );
      }
    },
  );
  await expect(
    decodeAsepriteBlob(new Blob([new Uint8Array(WORKER_BOUNDARY_TEST_BYTES)]), "private.aseprite"),
  ).rejects.toMatchObject({
    name: "AsepriteCodecError",
    message: expect.stringContaining("unsupported feature"),
    issues: [expect.objectContaining({ code: "unsupported-cel" })],
  });
});

describe("structured AsepriteIssueCode on browser file and inflate limits", () => {
  it("attaches ResourceLimit when the file or canvas exceeds maxProjectBytes", async () => {
    vi.stubGlobal("fetch", undefined);
    vi.stubGlobal("Worker", undefined);

    await expect(
      decodeAsepriteBlob(new Blob([new Uint8Array(256)]), "oversized.aseprite", {
        maxProjectBytes: 128,
      }),
    ).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.ResourceLimit, fatal: true })],
    });

    const image = { width: 2, height: 2, data: new Uint8ClampedArray(16) };
    const encoded = encodeAsepriteSync(
      asepriteFromProject({
        image,
        timeline: {
          activeLayer: 0,
          activeFrame: 0,
          layers: [{ id: "layer", name: "Layer", visible: true, locked: false, opacity: 255 }],
          frames: [
            { duration: 100, cels: [{ pixels: image, x: 0, y: 0, opacity: 255, zIndex: 0 }] },
          ],
        },
      }),
    );
    await expect(
      decodeAsepriteBlob(new Blob([encoded as unknown as BlobPart]), "canvas.aseprite", {
        inflate: () => new Uint8Array(16),
        maxProjectBytes: encoded.byteLength,
      }),
    ).resolves.toBeDefined();

    // Build a valid 64x64 sprite whose file size fits under maxProjectBytes (1024),
    // while its 64*64*4 = 16384-byte canvas exceeds maxCanvasBytes.
    const bigCanvas = { width: 64, height: 64, data: new Uint8ClampedArray(64 * 64 * 4) };
    const smallFile = encodeAsepriteSync(
      asepriteFromProject({
        image: bigCanvas,
        timeline: {
          activeLayer: 0,
          activeFrame: 0,
          layers: [{ id: "layer", name: "Layer", visible: true, locked: false, opacity: 255 }],
          frames: [{ duration: 100, cels: [null] }],
        },
      }),
    );
    await expect(
      decodeAsepriteBlob(new Blob([smallFile as unknown as BlobPart]), "big-canvas.aseprite", {
        inflate: () => new Uint8Array(0),
        maxProjectBytes: smallFile.byteLength + 16,
      }),
    ).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.ResourceLimit, fatal: true })],
    });
  });

  it("attaches ResourceLimit and InvalidData in inflateAsepriteDeflate", async () => {
    await expect(
      inflateAsepriteDeflate(new Uint8Array([1, 2, 3]), 16, { maxInflatedBytes: 8 }),
    ).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.ResourceLimit, fatal: true })],
    });

    await expect(inflateAsepriteDeflate(new Uint8Array([1, 2, 3]), -1)).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.InvalidData, fatal: true })],
    });

    const fakeStream = (chunks: Uint8Array[]) =>
      class {
        readable = new ReadableStream<Uint8Array>({
          start(controller) {
            for (const chunk of chunks) controller.enqueue(chunk);
            controller.close();
          },
        });
        writable = new WritableStream<Uint8Array>();
      } as unknown as new (format: "deflate") => TransformStream<Uint8Array, Uint8Array>;

    await expect(
      inflateAsepriteDeflate(new Uint8Array(8), 4, {
        decompressionStream: fakeStream([new Uint8Array(6)]),
      }),
    ).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.InvalidData, fatal: true })],
    });

    await expect(
      inflateAsepriteDeflate(new Uint8Array(8), 4, {
        decompressionStream: fakeStream([new Uint8Array(2)]),
      }),
    ).rejects.toMatchObject({
      name: "AsepriteCodecError",
      issues: [expect.objectContaining({ code: AsepriteIssueCode.InvalidData, fatal: true })],
    });
  });

  it("preserves non-codec worker error name and stack instead of turning them into empty-issue AsepriteCodecError", async () => {
    vi.stubGlobal("fetch", undefined);
    vi.stubGlobal(
      "Worker",
      class {
        onmessage: ((event: { data: unknown }) => void) | null = null;
        onerror = null;
        onmessageerror = null;
        terminate() {}
        postMessage() {
          queueMicrotask(() =>
            this.onmessage?.({
              data: {
                ok: false,
                name: "Error",
                message: "Invalid zlib checksum",
                stack: "Error: Invalid zlib checksum\n    at inflateZlibExact (worker.js:12:3)",
              },
            }),
          );
        }
      },
    );
    await expect(
      decodeAsepriteBlob(
        new Blob([new Uint8Array(WORKER_BOUNDARY_TEST_BYTES)]),
        "corrupt-zlib.aseprite",
      ),
    ).rejects.toMatchObject({
      name: "Error",
      message: "Invalid zlib checksum",
      stack: expect.stringContaining("inflateZlibExact"),
    });
  });
});
