import * as React from "react";

import { entrySelection } from "$/base/controls/control-policy";
import { themeFontFamily } from "$/base/theme/font-families";
import { paintPartSurface } from "$/base/theme/paint-part-surface";
import {
  getThemeAssets,
  preloadThemeAssets,
  reportThemeAssetError,
  subscribeThemeAssets,
  type UiAssetBundle,
  type UiBitmap,
} from "$/base/theme/theme-assets-store";
import {
  remapThemeColor,
  useTheme,
  type UiStyleDefinition,
  type UiColorScheme,
} from "$/base/theme/theme-context";
import { ThemePart, type AtlasPartName, type UiPartName } from "$/base/theme/theme-part";
import { themeTextCache } from "$/base/theme/theme-text-cache";
import { FontRole } from "$/base/theme/theme-types";
import { UiFontRenderer, type UiFontDefinition } from "$/base/theme/theme-types";
import {
  isPixelFallbackGlyph,
  pixelFallbackAdvance,
  measureTypographyText,
  typographyFontHeight,
  useThemeText,
  themeFontKey,
} from "$/base/theme/typography-metrics";
import { cn } from "$/base/utils/cn";
import {
  borderSize,
  computedStyle,
  observeElementSize,
  rangeRect,
} from "$/base/utils/dom-geometry";
import { markFieldKey } from "$/base/utils/field-key";
import { isImeKeyboardEvent } from "$/base/utils/is-ime-keyboard-event";
import { matchesFocusVisible } from "$/base/utils/matches-selector";
import { UINT8_MAX } from "$/base/utils/numeric-constants";
import { surfaceLayout, DEFAULT_SURFACE_VIEWPORT } from "$/components/canvas-surface";
import { RASTER_SCALE } from "$/components/canvas-surface/metrics";
import type { ControlPlacement } from "$/components/control-flow/placement";
import { useFieldControl } from "$/components/field/Field";
import { FocusRingBehavior } from "$/components/focus-ring";
import { InputTouchActivation, useInputTouchActivation } from "$/components/input/touch-activation";
import { Text, TextVariant } from "$/components/text";

import styles from "$/base/components/theme-controls.module.css";

export { getThemeAssets, preloadThemeAssets };
export type { UiAssetBundle, UiBitmap };

export function useThemeAssets(colorScheme?: UiColorScheme): UiAssetBundle | null {
  const context = useTheme();
  const requestedColorScheme = colorScheme ?? context.colorScheme;
  const subscribe = React.useCallback(
    (listener: () => void) => subscribeThemeAssets(requestedColorScheme, context.uiTheme, listener),
    [requestedColorScheme, context.uiTheme],
  );
  const getSnapshot = React.useCallback(
    () => getThemeAssets(requestedColorScheme, context.uiTheme),
    [requestedColorScheme, context.uiTheme],
  );
  const assets = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  React.useEffect(() => {
    void preloadThemeAssets(requestedColorScheme, context.language, context.uiTheme).catch(
      reportThemeAssetError,
    );
  }, [requestedColorScheme, context.language, context.uiTheme]);
  return React.useMemo(
    () => (assets ? { ...assets, language: context.language } : null),
    [assets, context.language],
  );
}
const cjkPixelGlyphCache = new Map<string, HTMLCanvasElement>();
const CJK_PIXEL_GLYPH_CACHE_LIMIT = 512;
const CJK_PIXEL_COVERAGE_THRESHOLD = 64;
/**
 * Draw the CJK face at its own pixel size on the typography's CJK baseline, so
 * every glyph keeps its designed vertical position next to the Latin atlas.
 * Center the ink horizontally in the fixed advance, discard faint edge coverage
 * and snap retained pixels to solid opacity.
 */
