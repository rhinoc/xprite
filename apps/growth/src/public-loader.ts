let controlsPromise: Promise<void> | undefined;
function loadControls(): Promise<void> {
  return (controlsPromise ??= import("$/public-main").then((module) => module.publicControlsReady));
}

const INTERACTIVE_SELECTOR =
  "[data-public-island], [data-public-reader-scroll], [data-public-desktop]";
const TRIGGER_SELECTOR = "button, [role='menuitem'], [role='option'], a";

// Hydrate public page islands immediately on first user intent (hover/focus/click/key) or on
// post-load idle so SEO content pages ship ~1.4 KB of initial JS without delaying interaction.
const wakeOnIntent = (event: Event) => {
  if (document.documentElement.hasAttribute("data-public-controls-ready")) return;
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (!target) return;
  const island = target.closest<HTMLElement>("[data-public-island]");
  if (!island && !target.closest(INTERACTIVE_SELECTOR)) return;
  const trigger = island ? target.closest<HTMLElement>(TRIGGER_SELECTOR) : null;
  const triggers = island ? [...island.querySelectorAll<HTMLElement>(TRIGGER_SELECTOR)] : [];
  const triggerIndex = trigger ? triggers.indexOf(trigger) : -1;
  const shouldClick = event.type === "click" && trigger?.tagName === "BUTTON";
  const shouldHover =
    event.type === "pointerenter" && island?.dataset.publicIsland === "navigation";
  void loadControls().then(() => {
    if (!island || triggerIndex < 0) return;
    const hydrated = island.querySelectorAll<HTMLElement>(TRIGGER_SELECTOR)[triggerIndex];
    if (!hydrated) return;
    if (shouldClick) hydrated.click();
    else if (shouldHover) {
      hydrated.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
      hydrated.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    }
  });
};

for (const type of ["pointerenter", "pointerdown", "focusin", "keydown", "click"] as const) {
  document.addEventListener(type, wakeOnIntent, { capture: true, passive: true });
}

const IDLE_HYDRATE_TIMEOUT_MS = 1200;
const scheduleIdleHydration = () => {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => void loadControls(), { timeout: IDLE_HYDRATE_TIMEOUT_MS });
  } else {
    setTimeout(() => void loadControls(), 300);
  }
};
if (document.readyState === "complete") scheduleIdleHydration();
else window.addEventListener("load", scheduleIdleHydration, { once: true });

if (import.meta.hot) import.meta.hot.on("public-ui:invalidate", () => location.reload());
