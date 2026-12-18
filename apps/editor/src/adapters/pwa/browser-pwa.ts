import {
  diagnoseWorkerScript,
  type WorkerScriptDiagnostic,
} from "$/adapters/pwa/worker-script-diagnostic";
import {
  CHUNK_LOAD_FAILED_EVENT,
  failedChunkUrl,
  type ChunkLoadFailureDetail,
} from "$/managers/ports/chunk-load";
import { PwaDiagnosticStage, PwaFailure } from "$/managers/ports/diagnostics";
import {
  PwaInstallMethod,
  PwaInstallOutcome,
  PwaOfflineStatus,
  type PwaPlatformState,
  type PwaPort,
} from "$/managers/ports/pwa";

const MESSAGE_TIMEOUT_MS = 15_000;
const PREPARATION_TIMEOUT_MS = 120_000;
const STANDALONE_MEDIA_QUERY = "(display-mode: standalone)";
const WINDOW_CONTROLS_OVERLAY_MEDIA_QUERY = "(display-mode: window-controls-overlay)";
const MINIMUM_SAFARI_INSTALL_VERSION = 17;
const SERVICE_WORKER_FILENAME = "sw.js";
const MAX_STATUS_ATTEMPTS = 2;
const ONLINE_DEBOUNCE_MS = 250;
const UPDATE_RETRY_DELAYS_MS = [1_000, 4_000] as const;
const REGISTER_INVALID_STATE_BACKOFF_MS = [60_000, 300_000] as const;
const INVALID_STATE_ERROR_NAME = "InvalidStateError";
const HIDDEN_VISIBILITY_STATE = "hidden";
const VISIBLE_VISIBILITY_STATE = "visible";
const PWA_REGISTER_INVALID_STATE_WARNING = "pwa_register_invalid_state";

interface UpdateCycle {
  session: number;
  attempts: number;
  running: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  delay: number;
  diagnostic: Promise<WorkerScriptDiagnostic> | null;
  diagnosticAbort: AbortController;
}

type PwaDetails = Readonly<Record<string, string | number | boolean | null>>;

function withPwaDetails(reason: unknown, details: PwaDetails): Error {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  const annotated = error as Error & {
    diagnosticDetails?: Record<string, unknown>;
  };
  const previous = annotated.diagnosticDetails?.pwa;
  annotated.diagnosticDetails = {
    ...annotated.diagnosticDetails,
    pwa: {
      ...(previous && typeof previous === "object" ? previous : {}),
      ...details,
    },
  };
  return error;
}

enum PwaWorkerMessage {
  OfflineStatus = "XPRITE_OFFLINE_STATUS",
  PrepareOffline = "XPRITE_OFFLINE_PREPARE",
  HasResource = "XPRITE_OFFLINE_HAS_RESOURCE",
  FetchFailed = "XPRITE_OFFLINE_FETCH_FAILED",
}

const CHUNK_QUERY_TIMEOUT_MS = 1_500;
const SAME_SITE_ASSET_PATH = /^\/assets\/[A-Za-z0-9._/-]{1,128}$/;
const WORKER_FETCH_FAILURES: readonly string[] = [
  PwaFailure.Integrity,
  PwaFailure.Network,
  PwaFailure.HttpStatus,
];

interface ChunkQueryResponse {
  present?: boolean;
  version?: string;
}

/** Asks the controlling worker whether a URL belongs to its release; null when it cannot say. */
function queryWorkerResource(
  worker: ServiceWorker,
  url: string,
): Promise<ChunkQueryResponse | null> {
  return new Promise((resolve) => {
    let channel: MessageChannel;
    try {
      channel = new MessageChannel();
    } catch {
      resolve(null);
      return;
    }
    const finish = (value: ChunkQueryResponse | null) => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(value);
    };
    const timeout = setTimeout(() => finish(null), CHUNK_QUERY_TIMEOUT_MS);
    channel.port1.onmessage = (event: MessageEvent<ChunkQueryResponse & { type?: string }>) =>
      finish(event.data?.type === PwaWorkerMessage.HasResource ? event.data : null);
    try {
      worker.postMessage({ type: PwaWorkerMessage.HasResource, url }, [channel.port2]);
    } catch {
      finish(null);
    }
  });
}

function assetPath(path: string): string | null {
  return SAME_SITE_ASSET_PATH.test(path) ? path : null;
}

