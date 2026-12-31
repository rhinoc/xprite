import assert from "node:assert/strict";

import { describe, it } from "vitest";

import { browserFullscreenTarget } from "$/managers/shell/browser-fullscreen";

describe("browserFullscreenTarget", () => {
  it("prefers the safe-area shell so fullscreen preserves system status-bar insets", () => {
    const safeArea = { id: "safe-area" } as unknown as HTMLElement;
    const root = { id: "root" } as unknown as HTMLElement;
    const docEl = { id: "document" } as unknown as HTMLElement;
    const doc = {
      documentElement: docEl,
      querySelector: (selector: string) =>
        selector === ".xse-safe-area" ? safeArea : selector === ".xse-root" ? root : null,
    };
    assert.equal(browserFullscreenTarget(doc), safeArea);
  });

  it("falls back to editor root and then documentElement when safe-area is absent", () => {
    const root = { id: "root" } as unknown as HTMLElement;
    const docEl = { id: "document" } as unknown as HTMLElement;
    assert.equal(
      browserFullscreenTarget({
        documentElement: docEl,
        querySelector: (selector: string) => (selector === ".xse-root" ? root : null),
      }),
      root,
    );
    assert.equal(
      browserFullscreenTarget({
        documentElement: docEl,
        querySelector: () => null,
      }),
      docEl,
    );
  });
});
