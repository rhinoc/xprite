import { describe, expect, it } from "vitest";

import {
  ImagePasteRejectionReason,
  RasterEditor,
  TilemapDisplayMode,
  TimelinePasteRejectionReason,
} from "$/index";

function createTilemapEditor(tileWidth: number, tileHeight: number, fillRed = 255) {
  const editor = new RasterEditor({
    width: 16,
    height: 16,
    data: new Uint8ClampedArray(16 * 16 * 4),
  });
  editor.tilemap.addTilemapLayer({ tileWidth, tileHeight });
  editor.drawing.settings.setSettings({
    tilemapMode: TilemapDisplayMode.Pixels,
    tool: "pencil",
    foreground: [fillRed, 0, 0, 255],
  });
  editor.pointerDown({ x: 0, y: 0 });
  editor.pointerUp();
  editor.drawing.settings.setSettings({ tilemapMode: TilemapDisplayMode.Tiles });
  return editor;
}

describe("tilemap paste tile-dimension mismatch", () => {
  it("rejects cross-dimension tilemap canvas paste in Tiles mode without throwing or mutating target", () => {
    const source = createTilemapEditor(4, 4, 255);
    source.selection.selectAll();
    const clip = source.clipboard.copySelection();
    expect(clip?.tilemap?.tileset.tileWidth).toBe(4);
    expect(clip?.tilemap?.tileset.tileHeight).toBe(4);

    const target = createTilemapEditor(8, 8, 10);
    const beforePixels = target.canvas.exportComposite().data.slice();
    const beforeRevision = target.getSnapshot().revision;

    const result = target.clipboard.beginImagePasteResult(clip!, { x: 0, y: 0 });
    expect(result).toEqual({
      accepted: false,
      reason: ImagePasteRejectionReason.IncompatibleTilemapTileSize,
    });
    expect(target.clipboard.beginImagePaste(clip!, { x: 0, y: 0 })).toBe(false);
    expect(target.canvas.exportComposite().data).toEqual(beforePixels);
    expect(target.getSnapshot().revision).toBe(beforeRevision);
    expect(target.getSnapshot().floatingPaste).toBeNull();

    // Switching to Pixels mode allows pasting the copied pixels as a floating selection.
    target.drawing.settings.setSettings({ tilemapMode: TilemapDisplayMode.Pixels });
    expect(target.clipboard.beginImagePasteResult(clip!, { x: 0, y: 0 })).toEqual({
      accepted: true,
    });
    expect(target.getSnapshot().floatingPaste).not.toBeNull();
  });

  it("rejects cross-dimension tilemap timeline paste cleanly without throwing", () => {
    const source = createTilemapEditor(4, 4, 255);
    const activeLayer = source.getSnapshot().document!.timeline!.activeLayer;
    source.timeline.setTimelineRange({
      kind: "cels",
      layers: [activeLayer],
      frames: [0],
    });
    const copied = source.clipboard.copyTimelineSelection();
    expect(copied).not.toBeNull();

    const target = createTilemapEditor(8, 8, 10);
    const beforePixels = target.canvas.exportComposite().data.slice();
    const beforeRevision = target.getSnapshot().revision;

    const result = target.clipboard.pasteTimelineClipboardResult(copied!, false);
    expect(result).toEqual({
      accepted: false,
      reason: TimelinePasteRejectionReason.IncompatibleTilemapTileSize,
    });
    expect(target.canvas.exportComposite().data).toEqual(beforePixels);
    expect(target.getSnapshot().revision).toBe(beforeRevision);
  });
});