function cjkPixelGlyph(
  char: string,
  metrics: Extract<UiFontDefinition, { renderer: UiFontRenderer.Bitmap }>,
  scale: number,
  color: string,
  usePixelFont: boolean,
  advanceUnits = metrics.cjkAdvance,
) {
  const line = Math.max(1, Math.round((metrics.lineHeight * scale) / RASTER_SCALE));
  const fontSize = Math.max(1, Math.round((metrics.cjkFontSize * scale) / RASTER_SCALE));
  const advance = Math.max(1, Math.round((advanceUnits * scale) / RASTER_SCALE));
  const baseline = Math.round((metrics.cjkBaseline * scale) / RASTER_SCALE);
  const family = usePixelFont ? metrics.cjkFontFamily : metrics.fallbackFontFamily;
  const key = `${family}:${fontSize}:${line}:${baseline}:${advance}:${color}:${char}`;
  const cached = cjkPixelGlyphCache.get(key);
  if (cached) {
    cjkPixelGlyphCache.delete(key);
    cjkPixelGlyphCache.set(key, cached);
    return cached;
  }
  if (typeof document === "undefined") return null;
  const probe = Math.max(line, fontSize) * 3;
  const mask = document.createElement("canvas");
  mask.width = probe;
  mask.height = probe;
  const maskContext = mask.getContext("2d", { willReadFrequently: true });
  if (!maskContext) return null;
  maskContext.font = `${fontSize}px ${family}`;
  maskContext.textAlign = "left";
  maskContext.textBaseline = "alphabetic";
  maskContext.fillStyle = "#fff";
  const probeBaseline = Math.round(probe / 2);
  maskContext.fillText(char, 0, probeBaseline);
  const probed = maskContext.getImageData(0, 0, probe, probe);
  let minX = probe;
  let minY = probe;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < probe; y++) {
    for (let x = 0; x < probe; x++) {
      if (probed.data[(y * probe + x) * 4 + 3] < CJK_PIXEL_COVERAGE_THRESHOLD) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const glyph = document.createElement("canvas");
  glyph.width = advance;
  glyph.height = line;
  const glyphContext = glyph.getContext("2d");
  if (!glyphContext) return null;
  if (maxX >= minX && maxY >= minY) {
    const inkWidth = maxX - minX + 1;
    const inkHeight = maxY - minY + 1;
    const destX = Math.round((advance - inkWidth) / 2);
    const destY = baseline - (probeBaseline - minY);
    const ink = maskContext.getImageData(minX, minY, inkWidth, inkHeight);
    for (let index = 0; index < ink.data.length; index += 4) {
      const covered = ink.data[index + 3] >= CJK_PIXEL_COVERAGE_THRESHOLD;
      ink.data[index] = UINT8_MAX;
      ink.data[index + 1] = UINT8_MAX;
      ink.data[index + 2] = UINT8_MAX;
      ink.data[index + 3] = covered ? UINT8_MAX : 0;
    }
    const inkCanvas = document.createElement("canvas");
    inkCanvas.width = inkWidth;
    inkCanvas.height = inkHeight;
    inkCanvas.getContext("2d")?.putImageData(ink, 0, 0);
    glyphContext.drawImage(inkCanvas, destX, destY);
  }
  glyphContext.globalCompositeOperation = "source-in";
  glyphContext.fillStyle = color;
  glyphContext.fillRect(0, 0, advance, line);
  cjkPixelGlyphCache.set(key, glyph);
  while (cjkPixelGlyphCache.size > CJK_PIXEL_GLYPH_CACHE_LIMIT) {
    cjkPixelGlyphCache.delete(cjkPixelGlyphCache.keys().next().value!);
  }
  return glyph;
}

/** Pixel coordinates refer to the physical scene surface; sprite parts are logical pixels. */
export function paintThemePart(
  context: CanvasRenderingContext2D,
  assets: UiAssetBundle,
  part: AtlasPartName,
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    fill?: string;
    drawCenter?: boolean;
    scale?: number;
    scaleTop?: number;
    scaleBottom?: number;
    color?: string;
  } = {},
) {
  const source = assets.theme.parts[part];
  if (
    source.surface &&
    paintPartSurface(context, source.surface, assets.theme.colors, x, y, width, height, {
      face: options.fill
        ? remapThemeColor(
            options.fill,
            assets.theme,
            assets.colorScheme,
            assets.lightThemeColorRoles,
          )
        : undefined,
      ink: options.color,
      drawCenter: options.drawCenter,
    })
  )
    return;
  const scale = options.scale ?? source.paintScale ?? 2;
  const bitmap = options.color ? tint(assets.sheet, options.color) : assets.sheet;
  context.imageSmoothingEnabled = false;
  if (options.fill) {
    context.fillStyle = remapThemeColor(
      options.fill,
      assets.theme,
      assets.colorScheme,
      assets.lightThemeColorRoles,
    );
    context.fillRect(x, y, width, height);
  }
  if (!source.slices) {
    context.drawImage(bitmap, source.x, source.y, source.width, source.height, x, y, width, height);
    return;
  }
  const [left, centerWidth, right, top, centerHeight, bottom] = source.slices;
  const scaleTop = options.scaleTop ?? scale;
  const scaleBottom = options.scaleBottom ?? scale;
  const sw = [left, centerWidth, right],
    sh = [top, centerHeight, bottom];
  const dw = [left * scale, Math.max(0, width - (left + right) * scale), right * scale];
  const dh = [
    top * scaleTop,
    Math.max(0, height - top * scaleTop - bottom * scaleBottom),
    bottom * scaleBottom,
  ];
  let sourceY = source.y,
    targetY = y;
  for (let row = 0; row < 3; row++) {
    let sourceX = source.x,
      targetX = x;
    for (let column = 0; column < 3; column++) {
      if (
        (row !== 1 || column !== 1 || options.drawCenter !== false) &&
        sw[column] &&
        sh[row] &&
        dw[column] &&
        dh[row]
      )
        context.drawImage(
          bitmap,
          sourceX,
          sourceY,
          sw[column],
          sh[row],
          targetX,
          targetY,
          dw[column],
          dh[row],
        );
      sourceX += sw[column];
      targetX += dw[column];
    }
    sourceY += sh[row];
    targetY += dh[row];
  }
}
const tintedSources = new WeakMap<UiBitmap, Map<string, HTMLCanvasElement>>();
function tint(image: UiBitmap, color: string) {
  let cache = tintedSources.get(image);
  if (!cache) {
    cache = new Map();
    tintedSources.set(image, cache);
  }
  let canvas = cache.get(color);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = "naturalWidth" in image ? image.naturalWidth : image.width;
    canvas.height = "naturalHeight" in image ? image.naturalHeight : image.height;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    context.globalCompositeOperation = "source-in";
    context.fillStyle = color;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Imported tag colors are user data; bound the shared atlas tint cache.
    if (cache.size >= 32) cache.delete(cache.keys().next().value!);
    cache.set(color, canvas);
  }
  return canvas;
}
export function paintThemeIcon(
  context: CanvasRenderingContext2D,
  assets: UiAssetBundle,
  part: AtlasPartName,
  x: number,
  y: number,
  options: { scale?: number; color?: string } = {},
) {
  const source = assets.theme.parts[part];
  const scale = options.scale ?? 2;
  const color =
    options.color ??
    (source.foregroundRole ? assets.theme.colors[source.foregroundRole] : undefined);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    color ? tint(assets.sheet, color) : assets.sheet,
    source.x,
    source.y,
    source.width,
    source.height,
    Math.floor(x),
    Math.floor(y),
    source.width * scale,
    source.height * scale,
  );
}
export function paintThemeText(
  context: CanvasRenderingContext2D,
  assets: UiAssetBundle,
  text: string,
  x: number,
  y: number,
  options: { font?: FontRole; color?: string; scale?: number } = {},
) {
  const font = themeFontKey(options.font ?? FontRole.Primary),
    scale = options.scale ?? 2;
  const metrics = assets.theme.typography[font];
  if (metrics.renderer === UiFontRenderer.Native) {
    context.save();
    context.font = `${(metrics.fontSize * scale) / RASTER_SCALE}px ${themeFontFamily(metrics)}`;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillStyle = options.color ?? assets.theme.colors.text;
    context.fillText(
      text,
      Math.floor(x),
      Math.floor(y + (metrics.lineHeight * scale) / RASTER_SCALE / 2),
    );
    context.restore();
    return;
  }
  const atlas = assets.fontAtlases[font];
  if (!atlas) throw new Error(`Font atlas is not ready: ${font}`);
  const glyphs = metrics.atlas.glyphs;
  const image = tint(atlas, options.color ?? assets.theme.colors.text);
  context.imageSmoothingEnabled = false;
  // Cache only the pixel-aligned, plain compositing path used by the bitmap UI.
  // Shadows, blend modes and fractional transforms retain per-glyph semantics.
  const hasCjkFallback = [...text].some((char) => {
    const codepoint = char.codePointAt(0)!;
    return !glyphs[String(codepoint)] && isPixelFallbackGlyph(codepoint);
  });
  if (
    !hasCjkFallback &&
    text.length > 1 &&
    text.length <= 128 &&
    Number.isInteger(scale) &&
    scale > 0 &&
    context.globalAlpha === 1 &&
    context.globalCompositeOperation === "source-over" &&
    context.shadowBlur === 0 &&
    context.shadowOffsetX === 0 &&
    context.shadowOffsetY === 0 &&
    (!context.filter || context.filter === "none")
  ) {
    const transform = context.getTransform();
    if (
      transform.a === 1 &&
      transform.d === 1 &&
      transform.b === 0 &&
      transform.c === 0 &&
      Number.isInteger(transform.e) &&
      Number.isInteger(transform.f)
    ) {
      const run = themeTextCache.get(image, glyphs, text);
      if (run) {
        context.drawImage(run, Math.floor(x), Math.floor(y), run.width * scale, run.height * scale);
        return;
      }
    }
  }
  let cursor = Math.floor(x);
  for (const char of text) {
    const codepoint = char.codePointAt(0)!;
    const glyph = glyphs[String(codepoint)];
    if (!glyph && isPixelFallbackGlyph(codepoint)) {
      const advanceUnits = pixelFallbackAdvance(codepoint, metrics.cjkAdvance);
      const fallbackAdvance = (advanceUnits * scale) / RASTER_SCALE;
      const bitmap = cjkPixelGlyph(
        char,
        metrics,
        scale,
        options.color ?? assets.theme.colors.text,
        assets.cjkFontReady,
        advanceUnits,
      );
      if (bitmap) context.drawImage(bitmap, cursor, Math.floor(y));
      cursor += fallbackAdvance;
      continue;
    }
    const fallbackGlyph = glyph ?? glyphs["63"];
    if (!fallbackGlyph) continue;
    const [sx, sy, width, height] = fallbackGlyph;
    context.drawImage(
      image,
      sx,
      sy,
      width,
      height,
      cursor,
      Math.floor(y),
      width * scale,
      height * scale,
    );
    cursor += width * scale;
  }
}

