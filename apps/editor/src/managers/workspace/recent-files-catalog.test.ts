import assert from "node:assert/strict";

import { describe, it } from "vitest";

import { RecentFilesCatalog } from "$/managers/workspace/recent-files-catalog";
import { createJsonStorage } from "@xprite/bedrock/browser/json-storage";

function createMemoryStorage() {
  const data = new Map<string, string>();
  return createJsonStorage({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  });
}

describe("RecentFilesCatalog", () => {
  it("persists lightweight cached entries and deduplicates against hydrated sources", () => {
    const storage = createMemoryStorage();
    const first = new RecentFilesCatalog(storage);
    assert.equal(first.hasCachedSnapshot(), false);

    first.linkProject("bundled:hello-project", "bundled:hello-project");
    first.setCachedEntries([
      { id: "bundled:hello-project", name: "example.aseprite", width: 128, height: 80 },
      { id: "local-project:p1", name: "Sprite.aseprite", width: 32, height: 32 },
    ]);

    const reloaded = new RecentFilesCatalog(storage);
    assert.equal(reloaded.hasCachedSnapshot(), true);
    assert.equal(reloaded.projectIdForRecent("bundled:hello-project"), "bundled:hello-project");
    assert.deepEqual(
      reloaded.getCachedEntries().map((entry) => entry.name),
      ["example.aseprite", "Sprite.aseprite"],
    );

    const merged = reloaded.list(
      [],
      [{ id: "p1", name: "Sprite.aseprite", width: 32, height: 32, updatedAt: 1 }],
      10,
      reloaded.getCachedEntries(),
    );
    assert.deepEqual(
      merged.map((entry) => entry.id),
      ["local-project:p1", "bundled:hello-project"],
    );
  });

  it("drops dismissed and deleted entries from cached fallback", () => {
    const storage = createMemoryStorage();
    const catalog = new RecentFilesCatalog(storage);
    catalog.linkProject("p1", "r1");
    catalog.setCachedEntries([
      { id: "r1", name: "one.aseprite", width: 16, height: 16 },
      { id: "local-project:p2", name: "two.aseprite", width: 16, height: 16 },
    ]);

    catalog.dismissProjects(["p1"]);
    assert.equal(catalog.projectIdForRecent("r1"), null);
    assert.deepEqual(
      catalog.getCachedEntries().map((entry) => entry.id),
      ["local-project:p2"],
    );

    catalog.forgetBrowserCopy(["local-project:p2"], ["p2"]);
    assert.deepEqual(catalog.getCachedEntries(), []);
  });
});
