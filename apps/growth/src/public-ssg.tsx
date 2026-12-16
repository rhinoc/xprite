import { renderToString } from "react-dom/server";

export { articleStyleClasses } from "$/components/articles/article-styles";
export { landingStylesheet } from "$/components/landing/landing-palette";

import { pageScrollLabel } from "$content/site/language";

import { PublicArticleDiagram } from "$/components/articles/article-diagram";
import { FeatureDirectory } from "$/components/features/feature-directory";
import { Landing } from "$/components/landing/landing";
import { PublicNotFound } from "$/components/public/not-found";
import { PublicImage, type PublicImageProps } from "$/components/public/public-image";
import {
  PublicWindow,
  PublicNavigation,
  PublicIcon,
  PublicButton,
  PublicRichText,
  PublicIndex,
  PublicHtml,
  PublicStatus,
  PublicFooter,
  PublicReaderScroll,
  type PublicWindowProps,
  type PublicNavigationProps,
} from "$/components/public/static-ui";
import { DesktopProvider, DesktopManager, DesktopAppearance } from "@xprite/site-shell";
import {
  macintoshTheme,
  ScrollArea,
  ScrollAreaTarget,
  ScrollbarRendering,
  UiColorScheme,
  useUi,
} from "@xprite/ui";
import { loadUiThemeSnapshot } from "@xprite/ui/assets";
import { cursorScopeStyle } from "@xprite/ui/cursor";

import "$/components/public/desktop.module.css";

function publicImageProps(props: Record<string, unknown>): PublicImageProps {
  const { src, alt, width, height } = props;
  if (
    typeof src !== "string" ||
    typeof alt !== "string" ||
    typeof width !== "number" ||
    typeof height !== "number"
  )
    throw new TypeError("Public image markup requires a source, alt text, width and height.");
  return {
    src,
    alt,
    width,
    height,
    ...(typeof props.displayWidth === "number" ? { displayWidth: props.displayWidth } : {}),
    ...(typeof props.animationSrc === "string" ? { animationSrc: props.animationSrc } : {}),
    ...(typeof props.framed === "boolean" ? { framed: props.framed } : {}),
  };
}

function windowProps(props: Record<string, unknown>): PublicWindowProps {
  if (typeof props.title !== "string" || typeof props.content !== "string")
    throw new TypeError("Public window markup requires a title and content.");
  return { ...props, title: props.title, content: props.content };
}

function navigationLink(value: unknown): PublicNavigationProps["links"][number] {
  if (
    typeof value !== "object" ||
    value === null ||
    !("label" in value) ||
    typeof value.label !== "string" ||
    !("href" in value) ||
    typeof value.href !== "string"
  )
    throw new TypeError("Public navigation links require a label and URL.");
  return { ...value, label: value.label, href: value.href };
}

function navigationProps(props: Record<string, unknown>): PublicNavigationProps {
  if (
    typeof props.label !== "string" ||
    typeof props.brandLabel !== "string" ||
    typeof props.brandHref !== "string" ||
    !Array.isArray(props.links)
  )
    throw new TypeError("Public navigation markup requires labels, a brand URL and links.");
  return {
    ...props,
    label: props.label,
    brandLabel: props.brandLabel,
    brandHref: props.brandHref,
    links: props.links.map(navigationLink),
  };
}

/** Cursor variables for the page stylesheet; fragments omit them so each one stays small. */
export function publicCursorVariables(artworkUrl: (svg: string) => string) {
  return cursorScopeStyle({ theme: macintoshTheme, artworkUrl }) as Record<string, string>;
}