/** Theme::calcWidgetMetrics: content plus atlas borders in painter units. */
export function themeControlSize(
  theme: Pick<UiStyleDefinition, "parts" | "typography">,
  part: AtlasPartName,
  text = "",
  font: FontRole = FontRole.Primary,
  icon?: AtlasPartName,
) {
  const frame = theme.parts[part];
  const slices = frame?.slices;
  const borderWidth = slices ? slices[0] + slices[2] : 0;
  const borderHeight = slices ? slices[3] + slices[5] : 0;
  const glyph = icon ? theme.parts[icon] : undefined;
  return {
    width:
      Math.max(
        frame?.width ?? 0,
        borderWidth +
          Math.max(measureTypographyText(text, font, 1, theme.typography), glyph?.width ?? 0),
      ) * RASTER_SCALE,
    height:
      Math.max(
        frame?.height ?? 0,
        borderHeight +
          Math.max(typographyFontHeight(font, 1, theme.typography), glyph?.height ?? 0),
      ) * RASTER_SCALE,
  };
}

interface InputContentProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "size" | "part"
> {
  /** Width in theme pixels; keep the skin's natural height. */
  pixelWidth?: number;
  /** Preferred character capacity, independent of the current draft value. */
  size?: number;
  value: string;
  /** Leading content whose measured width is reserved before the editable text. */
  leading?: React.ReactNode;
  /** Live draft updates without committing the entry. */
  onValueChange?: (value: string) => void;
  suffix?: string;
  mini?: boolean;
  /** ComboBox entries use sunken2 rather than the standalone Input frame. */
  part?: UiPartName;
  focusedPart?: UiPartName;
  /** Left content inset inside the bitmap entry frame, before any leading content. */
  textInset?: number;
  /** Optional vertical stretching of Input frame slices, in scene pixels. */
  frameScaleTop?: number;
  /** Keep the focus ring visible after pointer activation. */
  focusRing?: FocusRingBehavior;
  onCommit?: (value: string) => void;
  /** DoubleTap reserves casual touch/pen taps for controls rather than the keyboard. */
  touchActivation?: InputTouchActivation;
  onTouchTap?: () => void;
  /** Select the whole draft when the field gains focus, ready for overtyping. */
  selectOnFocus?: boolean;
  /** Enter commits the draft without bubbling to the owning dialog's default action. */
  commitOnlyOnEnter?: boolean;
}

