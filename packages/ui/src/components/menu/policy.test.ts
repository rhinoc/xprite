import { describe, expect, it } from "vitest";

import { placeMenu } from "$/components/menu/policy";

describe("placeMenu", () => {
  const workarea = { width: 640, height: 480 };

  it("keeps the anchor position when the menu fits inside the workarea", () => {
    expect(placeMenu({ x: 100, y: 120 }, { width: 160, height: 190 }, workarea)).toEqual({
      x: 100,
      y: 120,
      width: 160,
      height: 190,
    });
  });

  it("clamps menus against the right and bottom workarea edges", () => {
    expect(placeMenu({ x: 600, y: 420 }, { width: 160, height: 204 }, workarea)).toEqual({
      x: 480,
      y: 276,
      width: 160,
      height: 204,
    });
  });

  it("re-clamps from the same anchor when menu dimensions grow or shrink", () => {
    const anchor = { x: 120, y: 420 };
    expect(placeMenu(anchor, { width: 160, height: 190 }, workarea)).toEqual({
      x: 120,
      y: 290,
      width: 160,
      height: 190,
    });
    expect(placeMenu(anchor, { width: 160, height: 204 }, workarea)).toEqual({
      x: 120,
      y: 276,
      width: 160,
      height: 204,
    });
  });

  it("clamps negative anchors and oversized menus to the workarea origin", () => {
    expect(placeMenu({ x: -12, y: -8 }, { width: 160, height: 190 }, workarea)).toEqual({
      x: 0,
      y: 0,
      width: 160,
      height: 190,
    });
    expect(placeMenu({ x: 40, y: 40 }, { width: 700, height: 600 }, workarea)).toEqual({
      x: 0,
      y: 0,
      width: 700,
      height: 600,
    });
  });
});
