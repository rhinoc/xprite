import assert from "node:assert/strict";

import { describe, it } from "vitest";

import type { AsepriteTileset } from "$/import-export/aseprite/model";
import {
  TilemapController,
  type TilemapControllerPort,
  type TilemapControllerSettings,
} from "$/tilemap/controller";
import { TILE_X_FLIP } from "$/tilemap/model";
import { TilemapDisplayMode } from "$/tilemap/types";
import type { SpriteTimeline } from "$/timeline/types";

function createControllerHarness(tileCount: number, initialSelectedTile: number) {
  const tileWidth = 2;
  const tileHeight = 2;
  const tileset: AsepriteTileset = {
    id: 1,
    name: "Tiles",
    flags: 0,
    baseIndex: 0,
    tileWidth,
    tileHeight,
    tileCount,
    pixels: new Uint8Array(tileCount * tileWidth * tileHeight * 4),
  };
  let timeline: SpriteTimeline = {
    activeFrame: 0,
    activeLayer: 0,
    layers: [
      {
        id: "tilemap-1",
        name: "Tilemap",
        kind: "tilemap",
        tilesetId: tileset.id,
        visible: true,
        locked: false,
        opacity: 255,
        flags: 3,
      },
    ],
    frames: [
      {
        duration: 100,
        cels: [
          {
            pixels: { width: 4, height: 4, data: new Uint8ClampedArray(4 * 4 * 4) },
            tilemap: { width: 2, height: 2, tiles: new Uint32Array([0, 1, 2, 0]) },
            x: 0,
            y: 0,
            opacity: 255,
            zIndex: 0,
          },
        ],
      },
    ],
    tilesets: [tileset],
  };
  const settings: TilemapControllerSettings = {
    tilemapMode: TilemapDisplayMode.Tiles,
    selectedTile: initialSelectedTile,
    backgroundTile: 0,
    background: [0, 0, 0, 0],
  };
  const port: TilemapControllerPort = {
    getTimeline: () => timeline,
    getSettings: () => settings,
    setSettings: (patch) => Object.assign(settings, patch),
    canEditActiveLayer: () => true,
    resolvePendingCel: () => false,
    changeTimeline: (_label, change) => {
      timeline = change(timeline);
    },
    setStatus: () => {},
    publish: () => {},
  };
  return {
    controller: new TilemapController(port),
    getTimeline: () => timeline,
    settings,
  };
}

describe("TilemapController", () => {
  it("clamps selectedTile when deleteSelectedTilesetTiles shrinks the tileset", () => {
    const { controller, getTimeline, settings } = createControllerHarness(3, 2);

    controller.deleteSelectedTilesetTiles([2]);
    assert.equal(getTimeline().tilesets?.[0]?.tileCount, 2);
    assert.equal(settings.selectedTile, 1);

    controller.deleteSelectedTilesetTiles([1]);
    assert.equal(getTimeline().tilesets?.[0]?.tileCount, 1);
    assert.equal(settings.selectedTile, 0);
  });

  it("preserves in-range selectedTile (including flip flags) when deleting higher tiles", () => {
    const flipped = (1 | TILE_X_FLIP) >>> 0;
    const { controller, getTimeline, settings } = createControllerHarness(4, flipped);

    controller.deleteSelectedTilesetTiles([2, 3]);
    assert.equal(getTimeline().tilesets?.[0]?.tileCount, 2);
    assert.equal(settings.selectedTile, flipped);
  });
});
