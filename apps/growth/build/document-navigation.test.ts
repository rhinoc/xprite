import { afterEach, describe, expect, it, vi } from "vitest";

import {
  connectWindowWorkspace,
  observeResize,
  scrollElementIntoView,
  scrollFragmentTarget,
  scrollWindowTo,
} from "@xprite/ui/utils";

import { observeDocumentContents } from "../src/adapters/public/document-contents.ts";
import { connectDocumentNavigation } from "../src/adapters/public/document-navigation.ts";
import { DocumentContentsManager } from "../src/managers/public/document-contents-manager.ts";

// Standalone Vitest runs omit the workspace's package-local alias plugin.
vi.mock("$/adapters/public/document-contents", () =>
  vi.importActual("../src/adapters/public/document-contents.ts"),
);
vi.mock("$/managers/public/document-contents-manager", () =>
  vi.importActual("../src/managers/public/document-contents-manager.ts"),
);

vi.mock("@xprite/ui/utils", () => ({
  clientRect: (element: Element) => element,
  clientToLocal: (_: Element, point: { y: number }) => point,
  computedStyle: (element: Element) => element,
  layoutSize: (element: Element) => element,
  scrollPosition: (element: Element) => element,
  scrollSize: () => ({ height: 2000 }),
  observeResize: vi.fn(() => vi.fn()),
  connectWindowWorkspace: vi.fn(() => vi.fn()),
  scrollElementIntoView: vi.fn(),
  scrollFragmentTarget: vi.fn(),
  scrollWindowTo: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function readingPage(mobile = true) {
  const media = Object.assign(new EventTarget(), { matches: mobile });
  const index = { open: true };
  const reader = { open: true };
  const workspace = { querySelector: () => index, querySelectorAll: () => [] };
  const headings = [
    { id: "first", top: -10, scrollMarginTop: "16px" },
    { id: "second", top: 80, scrollMarginTop: "16px" },
    { id: "last", top: 600 },
  ];
  const host = Object.assign(new EventTarget(), {
    closest: (selector: string) => (selector === "[data-public-desktop]" ? workspace : reader),
    contains: (target: object) => headings.some((heading) => heading === target),
    height: 500,
    y: 0,
  });
  const page = { height: 800, y: 0, scrollPaddingTop: "40px" };
  const doc = Object.assign(new EventTarget(), {
    getElementById: (id: string) => headings.find((heading) => heading.id === id),
    scrollingElement: page,
    documentElement: { height: 0 },
  });
  const frames = new Set<() => void>();
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
    frames.add(callback);
    return callback;
  });
  vi.stubGlobal("cancelAnimationFrame", (callback: () => void) => frames.delete(callback));
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", Object.assign(new EventTarget(), { matchMedia: () => media }));
  vi.stubGlobal("location", new URL("https://xprite.cc/help/#second"));
  const manager = new DocumentContentsManager(headings.map(({ id }) => `#${id}`));
  const viewport = host as unknown as HTMLElement;
  return {
    media,
    index,
    reader,
    headings,
    host,
    page,
    manager,
    viewport,
    flush() {
      for (const frame of frames) {
        frames.delete(frame);
        frame();
      }
    },
  };
}

describe("document contents", () => {
  it.each([
    ["auto", "40px", 40],
    ["16px", "auto", 16],
    ["", "auto", 0],
  ] as const)(
    "handles scroll margin %s and page padding %s independently",
    (margin, padding, inset) => {
      const { headings, page, viewport, manager, flush } = readingPage();
      headings[0].scrollMarginTop = margin;
      page.scrollPaddingTop = padding;
      headings[1].top = inset;
      const stop = observeDocumentContents(viewport, true, manager);
      flush();
      expect(manager.getSnapshot()).toBe("#second");
      headings[1].top = inset + 2;
      window.dispatchEvent(new Event("scroll"));
      flush();
      expect(manager.getSnapshot()).toBe("#first");
      stop();
    },
  );

  it("keeps the active section while the reader is collapsed and resumes on resize", () => {
    const { host, headings, manager, viewport, flush } = readingPage();
    manager.setActiveHref("#second");
    host.height = 0;
    for (const heading of headings) heading.top = 0;
    const stop = observeDocumentContents(viewport, true, manager);
    flush();
    expect(manager.getSnapshot()).toBe("#second");
    host.height = 500;
    vi.mocked(observeResize).mock.calls[0][1]();
    flush();
    expect(manager.getSnapshot()).toBe("#last");
    stop();
  });
});

describe("document navigation", () => {
  it("leaves native mobile deep links and a newly opened index alone until explicit navigation", () => {
    const { viewport, index, reader, headings, flush } = readingPage();
    const stop = connectDocumentNavigation(viewport);
    flush();
    expect(index.open).toBe(true);
    expect(scrollElementIntoView).not.toHaveBeenCalled();
    reader.open = false;
    window.dispatchEvent(new Event("hashchange"));
    expect(index.open).toBe(false);
    expect(reader.open).toBe(true);
    expect(scrollElementIntoView).toHaveBeenCalledWith(headings[1], { block: "start" });
    expect(scrollWindowTo).not.toHaveBeenCalled();
    stop();
  });

  it("restores a mobile fragment hidden inside a collapsed reader", () => {
    const { reader, viewport, flush } = readingPage();
    reader.open = false;
    const stop = connectDocumentNavigation(viewport);
    flush();
    expect(reader.open).toBe(true);
    expect(scrollElementIntoView).toHaveBeenCalledOnce();
    stop();
  });

  it("positions a desktop deep link when the native scroll missed its heading", () => {
    const { viewport, headings, flush } = readingPage(false);
    const stop = connectDocumentNavigation(viewport);
    flush();
    expect(scrollFragmentTarget).toHaveBeenCalledWith(headings[1]);
    expect(scrollWindowTo).toHaveBeenCalledWith(window, { y: 0 });
    stop();
  });

  it.each(["hashchange", "popstate"])("resets the desktop page on a valid %s", (event) => {
    const { viewport, headings, flush } = readingPage(false);
    headings[1].top = 16;
    const stop = connectDocumentNavigation(viewport);
    flush();
    expect(scrollFragmentTarget).not.toHaveBeenCalled();
    expect(scrollWindowTo).toHaveBeenCalledOnce();
    vi.mocked(scrollWindowTo).mockClear();
    location.hash = "#missing";
    window.dispatchEvent(new Event(event));
    expect(scrollWindowTo).not.toHaveBeenCalled();
    location.hash = "#last";
    window.dispatchEvent(new Event(event));
    expect(scrollFragmentTarget).toHaveBeenCalledWith(headings[2]);
    expect(scrollWindowTo).toHaveBeenCalledWith(window, { y: 0 });
    stop();
  });

  it("releases the old scroll source and workspace on layout changes and disconnect", () => {
    const { media, index, viewport, manager, flush } = readingPage(false);
    location.hash = "";
    const stop = connectDocumentNavigation(viewport, manager);
    flush();
    media.matches = true;
    media.dispatchEvent(new Event("change"));
    expect(index.open).toBe(false);
    expect(vi.mocked(connectWindowWorkspace).mock.results[0].value).toHaveBeenCalledOnce();
    expect(vi.mocked(observeResize).mock.results[0].value).toHaveBeenCalledOnce();
    flush();
    manager.setActiveHref("#second");
    viewport.dispatchEvent(new Event("scroll"));
    flush();
    expect(manager.getSnapshot()).toBe("#second");
    media.matches = false;
    media.dispatchEvent(new Event("change"));
    expect(index.open).toBe(true);
    expect(scrollWindowTo).toHaveBeenCalledWith(window, { y: 0 });
    expect(vi.mocked(observeResize).mock.results[1].value).toHaveBeenCalledOnce();
    stop();
    location.hash = "#last";
    window.dispatchEvent(new Event("popstate"));
    media.dispatchEvent(new Event("change"));
    flush();
    expect(manager.getSnapshot()).toBe("#second");
    expect(connectWindowWorkspace).toHaveBeenCalledTimes(2);
    expect(vi.mocked(connectWindowWorkspace).mock.results[1].value).toHaveBeenCalledOnce();
    expect(vi.mocked(observeResize).mock.results[2].value).toHaveBeenCalledOnce();
    expect(scrollFragmentTarget).not.toHaveBeenCalled();
  });
});
