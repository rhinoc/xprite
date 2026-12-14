import { tUi } from "$/i18n";
import type { ImportAction } from "$/managers/preferences/file-preferences";
import { Button, ControlFlow, FontRole, type ControlPlacement } from "@xprite/ui";

export type ImportModeValue = ImportAction | "ai-redraw";

/** Import choice shared by a still image and a sequence of video frames. */
export function ImportMode<T extends ImportModeValue = ImportAction>({
  value,
  allowAi = false,
  disabled,
  onChange,
  ...placement
}: {
  value: T;
  allowAi?: boolean;
  disabled?: boolean;
  onChange(value: T): void;
} & ControlPlacement) {
  const options: readonly { value: ImportModeValue; label: string }[] = [
    { value: "import-as-is", label: tUi("import.dialog.import.as.is") },
    { value: "pixelate", label: tUi("import.dialog.pixelate") },
    ...(allowAi ? [{ value: "ai-redraw" as const, label: tUi("import.dialog.ai.redraw") }] : []),
  ];
  const count = options.length;
  const buttons = options.map((option, index) => {
    const bounds = placement.bounds;
    const step = bounds ? Math.floor(bounds.width / count) : 0;
    const isLast = index === count - 1;
    return (
      <Button
        key={option.value}
        {...(bounds
          ? {
              bounds: {
                ...bounds,
                x: bounds.x + index * step,
                width: isLast ? bounds.width - index * step : step + 1,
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
        onClick={() => onChange(option.value as T)}
      />
    );
  });
  return placement.bounds ? (
    <>{buttons}</>
  ) : (
    <ControlFlow style={{ gap: 0, flexWrap: "nowrap" }}>{buttons}</ControlFlow>
  );
}
