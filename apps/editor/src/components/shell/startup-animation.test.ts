import assert from "node:assert/strict";

import { describe, it } from "vitest";

import { startupAnimationFrame } from "$/components/shell/startup-animation";

describe("startup animation schedule", () => {
  it("advances through build, hold, forward erase, and breath frames", () => {
    assert.equal(startupAnimationFrame(0), 0);
    assert.equal(startupAnimationFrame(600), 9);
    assert.equal(startupAnimationFrame(860), 9);
    assert.equal(startupAnimationFrame(870), 10);
    assert.equal(startupAnimationFrame(1470), 19);
    assert.equal(startupAnimationFrame(1600), 0);
  });
});
