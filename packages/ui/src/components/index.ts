import "$/base/theme/primitive-theme.module.css";

export type { Border, BorderOptions } from "$/components/border";

export {
  CanvasSurface,
  type CanvasSurfaceProps,
  type CanvasPixelSource,
  type SurfaceChecker,
} from "$/components/canvas-surface/surface";
export {
  CanvasScaleProvider,
  useCanvasScale,
  usePresentationMetrics,
} from "$/components/canvas-surface/presentation";
export type { SurfaceBounds, SurfaceViewport } from "$/components/canvas-surface/geometry";
export * from "$/components/pan-surface";
export * from "$/components/popover";
export * from "$/components/scrollbar";
export * from "$/components/tooltip";
export * from "$/components/toast";
export * from "$/components/tabs";
export * from "$/components/menu";
export * from "$/components/theme";
export * from "$/components/text";
export * from "$/components/field";
export { FocusRingBehavior } from "$/components/focus-ring";
export * from "$/components/rich-text";
export * from "$/components/input";
export * from "$/components/list-box";
export {
  ContentAlign,
  ContentLayout,
  ContentPadding,
  SurfaceTone,
} from "$/components/surface/content";
export * from "$/components/combobox";
export * from "$/components/divider";
export * from "$/components/disclosure";
export { PatternId } from "$/components/pattern/variants";
export { normalizePatternColor } from "$/components/pattern/color";
export {
  Pattern,
  PATTERNS,
  DEFAULT_PATTERN_ID,
  PatternGroup,
  PatternKind,
  patternDefinition,
  patternColorImage,
  PATTERN_DEFAULT_FOREGROUND,
  PATTERN_DEFAULT_BACKGROUND,
  type PatternProps,
  type PatternDefinition,
} from "$/components/pattern";
export * from "$/components/icon";
export * from "$/components/window-workspace";
export * from "$/components/splitter";
export * from "$/components/slider";
export * from "$/components/window";
export * from "$/components/panel";
export * from "$/components/control-flow";
export * from "$/components/button";
export * from "$/components/checkbox";
export * from "$/components/curve-editor";
export * from "$/components/color-selector";

export * from "$/components/pixel-image";
export * from "$/components/progress-bar";
export * from "$/components/status-bar";
