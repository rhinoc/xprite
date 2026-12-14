import type { ReactElement } from "react";

import { tUi } from "$/i18n";
import type { ImportAction } from "$/managers/preferences/file-preferences";
import { Button, ControlFlow, FontRole, type ControlPlacement } from "@xprite/ui";

export type PixelationDialogMode = ImportAction | "fix-pixel-art" | "ai-redraw";

export function ImportMode(
  props: {
    value: PixelationDialogMode;
    showFixPixelArt: true;
    allowAi?: boolean;
    disabled?: boolean;
    onChange(value: PixelationDialogMode): void;
  } & ControlPlacement,
): ReactElement;
export function ImportMode(
  props: {
    value: ImportAction;
    showFixPixelArt?: false;
    allowAi?: false;
    disabled?: boolean;
    onChange(value: ImportAction): void;
  } & ControlPlacement,
): ReactElement;
/** Import choice shared by a still image (up to 4 modes) and a sequence of video frames (2 modes). */
export function ImportMode({
  value,
  showFixPixelArt = false,
  allowAi = false,
  disabled,
  onChange,
  ...placement
}: {
  value: PixelationDialogMode;
  showFixPixelArt?: boolean;
  allowAi?: boolean;
  disabled?: boolean;
  onChange(value: never): void;
} & ControlPlacement) {
  const options: readonly { value: PixelationDialogMode; label: string }[] = showFixPixelArt
    ? [
        { value: "import-as-is", label: tUi("import.dialog.import.as.is") },
        { value: "pixelate", label: tUi("import.dialog.pixelate") },
        { value: "fix-pixel-art", label: tUi("import.dialog.fix.pixel.art") },
        ...(allowAi
          ? [{ value: "ai-redraw" as const, label: tUi("import.dialog.ai.redraw") }]
          : []),
      ]
    : [
        { value: "import-as-is", label: tUi("import.dialog.import.as.is") },
        { value: "pixelate", label: tUi("import.dialog.pixelate") },
      ];
  const count = options.length;
  const buttons = options.map((option, index) => {
    const bounds = placement.bounds;
    const start = bounds ? Math.round((bounds.width * index) / count) : 0;
    const end = bounds ? Math.round((bounds.width * (index + 1)) / count) : 0;
    return (
      <Button
        key={option.value}
        {...(bounds
          ? {
              bounds: {
                ...bounds,
                x: bounds.x + start,
                width: index < count - 1 ? end - start + 1 : end - start,
              },
              relativeTo: placement.relativeTo,
            }
          : {
              pixelSize: placement.pixelSize
                ? { ...placement.pixelSize, width: placement.pixelSize.width / count }
                : undefined,
            })}
        text={option.label}
        aria-label={option.label}
        aria-pressed={value === option.value}
        selected={value === option.value}
        disabled={disabled}
        font={FontRole.Compact}
        part="buttonset_item_normal"
        hotPart="buttonset_item_hot"
        onClick={() => (onChange as (next: PixelationDialogMode) => void)(option.value)}
      />
    );
  });
  return placement.bounds ? (
    <>{buttons}</>
  ) : (
    <ControlFlow style={{ gap: 0, flexWrap: "nowrap" }}>{buttons}</ControlFlow>
  );
}
