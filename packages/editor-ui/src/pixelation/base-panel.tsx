import { useEffect, useState, type ReactNode } from "react";

import {
  buildStrategyTransition,
  isGridDetectionMissing,
  isRealGrid,
  PixelationStrategy,
  resolveConvertStrategy,
  strategyCapabilities,
  type PixelationWorkMode,
} from "$/pixelation/algorithm-strategy";
import {
  PixelationSlot,
  usePixelationBase,
  type PixelationBaseProps,
} from "$/pixelation/base-controls";
import { LABELS } from "$/pixelation/base-labels";
import { PixelationAlgorithm, PixelationMode } from "@xprite/pixelate";
import {
  Checkbox,
  CheckboxMode,
  CheckboxShape,
  ContentLayout,
  ContentPadding,
  ControlFlow,
  Field,
  FieldLayout,
  Panel,
  Text,
  TextVariant,
} from "@xprite/ui";

import styles from "$/pixelation/pixelation.module.css";

const SIZE_WIDTH = 72;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel
      contentLayout={ContentLayout.Column}
      contentPadding={ContentPadding.Compact}
      contentGap={4}
      title={title}
      className={styles.group}
    >
      <div className={styles.groupRow}>{children}</div>
    </Panel>
  );
}

/**
 * The shared base controls in the tool pages' flow layout: titled group boxes that sit side by side
 * in the adjust panel. `children` are the page's own controls, shown after the base ones.
 */
export function PixelationBaseControls({
  children,
  ...props
}: PixelationBaseProps & { children?: ReactNode | ((workMode: PixelationWorkMode) => ReactNode) }) {
  const { translate, settings, grid, sourceSize, busy = false, onChange, onAlgorithm } = props;
  const [manualMode, setManualMode] = useState<PixelationWorkMode | null>(null);
  useEffect(() => {
    setManualMode(null);
  }, [sourceSize.width, sourceSize.height]);

  const detectedGrid = isRealGrid(grid);
  const derivedMode: PixelationWorkMode =
    settings.mode === PixelationMode.RecoverGrid && (detectedGrid || !settings.autoGrid)
      ? "fix-pixel-art"
      : "pixelate";
  const workMode: PixelationWorkMode = manualMode ?? derivedMode;
  const isFixMode = workMode === "fix-pixel-art";
  const convertStrategy = resolveConvertStrategy(settings);
  const caps = strategyCapabilities(isFixMode ? PixelationStrategy.GridRecovery : convertStrategy);
  const base = usePixelationBase({
    ...props,
    onAlgorithm: (algorithm, size) => {
      if (
        manualMode === null &&
        (algorithm === PixelationAlgorithm.CustomSize || algorithm === PixelationAlgorithm.Resize)
      ) {
        setManualMode(workMode);
      }
      onAlgorithm(algorithm, size);
    },
  });
  const usesStrategy = base[PixelationSlot.Strategy].visible;
  const outputSize = grid?.reliable
    ? { width: grid.width, height: grid.height }
    : { width: settings.targetWidth, height: settings.targetHeight };

  const switchMode = (next: PixelationWorkMode) => {
    if (next === workMode) return;
    setManualMode(next);
    const targetStrategy =
      next === "fix-pixel-art" ? PixelationStrategy.GridRecovery : convertStrategy;
    const transition = buildStrategyTransition(targetStrategy, settings, grid, isFixMode);
    onChange(transition.settings);
    if (transition.algorithm) {
      onAlgorithm(
        transition.algorithm,
        transition.algorithm === PixelationAlgorithm.CustomSize ? outputSize : undefined,
      );
    }
  };

  const field = (slot: PixelationSlot, pixelWidth?: number) => {
    const view = base[slot];
    return view.visible ? (
      <Field
        key={slot}
        label={view.label ?? undefined}
        layout={FieldLayout.Inline}
        className={styles.inlineField}
      >
        {view.render(undefined, pixelWidth)}
      </Field>
    ) : null;
  };
  const bare = (slot: PixelationSlot) =>
    base[slot].visible ? <span key={slot}>{base[slot].render()}</span> : null;
  const modeOptions: readonly { value: PixelationWorkMode; label: string }[] = [
    { value: "pixelate", label: translate(LABELS.pixelateMode.text) },
    { value: "fix-pixel-art", label: translate(LABELS.fixPixelArt.text) },
  ];

  return (
    <div className={styles.controls}>
      <Group title={translate("Pixels")}>
        {usesStrategy ? (
          <>
            <ControlFlow style={{ gap: 8, flexWrap: "nowrap" }}>
              {modeOptions.map((option) => (
                <Checkbox
                  key={option.value}
                  mode={CheckboxMode.Radio}
                  shape={CheckboxShape.Round}
                  label={option.label}
                  checked={workMode === option.value}
                  disabled={busy}
                  onCheckedChange={() => switchMode(option.value)}
                />
              ))}
            </ControlFlow>
            {isFixMode ? (
              <>
                {field(PixelationSlot.Algorithm)}
                {field(PixelationSlot.GridSource)}
                {field(PixelationSlot.Width, SIZE_WIDTH)}
                {field(PixelationSlot.Height, SIZE_WIDTH)}
                {field(PixelationSlot.ColorPicker)}
                {isGridDetectionMissing(grid, props.algorithm) && !busy && (
                  <Text
                    variant={TextVariant.Control}
                    text={translate(LABELS.noGridDetected.text)}
                  />
                )}
              </>
            ) : (
              <>
                {field(PixelationSlot.Strategy, 136)}
                {field(PixelationSlot.Width, SIZE_WIDTH)}
                {field(PixelationSlot.Height, SIZE_WIDTH)}
                {caps.showLineGuide && field(PixelationSlot.LineGuide)}
                {caps.showKuwahara && bare(PixelationSlot.Kuwahara)}
              </>
            )}
          </>
        ) : (
          <>
            {field(PixelationSlot.Algorithm)}
            {field(PixelationSlot.GridSource)}
            {field(PixelationSlot.Width, SIZE_WIDTH)}
            {field(PixelationSlot.Height, SIZE_WIDTH)}
            {field(PixelationSlot.ColorPicker)}
            {bare(PixelationSlot.Kuwahara)}
            {field(PixelationSlot.Prepass)}
            {field(PixelationSlot.LineGuide)}
          </>
        )}
      </Group>
      {(base[PixelationSlot.LimitColors].visible || base[PixelationSlot.Palette].visible) && (
        <Group title={translate("Colors")}>
          {bare(PixelationSlot.LimitColors)}
          {field(PixelationSlot.Colors)}
          {field(PixelationSlot.Dither)}
          {base[PixelationSlot.PaletteMenu].visible && (
            <span className={styles.paletteMenu}>{base[PixelationSlot.PaletteMenu].render()}</span>
          )}
          {base[PixelationSlot.Palette].visible && (
            <div className={styles.palette}>{base[PixelationSlot.Palette].render()}</div>
          )}
        </Group>
      )}
      {typeof children === "function" ? children(workMode) : children}
    </div>
  );
}