function sameSiteAssetPath(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.origin === window.location.origin ? assetPath(parsed.pathname) : null;
  } catch {
    return null;
  }
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface OfflineResponse {
  type: PwaWorkerMessage.OfflineStatus;
  ready: boolean;
  version?: string;
}

interface BrowserPwaOptions {
  enabled: boolean;
  offlineEnabled?: boolean;
  baseUrl: string;
  onError?: (error: unknown) => void;
}

function manualInstallMethod(): PwaInstallMethod {
  const agent = navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  if (ios) return PwaInstallMethod.Ios;
  const safariVersion = /Version\/(\d+)/.exec(agent);
  if (/Safari/.test(agent) && !/Chrome|Chromium|Edg|OPR/.test(agent)) {
    return safariVersion && Number(safariVersion[1]) >= MINIMUM_SAFARI_INSTALL_VERSION
      ? PwaInstallMethod.Safari
      : PwaInstallMethod.None;
  }
  return /Chrome|Chromium|Edg/.test(agent) ? PwaInstallMethod.BrowserMenu : PwaInstallMethod.None;
}

function workerRequest(
  worker: ServiceWorker,
  type: PwaWorkerMessage,
  timeoutMs = MESSAGE_TIMEOUT_MS,
): Promise<OfflineResponse> {
  return new Promise((resolve, reject) => {
    const startedAt = performance.now();
    const channel = new MessageChannel();
    const finish = () => {
      clearTimeout(timeout);
      channel.port1.close();
      channel.port2.close();
    };
    const timeout = setTimeout(() => {
      finish();
      fail(new Error("The offline application did not respond."), PwaFailure.Timeout);
    }, timeoutMs);
    const fail = (reason: unknown, failure: PwaFailure) => {
      reject(
        withPwaDetails(reason, {
          stage:
            type === PwaWorkerMessage.OfflineStatus
              ? PwaDiagnosticStage.Status
              : PwaDiagnosticStage.Prepare,
          failure,
          timeout_ms: timeoutMs,
          elapsed_ms: Math.round(performance.now() - startedAt),
          worker_state: worker.state,
        }),
      );
    };
    channel.port1.onmessage = (event: MessageEvent<OfflineResponse>) => {
      finish();
      if (
        event.data?.type !== PwaWorkerMessage.OfflineStatus ||
        typeof event.data.ready !== "boolean"
      ) {
        fail(new Error("Invalid offline application status."), PwaFailure.InvalidResponse);
        return;
      }
      resolve(event.data);
    };
    channel.port1.onmessageerror = () => {
      finish();
      fail(
        new Error("The offline application response could not be read."),
        PwaFailure.MessageError,
      );
    };
    try {
      worker.postMessage({ type }, [channel.port2]);
    } catch (error) {
      finish();
      fail(error, PwaFailure.PostMessage);
    }
  });
}

/** Create before rendering React so the browser installation event is retained. */
function isInvalidStateError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === INVALID_STATE_ERROR_NAME
  );
}

