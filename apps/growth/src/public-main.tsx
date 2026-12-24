import { useLayoutEffect, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot } from "react-dom/client";

import { PublicNavigation } from "$/components/public/public-navigation";
import type { DocumentContentsManager } from "$/managers/public/document-contents-manager";
import { DesktopProvider } from "@xprite/site-shell";
import { createBrowserDesktop } from "@xprite/site-shell/browser";
import { createBrowserSiteTelemetry } from "@xprite/site-shell/telemetry/browser";
import { macintoshPublicTheme, UiColorScheme } from "@xprite/ui";
import { loadThemeSnapshot } from "@xprite/ui/assets";
import { connectWindowWorkspace, installPageFragmentContainment } from "@xprite/ui/utils";

createBrowserSiteTelemetry({
  production: import.meta.env.PROD,
  token: import.meta.env.VITE_POSTHOG_PROJECT_TOKEN ?? "",
  region: import.meta.env.VITE_POSTHOG_REGION ?? "US",
  apiHost: import.meta.env.VITE_POSTHOG_API_HOST,
  version: __XPRITE_VERSION__,
  release: __XPRITE_RELEASE__,
  captureLinks: true,
});

const DOCUMENT_SCROLL_CONTROLS = "[data-public-reader-scroll]";
const DEFAULT_BRAND_IMAGE = "/menu-icon.svg";

function withViteBase(path: string): string {
  const base = import.meta.env.BASE_URL;
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith(base)) return path;
  return `${base}${path.slice(1)}`;
}

function PublicControlsReady() {
  useLayoutEffect(() => {
    document.documentElement.dataset.publicControlsReady = "true";
    return () => {
      delete document.documentElement.dataset.publicControlsReady;
    };
  }, []);
  return null;
}

/** Enhance static content with the same controls as React pages; links work without JavaScript. */
async function mountPublicControls() {
  for (const workspace of document.querySelectorAll<HTMLElement>("[data-public-desktop]")) {
    for (const layer of workspace.querySelectorAll<HTMLElement>(
      "[data-public-sidebar], [data-public-reading-stack]",
    ))
      layer.setAttribute("data-ui-desktop-layer", "true");
    connectWindowWorkspace(workspace, { staticWindowShade: true });
  }
  const desktop = createBrowserDesktop();
  const colorScheme =
    document.querySelector<HTMLElement>("[data-ui-theme][data-ui-appearance]")?.dataset
      .uiAppearance === "dark"
      ? UiColorScheme.Dark
      : UiColorScheme.Light;
  const islands = [
    ...document.querySelectorAll<HTMLElement>(
      '[data-public-island="index"], [data-public-island="navigation"], [data-public-island="features"], [data-public-island="article-diagram"]',
    ),
  ];
  const scrollViewports = [...document.querySelectorAll<HTMLElement>(DOCUMENT_SCROLL_CONTROLS)];
  const hasFeatures = islands.some((island) => island.dataset.publicIsland === "features");
  const hasDiagram = islands.some((island) => island.dataset.publicIsland === "article-diagram");
  const hasIndex = islands.some((island) => island.dataset.publicIsland === "index");
  const [theme, featuresMod, diagramMod, indexMod, documentNavMod] = await Promise.all([
    loadThemeSnapshot(colorScheme, macintoshPublicTheme),
    hasFeatures ? import("$/components/features/feature-directory") : Promise.resolve(null),
    hasDiagram ? import("$/components/articles/article-diagram") : Promise.resolve(null),
    hasIndex
      ? Promise.all([
          import("$/components/public/public-index"),
          import("$/managers/public/document-contents-manager"),
        ])
      : Promise.resolve(null),
    scrollViewports.length > 0
      ? import("$/adapters/public/document-navigation")
      : Promise.resolve(null),
  ]);
  const language = document.documentElement.lang;
  let contents: DocumentContentsManager | undefined;
  for (const island of islands) {
    const props = JSON.parse(island.dataset.publicProps ?? "{}");
    let element: ReactNode = null;
    if (island.dataset.publicIsland === "navigation") {
      const brandImage =
        typeof props.brandImage === "string" ? props.brandImage : DEFAULT_BRAND_IMAGE;
      props.brandImage = withViteBase(brandImage);
      element = <PublicNavigation {...props} />;
    } else if (island.dataset.publicIsland === "features" && featuresMod) {
      for (const group of props.groups ?? [])
        for (const item of group.items ?? []) {
          if (item.media?.src) item.media = { ...item.media, src: withViteBase(item.media.src) };
          if (item.media?.animationSrc)
            item.media = { ...item.media, animationSrc: withViteBase(item.media.animationSrc) };
          if (typeof item.contentHtml === "string")
            item.contentHtml = item.contentHtml.replace(
              /(src|srcset)="(\/[^"]*)"/g,
              (_match: string, attribute: string, path: string) =>
                `${attribute}="${withViteBase(path)}"`,
            );
        }
      const { FeatureDirectory } = featuresMod;
      element = <FeatureDirectory {...props} />;
    } else if (island.dataset.publicIsland === "article-diagram" && diagramMod) {
      const { PublicArticleDiagram } = diagramMod;
      element = <PublicArticleDiagram {...props} />;
    } else if (island.dataset.publicIsland === "index" && indexMod) {
      const [{ PublicIndex }, { DocumentContentsManager }] = indexMod;
      if (island.closest("[data-public-contents]"))
        contents = new DocumentContentsManager(
          props.items.map((item: { href: string }) => item.href),
        );
      element = <PublicIndex {...props} contents={contents} />;
    }
    if (!element) continue;
    hydrateRoot(
      island,
      <DesktopProvider
        manager={desktop}
        theme={macintoshPublicTheme}
        language={language}
        initialTheme={theme}
        preloadArtwork={false}
        scope={false}
        cursorVariables={false}
      >
        {element}
      </DesktopProvider>,
      {
        identifierPrefix: island.dataset.publicIdentifier,
        onRecoverableError(error) {
          island.dataset.publicHydrationError = String(error);
          console.error(error);
        },
      },
    );
  }
  installPageFragmentContainment(document);
  if (documentNavMod) {
    for (const viewport of scrollViewports)
      documentNavMod.connectDocumentNavigation(
        viewport,
        viewport.closest("[data-public-document]") ? contents : undefined,
      );
  }
  const host = document.createElement("div");
  host.style.display = "contents";
  document.body.append(host);
  flushSync(() => {
    createRoot(host).render(
      <DesktopProvider
        manager={desktop}
        theme={macintoshPublicTheme}
        initialTheme={theme}
        language={language}
        preloadArtwork={false}
        scope={false}
        cursorVariables={false}
        documentTheme
      >
        <PublicControlsReady />
      </DesktopProvider>,
    );
  });
}

export const publicControlsReady = mountPublicControls();

const landingHero = document.querySelector<HTMLElement>("[data-landing-hero]");
if (landingHero && !landingHero.dataset.landingHeroConnected) {
  landingHero.dataset.landingHeroConnected = "true";
  void import("$/adapters/landing/landing-hero").then(({ connectLandingHero }) =>
    connectLandingHero(landingHero),
  );
}

// Static document scopes carry inline tokens that CSS-only HMR cannot replace.
if (import.meta.hot) import.meta.hot.on("public-ui:invalidate", () => location.reload());