export type InputProps = InputContentProps & ControlPlacement;

const INPUT_TEXT_INSET = 8;
const ENTRY_DESCENDER = 2;
const INPUT_LEADING_GAP = 4;
const IOS_MINIMUM_INPUT_FONT_SIZE = 16;
interface EntryTextPositions {
  selectionStart: number;
  selectionEnd: number;
  caret: number;
  draftEnd: number;
}

/** Align painted caret and selection geometry with the browser-rendered entry text. */
function measureRenderedEntryOffset(container: HTMLSpanElement, offset: number, fallback: number) {
  const host = container.querySelector<HTMLElement>('[data-font="primary"]');
  if (!host) return fallback;
  // CJK runs sit in their own offset spans, so the entry text can span several text nodes.
  // Only the entry's own text: direct children and `data-script-run` CJK spans. Bitmap fonts
  // wrap runs in unmarked spans and keep using the metric fallback, as before.
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement === host || node.parentElement?.hasAttribute("data-script-run")
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  });
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  const length = nodes.reduce((sum, node) => sum + node.data.length, 0);
  if (!length) return fallback;
  const locate = (index: number, preferEnd: boolean): [Text, number] => {
    let remaining = index;
    for (const node of nodes) {
      const size = node.data.length;
      if (remaining < size || (preferEnd && remaining === size)) return [node, remaining];
      remaining -= size;
    }
    const last = nodes[nodes.length - 1];
    return [last, last.data.length];
  };
  const position = Math.max(0, Math.min(length, offset));
  const range = document.createRange();
  const [startNode, startOffset] = locate(position, false);
  range.setStart(startNode, startOffset);
  range.collapse(true);
  let rect = rangeRect(container, range);
  if (!Number.isFinite(rect.left) || rect.height === 0) {
    if (position === length) {
      const [endNode, endOffset] = locate(length, true);
      range.setStart(endNode, Math.max(0, endOffset - 1));
      range.setEnd(endNode, endOffset);
      rect = rangeRect(container, range);
      return Number.isFinite(rect.right) ? rect.right : fallback;
    }
    range.setStart(startNode, startOffset);
    range.setEnd(startNode, Math.min(startNode.data.length, startOffset + 1));
    rect = rangeRect(container, range);
    return Number.isFinite(rect.left) ? rect.left : fallback;
  }
  return rect.left;
}

