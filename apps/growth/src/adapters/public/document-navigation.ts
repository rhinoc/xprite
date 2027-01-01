import { observeDocumentContents } from "$/adapters/public/document-contents";
import {
  MOBILE_DOCUMENT_QUERY,
  type DocumentContentsManager,
} from "$/managers/public/document-contents-manager";
import {
  connectWindowWorkspace,
  scrollElementIntoView,
  scrollFragmentTarget,
  scrollWindowTo,
} from "@xprite/ui/utils";

export function connectDocumentNavigation(
  viewport: HTMLElement,
  contents?: DocumentContentsManager,
) {
  const workspace = viewport.closest<HTMLElement>("[data-public-desktop]")!;
  const readingWindow = viewport.closest<HTMLDetailsElement>("details[data-public-document]")!;
  const index = workspace.querySelector<HTMLDetailsElement>("details[data-public-contents]");
  const mobile = window.matchMedia(MOBILE_DOCUMENT_QUERY);
  for (const layer of workspace.querySelectorAll(
    "[data-public-sidebar], [data-public-reading-stack]",
  ))
    layer.setAttribute("data-ui-desktop-layer", "true");

  // Desktop window shading reserves the expanded footprint and consumes single clicks.
  // On phones native details must reflow the page instead.
  const connectLayout = () => {
    const stopWorkspace = mobile.matches
      ? undefined
      : connectWindowWorkspace(workspace, { staticWindowShade: true });
    const stopContents = contents
      ? observeDocumentContents(viewport, mobile.matches, contents)
      : undefined;
    return () => {
      stopWorkspace?.();
      stopContents?.();
    };
  };
  let disconnect = connectLayout();
  const changeLayout = () => {
    disconnect();
    if (index) index.open = !mobile.matches;
    disconnect = connectLayout();
  };
  const scrollToFragment = (hash: string) => {
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return false;
    }
    const target = document.getElementById(id);
    if (!target || !viewport.contains(target)) return false;
    if (mobile.matches) {
      if (index) index.open = false;
      readingWindow.open = true;
      scrollElementIntoView(target, { block: "start" });
    } else scrollFragmentTarget(target);
    return true;
  };
  const click = (event: MouseEvent) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    const link =
      event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!link) return;
    const url = new URL(link.href);
    if (
      url.origin !== location.origin ||
      url.pathname !== location.pathname ||
      url.search !== location.search ||
      !url.hash
    )
      return;
    if (!scrollToFragment(url.hash)) return;
    event.preventDefault();
    if (location.hash !== url.hash) history.pushState(null, "", url.hash);
  };
  const restore = () => scrollToFragment(location.hash);

  const frame = requestAnimationFrame(() => {
    if (restore() && !mobile.matches) scrollWindowTo(window, { y: 0 });
  });
  mobile.addEventListener("change", changeLayout);
  document.addEventListener("click", click);
  window.addEventListener("hashchange", restore);
  window.addEventListener("popstate", restore);
  return () => {
    cancelAnimationFrame(frame);
    mobile.removeEventListener("change", changeLayout);
    document.removeEventListener("click", click);
    window.removeEventListener("hashchange", restore);
    window.removeEventListener("popstate", restore);
    disconnect();
  };
}
