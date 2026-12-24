import assert from "node:assert/strict";

import { afterEach, describe, it, vi } from "vitest";

import { createExclusiveLock } from "$/exclusive-lock";

const WEBKIT_GOING_AWAY = "Promise was rejected because the browsing context is going away";

function createGoingAwayError(): DOMException {
  return new DOMException(WEBKIT_GOING_AWAY, "AbortError");
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createExclusiveLock", () => {
  it("preserves an already-committed callback result when WebKit rejects the outer lock on suspend", async () => {
    const innerGate = deferred<string>();
    const abortObserved = deferred<void>();
    let observedSignal: AbortSignal | undefined;
    let requests = 0;

    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, _options: unknown, callback: () => Promise<string>) => {
          requests++;
          void callback();
          return Promise.reject(createGoingAwayError());
        },
      },
    });

    const exclusive = createExclusiveLock("test-lock");
    assert.ok(exclusive);

    const pending = exclusive(async (signal) => {
      observedSignal = signal;
      signal?.addEventListener("abort", () => abortObserved.resolve(), { once: true });
      return innerGate.promise;
    });

    await abortObserved.promise;
    assert.equal(observedSignal?.aborted, true);
    innerGate.resolve("committed-head");

    const value = await pending;
    assert.equal(value, "committed-head");
    assert.equal(requests, 1);
  });

  it("retries after pageshow when a lock is aborted before committing", async () => {
    const listeners = new Map<string, Set<() => void>>();
    const emit = (type: string) => {
      for (const listener of listeners.get(type) ?? []) listener();
    };
    vi.stubGlobal("addEventListener", (type: string, listener: () => void) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    });

    let requests = 0;
    let callbackRuns = 0;
    const abortObserved = deferred<void>();
    const stepGate = deferred<void>();

    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, _options: unknown, callback: () => Promise<string>) => {
          requests++;
          if (requests === 1) {
            void callback();
            emit("pagehide");
            return Promise.reject(createGoingAwayError());
          }
          return callback();
        },
      },
    });

    const exclusive = createExclusiveLock("test-retry-lock");
    assert.ok(exclusive);

    const pending = exclusive(async (signal) => {
      callbackRuns++;
      if (callbackRuns === 1) {
        signal?.addEventListener("abort", () => abortObserved.resolve(), { once: true });
        await stepGate.promise;
        if (signal?.aborted) throw signal.reason;
      }
      return `attempt-${callbackRuns}`;
    });

    // Wait until WebKit's lock suspension abort has signaled the first attempt, then finish it.
    await abortObserved.promise;
    stepGate.resolve();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(requests, 1, "must wait for pageshow while context is suspended");

    emit("pageshow");
    const result = await pending;
    assert.equal(result, "attempt-2");
    assert.equal(requests, 2);
    assert.equal(callbackRuns, 2);
  });

  it("serializes local callers even when an earlier lock rejects while its callback is still finishing", async () => {
    const firstGate = deferred<string>();
    const order: string[] = [];
    let requests = 0;

    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, _options: unknown, callback: () => Promise<string>) => {
          requests++;
          if (requests === 1) {
            void callback();
            return Promise.reject(createGoingAwayError());
          }
          return callback();
        },
      },
    });

    const exclusive = createExclusiveLock("test-serial-lock");
    assert.ok(exclusive);

    const first = exclusive(async () => {
      order.push("first-start");
      const value = await firstGate.promise;
      order.push("first-end");
      return value;
    });

    const second = exclusive(async () => {
      order.push("second-run");
      return "second";
    });

    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(order, ["first-start"]);

    firstGate.resolve("first");
    assert.deepEqual(await Promise.all([first, second]), ["first", "second"]);
    assert.deepEqual(order, ["first-start", "first-end", "second-run"]);
  });

  it("surfaces real callback errors without retrying", async () => {
    let requests = 0;
    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, _options: unknown, callback: () => Promise<string>) => {
          requests++;
          return callback();
        },
      },
    });

    const exclusive = createExclusiveLock("test-error-lock");
    assert.ok(exclusive);

    await assert.rejects(
      exclusive(async () => {
        throw new Error("conflict");
      }),
      /conflict/,
    );
    assert.equal(requests, 1);
  });

  it("stops waiting for resume when callerSignal aborts", async () => {
    const listeners = new Map<string, Set<() => void>>();
    vi.stubGlobal("addEventListener", (type: string, listener: () => void) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    });

    vi.stubGlobal("navigator", {
      locks: {
        request: () => {
          for (const listener of listeners.get("pagehide") ?? []) listener();
          return Promise.reject(createGoingAwayError());
        },
      },
    });

    const exclusive = createExclusiveLock("test-cancel-lock");
    assert.ok(exclusive);
    const closeController = new AbortController();
    const pending = exclusive(async () => "never", closeController.signal);
    await new Promise((resolve) => setTimeout(resolve, 10));

    const closedError = new Error("repository closed");
    closeController.abort(closedError);
    await assert.rejects(pending, (error) => error === closedError);
  });
});
