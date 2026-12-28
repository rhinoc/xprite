import { useEffect, useInsertionEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import {
  presentationToCanvasLogical,
  presentationDeltaToCanvasLogical,
} from "$/components/canvas/create-canvas-command-context";
import {
  editorCanvasRasterBounds,
  editorCanvasRasterOrigin,
} from "$/components/canvas/editor-canvas-projection";
import { EditorInlineTextEditor } from "$/components/canvas/inline-text-editor";
import {
  SlicePropertiesDialog,
  MultiSlicePropertiesDialog,
} from "$/components/dialogs/slice-properties-dialog";
import { tUi } from "$/i18n";
import {
  cursorPreviewGeometry,
  cursorPreviewRaster,
  LayerFlashTracker,
  CanvasPointerController,
  FingerMode,
  TouchCursorController,
  CanvasToolId,
  CanvasZoomGesture,
  type CanvasQuickTool,
  type CanvasShortcutDrag,
  CanvasPointerTarget,
  resolveCanvasPointerTarget,
  CanvasHistoryGestureController,
  CanvasPinchZoomController,
  HapticFeedbackKind,
  resolvePointerActionModifiers,
  canvasAutoScroll,
  cursorNeedsWhite,
  usesBrushBoundaryCursor,
  StagedTouchIntent,
  createTouchContact,
  updateTouchContact,
  touchTapStart,
  type TouchContact,
  type CanvasPointerSample,
  useCanvasInputController,
  useCanvasManager,
  useCanvasOverlayState,
  buildViewportSampleMaps,
  canOffsetRaster,
  copyCroppedRasterPixels,
  isCroppedUploadCovered,
  planRasterUpload,
  RasterUploadMode,
  sampleViewportRasterPixels,
  type ViewportSampleMaps,
} from "$/managers/canvas/canvas-manager";
import {
  workingColorProfile,
  PresentationColorCache,
  INLINE_TEXT_MOVE_REGION_PADDING,
  tileNumberLabels,
  tiledCanvasLayout,
  resolveSymmetryMode,
  clipSymmetryLine,
  symmetryHandles,
  symmetryAxisPosition,
  type SymmetryHandle,
  offsetGridLines,
  SelectionMode,
  canMoveSelectionPixels,
  canTransformTimelineSelection,
  selectionModeForInput,
  sliceKeyAt,
  sliceGestureTargetAt,
  selectionHandlePositions,
  selectionHandleRect as handleRect,
  hitSelectionHandles,
  selectionBoundaryContains,
  selectionBoundarySegments,
  projectSelectionBoundarySegments,
  selectionPivotPoint,
  selectionTransformPivotPoint,
  selectionBoundaryWhite,
  selectionShaderOffset,
  type SelectionBoundarySegment,
  maskContains,
  type SelectionHandle,
  createSelectionAntsState,
  paintSelectionAnts,
  requestSelectionAntsTick,
  syncSelectionAnts,
  type SelectionAntsState,
  type Point,
  type PointerInput,
  type PixelMask,
  type Rect,
  clampCanvasPan,
  documentToScreen,
  screenToDocument,
  stepZoom,
  libreSpriteGridGeometry,
  libreSpritePixelGridGeometry,
  documentLayerEdgeGeometry,
  documentAutoGuideGeometry,
  documentGuideDashVisible,
  getAutoCelGuides,
  libreSpriteWorkingBrushColor,
  isBackgroundLayer,
  isSelectionTool,
  isShapeTool,
  isTwoPointShape,
  getXpriteToolCapabilities,
  timelineWheelFrameIndex,
  PaintInk,
  UINT8_MAX,
} from "$/managers/canvas/canvas-presentation";
import { useColorSource } from "$/managers/colors/color-sources";
import { useTouchInteractionPreferences } from "$/managers/input/input-interaction-context";
import {
  useWheelInput,
  wheelZoomSteps,
  wheelScalarDelta,
  brushSizeAfterWheel,
  EditorWheelSurface,
  EditorWheelAction as WheelAction,
} from "$/managers/input/use-wheel-input";
import { EditorCursorName } from "$/managers/ports/platform";
import {
  checkerboardCellSize,
  type CanvasDisplayPreferences,
} from "$/managers/preferences/canvas-display-preferences";
import {
  CursorColorType,
  PaintingCursorType,
  resolveBrushPreview,
} from "$/managers/preferences/cursor-preferences";
import { DEFAULT_GUIDE_SLICE_PREFERENCES } from "$/managers/preferences/guide-slice-preferences";
import { useTouchInputPreferences } from "$/managers/preferences/use-touch-input-preferences";
import { useShortcutManager } from "$/managers/shortcuts/use-shortcut-manager";
import { parseEditorColor } from "$/managers/tools/color-control";
import { ToolTilemapDisplayMode } from "$/managers/tools/tool-options";
import {
  FontRole,
  usePresentationMetrics,
  type SurfaceBounds,
  ContextMenu,
  PointerClickSequence,
} from "@xprite/ui";
import {
  measureUiText,
  uiFontHeight,
  paintUiIcon,
  paintUiPart,
  paintUiText,
  useUiAssets,
  type UiPartName,
} from "@xprite/ui/assets";
import {
  configureCanvasPresentation,
  presentCanvasPixels,
  surfaceLayout,
  CanvasRenderer,
  RASTER_SCALE,
  resizeCanvasBuffer,
} from "@xprite/ui/canvas";
import {
  layoutSize,
  displayPixelRatio,
  clientPoint,
  clientRect,
  clientToSurface,
  clientDeltaToSurface,
  observeResize,
  getVisualViewport,
  viewportSize,
  visualViewportRect,
} from "@xprite/ui/utils";

import styles from "$/components/canvas/editor-canvas.module.css";

const SYMMETRY_AUXILIARY_ALPHA_DIVISOR = 4;
const PIVOT_HANDLE_HIT_RADIUS = 3;
const CANVAS_BACKING_SCALE = RASTER_SCALE;
const PAINTING_CURSOR_SCALE_AT_STANDARD_UI = 2;
const RGBA_CHANNEL_COUNT = 4;
const PAINTING_CURSOR_CENTER = 3;
const CENTER_DOT_COLOR_BIT = 8;
const PAINTING_CURSOR_DOT_ZOOM_PER_SCALE = 4;
const TOUCH_COLOR_PREVIEW_WIDTH = 40;
const TOUCH_COLOR_PREVIEW_HEIGHT = 24;
const TOUCH_COLOR_PREVIEW_OFFSET = 16;
const CANVAS_BUFFER_BLOCK_SIZE = 128;
const PEN_HOVER_LEAVE_DELAY_MS = 180;
const INLINE_TEXT_KEYBOARD_MIN_INSET_PX = 80;
const INLINE_TEXT_KEYBOARD_MARGIN_PX = 16;
const NON_CANVAS_KEY_TARGET_SELECTOR =
  'input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[role="dialog"],[role="menu"],dialog';

type RgbTuple = readonly [number, number, number];
type RgbaTuple = readonly [number, number, number, number];
const CSS_RGBA_CACHE = new Map<string, RgbaTuple | null>();
const MAX_CPU_SELECTION_ANTS_SEGMENTS = 128;

function parseCssRgba(color: string): RgbaTuple | null {
  const cached = CSS_RGBA_CACHE.get(color);
  if (cached !== undefined) return cached;
  let parsed: RgbaTuple | null = null;
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0] + hex[0], 16);
      const g = Number.parseInt(hex[1] + hex[1], 16);
      const b = Number.parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? Number.parseInt(hex[3] + hex[3], 16) : UINT8_MAX;
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b) && !Number.isNaN(a))
        parsed = [r, g, b, a];
    } else if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) : UINT8_MAX;
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b) && !Number.isNaN(a))
        parsed = [r, g, b, a];
    }
  } else {
    const match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(
      trimmed,
    );
    if (match) {
      const alpha =
        match[4] === undefined
          ? UINT8_MAX
          : Math.max(0, Math.min(UINT8_MAX, Math.round(Number(match[4]) * UINT8_MAX)));
      if (!Number.isNaN(alpha))
        parsed = [Number(match[1]), Number(match[2]), Number(match[3]), alpha];
    }
  }
  CSS_RGBA_CACHE.set(color, parsed);
  return parsed;
}

function parseOpaqueCssRgb(color: string): RgbTuple | null {
  const rgba = parseCssRgba(color);
  return rgba && rgba[3] === UINT8_MAX ? [rgba[0], rgba[1], rgba[2]] : null;
}

interface CpuCanvasImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  x: number;
  y: number;
}

interface CpuCanvasHoverPreview {
  x: number;
  y: number;
  width: number;
  height: number;
  data: Uint8ClampedArray;
  mask: PixelMask;
  at: Point;
  selection: PixelMask | null;
}

interface CpuGridOverlay {
  horizontalYs: ReadonlySet<number>;
  verticalXs: ReadonlySet<number>;
  color: RgbTuple;
  alpha: number;
}

interface CpuLayerEdgesOverlay {
  edges: readonly SurfaceBounds[];
  color: RgbaTuple;
}

interface CpuSelectionAntsOverlay {
  segments: readonly SelectionBoundarySegment[];
  shaderOffset: Point;
  antsOffset: number;
}

/** Returns null when the grid has no visible lines, or undefined when CPU sampling cannot
 * reproduce fractional coordinates or unparseable CSS colors exactly. */
function buildCpuGridOverlay(
  lines: readonly SurfaceBounds[],
  bounds: SurfaceBounds,
  colorStr: string,
  alpha: number,
): CpuGridOverlay | null | undefined {
  if (!lines.length || alpha <= 0) return null;
  const rgba = parseCssRgba(colorStr);
  if (!rgba) return undefined;
  const effectiveAlpha = Math.round((alpha * rgba[3]) / UINT8_MAX);
  if (effectiveAlpha <= 0) return null;
  const terminalX = bounds.x + bounds.width - 1;
  const terminalY = bounds.y + bounds.height - 1;
  if (!Number.isInteger(terminalX) || !Number.isInteger(terminalY)) return undefined;
  const horizontalYs = new Set<number>([terminalY]);
  const verticalXs = new Set<number>([terminalX]);
  for (const line of lines) {
    if (line.height === 1) {
      if (!Number.isInteger(line.y)) return undefined;
      horizontalYs.add(line.y);
    }
    if (line.width === 1) {
      if (!Number.isInteger(line.x)) return undefined;
      verticalXs.add(line.x);
    }
  }
  return { horizontalYs, verticalXs, color: [rgba[0], rgba[1], rgba[2]], alpha: effectiveAlpha };
}

interface CpuCanvasSampleState {
  originX: number;
  originY: number;
  zoom: number;
  tiledMode: number;
  docWidth: number;
  docHeight: number;
  rasterX: number;
  rasterY: number;
  rasterRight: number;
  rasterBottom: number;
  checkerZoom: boolean;
  checkerCellWidth: number;
  checkerCellHeight: number;
  checkerColor1: RgbTuple;
  checkerColor2: RgbTuple;
  editorFace: RgbTuple;
  borderColor: RgbTuple;
  bottomBorderColor: RgbTuple;
  image: CpuCanvasImage;
  pixelGrid: CpuGridOverlay | null;
  grid: CpuGridOverlay | null;
  layerEdges: CpuLayerEdgesOverlay | null;
  selectionAnts: CpuSelectionAntsOverlay | null;
  hoverPreview: CpuCanvasHoverPreview | null;
}

function blendRgbaOverRgb(
  sr: number,
  sg: number,
  sb: number,
  sa: number,
  base: RgbTuple,
): RgbTuple {
  if (sa >= UINT8_MAX) return [sr, sg, sb];
  if (sa <= 0) return base;
  const inv = UINT8_MAX - sa;
  return [
    Math.trunc((sr * sa + base[0] * inv + 127) / UINT8_MAX),
    Math.trunc((sg * sa + base[1] * inv + 127) / UINT8_MAX),
    Math.trunc((sb * sa + base[2] * inv + 127) / UINT8_MAX),
  ];
}

function applyCpuGridOverlay(
  rgb: RgbTuple,
  grid: CpuGridOverlay,
  gx: number,
  gy: number,
): RgbTuple {
  let out = rgb;
  if (grid.horizontalYs.has(gy))
    out = blendRgbaOverRgb(grid.color[0], grid.color[1], grid.color[2], grid.alpha, out);
  if (grid.verticalXs.has(gx))
    out = blendRgbaOverRgb(grid.color[0], grid.color[1], grid.color[2], grid.alpha, out);
  return out;
}

function sampleCpuCanvasRgb(state: CpuCanvasSampleState, sx: number, sy: number): RgbTuple {
  const lx = (sx + 0.5) / CANVAS_BACKING_SCALE;
  const ly = (sy + 0.5) / CANVAS_BACKING_SCALE;
  const gx = Math.floor(lx);
  const gy = Math.floor(ly);
  let rgb: RgbTuple;
  const inRaster =
    lx >= state.rasterX && lx < state.rasterRight && ly >= state.rasterY && ly < state.rasterBottom;
  if (inRaster) {
    const cx = state.checkerZoom
      ? Math.floor((lx - state.originX) / state.zoom / state.checkerCellWidth)
      : Math.floor((lx - state.originX) / state.checkerCellWidth);
    const cy = state.checkerZoom
      ? Math.floor((ly - state.originY) / state.zoom / state.checkerCellHeight)
      : Math.floor((ly - state.originY) / state.checkerCellHeight);
    const checker = (cx + cy) & 1 ? state.checkerColor2 : state.checkerColor1;
    const dx = Math.floor((lx - state.originX) / state.zoom);
    const dy = Math.floor((ly - state.originY) / state.zoom);
    const hover = state.hoverPreview;
    if (hover) {
      const mx = dx - (hover.at.x + hover.mask.x);
      const my = dy - (hover.at.y + hover.mask.y);
      if (
        mx >= 0 &&
        my >= 0 &&
        mx < hover.mask.width &&
        my < hover.mask.height &&
        hover.mask.data[my * hover.mask.width + mx] &&
        (!hover.selection || maskContains(hover.selection, { x: dx, y: dy }))
      ) {
        const hx = dx - hover.x;
        const hy = dy - hover.y;
        if (hx >= 0 && hy >= 0 && hx < hover.width && hy < hover.height) {
          const offset = (hy * hover.width + hx) * RGBA_CHANNEL_COUNT;
          return blendRgbaOverRgb(
            hover.data[offset],
            hover.data[offset + 1],
            hover.data[offset + 2],
            hover.data[offset + 3],
            checker,
          );
        }
        return checker;
      }
    }
    const image = state.image;
    const px = state.tiledMode
      ? ((dx % state.docWidth) + state.docWidth) % state.docWidth
      : dx - image.x;
    const py = state.tiledMode
      ? ((dy % state.docHeight) + state.docHeight) % state.docHeight
      : dy - image.y;
    if (px >= 0 && py >= 0 && px < image.width && py < image.height) {
      const offset = (py * image.width + px) * RGBA_CHANNEL_COUNT;
      rgb = blendRgbaOverRgb(
        image.data[offset],
        image.data[offset + 1],
        image.data[offset + 2],
        image.data[offset + 3],
        checker,
      );
    } else {
      rgb = checker;
    }
    if (state.pixelGrid) rgb = applyCpuGridOverlay(rgb, state.pixelGrid, gx, gy);
    if (state.grid) rgb = applyCpuGridOverlay(rgb, state.grid, gx, gy);
  } else if (
    lx >= state.rasterX - 1 &&
    lx < state.rasterRight + 1 &&
    ly >= state.rasterBottom + 1 &&
    ly < state.rasterBottom + 2
  ) {
    rgb = state.bottomBorderColor;
  } else if (
    lx >= state.rasterX - 1 &&
    lx < state.rasterRight + 1 &&
    ly >= state.rasterY - 1 &&
    ly < state.rasterBottom + 1
  ) {
    rgb = state.borderColor;
  } else {
    rgb = state.editorFace;
  }
  if (state.layerEdges) {
    for (const edge of state.layerEdges.edges) {
      if (lx >= edge.x && lx < edge.x + edge.width && ly >= edge.y && ly < edge.y + edge.height) {
        const [lr, lg, lb, la] = state.layerEdges.color;
        rgb = blendRgbaOverRgb(lr, lg, lb, la, rgb);
        break;
      }
    }
  }
  if (state.selectionAnts) {
    const { segments, shaderOffset, antsOffset } = state.selectionAnts;
    for (const segment of segments) {
      const hit =
        segment.axis === "horizontal"
          ? gy === segment.y && gx >= segment.x && gx < segment.x + segment.length
          : gx === segment.x && gy >= segment.y && gy < segment.y + segment.length;
      if (hit) {
        return selectionBoundaryWhite(gx + shaderOffset.x, gy + shaderOffset.y, antsOffset)
          ? [UINT8_MAX, UINT8_MAX, UINT8_MAX]
          : [0, 0, 0];
      }
    }
  }
  return rgb;
}

enum RasterUploadDiagnosticMode {
  None = "none",
  Unchanged = "unchanged",
  Partial = "partial",
  Full = "full",
}

function paintCheckerboard(
  context: CanvasRenderingContext2D,
  preferences: CanvasDisplayPreferences,
  tileBounds: { x: number; y: number; width: number; height: number },
  origin: Point,
  zoom: number,
  viewport: { width: number; height: number },
  bounds: SurfaceBounds,
) {
  const cell = checkerboardCellSize(preferences);
  // Cover the same integer backing pixels as the image clip and its border.
  context.save();
  context.setTransform(CANVAS_BACKING_SCALE, 0, 0, CANVAS_BACKING_SCALE, 0, 0);
  context.fillStyle = preferences.checkerboardColor1;
  context.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
  context.restore();
  if (preferences.checkerboardZoom) {
    context.fillStyle = preferences.checkerboardColor2;
    const x0 = Math.max(
        Math.floor(tileBounds.x / cell.width),
        Math.floor(-origin.x / zoom / cell.width),
      ),
      y0 = Math.max(
        Math.floor(tileBounds.y / cell.height),
        Math.floor(-origin.y / zoom / cell.height),
      ),
      x1 = Math.min(
        Math.ceil((tileBounds.x + tileBounds.width) / cell.width),
        Math.ceil((viewport.width - origin.x) / zoom / cell.width),
      ),
      y1 = Math.min(
        Math.ceil((tileBounds.y + tileBounds.height) / cell.height),
        Math.ceil((viewport.height - origin.y) / zoom / cell.height),
      );
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++)
        if ((x + y) & 1) context.fillRect(x * cell.width, y * cell.height, cell.width, cell.height);
    return;
  }

  context.save();
  context.setTransform(CANVAS_BACKING_SCALE, 0, 0, CANVAS_BACKING_SCALE, 0, 0);
  context.beginPath();
  context.rect(bounds.x, bounds.y, bounds.width, bounds.height);
  context.clip();
  context.fillStyle = preferences.checkerboardColor1;
  context.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
  context.fillStyle = preferences.checkerboardColor2;
  const x0 = Math.max(
      Math.floor((bounds.x - origin.x) / cell.width),
      Math.floor(-origin.x / cell.width),
    ),
    y0 = Math.max(
      Math.floor((bounds.y - origin.y) / cell.height),
      Math.floor(-origin.y / cell.height),
    ),
    x1 = Math.min(
      Math.ceil((bounds.x + bounds.width - origin.x) / cell.width),
      Math.ceil((viewport.width - origin.x) / cell.width),
    ),
    y1 = Math.min(
      Math.ceil((bounds.y + bounds.height - origin.y) / cell.height),
      Math.ceil((viewport.height - origin.y) / cell.height),
    );
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if ((x + y) & 1)
        context.fillRect(
          origin.x + x * cell.width,
          origin.y + y * cell.height,
          cell.width,
          cell.height,
        );
  context.restore();
}

function paintGridLines(
  context: CanvasRenderingContext2D,
  lines: readonly SurfaceBounds[],
  bounds: SurfaceBounds,
) {
  for (const line of lines)
    context.fillRect(
      line.x,
      line.y,
      line.height === 1 ? bounds.width : line.width,
      line.width === 1 ? bounds.height : line.height,
    );
  // The terminal lattice lines fall outside the half-open clip. Paint the last
  // visible column and row explicitly, as LibreSprite's drawGrid does.
  context.fillRect(bounds.x + bounds.width - 1, bounds.y, 1, bounds.height);
  context.fillRect(bounds.x, bounds.y + bounds.height - 1, bounds.width, 1);
}

export interface EditorCanvasProps {
  /** Share between document canvases to retain pen detection across tabs. */
  inputController?: CanvasPointerController;
  cursor?: string;
  className?: string;
  autoScroll?: boolean;
  zoomFromCenterWithWheel?: boolean;
  surfaceBounds?: SurfaceBounds;
  uiElementScale: number;
}
const defaultSurfaceBounds: SurfaceBounds = {
  x: 166,
  y: 98,
  width: 1700,
  height: 672,
};

/** Resolves contrast polarity for backing-pixel probes using pure-memory sampling when
 * available, or a single coalesced bounding-box getImageData readback as fallback. */
