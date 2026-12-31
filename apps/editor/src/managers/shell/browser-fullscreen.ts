import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

type DocumentWithWebkitFullscreen = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type ElementWithWebkitFullscreen = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

const FULLSCREEN_CHANGE_EVENTS = ["fullscreenchange", "webkitfullscreenchange"] as const;

function fullscreenElement(): Element | null {
  if (typeof document === "undefined") return null;
  return (
    document.fullscreenElement ??
    (document as DocumentWithWebkitFullscreen).webkitFullscreenElement ??
    null
  );
}

/** Safe-area shell preferred so fullscreen retains status-bar and home-indicator insets. */
export function browserFullscreenTarget(
  rootDocument:
    | Pick<Document, "querySelector" | "documentElement">
    | null
    | undefined = typeof document === "undefined" ? undefined : document,
): HTMLElement | null {
  if (!rootDocument) return null;
  return (
    rootDocument.querySelector<HTMLElement>(".xse-safe-area") ??
    rootDocument.querySelector<HTMLElement>(".xse-root") ??
    rootDocument.documentElement
  );
}

function isBrowserFullscreen(): boolean {
  return fullscreenElement() != null;
}

function subscribeBrowserFullscreen(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof document !== "undefined" && listeners.size === 1) {
    for (const event of FULLSCREEN_CHANGE_EVENTS) document.addEventListener(event, notify);
  }
  return () => {
    listeners.delete(listener);
    if (typeof document !== "undefined" && listeners.size === 0) {
      for (const event of FULLSCREEN_CHANGE_EVENTS) document.removeEventListener(event, notify);
    }
  };
}

async function enterBrowserFullscreen(): Promise<void> {
  if (typeof document === "undefined" || fullscreenElement()) return;
  const target = browserFullscreenTarget() as ElementWithWebkitFullscreen | null;
  const request = target?.requestFullscreen ?? target?.webkitRequestFullscreen;
  if (!target || !request) return;
  try {
    await request.call(target);
  } catch {
    // User gesture / permissions / unsupported — leave state unchanged.
  }
}

async function exitBrowserFullscreen(): Promise<void> {
  if (typeof document === "undefined" || !fullscreenElement()) return;
  const exit =
    document.exitFullscreen ?? (document as DocumentWithWebkitFullscreen).webkitExitFullscreen;
  if (!exit) return;
  try {
    await exit.call(document);
  } catch {
    // Ignore exit failures (already left fullscreen, etc.).
  }
}

export async function toggleBrowserFullscreen(): Promise<void> {
  if (isBrowserFullscreen()) await exitBrowserFullscreen();
  else await enterBrowserFullscreen();
}

export function useBrowserFullscreen(): boolean {
  return useSyncExternalStore(subscribeBrowserFullscreen, isBrowserFullscreen, () => false);
}
