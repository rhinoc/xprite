import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { beforeAll, describe, it } from "vitest";

import { ARTICLE_PATHS } from "../content/articles/index.ts";
import { SHOWCASE_PAGES } from "../content/showcase/pages.ts";
import { DOCUMENT_PAGES } from "../content/site/pages.ts";
import { articleHtml } from "./pages/article-pages.ts";
import { documentHtml } from "./pages/document-pages.ts";
import { GUIDES, guideHtml } from "./pages/guide-pages.ts";
import { publicPageStartupScript } from "./public-theme.ts";
import { applyShowcaseSearchMetadata } from "./seo/showcase-seo.ts";
import { createPublicUiRenderer } from "./static-ui-renderer.ts";

const GROWTH_ROOT = fileURLToPath(new URL("../", import.meta.url));
const H1_OPEN_PATTERN = /<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi;
const DARK_TEMPLATE_PATTERN = /<template\b[^>]*data-public-ui-dark/gi;

interface StubElement {
  tagName: string;
  open: boolean;
  removeAttribute(name: string): void;
  attributes: Record<string, string>;
  dataset: Record<string, string>;
  textContent: string;
  children: StubElement[];
  parent: StubElement | null;
  closest(selector: string): StubElement | null;
  querySelectorAll(selector: string): StubElement[];
}

function camelCase(name: string): string {
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function parseAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of source.matchAll(/([\w:-]+)(?:\s*=\s*"([^"]*)")?/g)) {
    attributes[match[1]] = match[2] ?? "";
  }
  return attributes;
}

function matchesSingleSelector(element: StubElement, selector: string): boolean {
  const trimmed = selector.trim();
  const tagMatch = trimmed.match(/^[a-z0-9-]+/i);
  if (tagMatch && element.tagName !== tagMatch[0].toLowerCase()) return false;
  for (const attrMatch of trimmed.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
    const [, name, value] = attrMatch;
    if (!(name in element.attributes)) return false;
    if (value !== undefined && element.attributes[name] !== value) return false;
  }
  return true;
}

function matchesSelectorList(element: StubElement, selectorList: string): boolean {
  return selectorList.split(",").some((part) => matchesSingleSelector(element, part));
}

function makeElement(
  tagName: string,
  attributes: Record<string, string>,
  parent: StubElement | null,
  textContent = "",
): StubElement {
  const dataset = new Proxy<Record<string, string>>(
    {},
    {
      get(_target, prop: string) {
        const attr = `data-${prop.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
        return attributes[attr];
      },
      set(_target, prop: string, value: string) {
        const attr = `data-${prop.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
        attributes[attr] = String(value);
        return true;
      },
    },
  );
  const element: StubElement = {
    tagName: tagName.toLowerCase(),
    get open() {
      return "open" in attributes;
    },
    set open(value) {
      if (value) attributes.open = "";
      else delete attributes.open;
    },
    removeAttribute(name) {
      delete attributes[name];
    },
    attributes,
    dataset,
    textContent,
    children: [],
    parent,
    closest(selector) {
      let current: StubElement | null = element;
      while (current) {
        if (matchesSelectorList(current, selector)) return current;
        current = current.parent;
      }
      return null;
    },
    querySelectorAll(selector) {
      const result: StubElement[] = [];
      const visit = (node: StubElement) => {
        for (const child of node.children) {
          if (matchesSelectorList(child, selector)) result.push(child);
          visit(child);
        }
      };
      visit(element);
      return result;
    },
  };
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith("data-")) dataset[camelCase(name.slice(5))] = value;
  }
  return element;
}

/** Minimal HTML tree builder for exercising `publicPageStartupScript()` in Node. */
function buildStubDocument(html: string) {
  const htmlMatch = html.match(/<html\b([^>]*)>/i);
  assert.ok(htmlMatch, "Expected <html> element");
  const documentElement = makeElement("html", parseAttributes(htmlMatch[1]), null);
  const bodyMatch = html.match(/<body\b([^>]*)>([\s\S]*?)<\/body>/i);
  assert.ok(bodyMatch, "Expected <body> element");
  const body = makeElement("body", parseAttributes(bodyMatch[1]), documentElement);
  documentElement.children.push(body);

  const voidTags = new Set([
    "area",
    "base",
    "br",
    "col",
    "embed",
    "hr",
    "img",
    "input",
    "link",
    "meta",
    "param",
    "source",
    "track",
    "wbr",
  ]);
  const stack: StubElement[] = [body];
  const bodySource = bodyMatch[2]
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  for (const token of bodySource.matchAll(/<(\/?)([a-z0-9-]+)([^>]*)>|([^<]+)/gi)) {
    const [, closing, rawTag, rawAttrs, text] = token;
    if (text) {
      stack.at(-1)!.textContent += text;
      continue;
    }
    const tag = rawTag.toLowerCase();
    if (closing) {
      for (let index = stack.length - 1; index > 0; index -= 1) {
        if (stack[index].tagName === tag) {
          const closed = stack.splice(index);
          if (closed.length && stack.length) {
            stack.at(-1)!.textContent += closed[0].textContent;
          }
          break;
        }
      }
      continue;
    }
    const parent = stack.at(-1)!;
    const element = makeElement(tag, parseAttributes(rawAttrs), parent);
    parent.children.push(element);
    if (!voidTags.has(tag) && !rawAttrs.trimEnd().endsWith("/")) {
      stack.push(element);
    }
  }

  return {
    documentElement,
    querySelectorAll(selector: string) {
      const results: StubElement[] = [];
      if (matchesSelectorList(documentElement, selector)) results.push(documentElement);
      results.push(...documentElement.querySelectorAll(selector));
      return results;
    },
  };
}

