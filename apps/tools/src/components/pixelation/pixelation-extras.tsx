import { ToolField, ToolGroup } from "$/components/shared/tool-group";
import { useToolTranslation } from "$/managers/locale/tool-language";
import {
  PixelationStrategy,
  resolveConvertStrategy,
  resolvePixelationStrategy,
  strategyCapabilities,
  type PixelationWorkMode,
} from "@xprite/editor-ui";
import type { PixelGridAnalysis, PixelationSettings } from "@xprite/pixelate";
import { Checkbox, Input } from "@xprite/ui";

const NUMBER_WIDTH = 44;

/**
 * Page-specific controls appended after the shared `PixelationBaseControls` groups:
 * - Manual grid cell controls only when `Grid Recovery` is active;
 * - `Outline protection (0-100)` only when `Kuwahara 2-Means` is active;
 * - Output cleanup and dimension preservation for every strategy.
 */
export function PixelationExtraControls({
  settings,
  grid,
  mode,
  disabled,
  onChange,
}: {
  settings: Readonly<PixelationSettings>;
  grid?: PixelGridAnalysis;
  mode?: PixelationWorkMode;
  disabled: boolean;
  onChange(patch: Partial<PixelationSettings>): void;
}) {
  const t = useToolTranslation();
  const strategy = mode
    ? mode === "fix-pixel-art"
      ? PixelationStrategy.GridRecovery
      : resolveConvertStrategy(settings)
    : resolvePixelationStrategy(settings, grid);
  const caps = strategyCapabilities(strategy);
  return (
    <>
      {caps.isGrid && (
        <ToolGroup title={t("Fix pixel art")}>
          <Checkbox
            label={t("Automatic grid")}
            checked={settings.autoGrid}
            disabled={disabled}
            onCheckedChange={(autoGrid) => onChange({ autoGrid })}
          />
          {!settings.autoGrid && (
            <>
              <ToolField label={t("Cell width")}>
                <Input
                  pixelWidth={NUMBER_WIDTH}
                  value={String(settings.gridCellWidth)}
                  inputMode="numeric"
                  min={1}
                  max={128}
                  step={1}
                  disabled={disabled}
                  onCommit={(value) => onChange({ gridCellWidth: Number(value) })}
                />
              </ToolField>
              <ToolField label={t("Cell height")}>
                <Input
                  pixelWidth={NUMBER_WIDTH}
                  value={String(settings.gridCellHeight)}
                  inputMode="numeric"
                  min={1}
                  max={128}
                  step={1}
                  disabled={disabled}
                  onCommit={(value) => onChange({ gridCellHeight: Number(value) })}
                />
              </ToolField>
            </>
          )}
        </ToolGroup>
      )}
      {caps.showOutlineStrength && (
        <ToolGroup title={t("Sampling")}>
          <ToolField label={t("Outline protection")}>
            <Input
              pixelWidth={NUMBER_WIDTH}
              value={String(settings.outlineStrength)}
              inputMode="numeric"
              min={0}
              max={100}
              step={10}
              disabled={disabled}
              onCommit={(value) => onChange({ outlineStrength: Number(value) })}
            />
          </ToolField>
        </ToolGroup>
      )}
      <ToolGroup title={t("Output")}>
        <Checkbox
          label={t("Remove noise")}
          checked={settings.removeNoise}
          disabled={disabled}
          onCheckedChange={(removeNoise) => onChange({ removeNoise })}
        />
        <Checkbox
          label={t("Keep original dimensions")}
          checked={settings.preserveDimensions}
          disabled={disabled}
          onCheckedChange={(preserveDimensions) => onChange({ preserveDimensions })}
        />
      </ToolGroup>
    </>
  );
}
