/** Static pages share the UI package's generated Macintosh palette with the showcase. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ARTICLES } from "../content/articles/index.ts";
import { unlocalizedPath } from "../content/site/language.ts";
import { siteFooterGroups } from "../content/site/navigation.ts";
import { MOBILE_DOCUMENT_QUERY } from "../src/managers/public/document-contents-manager.ts";
import { renderPublicUi } from "./static-ui-renderer.ts";

const DESKTOP_PATTERN_ASSET_ROOT = fileURLToPath(
  new URL("../../../packages/ui/assets/patterns/macintosh/", import.meta.url),
);
interface PatternAsset {
  id: string;
  label: string;
  file: string;
  width: number;
  height: number;
  kind: string;
}
const DESKTOP_PATTERN_ASSETS = JSON.parse(
  readFileSync(resolve(DESKTOP_PATTERN_ASSET_ROOT, "catalog.json"), "utf8"),
) as readonly PatternAsset[];
const PATTERN_HASH_SEED = 2166136261;
const PATTERN_HASH_MULTIPLIER = 16777619;
function patternHash(value: string): number {
  let hash = PATTERN_HASH_SEED;
  for (const character of value)
    hash = Math.imul(hash ^ character.charCodeAt(0), PATTERN_HASH_MULTIPLIER);
  return hash >>> 0;
}

// Shuffle by canonical path once: current articles get distinct patterns, stable across renders.
const FIXED_COLOR_PATTERN_KIND = "color";
const colorPatterns = DESKTOP_PATTERN_ASSETS.filter(
  (pattern) => pattern.kind === FIXED_COLOR_PATTERN_KIND,
);
const shuffledPatterns = [...colorPatterns].sort(
  (left, right) => patternHash(left.id) - patternHash(right.id),
);
const articlePatterns = new Map(
  ARTICLES.map((article) => article.path)
    .sort((left, right) => patternHash(left) - patternHash(right) || left.localeCompare(right))
    .map((path, index) => [path, shuffledPatterns[index % shuffledPatterns.length].id]),
);
export function publicPattern(path: string): string {
  const originalPath = unlocalizedPath(path);
  return (
    articlePatterns.get(originalPath) ?? colorPatterns[patternHash(path) % colorPatterns.length].id
  );
}

const PATTERN_BY_ID = new Map(DESKTOP_PATTERN_ASSETS.map((pattern) => [pattern.id, pattern]));
const PUBLIC_PATTERN_PREFIX = "/theme/patterns/";
const usedPatternFiles = new Map<string, string>();

/** Single-pattern CSS rule for one page so pages do not ship all 125 desktop pattern rules. */
export function publicPatternStyle(patternId: string): string {
  const pattern = PATTERN_BY_ID.get(patternId);
  if (!pattern) return "";
  const url = `${PUBLIC_PATTERN_PREFIX}${pattern.file}`;
  usedPatternFiles.set(url, resolve(DESKTOP_PATTERN_ASSET_ROOT, pattern.file));
  return `<style>[data-ui-desktop-pattern]{background-repeat:repeat;image-rendering:pixelated}[data-ui-desktop-pattern="${pattern.id}"]{background-image:url("${url}");background-size:${pattern.width * 2}px ${pattern.height * 2}px}</style>`;
}

export function publicPatternResources(): Map<string, string> {
  for (const pattern of DESKTOP_PATTERN_ASSETS)
    usedPatternFiles.set(
      `${PUBLIC_PATTERN_PREFIX}${pattern.file}`,
      resolve(DESKTOP_PATTERN_ASSET_ROOT, pattern.file),
    );
  return usedPatternFiles;
}

export const GROWTH_DESKTOP_STYLE_PATH = "/theme/growth-desktop.css";
export const PUBLIC_HELP_ICON_PATH = "/theme/help.svg";
export const PUBLIC_LANGUAGE_ICON_PATH = "/theme/language.svg";
export function publicIconLink(label: string, href: string, variant = "folder"): string {
  return renderPublicUi("icon", { label, href, variant });
}
export function publicDesktopWindow(
  title: string,
  content: string,
  attributes = "",
  footer = "",
  heading = false,
): string {
  const props: Record<string, string | boolean> = {};
  for (const match of attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
    const key = match[1] === "class" ? "className" : match[1];
    props[key] = match[2] ?? true;
  }
  return renderPublicUi("window", { title, content, attributes: props, footer, heading });
}
export function publicDesktopNavigation(props: Record<string, unknown>): string {
  return renderPublicUi("navigation", props);
}
/** Third-party listing badges required by directory verification, appended below the footer. */
export const LISTING_BADGES_HTML = `<div data-site-listing-badges style="display:flex;align-items:center;flex-wrap:wrap;gap:16px;padding:16px 24px;border-top:1px solid var(--ui-color-line)"><style>[data-site-listing-badges]{justify-content:flex-end}@media(max-width:640px){[data-site-listing-badges]{justify-content:center}}</style>${[
  `<a href="https://saascity.io" target="_blank" rel="noopener"><img src="https://saascity.io/badges/featured-dark.svg" alt="Featured on SaaSCity" width="150" height="54" loading="lazy" decoding="async" /></a>`,
  `<a href="https://www.indietools.app/products/xprite" target="_blank" rel="noopener"><img src="https://www.indietools.app/badges/listed-on-indietools-light.png" alt="Listed on IndieTools" width="176" height="56" loading="lazy" decoding="async" /></a>`,
  `<a href="https://openhunts.com" target="_blank" title="OpenHunts Club"><img alt="OpenHunts Club Member" height="105" src="https://cdn.openhunts.com/badges/club.webp" style="width: 195px; height: auto;" width="486" loading="lazy" decoding="async" /></a>`,
].join("")}</div>`;

