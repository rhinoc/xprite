import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import type { DocumentContentsManager } from "$/managers/public/document-contents-manager";
import { ListBox, ListBoxMode, ScrollbarRendering } from "@xprite/ui";
import {
  clientRect,
  clientToLocal,
  layoutSize,
  scrollPosition,
  setScrollPosition,
} from "@xprite/ui/utils";

const useClientLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const subscribeNoContents = () => () => {};
const noContentsSnapshot = (): string | undefined => undefined;

export function PublicIndex({
  label,
  items,
  contents,
}: {
  label: string;
  items: { label: string; href: string }[];
  contents?: DocumentContentsManager;
}) {
  const activeHref = useSyncExternalStore(
    contents?.subscribe ?? subscribeNoContents,
    contents?.getSnapshot ?? noContentsSnapshot,
    contents?.getServerSnapshot ?? noContentsSnapshot,
  );
  const viewport = useRef<HTMLDivElement>(null);
  useClientLayoutEffect(() => {
    const scroller = viewport.current;
    const link = scroller?.querySelector<HTMLElement>('a[aria-current="location"]');
    if (!scroller || !link) return;
    const rect = clientRect(link);
    const top = clientToLocal(scroller, { x: rect.left, y: rect.top }).y;
    const bottom = clientToLocal(scroller, { x: rect.left, y: rect.bottom }).y;
    const height = layoutSize(scroller).height;
    const delta = top < 0 ? top : bottom > height ? bottom - height : 0;
    if (delta) setScrollPosition(scroller, { y: scrollPosition(scroller).y + delta });
  }, [activeHref]);
  return (
    <ListBox
      mode={ListBoxMode.Navigation}
      border={false}
      aria-label={label}
      items={items}
      activeHref={activeHref ?? items[0]?.href}
      scrollbarRendering={ScrollbarRendering.Browser}
      scrollViewportRef={viewport}
      className="public-index"
      style={{ maxHeight: "100%" }}
    />
  );
}
