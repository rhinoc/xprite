import {
  PixelationWorkerOperation,
  type PixelationWorkerRequest,
  type PixelationWorkerResponse,
} from "$/adapters/pixelation/worker-protocol";
import { detectWithAlgorithmAsync, pixelateImageAsync, preloadWasm } from "@xprite/pixelate";

// Prewarm the WASM detector on worker startup; await once before the first DetectGrid.
const wasmReady = preloadWasm().catch(() => {});

interface Scope {
  onmessage: ((event: MessageEvent<PixelationWorkerRequest>) => void) | null;
  postMessage(message: PixelationWorkerResponse, transfer?: Transferable[]): void;
}
const scope = globalThis as unknown as Scope;
scope.onmessage = ({ data }) => {
  void (async () => {
    try {
      if (data.operation === PixelationWorkerOperation.DetectGrid) {
        await wasmReady;
        const grid = await detectWithAlgorithmAsync(data.image, data.algorithm, data.size);
        scope.postMessage({ grid });
        return;
      }
      const pixels = await pixelateImageAsync(data.image, data.options);
      scope.postMessage({ pixels }, [pixels.data.buffer as ArrayBuffer]);
    } catch (reason) {
      scope.postMessage({ error: reason instanceof Error ? reason.message : String(reason) });
    }
  })();
};
