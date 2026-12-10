import { tUi } from "$/i18n";
import {
  CHUNK_LOAD_FAILED_EVENT,
  WORKER_LOAD_ERROR_NAME,
  type ChunkLoadFailureDetail,
} from "$/managers/ports/chunk-load";
import {
  DEFAULT_WORKER_STARTUP_ATTEMPTS,
  DEFAULT_WORKER_STARTUP_RETRY_DELAY_MS,
  importWithRetry as importModuleWithRetry,
  type WorkerFailureInfo,
} from "@xprite/bedrock/browser/managed-worker";

/**
 * Wait before starting a worker again after its script failed to load. Safari cancels loads that
 * a page starts while it hands a file to its download manager or begins to unload, and reports
 * them the same way as a missing script. A retry inside that window fails again.
 */
export const WORKER_LOAD_RETRY_DELAY_MS = DEFAULT_WORKER_STARTUP_RETRY_DELAY_MS;

/** A worker whose script failed to load is started this many times before the page gives up. */
export const WORKER_LOAD_ATTEMPTS = DEFAULT_WORKER_STARTUP_ATTEMPTS;

/** The diagnostic error for a worker that never started. It is not announced. */
export function workerLoadError(diagnosticMessage: string): Error {
  const error = new Error(diagnosticMessage);
  error.name = WORKER_LOAD_ERROR_NAME;
  return error;
}

/**
 * Announce a worker that still could not load after its retry. The usual cause is a deployment
 * that replaced the release this page loaded. Announce it the way a failed lazy chunk is
 * announced, so the page offers a reload and reports it once with service worker context, and
 * return the error that callers show. It never reloads the page.
 *
 * A worker script that was delivered but threw before it answered (`info.scriptError`) is not
 * a stale release: something in this page, typically a proxy that rewrites scripts, stops it
 * from running. A reload cannot fix that, so nothing is announced; the returned error keeps the
 * worker-load name so callers with an in-process path still use it.
 */
export function announceWorkerLoadFailure(report: Error, info?: WorkerFailureInfo): Error {
  if (info?.scriptError) {
    const error = new Error(tUi("ui.pwa.worker.start.failed"));
    error.name = WORKER_LOAD_ERROR_NAME;
    (error as Error & { diagnosticDetails?: Readonly<Record<string, unknown>> }).diagnosticDetails =
      {
        worker: {
          stage: "startup",
          report: report.message,
          scriptError: info.message ?? null,
          filename: info.filename ?? null,
        },
      };
    return error;
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function")
    window.dispatchEvent(
      new CustomEvent<ChunkLoadFailureDetail>(CHUNK_LOAD_FAILED_EVENT, {
        detail: { error: report },
      }),
    );
  const error = new Error(tUi("ui.pwa.worker.load.failed"));
  error.name = WORKER_LOAD_ERROR_NAME;
  return error;
}

/**
 * Load a module the in-process fallback needs. One failed attempt is retried after the delay,
 * for the same reason as a worker script.
 */
export function importWithRetry<T>(load: () => Promise<T>, delayMs: number): Promise<T> {
  return importModuleWithRetry(load, { attempts: WORKER_LOAD_ATTEMPTS, retryDelayMs: delayMs });
}
