export type ExclusiveOperation = <T>(
  operation: (signal?: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
) => Promise<T>;

const LOCK_CONTEXT_ABORT_PATTERN = /browsing context is going away/i;
const DOCUMENT_INACTIVE_PATTERN = /document is not fully active/i;
const MAX_SUSPENSION_RETRIES = 2;

interface ContextLifecycleTracker {
  pageHidden: boolean;
  readonly hasVisibilityListener: boolean;
  readonly waiters: Set<() => void>;
}

const lifecycleTrackers = new WeakMap<object, ContextLifecycleTracker>();

function isLockSuspensionError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const name = "name" in error ? String(error.name) : "";
  const message = "message" in error ? String(error.message) : "";
  if (name === "AbortError" && LOCK_CONTEXT_ABORT_PATTERN.test(message)) return true;
  if (name === "InvalidStateError" && DOCUMENT_INACTIVE_PATTERN.test(message)) return true;
  return false;
}

function getContextLifecycleTracker(): ContextLifecycleTracker | undefined {
  const scope = globalThis as typeof globalThis & {
    addEventListener?: Window["addEventListener"];
  };
  const addListener = scope.addEventListener;
  if (typeof addListener !== "function") return undefined;
  const existing = lifecycleTrackers.get(addListener);
  if (existing) return existing;

  const hasVisibilityListener =
    typeof document !== "undefined" && typeof document.addEventListener === "function";
  const tracker: ContextLifecycleTracker = {
    pageHidden: false,
    hasVisibilityListener,
    waiters: new Set(),
  };
  const notifyResume = () => {
    tracker.pageHidden = false;
    for (const wake of tracker.waiters) wake();
  };
  addListener.call(scope, "pagehide", () => {
    tracker.pageHidden = true;
  });
  addListener.call(scope, "pageshow", notifyResume);
  if (hasVisibilityListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "hidden") notifyResume();
    });
  }
  lifecycleTrackers.set(addListener, tracker);
  return tracker;
}

function isContextSuspended(tracker: ContextLifecycleTracker | undefined): boolean {
  if (!tracker) return false;
  if (tracker.pageHidden) return true;
  if (
    tracker.hasVisibilityListener &&
    typeof document !== "undefined" &&
    document.visibilityState === "hidden"
  ) {
    return true;
  }
  return false;
}

function waitMacrotask(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  if (typeof setTimeout !== "function") return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, 0);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function waitForContextResume(
  tracker: ContextLifecycleTracker | undefined,
  signal?: AbortSignal,
): Promise<void> {
  for (;;) {
    if (signal?.aborted) throw signal.reason;
    if (isContextSuspended(tracker) && tracker) {
      await new Promise<void>((resolve, reject) => {
        const wake = () => {
          tracker.waiters.delete(wake);
          signal?.removeEventListener("abort", onAbort);
          resolve();
        };
        const onAbort = () => {
          tracker.waiters.delete(wake);
          reject(signal?.reason);
        };
        tracker.waiters.add(wake);
        signal?.addEventListener("abort", onAbort, { once: true });
      });
    }
    await waitMacrotask(signal);
    if (!isContextSuspended(tracker)) return;
  }
}

/** Cross-context exclusion. Absence is explicit so callers do not assume a local
 * promise queue protects data being changed by another browser tab.
 *
 * WebKit suspends WebLockManager on BFCache / page suspension (e.g. Safari/iPadOS
 * download sheets) by rejecting the outer lock promise with AbortError while an
 * already-started callback keeps running. Serialize locally, signal the callback
 * to stop before mutating, preserve already-committed results, and retry clean
 * suspension aborts once the browsing context resumes.
 */
export function createExclusiveLock(name: string): ExclusiveOperation | undefined {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks || typeof locks.request !== "function") return undefined;
  const tracker = getContextLifecycleTracker();
  let localTail: Promise<void> = Promise.resolve();

  const runWithLock = async <T>(
    operation: (signal?: AbortSignal) => Promise<T>,
    callerSignal?: AbortSignal,
  ): Promise<T> => {
    for (let attempt = 0; ; attempt++) {
      if (callerSignal?.aborted) throw callerSignal.reason;
      let started = false;
      let innerPromise: Promise<T> | undefined;
      const controller = new AbortController();
      const onCallerAbort = () => controller.abort(callerSignal?.reason);
      callerSignal?.addEventListener("abort", onCallerAbort, { once: true });

      try {
        return await locks.request(name, { mode: "exclusive" }, () => {
          started = true;
          if (controller.signal.aborted) {
            innerPromise = Promise.reject(controller.signal.reason);
          } else {
            try {
              innerPromise = Promise.resolve(operation(controller.signal));
            } catch (error) {
              innerPromise = Promise.reject(error);
            }
          }
          // Prevent spurious unhandledrejection if the outer lock promise rejects first.
          void innerPromise.catch(() => {});
          return innerPromise;
        });
      } catch (lockError) {
        if (!isLockSuspensionError(lockError)) {
          if (started && innerPromise) await innerPromise.catch(() => {});
          throw lockError;
        }

        if (started && innerPromise) {
          controller.abort(lockError);
          let settledValue: T;
          let settledOk = false;
          let settledError: unknown;
          try {
            settledValue = await innerPromise;
            settledOk = true;
          } catch (error) {
            settledError = error;
          }
          if (settledOk) return settledValue!;
          if (settledError !== lockError && !isLockSuspensionError(settledError)) {
            throw settledError;
          }
        }

        if (attempt >= MAX_SUSPENSION_RETRIES || callerSignal?.aborted) {
          throw lockError;
        }
        await waitForContextResume(tracker, callerSignal);
      } finally {
        callerSignal?.removeEventListener("abort", onCallerAbort);
      }
    }
  };

  return <T>(
    operation: (signal?: AbortSignal) => Promise<T>,
    callerSignal?: AbortSignal,
  ): Promise<T> => {
    const result = localTail.then(() => runWithLock(operation, callerSignal));
    localTail = result.then(
      () => {},
      () => {},
    );
    return result;
  };
}