export function publicSiteFooter(language = "en"): string {
  return renderPublicUi("site-footer", {
    language,
    groups: siteFooterGroups(language),
  });
}
export function publicDesktopButton(href: string, label: string, className?: string): string {
  return renderPublicUi("button", { href, label, className });
}
export function publicNotFound(language: string): string {
  return renderPublicUi("not-found", { language });
}
/** Apply the theme once around server-composed page content. */
export function publicUiScope(content: string, language = "en"): string {
  return publicStaticPage(renderPublicUi("page", { content, language }));
}

/** Resolve appearance and active windows before the browser paints or React hydrates any island. */
function initializePublicPage(mobileDocumentQuery: string) {
  const DARK_APPEARANCE = "dark";
  const LIGHT_APPEARANCE = "light";
  const THEME_SCOPE_SELECTOR = "[data-ui-theme][data-ui-appearance]";
  const WORKSPACE_SELECTOR = "[data-ui-desktop-workspace],[data-public-desktop]";
  const WINDOW_SELECTOR = "[data-ui-desktop-window]";
  const PRIMARY_PRIORITY = "primary";
  const root = document.documentElement;
  const appearance =
    root.dataset.toolAppearance === DARK_APPEARANCE ? DARK_APPEARANCE : LIGHT_APPEARANCE;
  root.dataset.uiAppearance = appearance;
  for (const scope of document.querySelectorAll<HTMLElement>(THEME_SCOPE_SELECTOR))
    scope.dataset.uiAppearance = appearance;
  // Static panels aren't hydrated. Let native details report their current disclosure state.
  for (const summary of document.querySelectorAll("summary[aria-expanded]"))
    if (summary.closest("[data-public-desktop]")) summary.removeAttribute("aria-expanded");
  for (const contents of document.querySelectorAll<HTMLDetailsElement>(
    "details[data-public-contents]",
  ))
    contents.open = !window.matchMedia(mobileDocumentQuery).matches;
  for (const workspace of document.querySelectorAll(WORKSPACE_SELECTOR)) {
    const windows = Array.from(workspace.querySelectorAll<HTMLElement>(WINDOW_SELECTOR)).filter(
      (node) => node.closest(WORKSPACE_SELECTOR) === workspace,
    );
    const active =
      windows.find((node) => node.dataset.uiWindowPriority === PRIMARY_PRIORITY) ?? windows[0];
    for (const node of windows) node.dataset.uiWindowActive = String(node === active);
  }
}

export function publicPageStartupScript(): string {
  return `(${initializePublicPage.toString()})(${JSON.stringify(MOBILE_DOCUMENT_QUERY)})`;
}

function publicStaticPage(markup: string): string {
  return `${markup}<script>${publicPageStartupScript()}</script>`;
}

export function publicReaderScroll(content: string, language = "en"): string {
  return renderPublicUi("reader", { content, language });
}
export function publicStatus(label: string, trailing: string, href?: string): string {
  return renderPublicUi("status", { label, trailing, href });
}
export function publicRichText(content: string, attributes: Record<string, unknown> = {}): string {
  return renderPublicUi("rich-text", { content, attributes });
}
export function publicIndex(label: string, items: { label: string; href: string }[]): string {
  return renderPublicUi("index", { label, items });
}
export const PUBLIC_THEME_STYLE_PATH = "/theme/macintosh.css";
export const PUBLIC_THEME_ATTRIBUTES = 'data-ui-theme="macintosh" data-ui-appearance="light"';
export const PUBLIC_FONT_STYLE_PATH = "/theme/fonts.css";
export const PUBLIC_FONT_PATH = "/theme/chikarego2.woff2";
export const PUBLIC_MINI_FONT_PATH = "/theme/finderskeepers.woff2";
