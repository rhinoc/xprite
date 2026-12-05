import type { PhaseWorkerRequest, PhaseWorkerResponse } from "$/adapters/workers/phase-worker";
import {
  announceWorkerLoadFailure,
  WORKER_LOAD_ATTEMPTS,
  WORKER_LOAD_RETRY_DELAY_MS,
  workerLoadError,
} from "$/adapters/workers/worker-load-failure";
import { tUi } from "$/i18n";
import {
  PhaseProcessingFailure,
  PhaseProcessingOperation,
  type PhaseBakeInput,
  type PhaseBakeResult,
  type PhaseEvaluateResult,
  type PhaseProcessingPort,
  type PhaseReadMapsResult,
} from "$/managers/ports/phase-processing";
import {
  ManagedWorkerClient,
  WorkerFailureKind,
  type ManagedWorkerTransport,
} from "@xprite/bedrock/browser/managed-worker";
import type { PhaseEvaluateOptions } from "@xprite/editor-core/image-editing";

const WORKER_LOAD_DIAGNOSTIC = "The environment phase worker script could not be loaded";

export interface BrowserPhaseProcessorOptions {
  workerFactory?: () => ManagedWorkerTransport<PhaseWorkerRequest>;
  retryDelayMs?: number;
}

function createPhaseWorker(): Worker {
  return new Worker(new URL("./phase-worker.ts", import.meta.url), { type: "module" });
}

/** Keeps at most one running preview job and the newest queued job; caches scene G-Buffers in the worker. */
export function createBrowserPhaseProcessor(
  options: BrowserPhaseProcessorOptions = {},
): PhaseProcessingPort {
  let uploadedSceneKey = "";
  let running = false;
  let queued: { start(): void; reject(reason: Error): void } | null = null;

  const resetCache = () => {
    uploadedSceneKey = "";
  };

  const client = new ManagedWorkerClient<PhaseWorkerRequest, PhaseWorkerResponse>({
    workerFactory: options.workerFactory ?? createPhaseWorker,
    lazy: true,
    maxStartupAttempts: WORKER_LOAD_ATTEMPTS,
    retryDelayMs: options.retryDelayMs ?? WORKER_LOAD_RETRY_DELAY_MS,
    closedError: () => new Error(tUi("phase.processing.closed")),
    formatError: (info) =>
      info.kind === WorkerFailureKind.Startup
        ? workerLoadError(WORKER_LOAD_DIAGNOSTIC)
        : new Error(tUi("phase.processing.failed")),
    onWorkerReset: resetCache,
    onStartupFailureExhausted: (error, info) => announceWorkerLoadFailure(error, info),
  });

  const cancelled = () => new DOMException("Phase preview was superseded", "AbortError");

  function enqueue<Result>(run: () => Promise<Result>): Promise<Result> {
    return new Promise<Result>((resolve, reject) => {
      const start = () => {
        running = true;
        void run()
          .then(resolve, reject)
          .finally(() => {
            running = false;
            const next = queued;
            queued = null;
            next?.start();
          });
      };
      if (!running) {
        start();
      } else {
        queued?.reject(cancelled());
        queued = { start, reject };
      }
    });
  }

  function decodeResponse<T extends PhaseWorkerResponse>(response: PhaseWorkerResponse): T {
    if ("error" in response) {
      if (response.error === PhaseProcessingFailure.SceneUnavailable) resetCache();
      throw new Error(
        response.error === PhaseProcessingFailure.SceneUnavailable
          ? tUi("phase.processing.failed")
          : response.error,
      );
    }
    return response as T;
  }

  return {
    bake(input: Omit<PhaseBakeInput, "operation">) {
      return enqueue<PhaseBakeResult>(() =>
        client
          .request<PhaseBakeResult>({
            buildRequest: (id) => {
              const needLayers = uploadedSceneKey !== input.sceneKey;
              uploadedSceneKey = input.sceneKey;
              return {
                request: {
                  id,
                  operation: PhaseProcessingOperation.Bake,
                  sceneKey: input.sceneKey,
                  ...(needLayers ? { layers: input.layers } : {}),
                  options: input.options,
                  evaluate: input.evaluate,
                  includeGpuScene: input.includeGpuScene,
                },
              };
            },
            readResponse: (response) => decodeResponse<PhaseBakeResult & { id: number }>(response),
          })
          .catch((error: unknown) => {
            uploadedSceneKey = "";
            throw error;
          }),
      );
    },

    evaluate(evaluateOptions: PhaseEvaluateOptions) {
      return enqueue<PhaseEvaluateResult>(() =>
        client.request<PhaseEvaluateResult>({
          buildRequest: (id) => ({
            request: {
              id,
              operation: PhaseProcessingOperation.Evaluate,
              options: evaluateOptions,
            },
          }),
          readResponse: (response) =>
            decodeResponse<PhaseEvaluateResult & { id: number }>(response),
        }),
      );
    },

    readMaps() {
      return client.request<PhaseReadMapsResult>({
        buildRequest: (id) => ({
          request: {
            id,
            operation: PhaseProcessingOperation.ReadMaps,
          },
        }),
        readResponse: (response) => decodeResponse<PhaseReadMapsResult & { id: number }>(response),
      });
    },

    dispose() {
      queued?.reject(cancelled());
      queued = null;
      uploadedSceneKey = "";
      client.close();
    },
  };
}