function captureThemeTokens(
  appearance: DesktopAppearance.Light | DesktopAppearance.Dark,
  initialTheme: Awaited<ReturnType<typeof loadUiThemeSnapshot>>,
): Record<string, string> {
  let captured: Record<string, string | undefined> = {};
  function Capture() {
    captured = useUi().tokens;
    return null;
  }
  renderToString(
    <DesktopProvider
      manager={new DesktopManager(undefined, { appearance })}
      theme={macintoshTheme}
      language="en"
      initialTheme={initialTheme}
      preloadArtwork={false}
      scope={false}
      cursorVariables={false}
    >
      <Capture />
    </DesktopProvider>,
  );
  return Object.fromEntries(
    Object.entries(captured).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

function formatDeclarations(entries: readonly [string, string][]): string {
  return entries.map(([name, value]) => `${name}:${value}`).join(";");
}

/**
 * Shared stylesheet for the page theme scope in both appearances. Using the `div` type selector
 * keeps specificity above `macintosh-site.css` while leaving `<html data-ui-theme>` untouched,
 * matching `<ThemeScope>` without duplicating page markup in a `<template>` or inlining tokens.
 */
function buildThemeStylesheet(
  lightTokens: Record<string, string>,
  darkTokens: Record<string, string>,
): string {
  const shared: [string, string][] = [];
  const lightOnly: [string, string][] = [];
  const darkOnly: [string, string][] = [];
  for (const name of new Set([...Object.keys(lightTokens), ...Object.keys(darkTokens)])) {
    const light = lightTokens[name];
    const dark = darkTokens[name];
    if (light !== undefined && light === dark) {
      shared.push([name, light]);
    } else {
      if (light !== undefined) lightOnly.push([name, light]);
      if (dark !== undefined) darkOnly.push([name, dark]);
    }
  }
  const lightSelector = `div[data-ui-theme="${macintoshTheme.id}"][data-ui-appearance="${UiColorScheme.Light}"]`;
  const darkSelector = `div[data-ui-theme="${macintoshTheme.id}"][data-ui-appearance="${UiColorScheme.Dark}"]`;
  const rules: string[] = [];
  if (shared.length) rules.push(`${lightSelector},${darkSelector}{${formatDeclarations(shared)}}`);
  if (lightOnly.length) rules.push(`${lightSelector}{${formatDeclarations(lightOnly)}}`);
  if (darkOnly.length) rules.push(`${darkSelector}{${formatDeclarations(darkOnly)}}`);
  return rules.join("\n");
}

export async function preparePublicUi() {
  const themes = {
    [UiColorScheme.Light]: await loadUiThemeSnapshot(UiColorScheme.Light, macintoshTheme),
    [UiColorScheme.Dark]: await loadUiThemeSnapshot(UiColorScheme.Dark, macintoshTheme),
  };
  const themeStylesheet = buildThemeStylesheet(
    captureThemeTokens(DesktopAppearance.Light, themes[UiColorScheme.Light]),
    captureThemeTokens(DesktopAppearance.Dark, themes[UiColorScheme.Dark]),
  );
  const render = (
    kind:
      | "window"
      | "not-found"
      | "icon"
      | "image"
      | "navigation"
      | "button"
      | "rich-text"
      | "article-diagram"
      | "index"
      | "page"
      | "reader"
      | "landing"
      | "site-footer"
      | "features"
      | "status",
    props: Record<string, unknown>,
    appearance: "light" | "dark" = "light",
  ) => {
    const colorScheme = appearance === "dark" ? UiColorScheme.Dark : UiColorScheme.Light;
    const content =
      kind === "landing" ? (
        <Landing language={String(props.language)} />
      ) : kind === "reader" ? (
        <PublicReaderScroll {...(props as Parameters<typeof PublicReaderScroll>[0])} />
      ) : kind === "image" ? (
        <PublicImage {...publicImageProps(props)} />
      ) : kind === "features" ? (
        <FeatureDirectory {...(props as Parameters<typeof FeatureDirectory>[0])} />
      ) : kind === "site-footer" ? (
        <PublicFooter {...(props as Parameters<typeof PublicFooter>[0])} />
      ) : kind === "article-diagram" ? (
        <PublicArticleDiagram {...(props as Parameters<typeof PublicArticleDiagram>[0])} />
      ) : kind === "not-found" ? (
        <PublicNotFound {...(props as Parameters<typeof PublicNotFound>[0])} />
      ) : kind === "status" ? (
        <PublicStatus {...(props as Parameters<typeof PublicStatus>[0])} />
      ) : kind === "page" ? (
        <div
          data-ui-theme={macintoshTheme.id}
          data-ui-appearance={colorScheme}
          style={{ display: "contents", color: "var(--xse-text)" }}
        >
          <ScrollArea
            target={ScrollAreaTarget.Page}
            scrollbarRendering={ScrollbarRendering.Browser}
            aria-label={pageScrollLabel(String(props.language))}
          >
            <PublicHtml html={String(props.content)} />
          </ScrollArea>
        </div>
      ) : kind === "rich-text" ? (
        <PublicRichText {...(props as Parameters<typeof PublicRichText>[0])} />
      ) : kind === "index" ? (
        <PublicIndex {...(props as Parameters<typeof PublicIndex>[0])} />
      ) : kind === "window" ? (
        <PublicWindow {...windowProps(props)} />
      ) : kind === "icon" ? (
        <PublicIcon {...(props as Parameters<typeof PublicIcon>[0])} />
      ) : kind === "button" ? (
        <PublicButton {...(props as Parameters<typeof PublicButton>[0])} />
      ) : (
        <PublicNavigation {...navigationProps(props)} />
      );
    const scope = (
      <DesktopProvider
        manager={
          new DesktopManager(undefined, {
            appearance: appearance === "dark" ? DesktopAppearance.Dark : DesktopAppearance.Light,
          })
        }
        theme={macintoshTheme}
        language={typeof props.language === "string" ? props.language : "en"}
        initialTheme={themes[colorScheme]}
        preloadArtwork={false}
        scope={false}
        cursorVariables={false}
      >
        {content}
      </DesktopProvider>
    );
    const identifierPrefix = `public-${kind}-${String(props.label ?? "").replace(/[^a-z0-9]/gi, "-")}-`;
    return renderToString(
      kind === "index" ||
        kind === "navigation" ||
        kind === "site-footer" ||
        kind === "features" ||
        kind === "article-diagram" ? (
        <div
          style={{ display: "contents" }}
          data-public-island={kind}
          data-public-props={JSON.stringify(props)}
          data-public-identifier={identifierPrefix}
        >
          {scope}
        </div>
      ) : (
        scope
      ),
      { identifierPrefix },
    );
  };
  return { render, themeStylesheet };
}
