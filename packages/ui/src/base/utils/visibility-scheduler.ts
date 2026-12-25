/** Runs an interval only while the document is visible, pausing in background tabs. */
export function startVisibleInterval(callback: () => void, intervalMs: number): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  let timer: ReturnType<typeof window.setInterval> | null = null;
  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
  const start = () => {
    if (timer !== null || document.hidden) return;
    timer = window.setInterval(callback, intervalMs);
  };
  const visibility = () => {
    if (document.hidden) stop();
    else start();
  };
  document.addEventListener("visibilitychange", visibility);
  start();
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    stop();
  };
}
