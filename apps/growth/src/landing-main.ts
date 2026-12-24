let controlsPromise: Promise<void> | undefined;
function loadControls(): Promise<void> {
  return (controlsPromise ??= import("$/public-main").then((module) => module.publicControlsReady));
}

let heroPromise: Promise<void> | undefined;
const landingHero = document.querySelector<HTMLElement>("[data-landing-hero]");
if (landingHero && !landingHero.dataset.landingHeroConnected) {
  const connectHero = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || landingHero.dataset.landingHeroConnected) return;
    landingHero.dataset.landingHeroConnected = "true";
    void (heroPromise ??= import("$/adapters/landing/landing-hero").then(
      ({ connectLandingHero }) => {
        connectLandingHero(landingHero);
      },
    ));
  };
  landingHero.addEventListener("pointermove", connectHero, { once: true, passive: true });
}

// Hydrate SiteMenubar on first header interaction (hover/focus/click) or post-load idle
// so the landing page ships ~1.2 KB of JS while menus stay immediately responsive.
const header = document.querySelector<HTMLElement>("header");
if (header) {
  const triggerSelector = "button, [role='menuitem']";
  const wake = (event: Event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const trigger = target?.closest<HTMLElement>(triggerSelector) ?? null;
    const triggers = [...header.querySelectorAll<HTMLElement>(triggerSelector)];
    const triggerIndex = trigger ? triggers.indexOf(trigger) : -1;
    const shouldClick = event.type === "click";
    const shouldHover = event.type === "pointerenter";
    void loadControls().then(() => {
      if (triggerIndex < 0) return;
      const hydrated = header.querySelectorAll<HTMLElement>(triggerSelector)[triggerIndex];
      if (!hydrated) return;
      if (shouldClick) hydrated.click();
      else if (shouldHover) {
        hydrated.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
        hydrated.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      }
    });
  };
  for (const type of ["pointerenter", "pointerdown", "focusin", "click"] as const) {
    header.addEventListener(type, wake, { once: true, capture: true, passive: true });
  }
}

const IDLE_HYDRATE_TIMEOUT_MS = 2500;
const scheduleIdleHydration = () => {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => void loadControls(), { timeout: IDLE_HYDRATE_TIMEOUT_MS });
  } else {
    setTimeout(() => void loadControls(), 1500);
  }
};
if (document.readyState === "complete") scheduleIdleHydration();
else window.addEventListener("load", scheduleIdleHydration, { once: true });

if (import.meta.hot) import.meta.hot.on("public-ui:invalidate", () => location.reload());