export function createBrowserPwaPort(options: BrowserPwaOptions): PwaPort {
  const supported = options.enabled && window.isSecureContext && "serviceWorker" in navigator;
  const listeners = new Set<() => void>();
  const standalone = window.matchMedia(STANDALONE_MEDIA_QUERY);
  const windowControlsOverlay = window.matchMedia(WINDOW_CONTROLS_OVERLAY_MEDIA_QUERY);
  let installedInSession = false;
  const isInstalled = () =>
    installedInSession ||
    standalone.matches ||
    windowControlsOverlay.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const fallbackInstallMethod = supported ? manualInstallMethod() : PwaInstallMethod.None;
  let prompt: InstallPromptEvent | null = null;
  let registration: ServiceWorkerRegistration | null = null;
  let state: PwaPlatformState = {
    supported,
    installed: supported && isInstalled(),
    installMethod: supported && !isInstalled() ? fallbackInstallMethod : PwaInstallMethod.None,
    offlineStatus:
      supported && options.offlineEnabled !== false
        ? PwaOfflineStatus.Preparing
        : PwaOfflineStatus.Unsupported,
    chunkFailures: 0,
  };
  let session = 0;
  let references = 0;
  let chunkReferences = 0;
  let disposed = false;
  let repairAttempts = new WeakSet<ServiceWorker>();
  let pendingPreparations = new WeakMap<ServiceWorker, Promise<void>>();
  let preparationTimeout: ReturnType<typeof setTimeout> | null = null;
  let workerVersions = new WeakMap<ServiceWorker, string>();
  const knownWorkerVersion = () => {
    const worker = navigator.serviceWorker.controller;
    return worker ? (workerVersions.get(worker) ?? null) : null;
  };
  const removers: Array<() => void> = [];

  function patch(patch: Partial<PwaPlatformState>): void {
    const next = { ...state, ...patch };
    if (
      Object.keys(next).every(
        (key) => next[key as keyof PwaPlatformState] === state[key as keyof PwaPlatformState],
      )
    )
      return;
    state = next;
    for (const listener of listeners) listener();
  }

  function diagnosticContext(): PwaDetails {
    return {
      online: navigator.onLine,
      visible: document.visibilityState === VISIBLE_VISIBILITY_STATE,
      secure_context: window.isSecureContext,
      register_native: /\[native code\]/.test(
        Function.prototype.toString.call(navigator.serviceWorker.register),
      ),
      controller_state: navigator.serviceWorker.controller?.state ?? null,
      active_state: registration?.active?.state ?? null,
      installing_state: registration?.installing?.state ?? null,
      waiting_state: registration?.waiting?.state ?? null,
      worker_version: knownWorkerVersion(),
      offline_status: state.offlineStatus,
      verified_controller: usableOfflineWorker(),
      status_pending: Boolean(
        navigator.serviceWorker.controller &&
        pendingPreparations.has(navigator.serviceWorker.controller),
      ),
    };
  }

  function report(error: unknown, details: PwaDetails = {}): void {
    let context: PwaDetails = {};
    try {
      context = diagnosticContext();
    } catch {
      // A restricted browser API must not hide the original failure.
    }
    options.onError?.(withPwaDetails(error, { ...context, ...details }));
  }

  /**
   * A status ping that stays unanswered (typically a suspended or busy worker) is expected
   * environmental noise: keep the offline indicator Failed and log the details locally,
   * but do not raise it as an exception.
   */
  function warnStatusTimeout(error: unknown, details: PwaDetails): void {
    let context: PwaDetails = {};
    try {
      context = diagnosticContext();
    } catch {
      // A restricted browser API must not hide the original failure.
    }
    const pwa = (error as Error & { diagnosticDetails?: { pwa?: PwaDetails } }).diagnosticDetails
      ?.pwa;
    console.warn("pwa_status_timeout", { ...context, ...pwa, ...details });
  }

  /**
   * Activation still in flight (installing/waiting) or register hung while a controller already
   * serves the page: keep Failed for UI, log locally, do not raise as an exception. Real
   * deadlocks (no worker progress, no controller) still go through report().
   */
  function warnActivationTimeout(details: PwaDetails): void {
    let context: PwaDetails = {};
    try {
      context = diagnosticContext();
    } catch {
      // A restricted browser API must not hide the original failure.
    }
    console.warn("pwa_activation_timeout", { ...context, ...details });
  }

  /**
   * Registration rejected because the document is in an invalid state (unloading, bfcache,
   * hidden/discarded tab, or restricted browsing context): keep any verified controller Ready,
   * log locally, and do not report as an exception.
   */
  function warnRegisterInvalidState(error: unknown, details: PwaDetails): void {
    let context: PwaDetails = {};
    try {
      context = diagnosticContext();
    } catch {
      // A restricted browser API must not hide the original failure.
    }
    const name =
      typeof error === "object" &&
      error !== null &&
      typeof (error as { name?: unknown }).name === "string"
        ? (error as { name: string }).name
        : "Error";
    const message =
      typeof error === "object" &&
      error !== null &&
      typeof (error as { message?: unknown }).message === "string"
        ? (error as { message: string }).message
        : String(error);
    console.warn(PWA_REGISTER_INVALID_STATE_WARNING, { ...context, ...details, name, message });
  }

  /** A lazy chunk failed twice: raise the Reload prompt and report with worker context. */
  async function chunkLoadFailed(error: unknown): Promise<void> {
    patch({ chunkFailures: state.chunkFailures + 1 });
    const url = failedChunkUrl(error);
    // WorkerLoadError announcements have no chunk URL (caller may still fall back). Hashed
    // `/assets/…` misses still only prompt — never auto-reload; the user may be mid-edit.
    const path = sameSiteAssetPath(url);
    const details: Record<string, string | number | boolean | null> = {
      stage: PwaDiagnosticStage.Chunk,
      failure: PwaFailure.ChunkLoad,
      online: navigator.onLine,
      visible: document.visibilityState === VISIBLE_VISIBILITY_STATE,
      secure_context: window.isSecureContext,
      controlled: false,
      controller_state: null,
      script_path: null,
      chunk_in_worker_build: null,
      chunk: path,
    };
    try {
      const controller = "serviceWorker" in navigator ? navigator.serviceWorker.controller : null;
      details.controlled = Boolean(controller);
      details.controller_state = controller?.state ?? null;
      details.script_path = controller ? new URL(controller.scriptURL).pathname : null;
      details.worker_version = knownWorkerVersion();
      if (controller && path) {
        const answer = await queryWorkerResource(controller, path);
        if (answer) {
          // A chunk the worker's release lacks means this page runs an older build.
          details.chunk_in_worker_build = Boolean(answer.present);
          if (typeof answer.version === "string") details.worker_version = answer.version;
        }
      }
    } catch {
      // Restricted worker APIs must not hide the chunk failure.
    }
    options.onError?.(withPwaDetails(error, details));
  }

  function workerMessage(event: MessageEvent): void {
    const data = event.data as Record<string, unknown> | null;
    if (data?.type !== PwaWorkerMessage.FetchFailed) return;
    const failure =
      typeof data.failure === "string" && WORKER_FETCH_FAILURES.includes(data.failure)
        ? data.failure
        : PwaFailure.Network;
    report(new Error("The offline application could not load a build resource."), {
      stage: PwaDiagnosticStage.Fetch,
      failure,
      status: typeof data.status === "number" ? data.status : null,
      resource: typeof data.path === "string" ? assetPath(data.path) : null,
      worker_version: typeof data.version === "string" ? data.version : knownWorkerVersion(),
    });
  }

  function chunkEvent(event: Event): void {
    void chunkLoadFailed((event as CustomEvent<ChunkLoadFailureDetail>).detail?.error);
  }

  function clearPreparationTimeout(): void {
    if (preparationTimeout !== null) clearTimeout(preparationTimeout);
    preparationTimeout = null;
  }

  function synchronizeInstallation(): void {
    const installed = isInstalled();
    patch({
      installed,
      installMethod: installed
        ? PwaInstallMethod.None
        : prompt
          ? PwaInstallMethod.Prompt
          : fallbackInstallMethod,
    });
  }

  function capturePrompt(event: Event): void {
    event.preventDefault();
    prompt = event as InstallPromptEvent;
    synchronizeInstallation();
  }

  function installed(): void {
    prompt = null;
    installedInSession = true;
    patch({ installed: true, installMethod: PwaInstallMethod.None });
  }

  if (supported) {
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", installed);
    standalone.addEventListener("change", synchronizeInstallation);
    windowControlsOverlay.addEventListener("change", synchronizeInstallation);
  }

  let verifiedWorker: ServiceWorker | null = null;

  function hasVerifiedController(): boolean {
    return (
      state.offlineStatus === PwaOfflineStatus.Ready &&
      verifiedWorker !== null &&
      verifiedWorker === navigator.serviceWorker.controller
    );
  }

  function usableOfflineWorker(): boolean {
    return hasVerifiedController() && verifiedWorker?.state === "activated";
  }

  async function readAndPrepareOffline(
    worker: ServiceWorker,
    expectedSession: number,
  ): Promise<void> {
    const isCurrentWorker = () => {
      const controller = navigator.serviceWorker.controller;
      return session === expectedSession && !disposed && (!controller || controller === worker);
    };
    if (!isCurrentWorker()) return;
    clearPreparationTimeout();
    let attempt = 0;
    try {
      let status: OfflineResponse;
      while (true) {
        attempt++;
        try {
          status = await workerRequest(worker, PwaWorkerMessage.OfflineStatus);
          break;
        } catch (error) {
          const failure = (error as Error & { diagnosticDetails?: { pwa?: PwaDetails } })
            .diagnosticDetails?.pwa?.failure;
          if (
            failure !== PwaFailure.Timeout ||
            attempt >= MAX_STATUS_ATTEMPTS ||
            !isCurrentWorker() ||
            worker.state !== "activated"
          )
            throw error;
        }
      }
      if (!isCurrentWorker()) return;
      const observedVersion = status.version;
      if (!status.ready && !repairAttempts.has(worker)) {
        repairAttempts.add(worker);
        patch({ offlineStatus: PwaOfflineStatus.Preparing });
        status = await workerRequest(
          worker,
          PwaWorkerMessage.PrepareOffline,
          PREPARATION_TIMEOUT_MS,
        );
      }
      if (!isCurrentWorker()) return;
      if (!status.ready)
        throw withPwaDetails(new Error("The offline application cache is not ready."), {
          stage: PwaDiagnosticStage.Prepare,
          failure: PwaFailure.CacheNotReady,
          worker_state: worker.state,
        });
      clearPreparationTimeout();
      const version = typeof status.version === "string" ? status.version : observedVersion;
      if (typeof version === "string") workerVersions.set(worker, version);
      verifiedWorker = worker;
      patch({ offlineStatus: PwaOfflineStatus.Ready });
    } catch (error) {
      if (!isCurrentWorker()) return;
      clearPreparationTimeout();
      if (verifiedWorker === worker) verifiedWorker = null;
      patch({ offlineStatus: PwaOfflineStatus.Failed });
      const pwa = (error as Error & { diagnosticDetails?: { pwa?: PwaDetails } }).diagnosticDetails
        ?.pwa;
      if (pwa?.stage === PwaDiagnosticStage.Status && pwa.failure === PwaFailure.Timeout)
        warnStatusTimeout(error, { attempt });
      else report(error, { attempt });
    }
  }

  function prepareOffline(worker: ServiceWorker, expectedSession: number): Promise<void> {
    // Preparing means activation already progressed far enough; drop the register/activate budget
    // even when this call races ahead of register() arming the timer.
    clearPreparationTimeout();
    const pending = pendingPreparations.get(worker);
    if (pending) return pending;
    const preparation = readAndPrepareOffline(worker, expectedSession);
    pendingPreparations.set(worker, preparation);
    void preparation.then(() => {
      if (pendingPreparations.get(worker) === preparation) pendingPreparations.delete(worker);
    });
    return preparation;
  }

  function observeWorker(worker: ServiceWorker, expectedSession: number): void {
    const changed = () => {
      if (session !== expectedSession || disposed) return;
      if (worker.state === "activated") void prepareOffline(worker, expectedSession);
      if (worker.state === "redundant" && !registration?.active) {
        clearPreparationTimeout();
        patch({ offlineStatus: PwaOfflineStatus.Failed });
      }
    };
    worker.addEventListener("statechange", changed);
    removers.push(() => worker.removeEventListener("statechange", changed));
    changed();
  }

  let updateCycle: UpdateCycle | null = null;
  let pendingRegistration: { session: number; promise: Promise<void> } | null = null;
  let pendingUpdate: {
    session: number;
    registration: ServiceWorkerRegistration;
    cancel: () => void;
    promise: Promise<void>;
  } | null = null;
  let pageHidden = false;
  let registrationDeferred = false;
  let invalidStateRegisterAttempts = 0;
  let invalidStateRetryAt: number | null = null;
  const isCurrentSession = (expectedSession: number) =>
    !disposed && session === expectedSession && references > 0;
  const canRegisterDocument = () =>
    !pageHidden && document.visibilityState !== HIDDEN_VISIBILITY_STATE;

  function register(expectedSession: number): Promise<void> {
    if (!isCurrentSession(expectedSession)) return Promise.resolve();
    if (pendingRegistration?.session === expectedSession) return pendingRegistration.promise;
    if (!canRegisterDocument()) {
      registrationDeferred = true;
      return Promise.resolve();
    }
    if (invalidStateRetryAt !== null && performance.now() < invalidStateRetryAt)
      return Promise.resolve();
    registrationDeferred = false;
    const request = {
      session: expectedSession,
      promise: Promise.resolve().then(() => performRegistration(expectedSession)),
    };
    pendingRegistration = request;
    const finish = () => {
      if (pendingRegistration === request) pendingRegistration = null;
    };
    void request.promise.then(finish, finish);
    return request.promise;
  }

  function cancelUpdate(): void {
    pendingUpdate?.cancel();
    pendingUpdate = null;
  }

  function update(expectedSession: number): Promise<void> {
    if (!isCurrentSession(expectedSession)) return Promise.resolve();
    const current = registration;
    if (!current) return register(expectedSession);
    if (pendingUpdate?.session === expectedSession && pendingUpdate.registration === current)
      return pendingUpdate.promise;
    let cancelled = false;
    const isCurrent = () =>
      !cancelled && isCurrentSession(expectedSession) && registration === current;
    const request = {
      session: expectedSession,
      registration: current,
      cancel: () => {
        cancelled = true;
      },
      promise: Promise.resolve().then(async () => {
        if (!isCurrent()) return;
        try {
          await current.update();
        } catch (error) {
          if (!isCurrent()) return;
          // Retain the existing single guarded detached-registration recovery.
          if (isInvalidStateError(error)) {
            registration = null;
            await register(expectedSession);
          } else throw error;
        }
      }),
    };
    pendingUpdate = request;
    const finish = () => {
      if (pendingUpdate === request) pendingUpdate = null;
    };
    void request.promise.then(finish, finish);
    return request.promise;
  }

  function cancelUpdateCycle(): void {
    const cycle = updateCycle;
    updateCycle = null;
    if (!cycle) return;
    if (cycle.timer !== null) clearTimeout(cycle.timer);
    cycle.diagnosticAbort.abort();
  }

  function scheduleUpdate(cycle: UpdateCycle): void {
    if (
      !isCurrentSession(cycle.session) ||
      updateCycle !== cycle ||
      cycle.running ||
      cycle.timer !== null ||
      !navigator.onLine ||
      pageHidden
    )
      return;
    cycle.timer = setTimeout(() => {
      cycle.timer = null;
      void runUpdateCycle(cycle);
    }, cycle.delay);
  }

  async function runUpdateCycle(cycle: UpdateCycle): Promise<void> {
    if (
      !isCurrentSession(cycle.session) ||
      updateCycle !== cycle ||
      !navigator.onLine ||
      pageHidden
    )
      return;
    const current = registration;
    cycle.running = true;
    cycle.attempts++;
    const active = navigator.serviceWorker.controller ?? current?.active;
    if (active) void prepareOffline(active, cycle.session);
    try {
      await update(cycle.session);
      if (updateCycle === cycle) cancelUpdateCycle();
    } catch (error) {
      if (!isCurrentSession(cycle.session) || updateCycle !== cycle) return;
      if (registration !== current) {
        cancelUpdateCycle();
        return;
      }
      const retryable =
        error instanceof Error && (error.name === "TypeError" || error.name === "NetworkError");
      const exhausted = cycle.attempts > UPDATE_RETRY_DELAYS_MS.length;
      // A single bounded, same-origin diagnostic per cycle. It never drives SW state.
      cycle.diagnostic ??= diagnoseWorkerScript(options.baseUrl, cycle.diagnosticAbort.signal);
      const diagnostic = await cycle.diagnostic;
      if (!isCurrentSession(cycle.session) || updateCycle !== cycle) return;
      if (registration !== current) {
        cancelUpdateCycle();
        return;
      }
      const usable = usableOfflineWorker();
      const details = {
        stage: PwaDiagnosticStage.Update,
        attempt: cycle.attempts,
        retry_exhausted: retryable && exhausted,
        usable_worker: usable,
        ...diagnostic,
      };
      if (!retryable || exhausted || !usable) report(error, details);
      else console.warn("pwa_update_retry", { ...diagnosticContext(), ...details });
      if (!retryable || exhausted) cancelUpdateCycle();
      else cycle.delay = UPDATE_RETRY_DELAYS_MS[cycle.attempts - 1];
    } finally {
      cycle.running = false;
      if (updateCycle === cycle) scheduleUpdate(cycle);
    }
  }

  function reconnected(expectedSession: number): void {
    if (!isCurrentSession(expectedSession) || !navigator.onLine || pageHidden) return;
    repairAttempts = new WeakSet();
    updateCycle ??= {
      session: expectedSession,
      attempts: 0,
      running: false,
      timer: null,
      delay: ONLINE_DEBOUNCE_MS,
      diagnostic: null,
      diagnosticAbort: new AbortController(),
    };
    // Repeated online notifications cannot reset the attempt budget or backoff.
    scheduleUpdate(updateCycle);
  }

  function disconnected(): void {
    if (!updateCycle) return;
    if (updateCycle.timer !== null) clearTimeout(updateCycle.timer);
    updateCycle.timer = null;
    updateCycle.diagnosticAbort.abort();
  }

  async function performRegistration(expectedSession: number): Promise<void> {
    if (!isCurrentSession(expectedSession)) return;
    if (!canRegisterDocument()) {
      registrationDeferred = true;
      return;
    }
    const startedAt = performance.now();
    let registered = false;
    if (!hasVerifiedController()) patch({ offlineStatus: PwaOfflineStatus.Preparing });
    clearPreparationTimeout();
    // A returning visit already has a controller; start() prepares from it and register may hang
    // harmlessly. Only budget activation when this tab still needs a worker to appear.
    if (!navigator.serviceWorker.controller) {
      preparationTimeout = setTimeout(() => {
        if (session !== expectedSession || disposed) return;
        patch({ offlineStatus: PwaOfflineStatus.Failed });
        const details: PwaDetails = {
          stage: registered ? PwaDiagnosticStage.Activation : PwaDiagnosticStage.Register,
          failure: PwaFailure.Timeout,
          timeout_ms: PREPARATION_TIMEOUT_MS,
          elapsed_ms: Math.round(performance.now() - startedAt),
        };
        const installing = registration?.installing;
        const waiting = registration?.waiting;
        const controller = navigator.serviceWorker.controller;
        // Still installing or waiting: precache can exceed the budget on slow networks / Safari.
        // Controller appeared while register hung: prepare from it and keep this as local noise.
        if (installing || waiting || controller) {
          if (controller) void prepareOffline(controller, expectedSession);
          warnActivationTimeout(details);
          return;
        }
        report(new Error("The offline application did not activate."), details);
      }, PREPARATION_TIMEOUT_MS);
    }
    try {
      const current = await navigator.serviceWorker.register(
        `${options.baseUrl}${SERVICE_WORKER_FILENAME}`,
        { updateViaCache: "none" },
      );
      if (session !== expectedSession || disposed) return;
      registered = true;
      invalidStateRegisterAttempts = 0;
      invalidStateRetryAt = null;
      registrationDeferred = false;
      // Registration network IO is complete; cache preparation has its own single-flight.
      // A detached registration must be replaceable even if that preparation is still pending.
      if (pendingRegistration?.session === expectedSession) pendingRegistration = null;
      registration = current;
      const updateFound = () => {
        if (session !== expectedSession || disposed) return;
        if (current.installing) observeWorker(current.installing, expectedSession);
      };
      current.addEventListener("updatefound", updateFound);
      removers.push(() => current.removeEventListener("updatefound", updateFound));
      updateFound();
      if (current.active) await prepareOffline(current.active, expectedSession);
      else if (!current.installing && !current.waiting) {
        clearPreparationTimeout();
        patch({ offlineStatus: PwaOfflineStatus.Failed });
        report(new Error("The offline application has no worker."), {
          stage: PwaDiagnosticStage.Activation,
          failure: PwaFailure.NoWorker,
        });
      }
      if (current.waiting) observeWorker(current.waiting, expectedSession);
    } catch (error) {
      if (session !== expectedSession || disposed) return;
      clearPreparationTimeout();
      // A failed refresh must not invalidate an already verified active controller.
      if (!hasVerifiedController()) patch({ offlineStatus: PwaOfflineStatus.Failed });
      const elapsed = Math.round(performance.now() - startedAt);
      if (isInvalidStateError(error) || pageHidden) {
        const attempt = ++invalidStateRegisterAttempts;
        const backoff = REGISTER_INVALID_STATE_BACKOFF_MS[attempt - 1];
        invalidStateRetryAt =
          backoff !== undefined ? performance.now() + backoff : Number.POSITIVE_INFINITY;
        registrationDeferred = backoff !== undefined;
        warnRegisterInvalidState(error, {
          stage: PwaDiagnosticStage.Register,
          elapsed_ms: elapsed,
          attempt,
          retry_exhausted: backoff === undefined,
        });
        return;
      }
      report(error, {
        stage: PwaDiagnosticStage.Register,
        elapsed_ms: elapsed,
      });
    }
  }

  function stopSession(): void {
    session++;
    cancelUpdateCycle();
    workerVersions = new WeakMap();
    pendingRegistration = null;
    pageHidden = false;
    registrationDeferred = false;
    invalidStateRegisterAttempts = 0;
    invalidStateRetryAt = null;
    cancelUpdate();
    verifiedWorker = null;
    clearPreparationTimeout();
    for (const remove of removers.splice(0)) remove();
    pendingPreparations = new WeakMap();
    repairAttempts = new WeakSet();
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      if (disposed) return () => {};
      // A stale build can hit a missing chunk wherever the worker is unavailable.
      if (chunkReferences++ === 0) window.addEventListener(CHUNK_LOAD_FAILED_EVENT, chunkEvent);
      let chunksStopped = false;
      const stopChunks = () => {
        if (chunksStopped) return;
        chunksStopped = true;
        if (--chunkReferences === 0)
          window.removeEventListener(CHUNK_LOAD_FAILED_EVENT, chunkEvent);
      };
      if (!supported || options.offlineEnabled === false) return stopChunks;
      references++;
      if (references === 1) {
        const currentSession = ++session;
        const controllerChanged = () => {
          cancelUpdateCycle();
          cancelUpdate();
          const controller = navigator.serviceWorker.controller;
          if (controller) void prepareOffline(controller, currentSession);
        };
        const online = () => reconnected(currentSession);
        const documentActive = () => {
          if (!isCurrentSession(currentSession) || !canRegisterDocument()) return;
          if (!registration && registrationDeferred) void register(currentSession);
          if (
            document.visibilityState !== VISIBLE_VISIBILITY_STATE ||
            state.offlineStatus !== PwaOfflineStatus.Failed
          )
            return;
          const worker = navigator.serviceWorker.controller ?? registration?.active;
          if (worker?.state === "activated") void prepareOffline(worker, currentSession);
        };
        const pageHide = () => {
          pageHidden = true;
          disconnected();
        };
        const pageShow = () => {
          pageHidden = false;
          documentActive();
        };
        navigator.serviceWorker.addEventListener("controllerchange", controllerChanged);
        navigator.serviceWorker.addEventListener("message", workerMessage);
        window.addEventListener("online", online);
        window.addEventListener("offline", disconnected);
        window.addEventListener("pagehide", pageHide);
        window.addEventListener("pageshow", pageShow);
        document.addEventListener("visibilitychange", documentActive);
        removers.push(() => {
          navigator.serviceWorker.removeEventListener("controllerchange", controllerChanged);
          navigator.serviceWorker.removeEventListener("message", workerMessage);
          window.removeEventListener("online", online);
          window.removeEventListener("offline", disconnected);
          window.removeEventListener("pagehide", pageHide);
          window.removeEventListener("pageshow", pageShow);
          document.removeEventListener("visibilitychange", documentActive);
        });
        // A returning visit already has a controller; prepare from it immediately so a slow
        // register() cannot leave offline Failed for the full activation budget.
        const existing = navigator.serviceWorker.controller;
        if (existing) void prepareOffline(existing, currentSession);
        void register(currentSession);
      }
      let stopped = false;
      return () => {
        if (stopped) return;
        stopped = true;
        stopChunks();
        references--;
        if (references === 0) stopSession();
      };
    },
    async install() {
      const current = prompt;
      if (!current) return PwaInstallOutcome.Unavailable;
      prompt = null;
      synchronizeInstallation();
      try {
        await current.prompt();
        const choice = await current.userChoice;
        if (choice.outcome === "accepted") installedInSession = true;
        return choice.outcome === "accepted"
          ? PwaInstallOutcome.Accepted
          : PwaInstallOutcome.Dismissed;
      } catch (error) {
        report(error, { stage: PwaDiagnosticStage.Install });
        throw error;
      } finally {
        synchronizeInstallation();
      }
    },
    async requestPersistentStorage() {
      if (!supported || options.offlineEnabled === false || !navigator.storage?.persist) return;
      try {
        if (!(await navigator.storage.persisted())) await navigator.storage.persist();
      } catch (error) {
        report(error, { stage: PwaDiagnosticStage.Persistence });
      }
    },
    dispose() {
      disposed = true;
      stopSession();
      window.removeEventListener(CHUNK_LOAD_FAILED_EVENT, chunkEvent);
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", installed);
      standalone.removeEventListener("change", synchronizeInstallation);
      windowControlsOverlay.removeEventListener("change", synchronizeInstallation);
      listeners.clear();
      prompt = null;
    },
  };
}
