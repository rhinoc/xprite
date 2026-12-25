import type { CSSProperties } from "react";

import { useTheme } from "$/base/theme/theme-context";
import { ThemePart } from "$/base/theme/theme-part";
import { macintoshBalloonImage } from "$/base/theme/themes/macintosh/balloon-frame";
import { cn } from "$/base/utils/cn";
import { RASTER_SCALE } from "$/components/canvas-surface/metrics";
import { Text, TextVariant } from "$/components/text";

import styles from "$/components/toast/toast.module.css";

export enum ToastTone {
  Neutral = "neutral",
  Info = "info",
  Success = "success",
  Warning = "warning",
  Error = "error",
}

export interface ToastProps {
  /** Already localized message; null hides the notice. The caller owns its duration. */
  text: string | null;
  tone?: ToastTone;
  className?: string;
}

const TOOLTIP_SHADOW_COLOR = "rgba(0,0,0,0.5)";

/** Matches the Aseprite 16x16 tooltip nine-slice geometry for semantic toast tones. */
function tooltipToneFrameImage(face: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M2 12H3V13H2Z M13 12H14V13H13Z M2 13H14V14H2Z M3 14H13V15H3Z" fill="${TOOLTIP_SHADOW_COLOR}"/><path d="M3 2H13V3H3Z M2 3H14V12H2Z M3 12H13V13H3Z" fill="${face}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** A non-interactive tip notice styled with the active theme's tooltip skin. */
export function Toast({ text, tone = ToastTone.Neutral, className }: ToastProps) {
  const { definition: theme, tokens } = useTheme();
  const isBalloon = Boolean(theme.controlParts?.tooltip?.balloon);
  const isNeutral = tone === ToastTone.Neutral;
  const face = isNeutral
    ? theme.colors.tooltip_face
    : (tokens[`--ui-toast-${tone}-face`] ?? theme.colors.tooltip_face);
  const ink = isNeutral
    ? theme.colors.tooltip_text
    : (tokens[`--ui-toast-${tone}-ink`] ?? theme.colors.tooltip_text);
  const label = text ? (
    <Text variant={TextVariant.Inline} scale={RASTER_SCALE} wrap ink={ink}>
      {text}
    </Text>
  ) : null;

  return (
    <div className={cn(styles.host, className)} role="status" aria-live="polite" aria-atomic="true">
      {label &&
        (isBalloon ? (
          <div
            key={text}
            className={cn(styles.notice, styles.balloonNotice)}
            data-ui-toast-tone={tone}
            style={
              {
                color: ink,
                borderImageSource: isNeutral
                  ? "var(--ui-tooltip-frame-image)"
                  : macintoshBalloonImage(theme.colors.tooltip_text, face),
              } as CSSProperties
            }
          >
            {label}
          </div>
        ) : isNeutral ? (
          <div
            key={text}
            className={cn(styles.notice, styles.skinNotice)}
            data-ui-toast-tone={tone}
            style={{ color: ink }}
          >
            <ThemePart
              aria-hidden="true"
              className={styles.skin}
              part="tooltip"
              scale={RASTER_SCALE}
              drawCenter
            />
            <span className={styles.label}>{label}</span>
          </div>
        ) : (
          <div
            key={text}
            className={cn(styles.notice, styles.tonedNotice)}
            data-ui-toast-tone={tone}
            style={
              {
                color: ink,
                borderImageSource: tooltipToneFrameImage(face),
              } as CSSProperties
            }
          >
            {label}
          </div>
        ))}
    </div>
  );
}
