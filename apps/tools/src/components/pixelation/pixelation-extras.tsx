import { ToolField, ToolGroup } from "$/components/shared/tool-group";
import { useToolTranslation } from "$/managers/locale/tool-language";
import type { PixelationAiOutlineMode } from "$/managers/ports/pixelation";
import {
  PixelationStrategy,
  resolveConvertStrategy,
  resolvePixelationStrategy,
  strategyCapabilities,
  type PixelationWorkMode,
} from "@xprite/editor-ui/pixelation";
import type { PixelGridAnalysis, PixelationSettings } from "@xprite/pixelate";
import { Button, Checkbox, Combobox, Input } from "@xprite/ui";

const NUMBER_WIDTH = 44;
const OUTLINE_WIDTH = 104;

const AI_OUTLINE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "1", label: "None" },
  { value: "2", label: "Standard" },
  { value: "3", label: "Bold" },
];

/**
 * Page-specific controls appended after the shared `PixelationBaseControls` groups:
 * - Local WebGPU AI redraw toggle + outline/seed controls when WebGPU is available;
 * - Manual grid cell controls only when `Grid Recovery` is active;
 * - `Outline protection (0-100)` only when `Kuwahara 2-Means` is active;
 * - Output cleanup and dimension preservation for every strategy.
 */
export function PixelationExtraControls({
  settings,
  grid,
  mode,
  disabled,
  aiAvailable = false,
  aiEnabled = false,
  aiOutlineMode = 2,
  aiSeed = 42,
  onChange,
  onAiEnabledChange,
  onAiOutlineModeChange,
  onAiReroll,
}: {
  settings: Readonly<PixelationSettings>;
  grid?: PixelGridAnalysis;
  mode?: PixelationWorkMode;
  disabled: boolean;
  aiAvailable?: boolean;
  aiEnabled?: boolean;
  aiOutlineMode?: PixelationAiOutlineMode;
  aiSeed?: number;
  onChange(patch: Partial<PixelationSettings>): void;
  onAiEnabledChange?(enabled: boolean): void;
  onAiOutlineModeChange?(mode: PixelationAiOutlineMode): void;
  onAiReroll?(): void;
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
      {aiAvailable && (
        <ToolGroup title={t("AI redraw (Local)")}>
          <Checkbox
            label={t("AI redraw (Local)")}
            checked={aiEnabled}
            disabled={disabled}
            onCheckedChange={(checked) => onAiEnabledChange?.(checked)}
          />
          {aiEnabled && (
            <>
              <ToolField label={t("Outline")}>
                <Combobox
                  pixelWidth={OUTLINE_WIDTH}
                  value={String(aiOutlineMode)}
                  aria-label={t("Outline")}
                  disabled={disabled}
                  options={AI_OUTLINE_OPTIONS.map((option) => ({
                    value: option.value,
                    label: t(option.label),
                  }))}
                  onValueChange={(value) =>
                    onAiOutlineModeChange?.(Number(value) as PixelationAiOutlineMode)
                  }
                />
              </ToolField>
              <Button
                text={`${t("Re-roll")} #${aiSeed}`}
                disabled={disabled}
                onClick={() => onAiReroll?.()}
              />
            </>
          )}
        </ToolGroup>
      )}
      {!aiEnabled && caps.isGrid && (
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
      {!aiEnabled && caps.showOutlineStrength && (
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
