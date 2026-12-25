import { useMemo } from "react";

import { useColorProfile } from "$/components/tools/color-profile";
import {
  displayEditorColorInSrgb,
  parseEditorColor,
  TOOL_COLOR_CHANNEL_MAX,
} from "$/managers/tools/color-control";
import type { UiPartName } from "@xprite/ui/assets";

/** Inclusive [x, y, width, height] pixel runs inside each 16x16 tool icon grid. */
type PixelRect = readonly [x: number, y: number, width: number, height: number];

const ICON_GRID_SIZE = 16;
const CHECKER_LIGHT = "#f2f2f2";
const CHECKER_DARK = "#888888";

/** Hand-authored active-tool color accent regions on the 16x16 icon grid. */
const TOOL_ICON_COLOR_REGIONS: Partial<Record<UiPartName, readonly PixelRect[]>> = {
  tool_pencil: [[4, 11, 1, 1]],
  tool_spray: [[9, 4, 1, 1]],
  tool_paint_bucket: [[6, 12, 4, 1]],
};

interface PrecomputedIconPaths {
  fillPath: string;
  checkerLightPath: string;
  checkerDarkPath: string;
}

function buildIconPaths(rects: readonly PixelRect[]): PrecomputedIconPaths {
  const fillParts: string[] = [];
  const lightParts: string[] = [];
  const darkParts: string[] = [];
  for (const [x, y, width, height] of rects) {
    fillParts.push(`M${x} ${y}h${width}v${height}h-${width}z`);
    // Use 0.5-unit (1 CSS px at 2x icon scale) checker cells so even a 1x1 tip
    // clearly reads as transparent instead of a single flat gray square.
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) {
        lightParts.push(`M${col} ${row}h0.5v0.5h-0.5zM${col + 0.5} ${row + 0.5}h0.5v0.5h-0.5z`);
        darkParts.push(`M${col + 0.5} ${row}h0.5v0.5h-0.5zM${col} ${row + 0.5}h0.5v0.5h-0.5z`);
      }
    }
  }
  return {
    fillPath: fillParts.join(""),
    checkerLightPath: lightParts.join(""),
    checkerDarkPath: darkParts.join(""),
  };
}

const PRECOMPUTED_ICON_PATHS: Partial<Record<UiPartName, PrecomputedIconPaths>> =
  Object.fromEntries(
    Object.entries(TOOL_ICON_COLOR_REGIONS).map(([icon, rects]) => [icon, buildIconPaths(rects!)]),
  );

export function ToolIconSwatch({
  icon,
  color,
  x,
  y,
  width,
  height,
}: {
  icon: UiPartName;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const profile = useColorProfile();
  const paths = PRECOMPUTED_ICON_PATHS[icon];
  const resolved = useMemo(() => {
    try {
      const rgba = parseEditorColor(color);
      const [red, green, blue, alpha] = displayEditorColorInSrgb(
        [rgba[0] ?? 0, rgba[1] ?? 0, rgba[2] ?? 0, rgba[3] ?? TOOL_COLOR_CHANNEL_MAX],
        profile,
      );
      return {
        css: `rgba(${red}, ${green}, ${blue}, ${alpha / TOOL_COLOR_CHANNEL_MAX})`,
        alpha: alpha / TOOL_COLOR_CHANNEL_MAX,
      };
    } catch {
      return null;
    }
  }, [color, profile]);

  if (!paths || !resolved) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${ICON_GRID_SIZE} ${ICON_GRID_SIZE}`}
      width={width}
      height={height}
      shapeRendering="crispEdges"
      style={{
        position: "absolute",
        left: x,
        top: y,
        pointerEvents: "none",
      }}
    >
      {resolved.alpha < 1 && (
        <>
          <path d={paths.checkerLightPath} fill={CHECKER_LIGHT} />
          <path d={paths.checkerDarkPath} fill={CHECKER_DARK} />
        </>
      )}
      {resolved.alpha > 0 && <path d={paths.fillPath} fill={resolved.css} />}
    </svg>
  );
}
