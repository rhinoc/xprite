import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { describe, it } from "vitest";

describe("browser-images", () => {
  it("browser-images behavior", async () => {
    // The file workflows use browser globals only at call time. This verifier
    // supplies a small canvas/document shim so their edge cases can be exercised
    // in CI without opening a browser or downloading a file.
    const compiled = await Promise.all(
      ["./images.ts", "../rendering/bitmap-font.ts"].map((relative) =>
        build({
          entryPoints: [fileURLToPath(new URL(relative, import.meta.url))],
          bundle: true,
          platform: "node",
          format: "esm",
          write: false,
        }),
      ),
    );
    const [imageCode, fontCode] = compiled.map((result) => result.outputFiles[0].text);
    const images = await import(
      `data:text/javascript;base64,${Buffer.from(imageCode).toString("base64")}`
    );
    const fonts = await import(
      `data:text/javascript;base64,${Buffer.from(fontCode).toString("base64")}`
    );

    const original = {
      document: globalThis.document,
      Image: globalThis.Image,
      OffscreenCanvas: globalThis.OffscreenCanvas,
      createImageBitmap: globalThis.createImageBitmap,
      showSaveFilePicker: globalThis.showSaveFilePicker,
      URL: globalThis.URL,
      location: globalThis.location,
      fetch: globalThis.fetch,
      DecompressionStream: globalThis.DecompressionStream,
    };

    let canvasContexts = [];
    let canvasBlobs = [];
    let anchors = [];
    let createdUrls = [];
    let revokedUrls = [];

    class FakeContext {
      constructor({ pixels = new Uint8ClampedArray(), failRead = false } = {}) {
        this.pixels = pixels;
        this.failRead = failRead;
        this.lastImageData = null;
        this.imageSmoothingEnabled = true;
      }
      createImageData(width, height) {
        return { width, height, data: new Uint8ClampedArray(width * height * 4) };
      }
      putImageData(imageData) {
        this.lastImageData = imageData;
      }
      getImageData() {
        if (this.failRead) throw new Error("readback blocked");
        return { data: this.pixels };
      }
      drawImage() {}
    }

    class FakeCanvas {
      constructor(width, height, contextOptions = {}) {
        this.width = width;
        this.height = height;
        this.context = new FakeContext(contextOptions);
        canvasContexts.push(this.context);
      }
      getContext() {
        return this.context;
      }
      toBlob(callback) {
        const blob = new Blob([JSON.stringify([...(this.context.lastImageData?.data ?? [])])], {
          type: "image/png",
        });
        canvasBlobs.push(blob);
        callback(blob);
      }
    }

    function setDocument() {
      globalThis.document = {
        createElement(kind) {
          if (kind === "canvas") return new FakeCanvas(0, 0);
          if (kind === "a") {
            const anchor = {
              href: "",
              download: "",
              rel: "",
              clicked: false,
              click() {
                this.clicked = true;
              },
              remove() {},
            };
            anchors.push(anchor);
            return anchor;
          }
          if (kind === "img") {
            const image = { naturalWidth: 2, naturalHeight: 1, onload: null, onerror: null };
            Object.defineProperty(image, "src", {
              set() {
                queueMicrotask(() => image.onload?.());
              },
            });
            return image;
          }
          throw new Error(`unexpected element ${kind}`);
        },
      };
    }

    function setObjectUrls() {
      class TestURL extends original.URL {}
      TestURL.createObjectURL = (value) => {
        const url = `blob:verify-${createdUrls.length}`;
        createdUrls.push({ url, value });
        return url;
      };
      TestURL.revokeObjectURL = (url) => {
        revokedUrls.push(url);
      };
      globalThis.URL = TestURL;
    }

    function resetCounters() {
      canvasContexts = [];
      canvasBlobs = [];
      anchors = [];
      createdUrls = [];
      revokedUrls = [];
    }

    function restoreGlobals() {
      globalThis.document = original.document;
      globalThis.Image = original.Image;
      globalThis.OffscreenCanvas = original.OffscreenCanvas;
      globalThis.createImageBitmap = original.createImageBitmap;
      globalThis.showSaveFilePicker = original.showSaveFilePicker;
      globalThis.URL = original.URL;
      globalThis.location = original.location;
      globalThis.fetch = original.fetch;
      globalThis.DecompressionStream = original.DecompressionStream;
    }

    let checks = 0;
    function check(value, expected) {
      assert.deepEqual(value, expected);
      checks += 1;
    }
    async function rejects(promise, predicate) {
      await assert.rejects(promise, predicate);
      checks += 1;
    }

    try {
      setDocument();
      setObjectUrls();

      // createImageBitmap is preferred, and the resource is closed even when the
      // decoded dimensions are rejected before a canvas is allocated.
      let closeCount = 0;
      globalThis.OffscreenCanvas = FakeCanvas;
      globalThis.createImageBitmap = async () => ({
        width: 20,
        height: 1,
        close() {
          closeCount += 1;
        },
      });
      await rejects(
        images.decodeImage(new Blob(["x"], { type: "image/png" }), { maxDimension: 10 }),
        (error) => error?.name === "ImageDimensionError" && /20 × 1/.test(error.message),
      );
      check(closeCount, 1);

      // A canvas/readback failure still closes the bitmap before the fallback is attempted.
      resetCounters();
      closeCount = 0;
      globalThis.OffscreenCanvas = class extends FakeCanvas {
        constructor(width, height) {
          super(width, height, { failRead: true });
        }
      };
      globalThis.createImageBitmap = async () => ({
        width: 1,
        height: 1,
        close() {
          closeCount += 1;
        },
      });
      await rejects(images.decodeImage(new Blob(["x"])), /Unable to decode image blob/);
      check(closeCount, 1);

      // With createImageBitmap absent, the object URL/Image path still returns RGBA pixels.
      resetCounters();
      globalThis.OffscreenCanvas = FakeCanvas;
      globalThis.createImageBitmap = undefined;
      // FakeCanvas' default readback is empty, so provide the fallback context's pixels.
      globalThis.OffscreenCanvas = class extends FakeCanvas {
        constructor(width, height) {
          super(width, height, { pixels: new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 128]) });
        }
      };
      const decoded = await images.decodeImage(new Blob(["x"], { type: "image/png" }));
      check(
        [decoded.width, decoded.height, [...decoded.data]],
        [2, 1, [1, 2, 3, 255, 4, 5, 6, 128]],
      );
      check(revokedUrls.length, 1);

      // decodeAsset keeps the convenience path same-origin and forwards the
      // response blob to the exact same decoder.
      globalThis.location = { href: "https://app.test/editor", origin: "https://app.test" };
      let fetched = null;
      globalThis.fetch = async (url, init) => {
        fetched = { url, init };
        return {
          ok: true,
          status: 200,
          url: "https://app.test/asset.png",
          async blob() {
            return new Blob(["x"], { type: "image/png" });
          },
        };
      };
      const asset = await images.decodeAsset("/asset.png");
      check([asset.width, asset.height], [2, 1]);
      check(fetched, { url: "/asset.png", init: { credentials: "same-origin" } });
      await rejects(images.decodeAsset("https://evil.test/asset.png"), /same-origin/);
      const inlineAsset = "data:image/png;base64,eA==";
      globalThis.fetch = async (url) => ({
        ok: true,
        status: 200,
        url,
        blob: async () => new Blob(["x"], { type: "image/png" }),
      });
      const inlineDecoded = await images.decodeAsset(inlineAsset);
      check([inlineDecoded.width, inlineDecoded.height], [2, 1]);
      await rejects(images.decodeAsset("data:text/html;base64,eA=="), /same-origin/);
      globalThis.fetch = async () => ({
        ok: true,
        status: 200,
        url: "https://evil.test/asset.png",
        blob: async () => new Blob(["x"], { type: "image/png" }),
      });
      await rejects(images.decodeAsset(inlineAsset), /redirected off origin/);

      // Portable PNG encoding emits exact RGBA bytes without touching browser canvas APIs.
      resetCounters();
      globalThis.OffscreenCanvas = undefined;
      globalThis.createImageBitmap = undefined;
      const sourcePixels = { width: 1, height: 1, data: new Uint8ClampedArray([9, 8, 7, 6]) };
      const encoded = await images.encodePng(sourcePixels);
      check(encoded.type, "image/png");
      check(canvasContexts.length, 0);
      const roundTripped = await images.decodeImage(encoded);
      check(
        [roundTripped.width, roundTripped.height, [...roundTripped.data]],
        [1, 1, [9, 8, 7, 6]],
      );

      // Safari < 16.4 lacks DecompressionStream; decodeImage still decodes PNGs via fflate.
      globalThis.DecompressionStream = undefined;
      const safariDecoded = await images.decodeImage(encoded);
      check(
        [safariDecoded.width, safariDecoded.height, [...safariDecoded.data]],
        [1, 1, [9, 8, 7, 6]],
      );
      globalThis.DecompressionStream = original.DecompressionStream;

      // Wide PNGs (> 16,384 px wide, <= 32,768 px, <= 64M px) round-trip through
      // encodePng, savePng, and decodeImage via the portable PNG codec.
      resetCounters();
      const wideWidth = 20_480;
      const wideHeight = 2;
      const wideData = new Uint8ClampedArray(wideWidth * wideHeight * 4);
      wideData.set([12, 34, 56, 255], 0);
      wideData.set([210, 180, 150, 200], (wideWidth * wideHeight - 1) * 4);
      const widePixels = { width: wideWidth, height: wideHeight, data: wideData };
      const wideBlob = await images.encodePng(widePixels);
      check(wideBlob.type, "image/png");
      check(canvasContexts.length, 0);
      const wideDecoded = await images.decodeImage(wideBlob);
      check([wideDecoded.width, wideDecoded.height], [wideWidth, wideHeight]);
      check(Array.from(wideDecoded.data.subarray(0, 4)), [12, 34, 56, 255]);
      check(Array.from(wideDecoded.data.subarray(-4)), [210, 180, 150, 200]);
      // Explicit caller limits still override the wide PNG default.
      await rejects(
        images.decodeImage(wideBlob, { maxDimension: 16_384 }),
        (error) => error?.name === "ImageDimensionError" && /20480 × 2/.test(error.message),
      );
      // PNGs exceeding editor pixel budget (64M px) fail fast on the IHDR header.
      const hugePngHeader = new Uint8Array(33);
      hugePngHeader.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82], 0);
      const hugeView = new DataView(hugePngHeader.buffer);
      hugeView.setUint32(16, 20_480);
      hugeView.setUint32(20, 4_000);
      await rejects(
        images.decodeImage(new Blob([hugePngHeader], { type: "image/png" })),
        (error) => error?.name === "ImageDimensionError" && /20480 × 4000/.test(error.message),
      );
      // savePng also accepts wide portable PNGs without tripping the 16,384 canvas limit.
      globalThis.showSaveFilePicker = undefined;
      const wideSaved = await images.savePng(widePixels, "wide-sheet", { mode: "download" });
      check(wideSaved, { method: "download", name: "wide-sheet.png" });
      await new Promise((resolve) => setTimeout(resolve, 0));

      // Non-PNG canvas decodes retain the 16,384 browser 2D canvas dimension limit.
      resetCounters();
      let wideBitmapClosed = 0;
      globalThis.OffscreenCanvas = FakeCanvas;
      globalThis.createImageBitmap = async () => ({
        width: 20_480,
        height: 2,
        close() {
          wideBitmapClosed += 1;
        },
      });
      await rejects(
        images.decodeImage(new Blob(["not-a-png"], { type: "image/webp" })),
        (error) => error?.name === "ImageDimensionError" && /20480 × 2/.test(error.message),
      );
      check(wideBitmapClosed, 1);
      globalThis.OffscreenCanvas = undefined;
      globalThis.createImageBitmap = undefined;

      // Picker is called before its promise yields, preserving a save-button gesture.
      resetCounters();
      let pickerCalled = false;
      let pickerResolved = false;
      let writeCount = 0;
      globalThis.showSaveFilePicker = () => {
        pickerCalled = true;
        return new Promise((resolve) => {
          queueMicrotask(() => {
            pickerResolved = true;
            resolve({
              name: "picked.png",
              async createWritable() {
                return {
                  async write(blob) {
                    assert.equal(blob.type, "image/png");
                    writeCount += 1;
                  },
                  async close() {},
                };
              },
            });
          });
        });
      };
      const pickerPromise = images.savePng(sourcePixels, "sprite");
      // savePng invokes the picker synchronously before its first await.
      check(pickerCalled, true);
      const pickerResult = await pickerPromise;
      check(pickerCalled, true);
      check(pickerResolved, true);
      check(writeCount, 1);
      check(pickerResult, { method: "picker", name: "picked.png" });
      check(anchors.length, 0);

      // A selected file that cannot be written falls back to the encoded PNG copy.
      resetCounters();
      globalThis.showSaveFilePicker = async () => ({
        name: "broken.png",
        async createWritable() {
          return {
            async write() {
              throw new Error("disk full");
            },
            async close() {},
          };
        },
      });
      check(await images.savePng(sourcePixels, "broken"), {
        method: "download",
        name: "broken.png",
        downloadFallback: true,
      });
      check(anchors.length, 1);
      check(anchors[0].clicked, true);
      check(createdUrls[0].value.type, "image/png");
      check([...(await images.decodeImage(createdUrls[0].value)).data], [9, 8, 7, 6]);

      for (const stage of ["create", "close"]) {
        resetCounters();
        let aborted = 0;
        const handle = {
          name: "retained.png",
          requestPermission: async () => "granted",
          async createWritable() {
            if (stage === "create") throw new DOMException("refused", "NotAllowedError");
            return {
              async write() {},
              async close() {
                throw new DOMException("commit failed", "AbortError");
              },
              async abort() {
                aborted++;
              },
            };
          },
        };
        let bound = false;
        const result = await images.savePng(sourcePixels, "original", {
          fileHandle: handle,
          onFileHandleSaved: () => {
            bound = true;
          },
        });
        check(result, { method: "download", name: "retained.png", downloadFallback: true });
        check(anchors.length, 1);
        check(createdUrls[0].value.type, "image/png");
        check([...(await images.decodeImage(createdUrls[0].value)).data], [9, 8, 7, 6]);
        check(bound, false);
        check(aborted, stage === "close" ? 1 : 0);
      }

      // AbortError is preserved verbatim and never switches to a download.
      resetCounters();
      const abort = new DOMException("cancelled", "AbortError");
      globalThis.showSaveFilePicker = () => Promise.reject(abort);
      await rejects(images.savePng(sourcePixels, "cancel"), (error) => error === abort);
      check(anchors.length, 0);
      check(createdUrls.length, 0);

      // A second save while a native picker is open is cancelled, not downloaded.
      resetCounters();
      let savePickerCalls = 0;
      let finishFirst;
      globalThis.showSaveFilePicker = () => {
        savePickerCalls += 1;
        return new Promise((resolve, reject) => {
          finishFirst = { resolve, reject };
        });
      };
      const firstSave = images.savePng(sourcePixels, "first");
      await rejects(images.savePng(sourcePixels, "second"), (error) => error.name === "AbortError");
      check(savePickerCalls, 1);
      check(anchors.length, 0);
      check(createdUrls.length, 0);
      finishFirst.reject(abort);
      await rejects(firstSave, (error) => error === abort);
      check(anchors.length, 0);
      check(createdUrls.length, 0);

      // A saved PNG handle whose write permission is not granted never writes or downloads:
      // a dismissed dialog cancels like a closed picker, a refusal says so.
      for (const [permission, name] of [
        ["prompt", "AbortError"],
        ["denied", "FileWritePermissionError"],
      ]) {
        resetCounters();
        let handleWrites = 0;
        const fileHandle = {
          name: "kept.png",
          requestPermission: async () => permission,
          async createWritable() {
            handleWrites += 1;
            return { async write() {}, async close() {} };
          },
        };
        await rejects(
          images.savePng(sourcePixels, "kept", { fileHandle }),
          (error) => error.name === name,
        );
        check(handleWrites, 0);
        check(anchors.length, 0);
      }

      // Explicit download mode bypasses an available picker and reuses PNG encoding.
      await new Promise((resolve) => setTimeout(resolve, 0));
      resetCounters();
      let forcedPickerCalled = false;
      globalThis.showSaveFilePicker = () => {
        forcedPickerCalled = true;
        throw new Error("download mode must not open a picker");
      };
      const forcedDownload = await images.savePng(sourcePixels, "forced", { mode: "download" });
      check(forcedDownload, { method: "download", name: "forced.png" });
      check(forcedPickerCalled, false);
      check(anchors[0].clicked, true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      check(revokedUrls, ["blob:verify-0"]);

      // No picker means a click download; URL revocation is deferred through the
      // download dispatch, then happens on the next task.
      resetCounters();
      globalThis.showSaveFilePicker = undefined;
      const downloadResult = await images.savePng(sourcePixels, "download");
      check(downloadResult, { method: "download", name: "download.png" });
      check(anchors[0].clicked, true);
      check(revokedUrls.length, 0);
      await new Promise((resolve) => setTimeout(resolve, 0));
      check(revokedUrls, ["blob:verify-0"]);

      // Atlas extraction preserves alpha and converts JSON code-point keys to text keys.
      const font = fonts.bitmapFontFromAtlas(
        { width: 2, height: 1, data: new Uint8ClampedArray([255, 255, 255, 128, 0, 0, 0, 0]) },
        { 65: [0, 0, 2, 1] },
      );
      check(font.height, 1);
      check(font.glyphs.A.advance, 2);
      check([...font.glyphs.A.alpha], [128, 0]);
    } finally {
      restoreGlobals();
    }

    console.log(
      `${checks} browser image workflow checks passed: bitmap cleanup, dimension guards, Image fallback, PNG bytes, picker activation/cancellation, forced download mode, deferred download cleanup and glyph alpha conversion.`,
    );
  }, 60_000);
});
