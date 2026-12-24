import { lazy, Suspense, type ComponentProps } from "react";

import type { PixelationBaseControls } from "@xprite/editor-ui/pixelation/base-panel";

const loadPixelationBaseControls = () =>
  import("@xprite/editor-ui/pixelation/base-panel").then((module) => ({
    default: module.PixelationBaseControls,
  }));

const LazyControls = lazy(loadPixelationBaseControls);

export function prefetchPixelationControls() {
  void loadPixelationBaseControls();
}

/** Defers the heavy pixelation/palette controls chunk until an image is opened. */
export function LazyPixelationBaseControls(props: ComponentProps<typeof PixelationBaseControls>) {
  return (
    <Suspense fallback={null}>
      <LazyControls {...props} />
    </Suspense>
  );
}