/** Aseprite Input geometry with bitmap text and a semantic editable input. */
export function Input({
  bounds: suppliedBounds,
  pixelSize,
  pixelWidth,
  relativeTo = { x: 0, y: 0 },
  size = 8,
  value,
  suffix = "",
  leading,
  mini = false,
  part,
  focusedPart,
  textInset: suppliedTextInset,
  frameScaleTop,
  focusRing = FocusRingBehavior.Keyboard,
  onCommit,
  onValueChange,
  style,
  className,
  onKeyDown,
  onBlur,
  onFocus,
  onSelect,
  onCompositionStart,
  onCompositionEnd,
  touchActivation = InputTouchActivation.SingleTap,
  selectOnFocus = false,
  commitOnlyOnEnter = false,
  onTouchTap,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onClick,
  ...props
}: InputProps) {
  const fieldAttributes = useFieldControl(props);
  const { definition: theme, translateSource } = useTheme();
  const { measureThemeText, themeFontHeight } = useThemeText();
  const activation = useInputTouchActivation(touchActivation, !!props.readOnly, onTouchTap);
  const [draft, setDraft] = React.useState(value);
  const leadingLayer = React.useRef<HTMLSpanElement>(null);
  const [leadingWidth, setLeadingWidth] = React.useState(0);
  const hasLeading = leading !== undefined && leading !== null && leading !== false;
  React.useLayoutEffect(() => {
    const layer = leadingLayer.current;
    if (!layer) {
      setLeadingWidth(0);
      return;
    }
    const update = ({ width }: { width: number }) => setLeadingWidth(width);
    update(borderSize(layer));
    return observeElementSize(layer, update);
  }, [hasLeading]);
  const contentInset = suppliedTextInset ?? theme.dimensions.input_text_inset ?? INPUT_TEXT_INSET;
  const textInset = contentInset + (hasLeading ? leadingWidth + INPUT_LEADING_GAP : 0);
  const nativeInput = React.useRef<HTMLInputElement>(null);
  const syncNativeInputScale = React.useCallback(
    (input: HTMLInputElement) => {
      if (!input.ownerDocument.defaultView?.CSS.supports("-webkit-touch-callout", "none")) return;
      const style = computedStyle(input);
      const fontSize = Number.parseFloat(
        style.getPropertyValue("--ui-text-size") ||
          style.getPropertyValue("--ui-text-primary-size"),
      );
      if (!Number.isFinite(fontSize) || fontSize <= 0) return;
      const scale = fontSize / Math.max(fontSize, IOS_MINIMUM_INPUT_FONT_SIZE);
      input.style.setProperty("--ui-native-input-scale", String(scale));
      input.style.setProperty("--ui-native-input-extent", `${100 / scale}%`);
      input.style.paddingLeft = `${textInset / scale}px`;
    },
    [textInset],
  );
  React.useLayoutEffect(() => {
    if (nativeInput.current) syncNativeInputScale(nativeInput.current);
  }, [syncNativeInputScale, theme]);
  const measuredText = "0".repeat(Math.max(1, size)) + suffix;
  const measuredSize = themeControlSize(
    theme,
    part ?? (mini ? "sunken_mini_normal" : "sunken_normal"),
    measuredText,
    mini ? FontRole.Compact : FontRole.Primary,
  );
  const contentMinimumWidth = textInset + measureThemeText(measuredText) + INPUT_TEXT_INSET;
  const bounds = suppliedBounds ?? {
    x: 0,
    y: 0,
    ...measuredSize,
    height: theme.dimensions.input_height ?? measuredSize.height,
    ...(pixelWidth !== undefined ? { width: pixelWidth * RASTER_SCALE } : {}),
    ...(hasLeading && pixelWidth === undefined
      ? { width: Math.max(measuredSize.width, contentMinimumWidth) }
      : {}),
    ...(pixelSize
      ? {
          width: pixelSize.width * RASTER_SCALE,
          height: pixelSize.height * RASTER_SCALE,
        }
      : {}),
  };
  const [focused, setFocused] = React.useState(false);
  const showingPlaceholder = !draft && !!props.placeholder && !focused;
  const displayText =
    draft || (showingPlaceholder && props.placeholder ? translateSource(props.placeholder) : "");
  const skipBlurCommit = React.useRef(false);
  const composing = React.useRef(false);
  const [selection, setSelection] = React.useState({
    start: 0,
    end: 0,
    caret: 0,
  });
  const [caretVisible, setCaretVisible] = React.useState(true);
  const textLayer = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    setCaretVisible(true);
    if (!focused || props.disabled) return;
    // ui::Input starts a 500ms blinking timer on focus/input. A bitmap-font
    // caret remains visible at the active end of a selected range as well.
    const timer = setInterval(() => setCaretVisible((visible) => !visible), 500);
    return () => clearInterval(timer);
  }, [focused, props.disabled, draft, selection.start, selection.end, selection.caret]);
  const updateSelection = (node: HTMLInputElement) =>
    setSelection((previous) => {
      const next = {
        start: node.selectionStart ?? 0,
        end: node.selectionEnd ?? 0,
        caret:
          (node.selectionDirection === "backward" ? node.selectionStart : node.selectionEnd) ?? 0,
      };
      return next.start === previous.start &&
        next.end === previous.end &&
        next.caret === previous.caret
        ? previous
        : next;
    });
  React.useEffect(() => {
    if (!composing.current) setDraft(value);
  }, [value]);
  const facePart = ((focused ? (focusedPart ?? part) : part) ??
    (mini
      ? focused
        ? "sunken_mini_focused"
        : "sunken_mini_normal"
      : focused
        ? "sunken_focused"
        : "sunken_normal")) as AtlasPartName;
  // Centre the glyph ink, not the 14px line box: bitmap caps and digits fill
  // the line minus its 2px descender row, so line-box centring sat 1px high.
  const textY =
    Math.floor((bounds.height - (themeFontHeight() - ENTRY_DESCENDER)) / 2) +
    (theme.dimensions.input_text_offset_y ?? 0);
  const range = entrySelection(draft, selection.start, selection.end);
  const [textPositions, setTextPositions] = React.useState<EntryTextPositions | null>(null);
  React.useLayoutEffect(() => {
    const layer = textLayer.current;
    if (!layer) return;
    const fallbackOffset = (offset: number) =>
      textInset - 4 + measureThemeText(displayText.slice(0, offset));
    const next = {
      selectionStart: measureRenderedEntryOffset(layer, range.from, fallbackOffset(range.from)),
      selectionEnd: measureRenderedEntryOffset(layer, range.to, fallbackOffset(range.to)),
      caret: measureRenderedEntryOffset(layer, selection.caret, fallbackOffset(selection.caret)),
      draftEnd: measureRenderedEntryOffset(layer, draft.length, fallbackOffset(draft.length)),
    };
    setTextPositions((previous) =>
      previous &&
      previous.selectionStart === next.selectionStart &&
      previous.selectionEnd === next.selectionEnd &&
      previous.caret === next.caret &&
      previous.draftEnd === next.draftEnd
        ? previous
        : next,
    );
  }, [displayText, draft.length, range.from, range.to, selection.caret, textInset]);
  const fallbackOffset = (offset: number) =>
    textInset - 4 + measureThemeText(displayText.slice(0, offset));
  const selectedX = textPositions?.selectionStart ?? fallbackOffset(range.from);
  const selectedWidth = textPositions
    ? textPositions.selectionEnd - textPositions.selectionStart
    : measureThemeText(range.selected);
  const caretX = textPositions?.caret ?? fallbackOffset(selection.caret);
  const suffixX = textPositions?.draftEnd ?? fallbackOffset(draft.length);
  const layout = surfaceLayout(bounds);
  const commit = (nextValue: string) => onCommit?.(nextValue);
  return (
    <span
      className={cn("xse-entry", styles.uiEntry, className)}
      style={{
        position: suppliedBounds ? "absolute" : "relative",
        left:
          layout.left -
          Math.floor(
            (relativeTo.x * DEFAULT_SURFACE_VIEWPORT.width) / DEFAULT_SURFACE_VIEWPORT.sceneWidth,
          ),
        top:
          layout.top -
          Math.floor(
            (relativeTo.y * DEFAULT_SURFACE_VIEWPORT.height) / DEFAULT_SURFACE_VIEWPORT.sceneHeight,
          ),
        flex: "0 0 auto",
        width: layout.width,
        height: layout.height,
        ...style,
      }}
    >
      <ThemePart
        part={facePart}
        scale={2}
        scaleTop={frameScaleTop}
        drawCenter
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        <span
          ref={textLayer}
          style={{
            position: "absolute",
            inset: 4,
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          <Text
            variant={TextVariant.PositionedPixel}
            text={displayText}
            x={textInset - 4}
            y={textY - 4}
            color={
              props.disabled
                ? theme.colors.disabled
                : showingPlaceholder
                  ? (theme.colors.textbox_placeholder_text ?? theme.colors.disabled)
                  : (theme.colors.textbox_text ?? theme.colors.text)
            }
          />
          {range.selected && !props.disabled && (
            <>
              <span
                style={{
                  position: "absolute",
                  left: selectedX,
                  top: textY - 4,
                  width: selectedWidth,
                  height: themeFontHeight(),
                  background: focused ? theme.colors.selected : theme.colors.disabled,
                }}
              />
              <Text
                variant={TextVariant.PositionedPixel}
                text={range.selected}
                x={selectedX}
                y={textY - 4}
                color={theme.colors.selected_text}
              />
            </>
          )}
          {focused && !props.disabled && caretVisible && (
            <span
              style={{
                position: "absolute",
                left: caretX,
                top: textY - 6,
                width: 4,
                height: themeFontHeight() + 4,
                background: theme.colors.text,
              }}
            />
          )}
          <Text
            variant={TextVariant.PositionedPixel}
            text={suffix}
            x={suffixX}
            y={textY - 4}
            color={props.disabled ? theme.colors.disabled : theme.colors.entry_suffix}
          />
        </span>
      </ThemePart>
      {hasLeading && (
        <span
          ref={leadingLayer}
          className={styles.uiEntryLeading}
          data-slot="input-leading"
          style={{
            left: contentInset,
            color: props.disabled
              ? theme.colors.disabled
              : showingPlaceholder
                ? (theme.colors.textbox_placeholder_text ?? theme.colors.disabled)
                : (theme.colors.textbox_text ?? theme.colors.text),
          }}
        >
          {leading}
        </span>
      )}
      <input
        {...props}
        {...fieldAttributes}
        ref={nativeInput}
        readOnly={activation.readOnly}
        style={{ paddingLeft: textInset }}
        aria-label={props["aria-label"] ? translateSource(props["aria-label"]!) : undefined}
        title={props.title ? translateSource(props.title) : undefined}
        placeholder={props.placeholder ? translateSource(props.placeholder) : undefined}
        data-label-source={props["aria-label"] ?? undefined}
        value={draft}
        onPointerDown={(event) => {
          syncNativeInputScale(event.currentTarget);
          activation.onPointerDown(event);
          onPointerDown?.(event);
        }}
        onPointerMove={(event) => {
          activation.onPointerMove(event);
          onPointerMove?.(event);
        }}
        onPointerUp={(event) => {
          activation.onPointerUp(event);
          onPointerUp?.(event);
        }}
        onPointerCancel={(event) => {
          activation.onPointerCancel(event);
          onPointerCancel?.(event);
        }}
        onLostPointerCapture={(event) => {
          activation.onPointerCancel(event);
          onLostPointerCapture?.(event);
        }}
        onClick={(event) => {
          activation.onClick(event);
          onClick?.(event);
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          if (!composing.current) onValueChange?.(e.target.value);
          updateSelection(e.currentTarget);
        }}
        onCompositionStart={(e) => {
          composing.current = true;
          onCompositionStart?.(e);
        }}
        onCompositionEnd={(e) => {
          composing.current = false;
          setDraft(e.currentTarget.value);
          updateSelection(e.currentTarget);
          onValueChange?.(e.currentTarget.value);
          onCompositionEnd?.(e);
        }}
        onSelect={(e) => {
          updateSelection(e.currentTarget);
          onSelect?.(e);
        }}
        onFocus={(e) => {
          syncNativeInputScale(e.currentTarget);
          setFocused(
            focusRing === FocusRingBehavior.Always || matchesFocusVisible(e.currentTarget),
          );
          if (selectOnFocus) e.currentTarget.select();
          updateSelection(e.currentTarget);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          activation.onBlur();
          setFocused(false);
          if (skipBlurCommit.current) skipBlurCommit.current = false;
          else commit(e.currentTarget.value);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (composing.current || isImeKeyboardEvent(e.nativeEvent)) {
            // Candidate navigation belongs to the IME, including in a combobox
            // or a dialog with Enter/Escape shortcuts.
            e.stopPropagation();
            return;
          }
          if (activation.onKeyDown(e)) return;
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if (e.key === "Enter") {
            e.preventDefault();
            if (!commitOnlyOnEnter) markFieldKey(e.nativeEvent);
            commit(e.currentTarget.value);
            skipBlurCommit.current = true;
            e.currentTarget.blur();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            markFieldKey(e.nativeEvent);
            skipBlurCommit.current = true;
            setDraft(value);
            e.currentTarget.blur();
          }
        }}
      />
    </span>
  );
}
