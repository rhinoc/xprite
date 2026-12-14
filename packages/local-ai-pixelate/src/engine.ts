import { fetchModelBytesWithCache } from "$/model-cache";
import {
  clampAiLongSide,
  oklabModelToPixelBuffer,
  preprocessSourceBuffer,
  randnFloat32,
  type PreprocessedInput,
} from "$/oklab";
import {
  AI_PIXELATE_DEFAULT_SEED,
  AI_PIXELATE_MODEL_VERSION,
  AI_PIXELATE_STEPS,
  AiModelVariant,
  AiOutlineMode,
  AiPixelateStage,
  DEFAULT_PROD_MODEL_BASE_URL,
  LOCAL_DEV_MODEL_ENDPOINT,
  type AiPixelateProgress,
  type AiPixelateResult,
  type LocalAiPixelator,
  type LocalAiPixelatorConfig,
  type WebGpuSupport,
} from "$/types";

type OrtModule = typeof import("onnxruntime-web/webgpu");
type OrtSession = import("onnxruntime-web/webgpu").InferenceSession;
type OrtTensor = import("onnxruntime-web/webgpu").Tensor;

const EXPECTED_COND_BYTES = 28_881_776;
const EXPECTED_UNET_BYTES = 24_086_139;
const EXPECTED_REFINE_BYTES = 196_476;
const MIN_REFINE_VALID_BYTES = 50_000;
const EXPECTED_TOTAL_BYTES = EXPECTED_COND_BYTES + EXPECTED_UNET_BYTES + EXPECTED_REFINE_BYTES;

interface LoadedSessions {
  ort: OrtModule;
  variant: AiModelVariant;
  cond: OrtSession;
  unet: OrtSession;
  refine: OrtSession;
}

interface CachedCondEntry {
  sourceData: Uint8ClampedArray;
  sourceWidth: number;
  sourceHeight: number;
  fingerprint: number;
  targetLong: number;
  transparent: "auto" | "rgba" | "rgb";
  pre: PreprocessedInput;
  condOut: Record<string, OrtTensor>;
}

function sampleBufferFingerprint(data: Uint8ClampedArray): number {
  const len = data.length;
  if (len === 0) return 0;
  let hash = len >>> 0;
  const stride = Math.max(1, Math.floor(len / 16));
  for (let i = 0; i < len; i += stride) {
    hash = Math.imul(hash ^ (data[i] ?? 0), 2654435761) >>> 0;
  }
  hash = Math.imul(hash ^ (data[len - 1] ?? 0), 2654435761) >>> 0;
  return hash;
}

interface WebGpuNavigatorLike {
  gpu?: {
    requestAdapter(): Promise<{ features: ReadonlySet<string> } | null>;
  };
}

export async function detectWebGpuSupport(): Promise<WebGpuSupport> {
  if (typeof navigator === "undefined") {
    return { supported: false, shaderF16: false, reason: "Browser environment required" };
  }
  const gpu = (navigator as unknown as WebGpuNavigatorLike).gpu;
  if (!gpu) {
    return {
      supported: false,
      shaderF16: false,
      reason: "WebGPU is not available in this browser",
    };
  }
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, shaderF16: false, reason: "No compatible WebGPU adapter found" };
    }
    return { supported: true, shaderF16: adapter.features.has("shader-f16") };
  } catch (reason) {
    return {
      supported: false,
      shaderF16: false,
      reason: reason instanceof Error ? reason.message : String(reason),
    };
  }
}

function defaultModelBaseUrl(): string {
  const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env;
  const configured =
    typeof env?.VITE_AI_PIXELATE_MODEL_BASE_URL === "string"
      ? env.VITE_AI_PIXELATE_MODEL_BASE_URL
      : undefined;
  if (configured?.trim()) return configured.trim().replace(/\/+$/, "");
  return env?.DEV ? LOCAL_DEV_MODEL_ENDPOINT : DEFAULT_PROD_MODEL_BASE_URL;
}

