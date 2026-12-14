import { FIELD_ROW_HEIGHT } from "@xprite/ui/canvas";

/** Same shell as New Sprite: a small window, section dividers, button set, OK / Cancel. */
export const DIALOG_WIDTH = 380;
export const DIALOG_MIN_WIDTH = 280;
export const DIALOG_HEIGHT = 560;
/** Matches FormDialog / PreferencesDialog window chrome (titlebar + bottom border). */
export const DIALOG_CHROME_HEIGHT = 46;
export const VIEWPORT_VERTICAL_MARGIN = 32;
const VIEWPORT_MIN_VERTICAL_MARGIN = 16;
const PREVIEW_MIN = 72;
const PREVIEW_MAX = 240;
const PREVIEW_EXPANDED_MAX = 200;
const PREVIEW_SHARE = 0.42;
const PREVIEW_EXPANDED_SHARE = 0.32;
export const FRAME_STEPPER_HEIGHT = 24;
const PARAMETER_MIN_HEIGHT = 64;
export const GAP = 8;
export const SECTION_HEIGHT = 22;
export const SECTION_GAP = 4;
export const OPTION_HEIGHT = 34;
/** Height of the 2x2 mode button grid (two full OPTION_HEIGHT rows sharing a 1px middle border). */
export const OPTION_GRID_HEIGHT = OPTION_HEIGHT * 2 - 1;
export const HINT_HEIGHT = 58;
export const ROW_HEIGHT = 24;
/** At least the label font's height: the shared Text centres its glyphs and clips what overflows the box. */
export const FIELD_LABEL_HEIGHT = 18;
export const FOOTER_HEIGHT = 34;
export const FOOTER_STACK_HEIGHT = ROW_HEIGHT + GAP + FOOTER_HEIGHT;

export interface PixelationParameterFlags {
  hasMessage: boolean;
  hasFourModes?: boolean;
  showPixelateControls?: boolean;
  showAiControls?: boolean;
  showAdvanced: boolean;
  isGrid?: boolean;
  showGridSource: boolean;
  showLineGuide?: boolean;
  showKuwahara?: boolean;
  showOutlineStrength?: boolean;
  showDither: boolean;
  removeBgEnabled: boolean;
  removeBgManual: boolean;
}

export interface PixelationDialogHeightInput extends PixelationParameterFlags {
  availableHeight: number;
  hasMultiFrame: boolean;
  showRemember?: boolean;
}

export function computePixelationParameterHeight({
  hasMessage,
  hasFourModes = false,
  showPixelateControls = true,
  showAiControls = false,
  showAdvanced,
  isGrid = false,
  showGridSource,
  showLineGuide = false,
  showKuwahara = true,
  showOutlineStrength = true,
  showDither,
  removeBgEnabled,
  removeBgManual,
}: PixelationParameterFlags): number {
  const optionHeight = hasFourModes ? OPTION_GRID_HEIGHT : OPTION_HEIGHT;
  let height = SECTION_HEIGHT + SECTION_GAP + optionHeight + GAP;
  if (hasMessage) height += HINT_HEIGHT + GAP;
  if (showAiControls) {
    // Size (Width x Height), Outline + Re-roll, Limit colors (+ optional Dither), Remove noise
    height += (FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP) * 2;
    height += ROW_HEIGHT + GAP; // Limit colors
    if (showDither) height += FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP;
    height += ROW_HEIGHT + GAP; // Remove noise
  } else {
    if (showPixelateControls) {
      // Primary Algorithm selector + Width x Height always sit above Advanced.
      height += (FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP) * 2;
    }
    height += ROW_HEIGHT + GAP; // Advanced toggle row
    if (showAdvanced) {
      if (isGrid) {
        // Pixel color (+ optional Read grid from); Find pixels by sits above Advanced.
        height += FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP;
        if (showGridSource) height += FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP;
      } else {
        if (showLineGuide) height += FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP;
        if (showKuwahara) height += ROW_HEIGHT + GAP;
        if (showOutlineStrength) height += ROW_HEIGHT + GAP;
      }
      height += ROW_HEIGHT + GAP; // Limit colors
      if (showDither) height += FIELD_LABEL_HEIGHT + FIELD_ROW_HEIGHT + GAP;
      height += ROW_HEIGHT + GAP; // Remove noise
    }
  }
  height += ROW_HEIGHT + GAP; // Remove background toggle
  if (removeBgEnabled) {
    height += (ROW_HEIGHT + GAP) * 2; // Mode + Tolerance
    if (removeBgManual) height += ROW_HEIGHT + GAP; // Pick color button
  }
  return height;
}

export function computePixelationDialogHeight(input: PixelationDialogHeightInput): number {
  const frameStepperSpace = input.hasMultiFrame ? FRAME_STEPPER_HEIGHT + GAP : 0;
  const baseHeight = DIALOG_HEIGHT + frameStepperSpace;
  const maxHeight =
    input.availableHeight > VIEWPORT_VERTICAL_MARGIN
      ? input.availableHeight - VIEWPORT_VERTICAL_MARGIN
      : Math.max(1, input.availableHeight - VIEWPORT_MIN_VERTICAL_MARGIN);
  if (!input.showAdvanced && !input.showAiControls && !input.removeBgEnabled && !input.hasMessage) {
    return Math.min(baseHeight, maxHeight);
  }
  const parameterContentHeight = computePixelationParameterHeight(input);
  const expanded = input.showAdvanced || !!input.showAiControls;
  const preferredPreview = expanded ? PREVIEW_EXPANDED_MAX : PREVIEW_MAX;
  const footerSpace = input.showRemember ? FOOTER_STACK_HEIGHT : FOOTER_HEIGHT;
  const neededHeight =
    DIALOG_CHROME_HEIGHT +
    preferredPreview +
    frameStepperSpace +
    GAP +
    parameterContentHeight +
    GAP +
    footerSpace;
  return Math.min(Math.max(baseHeight, neededHeight), maxHeight);
}

export function computePixelationPreviewHeight(
  clientHeight: number,
  {
    showAdvanced,
    hasMultiFrame,
    showRemember = false,
  }: { showAdvanced: boolean; hasMultiFrame: boolean; showRemember?: boolean },
): number {
  const frameStepperSpace = hasMultiFrame ? FRAME_STEPPER_HEIGHT + GAP : 0;
  const footerSpace = showRemember ? FOOTER_STACK_HEIGHT : FOOTER_HEIGHT;
  const maxPreview = showAdvanced ? PREVIEW_EXPANDED_MAX : PREVIEW_MAX;
  const share = showAdvanced ? PREVIEW_EXPANDED_SHARE : PREVIEW_SHARE;
  return Math.max(
    PREVIEW_MIN,
    Math.min(
      maxPreview,
      Math.round(clientHeight * share),
      clientHeight - footerSpace - PARAMETER_MIN_HEIGHT - frameStepperSpace - GAP * 2,
    ),
  );
}
