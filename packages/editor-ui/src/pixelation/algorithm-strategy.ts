import {
  CellColorPicker,
  OutlinePrepass,
  PixelationAlgorithm,
  PixelationMethod,
  PixelationMode,
  type PixelGridAnalysis,
  type PixelationSettings,
} from "@xprite/pixelate";

/**
 * Unified user-facing algorithm list named directly after the underlying algorithms
 * (matching dithering's Bayer 8×8 / Floyd–Steinberg convention).
 */
export enum PixelationStrategy {
  Kuwahara2Means = "kuwahara-2means",
  PixeloeXdog = "pixeloe-xdog",
  Pixeloe = "pixeloe",
  Lanczos = "lanczos",
  Structure = "structure",
  Dominant = "dominant",
  Box = "box",
  Nearest = "nearest",
  GridRecovery = "grid-recovery",
}

export type PixelationWorkMode = "fix-pixel-art" | "pixelate";

export const PIXELATION_CONVERT_STRATEGIES: readonly PixelationStrategy[] = [
  PixelationStrategy.Kuwahara2Means,
  PixelationStrategy.PixeloeXdog,
  PixelationStrategy.Pixeloe,
  PixelationStrategy.Lanczos,
  PixelationStrategy.Structure,
  PixelationStrategy.Dominant,
  PixelationStrategy.Box,
  PixelationStrategy.Nearest,
];

export const PIXELATION_STRATEGIES: readonly PixelationStrategy[] = [
  ...PIXELATION_CONVERT_STRATEGIES,
  PixelationStrategy.GridRecovery,
];

export interface StrategyCapabilities {
  isGrid: boolean;
  showKuwahara: boolean;
  showOutlineStrength: boolean;
  showLineGuide: boolean;
}

export function strategyCapabilities(strategy: PixelationStrategy): StrategyCapabilities {
  const isGrid = strategy === PixelationStrategy.GridRecovery;
  return {
    isGrid,
    showKuwahara: !isGrid,
    showOutlineStrength: strategy === PixelationStrategy.Kuwahara2Means,
    showLineGuide: strategy === PixelationStrategy.PixeloeXdog,
  };
}

export function isRealGrid(grid?: PixelGridAnalysis | null): boolean {
  return Boolean(grid?.reliable && grid.algorithm !== PixelationAlgorithm.CustomSize);
}

/** True only when a grid-detecting algorithm ran (or is selected) and found no reliable grid. */
export function isGridDetectionMissing(
  grid: PixelGridAnalysis | null | undefined,
  algorithm: PixelationAlgorithm,
): boolean {
  if (algorithm === PixelationAlgorithm.CustomSize || algorithm === PixelationAlgorithm.Resize) {
    return false;
  }
  return !grid?.reliable;
}

/** Derive the active conversion algorithm (never GridRecovery) from `PixelationSettings`. */
export function resolveConvertStrategy(settings: Readonly<PixelationSettings>): PixelationStrategy {
  if (settings.prepass === OutlinePrepass.PixeloeLines) return PixelationStrategy.PixeloeXdog;
  if (settings.prepass === OutlinePrepass.Pixeloe) return PixelationStrategy.Pixeloe;
  switch (settings.method) {
    case PixelationMethod.Lanczos:
      return PixelationStrategy.Lanczos;
    case PixelationMethod.Structure:
      return PixelationStrategy.Structure;
    case PixelationMethod.Dominant:
      return PixelationStrategy.Dominant;
    case PixelationMethod.Box:
      return PixelationStrategy.Box;
    case PixelationMethod.Nearest:
      return PixelationStrategy.Nearest;
    case PixelationMethod.Crisp:
    default:
      return PixelationStrategy.Kuwahara2Means;
  }
}

/** Derive the active strategy from the underlying `PixelationSettings` and detected grid. */
export function resolvePixelationStrategy(
  settings: Readonly<PixelationSettings>,
  grid?: PixelGridAnalysis | null,
): PixelationStrategy {
  if (settings.mode === PixelationMode.RecoverGrid) {
    if (isRealGrid(grid) || !settings.autoGrid) return PixelationStrategy.GridRecovery;
  }
  return resolveConvertStrategy(settings);
}

export interface StrategyTransition {
  settings: Partial<PixelationSettings>;
  /** Set when transitioning into or out of real grid recovery. */
  algorithm?: PixelationAlgorithm;
}

/** Build the minimal settings patch + optional grid-algorithm switch for a chosen strategy. */
export function buildStrategyTransition(
  strategy: PixelationStrategy,
  current: Readonly<PixelationSettings>,
  grid?: PixelGridAnalysis | null,
  leavingGridMode = false,
): StrategyTransition {
  if (strategy === PixelationStrategy.GridRecovery) {
    return {
      algorithm: PixelationAlgorithm.Auto,
      settings: {
        mode: PixelationMode.RecoverGrid,
        autoGrid: true,
        kuwahara: false,
        prepass: OutlinePrepass.None,
        blockPicker: false,
      },
    };
  }

  const leaveGrid =
    leavingGridMode || isRealGrid(grid) || current.mode === PixelationMode.RecoverGrid;
  const algorithm = leaveGrid ? PixelationAlgorithm.CustomSize : undefined;

  switch (strategy) {
    case PixelationStrategy.Kuwahara2Means:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: true,
          prepass: OutlinePrepass.None,
          method: PixelationMethod.Crisp,
          blockPicker: false,
          outlineStrength: current.outlineStrength > 0 ? current.outlineStrength : 50,
        },
      };
    case PixelationStrategy.PixeloeXdog:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: false,
          prepass: OutlinePrepass.PixeloeLines,
          lineGuide: current.lineGuide,
          colorPicker: CellColorPicker.Contrast,
          blockPicker: true,
        },
      };
    case PixelationStrategy.Pixeloe:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: false,
          prepass: OutlinePrepass.Pixeloe,
          colorPicker: CellColorPicker.Contrast,
          blockPicker: true,
        },
      };
    case PixelationStrategy.Lanczos:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: true,
          prepass: OutlinePrepass.None,
          method: PixelationMethod.Lanczos,
          blockPicker: false,
        },
      };
    case PixelationStrategy.Structure:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: false,
          prepass: OutlinePrepass.None,
          method: PixelationMethod.Structure,
          blockPicker: false,
        },
      };
    case PixelationStrategy.Dominant:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: false,
          prepass: OutlinePrepass.None,
          method: PixelationMethod.Dominant,
          blockPicker: false,
        },
      };
    case PixelationStrategy.Box:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: false,
          prepass: OutlinePrepass.None,
          method: PixelationMethod.Box,
          blockPicker: false,
        },
      };
    case PixelationStrategy.Nearest:
      return {
        algorithm,
        settings: {
          mode: PixelationMode.Convert,
          kuwahara: false,
          prepass: OutlinePrepass.None,
          method: PixelationMethod.Nearest,
          blockPicker: false,
        },
      };
  }
}
