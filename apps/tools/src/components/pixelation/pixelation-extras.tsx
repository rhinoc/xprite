import { ToolField, ToolGroup } from "$/components/shared/tool-group";
import { useToolTranslation } from "$/managers/locale/tool-language";
import type { PixelationAiOutlineMode } from "$/managers/ports/pixelation";
import {
  OutlinePrepass,
  PIXELATION_METHOD_OPTIONS,
  PixelationMethod,
  PixelationMode,
  type PixelationSettings,
} from "@xprite/pixelate";
import { Button, Checkbox, Combobox, Input } from "@xprite/ui";

const NUMBER_WIDTH = 36;
const METHOD_WIDTH = 112;
const ACTION_WIDTH = 148;
const OUTLINE_WIDTH = 104;
const AI_REDRAW_ACTION = "ai-redraw";

const ACTION_OPTIONS = [
  { value: PixelationMode.Convert, label: "Convert image" },
  { value: PixelationMode.RecoverGrid, label: "Recover pixel grid" },
] as const;

const AI_OUTLINE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "1", label: "None" },
  { value: "2", label: "Standard" },
  { value: "3", label: "Bold" },
];

/**
 * What only the pixelate page adds to the shared base controls. Action puts Convert first so
 * photo→pixel SERP intent stays primary; Recover Grid and local AI Redraw stay one control away.
 * Sampling method and outline protection shape the plain convert, so they are disabled while a
 * recovered grid, an outline pre-pass, or AI redraw decides the pixels.
 */
export function PixelationExtraControls({
  settings,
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
  const recovering = !aiEnabled && settings.mode === PixelationMode.RecoverGrid;
  const samplingDisabled = aiEnabled || recovering || settings.prepass !== OutlinePrepass.None;
  const actionOptions = aiAvailable
    ? [...ACTION_OPTIONS, { value: AI_REDRAW_ACTION, label: "AI redraw (Local)" }]
    : ACTION_OPTIONS;
  return (
    <>
      <ToolGroup title={t("Action")}>
        <ToolField label={t("Action")}>
          <Combobox
            pixelWidth={ACTION_WIDTH}
            value={aiEnabled ? AI_REDRAW_ACTION : settings.mode}
            aria-label={t("Action")}
            disabled={disabled}
            options={actionOptions.map((option) => ({
              value: option.value,
              label: t(option.label),
            }))}
            onValueChange={(value) => {
              if (value === AI_REDRAW_ACTION) {
                onAiEnabledChange?.(true);
              } else {
                if (aiEnabled) onAiEnabledChange?.(false);
                onChange({ mode: value as PixelationMode });
              }
            }}
          />
        </ToolField>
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
        {recovering && (
          <>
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
          </>
        )}
      </ToolGroup>
      <ToolGroup title={t("Sampling")}>
        <ToolField label={t("Method")}>
          <Combobox
            pixelWidth={METHOD_WIDTH}
            value={settings.method}
            aria-label={t("Method")}
            disabled={disabled || samplingDisabled}
            options={PIXELATION_METHOD_OPTIONS.map((option) => ({
              ...option,
              label: t(option.label),
            }))}
            onValueChange={(method) => onChange({ method: method as PixelationMethod })}
          />
        </ToolField>
        <ToolField label={t("Outline protection")}>
          <Input
            pixelWidth={NUMBER_WIDTH}
            value={String(settings.outlineStrength)}
            inputMode="numeric"
            min={0}
            max={100}
            step={10}
            disabled={disabled || samplingDisabled}
            onCommit={(value) => onChange({ outlineStrength: Number(value) })}
          />
        </ToolField>
      </ToolGroup>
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