async function loadOrtWebGpu(): Promise<OrtModule> {
  const [ort, wasmAsset] = await Promise.all([
    import("onnxruntime-web/webgpu"),
    import("onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url"),
  ]);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: wasmAsset.default };
  return ort;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("AI pixelation cancelled", "AbortError");
  }
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted)
    return Promise.reject(new DOMException("AI pixelation cancelled", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("AI pixelation cancelled", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function disposeTensor(tensor: { dispose?: () => void } | undefined): void {
  try {
    tensor?.dispose?.();
  } catch {
    // Ignore double-dispose or runtime shutdown cleanup errors.
  }
}

export function createLocalAiPixelator(config: LocalAiPixelatorConfig = {}): LocalAiPixelator {
  const modelVersion = config.modelVersion ?? AI_PIXELATE_MODEL_VERSION;
  const baseUrl = (config.modelBaseUrl ?? defaultModelBaseUrl()).replace(/\/+$/, "");

  let supportPromise: Promise<WebGpuSupport> | null = null;
  let sessions: LoadedSessions | null = null;
  let cachedCond: CachedCondEntry | null = null;
  let loadPromise: Promise<LoadedSessions> | null = null;
  let lastLoadProgress: AiPixelateProgress | null = null;
  const loadListeners = new Set<(progress: AiPixelateProgress) => void>();
  const disposeController = new AbortController();
  let queue: Promise<unknown> = Promise.resolve();
  let disposed = false;

  const clearCondCache = () => {
    const entry = cachedCond;
    cachedCond = null;
    if (entry) {
      for (const tensor of Object.values(entry.condOut)) {
        disposeTensor(tensor);
      }
    }
  };

  const checkSupport = (): Promise<WebGpuSupport> => {
    if (!supportPromise) supportPromise = detectWebGpuSupport();
    return supportPromise;
  };

  const emitLoadProgress = (progress: AiPixelateProgress) => {
    lastLoadProgress = progress;
    for (const listener of loadListeners) listener(progress);
  };

  async function ensureSessions(
    onProgress?: (progress: AiPixelateProgress) => void,
    signal?: AbortSignal,
  ): Promise<LoadedSessions> {
    if (disposed) throw new Error("Local AI pixelator has been disposed.");
    if (sessions) return sessions;

    if (onProgress) {
      loadListeners.add(onProgress);
      if (lastLoadProgress) onProgress(lastLoadProgress);
    }

    if (!loadPromise) {
      const loadSignal = disposeController.signal;
      const runLoad = async (): Promise<LoadedSessions> => {
        emitLoadProgress({
          stage: AiPixelateStage.Checking,
          loadedBytes: 0,
          totalBytes: EXPECTED_TOTAL_BYTES,
        });
        const support = await checkSupport();
        throwIfAborted(loadSignal);
        if (!support.supported) {
          emitLoadProgress({
            stage: AiPixelateStage.Unsupported,
            loadedBytes: 0,
            totalBytes: EXPECTED_TOTAL_BYTES,
          });
          throw new Error(support.reason ?? "WebGPU is required for local AI pixelation.");
        }

        const variant = support.shaderF16 ? AiModelVariant.Q8F16 : AiModelVariant.Q8;
        const condUrl = `${baseUrl}/${modelVersion}/cond_encoder_${variant}.onnx`;
        const unetUrl = `${baseUrl}/${modelVersion}/flow_unet_${variant}.onnx`;
        const refineUrl = `${baseUrl}/${modelVersion}/refine_head_fp32.onnx`;

        let condLoaded = 0;
        let condTotal = EXPECTED_COND_BYTES;
        let unetLoaded = 0;
        let unetTotal = EXPECTED_UNET_BYTES;
        let refineLoaded = 0;
        let refineTotal = EXPECTED_REFINE_BYTES;
        const emitDownload = () => {
          emitLoadProgress({
            stage: AiPixelateStage.Downloading,
            loadedBytes: condLoaded + unetLoaded + refineLoaded,
            totalBytes: condTotal + unetTotal + refineTotal,
            variant,
          });
        };
        emitDownload();

        const [ort, condBytes, unetBytes, refineBytes] = await Promise.all([
          loadOrtWebGpu(),
          fetchModelBytesWithCache({
            url: condUrl,
            modelVersion,
            expectedBytes: EXPECTED_COND_BYTES,
            signal: loadSignal,
            onBytes: (loaded, total) => {
              condLoaded = loaded;
              condTotal = total;
              emitDownload();
            },
          }),
          fetchModelBytesWithCache({
            url: unetUrl,
            modelVersion,
            expectedBytes: EXPECTED_UNET_BYTES,
            signal: loadSignal,
            onBytes: (loaded, total) => {
              unetLoaded = loaded;
              unetTotal = total;
              emitDownload();
            },
          }),
          fetchModelBytesWithCache({
            url: refineUrl,
            modelVersion,
            expectedBytes: EXPECTED_REFINE_BYTES,
            minValidBytes: MIN_REFINE_VALID_BYTES,
            signal: loadSignal,
            onBytes: (loaded, total) => {
              refineLoaded = loaded;
              refineTotal = total;
              emitDownload();
            },
          }),
        ]);

        throwIfAborted(loadSignal);
        const totalLoaded = condBytes.byteLength + unetBytes.byteLength + refineBytes.byteLength;
        emitLoadProgress({
          stage: AiPixelateStage.Initializing,
          loadedBytes: totalLoaded,
          totalBytes: totalLoaded,
          variant,
        });

        // Keep multi-scale cond features (c64..c8) and last-step u0 resident in WebGPU buffers
        // to eliminate GPU->CPU->GPU roundtrips across the 4 ODE steps and refine_head.
        const condSessionOptions = {
          executionProviders: ["webgpu"],
          graphOptimizationLevel: "all" as const,
          preferredOutputLocation: "gpu-buffer" as const,
        };
        const unetSessionOptions = {
          executionProviders: ["webgpu"],
          graphOptimizationLevel: "all" as const,
          preferredOutputLocation: {
            v: "cpu" as const,
            u0: "gpu-buffer" as const,
          },
        };
        const refineSessionOptions = {
          executionProviders: ["webgpu"],
          graphOptimizationLevel: "all" as const,
        };
        const cond = await ort.InferenceSession.create(condBytes, condSessionOptions);
        if (disposed || loadSignal.aborted) {
          await cond.release().catch(() => undefined);
          throw new Error("Local AI pixelator has been disposed.");
        }
        let unet: OrtSession;
        try {
          unet = await ort.InferenceSession.create(unetBytes, unetSessionOptions);
        } catch (error) {
          await cond.release().catch(() => undefined);
          throw error;
        }
        let refine: OrtSession;
        try {
          refine = await ort.InferenceSession.create(refineBytes, refineSessionOptions);
        } catch (error) {
          await Promise.allSettled([cond.release(), unet.release()]);
          throw error;
        }
        if (disposed || loadSignal.aborted) {
          await Promise.allSettled([cond.release(), unet.release(), refine.release()]);
          throw new Error("Local AI pixelator has been disposed.");
        }
        sessions = { ort, variant, cond, unet, refine };
        lastLoadProgress = null;
        return sessions;
      };

      loadPromise = runLoad().catch((error) => {
        loadPromise = null;
        lastLoadProgress = null;
        throw error;
      });
    }

    try {
      return await raceWithAbort(loadPromise, signal);
    } finally {
      if (onProgress) loadListeners.delete(onProgress);
    }
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  return {
    checkSupport,
    redraw(source, options = {}, callbacks = {}) {
      const { onProgress, signal } = callbacks;
      return enqueue(async (): Promise<AiPixelateResult> => {
        throwIfAborted(signal);
        const loaded = await ensureSessions(onProgress, signal);
        throwIfAborted(signal);

        const outlineMode = options.outlineMode ?? AiOutlineMode.Standard;
        const seed = options.seed ?? AI_PIXELATE_DEFAULT_SEED;
        const t0 = performance.now();

        onProgress?.({
          stage: AiPixelateStage.Running,
          loadedBytes: EXPECTED_TOTAL_BYTES,
          totalBytes: EXPECTED_TOTAL_BYTES,
          variant: loaded.variant,
          step: 0,
          totalSteps: AI_PIXELATE_STEPS,
        });

        const { ort } = loaded;
        const targetLong = clampAiLongSide(options.targetLong);
        const transparent = options.transparent ?? "auto";
        const fingerprint = sampleBufferFingerprint(source.data);

        let entry = cachedCond;
        const cacheHit =
          entry !== null &&
          entry.sourceData === source.data &&
          entry.sourceWidth === source.width &&
          entry.sourceHeight === source.height &&
          entry.fingerprint === fingerprint &&
          entry.targetLong === targetLong &&
          entry.transparent === transparent;

        if (!cacheHit) {
          clearCondCache();
          const pre = preprocessSourceBuffer(source, targetLong, transparent);
          const xRgbTensor = new ort.Tensor("float32", pre.xRgb, [1, 3, pre.h4, pre.w4]);
          const xATensor = new ort.Tensor("float32", pre.xA, [1, 1, pre.h4, pre.w4]);
          let condOut: Record<string, OrtTensor> | null = null;
          try {
            condOut = await loaded.cond.run({ x_rgb: xRgbTensor, x_a: xATensor });
          } finally {
            disposeTensor(xRgbTensor);
            disposeTensor(xATensor);
          }
          entry = {
            sourceData: source.data,
            sourceWidth: source.width,
            sourceHeight: source.height,
            fingerprint,
            targetLong,
            transparent,
            pre,
            condOut,
          };
          cachedCond = entry;
          throwIfAborted(signal);
        }

        const { pre, condOut } = entry!;
        const longSide = Math.max(12, Math.min(160, Math.max(pre.gw, pre.gh)));
        const scaleScalar = Math.log2(64.0 / longSide) * 0.5;
        const condVec = new Float32Array(5);
        condVec[Math.max(0, Math.min(2, outlineMode - 1))] = 1.0;
        condVec[3] = pre.isTrans ? 1.0 : 0.0;
        condVec[4] = scaleScalar;
        const condTensor = new ort.Tensor("float32", condVec, [1, 5]);
        let u0Last: OrtTensor | null = null;

        try {
          const tensorLen = 4 * pre.ph * pre.pw;
          let y = randnFloat32(tensorLen, seed);
          let sc = new Float32Array(tensorLen);

          const ts: number[] = [];
          for (let i = 0; i <= AI_PIXELATE_STEPS; i++) {
            ts.push(Math.sin((i / AI_PIXELATE_STEPS) * Math.PI * 0.5));
          }

          for (let step = 0; step < AI_PIXELATE_STEPS; step++) {
            throwIfAborted(signal);
            const tc = ts[step]!;
            const tn = ts[step + 1]!;
            const yTensor = new ort.Tensor("float32", y, [1, 4, pre.ph, pre.pw]);
            const tTensor = new ort.Tensor("float32", new Float32Array([tc]), [1]);
            const scTensor = new ort.Tensor("float32", sc, [1, 4, pre.ph, pre.pw]);
            let stepOut: Record<string, OrtTensor> | null = null;
            const isLastStep = step === AI_PIXELATE_STEPS - 1;
            try {
              const feeds = {
                y_t: yTensor,
                t: tTensor,
                self_cond: scTensor,
                c64: condOut.c64!,
                c32: condOut.c32!,
                c16: condOut.c16!,
                c8: condOut.c8!,
                cond: condTensor,
              };
              stepOut = isLastStep
                ? await loaded.unet.run(feeds, ["v", "u0"])
                : await loaded.unet.run(feeds, ["v"]);
              const v = stepOut.v!.data as Float32Array;
              const nextSc = new Float32Array(tensorLen);
              const nextY = new Float32Array(tensorLen);
              const oneMinusT = 1.0 - tc;
              const dt = tn - tc;
              for (let k = 0; k < tensorLen; k++) {
                const estimate = y[k]! + oneMinusT * v[k]!;
                nextSc[k] = estimate < -1.5 ? -1.5 : estimate > 1.5 ? 1.5 : estimate;
                nextY[k] = y[k]! + dt * v[k]!;
              }
              sc = nextSc;
              y = nextY;
              if (isLastStep) {
                u0Last = stepOut.u0 ?? null;
              }
            } finally {
              disposeTensor(yTensor);
              disposeTensor(tTensor);
              disposeTensor(scTensor);
              if (stepOut) {
                for (const [key, tensor] of Object.entries(stepOut)) {
                  if (isLastStep && key === "u0") continue;
                  disposeTensor(tensor);
                }
              }
            }

            onProgress?.({
              stage: AiPixelateStage.Running,
              loadedBytes: EXPECTED_TOTAL_BYTES,
              totalBytes: EXPECTED_TOTAL_BYTES,
              variant: loaded.variant,
              step: step + 1,
              totalSteps: AI_PIXELATE_STEPS,
            });
          }

          let finalY = y;
          if (u0Last) {
            throwIfAborted(signal);
            const yContTensor = new ort.Tensor("float32", y, [1, 4, pre.ph, pre.pw]);
            let refOut: Record<string, OrtTensor> | null = null;
            try {
              refOut = await loaded.refine.run({ u0: u0Last, y_cont: yContTensor });
              finalY = new Float32Array(refOut.y_out!.data as Float32Array);
            } finally {
              disposeTensor(yContTensor);
              if (refOut) {
                for (const tensor of Object.values(refOut)) disposeTensor(tensor);
              }
            }
          }

          const pixels = oklabModelToPixelBuffer(finalY, pre, pre.isTrans);
          const elapsedMs = performance.now() - t0;
          onProgress?.({
            stage: AiPixelateStage.Ready,
            loadedBytes: EXPECTED_TOTAL_BYTES,
            totalBytes: EXPECTED_TOTAL_BYTES,
            variant: loaded.variant,
            step: AI_PIXELATE_STEPS,
            totalSteps: AI_PIXELATE_STEPS,
          });
          return { pixels, elapsedMs, variant: loaded.variant, seed };
        } finally {
          disposeTensor(condTensor);
          disposeTensor(u0Last ?? undefined);
        }
      });
    },
    async dispose() {
      disposed = true;
      disposeController.abort();
      loadListeners.clear();
      lastLoadProgress = null;
      clearCondCache();
      const current = sessions;
      sessions = null;
      loadPromise = null;
      if (current) {
        await Promise.allSettled([
          current.cond.release(),
          current.unet.release(),
          current.refine.release(),
        ]);
      }
    },
  };
}
