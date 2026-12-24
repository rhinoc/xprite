import assert from "node:assert/strict";

import { describe, it } from "vitest";

import { cursorPreviewGeometry, cursorPreviewRaster } from "$/managers/canvas/cursor-preview";
import { DEFAULT_CURSOR_PREFERENCES } from "$/managers/preferences/cursor-preferences";
import { RasterEditor, TILE_X_FLIP, TilemapDisplayMode } from "@xprite/editor-core";

function createTilemapEditor() {
  const editor = new RasterEditor(
    { width: 16, height: 16, data: new Uint8ClampedArray(16 * 16 * 4) },
    "TilePreview",
  );
  editor.tilemap.addTilemapLayer({ tileWidth: 8, tileHeight: 8 });
  editor.drawing.settings.setSettings({ tool: "pencil", foreground: [255, 0, 0, 255] });
  // Draw one pixel to create tile #1 in the active tileset (tileCount === 2).
  editor.pointerDown({ x: 1, y: 1 });
  editor.pointerUp();
  editor.drawing.settings.setSettings({ tilemapMode: TilemapDisplayMode.Tiles });
  return editor;
}

describe("cursorPreviewRaster", () => {
  it("returns null instead of throwing when selectedTile is outside the active tileset", () => {
    const editor = createTilemapEditor();
    editor.tilemap.setSelectedTile(5);
    const state = editor.getSnapshot();
    const geometry = cursorPreviewGeometry(state, { x: 8, y: 8 }, DEFAULT_CURSOR_PREFERENCES);
    assert.ok(geometry.tileset);
    assert.equal(geometry.tileset.tileCount, 2);
    assert.equal(cursorPreviewRaster(state, geometry), null);

    // Flipped tile flags with an out-of-range index must also return null safely.
    editor.tilemap.setSelectedTile((5 | TILE_X_FLIP) >>> 0);
    const flippedState = editor.getSnapshot();
    assert.equal(cursorPreviewRaster(flippedState, geometry), null);
  });

  it("renders valid tile previews and eraser previews even if selectedTile is out of range", () => {
    const editor = createTilemapEditor();
    editor.tilemap.setSelectedTile(1);
    const validState = editor.getSnapshot();
    const geometry = cursorPreviewGeometry(validState, { x: 8, y: 8 }, DEFAULT_CURSOR_PREFERENCES);
    const validRaster = cursorPreviewRaster(validState, geometry);
    assert.ok(validRaster);
    assert.equal(validRaster.width, 8);
    assert.equal(validRaster.height, 8);

    // Eraser always previews EMPTY_TILE (0) and should keep working regardless of selectedTile.
    editor.tilemap.setSelectedTile(9);
    editor.drawing.settings.setSettings({ tool: "eraser" });
    const eraserState = editor.getSnapshot();
    const eraserRaster = cursorPreviewRaster(eraserState, geometry);
    assert.ok(eraserRaster);
    assert.equal(eraserRaster.width, 8);
    assert.equal(eraserRaster.height, 8);
  });
});
