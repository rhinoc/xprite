import { describe, expect, it } from "vitest";

import { matchesFocusVisible, matchesSelector } from "$/base/utils/matches-selector";

describe("matchesSelector", () => {
  it("returns the matches() result for supported selectors", () => {
    expect(matchesSelector({ matches: (selector) => selector === ".ok" }, ".ok")).toBe(true);
    expect(matchesSelector({ matches: () => false }, ".ok")).toBe(false);
  });

  it("treats SyntaxError from matches() as a non-match", () => {
    expect(
      matchesSelector(
        {
          matches: () => {
            throw new SyntaxError("The string did not match the expected pattern.");
          },
        },
        ":focus-visible",
      ),
    ).toBe(false);
  });
});

describe("matchesFocusVisible", () => {
  it("uses :focus-visible when the engine accepts it", () => {
    expect(
      matchesFocusVisible({
        matches: (selector) => selector === ":focus-visible",
      }),
    ).toBe(true);
  });

  it("falls back to :focus when :focus-visible is rejected", () => {
    expect(
      matchesFocusVisible({
        matches: (selector) => {
          if (selector === ":focus-visible")
            throw new SyntaxError("The string did not match the expected pattern.");
          return selector === ":focus";
        },
      }),
    ).toBe(true);
    expect(
      matchesFocusVisible({
        matches: (selector) => {
          if (selector === ":focus-visible")
            throw new SyntaxError("The string did not match the expected pattern.");
          return false;
        },
      }),
    ).toBe(false);
  });
});