function createCanvasContrastSampler(
  context: CanvasRenderingContext2D,
  cpuSample: CpuCanvasSampleState | null | undefined,
  points: readonly (readonly [number, number])[],
): (px: number, py: number) => boolean {
  let regionData: Uint8ClampedArray | null = null;
  let regionMinX = 0;
  let regionMinY = 0;
  let regionWidth = 0;
  let regionHeight = 0;
  const canvasWidth = context.canvas.width;
  const canvasHeight = context.canvas.height;
  if (!cpuSample && points.length) {
    let minX = canvasWidth;
    let minY = canvasHeight;
    let maxX = -1;
    let maxY = -1;
    for (const [px, py] of points) {
      if (px >= 0 && py >= 0 && px < canvasWidth && py < canvasHeight) {
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
    }
    if (maxX >= minX && maxY >= minY) {
      regionMinX = minX;
      regionMinY = minY;
      regionWidth = maxX - minX + 1;
      regionHeight = maxY - minY + 1;
      regionData = context.getImageData(regionMinX, regionMinY, regionWidth, regionHeight).data;
    }
  }
  const cache = new Map<number, boolean>();
  return (px: number, py: number) => {
    const key = py * canvasWidth + px;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let white: boolean;
    if (px < 0 || py < 0 || px >= canvasWidth || py >= canvasHeight) {
      white = cursorNeedsWhite(0, 0, 0);
    } else if (cpuSample) {
      const rgb = sampleCpuCanvasRgb(cpuSample, px, py);
      white = cursorNeedsWhite(rgb[0], rgb[1], rgb[2]);
    } else if (
      regionData &&
      px >= regionMinX &&
      py >= regionMinY &&
      px < regionMinX + regionWidth &&
      py < regionMinY + regionHeight
    ) {
      const offset = ((py - regionMinY) * regionWidth + (px - regionMinX)) * RGBA_CHANNEL_COUNT;
      white = cursorNeedsWhite(regionData[offset], regionData[offset + 1], regionData[offset + 2]);
    } else {
      white = cursorNeedsWhite(0, 0, 0);
    }
    cache.set(key, white);
    return white;
  };
}

/** Pixel-corner cross, with size independent of sprite zoom. */
function paintSelectionCross(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  zoom: number,
  scale: number,
  color?: string,
  cpuSample?: CpuCanvasSampleState | null,
) {
  const bx = Math.floor(x * CANVAS_BACKING_SCALE),
    by = Math.floor(y * CANVAS_BACKING_SCALE);
  const size = Math.max(scale, Math.round(zoom * CANVAS_BACKING_SCALE));
  const points: [number, number][] = [];
  for (let i = 0; i < 3; i++) {
    points.push([bx - 3 * scale + i * scale, by - scale]);
    points.push([bx + size + i * scale, by - scale]);
    points.push([bx - 3 * scale + i * scale, by + size]);
    points.push([bx + size + i * scale, by + size]);
  }
  for (let i = 0; i < 2; i++) {
    points.push([bx - scale, by - 3 * scale + i * scale]);
    points.push([bx + size, by - 3 * scale + i * scale]);
    points.push([bx - scale, by + size + scale + i * scale]);
    points.push([bx + size, by + size + scale + i * scale]);
  }
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (color) {
    context.fillStyle = color;
    for (const [px, py] of points) context.fillRect(px, py, scale, scale);
    context.restore();
    return;
  }
  const needsWhite = createCanvasContrastSampler(context, cpuSample, points);
  for (const [px, py] of points) {
    context.fillStyle = needsWhite(px, py) ? "#fff" : "#000";
    context.fillRect(px, py, scale, scale);
  }
  context.restore();
}

export function EditorCanvas({
  inputController,
  cursor,
  className = "",
  autoScroll = true,
  zoomFromCenterWithWheel = false,
  surfaceBounds = defaultSurfaceBounds,
  uiElementScale,
}: EditorCanvasProps) {
  const canvasManager = useCanvasManager(false, false);
  const overlayState = useCanvasOverlayState();
  const {
    commands: editor,
    input: canvasInputPort,
    triggerHaptic,
    showTouchNotice,
    setTouchDrawing,
    displayPreferences,
    cursorPreferences,
    editorPreferences,
    getSnapshot,
    subscribe,
    drawReferenceViewport,
    clearReferenceViewport,
  } = canvasManager;
  if (!editor || !canvasInputPort)
    throw new Error("EditorCanvas requires injected canvas manager ports");
  const {
    resolve: resolveWheel,
    connect: connectWheel,
    projectDelta: projectWheelDelta,
  } = useWheelInput();
  const defaultInputController = useRef(new CanvasPointerController());
  const sharedInputController = useCanvasInputController();
  const pointers = inputController ?? sharedInputController ?? defaultInputController.current;
  const { touchConstrain, touchDuplicate, touchFromCenter } = useTouchInteractionPreferences();
  const touchPreferencesRef = useRef({ touchConstrain, touchDuplicate, touchFromCenter });
  touchPreferencesRef.current = { touchConstrain, touchDuplicate, touchFromCenter };
  const shortcuts = useShortcutManager();
  const touchInputPreferences = useTouchInputPreferences();
  const touchInputPreferencesRef = useRef(touchInputPreferences);
  touchInputPreferencesRef.current = touchInputPreferences;
  const triggerHapticRef = useRef(triggerHaptic);
  triggerHapticRef.current = triggerHaptic;
  const showTouchNoticeRef = useRef(showTouchNotice);
  showTouchNoticeRef.current = showTouchNotice;
  const setTouchDrawingRef = useRef(setTouchDrawing);
  setTouchDrawingRef.current = setTouchDrawing;
  const flashLayerEnabledRef = useRef(editorPreferences.flashLayer);
  flashLayerEnabledRef.current = editorPreferences.flashLayer;
  const { scale: presentationScale, pixelRatio } = usePresentationMetrics();
  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;
  const scheduleDraw = useRef<(() => void) | null>(null);
  const surfaceBoundsRef = useRef(surfaceBounds);
  const resizeCanvas = useRef<(() => void) | null>(null);
  useInsertionEffect(() => {
    surfaceBoundsRef.current = surfaceBounds;
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useColorSource(canvasRef, (point) => {
    const canvas = canvasRef.current;
    const snapshot = getSnapshot();
    if (!canvas || !snapshot.document) return null;
    const rect = clientRect(canvas);
    if (!rect.width || !rect.height) return null;
    const layout = surfaceLayout(surfaceBounds);
    const local = presentationToCanvasLogical(
      clientToSurface(canvas, point, layout, rect),
      surfaceBounds,
    );
    const at = screenToDocument(
      local,
      { width: surfaceBounds.width / 2, height: surfaceBounds.height / 2 },
      snapshot.document,
      snapshot.view,
    );
    return editor.sampleCompositeColor(at);
  });
  const inlineTextInput = useRef<HTMLInputElement | null>(null);
  const [slicePropertiesIds, setSlicePropertiesIds] = useState<readonly string[] | null>(null);
  const [sliceContextIds, setSliceContextIds] = useState<readonly string[]>([]);
  const sliceContextTarget = useRef<((event: MouseEvent) => readonly string[] | null) | null>(null);
  const sliceTouchMenuAllowed = useRef<
    ((input: { clientX: number; clientY: number }) => boolean) | null
  >(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const inlineText = overlayState.inlineText;
  const _selectedSliceIds = overlayState.selectedSliceIds;
  const inlineState = (overlayState.snapshot ?? getSnapshot())!;
  const inlineViewport = {
    width: surfaceBounds.width / 2,
    height: surfaceBounds.height / 2,
  };
  const inlineOrigin =
    inlineText && inlineState.document
      ? documentToScreen(inlineText.bounds, inlineViewport, inlineState.document, inlineState.view)
      : { x: 0, y: 0 };
  const inlineCssScale =
    (layoutSize(hostRef.current)?.width ?? surfaceBounds.width) / inlineViewport.width;

  // Keep active canvas text visible above a tablet/phone on-screen keyboard,
  // restoring the temporary pan shift once the keyboard closes or editing ends.
  const hasInlineText = !!inlineText;
  useEffect(() => {
    if (!hasInlineText) return;
    const visual = getVisualViewport(window);
    if (!visual) return;
    let appliedShiftY = 0;
    let lastShiftedPanY: number | null = null;
    const restoreShift = () => {
      if (!appliedShiftY) return;
      const state = getSnapshot();
      const shift = appliedShiftY;
      const expectedPanY = lastShiftedPanY;
      appliedShiftY = 0;
      lastShiftedPanY = null;
      if (!state.document || (expectedPanY !== null && state.view.pan.y !== expectedPanY)) return;
      const view = {
        width: surfaceBoundsRef.current.width / 2,
        height: surfaceBoundsRef.current.height / 2,
      };
      editor.setView({
        pan: clampCanvasPan(
          { x: state.view.pan.x, y: state.view.pan.y - shift },
          view,
          state.document,
          state.view.zoom,
          state.view.tiledMode,
        ),
      });
    };
    const ensureVisible = () => {
      const canvas = canvasRef.current;
      const inputNode = inlineTextInput.current;
      const state = getSnapshot();
      if (!canvas || !inputNode || !state.document || !state.inlineText) return;
      const vRect = visualViewportRect(visual);
      const keyboardOpen =
        vRect.scale <= 1.01 &&
        vRect.height < viewportSize(window).height - INLINE_TEXT_KEYBOARD_MIN_INSET_PX;
      if (!keyboardOpen) {
        restoreShift();
        return;
      }
      if (document.activeElement !== inputNode) return;
      const inputRect = clientRect(inputNode);
      const canvasRect = clientRect(canvas);
      const visibleTop = Math.max(canvasRect.top, vRect.y) + INLINE_TEXT_KEYBOARD_MARGIN_PX;
      const visibleBottom =
        Math.min(canvasRect.bottom, vRect.y + vRect.height) - INLINE_TEXT_KEYBOARD_MARGIN_PX;
      if (visibleBottom <= visibleTop) return;
      let deltaClientY = 0;
      if (inputRect.bottom > visibleBottom) deltaClientY = visibleBottom - inputRect.bottom;
      if (inputRect.top + deltaClientY < visibleTop)
        deltaClientY = Math.min(0, visibleTop - inputRect.top);
      if (Math.abs(deltaClientY) < 1) return;
      const deltaPanY = presentationDeltaToCanvasLogical(
        clientDeltaToSurface(
          canvas,
          { x: 0, y: deltaClientY },
          surfaceLayout(surfaceBoundsRef.current),
        ),
      ).y;
      if (Math.abs(deltaPanY) < 1) return;
      const view = {
        width: surfaceBoundsRef.current.width / 2,
        height: surfaceBoundsRef.current.height / 2,
      };
      const nextPan = clampCanvasPan(
        { x: state.view.pan.x, y: state.view.pan.y + deltaPanY },
        view,
        state.document,
        state.view.zoom,
        state.view.tiledMode,
      );
      const actualDelta = nextPan.y - state.view.pan.y;
      if (!actualDelta) return;
      appliedShiftY += actualDelta;
      lastShiftedPanY = nextPan.y;
      editor.setView({ pan: nextPan });
    };
    visual.addEventListener("resize", ensureVisible);
    visual.addEventListener("scroll", ensureVisible);
    ensureVisible();
    return () => {
      visual.removeEventListener("resize", ensureVisible);
      visual.removeEventListener("scroll", ensureVisible);
      restoreShift();
    };
  }, [hasInlineText, editor, getSnapshot]);

  const assets = useUiAssets();
  useLayoutEffect(() => {
    if (!assets) return;
    let surfaceBounds = surfaceBoundsRef.current;
    const canvas = canvasRef.current!;
    const presentation = canvas.getContext("2d");
    if (!presentation) return;
    const paintingCursorRenderer = canvasInputPort.cursors.createPaintingCursorRenderer();
    let readyPaintingCursor = canvasInputPort.cursors.cursorStyle("crosshair", "crosshair");
    let pendingPaintingCursor: string | null = null;
    const sourceCanvas = document.createElement("canvas");
    resizeCanvasBuffer(
      sourceCanvas,
      surfaceBounds.width,
      surfaceBounds.height,
      CANVAS_BUFFER_BLOCK_SIZE,
    );
    const context = sourceCanvas.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!context) return;
    const disconnectStylusTouchDefaults = canvasInputPort.connectStylusTouchDefaults?.(
      canvas,
      () => !getSnapshot().inlineText || quickTool === CanvasToolId.Hand,
    );
    let renderer = new CanvasRenderer(surfaceBounds);
    canvas.width = renderer.layout.width;
    canvas.height = renderer.layout.height;
    let presentedPixelRatio = displayPixelRatio(window) || 1;
    let cachedCanvasRect: DOMRect | null = null;
    const readCanvasRect = () => (cachedCanvasRect ??= clientRect(canvas));
    const invalidateCanvasRect = () => {
      cachedCanvasRect = null;
    };
    const present = () => {
      const sourceWidth = Math.trunc(surfaceBounds.width);
      const sourceHeight = Math.trunc(surfaceBounds.height);
      if (sourceWidth <= 0 || sourceHeight <= 0) return;
      presentedPixelRatio = configureCanvasPresentation(canvas, renderer, readCanvasRect());
      presentCanvasPixels(canvas, renderer, {
        source: sourceCanvas,
        croppedSource: true,
        width: sourceWidth,
        height: sourceHeight,
        readPixels: () => context.getImageData(0, 0, sourceWidth, sourceHeight),
      });
    };
    const baseCanvas = document.createElement("canvas");
    const baseContext = baseCanvas.getContext("2d", { alpha: false, willReadFrequently: true });
    let baseKey: readonly unknown[] = [];
    const hoverCanvas = document.createElement("canvas");
    const hoverContext = hoverCanvas.getContext("2d");
    const VIRTUAL_CURSOR_STAGES = 4;
    const VIRTUAL_CURSOR_LIGHT_THRESHOLD = 170;
    const VIRTUAL_CURSOR_LIT_RGB = [255, 255, 125] as const;

    const flashCanvas = document.createElement("canvas");
    const flashContext = flashCanvas.getContext("2d");
    const virtualCursorCanvas = document.createElement("canvas");
    const virtualCursorContext = virtualCursorCanvas.getContext("2d", {
      willReadFrequently: true,
    });
    let virtualCursorCacheKey = "";
    const layerFlash = new LayerFlashTracker();
    let uploadedFlashId = 0;
    const paintingScale =
      cursorPreferences.paintingCursorType === PaintingCursorType.SpriteUnscaled
        ? 1
        : Math.max(1, Math.round(PAINTING_CURSOR_SCALE_AT_STANDARD_UI * uiElementScale));
    const paintingColor =
      cursorPreferences.colorType === CursorColorType.Specific
        ? cursorPreferences.color
        : undefined;
    const simpleCrosshair = cursorPreferences.paintingCursorType === PaintingCursorType.Simple;
    const imageCanvas = document.createElement("canvas");
    const presentationColors = new PresentationColorCache();
    const imageContext = imageCanvas.getContext("2d", {
      willReadFrequently: true,
    });
    if (!imageContext) return;
    let lastPresentedDocument: number | undefined;
    let lastPresentedRevision = -1;
    let rasterUploadMode = RasterUploadDiagnosticMode.None;
    let frame = 0,
      imageRevision = -1,
      imageFloating: unknown = null,
      imageInline: unknown = null,
      imagePreview: unknown = null,
      imageLinePreview: unknown = null,
      imageSettings: unknown = null,
      inside = false,
      pointerScreen: Point | null = null,
      paintingCursorActive = false,
      centerDotCursorActive = false,
      paintingCursorZoom = 1,
      space = false,
      optionModifier = false,
      autoGuidesModifier = false,
      selectionCopyModifier = false,
      selectionModifier = false,
      transformModifier = false;
    let quickTool: CanvasQuickTool | null = null;
    let modifierKeys = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
    let imageDocumentId: number | undefined;
    let imageData: ImageData | null = null;
    let uploadImageData: ImageData | null = null;
    let imageSourceBuffer: ArrayBufferLike | null = null;
    let imageSourceByteOffset = -1;
    let imageSourceWidth = 0;
    let imageSourceHeight = 0;
    let imageUploadMode: RasterUploadMode | null = null;
    let imageX = 0,
      imageY = 0;
    let imageUploadWidth = 0,
      imageUploadHeight = 0;
    let imageWriteX = 0,
      imageWriteY = 0,
      imageRasterScale = 0;
    let imageFullRect: Rect | null = null;
    let imageViewportDstX = 0,
      imageViewportDstY = 0,
      imageViewportDstWidth = 0,
      imageViewportDstHeight = 0;
    let imageViewportOriginX = Number.NaN,
      imageViewportOriginY = Number.NaN;
    let imageViewportBackingWidth = 0,
      imageViewportBackingHeight = 0;
    let imageViewportRasterX = 0,
      imageViewportRasterY = 0;
    let imageViewportMaps: ViewportSampleMaps | null = null;
    let imageTiledMode: number | null = null;
    let imageBorrowMode: boolean | null = null;
    let imageProfile: unknown = null;
    let imageOnionSkin: unknown = null;
    let imagePlaying: boolean | null = null;
    let imageNonActiveLayersOpacity: number | undefined;
    let imageActiveLayer: number | undefined;
    let imageTimelineRange: unknown = null;
    let cpuImage: CpuCanvasImage | null = null;
    let cpuPixelGrid: CpuGridOverlay | null | undefined = null;
    let cpuGrid: CpuGridOverlay | null | undefined = null;
    let referenceViewportUsed = false;
    let cpuSampleState: CpuCanvasSampleState | null = null;
    const resetImageUpload = () => {
      if (imageCanvas.width !== 0) imageCanvas.width = 0;
      if (imageCanvas.height !== 0) imageCanvas.height = 0;
      imageDocumentId = undefined;
      imageRevision = -1;
      imageData = null;
      uploadImageData = null;
      imageOnionSkin = null;
      imagePlaying = null;
      imageNonActiveLayersOpacity = undefined;
      imageActiveLayer = undefined;
      imageTimelineRange = null;
      cpuImage = null;
      cpuSampleState = null;
      imageSourceBuffer = null;
      imageSourceByteOffset = -1;
      imageSourceWidth = 0;
      imageSourceHeight = 0;
      imageUploadMode = null;
      imageX = 0;
      imageY = 0;
      imageUploadWidth = 0;
      imageUploadHeight = 0;
      imageWriteX = 0;
      imageWriteY = 0;
      imageRasterScale = 0;
      imageFullRect = null;
      imageViewportDstX = 0;
      imageViewportDstY = 0;
      imageViewportDstWidth = 0;
      imageViewportDstHeight = 0;
      imageViewportOriginX = Number.NaN;
      imageViewportOriginY = Number.NaN;
      imageViewportBackingWidth = 0;
      imageViewportBackingHeight = 0;
      imageViewportRasterX = 0;
      imageViewportRasterY = 0;
      imageViewportMaps = null;
      imageTiledMode = null;
      imageBorrowMode = null;
      imageProfile = null;
      imageFloating = null;
      imageInline = null;
      imagePreview = null;
      imageLinePreview = null;
      imageSettings = null;
    };
    let hoveredTransform: SelectionHandle | null = null;
    const transformTargets = () => {
      const state = getSnapshot(),
        doc = state.document;
      if (
        !doc ||
        !!state.preview ||
        !isSelectionTool(state.settings.tool) ||
        !doc.selection ||
        !doc.layer.visible ||
        (doc.layer.locked &&
          !(
            doc.timeline?.layers[doc.timeline.activeLayer].kind === "group" &&
            canTransformTimelineSelection(
              doc,
              state.settings.selectionMulticelWhenLayersOrFrames !== false,
            )
          ))
      )
        return [];
      const range = doc.timeline?.range;
      if (
        range &&
        (range.kind === "cels" || state.settings.selectionMulticelWhenLayersOrFrames !== false) &&
        !canTransformTimelineSelection(
          doc,
          state.settings.selectionMulticelWhenLayersOrFrames !== false,
        )
      )
        return [];
      const bounds = state.selectionTransform?.bounds ?? doc.selection,
        angle = state.selectionTransform?.angle ?? 0,
        timeline = doc.timeline,
        activeLayer = timeline?.layers[timeline.activeLayer],
        tilemapTileMode =
          activeLayer?.kind === "tilemap" &&
          (state.settings.tilemapMode ?? ToolTilemapDisplayMode.Tiles) ===
            ToolTilemapDisplayMode.Tiles,
        handles = selectionHandlePositions(bounds, angle),
        pivot = state.selectionTransform
          ? selectionTransformPivotPoint(state.selectionTransform)
          : selectionPivotPoint(bounds, angle, state.settings.selectionPivotPosition);
      if (
        !tilemapTileMode &&
        (state.settings.selectionPivotVisible ||
          (!!state.selectionTransform && Math.abs(state.selectionTransform.angle) > 1e-10))
      )
        handles.unshift({ handle: "pivot", point: pivot, angle: 0 });
      return handles.map((item) => ({
        ...item,
        screen: documentToScreen(
          item.point,
          { width: surfaceBounds.width / 2, height: surfaceBounds.height / 2 },
          doc,
          state.view,
        ),
      }));
    };
    const hitTransform = (p: Point): SelectionHandle | null => {
      const state = getSnapshot(),
        doc = state.document,
        m = doc?.selection;
      if (!doc || !m || !isSelectionTool(state.settings.tool) || state.preview) return null;
      if (state.settings.selectionModifiersDisableHandles === false || !transformModifier) {
        const targets = transformTargets(),
          pivot = targets.find((target) => target.handle === "pivot");
        if (
          pivot &&
          Math.abs(p.x - pivot.screen.x) <= PIVOT_HANDLE_HIT_RADIUS &&
          Math.abs(p.y - pivot.screen.y) <= PIVOT_HANDLE_HIT_RADIUS
        )
          return "pivot";
        const hit = hitSelectionHandles(
          targets.filter((target) => target.handle !== "pivot"),
          p,
        );
        if (hit) return hit;
      }
      if (!state.floatingPaste && state.settings.selectionMoveEdges !== false) {
        const local = screenToDocument(
            p,
            { width: surfaceBounds.width / 2, height: surfaceBounds.height / 2 },
            doc,
            state.view,
          ),
          tolerance = 2 / state.view.zoom;
        if (selectionBoundaryContains(m, local, tolerance)) return "bounds";
      }
      return null;
    };

    let pan: { pointer: number; screen: Point; origin: Point } | null = null;
    let zoomGesture: { pointer: number; gesture: CanvasZoomGesture } | null = null;
    let shortcutDrag: CanvasShortcutDrag | null = null;
    let activePointer: number | null = null;
    let activePointerButton: number | undefined;
    let lastCursorEvent: PointerEvent | null = null;
    const syncQuickTool = (focusCanvas = false) => {
      const editingText =
        document.activeElement instanceof Element &&
        document.activeElement.closest(NON_CANVAS_KEY_TARGET_SELECTOR);
      quickTool = editor.updateQuickTool(modifierKeys, actionModifiers(modifierKeys), {
        inside: inside && (focusCanvas || !editingText),
        space,
        pointerActive: activePointer !== null,
      });
    };
    const startShortcutDrag = (point: Point, focusCanvas = false) => {
      if (shortcutDrag) return true;
      if (activePointer !== null || !inside) return false;
      if (
        !focusCanvas &&
        document.activeElement instanceof Element &&
        document.activeElement.closest(NON_CANVAS_KEY_TARGET_SELECTOR)
      )
        return false;
      shortcutDrag = editor.beginShortcutDrag(modifierKeys, space, point);
      if (!shortcutDrag) return false;
      editor.setQuickTool(null);
      quickTool = null;
      schedule();
      return true;
    };
    let symmetryDrag: { pointer: number; axis: "x" | "y"; start: Point; initial: number } | null =
      null;
    const currentSymmetry = () => {
      const state = getSnapshot(),
        doc = state.document;
      return {
        enabled: state.settings.symmetryEnabled,
        mode: state.view.symmetryMode ?? 0,
        x: state.view.symmetryX ?? (doc?.width ?? 0) / 2,
        y: state.view.symmetryY ?? (doc?.height ?? 0) / 2,
      };
    };
    const symmetryTargets = () => {
      const state = getSnapshot(),
        doc = state.document;
      if (!doc) return [];
      const mode = state.view.tiledMode ?? 0,
        tiles = tiledCanvasLayout(doc.width, doc.height, mode);
      return symmetryHandles(
        currentSymmetry(),
        documentToScreen({ x: 0, y: 0 }, viewport(), doc, state.view),
        state.view.zoom,
        { x: -tiles.mainTile.x, y: -tiles.mainTile.y, width: tiles.width, height: tiles.height },
        viewport(),
      );
    };
    const hitSymmetry = (p: Point): SymmetryHandle | null =>
      symmetryTargets().find(
        (h) =>
          p.x >= h.bounds.x &&
          p.y >= h.bounds.y &&
          p.x < h.bounds.x + h.bounds.width &&
          p.y < h.bounds.y + h.bounds.height,
      ) ?? null;

    let stagedTouch: {
      intent: StagedTouchIntent;
      event: PointerEvent;
      screen: Point;
      origin: Point;
    } | null = null;
    let touchPick: {
      pointer: number;
      event: PointerEvent;
      x: number;
      y: number;
      timer: number | null;
      active: boolean;
      panOnMove: boolean;
    } | null = null;
    let touchColorPreview: {
      screen: Point;
      pixel: Point;
      color: readonly number[];
    } | null = null;
    const touchPoints = new Map<number, TouchContact>();
    let touchSession: {
      count: number;
      startedAt: number;
      moved: boolean;
      transform: CanvasPinchZoomController | null;
    } | null = null;
    const historyGesture = new CanvasHistoryGestureController(
      () => touchInputPreferencesRef.current,
      editor.traverseTouchHistory,
      () => triggerHapticRef.current(HapticFeedbackKind.Selection),
    );
    const touchTapSlop = 12;
    let selectionPreviewSource: unknown = null,
      selectionPreviewSettings: unknown = null,
      selectionPreviewBase: unknown = null,
      selectionPreviewMask: PixelMask | null = null;
    let selectionCache: object | null = null,
      selectionDocumentSegments: SelectionBoundarySegment[] = [],
      selectionScreenSegments: SelectionBoundarySegment[] = [],
      selectionScreenSource: object | null = null,
      selectionScreenOrigin = { x: Number.NaN, y: Number.NaN },
      selectionScreenZoom = Number.NaN,
      antsState: SelectionAntsState = createSelectionAntsState();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let antsTimer: ReturnType<typeof setTimeout> | undefined;
    let penLeaveTimer: ReturnType<typeof setTimeout> | undefined;
    const cancelPendingPenLeave = () => {
      if (penLeaveTimer !== undefined) {
        clearTimeout(penLeaveTimer);
        penLeaveTimer = undefined;
      }
    };
    // Styluses without hover support may not emit pointerleave after lift on WebKit.
    // Clear stale brush previews if no accepted pointer event arrives shortly after release.
    const schedulePenLeave = () => {
      cancelPendingPenLeave();
      penLeaveTimer = setTimeout(() => {
        penLeaveTimer = undefined;
        if (!disposed && activePointer === null && !touchPoints.size) leave();
      }, PEN_HOVER_LEAVE_DELAY_MS);
    };
    // Touchpads and touchscreens can deliver several view-only events before
    // the next paint. Keep the canvas RAF hot path responsive and publish only
    // the newest view for each frame; pointer-up/cancel flushes the last one.
    let viewFrame = 0;
    let pendingView: { zoom?: number; pan?: Point } | null = null;
    let wheelFraction: Point = { x: 0, y: 0 };
    let disposed = false;
    const viewport = () => ({
      width: surfaceBounds.width / 2,
      height: surfaceBounds.height / 2,
    });
    const drawSelectionBoundary = (
      segments: readonly SelectionBoundarySegment[],
      shaderOffset: Point,
    ) => {
      // Test/diagnostic observability only: capture tooling can verify the
      // actual phase painted without changing the source-driven animation.
      if (segments.length) canvas.dataset.uiSelectionPhase = String(antsState.offset);
      else delete canvas.dataset.uiSelectionPhase;
      if (!segments.length) return;
      context.save();
      // The checkered background uses one-pixel logical GUI coordinates and
      // must not be stretched by sprite zoom. The backing presentation scale
      // remains 2, just like the rest of this Xprite canvas adapter.
      context.setTransform(2, 0, 0, 2, 0, 0);
      for (const segment of segments) {
        let runStart = 0;
        let runWhite = selectionBoundaryWhite(
          segment.x + shaderOffset.x,
          segment.y + shaderOffset.y,
          antsState.offset,
        );
        const paint = (start: number, length: number, white: boolean) => {
          context.fillStyle = white ? "#fff" : "#000";
          if (segment.axis === "horizontal")
            context.fillRect(segment.x + start, segment.y, length, 1);
          else context.fillRect(segment.x, segment.y + start, 1, length);
        };
        for (let index = 1; index < segment.length; index++) {
          const x = segment.axis === "horizontal" ? segment.x + index : segment.x;
          const y = segment.axis === "horizontal" ? segment.y : segment.y + index;
          const white = selectionBoundaryWhite(
            x + shaderOffset.x,
            y + shaderOffset.y,
            antsState.offset,
          );
          if (white !== runWhite) {
            paint(runStart, index - runStart, runWhite);
            runStart = index;
            runWhite = white;
          }
        }
        paint(runStart, segment.length - runStart, runWhite);
      }
      context.restore();
    };
    const syncAntsPhase = (active: boolean) => {
      // Aseprite starts its timer after painting an active mask and advances the
      // stored offset only after each delivered timer paint. There is no
      // wall-clock catch-up while the mask/timer is stopped.
      antsState = syncSelectionAnts(antsState, active);
    };
    const stopAntsTimer = () => {
      syncAntsPhase(false);
      delete canvas.dataset.uiSelectionPhase;
      if (antsTimer) {
        clearTimeout(antsTimer);
        antsTimer = undefined;
      }
    };
    const screenPoint = (event: { clientX: number; clientY: number }) => {
      return presentationToCanvasLogical(
        clientToSurface(canvas, clientPoint(event), renderer.layout, readCanvasRect()),
        surfaceBounds,
      );
    };
    // Aseprite UI messages carry integer GUI coordinates. Raster input below
    // deliberately retains the continuous inverse until core pixel rounding.
    const guiPoint = (event: { clientX: number; clientY: number }) => {
      const point = screenPoint(event);
      return { x: Math.floor(point.x), y: Math.floor(point.y) };
    };
    let latestPointerInput: PointerInput | null = null;
    const clicks = new PointerClickSequence();
    let mousePress: PointerEvent | null = null;
    let clickCount = 1;
    let handledDoubleClick = false;
    let sliceTouchStart: Point | null = null;
    let previousDragPoint: Point | null = null;
    let constrainDragInput = false;
    const actionModifiers = (
      event: Pick<CanvasPointerSample, "ctrlKey" | "metaKey" | "shiftKey" | "altKey"> & {
        pointerType?: string;
      },
    ) => {
      const touch = event.pointerType === "touch" || event.pointerType === "pen";
      return resolvePointerActionModifiers(
        shortcuts,
        event,
        space,
        touch
          ? {
              constrain: touchPreferencesRef.current.touchConstrain,
              duplicate: touchPreferencesRef.current.touchDuplicate,
              fromCenter: touchPreferencesRef.current.touchFromCenter,
            }
          : undefined,
      );
    };
    const updateActionIndicators = (event: Parameters<typeof actionModifiers>[0]) => {
      const actions = actionModifiers(event);
      modifierKeys = {
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
      };
      autoGuidesModifier = !!actions.autoSelectLayer;
      selectionModifier = !!(
        actions.addSelection ||
        actions.subtractSelection ||
        actions.intersectSelection
      );
      selectionCopyModifier = !!actions.copySelection;
      transformModifier = selectionModifier || selectionCopyModifier || event.altKey;
    };
    const inputAtScreen = (
      raw: Point,
      event: CanvasPointerSample,
      remember = true,
    ): PointerInput => {
      const state = getSnapshot(),
        v = viewport(),
        p = constrainDragInput
          ? {
              x: Math.max(0, Math.min(v.width - 1, raw.x)),
              y: Math.max(0, Math.min(v.height - 1, raw.y)),
            }
          : raw;
      const result: PointerInput = {
        ...(state.document ? screenToDocument(p, viewport(), state.document, state.view) : p),
        button: event.button,
        quickMove: quickTool === CanvasToolId.Move,
        shift: event.shiftKey,
        alt: event.altKey,
        ctrl: isSelectionTool(state.settings.tool) ? event.ctrlKey : event.ctrlKey || event.metaKey,
        physicalCtrl: event.ctrlKey,
        actionModifiers: actionModifiers(event),
        space,
        pressure: event.pressure,
        pointerType: event.pointerType,
        timeStamp: event.timeStamp,
        screen: { x: clientPoint(event).x, y: clientPoint(event).y },
      };
      if (remember) {
        optionModifier = event.altKey;
        latestPointerInput = result;
      }
      return result;
    };
    const input = (event: CanvasPointerSample, remember = true): PointerInput =>
      inputAtScreen(screenPoint(event), event, remember);
    const sampleTouchColor = (event: PointerEvent): boolean => {
      const state = getSnapshot();
      if (!state.document) return false;
      const at = screenToDocument(screenPoint(event), viewport(), state.document, state.view);
      const picked = editor.pickTouchColor(at);
      if (picked) touchColorPreview = { ...picked, screen: screenPoint(event) };
      schedule();
      return Boolean(picked);
    };
    const stageTouchPick = (event: PointerEvent, panOnMove: boolean, pickOnHold = true) => {
      const pending = {
        pointer: event.pointerId,
        event,
        x: clientPoint(event).x,
        y: clientPoint(event).y,
        timer: null as number | null,
        active: false,
        panOnMove,
      };
      if (pickOnHold && touchInputPreferencesRef.current.longPressPickEnabled)
        pending.timer = window.setTimeout(() => {
          if (touchPick !== pending) return;
          pending.timer = null;
          pending.active = true;
          if (sampleTouchColor(pending.event)) triggerHapticRef.current(HapticFeedbackKind.Impact);
        }, touchInputPreferencesRef.current.longPressPickDelayMs);
      touchPick = pending;
    };
    const touchPair = () => {
      const points = [...touchPoints.values()];
      return points.length === 2 ? (points as [(typeof points)[0], (typeof points)[0]]) : null;
    };
    const touchCenter = (pair: NonNullable<ReturnType<typeof touchPair>>) => ({
      x: (pair[0].x + pair[1].x) / 2,
      y: (pair[0].y + pair[1].y) / 2,
    });
    const touchDistance = (pair: NonNullable<ReturnType<typeof touchPair>>) =>
      Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
    const formatZoomPercent = (zoom: number) => {
      const percent = zoom * 100;
      const rounded = Math.round(percent * 10) / 10;
      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    };
    let touchDrawingActive = false;
    const syncTouchDrawing = (active: boolean) => {
      if (touchDrawingActive === active) return;
      touchDrawingActive = active;
      setTouchDrawingRef.current(active);
    };
    const beginTouchSession = () => {
      const pair = touchPair(),
        state = getSnapshot();
      touchSession = {
        count: touchPoints.size,
        startedAt: touchTapStart(touchPoints.values()),
        moved: [...touchPoints.values()].some((point) => point.moved),
        transform:
          pair && state.document
            ? new CanvasPinchZoomController({
                center: touchCenter(pair),
                screenCenter: screenPoint({
                  clientX: touchCenter(pair).x,
                  clientY: touchCenter(pair).y,
                }),
                distance: touchDistance(pair),
                viewport: viewport(),
                document: {
                  width: state.document.width,
                  height: state.document.height,
                },
                view: state.view,
                mode: touchInputPreferencesRef.current.pinchZoomMode,
                onStepChange: (zoom) => {
                  triggerHapticRef.current(HapticFeedbackKind.Selection);
                  showTouchNoticeRef.current("ui.touch.zoom.level", {
                    percent: formatZoomPercent(zoom),
                  });
                },
              })
            : null,
      };
      historyGesture.begin(touchSession.count, touchSession.startedAt, touchSession.moved);
    };
    const updateTouchSession = () => {
      const session = touchSession;
      if (!session) return;
      for (const point of touchPoints.values()) {
        if (point.moved) {
          session.moved = true;
          break;
        }
      }
      const pair = touchPair(),
        transform = session.transform;
      if (!pair || !transform) {
        historyGesture.update(session.count, session.moved);
        return;
      }
      const center = touchCenter(pair),
        distance = touchDistance(pair);
      if (
        Math.hypot(center.x - transform.startCenter.x, center.y - transform.startCenter.y) >
          touchTapSlop ||
        Math.abs(distance - transform.startDistance) > touchTapSlop
      )
        session.moved = true;
      historyGesture.update(session.count, session.moved);
      // A stationary multi-finger hold belongs to history. Avoid publishing
      // a no-op view patch while its intent is still undecided.
      if (!session.moved) return;
      const state = getSnapshot(),
        currentCenter = screenPoint({
          clientX: center.x,
          clientY: center.y,
        });
      if (state.document) {
        queueView(transform.update(currentCenter, distance, viewport()));
      }
    };
    const finishPinchTransform = () => {
      const transform = touchSession?.transform;
      if (!touchSession || !transform) return;
      touchSession.transform = null;
      flushView();
      const state = getSnapshot();
      const snapped = state.document ? transform.finish(viewport(), state.view) : null;
      if (snapped) {
        editor.setView(snapped);
        triggerHapticRef.current(HapticFeedbackKind.Selection);
        showTouchNoticeRef.current("ui.touch.zoom.level", {
          percent: formatZoomPercent(snapped.zoom),
        });
      }
    };
    const finishTouchSession = () => {
      touchSession = null;
      historyGesture.finish(performance.now());
    };
    const flushView = () => {
      if (viewFrame) {
        cancelAnimationFrame(viewFrame);
        viewFrame = 0;
      }
      const next = pendingView;
      pendingView = null;
      if (next) editor.setView(next);
    };
    const queueView = (patch: { zoom?: number; pan?: Point }) => {
      const state = getSnapshot();
      if (patch.pan && state.document)
        patch = {
          ...patch,
          pan: clampCanvasPan(
            patch.pan,
            viewport(),
            state.document,
            patch.zoom ?? state.view.zoom,
            state.view.tiledMode,
          ),
        };
      pendingView = {
        ...pendingView,
        ...patch,
        ...(patch.pan ? { pan: { ...patch.pan } } : {}),
      };
      if (!viewFrame)
        viewFrame = requestAnimationFrame(() => {
          viewFrame = 0;
          const next = pendingView;
          pendingView = null;
          if (next) editor.setView(next);
        });
    };
    const schedule = () => {
      if (!disposed && !frame) frame = requestAnimationFrame(draw);
    };
    const touchCursor = new TouchCursorController({
      onHover: (pos) => {
        pointerScreen = pos;
        inside = true;
        const at = { x: Math.floor(pos.x), y: Math.floor(pos.y) };
        hoveredTransform = hitTransform(at);
        if (lastCursorEvent) editor.pointerMove(inputAtScreen(pos, lastCursorEvent));
        schedule();
      },
      onArmingChange: () => {
        schedule();
      },
      onBeginDraw: (pos) => {
        pointerScreen = pos;
        inside = true;
        triggerHapticRef.current(HapticFeedbackKind.Selection);
        syncTouchDrawing(true);
        const at = { x: Math.floor(pos.x), y: Math.floor(pos.y) };
        previousDragPoint = at;
        constrainDragInput = false;
        if (lastCursorEvent) {
          const pointInput = inputAtScreen(pos, lastCursorEvent);
          const hit = hitTransform(at);
          if (
            hit &&
            editor.beginSelectionTransform(
              hit,
              pointInput,
              !!actionModifiers(lastCursorEvent).copySelection,
            )
          ) {
            schedule();
            return;
          }
          editor.pointerDown(pointInput);
        }
        schedule();
      },
      onDrawMove: (pos) => {
        pointerScreen = pos;
        inside = true;
        const at = { x: Math.floor(pos.x), y: Math.floor(pos.y) };
        const stateBeforeMove = getSnapshot();
        if (
          autoScroll &&
          previousDragPoint &&
          (stateBeforeMove.preview ||
            stateBeforeMove.floatingPaste ||
            stateBeforeMove.inlineText ||
            isSelectionTool(stateBeforeMove.settings.tool))
        ) {
          flushView();
          const next = canvasAutoScroll(previousDragPoint, at, getSnapshot().view.pan, viewport());
          constrainDragInput = true;
          if (
            next.pan.x !== stateBeforeMove.view.pan.x ||
            next.pan.y !== stateBeforeMove.view.pan.y
          )
            editor.setView({
              pan: stateBeforeMove.document
                ? clampCanvasPan(
                    next.pan,
                    viewport(),
                    stateBeforeMove.document,
                    stateBeforeMove.view.zoom,
                    stateBeforeMove.view.tiledMode,
                  )
                : next.pan,
            });
        }
        previousDragPoint = at;
        if (lastCursorEvent) editor.pointerMove(inputAtScreen(pos, lastCursorEvent));
        schedule();
      },
      onEndDraw: (pos) => {
        flushView();
        if (lastCursorEvent) editor.pointerUp(inputAtScreen(pos, lastCursorEvent));
        syncTouchDrawing(false);
        schedule();
      },
      onCancelDraw: (preserveStroke) => {
        flushView();
        if (!(preserveStroke && editor.finishInterruptedGesture())) editor.cancelPointerGesture();
        syncTouchDrawing(false);
        schedule();
      },
      onTap: (pos) => {
        pointerScreen = pos;
        inside = true;
        triggerHapticRef.current(HapticFeedbackKind.Selection);
        if (lastCursorEvent) {
          const pointInput = inputAtScreen(pos, lastCursorEvent);
          editor.pointerDown(pointInput);
          editor.pointerUp(pointInput);
        }
        schedule();
      },
    });
    // Native cursor images preserve the OS accessibility size. Only install a
    // decoded PNG; retain the current cursor while the next contrast variant loads.
    const updatePaintingCursor = () => {
      if (
        simpleCrosshair ||
        quickTool === CanvasToolId.Hand ||
        quickTool === CanvasToolId.Move ||
        (!paintingCursorActive && !centerDotCursorActive) ||
        !inside ||
        !pointerScreen
      ) {
        pendingPaintingCursor = null;
        return;
      }
      const centerDot = paintingCursorZoom >= PAINTING_CURSOR_DOT_ZOOM_PER_SCALE * paintingScale;
      if (!paintingCursorActive && !centerDot) {
        pendingPaintingCursor = null;
        return;
      }
      let whiteBits = 0;
      if (!paintingColor) {
        const rect = readCanvasRect();
        const view = viewport();
        if (!view.width || !view.height || !rect.width || !rect.height) return;
        const cx = Math.floor((pointerScreen.x * canvas.width) / view.width);
        const cy = Math.floor((pointerScreen.y * canvas.height) / view.height);
        const sizeX = Math.max(1, Math.round((paintingScale * canvas.width) / rect.width));
        const sizeY = Math.max(1, Math.round((paintingScale * canvas.height) / rect.height));
        const sampleX = Math.max(0, cx - PAINTING_CURSOR_CENTER * sizeX);
        const sampleY = Math.max(0, cy - PAINTING_CURSOR_CENTER * sizeY);
        const sampleWidth =
          Math.min(canvas.width, cx + (PAINTING_CURSOR_CENTER + 1) * sizeX) - sampleX;
        const sampleHeight =
          Math.min(canvas.height, cy + (PAINTING_CURSOR_CENTER + 1) * sizeY) - sampleY;
        if (sampleWidth <= 0 || sampleHeight <= 0) return;
        const firstSample = renderer.sourcePoint(sampleX, sampleY);
        const lastSample = renderer.sourcePoint(
          sampleX + sampleWidth - 1,
          sampleY + sampleHeight - 1,
        );
        const sourceX = Math.max(0, firstSample.x);
        const sourceY = Math.max(0, firstSample.y);
        const sourceWidth = Math.min(Math.trunc(surfaceBounds.width), lastSample.x + 1) - sourceX;
        const sourceHeight = Math.min(Math.trunc(surfaceBounds.height), lastSample.y + 1) - sourceY;
        if (sourceWidth <= 0 || sourceHeight <= 0) return;
        const cpuSample = cpuSampleState;
        // Sample the CPU painting surface with the presentation's exact map.
        // Reading the displayed canvas forces a GPU readback even for a tiny cursor.
        const sampled = cpuSample
          ? null
          : context.getImageData(sourceX, sourceY, sourceWidth, sourceHeight).data;
        const sample = (x: number, y: number, bit: number) => {
          const px = cx + (x - PAINTING_CURSOR_CENTER) * sizeX;
          const py = cy + (y - PAINTING_CURSOR_CENTER) * sizeY;
          if (
            px < sampleX ||
            py < sampleY ||
            px >= sampleX + sampleWidth ||
            py >= sampleY + sampleHeight
          )
            return;
          const source = renderer.sourcePoint(px, py);
          if (
            source.x < sourceX ||
            source.y < sourceY ||
            source.x >= sourceX + sourceWidth ||
            source.y >= sourceY + sourceHeight
          )
            return;
          if (cpuSample) {
            const rgb = sampleCpuCanvasRgb(cpuSample, source.x, source.y);
            if (cursorNeedsWhite(rgb[0], rgb[1], rgb[2])) whiteBits |= 1 << bit;
            return;
          }
          const offset =
            ((source.y - sourceY) * sourceWidth + source.x - sourceX) * RGBA_CHANNEL_COUNT;
          if (cursorNeedsWhite(sampled![offset], sampled![offset + 1], sampled![offset + 2]))
            whiteBits |= 1 << bit;
        };
        if (paintingCursorActive)
          canvasInputPort.cursors.paintingCrosshairPixels.forEach(([x, y], bit) =>
            sample(x, y, bit),
          );
        if (centerDot) sample(PAINTING_CURSOR_CENTER, PAINTING_CURSOR_CENTER, CENTER_DOT_COLOR_BIT);
      }
      const key = `${paintingCursorActive}:${centerDot}:${whiteBits}`;
      if (pendingPaintingCursor === key) return;
      pendingPaintingCursor = key;
      void paintingCursorRenderer
        .prepare({
          scale: paintingScale,
          crosshair: paintingCursorActive,
          centerDot,
          whiteBits,
          color: paintingColor,
        })
        .then(
          (nextCursor) => {
            if (
              disposed ||
              pendingPaintingCursor !== key ||
              !inside ||
              quickTool === CanvasToolId.Hand ||
              quickTool === CanvasToolId.Move ||
              pan ||
              hoveredTransform
            )
              return;
            readyPaintingCursor = nextCursor;
            if (canvas.style.cursor !== nextCursor) canvas.style.cursor = nextCursor;
          },
          () => {
            if (pendingPaintingCursor === key) pendingPaintingCursor = null;
          },
        );
    };
    const antsTick = () => {
      antsTimer = undefined;
      if (document.hidden) return;
      antsState = requestSelectionAntsTick(antsState);
      schedule();
      // Keep the Aseprite repeating-timer cadence independent of RAF delivery;
      // pending ticks are painted current-phase-first on the next draw.
      if (!disposed && antsState.active) antsTimer = setTimeout(antsTick, 100);
    };
    const draw = () => {
      const drawStartedAt = performance.now();
      frame = 0;
      if (disposed) return;
      const nextBounds = surfaceBoundsRef.current;
      if (
        nextBounds.x !== surfaceBounds.x ||
        nextBounds.y !== surfaceBounds.y ||
        nextBounds.width !== surfaceBounds.width ||
        nextBounds.height !== surfaceBounds.height
      ) {
        surfaceBounds = nextBounds;
        resizeCanvasBuffer(
          sourceCanvas,
          surfaceBounds.width,
          surfaceBounds.height,
          CANVAS_BUFFER_BLOCK_SIZE,
        );
        renderer = new CanvasRenderer(surfaceBounds);
      }
      const state = getSnapshot(),
        v = viewport(),
        doc = state.document;
      if (v.width <= 0 || v.height <= 0) {
        stopAntsTimer();
        return;
      }
      const width = Math.max(1, Math.round(v.width * 2)),
        height = Math.max(1, Math.round(v.height * 2));
      // Cover the integer backing store before applying the logical transform.
      // clientWidth/scale can be fractional; painting only that extent repeatedly
      // alpha-composited its partially covered last row/column on prior frames.
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.fillStyle = assets.style.colors.editor_face;
      context.fillRect(0, 0, width, height);
      context.setTransform(2, 0, 0, 2, 0, 0);
      context.imageSmoothingEnabled = false;
      const cursors: Record<string, string> = {
        pencil: "crosshair",
        spray: "crosshair",
        eraser: "crosshair",
        eyedropper: "crosshair",
        zoom: "zoom-in",
        move: "move",
        bucket: "crosshair",
        line: "crosshair",
        rectangle: "crosshair",
        contour: "crosshair",
        blur: "crosshair",
        jumble: "crosshair",
        text: "crosshair",
        marquee: "crosshair",
        lasso: "crosshair",
        elliptical_marquee: "crosshair",
        polygonal_lasso: "crosshair",
        magic_wand: "crosshair",
        filled_rectangle: "crosshair",
        ellipse: "crosshair",
        filled_ellipse: "crosshair",
        curve: "crosshair",
        polygon: "crosshair",
        gradient: "crosshair",
      };
      const paintingTool =
        [
          "pencil",
          "spray",
          "eraser",
          "blur",
          "jumble",
          "bucket",
          "line",
          "rectangle",
          "contour",
        ].includes(state.settings.tool) || isShapeTool(state.settings.tool);
      const selectionTool = isSelectionTool(state.settings.tool);
      const quickToolActive =
        inside && quickTool === CanvasToolId.Eyedropper && activePointer === null;
      const movingSelection = !!(
        state.floatingPaste ||
        (state.pointer &&
          doc?.selection &&
          !state.preview &&
          canMoveSelectionPixels(
            selectionModeForInput(state.settings.selectionMode ?? SelectionMode.Replace, {
              shift: selectionModifier,
              ctrl: selectionCopyModifier,
              alt: optionModifier,
            }),
            state.settings.selectionMoveOnAddMode !== false,
            selectionCopyModifier && !selectionModifier,
          ) &&
          selectionTool &&
          state.settings.tool !== "magic_wand" &&
          maskContains(doc.selection, state.pointer))
      );
      const forbiddenPaint = paintingTool && !!doc && (!doc.layer.visible || !!doc.layer.locked);
      const paintingActive =
        paintingTool &&
        !forbiddenPaint &&
        !quickToolActive &&
        quickTool !== CanvasToolId.Move &&
        !hoveredTransform &&
        !pan &&
        quickTool !== CanvasToolId.Hand &&
        !movingSelection;
      const selectionActive =
        selectionTool &&
        !quickToolActive &&
        quickTool !== CanvasToolId.Move &&
        !hoveredTransform &&
        !pan &&
        quickTool !== CanvasToolId.Hand &&
        !movingSelection;
      const brushColor =
        paintingActive && doc
          ? libreSpriteWorkingBrushColor(
              state.settings.foreground,
              doc.timeline,
              doc.palette ?? state.palette,
              state.settings.foregroundIndex ?? undefined,
              state.settings.ink,
            )
          : undefined;
      const activeTimelineLayer = doc?.timeline?.layers[doc.timeline.activeLayer];
      const transparentLayer = !activeTimelineLayer || !isBackgroundLayer(activeTimelineLayer);
      const transparentInk =
        transparentLayer && brushColor?.[3] === 0 && state.settings.ink !== PaintInk.Shading;
      const rawCursorPoint =
        state.pointer && doc && pointerScreen
          ? screenToDocument(pointerScreen, v, doc, state.view)
          : state.pointer;
      const previewGeometry =
        inside && (paintingActive || selectionActive) && rawCursorPoint
          ? cursorPreviewGeometry(state, rawCursorPoint, cursorPreferences)
          : null;
      const tileMode = !!previewGeometry?.tileset;
      const previewMode = tileMode ? cursorPreferences.tilePreview : cursorPreferences.brushPreview;
      const effectBoundary =
        state.settings.tool === "jumble" ||
        (tileMode
          ? state.settings.tool === "eraser" || !state.settings.selectedTile
          : usesBrushBoundaryCursor(
              state.settings.tool,
              state.settings.brush.size,
              state.view.zoom,
              true,
              transparentInk,
            ));
      const previewPolicy = resolveBrushPreview(
        previewMode,
        state.view.brushPreview,
        effectBoundary,
      );
      // Match the native drawing state: hide the painted stamp preview while
      // drawing, but keep the brush boundary cursor visible.
      const showBrushFillPreview = !state.preview && previewPolicy.fill;
      const showBrushBoundary = previewPolicy.edges;
      const brushBoundary = paintingActive && showBrushBoundary;
      const centerOnly = selectionActive || (brushBoundary && !tileMode);
      const nextCursor = pan
        ? canvasInputPort.cursors.cursorStyle("scroll", "move")
        : quickToolActive
          ? canvasInputPort.cursors.editorCursor("eyedropper")
          : quickTool === CanvasToolId.Move
            ? canvasInputPort.cursors.cursorStyle(EditorCursorName.Move, "move")
            : quickTool === CanvasToolId.Hand || state.settings.tool === "hand"
              ? canvasInputPort.cursors.cursorStyle("scroll", "move")
              : hoveredTransform
                ? hoveredTransform === "bounds"
                  ? canvasInputPort.cursors.cursorStyle("move-selection", "move")
                  : hoveredTransform === "pivot"
                    ? canvasInputPort.cursors.cursorStyle("hand", "grab")
                    : canvasInputPort.cursors.selectionHandleCursor(
                        hoveredTransform,
                        state.selectionTransform?.bounds ??
                          doc?.selection ?? { width: 1, height: 1 },
                        state.selectionTransform?.angle ?? 0,
                      )
                : movingSelection
                  ? selectionCopyModifier
                    ? canvasInputPort.cursors.cursorStyle("normal_add", "copy")
                    : canvasInputPort.cursors.cursorStyle("move", "move")
                  : forbiddenPaint
                    ? canvasInputPort.cursors.cursorStyle("forbidden", "not-allowed")
                    : (paintingActive || selectionActive) && simpleCrosshair
                      ? canvasInputPort.cursors.cursorStyle("crosshair", "crosshair")
                      : paintingActive || selectionActive
                        ? centerOnly &&
                          state.view.zoom < PAINTING_CURSOR_DOT_ZOOM_PER_SCALE * paintingScale
                          ? "none"
                          : readyPaintingCursor
                        : (cursorRef.current ?? cursors[state.settings.tool] ?? "crosshair");
      if (canvas.style.cursor !== nextCursor) canvas.style.cursor = nextCursor;
      if (
        inside &&
        state.settings.tool === "slice" &&
        doc?.timeline &&
        rawCursorPoint &&
        !pan &&
        quickTool !== CanvasToolId.Hand
      ) {
        const sliceTarget =
          state.view.slices && doc.timeline.slices
            ? sliceGestureTargetAt({
                slices: doc.timeline.slices,
                selectedSliceIds: state.selectedSliceIds ?? [],
                frame: doc.timeline.activeFrame,
                cursor: rawCursorPoint,
                zoom: state.view.zoom,
                shift: modifierKeys.shiftKey,
              })
            : null;
        const sliceCursor = !sliceTarget
          ? (cursorRef.current ?? canvasInputPort.cursors.cursorStyle("crosshair", "crosshair"))
          : sliceTarget.mode === "move"
            ? canvasInputPort.cursors.cursorStyle("move", "move")
            : sliceTarget.handle
              ? canvasInputPort.cursors.cursorStyle(
                  `size_${sliceTarget.handle}`,
                  `${sliceTarget.handle}-resize`,
                )
              : canvasInputPort.cursors.cursorStyle("move", "move");
        if (canvas.style.cursor !== sliceCursor) canvas.style.cursor = sliceCursor;
      }
      const axisHover =
        inside && !pan && quickTool !== CanvasToolId.Hand && state.pointer
          ? hitSymmetry(
              documentToScreen(state.pointer, v, doc ?? { width: 1, height: 1 }, state.view),
            )
          : null;
      if (symmetryDrag || axisHover) {
        const axisCursor = canvasInputPort.cursors.cursorStyle(
          (symmetryDrag?.axis ?? axisHover?.axis) === "x" ? "size_we" : "size_ns",
          "move",
        );
        if (canvas.style.cursor !== axisCursor) canvas.style.cursor = axisCursor;
      }
      if (state.inlineText && !symmetryDrag && !axisHover) {
        const bounds = state.inlineText.bounds,
          pointer = state.pointer,
          pad = INLINE_TEXT_MOVE_REGION_PADDING / state.view.zoom;
        const inText =
          !!pointer &&
          pointer.x >= bounds.x &&
          pointer.y >= bounds.y &&
          pointer.x < bounds.x + bounds.width &&
          pointer.y < bounds.y + bounds.height;
        const inMoveArea =
          !!pointer &&
          pointer.x >= bounds.x - pad &&
          pointer.y >= bounds.y - pad &&
          pointer.x < bounds.x + bounds.width + pad &&
          pointer.y < bounds.y + bounds.height + pad;
        const textCursor =
          inMoveArea && !inText
            ? canvasInputPort.cursors.cursorStyle(EditorCursorName.Move, "move")
            : canvasInputPort.cursors.cursorStyle(EditorCursorName.Normal);
        if (canvas.style.cursor !== textCursor) canvas.style.cursor = textCursor;
      }
      paintingCursorActive =
        paintingActive && (!brushBoundary || tileMode) && !symmetryDrag && !axisHover && !!doc;
      centerDotCursorActive = centerOnly && !symmetryDrag && !axisHover && !!doc;
      paintingCursorZoom = state.view.zoom;
      if (!doc) {
        presentationColors.clear();
        resetImageUpload();
        layerFlash.reset();
        uploadedFlashId = 0;
        stopAntsTimer();
        present();
        updatePaintingCursor();
        return;
      }
      const autoGuidesColor =
        state.settings.autoGuidesColor ?? DEFAULT_GUIDE_SLICE_PREFERENCES.autoGuidesColor;
      const [guideRed, guideGreen, guideBlue] = parseEditorColor(autoGuidesColor);
      const guideTextColor = cursorNeedsWhite(guideRed, guideGreen, guideBlue) ? "#fff" : "#000";
      const origin = editorCanvasRasterOrigin(v, doc, state.view),
        zoom = state.view.zoom;
      const tiledMode = state.view.tiledMode ?? 0,
        tiles = tiledCanvasLayout(doc.width, doc.height, tiledMode),
        tileBounds = {
          x: -tiles.mainTile.x,
          y: -tiles.mainTile.y,
          width: tiles.width,
          height: tiles.height,
        };
      const rasterBounds = editorCanvasRasterBounds(tileBounds, origin, zoom);
      const right = rasterBounds.x + rasterBounds.width;
      const bottom = rasterBounds.y + rasterBounds.height;
      const floating = state.floatingPaste;
      const offsetPhaseSafe = canOffsetRaster(
        { x: origin.x * CANVAS_BACKING_SCALE, y: origin.y * CANVAS_BACKING_SCALE },
        doc,
        zoom * CANVAS_BACKING_SCALE,
      );
      // Retain a full raster during view-only pan updates rather than switching
      // representations and uploading on every pan sample.
      const borrowRaster =
        offsetPhaseSafe && (imageBorrowMode !== false || imageRevision !== state.pixelRevision);
      const nextBaseKey = [
        doc.id,
        doc.width,
        doc.height,
        state.pixelRevision,
        workingColorProfile(doc.timeline),
        doc.timeline?.activeLayer,
        doc.timeline?.range,
        state.view,
        state.playing,
        state.settings,
        state.preview,
        state.linePreview,
        state.inlineText,
        floating,
        surfaceBounds.x,
        surfaceBounds.y,
        width,
        height,
      ];
      const reuseBase =
        baseContext &&
        nextBaseKey.length === baseKey.length &&
        nextBaseKey.every((value, index) => value === baseKey[index]);
      if (reuseBase) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.drawImage(baseCanvas, 0, 0, width, height, 0, 0, width, height);
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.save();
        context.translate(origin.x, origin.y);
        context.scale(zoom, zoom);
      } else {
        // Image, checkerboard, grids and outline share one raster coordinate map.
        // Keep the border below decorators so handles remain visible above it.
        context.fillStyle = assets.style.colors.editor_sprite_border;
        context.fillRect(rasterBounds.x - 1, rasterBounds.y - 1, rasterBounds.width + 2, 1);
        context.fillRect(rasterBounds.x - 1, bottom, rasterBounds.width + 2, 1);
        context.fillRect(rasterBounds.x - 1, rasterBounds.y, 1, rasterBounds.height);
        context.fillRect(right, rasterBounds.y, 1, rasterBounds.height);
        context.fillStyle = assets.style.colors.editor_sprite_bottom_border;
        context.fillRect(rasterBounds.x - 1, bottom + 1, rasterBounds.width + 2, 1);
        context.save();
        context.translate(origin.x, origin.y);
        context.scale(zoom, zoom);
        context.save();
        context.setTransform(CANVAS_BACKING_SCALE, 0, 0, CANVAS_BACKING_SCALE, 0, 0);
        context.beginPath();
        context.rect(rasterBounds.x, rasterBounds.y, rasterBounds.width, rasterBounds.height);
        context.clip();
        context.translate(origin.x, origin.y);
        context.scale(zoom, zoom);
        paintCheckerboard(context, displayPreferences, tileBounds, origin, zoom, v, rasterBounds);
        referenceViewportUsed =
          !tiledMode && drawReferenceViewport(context, origin, v, CANVAS_BACKING_SCALE);
        if (!referenceViewportUsed) {
          if (imageDocumentId !== undefined && imageDocumentId !== doc.id) {
            resetImageUpload();
          }
          const rasterScale = zoom * CANVAS_BACKING_SCALE;
          const profile = workingColorProfile(doc.timeline);
          const onionSkinActive = !!state.view.onionSkin?.active && !state.playing;
          const activeLayer = doc.timeline?.activeLayer;
          const timelineRange = doc.timeline?.range;
          const displayOptionsChanged =
            imageOnionSkin !== state.view.onionSkin ||
            imagePlaying !== state.playing ||
            imageNonActiveLayersOpacity !== state.view.nonActiveLayersOpacity ||
            imageActiveLayer !== activeLayer ||
            imageTimelineRange !== timelineRange;
          const contentChanged =
            imageDocumentId !== doc.id ||
            imageRevision !== state.pixelRevision ||
            imageTiledMode !== tiledMode ||
            imageBorrowMode !== borrowRaster ||
            imageRasterScale !== rasterScale ||
            imageProfile !== profile ||
            displayOptionsChanged ||
            imageFloating !== state.floatingPaste ||
            imageInline !== state.inlineText ||
            imagePreview !== state.preview ||
            imageLinePreview !== state.linePreview ||
            (state.preview && imageSettings !== state.settings) ||
            (state.linePreview && imageSettings !== state.settings);
          const croppedViewChanged =
            !contentChanged &&
            imageUploadMode === RasterUploadMode.Cropped &&
            imageFullRect !== null &&
            !isCroppedUploadCovered(
              { x: imageX, y: imageY, width: imageUploadWidth, height: imageUploadHeight },
              imageFullRect,
              doc,
              {
                viewport: v,
                origin,
                zoom,
                backingScale: CANVAS_BACKING_SCALE,
                tiledMode,
              },
            );
          const viewportViewChanged =
            !contentChanged &&
            imageUploadMode === RasterUploadMode.Viewport &&
            (imageViewportOriginX !== origin.x ||
              imageViewportOriginY !== origin.y ||
              imageViewportBackingWidth !== width ||
              imageViewportBackingHeight !== height);
          if (contentChanged || croppedViewChanged || viewportViewChanged) {
            const raster = tiledMode
              ? editor.previewDisplayRaster(false)
              : editor.previewDisplayRaster(borrowRaster);
            const image = presentationColors.convert(
              raster.pixels,
              profile,
              onionSkinActive ||
                state.preview ||
                state.linePreview ||
                state.inlineText ||
                state.floatingPaste ||
                state.selectionTransform
                ? null
                : state.pixelRevision,
              state.rasterChange,
            );
            const clipLeft = Math.max(0, Math.round(rasterBounds.x * CANVAS_BACKING_SCALE));
            const clipTop = Math.max(0, Math.round(rasterBounds.y * CANVAS_BACKING_SCALE));
            const clipRight = Math.min(
              width,
              Math.round((rasterBounds.x + rasterBounds.width) * CANVAS_BACKING_SCALE),
            );
            const clipBottom = Math.min(
              height,
              Math.round((rasterBounds.y + rasterBounds.height) * CANVAS_BACKING_SCALE),
            );
            const uploadView = {
              viewport: v,
              origin,
              zoom,
              backingScale: CANVAS_BACKING_SCALE,
              backingViewportRect: {
                x: clipLeft,
                y: clipTop,
                width: Math.max(0, clipRight - clipLeft),
                height: Math.max(0, clipBottom - clipTop),
              },
              tiledMode,
            };
            const upload = planRasterUpload({
              raster,
              document: doc,
              view: uploadView,
              cachedCroppedRect:
                imageUploadMode === RasterUploadMode.Cropped &&
                imageUploadWidth > 0 &&
                imageUploadHeight > 0
                  ? { x: imageX, y: imageY, width: imageUploadWidth, height: imageUploadHeight }
                  : null,
            });
            const pixelsData = image.data;
            const sameSource =
              imageSourceBuffer === pixelsData.buffer &&
              imageSourceByteOffset === pixelsData.byteOffset &&
              imageSourceWidth === image.width &&
              imageSourceHeight === image.height;
            const change = state.rasterChange;
            const canPartialChange =
              sameSource &&
              change?.pixels === raster.pixels &&
              change.fromRevision <= imageRevision &&
              change.revision === state.pixelRevision;
            if (upload.mode === RasterUploadMode.Full) {
              uploadImageData = null;
              imageFullRect = null;
              imageViewportMaps = null;
              const uploadWidth = Math.max(1, upload.width);
              const uploadHeight = Math.max(1, upload.height);
              const sameGeometry =
                imageUploadMode === RasterUploadMode.Full &&
                imageCanvas.width === uploadWidth &&
                imageCanvas.height === uploadHeight &&
                imageX === upload.x &&
                imageY === upload.y &&
                imageWriteX === upload.writeX &&
                imageWriteY === upload.writeY;
              if (imageCanvas.width !== uploadWidth) imageCanvas.width = uploadWidth;
              if (imageCanvas.height !== uploadHeight) imageCanvas.height = uploadHeight;
              if (!sameSource || !imageData)
                imageData = new ImageData(
                  pixelsData as Uint8ClampedArray<ArrayBuffer>,
                  image.width,
                  image.height,
                );
              const unchangedPixels =
                sameSource &&
                sameGeometry &&
                !displayOptionsChanged &&
                imageRevision === state.pixelRevision &&
                imageProfile === profile;
              if (unchangedPixels) {
                rasterUploadMode = RasterUploadDiagnosticMode.Unchanged;
                // New pointer/preview descriptors can still refer to the same
                // unchanged raster. Keep the existing upload in that case.
              } else if (
                canPartialChange &&
                sameGeometry &&
                upload.width > 0 &&
                upload.height > 0
              ) {
                rasterUploadMode = RasterUploadDiagnosticMode.Partial;
                const bounds = change.bounds;
                imageContext.putImageData(
                  imageData,
                  upload.writeX,
                  upload.writeY,
                  bounds.x,
                  bounds.y,
                  bounds.width,
                  bounds.height,
                );
              } else {
                rasterUploadMode = RasterUploadDiagnosticMode.Full;
                imageContext.clearRect(0, 0, uploadWidth, uploadHeight);
                if (upload.width && upload.height)
                  imageContext.putImageData(imageData, upload.writeX, upload.writeY);
              }
              imageUploadMode = RasterUploadMode.Full;
              imageX = upload.x;
              imageY = upload.y;
              imageUploadWidth = upload.width;
              imageUploadHeight = upload.height;
              imageWriteX = upload.writeX;
              imageWriteY = upload.writeY;
            } else if (upload.mode === RasterUploadMode.Cropped) {
              imageData = null;
              imageViewportMaps = null;
              if (upload.width === 0 || upload.height === 0) {
                if (imageCanvas.width !== 0) imageCanvas.width = 0;
                if (imageCanvas.height !== 0) imageCanvas.height = 0;
                uploadImageData = null;
                rasterUploadMode = RasterUploadDiagnosticMode.Unchanged;
              } else {
                const sameGeometry =
                  imageUploadMode === RasterUploadMode.Cropped &&
                  imageCanvas.width === upload.width &&
                  imageCanvas.height === upload.height &&
                  uploadImageData?.width === upload.width &&
                  uploadImageData?.height === upload.height &&
                  imageX === upload.x &&
                  imageY === upload.y &&
                  imageWriteX === upload.writeX &&
                  imageWriteY === upload.writeY;
                if (imageCanvas.width !== upload.width) imageCanvas.width = upload.width;
                if (imageCanvas.height !== upload.height) imageCanvas.height = upload.height;
                if (
                  !uploadImageData ||
                  uploadImageData.width !== upload.width ||
                  uploadImageData.height !== upload.height
                )
                  uploadImageData = imageContext.createImageData(upload.width, upload.height);
                const unchangedPixels =
                  sameSource &&
                  sameGeometry &&
                  !displayOptionsChanged &&
                  imageRevision === state.pixelRevision &&
                  imageProfile === profile;
                if (unchangedPixels) {
                  rasterUploadMode = RasterUploadDiagnosticMode.Unchanged;
                } else if (canPartialChange && sameGeometry) {
                  rasterUploadMode = RasterUploadDiagnosticMode.Partial;
                  const dirty = copyCroppedRasterPixels(
                    image,
                    uploadImageData,
                    upload,
                    change.bounds,
                  );
                  if (dirty)
                    imageContext.putImageData(
                      uploadImageData,
                      0,
                      0,
                      dirty.x,
                      dirty.y,
                      dirty.width,
                      dirty.height,
                    );
                } else {
                  rasterUploadMode = RasterUploadDiagnosticMode.Full;
                  copyCroppedRasterPixels(image, uploadImageData, upload);
                  imageContext.putImageData(uploadImageData, 0, 0);
                }
              }
              imageUploadMode = RasterUploadMode.Cropped;
              imageX = upload.x;
              imageY = upload.y;
              imageUploadWidth = upload.width;
              imageUploadHeight = upload.height;
              imageWriteX = upload.writeX;
              imageWriteY = upload.writeY;
              imageFullRect = upload.fullRect;
            } else {
              imageData = null;
              imageFullRect = null;
              if (upload.width === 0 || upload.height === 0) {
                if (imageCanvas.width !== 0) imageCanvas.width = 0;
                if (imageCanvas.height !== 0) imageCanvas.height = 0;
                uploadImageData = null;
                imageViewportMaps = null;
                rasterUploadMode = RasterUploadDiagnosticMode.Unchanged;
              } else {
                const sameGeometry =
                  imageUploadMode === RasterUploadMode.Viewport &&
                  imageCanvas.width === upload.width &&
                  imageCanvas.height === upload.height &&
                  uploadImageData?.width === upload.width &&
                  uploadImageData?.height === upload.height &&
                  imageViewportDstX === upload.dstX &&
                  imageViewportDstY === upload.dstY &&
                  imageViewportDstWidth === upload.dstWidth &&
                  imageViewportDstHeight === upload.dstHeight &&
                  imageViewportOriginX === origin.x &&
                  imageViewportOriginY === origin.y &&
                  imageRasterScale === rasterScale &&
                  imageTiledMode === tiledMode &&
                  imageViewportRasterX === raster.x &&
                  imageViewportRasterY === raster.y &&
                  imageSourceWidth === image.width &&
                  imageSourceHeight === image.height &&
                  imageViewportMaps !== null;
                if (imageCanvas.width !== upload.width) imageCanvas.width = upload.width;
                if (imageCanvas.height !== upload.height) imageCanvas.height = upload.height;
                if (
                  !uploadImageData ||
                  uploadImageData.width !== upload.width ||
                  uploadImageData.height !== upload.height
                )
                  uploadImageData = imageContext.createImageData(upload.width, upload.height);
                if (!sameGeometry) {
                  imageViewportMaps = buildViewportSampleMaps(
                    upload,
                    { x: raster.x, y: raster.y, width: image.width, height: image.height },
                    doc,
                    uploadView,
                  );
                }
                const unchangedPixels =
                  sameSource &&
                  sameGeometry &&
                  !displayOptionsChanged &&
                  imageRevision === state.pixelRevision &&
                  imageProfile === profile;
                if (unchangedPixels) {
                  rasterUploadMode = RasterUploadDiagnosticMode.Unchanged;
                } else if (canPartialChange && sameGeometry && imageViewportMaps) {
                  rasterUploadMode = RasterUploadDiagnosticMode.Partial;
                  const dirty = sampleViewportRasterPixels(
                    image,
                    uploadImageData,
                    imageViewportMaps,
                    change.bounds,
                  );
                  if (dirty)
                    imageContext.putImageData(
                      uploadImageData,
                      0,
                      0,
                      dirty.x,
                      dirty.y,
                      dirty.width,
                      dirty.height,
                    );
                } else if (imageViewportMaps) {
                  rasterUploadMode = RasterUploadDiagnosticMode.Full;
                  sampleViewportRasterPixels(image, uploadImageData, imageViewportMaps);
                  imageContext.putImageData(uploadImageData, 0, 0);
                }
              }
              imageUploadMode = RasterUploadMode.Viewport;
              imageUploadWidth = upload.width;
              imageUploadHeight = upload.height;
              imageViewportDstX = upload.dstX;
              imageViewportDstY = upload.dstY;
              imageViewportDstWidth = upload.dstWidth;
              imageViewportDstHeight = upload.dstHeight;
              imageViewportOriginX = origin.x;
              imageViewportOriginY = origin.y;
              imageViewportBackingWidth = width;
              imageViewportBackingHeight = height;
              imageViewportRasterX = raster.x;
              imageViewportRasterY = raster.y;
            }
            imageDocumentId = doc.id;
            cpuImage = {
              data: pixelsData,
              width: image.width,
              height: image.height,
              x: tiledMode ? 0 : raster.x,
              y: tiledMode ? 0 : raster.y,
            };
            imageSourceBuffer = pixelsData.buffer;
            imageSourceByteOffset = pixelsData.byteOffset;
            imageSourceWidth = image.width;
            imageSourceHeight = image.height;
            imageRasterScale = rasterScale;
            imageTiledMode = tiledMode;
            imageBorrowMode = borrowRaster;
            imageProfile = profile;
            imageOnionSkin = state.view.onionSkin;
            imagePlaying = state.playing;
            imageNonActiveLayersOpacity = state.view.nonActiveLayersOpacity;
            imageActiveLayer = activeLayer;
            imageTimelineRange = timelineRange;
            imageRevision = state.pixelRevision;
            imageFloating = state.floatingPaste;
            imageInline = state.inlineText;
            imagePreview = state.preview;
            imageLinePreview = state.linePreview;
            imageSettings = state.settings;
          }
          if (imageUploadMode === RasterUploadMode.Viewport) {
            if (
              imageUploadWidth > 0 &&
              imageUploadHeight > 0 &&
              imageViewportDstWidth > 0 &&
              imageViewportDstHeight > 0
            ) {
              context.save();
              context.setTransform(1, 0, 0, 1, 0, 0);
              context.imageSmoothingEnabled = false;
              context.drawImage(
                imageCanvas,
                0,
                0,
                imageUploadWidth,
                imageUploadHeight,
                imageViewportDstX,
                imageViewportDstY,
                imageViewportDstWidth,
                imageViewportDstHeight,
              );
              context.restore();
            }
          } else if (imageUploadWidth > 0 && imageUploadHeight > 0) {
            for (const tile of tiles.tiles)
              context.drawImage(
                imageCanvas,
                tile.x - tiles.mainTile.x + imageX,
                tile.y - tiles.mainTile.y + imageY,
              );
          }
        }
        cpuPixelGrid = null;
        if (state.view.pixelGrid) {
          const pixelGrid = libreSpritePixelGridGeometry(
            tileBounds,
            origin,
            zoom,
            {
              x: 0,
              y: 0,
              width: v.width,
              height: v.height,
            },
            displayPreferences.pixelGridOpacity,
            displayPreferences.pixelGridAutoOpacity,
          );
          if (pixelGrid.lines.length) {
            cpuPixelGrid = buildCpuGridOverlay(
              pixelGrid.lines,
              rasterBounds,
              displayPreferences.pixelGridColor,
              pixelGrid.alpha,
            );
            context.save();
            context.setTransform(2, 0, 0, 2, 0, 0);
            context.beginPath();
            context.rect(rasterBounds.x, rasterBounds.y, rasterBounds.width, rasterBounds.height);
            context.clip();
            context.globalAlpha = pixelGrid.alpha / UINT8_MAX;
            context.fillStyle = displayPreferences.pixelGridColor;
            paintGridLines(context, pixelGrid.lines, rasterBounds);
            context.restore();
          }
        }
        cpuGrid = null;
        if (state.view.grid) {
          const gridOrigin = {
            x: origin.x + tileBounds.x * zoom,
            y: origin.y + tileBounds.y * zoom,
          };
          const grid = libreSpriteGridGeometry(
            tiles,
            gridOrigin,
            zoom,
            {
              width: state.view.gridWidth,
              height: state.view.gridHeight,
            },
            displayPreferences.gridOpacity,
            displayPreferences.gridAutoOpacity,
          );
          if (grid.lines.length) {
            grid.bounds = rasterBounds;
            grid.lines = offsetGridLines(grid.bounds, gridOrigin, zoom, {
              x: (state.view.gridX ?? 0) + tiles.mainTile.x,
              y: (state.view.gridY ?? 0) + tiles.mainTile.y,
              width: state.view.gridWidth,
              height: state.view.gridHeight,
            });
            cpuGrid = buildCpuGridOverlay(
              grid.lines,
              rasterBounds,
              displayPreferences.gridColor,
              grid.alpha,
            );
            context.save();
            context.setTransform(2, 0, 0, 2, 0, 0);
            context.beginPath();
            context.rect(grid.bounds.x, grid.bounds.y, grid.bounds.width, grid.bounds.height);
            context.clip();
            context.globalAlpha = grid.alpha / UINT8_MAX;
            context.fillStyle = displayPreferences.gridColor;
            // Aseprite horizontal lines precede vertical lines; intersections blend
            // twice, so do not merge these rectangles into a single filled path.
            paintGridLines(context, grid.lines, rasterBounds);
            context.restore();
          }
        }
        context.restore();
        if (baseContext) {
          if (activePointer !== null && !pan && !doc.selection) {
            baseKey = [];
          } else {
            resizeCanvasBuffer(baseCanvas, width, height, CANVAS_BUFFER_BLOCK_SIZE);
            baseContext.setTransform(1, 0, 0, 1, 0, 0);
            baseContext.drawImage(sourceCanvas, 0, 0, width, height, 0, 0, width, height);
            baseKey = nextBaseKey;
          }
        }
      }
      const activeFlash = layerFlash.update(state, flashLayerEnabledRef.current, drawStartedAt);
      if (activeFlash && flashContext) {
        if (uploadedFlashId !== activeFlash.id) {
          const maskPixels = activeFlash.mask.pixels;
          if (flashCanvas.width !== maskPixels.width) flashCanvas.width = maskPixels.width;
          if (flashCanvas.height !== maskPixels.height) flashCanvas.height = maskPixels.height;
          flashContext.putImageData(
            new ImageData(
              maskPixels.data as Uint8ClampedArray<ArrayBuffer>,
              maskPixels.width,
              maskPixels.height,
            ),
            0,
            0,
          );
          uploadedFlashId = activeFlash.id;
        }
        context.save();
        context.setTransform(CANVAS_BACKING_SCALE, 0, 0, CANVAS_BACKING_SCALE, 0, 0);
        context.beginPath();
        context.rect(rasterBounds.x, rasterBounds.y, rasterBounds.width, rasterBounds.height);
        context.clip();
        context.translate(origin.x, origin.y);
        context.scale(zoom, zoom);
        context.globalAlpha = activeFlash.alpha;
        context.imageSmoothingEnabled = false;
        for (const tile of tiles.tiles) {
          context.drawImage(
            flashCanvas,
            tile.x - tiles.mainTile.x + activeFlash.mask.x + activeFlash.offsetX,
            tile.y - tiles.mainTile.y + activeFlash.mask.y + activeFlash.offsetY,
          );
        }
        context.restore();
      }
      const outline = (path: Path2D, dashed = false) => {
        context.lineWidth = 1 / zoom;
        context.strokeStyle = "#000";
        context.setLineDash([]);
        context.stroke(path);
        context.lineWidth = 0.5 / zoom;
        context.strokeStyle = "#fff";
        context.setLineDash(dashed ? [3 / zoom, 3 / zoom] : []);
        context.lineDashOffset = -((Date.now() / 120) % 6) / zoom;
        context.stroke(path);
        context.setLineDash([]);
      };
      const outlineBrushBoundary = (
        edges: readonly [number, number, number, number][],
        cpuSample: CpuCanvasSampleState | null,
      ) => {
        // BrushPreview's default mask cursor uses one contrast color per edge.
        context.setLineDash([]);
        if (paintingColor) {
          context.fillStyle = paintingColor;
          for (const [x1, y1, x2, y2] of edges) {
            if (y1 === y2) context.fillRect(x1, y1 - 0.5 / zoom, x2 - x1, 1 / zoom);
            else context.fillRect(x1 - 0.5 / zoom, y1, 1 / zoom, y2 - y1);
          }
          return;
        }
        const probes = edges.map(
          ([x1, y1, x2, y2]) =>
            [
              Math.floor((origin.x + (x1 + x2) * 0.5 * zoom) * 2),
              Math.floor((origin.y + (y1 + y2) * 0.5 * zoom) * 2),
            ] as const,
        );
        const needsWhite = createCanvasContrastSampler(context, cpuSample, probes);
        for (let i = 0; i < edges.length; i++) {
          const [x1, y1, x2, y2] = edges[i];
          const [sampleX, sampleY] = probes[i];
          context.fillStyle = needsWhite(sampleX, sampleY) ? "#fff" : "#000";
          if (y1 === y2) context.fillRect(x1, y1 - 0.5 / zoom, x2 - x1, 1 / zoom);
          else context.fillRect(x1 - 0.5 / zoom, y1, 1 / zoom, y2 - y1);
        }
      };
      const allowLayerEdges = !state.preview || state.preview.tool === "move" || !!pan;
      const autoGuides = getAutoCelGuides(doc, {
        enabled: state.view.guides && !floating,
        tool: state.settings.tool,
        modifierActive: autoGuidesModifier,
        pointer: inside ? state.pointer : null,
        allowLayerEdges,
        screenScale: zoom,
      });
      let cpuLayerEdges: CpuLayerEdgesOverlay | null | undefined = null;
      if (allowLayerEdges && (state.view.layerEdges || autoGuides.showBounds)) {
        const edges = documentLayerEdgeGeometry(
          {
            x: doc.layer.x,
            y: doc.layer.y,
            width: doc.layer.pixels.width,
            height: doc.layer.pixels.height,
          },
          origin,
          zoom,
        );
        const layerEdgesColor =
          state.settings.layerEdgesColor ?? DEFAULT_GUIDE_SLICE_PREFERENCES.layerEdgesColor;
        const parsedLayerEdgesColor = parseCssRgba(layerEdgesColor);
        if (edges.length)
          cpuLayerEdges = parsedLayerEdgesColor
            ? { edges, color: parsedLayerEdgesColor }
            : undefined;
        context.save();
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.fillStyle = layerEdgesColor;
        for (const edge of edges) context.fillRect(edge.x, edge.y, edge.width, edge.height);
        context.restore();
        const timeline = doc.timeline;
        const cel = timeline?.frames[timeline.activeFrame]?.cels[timeline.activeLayer];
        const set = timeline?.tilesets?.find((item) => item.id === activeTimelineLayer?.tilesetId);
        const tileScreenHeight = (set?.tileHeight ?? 0) * zoom;
        const fontSize = uiFontHeight() / 2;
        const lineHeight = fontSize + 1;
        if (
          assets &&
          (state.view.tileNumbers ?? true) &&
          activeTimelineLayer?.kind === "tilemap" &&
          cel?.tilemap &&
          set &&
          tileScreenHeight > lineHeight
        ) {
          const visible = {
            x: -origin.x / zoom,
            y: -origin.y / zoom,
            width: v.width / zoom,
            height: v.height / zoom,
          };
          const labels = tileNumberLabels(
            cel.tilemap,
            set.baseIndex,
            cel.x,
            cel.y,
            set.tileWidth,
            set.tileHeight,
            visible,
          );
          context.save();
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.beginPath();
          context.rect(0, 0, v.width * 2, v.height * 2);
          context.clip();
          for (const label of labels) {
            const cx = Math.trunc(origin.x + (label.x + set.tileWidth / 2) * zoom);
            const cy = Math.trunc(origin.y + (label.y + set.tileHeight / 2) * zoom);
            const paint = (value: string, y: number) => {
              const width = measureUiText(value);
              const x = cx * 2 - Math.trunc(width / 2);
              context.fillStyle = autoGuidesColor;
              context.fillRect(x, y, width, lineHeight * 2);
              paintUiText(context, assets, value, x, y, {
                font: FontRole.Primary,
                color: guideTextColor,
              });
            };
            const numberY = Math.trunc((cy - fontSize / 2) * 2);
            paint(label.number, numberY);
            if (label.flags && tileScreenHeight > 2 * lineHeight)
              paint(label.flags, numberY + lineHeight * 2);
          }
          context.restore();
        }
      }
      if (autoGuides.comparisonBounds) {
        context.save();
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.fillStyle = autoGuidesColor;
        for (const edge of documentLayerEdgeGeometry(autoGuides.comparisonBounds, origin, zoom))
          context.fillRect(edge.x, edge.y, edge.width, edge.height);
        context.restore();
      }
      for (const guide of autoGuides.measurements) {
        const geometry = documentAutoGuideGeometry(guide, origin, zoom, doc),
          line = geometry.line;
        context.save();
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.fillStyle = autoGuidesColor;
        context.fillRect(line.x, line.y, line.width, line.height);
        const extension = geometry.extension;
        if (extension)
          for (
            let y = Math.max(0, extension.y);
            y < Math.min(v.height, extension.y + extension.height);
            y++
          )
            for (
              let x = Math.max(0, extension.x);
              x < Math.min(v.width, extension.x + extension.width);
              x++
            ) {
              if (documentGuideDashVisible(x + surfaceBounds.x / 2, y + surfaceBounds.y / 2))
                context.fillRect(x, y, 1, 1);
            }
        if (assets) {
          const text = `${guide.distance}px`,
            width = measureUiText(text, FontRole.Primary),
            height = 14;
          const x =
            guide.axis === "horizontal"
              ? geometry.midpoint - Math.trunc(width / 4)
              : geometry.position;
          const y =
            guide.axis === "horizontal"
              ? geometry.position - height / 2
              : geometry.midpoint - Math.trunc(height / 4);
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.fillRect(x * 2, y * 2, width, height);
          paintUiText(context, assets, text, x * 2, y * 2, {
            font: FontRole.Primary,
            color: guideTextColor,
          });
        }
        context.restore();
      }
      const inline = state.inlineText;
      if (inline) {
        const border = new Path2D();
        border.rect(inline.bounds.x, inline.bounds.y, inline.bounds.width, inline.bounds.height);
        outline(border, true);
        const a = inline.advances[inline.selectionStart] ?? 0,
          b = inline.advances[inline.selectionEnd] ?? a;
        context.save();
        if (a !== b) {
          context.globalCompositeOperation = "difference";
          context.fillStyle = "#ffffff";
          context.fillRect(
            inline.bounds.x + Math.min(a, b),
            inline.bounds.y,
            Math.abs(b - a),
            inline.pixels.height,
          );
        } else if (Math.floor(Date.now() / 500) % 2 === 0) {
          context.fillStyle = "#000000";
          context.fillRect(inline.bounds.x + a, inline.bounds.y, 1 / zoom, inline.pixels.height);
        }
        context.restore();
      }
      const selectionGesture =
        state.preview && isSelectionTool(state.preview.tool) ? state.preview : null;
      if (
        selectionGesture &&
        (selectionPreviewSource !== selectionGesture ||
          selectionPreviewSettings !== state.settings ||
          selectionPreviewBase !== doc.selection)
      ) {
        selectionPreviewMask = editor.previewSelection();
        selectionPreviewSource = selectionGesture;
        selectionPreviewSettings = state.settings;
        selectionPreviewBase = doc.selection;
      }
      if (!selectionGesture) selectionPreviewSource = null;
      const selection =
        state.preview?.tool === CanvasToolId.Move || (floating && !state.selectionTransform)
          ? null
          : selectionGesture
            ? selectionPreviewMask
            : doc.selection;
      if (selection !== selectionCache) {
        selectionCache = selection;
        selectionDocumentSegments = selection ? selectionBoundarySegments(selection) : [];
        selectionScreenSource = null;
        // A cleared mask is also represented by null. Reset the projected
        // boundary now, since the projection cache sees null as unchanged.
        selectionScreenSegments = [];
      }
      if (
        selectionScreenSource !== selection ||
        selectionScreenOrigin.x !== origin.x ||
        selectionScreenOrigin.y !== origin.y ||
        selectionScreenZoom !== zoom
      ) {
        selectionScreenSource = selection;
        selectionScreenOrigin = { x: origin.x, y: origin.y };
        selectionScreenZoom = zoom;
        selectionScreenSegments = projectSelectionBoundarySegments(
          selectionDocumentSegments,
          origin,
          zoom,
        );
      }
      const showSelectionEdges = state.view.selectionEdges || !!selectionGesture;
      const selectionAntsShaderOffset = selectionShaderOffset(v, doc, zoom, origin);
      syncAntsPhase(showSelectionEdges && selectionScreenSegments.length > 0);
      const drawnSelectionAntsOffset = antsState.offset;
      drawSelectionBoundary(
        showSelectionEdges ? selectionScreenSegments : [],
        selectionAntsShaderOffset,
      );
      if (showSelectionEdges && selectionScreenSegments.length)
        antsState = paintSelectionAnts(antsState).state;
      if (floating && !state.selectionTransform) {
        const border = new Path2D();
        border.rect(floating.x, floating.y, floating.pixels.width, floating.pixels.height);
        outline(border, true);
      }
      if (doc.timeline && state.view.slices !== false) {
        const selected = state.selectedSliceIds ?? [],
          line = 1 / zoom;
        context.save();
        context.lineWidth = line;
        for (const slice of doc.timeline.slices ?? []) {
          const key = sliceKeyAt(slice, doc.timeline.activeFrame);
          if (!key) continue;
          const b = key.bounds,
            hex = (
              slice.color ??
              state.settings.defaultSliceColor ??
              DEFAULT_GUIDE_SLICE_PREFERENCES.defaultSliceColor
            ).replace(/^#/, ""),
            red = Number.parseInt(hex.slice(0, 2), 16) || 0,
            green = Number.parseInt(hex.slice(2, 4), 16) || 0,
            blue = Number.parseInt(hex.slice(4, 6), 16) || 0,
            alpha = hex.length >= 8 ? Number.parseInt(hex.slice(6, 8), 16) : UINT8_MAX;
          context.fillStyle = `rgba(${red},${green},${blue},${alpha / 1020})`;
          context.strokeStyle = context.fillStyle;
          if (key.center) {
            const c = key.center,
              x = b.x + c.x,
              y = b.y + c.y;
            for (const xx of [x, x + c.width])
              if (xx > b.x && xx < b.x + b.width) context.fillRect(xx, b.y, line, b.height);
            for (const yy of [y, y + c.height])
              if (yy > b.y && yy < b.y + b.height) context.fillRect(b.x, yy, b.width, line);
          }
          if (key.pivot) context.strokeRect(b.x + key.pivot.x, b.y + key.pivot.y, 1, 1);
          if (state.settings.tool === "slice" && selected.includes(slice.id)) {
            const bounds = editorCanvasRasterBounds(b, origin, zoom);
            context.save();
            context.setTransform(1, 0, 0, 1, 0, 0);
            paintUiPart(
              context,
              assets,
              "colorbar_selection",
              bounds.x * CANVAS_BACKING_SCALE,
              bounds.y * CANVAS_BACKING_SCALE,
              bounds.width * CANVAS_BACKING_SCALE,
              bounds.height * CANVAS_BACKING_SCALE,
              { drawCenter: false },
            );
            context.restore();
          } else {
            context.fillStyle = `rgba(${red},${green},${blue},${alpha / UINT8_MAX})`;
            context.fillRect(b.x, b.y, b.width, line);
            context.fillRect(b.x, b.y + b.height - line, b.width, line);
            context.fillRect(b.x, b.y, line, b.height);
            context.fillRect(b.x + b.width - line, b.y, line, b.height);
          }
        }
        if (state.settings.tool === "slice" && state.sliceMark) {
          const b = state.sliceMark;
          context.strokeStyle = "#ffec57";
          context.setLineDash([3 / zoom, 2 / zoom]);
          context.strokeRect(b.x, b.y, b.width, b.height);
        }
        context.restore();
      }
      if (assets && state.settings.symmetryEnabled && state.view.symmetryMode) {
        const [red, green, blue, alpha] = parseEditorColor(displayPreferences.gridColor);
        const auxiliaryAlpha = Math.floor(alpha / SYMMETRY_AUXILIARY_ALPHA_DIVISOR);
        const symmetry = currentSymmetry(),
          mode = resolveSymmetryMode(symmetry.mode),
          ax = Math.trunc(origin.x) + Math.trunc(symmetry.x * zoom),
          ay = Math.trunc(origin.y) + Math.trunc(symmetry.y * zoom);
        const left = origin.x + tileBounds.x * zoom,
          top = origin.y + tileBounds.y * zoom,
          right = left + tileBounds.width * zoom,
          bottom = top + tileBounds.height * zoom;
        context.save();
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.beginPath();
        context.rect(left, top, right - left, bottom - top);
        context.clip();
        const line = (bit: number, from: Point, to: Point) => {
          const clipped = clipSymmetryLine(from, to, {
            x: Math.max(0, left),
            y: Math.max(0, top),
            width: Math.min(v.width, right) - Math.max(0, left),
            height: Math.min(v.height, bottom) - Math.max(0, top),
          });
          if (!clipped) return;
          [from, to] = clipped;
          context.fillStyle = `rgba(${red},${green},${blue},${(symmetry.mode & bit ? alpha : auxiliaryAlpha) / UINT8_MAX})`;
          const dx = Math.abs(Math.trunc(to.x) - Math.trunc(from.x)),
            dy = Math.abs(Math.trunc(to.y) - Math.trunc(from.y)),
            sx = from.x < to.x ? 1 : -1,
            sy = from.y < to.y ? 1 : -1;
          let x = Math.trunc(from.x),
            y = Math.trunc(from.y),
            err = dx - dy;
          for (;;) {
            context.fillRect(x, y, 1, 1);
            if (x === Math.trunc(to.x) && y === Math.trunc(to.y)) break;
            const e = 2 * err;
            if (e > -dy) {
              err -= dy;
              x += sx;
            }
            if (e < dx) {
              err += dx;
              y += sy;
            }
          }
        };
        if (mode & 1) line(1, { x: ax, y: top }, { x: ax, y: bottom });
        if (mode & 2) line(2, { x: left, y: ay }, { x: right, y: ay });
        const reach = Math.max(right - left, bottom - top) * 2;
        if (mode & 4) line(4, { x: ax - reach, y: ay + reach }, { x: ax + reach, y: ay - reach });
        if (mode & 8) line(8, { x: ax - reach, y: ay - reach }, { x: ax + reach, y: ay + reach });
        context.restore();
        context.save();
        context.setTransform(2, 0, 0, 2, 0, 0);
        const part = assets.style.parts.transformation_handle;
        for (const h of symmetryTargets()) {
          const r = h.bounds;
          context.drawImage(
            assets.sheet,
            part.x,
            part.y,
            part.width,
            part.height,
            r.x,
            r.y,
            r.width,
            r.height,
          );
        }
        context.restore();
      }
      if (
        assets &&
        isSelectionTool(state.settings.tool) &&
        !state.preview &&
        doc.selection &&
        doc.layer.visible &&
        (!doc.layer.locked ||
          (doc.timeline?.layers[doc.timeline.activeLayer].kind === "group" &&
            canTransformTimelineSelection(
              doc,
              state.settings.selectionMulticelWhenLayersOrFrames !== false,
            )))
      ) {
        context.save();
        context.setTransform(2, 0, 0, 2, 0, 0);
        const part = assets.style.parts.transformation_handle;
        for (const target of transformTargets()) {
          if (target.handle === "pivot") {
            const pivotPart = assets.style.parts.pivot_handle;
            context.drawImage(
              assets.sheet,
              pivotPart.x,
              pivotPart.y,
              pivotPart.width,
              pivotPart.height,
              target.screen.x - 2.5,
              target.screen.y - 2.5,
              5,
              5,
            );
            continue;
          }
          const r = handleRect(target.screen.x, target.screen.y, 5, target.angle);
          context.drawImage(assets.sheet, part.x, part.y, part.width, part.height, r.x, r.y, 5, 5);
        }
        context.restore();
      }
      // Deferred paint tools are rasterized by previewComposite(). Selection
      // gestures use the same pixel-mask boundary renderer as committed masks;
      // avoid a second synthetic path hiding the actual document pixels.
      const gesture = floating ? null : state.preview;
      if (gesture?.tool === "text" && gesture.points.length) {
        const first = gesture.points[0],
          last = gesture.points[gesture.points.length - 1];
        const x = Math.min(first.x, last.x),
          y = Math.min(first.y, last.y),
          width = Math.abs(last.x - first.x) + 1,
          height = Math.abs(last.y - first.y) + 1,
          box = new Path2D(),
          outside = new Path2D();
        box.rect(x, y, width, height);
        outside.rect(-origin.x / zoom, -origin.y / zoom, v.width / zoom, v.height / zoom);
        outside.rect(x, y, width, height);
        context.save();
        context.fillStyle = "rgba(0,0,0,0.502)";
        context.fill(outside, "evenodd");
        context.restore();
        context.save();
        context.lineWidth = 1 / zoom;
        context.strokeStyle = "#fff";
        context.setLineDash([]);
        context.stroke(box);
        context.restore();
      }
      let hoverPreviewSample: CpuCanvasHoverPreview | null = null;
      const showTileNumbers =
        allowLayerEdges &&
        (state.view.layerEdges || autoGuides.showBounds) &&
        activeTimelineLayer?.kind === "tilemap";
      const canUseCpuSample =
        cpuImage !== null &&
        cpuPixelGrid !== undefined &&
        cpuGrid !== undefined &&
        cpuLayerEdges !== undefined &&
        !(showSelectionEdges && selectionScreenSegments.length > MAX_CPU_SELECTION_ANTS_SEGMENTS) &&
        !referenceViewportUsed &&
        !showTileNumbers &&
        !autoGuides.comparisonBounds &&
        !autoGuides.measurements.length &&
        !activeFlash &&
        !state.inlineText &&
        !(doc.timeline?.slices?.length && state.view.slices !== false) &&
        !floating &&
        !state.selectionTransform &&
        !(assets && state.settings.symmetryEnabled && state.view.symmetryMode) &&
        gesture?.tool !== "text" &&
        !touchColorPreview;
      const cpuSelectionAnts: CpuSelectionAntsOverlay | null =
        showSelectionEdges && selectionScreenSegments.length
          ? {
              segments: selectionScreenSegments,
              shaderOffset: selectionAntsShaderOffset,
              antsOffset: drawnSelectionAntsOffset,
            }
          : null;
      const buildCpuSample = (
        hoverPreview: CpuCanvasHoverPreview | null,
      ): CpuCanvasSampleState | null => {
        if (
          !canUseCpuSample ||
          !cpuImage ||
          cpuPixelGrid === undefined ||
          cpuGrid === undefined ||
          cpuLayerEdges === undefined
        )
          return null;
        const checkerColor1 = parseOpaqueCssRgb(displayPreferences.checkerboardColor1);
        const checkerColor2 = parseOpaqueCssRgb(displayPreferences.checkerboardColor2);
        const editorFace = parseOpaqueCssRgb(assets.style.colors.editor_face);
        const borderColor = parseOpaqueCssRgb(assets.style.colors.editor_sprite_border);
        const bottomBorderColor = parseOpaqueCssRgb(
          assets.style.colors.editor_sprite_bottom_border,
        );
        if (!checkerColor1 || !checkerColor2 || !editorFace || !borderColor || !bottomBorderColor)
          return null;
        const cell = checkerboardCellSize(displayPreferences);
        return {
          originX: origin.x,
          originY: origin.y,
          zoom,
          tiledMode,
          docWidth: doc.width,
          docHeight: doc.height,
          rasterX: rasterBounds.x,
          rasterY: rasterBounds.y,
          rasterRight: right,
          rasterBottom: bottom,
          checkerZoom: displayPreferences.checkerboardZoom,
          checkerCellWidth: cell.width,
          checkerCellHeight: cell.height,
          checkerColor1,
          checkerColor2,
          editorFace,
          borderColor,
          bottomBorderColor,
          image: cpuImage,
          pixelGrid: cpuPixelGrid,
          grid: cpuGrid,
          layerEdges: cpuLayerEdges,
          selectionAnts: cpuSelectionAnts,
          hoverPreview,
        };
      };
      if (
        inside &&
        !pan &&
        !symmetryDrag &&
        !axisHover &&
        quickTool !== CanvasToolId.Hand &&
        !floating &&
        doc.layer.visible &&
        !doc.layer.locked &&
        state.view.brushPreview &&
        state.pointer &&
        paintingActive &&
        state.settings.tool !== "gradient"
      ) {
        if (previewGeometry && (showBrushFillPreview || showBrushBoundary)) {
          const { mask: m, at } = previewGeometry;
          const path = new Path2D();
          const boundaryEdges: [number, number, number, number][] = [];
          const has = (x: number, y: number) =>
            x >= 0 && y >= 0 && x < m.width && y < m.height && !!m.data[y * m.width + x];
          for (let y = 0; y < m.height; y++)
            for (let x = 0; x < m.width; x++)
              if (has(x, y)) {
                const px = at.x + m.x + x,
                  py = at.y + m.y + y;
                if (!doc.selection || maskContains(doc.selection, { x: px, y: py }))
                  path.rect(px, py, 1, 1);
                if (!has(x, y - 1)) boundaryEdges.push([px, py, px + 1, py]);
                if (!has(x, y + 1)) boundaryEdges.push([px, py + 1, px + 1, py + 1]);
                if (!has(x - 1, y)) boundaryEdges.push([px, py, px, py + 1]);
                if (!has(x + 1, y)) boundaryEdges.push([px + 1, py, px + 1, py + 1]);
              }
          if (showBrushFillPreview && hoverContext) {
            const raster = cursorPreviewRaster(state, previewGeometry);
            if (raster) {
              hoverPreviewSample = {
                x: raster.x,
                y: raster.y,
                width: raster.width,
                height: raster.height,
                data: raster.pixels.data,
                mask: m,
                at,
                selection: doc.selection,
              };
              hoverCanvas.width = raster.width;
              hoverCanvas.height = raster.height;
              hoverContext.putImageData(
                new ImageData(
                  raster.pixels.data as Uint8ClampedArray<ArrayBuffer>,
                  raster.width,
                  raster.height,
                ),
                0,
                0,
              );
              context.save();
              context.clip(path);
              paintCheckerboard(
                context,
                displayPreferences,
                tileBounds,
                origin,
                zoom,
                v,
                rasterBounds,
              );
              context.drawImage(hoverCanvas, raster.x, raster.y);
              context.restore();
            }
          }
          if (showBrushBoundary)
            outlineBrushBoundary(boundaryEdges, buildCpuSample(hoverPreviewSample));
        }
      }
      cpuSampleState = buildCpuSample(hoverPreviewSample);
      context.restore();
      if (
        selectionActive &&
        !simpleCrosshair &&
        !symmetryDrag &&
        !axisHover &&
        inside &&
        previewGeometry
      ) {
        const point = documentToScreen(previewGeometry.at, v, doc, state.view);
        paintSelectionCross(
          context,
          Math.floor(point.x),
          Math.floor(point.y),
          state.view.zoom,
          paintingScale,
          paintingColor,
          cpuSampleState,
        );
      }
      if (touchColorPreview) {
        const preview = touchColorPreview;
        const left = Math.max(
          0,
          Math.min(
            v.width - TOUCH_COLOR_PREVIEW_WIDTH,
            preview.screen.x - TOUCH_COLOR_PREVIEW_WIDTH / 2,
          ),
        );
        const top = Math.max(
          0,
          preview.screen.y - TOUCH_COLOR_PREVIEW_HEIGHT - TOUCH_COLOR_PREVIEW_OFFSET,
        );
        context.save();
        context.setTransform(CANVAS_BACKING_SCALE, 0, 0, CANVAS_BACKING_SCALE, 0, 0);
        context.fillStyle = assets.style.colors.editor_face;
        context.fillRect(left, top, TOUCH_COLOR_PREVIEW_WIDTH, TOUCH_COLOR_PREVIEW_HEIGHT);
        context.strokeStyle = assets.style.colors.text;
        context.strokeRect(
          left + 0.5,
          top + 0.5,
          TOUCH_COLOR_PREVIEW_WIDTH - 1,
          TOUCH_COLOR_PREVIEW_HEIGHT - 1,
        );
        const [red, green, blue, alpha] = preview.color;
        context.fillStyle = `rgba(${red},${green},${blue},${alpha / UINT8_MAX})`;
        context.fillRect(left + 3, top + 3, TOUCH_COLOR_PREVIEW_WIDTH - 6, 10);
        paintUiText(context, assets, `${preview.pixel.x}, ${preview.pixel.y}`, left + 3, top + 15, {
          color: assets.style.colors.text,
        });
        context.restore();
      }
      const virtualCursorPos = touchCursor.getPosition();
      if (virtualCursorPos) {
        const armProgress = touchCursor.getArmProgress(performance.now());
        const cursorDown = touchCursor.isDrawing();
        const cx = Math.floor(virtualCursorPos.x);
        const cy = Math.floor(virtualCursorPos.y);
        const virtualCursorPart: UiPartName =
          pan || quickTool === CanvasToolId.Hand || state.settings.tool === "hand"
            ? "cursor_scroll"
            : quickToolActive || state.settings.tool === "eyedropper"
              ? "cursor_eyedropper"
              : quickTool === CanvasToolId.Move || state.settings.tool === "move"
                ? "cursor_move"
                : state.settings.tool === "zoom"
                  ? "cursor_magnifier"
                  : symmetryDrag || axisHover
                    ? (symmetryDrag?.axis ?? axisHover?.axis) === "x"
                      ? "cursor_size_we"
                      : "cursor_size_ns"
                    : hoveredTransform
                      ? hoveredTransform === "bounds"
                        ? "cursor_move_selection"
                        : hoveredTransform === "pivot"
                          ? "cursor_hand"
                          : "cursor_move"
                      : movingSelection
                        ? selectionCopyModifier
                          ? "cursor_normal_add"
                          : "cursor_move"
                        : forbiddenPaint
                          ? "cursor_forbidden"
                          : state.settings.tool === "text"
                            ? "cursor_normal"
                            : "cursor_crosshair";
        const part = assets.style.parts[virtualCursorPart];
        const focusX = part.focusx ?? 0;
        const focusY = part.focusy ?? 0;
        const litStage = cursorDown
          ? VIRTUAL_CURSOR_STAGES
          : armProgress > 0
            ? Math.min(VIRTUAL_CURSOR_STAGES, Math.floor(armProgress * VIRTUAL_CURSOR_STAGES) + 1)
            : 0;
        context.save();
        context.setTransform(CANVAS_BACKING_SCALE, 0, 0, CANVAS_BACKING_SCALE, 0, 0);
        if (litStage > 0 && virtualCursorContext) {
          const cacheKey = `${virtualCursorPart}:${litStage}`;
          if (virtualCursorCacheKey !== cacheKey) {
            if (
              virtualCursorCanvas.width !== part.width ||
              virtualCursorCanvas.height !== part.height
            ) {
              virtualCursorCanvas.width = part.width;
              virtualCursorCanvas.height = part.height;
            }
            virtualCursorContext.clearRect(0, 0, part.width, part.height);
            paintUiIcon(virtualCursorContext, assets, virtualCursorPart, 0, 0, { scale: 1 });
            const sprite = virtualCursorContext.getImageData(0, 0, part.width, part.height);
            const data = sprite.data;
            const isCrosshair = virtualCursorPart === "cursor_crosshair";
            const fillRowStart = Math.floor(
              (part.height * (VIRTUAL_CURSOR_STAGES - litStage)) / VIRTUAL_CURSOR_STAGES,
            );
            for (let py = 0; py < part.height; py++) {
              for (let px = 0; px < part.width; px++) {
                const offset = (py * part.width + px) * 4;
                if (
                  data[offset + 3] === 0 ||
                  data[offset] <= VIRTUAL_CURSOR_LIGHT_THRESHOLD ||
                  data[offset + 1] <= VIRTUAL_CURSOR_LIGHT_THRESHOLD ||
                  data[offset + 2] <= VIRTUAL_CURSOR_LIGHT_THRESHOLD
                )
                  continue;
                let lit = false;
                if (isCrosshair) {
                  const dx = px - focusX;
                  const dy = py - focusY;
                  const armIndex =
                    dy < 0 && Math.abs(dy) >= Math.abs(dx)
                      ? 0
                      : dx > 0 && Math.abs(dx) >= Math.abs(dy)
                        ? 1
                        : dy > 0 && Math.abs(dy) >= Math.abs(dx)
                          ? 2
                          : 3;
                  lit = armIndex < litStage;
                } else {
                  lit = py >= fillRowStart;
                }
                if (lit) {
                  data[offset] = VIRTUAL_CURSOR_LIT_RGB[0];
                  data[offset + 1] = VIRTUAL_CURSOR_LIT_RGB[1];
                  data[offset + 2] = VIRTUAL_CURSOR_LIT_RGB[2];
                }
              }
            }
            virtualCursorContext.putImageData(sprite, 0, 0);
            virtualCursorCacheKey = cacheKey;
          }
          context.imageSmoothingEnabled = false;
          context.drawImage(virtualCursorCanvas, cx - focusX, cy - focusY);
        } else {
          paintUiIcon(context, assets, virtualCursorPart, cx - focusX, cy - focusY, { scale: 1 });
        }
        context.restore();
        if (touchCursor.isPending() && !document.hidden) schedule();
      }
      present();
      if (lastPresentedDocument !== doc.id || lastPresentedRevision !== state.pixelRevision) {
        canvasInputPort.debugInput("canvas-presented", undefined, {
          extra: {
            documentId: doc.id,
            pixelRevision: state.pixelRevision,
            persistenceRevision: state.persistenceRevision,
            preview: !!state.preview,
            imageRevision,
            rasterUploadMode,
            reuseBase: !!reuseBase,
            rasterChange: state.rasterChange
              ? {
                  fromRevision: state.rasterChange.fromRevision,
                  revision: state.rasterChange.revision,
                  bounds: state.rasterChange.bounds,
                }
              : null,
            drawing: editor.getDrawingDiagnostics(),
            durationMs: performance.now() - drawStartedAt,
          },
        });
        lastPresentedDocument = doc.id;
        lastPresentedRevision = state.pixelRevision;
      }
      updatePaintingCursor();
      if (activeFlash && !document.hidden) schedule();
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      if (!document.hidden && (gesture || floating || state.inlineText))
        timer = setTimeout(schedule, 100);
      if (!document.hidden && selectionScreenSegments.length) {
        if (!antsTimer) antsTimer = setTimeout(antsTick, 100);
      } else if (antsTimer) {
        clearTimeout(antsTimer);
        antsTimer = undefined;
      }
    };
    const anchorZoom = (screen: Point, zoom: number) => {
      editor.zoomTo(zoom, viewport(), {
        x: Math.floor(screen.x),
        y: Math.floor(screen.y),
      });
    };
    const traceInput = (
      kind: string,
      event?: PointerEvent,
      extra: Record<string, unknown> = {},
    ) => {
      try {
        const state = getSnapshot();
        canvasInputPort.debugInput(kind, event, {
          state: {
            documentId: state.document?.id,
            documentWidth: state.document?.width,
            documentHeight: state.document?.height,
            zoom: state.view.zoom,
            panOffset: state.view.pan,
            tool: state.settings.tool,
            foreground: state.settings.foreground,
            opacity: state.settings.opacity,
            brush: { shape: state.settings.brush.shape, size: state.settings.brush.size },
            drawing: editor.getDrawingDiagnostics(),
            pixelRevision: state.pixelRevision,
            persistenceRevision: state.persistenceRevision,
            preview: !!state.preview,
            selection: !!state.document?.selection,
            floating: !!state.floatingPaste,
            transform: !!state.selectionTransform,
            inlineText: !!state.inlineText,
            layerLocked: state.document?.layer.locked,
            layerVisible: state.document?.layer.visible,
            playing: state.playing,
            activePointer,
            pan: !!pan,
            stagedTouch: !!stagedTouch,
            touchPick: !!touchPick,
            symmetryDrag: !!symmetryDrag,
            arbitration: pointers.getDiagnosticSnapshot(),
          },
          extra,
        });
      } catch {
        // Input diagnostics must never affect contact ownership or ink.
      }
    };
    const interruptPointer = (preserveStroke = false) => {
      traceInput("interrupt-pointer", undefined, { preserveStroke });
      const hadTouchCursor = activePointer !== null && touchCursor.owns(activePointer);
      touchCursor.cancel(preserveStroke);
      if (
        !hadTouchCursor &&
        activePointer !== null &&
        !pan &&
        !stagedTouch &&
        !touchPick &&
        !symmetryDrag &&
        !zoomGesture &&
        !shortcutDrag &&
        !(preserveStroke && editor.finishInterruptedGesture())
      )
        editor.cancelPointerGesture();
      if (touchPick?.timer !== null && touchPick?.timer !== undefined)
        window.clearTimeout(touchPick.timer);
      touchPick = null;
      touchColorPreview = null;
      if (symmetryDrag)
        editor.setView(
          symmetryDrag.axis === "x"
            ? { symmetryX: symmetryDrag.initial }
            : { symmetryY: symmetryDrag.initial },
        );
      symmetryDrag = null;
      zoomGesture = null;
      shortcutDrag = null;
      stagedTouch = null;
      flushView();
      pan = null;
      activePointer = null;
      previousDragPoint = null;
      constrainDragInput = false;
      syncTouchDrawing(false);
      traceInput("after-interrupt-pointer");
    };
    const down = (event: PointerEvent) => {
      traceInput("pointerdown", event);
      if (event.button > 2) {
        traceInput("pointerdown-ignored", event, { reason: "unsupported-button" });
        return;
      }
      // Handwriting can extend beyond the semantic input into the move region.
      // Reserve primary pen contacts for native text entry while a draft is open.
      if (
        event.pointerType === "pen" &&
        event.button === 0 &&
        getSnapshot().inlineText &&
        quickTool !== CanvasToolId.Hand
      ) {
        traceInput("pointerdown-ignored", event, { reason: "native-text-input" });
        return;
      }
      if (event.pointerType !== "mouse") event.preventDefault();
      // Update modifiers before hit testing; selection modifiers may hide handles.
      updateActionIndicators(event);
      invalidateCanvasRect();
      inside = true;
      syncQuickTool(true);
      startShortcutDrag(guiPoint(event), true);
      const beforeStart = getSnapshot();
      const target =
        event.pointerType === "touch"
          ? resolveCanvasPointerTarget(
              beforeStart,
              input(event, false),
              !!hitTransform(guiPoint(event)) || !!hitSymmetry(guiPoint(event)),
            )
          : CanvasPointerTarget.Surface;
      const start = pointers.begin(event, target);
      traceInput("pointerdown-route", event, start);
      if (start.action === "ignore") {
        // Receive the eventual release even when an ignored palm leaves the canvas.
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      cancelPendingPenLeave();
      sliceTouchStart = null;
      mousePress = null;
      handledDoubleClick = false;
      clickCount = 1;
      optionModifier = event.altKey;
      if (event.pointerType !== "touch" || !touchCursor.getPosition())
        pointerScreen = screenPoint(event);
      inside = true;
      updateActionIndicators(event);
      if (start.interrupt) {
        interruptPointer();
        if (event.pointerType !== "touch") {
          touchCursor.hide();
          touchPoints.clear();
          touchSession = null;
          historyGesture.cancel();
        }
      } else if (event.pointerType !== "touch") {
        touchCursor.hide();
      }
      const hadInlineText = !!getSnapshot().inlineText;
      if (hadInlineText) inlineTextInput.current?.focus({ preventScroll: true });
      else canvas.focus({ preventScroll: true });
      if (event.pointerType === "touch") {
        touchPoints.set(
          event.pointerId,
          createTouchContact(clientPoint(event).x, clientPoint(event).y, performance.now()),
        );
        canvas.setPointerCapture(event.pointerId);
        if (touchPoints.size > 1) {
          clicks.reset();
          if (!touchSession) {
            beginTouchSession();
          } else {
            touchSession.count = Math.max(touchSession.count, touchPoints.size);
            finishPinchTransform();
            if (touchPoints.size > 3) touchSession.moved = true;
          }
          updateTouchSession();
          schedule();
          return;
        }
      }
      canvas.setPointerCapture(event.pointerId);
      activePointer = event.pointerId;
      activePointerButton = event.button;
      if (shortcutDrag) return;
      const pressedState = getSnapshot();
      if (
        event.pointerType === "touch" &&
        pressedState.settings.tool === "slice" &&
        pressedState.document
      ) {
        const at = screenToDocument(
          screenPoint(event),
          viewport(),
          pressedState.document,
          pressedState.view,
        );
        sliceTouchStart = { x: Math.floor(at.x), y: Math.floor(at.y) };
      }
      syncQuickTool();
      previousDragPoint = guiPoint(event);
      constrainDragInput = false;
      if (getSnapshot().playing && event.button === 2) {
        editor.setPlaying(false);
        return;
      }
      if (
        event.button === 1 ||
        quickTool === CanvasToolId.Hand ||
        editor.resolvePointerTool(input(event)) === "hand" ||
        getSnapshot().settings.tool === "hand" ||
        (getSnapshot().playing && getSnapshot().settings.tool !== "zoom")
      ) {
        pan = {
          pointer: event.pointerId,
          screen: guiPoint(event),
          origin: {
            x: Math.trunc(getSnapshot().view.pan.x),
            y: Math.trunc(getSnapshot().view.pan.y),
          },
        };
        schedule();
        return;
      }
      if (start.action === "cursor" && event.pointerType === "touch") {
        lastCursorEvent = event;
        const pos = touchCursor.begin(
          event.pointerId,
          clientPoint(event),
          performance.now(),
          viewport(),
        );
        pointerScreen = pos;
        inside = true;
        previousDragPoint = { x: Math.floor(pos.x), y: Math.floor(pos.y) };
        schedule();
        return;
      }
      const state = getSnapshot();
      const draft = state.inlineText ?? state.floatingPaste;
      if (state.settings.tool === "slice" || isSelectionTool(state.settings.tool)) {
        if (event.pointerType === "mouse") {
          mousePress = event;
          return;
        }
        if (start.action === "pan" || (draft && target === CanvasPointerTarget.Surface))
          clicks.reset();
        else clickCount = clicks.press(event, state.settings.tool);
      }
      if (event.pointerType === "touch" && (draft || target === CanvasPointerTarget.Editable)) {
        stagedTouch = {
          intent: new StagedTouchIntent(event, target === CanvasPointerTarget.Editable),
          event,
          screen: guiPoint(event),
          origin: { ...state.view.pan },
        };
        return;
      }
      if (start.action === "pan" && event.pointerType === "touch") {
        stageTouchPick(event, true, state.settings.tool !== "slice");
        return;
      }
      if (event.pointerType === "touch" && state.settings.tool !== "slice") {
        stageTouchPick(event, false);
        return;
      }
      beginEditing(event);
      if (hadInlineText && !getSnapshot().inlineText) canvas.focus({ preventScroll: true });
    };
    const mouseDown = (event: MouseEvent) => {
      const press = mousePress;
      mousePress = null;
      if (!press || activePointer !== press.pointerId) return;
      event.preventDefault();
      clickCount = event.detail === 2 ? 2 : 1;
      beginEditing(press);
    };
    const forwardInlineTextMiddleDown = (event: PointerEvent) => {
      if (event.button === 1 && event.target === inlineTextInput.current) down(event);
    };
    const forwardInlineTextWheel = (event: WheelEvent) => {
      if (event.target === inlineTextInput.current) wheel(event);
    };
    const beginSymmetryDrag = (event: PointerEvent) => {
      const axisHandle = hitSymmetry(guiPoint(event));
      if (!axisHandle || event.button !== 0) return false;
      const state = getSnapshot(),
        doc = state.document!;
      symmetryDrag = {
        pointer: event.pointerId,
        axis: axisHandle.axis,
        start: screenToDocument(screenPoint(event), viewport(), doc, state.view),
        initial: axisHandle.axis === "x" ? currentSymmetry().x : currentSymmetry().y,
      };
      schedule();
      return true;
    };
    const moveSymmetryDrag = (event: PointerEvent) => {
      if (!symmetryDrag || symmetryDrag.pointer !== event.pointerId) return false;
      const state = getSnapshot(),
        doc = state.document;
      if (doc) {
        const p = screenToDocument(screenPoint(event), viewport(), doc, state.view),
          a = symmetryDrag.axis,
          value = symmetryAxisPosition(
            symmetryDrag.initial,
            p[a] - symmetryDrag.start[a],
            a === "x" ? doc.width : doc.height,
          );
        editor.setView(a === "x" ? { symmetryX: value } : { symmetryY: value });
      }
      schedule();
      return true;
    };
    const beginEditing = (event: PointerEvent) => {
      const startedAt = performance.now();
      const beforeRevision = getSnapshot().persistenceRevision;
      const stateBefore = getSnapshot();
      traceInput("begin-editing", event, {
        spritePoint: stateBefore.document
          ? screenToDocument(screenPoint(event), viewport(), stateBefore.document, stateBefore.view)
          : null,
      });
      try {
        const state = getSnapshot();
        if (state.settings.tool === "zoom") {
          zoomGesture = {
            pointer: event.pointerId,
            gesture: new CanvasZoomGesture(guiPoint(event), state.view.zoom, event.button),
          };
          return;
        }
        if (state.settings.tool !== "hand" && beginSymmetryDrag(event)) return;
        if (clickCount === 2 && quickTool !== CanvasToolId.Hand && !pan) {
          if (state.settings.tool === "slice") {
            handledDoubleClick = true;
            openSliceProperties(event);
            return;
          }
          if (
            isSelectionTool(state.settings.tool) &&
            state.settings.selectionDoubleClickSelectTile !== false
          ) {
            handledDoubleClick = true;
            editor.pointerDown({ ...input(event), clickCount: 2 });
            return;
          }
        }
        if (state.settings.tool === "slice") {
          if (event.button === 0) editor.pointerDown(input(event));
          return;
        }
        const touchDrawTool =
          (event.pointerType === "touch" || event.pointerType === "pen") &&
          state.settings.tool !== "hand" &&
          state.settings.tool !== "text" &&
          quickTool !== CanvasToolId.Hand;
        if (touchDrawTool) syncTouchDrawing(true);
        const hit = hitTransform(guiPoint(event));
        const handle = event.button === 2 ? null : hit;
        if (
          handle &&
          editor.beginSelectionTransform(
            handle,
            input(event),
            !!actionModifiers(event).copySelection,
          )
        ) {
          schedule();
          return;
        }
        editor.pointerDown(input(event));
      } finally {
        traceInput("after-begin-editing", event, {
          durationMs: performance.now() - startedAt,
          beforeRevision,
        });
      }
    };
    const move = (event: PointerEvent) => {
      clicks.move(event);
      const accepted = pointers.acceptsMove(event);
      canvasInputPort.debugInput("pointermove", event, {
        extra: {
          activePointer,
          accepted,
          preview: !!getSnapshot().preview,
          pixelRevision: getSnapshot().pixelRevision,
          stagedTouch: !!stagedTouch,
        },
      });
      if (!accepted) return;
      cancelPendingPenLeave();
      if (event.pointerType === "mouse" && touchCursor.getPosition()) touchCursor.hide();
      optionModifier = event.altKey;
      pointerScreen = screenPoint(event);
      updateActionIndicators(event);
      if (!shortcutDrag && activePointer === null) startShortcutDrag(guiPoint(event));
      if (shortcutDrag) {
        if (editor.isShortcutDragPressed(shortcutDrag, modifierKeys, space)) {
          editor.updateShortcutDrag(shortcutDrag, guiPoint(event));
          schedule();
          return;
        }
        shortcutDrag = null;
      }
      if (zoomGesture?.pointer === event.pointerId) {
        const zoom = zoomGesture.gesture.move(guiPoint(event));
        if (zoom !== null) anchorZoom(zoomGesture.gesture.origin, zoom);
        schedule();
        return;
      }
      if (moveSymmetryDrag(event)) return;

      if (event.pointerType === "touch") {
        const point = touchPoints.get(event.pointerId);
        if (!point) return;
        updateTouchContact(point, clientPoint(event).x, clientPoint(event).y, touchTapSlop);
        if (touchSession) {
          updateTouchSession();
          schedule();
          return;
        }
      }
      if (touchCursor.owns(event.pointerId)) {
        lastCursorEvent = event;
        const rect = readCanvasRect();
        const v = viewport();
        const screenPerClient = {
          x: rect.width > 0 ? v.width / rect.width : 1,
          y: rect.height > 0 ? v.height / rect.height : 1,
        };
        const pos = touchCursor.move(event.pointerId, clientPoint(event), v, screenPerClient, 1);
        if (pos) {
          pointerScreen = pos;
          inside = true;
        }
        return;
      }
      if (touchPick?.pointer === event.pointerId) {
        if (touchPick.active) {
          sampleTouchColor(event);
          return;
        }
        if (Math.hypot(clientPoint(event).x - touchPick.x, clientPoint(event).y - touchPick.y) < 9)
          return;
        const pending = touchPick;
        if (pending.timer !== null) window.clearTimeout(pending.timer);
        touchPick = null;
        const contact = touchPoints.get(event.pointerId);
        if (contact) contact.moved = true;
        if (pending.panOnMove) {
          pan = {
            pointer: event.pointerId,
            screen: guiPoint(pending.event),
            origin: { ...getSnapshot().view.pan },
          };
        } else beginEditing(pending.event);
      }
      if (stagedTouch) {
        const action = stagedTouch.intent.move(event);
        if (action === "wait") return;
        // Once a real drag activates, a following stationary second finger
        // cannot reinterpret the interrupted edit as a history tap.
        const contact = touchPoints.get(event.pointerId);
        if (contact) contact.moved = true;
        const pending = stagedTouch;
        stagedTouch = null;
        if (action === "pan")
          pan = { pointer: event.pointerId, screen: pending.screen, origin: pending.origin };
        else beginEditing(pending.event);
      }
      if (moveSymmetryDrag(event)) return;
      const previousGuideModifier = autoGuidesModifier;
      const previousQuickTool = quickTool;
      updateActionIndicators(event);
      const entered = !inside;
      if (entered) invalidateCanvasRect();
      inside = true;
      syncQuickTool();
      const previousHandle = hoveredTransform;
      hoveredTransform = hitTransform(guiPoint(event));
      if (previousHandle !== hoveredTransform) schedule();
      if (
        entered ||
        previousGuideModifier !== autoGuidesModifier ||
        previousQuickTool !== quickTool
      )
        schedule();
      if (pan) {
        const p = guiPoint(event);
        queueView({
          pan: {
            x: pan.origin.x + p.x - pan.screen.x,
            y: pan.origin.y + p.y - pan.screen.y,
          },
        });
      } else {
        const stateBeforeMove = getSnapshot(),
          at = guiPoint(event);
        if (
          autoScroll &&
          activePointer === event.pointerId &&
          previousDragPoint &&
          (stateBeforeMove.preview ||
            stateBeforeMove.floatingPaste ||
            stateBeforeMove.inlineText ||
            isSelectionTool(stateBeforeMove.settings.tool))
        ) {
          flushView();
          const next = canvasAutoScroll(previousDragPoint, at, getSnapshot().view.pan, viewport());
          constrainDragInput = true;
          if (
            next.pan.x !== stateBeforeMove.view.pan.x ||
            next.pan.y !== stateBeforeMove.view.pan.y
          )
            editor.setView({
              pan: stateBeforeMove.document
                ? clampCanvasPan(
                    next.pan,
                    viewport(),
                    stateBeforeMove.document,
                    stateBeforeMove.view.zoom,
                    stateBeforeMove.view.tiledMode,
                  )
                : next.pan,
            });
        }
        previousDragPoint = at;
        const next = input(event),
          state = getSnapshot();
        // Idle pointer publications carry only floored sprite coordinates.
        // Subpixel movement inside the same pixel cannot change its outline or
        // status. Keep active gestures and modifier/enter repaints untouched.
        if (
          activePointer === null &&
          !state.preview &&
          state.pointer?.x === Math.floor(next.x) &&
          state.pointer.y === Math.floor(next.y)
        ) {
          updatePaintingCursor();
          return;
        }
        const samples =
          event.pointerType === "pen" && activePointer === event.pointerId
            ? canvasInputPort.pointerSamples(event)
            : [event];
        for (const sample of samples) editor.pointerMove(sample === event ? next : input(sample));
      }
    };
    const up = (event: PointerEvent, releasedInput?: PointerInput) => {
      traceInput("pointerup", event);
      // Some browsers coalesce the final displacement into pointerup only.
      if (stagedTouch && event.pointerId === activePointer) move(event);
      const accepted = pointers.end(event);
      traceInput("pointerup-route", event, { accepted });
      if (!accepted) return;
      updateActionIndicators(event);
      sliceTouchStart = null;
      clicks.release(event);
      mousePress = null;
      if (event.pointerType === "touch") {
        const point = touchPoints.get(event.pointerId);
        if (!point) return;
        updateTouchContact(point, clientPoint(event).x, clientPoint(event).y, touchTapSlop);
        if (touchSession) {
          updateTouchSession();
          if (touchPoints.size === 2 && touchSession.transform) finishPinchTransform();
          historyGesture.release();
        }
        touchPoints.delete(event.pointerId);
        if (canvas.hasPointerCapture(event.pointerId))
          canvas.releasePointerCapture(event.pointerId);
        if (touchSession) {
          if (touchPoints.size === 0) {
            flushView();
            finishTouchSession();
            leave();
          }
          schedule();
          return;
        }
      }
      if (activePointer !== event.pointerId) return;
      if (touchCursor.owns(event.pointerId)) {
        lastCursorEvent = event;
        touchCursor.end(event.pointerId, performance.now());
        activePointer = null;
        previousDragPoint = null;
        constrainDragInput = false;
        lastCursorEvent = null;
        schedule();
        return;
      }
      if (touchPick?.pointer === event.pointerId) {
        const pending = touchPick;
        if (pending.timer !== null) window.clearTimeout(pending.timer);
        touchPick = null;
        if (pending.active || pending.panOnMove) {
          if (!pending.active && pending.panOnMove)
            traceInput("navigation-tap", event, {
              dismissedSelection: editor.finishNavigationTap(input(pending.event)),
            });
          touchColorPreview = null;
          activePointer = null;
          previousDragPoint = null;
          constrainDragInput = false;
          if (event.pointerType === "touch" && touchPoints.size === 0) leave();
          schedule();
          return;
        }
        beginEditing(pending.event);
        if (Math.hypot(clientPoint(event).x - pending.x, clientPoint(event).y - pending.y) >= 3)
          editor.pointerMove(input(event));
      }
      const hadInlineText = !!getSnapshot().inlineText;
      if (stagedTouch) {
        const pending = stagedTouch;
        stagedTouch = null;
        if (pending.intent.tap() === "pan") {
          activePointer = null;
          previousDragPoint = null;
          constrainDragInput = false;
          if (canvas.hasPointerCapture(event.pointerId))
            canvas.releasePointerCapture(event.pointerId);
          if (event.pointerType === "touch" && touchPoints.size === 0) leave();
          schedule();
          return;
        }
        beginEditing(pending.event);
      }
      flushView();
      if (shortcutDrag) {
        editor.updateShortcutDrag(shortcutDrag, guiPoint(event));
        shortcutDrag = null;
      } else if (zoomGesture?.pointer === event.pointerId) {
        anchorZoom(zoomGesture.gesture.origin, zoomGesture.gesture.finish(guiPoint(event)));
        zoomGesture = null;
      } else if (symmetryDrag) symmetryDrag = null;
      else if (pan) pan = null;
      else {
        const startedAt = performance.now();
        const beforeRevision = getSnapshot().persistenceRevision;
        const stateBefore = getSnapshot();
        traceInput("stroke-end-start", event, {
          spritePoint: stateBefore.document
            ? screenToDocument(
                screenPoint(event),
                viewport(),
                stateBefore.document,
                stateBefore.view,
              )
            : null,
        });
        let completed = false;
        const syncInlineFocus =
          !hadInlineText &&
          stateBefore.settings.tool === "text" &&
          (event.pointerType === "touch" || event.pointerType === "pen");
        try {
          const finishPointerUp = () => editor.pointerUp(releasedInput ?? input(event));
          // Tablet browsers only open the software keyboard for a synchronous focus
          // inside a trusted user gesture; flush the mounted inline input here.
          if (syncInlineFocus) flushSync(finishPointerUp);
          else finishPointerUp();
          completed = true;
        } finally {
          traceInput("stroke-end-completed", event, {
            completed,
            durationMs: performance.now() - startedAt,
            beforeRevision,
            revisionChanged: getSnapshot().persistenceRevision !== beforeRevision,
          });
        }
      }
      if (hadInlineText && !getSnapshot().inlineText) canvas.focus({ preventScroll: true });
      else if (
        !hadInlineText &&
        getSnapshot().inlineText &&
        (event.pointerType === "touch" || event.pointerType === "pen")
      )
        inlineTextInput.current?.focus({ preventScroll: true });
      traceInput("after-pointerup", event);
      activePointer = null;
      previousDragPoint = null;
      constrainDragInput = false;
      syncTouchDrawing(false);
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      syncQuickTool();
      if (event.pointerType === "touch" && touchPoints.size === 0) leave();
      else if (event.pointerType === "pen") schedulePenLeave();
      schedule();
    };
    const cancel = (event?: PointerEvent, kind = "pointercancel") => {
      traceInput(kind, event);
      if (event) {
        const accepted = pointers.cancel(event);
        traceInput("pointercancel-route", event, { kind, accepted });
        if (!accepted) return;
      }
      cancelPendingPenLeave();
      sliceTouchStart = null;
      mousePress = null;
      clicks.reset();
      if (symmetryDrag) {
        editor.setView(
          symmetryDrag.axis === "x"
            ? { symmetryX: symmetryDrag.initial }
            : { symmetryY: symmetryDrag.initial },
        );
        symmetryDrag = null;
      }
      if (!event) pointers.reset();
      interruptPointer(!!event);
      syncQuickTool();
      touchPoints.clear();
      touchSession = null;
      historyGesture.cancel();
      // Escape remains the explicit command to discard staged editing.
      if (!event) editor.cancelGesture();
      if (event?.pointerType === "touch") leave();
      else if (event?.pointerType === "pen") schedulePenLeave();
      schedule();
    };
    const gotCapture = (event: PointerEvent) => traceInput("gotpointercapture", event);
    const lostCapture = (event: PointerEvent) => {
      // Some browsers release capture without delivering pointerup to the canvas.
      // A released mouse/pen completes the edit; touch cancellation still belongs
      // to navigation arbitration. Capture events do not carry the pressed button.
      if (
        activePointer === event.pointerId &&
        event.pointerType !== "touch" &&
        event.buttons === 0
      ) {
        traceInput("lostpointercapture-release", event);
        up(event, { ...(latestPointerInput ?? input(event)), button: activePointerButton });
        return;
      }
      cancel(event, "lostpointercapture");
    };
    const leave = () => {
      cancelPendingPenLeave();
      const virtualPos = touchCursor.getPosition();
      if (virtualPos) {
        pointerScreen = virtualPos;
        inside = true;
        updatePaintingCursor();
        schedule();
        return;
      }
      inside = false;
      pointerScreen = null;
      updatePaintingCursor();
      hoveredTransform = null;
      syncQuickTool();
      if (activePointer === null) editor.clearPointer();
      schedule();
    };
    const wheel = (event: WheelEvent) => {
      if (event.defaultPrevented || (!event.deltaX && !event.deltaY)) return;
      event.preventDefault();
      const state = getSnapshot(),
        v = viewport();
      const decision = resolveWheel(event, EditorWheelSurface.Canvas);
      const { action, precise } = decision;
      const preciseDelta = presentationDeltaToCanvasLogical(
        clientDeltaToSurface(canvas, { x: event.deltaX, y: event.deltaY }, renderer.layout),
      );
      const { x: dx, y: dy } = projectWheelDelta(decision, preciseDelta, v);
      if (action === WheelAction.Horizontal || action === WheelAction.Vertical) {
        const accumulated = { x: dx + wheelFraction.x, y: dy + wheelFraction.y };
        const scroll = { x: Math.trunc(accumulated.x), y: Math.trunc(accumulated.y) };
        wheelFraction = precise
          ? { x: accumulated.x - scroll.x, y: accumulated.y - scroll.y }
          : { x: 0, y: 0 };
        const basePan = pendingView?.pan ?? state.view.pan;
        queueView({
          pan: {
            x: basePan.x - scroll.x,
            y: basePan.y - scroll.y,
          },
        });
      } else if (action === WheelAction.Zoom) {
        const steps = wheelZoomSteps(decision, { x: dx, y: dy });
        if (steps)
          anchorZoom(
            zoomFromCenterWithWheel ? { x: v.width / 2, y: v.height / 2 } : screenPoint(event),
            stepZoom(state.view.zoom, steps),
          );
      } else if (action === WheelAction.Brush)
        editor.updateDrawingSettings({
          brush: {
            ...state.settings.brush,
            size: brushSizeAfterWheel(state.settings.brush.size, decision, { x: dx, y: dy }),
          },
        });
      else if (action === WheelAction.Foreground || action === WheelAction.Background) {
        const target = action === WheelAction.Foreground ? "foreground" : "background";
        const colors = state.palette;
        if (!colors.length) return;
        const selected = state.settings[target];
        const current = Math.max(
          0,
          colors.findIndex((c) => c.every((channel, i) => channel === selected[i])),
        );
        const next = Math.max(
          0,
          Math.min(
            colors.length - 1,
            current + Math.trunc(wheelScalarDelta(decision, { x: dx, y: dy })),
          ),
        );
        editor.updateDrawingSettings({ [target]: colors[next] });
      } else if (action === WheelAction.Frame && state.document?.timeline) {
        const timeline = state.document.timeline;
        editor.selectFrame(
          timelineWheelFrameIndex(timeline.activeFrame, timeline.frames.length, dx + dy, precise),
        );
      }
    };
    const updateGestureModifiers = (event: KeyboardEvent) => {
      const state = getSnapshot();
      const shapeModifier =
        !!state.preview &&
        (isTwoPointShape(state.preview.tool) ||
          ["curve", "polygon", "polygonal_lasso"].includes(state.preview.tool));
      const capabilities = getXpriteToolCapabilities(state.settings.tool);
      const freehandLineModifier = inside && capabilities.behavior.connectFreehandStroke;
      const selectionTransformModifier = activePointer !== null && !!state.selectionTransform;
      if (
        latestPointerInput &&
        (shapeModifier || freehandLineModifier || selectionTransformModifier)
      ) {
        editor.pointerMove({
          ...latestPointerInput,
          shift: event.shiftKey,
          alt: event.altKey,
          ctrl: event.ctrlKey || event.metaKey,
          physicalCtrl: event.ctrlKey,
          actionModifiers: actionModifiers({
            pointerType: latestPointerInput.pointerType,
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            shiftKey: event.shiftKey,
            altKey: event.altKey,
          }),
          space,
        });
      }
    };
    const keydown = (event: KeyboardEvent) => {
      const targetOutsideCanvas =
        event.target instanceof Element && !!event.target.closest(NON_CANVAS_KEY_TARGET_SELECTOR);
      if (event.code === "Space" && !targetOutsideCanvas) space = true;
      optionModifier = event.altKey;
      updateActionIndicators(event);
      if (shortcutDrag && !editor.isShortcutDragPressed(shortcutDrag, modifierKeys, space))
        shortcutDrag = null;
      syncQuickTool();
      if (pointerScreen)
        startShortcutDrag({ x: Math.floor(pointerScreen.x), y: Math.floor(pointerScreen.y) });
      hoveredTransform =
        inside && pointerScreen
          ? hitTransform({ x: Math.floor(pointerScreen.x), y: Math.floor(pointerScreen.y) })
          : null;
      if (inside) schedule();
      if (
        event.code === "Space" &&
        (quickTool === CanvasToolId.Hand ||
          shortcutDrag ||
          (getSnapshot().preview && actionModifiers(event).moveOrigin)) &&
        (document.activeElement === canvas || inside) &&
        !(
          event.target instanceof Element &&
          event.target.closest(
            'input,textarea,select,button,[contenteditable=true],[role="dialog"],[role="menu"],dialog',
          )
        )
      ) {
        event.preventDefault();
        schedule();
      }
      updateGestureModifiers(event);
      if (event.key === "Escape" && !event.defaultPrevented && document.activeElement === canvas) {
        canvasInputPort.debugInput("escape", event, {
          extra: {
            selection: !!getSnapshot().document?.selection,
            floating: !!getSnapshot().floatingPaste,
            transform: !!getSnapshot().selectionTransform,
          },
        });
        // Handle the semantic command before resetting pointer bookkeeping.
        // Otherwise the outer shortcut sees an already-cancelled draft/drag
        // and runs a second, different cancellation against the restored mask.
        event.preventDefault();
        if (symmetryDrag) {
          cancel();
          return;
        }
        editor.executeCommand({ type: "cancel" }, { scene: "document", viewport: viewport() });
        cancel();
      }
    };
    const keyup = (event: KeyboardEvent) => {
      optionModifier = event.altKey;
      updateActionIndicators(event);
      if (
        event.code === "Space" ||
        (event.key === "Meta" &&
          !event.metaKey &&
          space &&
          shortcuts &&
          !shortcuts.isKeyPressed(" "))
      )
        space = false;
      if (shortcutDrag && !editor.isShortcutDragPressed(shortcutDrag, modifierKeys, space))
        shortcutDrag = null;
      const previousQuickTool = quickTool;
      syncQuickTool();
      hoveredTransform =
        inside && pointerScreen
          ? hitTransform({ x: Math.floor(pointerScreen.x), y: Math.floor(pointerScreen.y) })
          : null;
      if (inside || (event.code === "Space" && (pan || previousQuickTool !== quickTool)))
        schedule();
      updateGestureModifiers(event);
    };
    const blur = () => {
      cancelPendingPenLeave();
      traceInput("canvas-blur");
      const hadInteractiveState =
        inside ||
        activePointer !== null ||
        touchSession !== null ||
        quickTool !== null ||
        pan !== null ||
        symmetryDrag !== null ||
        shortcutDrag !== null ||
        !!getSnapshot().linePreview;
      sliceTouchStart = null;
      clicks.reset();
      mousePress = null;
      space = false;
      optionModifier = false;
      autoGuidesModifier = false;
      shortcutDrag = null;
      modifierKeys = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
      quickTool = null;
      editor.setQuickTool(null);
      selectionCopyModifier = false;
      selectionModifier = false;
      transformModifier = false;
      if (activePointer !== null || touchSession) {
        pointers.reset();
        interruptPointer(true);
        touchPoints.clear();
        touchSession = null;
        historyGesture.cancel();
      } else if (getSnapshot().linePreview) editor.cancelGesture();
      if (hadInteractiveState) schedule();
    };
    const visibilityChanged = () => {
      traceInput("canvas-visibility", undefined, { hidden: document.hidden });
      if (document.hidden) {
        if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }
        if (antsTimer) {
          clearTimeout(antsTimer);
          antsTimer = undefined;
        }
        blur();
        leave();
        return;
      }
      schedule();
    };
    const moveShortcutDragOutsideCanvas = (event: PointerEvent) => {
      if (!shortcutDrag || event.target === canvas || activePointer !== null) return;
      updateActionIndicators(event);
      if (!editor.isShortcutDragPressed(shortcutDrag, modifierKeys, space)) {
        shortcutDrag = null;
        syncQuickTool();
        schedule();
        return;
      }
      editor.updateShortcutDrag(shortcutDrag, guiPoint(event));
      schedule();
    };
    sliceContextTarget.current = (event) => {
      const state = getSnapshot();
      if (state.settings.tool !== "slice") return null;
      const hit = sliceHit(event);
      if (!hit) return null;
      const selected = state.selectedSliceIds ?? [];
      if (selected.includes(hit.id)) return [...selected];
      editor.selectSlice(hit.id);
      return [hit.id];
    };
    sliceTouchMenuAllowed.current = (contact) => {
      const state = getSnapshot(),
        doc = state.document;
      if (
        !doc ||
        !sliceTouchStart ||
        pan ||
        symmetryDrag ||
        quickTool === CanvasToolId.Hand ||
        state.floatingPaste ||
        state.inlineText ||
        !sliceHit(contact)
      )
        return false;
      const at = screenToDocument(screenPoint(contact), viewport(), doc, state.view);
      return (
        Math.floor(at.x) === sliceTouchStart.x &&
        Math.floor(at.y) === sliceTouchStart.y &&
        editor.canOpenSliceContextMenu()
      );
    };
    const openSliceProperties = (event: MouseEvent) => {
      const state = getSnapshot(),
        doc = state.document,
        t = doc?.timeline;
      if (state.settings.tool !== "slice" || !doc || !t) return;
      const hit = sliceHit(event);
      if (hit) {
        event.preventDefault();
        editor.selectSlice(hit.id);
        setSlicePropertiesIds([hit.id]);
      }
    };
    const onCanvasDoubleClick = (event: MouseEvent) => {
      event.preventDefault();
      if (handledDoubleClick || activePointer !== null) return;
      const state = getSnapshot();
      if (state.settings.tool === "slice") openSliceProperties(event);
    };
    const sliceHit = (event: { clientX: number; clientY: number }) => {
      const state = getSnapshot(),
        doc = state.document,
        timeline = doc?.timeline;
      if (!doc || !timeline || state.view.slices === false) return null;
      const at = screenToDocument(screenPoint(event), viewport(), doc, state.view);
      return (
        (timeline.slices ?? []).find((slice) => {
          const bounds = sliceKeyAt(slice, timeline.activeFrame)?.bounds;
          return (
            bounds &&
            at.x >= bounds.x &&
            at.y >= bounds.y &&
            at.x < bounds.x + bounds.width &&
            at.y < bounds.y + bounds.height
          );
        }) ?? null
      );
    };
    const sliceKeys = (event: KeyboardEvent) => {
      if (document.activeElement !== canvas || getSnapshot().settings.tool !== "slice") return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        event.stopImmediatePropagation();
        editor.deleteSelectedSlices();
      }
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("mousedown", mouseDown);
    hostRef.current?.addEventListener("pointerdown", forwardInlineTextMiddleDown);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    traceInput("canvas-input-attached", undefined, {
      stylusTouchDefaults: !!disconnectStylusTouchDefaults,
    });
    canvas.addEventListener("gotpointercapture", gotCapture);
    canvas.addEventListener("lostpointercapture", lostCapture);
    canvas.addEventListener("pointerleave", leave);
    const disconnectWheel = connectWheel(canvas, wheel);
    const disconnectInlineTextWheel = hostRef.current
      ? connectWheel(hostRef.current, forwardInlineTextWheel)
      : undefined;
    canvas.addEventListener("dblclick", onCanvasDoubleClick);
    window.addEventListener("keydown", keydown);
    window.addEventListener("pointermove", moveShortcutDragOutsideCanvas);
    window.addEventListener("keydown", sliceKeys, true);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    window.addEventListener("resize", invalidateCanvasRect, { passive: true });
    window.addEventListener("scroll", invalidateCanvasRect, { capture: true, passive: true });
    document.addEventListener("visibilitychange", visibilityChanged);
    scheduleDraw.current = schedule;
    let resizePending = false;
    resizeCanvas.current = () => {
      invalidateCanvasRect();
      const next = surfaceBoundsRef.current;
      if (
        next.x !== surfaceBounds.x ||
        next.y !== surfaceBounds.y ||
        next.width !== surfaceBounds.width ||
        next.height !== surfaceBounds.height
      ) {
        if (resizePending) return;
        resizePending = true;
        // Parent layout effects preserve the document origin after a resize.
        // Paint once after that commit, with both the new bounds and pan.
        queueMicrotask(() => {
          resizePending = false;
          if (disposed) return;
          cancelAnimationFrame(frame);
          draw();
        });
      } else if (presentedPixelRatio !== (displayPixelRatio(window) || 1)) {
        present();
        updatePaintingCursor();
      }
    };
    const syncFingerCursorMode = () => {
      if (pointers.getSnapshot().effectiveFingerMode === FingerMode.Cursor) {
        const pos = touchCursor.ensurePosition(viewport());
        pointerScreen = pos;
        inside = true;
      } else {
        touchCursor.hide();
        if (activePointer === null) {
          inside = false;
          pointerScreen = null;
          hoveredTransform = null;
          editor.clearPointer();
        }
      }
      schedule();
    };
    const unsubscribeFingerMode = pointers.subscribeFingerMode(syncFingerCursorMode);
    if (pointers.getSnapshot().effectiveFingerMode === FingerMode.Cursor) {
      const pos = touchCursor.ensurePosition(viewport());
      pointerScreen = pos;
      inside = true;
    }
    const unsubscribe = subscribe(schedule),
      resize = observeResize([canvas], () => {
        const rect = clientRect(canvas);
        cachedCanvasRect = rect;
        const dpr = displayPixelRatio(window) || 1;
        if (
          Math.round(rect.width * dpr) !== renderer.pixelWidth ||
          Math.round(rect.height * dpr) !== renderer.pixelHeight
        )
          schedule();
      });

    draw();
    return () => {
      traceInput("canvas-input-detached");
      disconnectStylusTouchDefaults?.();
      pointers.reset();
      clicks.reset();
      historyGesture.cancel();
      sliceContextTarget.current = null;
      sliceTouchMenuAllowed.current = null;
      editor.setQuickTool(null);
      interruptPointer(true);
      disposed = true;
      scheduleDraw.current = null;
      resizeCanvas.current = null;
      unsubscribeFingerMode();
      touchCursor.hide();
      unsubscribe();
      resize();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(viewFrame);
      viewFrame = 0;
      pendingView = null;
      if (timer) clearTimeout(timer);
      if (antsTimer) clearTimeout(antsTimer);
      cancelPendingPenLeave();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("mousedown", mouseDown);
      hostRef.current?.removeEventListener("pointerdown", forwardInlineTextMiddleDown);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("gotpointercapture", gotCapture);
      canvas.removeEventListener("lostpointercapture", lostCapture);
      canvas.removeEventListener("pointerleave", leave);
      disconnectWheel();
      disconnectInlineTextWheel?.();
      canvas.removeEventListener("dblclick", onCanvasDoubleClick);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("pointermove", moveShortcutDragOutsideCanvas);
      window.removeEventListener("keydown", sliceKeys, true);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      window.removeEventListener("resize", invalidateCanvasRect);
      window.removeEventListener("scroll", invalidateCanvasRect, true);
      document.removeEventListener("visibilitychange", visibilityChanged);
      clearReferenceViewport();
      presentationColors.clear();
      resetImageUpload();
      layerFlash.reset();
      uploadedFlashId = 0;
      baseCanvas.width = 0;
      baseCanvas.height = 0;
      hoverCanvas.width = 0;
      hoverCanvas.height = 0;
      flashCanvas.width = 0;
      flashCanvas.height = 0;
      virtualCursorCanvas.width = 0;
      virtualCursorCanvas.height = 0;
      sourceCanvas.width = 0;
      sourceCanvas.height = 0;
      paintingCursorRenderer.dispose();
    };
  }, [
    presentationScale,
    pointers,
    editor,
    getSnapshot,
    subscribe,
    drawReferenceViewport,
    clearReferenceViewport,
    resolveWheel,
    connectWheel,
    projectWheelDelta,
    autoScroll,
    zoomFromCenterWithWheel,
    assets,
    displayPreferences,
    cursorPreferences,
    canvasInputPort,
    shortcuts,
    uiElementScale,
  ]);
  useEffect(() => {
    scheduleDraw.current?.();
  }, [cursor]);
  useLayoutEffect(() => {
    resizeCanvas.current?.();
  }, [surfaceBounds.x, surfaceBounds.y, surfaceBounds.width, surfaceBounds.height, pixelRatio]);
  return (
    <div
      ref={hostRef}
      data-slot="editor-canvas-host"
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
      }}
    >
      <ContextMenu
        label={tUi("ui.slice.menu")}
        gestureScope={canvasManager.identity}
        canOpenTouchMenu={(input) => sliceTouchMenuAllowed.current?.(input) ?? false}
        longPressTarget={overlayState.sliceToolActive ? "[data-editor-canvas]" : false}
        onContextMenu={(event) => {
          const ids = sliceContextTarget.current?.(event.nativeEvent);
          if (!ids) event.preventDefault();
          else setSliceContextIds(ids);
        }}
        items={[
          { label: "Slice Properties...", onSelect: () => setSlicePropertiesIds(sliceContextIds) },
          { label: "Duplicate Slice", onSelect: () => editor.duplicateSlices(sliceContextIds) },
          { label: "Delete Slice", onSelect: () => editor.deleteSlices(sliceContextIds) },
        ]}
      >
        <canvas
          ref={canvasRef}
          data-ui-x={surfaceBounds.x}
          data-ui-y={surfaceBounds.y}
          data-ui-width={surfaceBounds.width}
          data-ui-height={surfaceBounds.height}
          data-scroll-ignore-mutations="true"
          className={[styles.canvas, className].filter(Boolean).join(" ")}
          tabIndex={0}
          role="application"
          data-editor-canvas
          aria-label={tUi("ui.sprite.canvas")}
        />
      </ContextMenu>
      {slicePropertiesIds &&
        getSnapshot().document?.timeline?.slices?.some((s) => slicePropertiesIds.includes(s.id)) &&
        (() => {
          const state = getSnapshot(),
            t = state.document!.timeline!,
            slices = t.slices!.filter((s) => slicePropertiesIds.includes(s.id));
          const close = () => {
            setSlicePropertiesIds(null);
            canvasRef.current?.focus();
          };
          return slices.length > 1 ? (
            <MultiSlicePropertiesDialog
              key={slicePropertiesIds.join(",")}
              slices={slices}
              defaultColor={
                state.settings.defaultSliceColor ??
                DEFAULT_GUIDE_SLICE_PREFERENCES.defaultSliceColor
              }
              onSave={(patch) => {
                editor.editSlicesProperties(slicePropertiesIds, patch);
                close();
              }}
              onClose={close}
            />
          ) : (
            <SlicePropertiesDialog
              key={slices[0].id}
              slice={slices[0]}
              frame={t.activeFrame}
              defaultColor={
                state.settings.defaultSliceColor ??
                DEFAULT_GUIDE_SLICE_PREFERENCES.defaultSliceColor
              }
              onSave={(patch) => {
                editor.editSliceProperties(slices[0].id, patch);
                close();
              }}
              onClose={close}
            />
          );
        })()}
      {inlineText && (
        <EditorInlineTextEditor
          draft={inlineText}
          bounds={{
            x: inlineOrigin.x * inlineCssScale,
            y: inlineOrigin.y * inlineCssScale,
            width: inlineText.bounds.width * inlineState.view.zoom * inlineCssScale,
            height: inlineText.bounds.height * inlineState.view.zoom * inlineCssScale,
          }}
          pixelsToCss={inlineState.view.zoom * inlineCssScale}
          onChange={(text, selectionStart, selectionEnd) =>
            editor.updateInlineText({ text, selectionStart, selectionEnd })
          }
          onCommit={() => {
            if (editor.commitInlineText() && !getSnapshot().inlineText) canvasRef.current?.focus();
          }}
          onCancel={() => {
            editor.cancelInlineText();
            canvasRef.current?.focus();
          }}
          onInputElement={(input) => {
            inlineTextInput.current = input;
          }}
        />
      )}
    </div>
  );
}