function runStartup(html: string, toolAppearance: "light" | "dark", mobile = false) {
  const stubDocument = buildStubDocument(html);
  stubDocument.documentElement.dataset.toolAppearance = toolAppearance;
  const run = new Function("document", "window", publicPageStartupScript());
  run(stubDocument, {
    matchMedia(query: string) {
      assert.equal(query, "(max-width: 640px)");
      return { matches: mobile };
    },
  });
  return stubDocument;
}

describe("public static UI rendering", () => {
  let ui: Awaited<ReturnType<typeof createPublicUiRenderer>>;
  let showcaseTemplate: string;

  beforeAll(async () => {
    ui = await createPublicUiRenderer();
    showcaseTemplate = readFileSync(resolve(GROWTH_ROOT, "showcase/index.html"), "utf8");
  });

  it("collapse only the contents on mobile before the index hydrates", () => {
    for (const html of [
      guideHtml(GUIDES[1], true),
      documentHtml("/zh-CN/privacy/", true),
      articleHtml("/zh-CN/compare/phone-pixel-art-editors/", true),
    ]) {
      for (const mobile of [true, false]) {
        const doc = runStartup(html, "light", mobile);
        const [contents] = doc.querySelectorAll("details[data-public-contents]");
        assert.equal(contents.open, !mobile);
        assert.equal(contents.querySelectorAll('div[data-public-island="index"]').length, 1);
        assert.equal(contents.querySelectorAll("summary[aria-expanded]").length, 0);
        assert.equal(doc.querySelectorAll("details[data-public-document]")[0].open, true);
        for (const related of doc.querySelectorAll("details[data-public-related-window]"))
          assert.equal(related.open, false);
      }
    }
  });

  it("emit a single <h1> and no dark <template> on every guide, document, article and showcase page", () => {
    const pages: { path: string; html: string }[] = [
      ...GUIDES.map((guide) => ({ path: guide.path, html: guideHtml(guide, true) })),
      ...DOCUMENT_PAGES.map((page) => ({ path: page.path, html: documentHtml(page.path, true) })),
      ...ARTICLE_PATHS.map((path) => ({ path, html: articleHtml(path, true) })),
      ...Object.keys(SHOWCASE_PAGES).map((language) => ({
        path: SHOWCASE_PAGES[language as keyof typeof SHOWCASE_PAGES].path,
        html: applyShowcaseSearchMetadata(
          showcaseTemplate,
          language as keyof typeof SHOWCASE_PAGES,
          true,
        ),
      })),
    ];

    assert.ok(pages.length > 0);
    for (const { path, html } of pages) {
      const headings = [...html.matchAll(H1_OPEN_PATTERN)];
      assert.equal(headings.length, 1, `${path} should contain exactly one <h1>`);
      assert.equal(
        [...html.matchAll(DARK_TEMPLATE_PATTERN)].length,
        0,
        `${path} should not emit <template data-public-ui-dark>`,
      );
    }
  });

  it("place both light and dark ThemeScope tokens in the shared stylesheet and keep light/dark inner markup identical", async () => {
    assert.match(
      ui.css,
      /\[data-ui-theme="macintosh"\]\[data-ui-appearance="light"\][^}]*--ui-color-ink:#000000/,
    );
    assert.match(
      ui.css,
      /\[data-ui-theme="macintosh"\]\[data-ui-appearance="dark"\][^}]*--ui-color-ink:#ffffff/,
    );
    assert.match(
      ui.css,
      /\[data-ui-theme="macintosh"\]\[data-ui-appearance="light"\],\[data-ui-theme="macintosh"\]\[data-ui-appearance="dark"\][^}]*--ui-panel-utility-line-height:8px/,
    );

    const prepared = await ui.renderer.preparePublicUi();
    const cases: [Parameters<typeof prepared.render>[0], Record<string, unknown>][] = [
      ["page", { content: "<main><h1>Title</h1></main>", language: "en" }],
      ["window", { title: "Features", content: "<p>Body</p>", heading: true, language: "en" }],
      ["landing", { language: "en" }],
      ["not-found", { language: "en" }],
      ["site-footer", { language: "en" }],
      ["icon", { label: "Features", href: "/features/", variant: "folder", language: "en" }],
      ["button", { href: "/editor", label: "Open editor", language: "en" }],
      ["rich-text", { content: "<h1>Heading</h1><p>Copy</p>", language: "en" }],
      [
        "index",
        { label: "On this page", items: [{ label: "Intro", href: "#intro" }], language: "en" },
      ],
      ["reader", { content: "<article><h1>Doc</h1></article>", language: "en" }],
      [
        "status",
        { label: "Compare", trailing: "Updated: 2026-01-01", href: "/compare/", language: "en" },
      ],
      [
        "navigation",
        {
          label: "Website navigation",
          brandLabel: "Xprite",
          brandHref: "/about/",
          links: [],
          language: "en",
        },
      ],
    ];
    for (const [kind, props] of cases) {
      const light = prepared.render(kind, props, "light");
      const dark = prepared.render(kind, props, "dark");
      if (kind === "page") {
        assert.equal(
          light.replace('data-ui-appearance="light"', 'data-ui-appearance="dark"'),
          dark,
          `page markup should differ only in data-ui-appearance`,
        );
      } else {
        assert.equal(light, dark, `${kind} markup should be identical in light and dark mode`);
      }
    }
  });

  it("switch appearance and preserve the single <h1> with its attributes in both light and dark modes", () => {
    const samples = [
      {
        path: "/help/",
        html: guideHtml(GUIDES[0], true),
        expectedAttr: ["id", "user-guide"],
      },
      {
        path: "/zh-CN/help/",
        html: guideHtml(GUIDES[1], true),
        expectedAttr: ["id", "使用指南"],
      },
      {
        path: "/about/how-it-works/",
        html: documentHtml("/about/how-it-works/", true),
        expectedAttr: ["id", "how-xprite-works"],
      },
      {
        path: "/features/",
        html: documentHtml("/features/", true),
        expectedAttr: ["data-public-window-heading", "true"],
      },
      {
        path: "/compare/",
        html: articleHtml("/compare/", true),
        expectedAttr: ["data-public-window-heading", "true"],
      },
      {
        path: "/about/",
        html: applyShowcaseSearchMetadata(showcaseTemplate, "en", true),
        expectedAttr: ["id", "landing-title"],
      },
    ] as const;

    for (const sample of samples) {
      const [originalHeading] = [...sample.html.matchAll(H1_OPEN_PATTERN)];
      assert.ok(originalHeading, `${sample.path} missing <h1>`);
      const originalAttrs = parseAttributes(originalHeading[1]);
      const expectedText = originalHeading[2].replace(/<[^>]+>/g, "");

      for (const appearance of ["light", "dark"] as const) {
        const doc = runStartup(sample.html, appearance);
        assert.equal(doc.documentElement.dataset.uiAppearance, appearance, sample.path);
        const scopes = doc.querySelectorAll("div[data-ui-theme]");
        assert.equal(scopes.length, 1, `${sample.path} (${appearance}) should have one scope`);
        assert.equal(scopes[0].dataset.uiAppearance, appearance, sample.path);
        assert.equal(
          doc.querySelectorAll("template").length,
          0,
          `${sample.path} (${appearance}) should leave no <template>`,
        );
        const headings = doc.querySelectorAll("h1");
        assert.equal(headings.length, 1, `${sample.path} (${appearance}) should have one <h1>`);
        assert.equal(
          headings[0].attributes[sample.expectedAttr[0]],
          sample.expectedAttr[1],
          `${sample.path} (${appearance}) should preserve ${sample.expectedAttr[0]}`,
        );
        assert.deepEqual(
          headings[0].attributes,
          originalAttrs,
          `${sample.path} (${appearance}) should preserve all <h1> attributes`,
        );
        assert.equal(headings[0].textContent, expectedText, `${sample.path} (${appearance}) text`);
        const windows = doc.querySelectorAll("[data-ui-desktop-window]");
        if (windows.length > 0) {
          assert.equal(
            windows.filter((node) => node.dataset.uiWindowActive === "true").length,
            1,
            `${sample.path} (${appearance}) should activate one window`,
          );
        }
      }
    }
  });
});
