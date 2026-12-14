import { afterEach, describe, expect, it, vi } from "vitest";

import { BrowserSessionPorts } from "$/adapters/session/browser-session-ports";
import {
  ImportRejectionReason,
  UNSUPPORTED_IMPORT_FILE_ERROR_NAME,
} from "$/managers/ports/diagnostics";
import {
  AsepriteCodecError,
  asepriteFromProject,
  encodeAsepriteSync,
} from "@xprite/editor-core/import-export";

function fixture(): Uint8Array {
  const image = { width: 1, height: 1, data: new Uint8ClampedArray([17, 23, 41, 255]) };
  return encodeAsepriteSync(
    asepriteFromProject({
      image,
      timeline: {
        activeLayer: 0,
        activeFrame: 0,
        layers: [{ id: "layer", name: "Layer", visible: true, locked: false, opacity: 255 }],
        frames: [
          { duration: 100, cels: [{ pixels: image, x: 0, y: 0, opacity: 255, zIndex: 0 }] },
          { duration: 200, cels: [{ pixels: image, x: 0, y: 0, opacity: 255, zIndex: 0 }] },
        ],
      },
    }),
  );
}

describe("Browser file import without picker type filters", () => {
  it("opens complete Aseprite animations despite missing or inaccurate file metadata", async () => {
    const ports = new BrowserSessionPorts();
    try {
      const bytes = fixture();
      for (const [name, type] of [
        ["drawing.aseprite", ""],
        ["drawing", "application/octet-stream"],
        ["drawing.bin", "image/png"],
      ]) {
        const source = ports.registerFile(new File([bytes as BlobPart], name, { type }));
        const project = await ports.decodeProject(source.source);
        expect(project?.timeline.frames.map((frame) => frame.duration)).toEqual([100, 200]);
        expect(project?.timeline.layers[0].name).toBe("Layer");
        ports.releaseSource(source.source);
      }
    } finally {
      ports.dispose();
    }
  });

  it("rejects a renamed text file through the Aseprite codec", async () => {
    const ports = new BrowserSessionPorts();
    try {
      const source = ports.registerFile(new File(["plain text"], "drawing.aseprite"));
      const error = await ports.decodeProject(source.source).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(AsepriteCodecError);
      expect(
        (error as { diagnosticDetails?: { importRejection?: { reason?: string } } })
          .diagnosticDetails?.importRejection?.reason,
      ).toBe(ImportRejectionReason.InvalidAsepriteHeader);
    } finally {
      ports.dispose();
    }
  });

  it("tags non-Aseprite and empty .aseprite files as expected import rejections while leaving valid-magic codec errors untagged", async () => {
    const ports = new BrowserSessionPorts();
    try {
      // 160-byte fake .aseprite file without the 0xA5E0 signature (e.g. renamed JSON/AI output).
      const fakePayload = new Uint8Array(160).fill(0x7b);
      const fakeSource = ports.registerFile(new File([fakePayload], "fake.aseprite"));
      const fakeError = await ports
        .decodeProject(fakeSource.source)
        .catch((caught: unknown) => caught);
      expect(fakeError).toBeInstanceOf(AsepriteCodecError);
      expect((fakeError as Error).message).toContain("Aseprite");
      expect(
        (fakeError as { diagnosticDetails?: { importRejection?: { reason?: string } } })
          .diagnosticDetails?.importRejection?.reason,
      ).toBe(ImportRejectionReason.InvalidAsepriteHeader);
      ports.releaseSource(fakeSource.source);

      // 0-byte empty .aseprite file.
      const emptySource = ports.registerFile(new File([""], "empty.aseprite"));
      const emptyError = await ports
        .decodeProject(emptySource.source)
        .catch((caught: unknown) => caught);
      expect(emptyError).toBeInstanceOf(AsepriteCodecError);
      expect(
        (emptyError as { diagnosticDetails?: { importRejection?: { reason?: string } } })
          .diagnosticDetails?.importRejection?.reason,
      ).toBe(ImportRejectionReason.EmptyFile);
      ports.releaseSource(emptySource.source);

      // Real Aseprite magic (0xA5E0) with corrupted frame payload stays a real codec error.
      const validBytes = fixture();
      const corrupted = new Uint8Array(validBytes);
      corrupted[128 + 4] = 0x00;
      corrupted[128 + 5] = 0x00;
      const corruptSource = ports.registerFile(new File([corrupted], "corrupt.aseprite"));
      const corruptError = await ports
        .decodeProject(corruptSource.source)
        .catch((caught: unknown) => caught);
      expect(corruptError).toBeInstanceOf(AsepriteCodecError);
      expect(
        (corruptError as { diagnosticDetails?: { importRejection?: { reason?: string } } })
          .diagnosticDetails?.importRejection,
      ).toBeUndefined();
      ports.releaseSource(corruptSource.source);
    } finally {
      ports.dispose();
    }
  });

  it("rejects a text file on the image path with a user-facing error", async () => {
    const ports = new BrowserSessionPorts();
    try {
      const source = ports.registerFile(new File(["plain text"], "notes.txt"));
      expect(await ports.decodeProject(source.source)).toBeNull();
      await expect(ports.decode(source.source)).rejects.toThrow(/notes\.txt/);
    } finally {
      ports.dispose();
    }
  });

  afterEach(() => vi.unstubAllGlobals());

  it("classifies unsupported file formats and empty files as UnsupportedImportFileError while keeping user-facing messages", async () => {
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
    const ports = new BrowserSessionPorts();
    try {
      for (const [content, name, type, reason] of [
        [
          '{"version":1}',
          "palette.json",
          "application/json",
          ImportRejectionReason.UnsupportedFormat,
        ],
        ["not-a-valid-image", "clip.mp4", "video/mp4", ImportRejectionReason.UnsupportedFormat],
        ["", "empty.png", "image/png", ImportRejectionReason.EmptyFile],
      ] as const) {
        const source = ports.registerFile(new File([content], name, { type }));
        const error = await ports.decode(source.source).catch((caught: unknown) => caught);
        expect(error).toBeInstanceOf(Error);
        const typed = error as Error & {
          diagnosticDetails?: { importRejection?: { reason?: string } };
        };
        expect(typed.name).toBe(UNSUPPORTED_IMPORT_FILE_ERROR_NAME);
        expect(typed.message).toContain(name);
        expect(typed.diagnosticDetails?.importRejection?.reason).toBe(reason);
        ports.releaseSource(source.source);
      }
    } finally {
      ports.dispose();
    }
  });
});
