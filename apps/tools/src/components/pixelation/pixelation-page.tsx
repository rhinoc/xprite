import { useSyncExternalStore, type ComponentType } from "react";

import {
  LazyPixelationBaseControls,
  prefetchPixelationControls,
} from "$/components/pixelation/lazy-pixelation-adjust";
import { PixelationCompare } from "$/components/pixelation/pixelation-compare";
import { PixelationExtraControls } from "$/components/pixelation/pixelation-extras";
import { PixelationPalette } from "$/components/pixelation/pixelation-palette";
import { FileToolShell } from "$/components/shared/file-tool-shell";
import type { ToolHostCopy } from "$/components/shared/tool-flow-empty-stage";
import type { ToolFrameProps } from "$/components/shared/tool-frame";
import { ToolHelp } from "$/components/shared/tool-help";
import { ToolListPane, ToolResultWindow } from "$/components/shared/tool-result-window";
import { useToolTranslation } from "$/managers/locale/tool-language";
import { restoresPixels, type PixelationManager } from "$/managers/pixelation/pixelation-manager";
import { PIXELATE_TOOL } from "$/managers/tools/tool-catalog";
import { PIXELATE_HELP, PixelateHelpSection } from "@xprite/growth-content/tools";

/** A host outside the website: its own frame, and two direct output actions in place of export. */
export interface PixelationPageHost {
  frame: ComponentType<ToolFrameProps>;
  saveLabel: string;
  shareLabel: string;
  /** Translated title and empty-state hint for a host without drag and drop. */
  copy?: ToolHostCopy;
  /** File picker filter; phone web views show the photo library for `image/*`. */
  accept?: string;
  /** Called as a save starts, before the manager reports it. */
  onSave?(): void;
}

export function PixelationPage({
  manager,
  host,
}: {
  manager: PixelationManager;
  host?: PixelationPageHost;
}) {
  const t = useToolTranslation();
  const state = useSyncExternalStore(manager.subscribe, manager.getSnapshot, manager.getSnapshot);
  const busy = state.loading || state.downloading;
  const ready = !!state.result && !state.converting;
  const restored = restoresPixels(state);
  const aiStatus = (() => {
    if (!state.aiEnabled) return undefined;
    const progress = state.aiProgress;
    if (progress) {
      if (progress.stage === "downloading") {
        const loadedMb = (progress.loadedBytes / (1024 * 1024)).toFixed(1);
        const totalMb = (progress.totalBytes / (1024 * 1024)).toFixed(1);
        return `${t("Downloading local AI model")} (${loadedMb} / ${totalMb} MB)…`;
      }
      if (progress.stage === "initializing") {
        return `${t("Initializing local WebGPU model")}…`;
      }
      if (progress.stage === "running" && progress.totalSteps) {
        return `${t("AI redrawing")} (${progress.step ?? 0}/${progress.totalSteps})…`;
      }
    }
    if (state.aiElapsedMs !== null && !state.converting) {
      return `${t("Local WebGPU")} · ${Math.round(state.aiElapsedMs)} ms`;
    }
    return undefined;
  })();
  return (
    <FileToolShell
      tool={PIXELATE_TOOL}
      accept={host?.accept}
      copy={host?.copy}
      filename={state.name}
      ready={!!state.source}
      processing={busy || state.converting}
      busy={busy}
      error={state.error}
      help={
        host ? undefined : <ToolHelp id={PixelateHelpSection.Overview} content={PIXELATE_HELP} />
      }
      frame={host?.frame}
      onOpen={(file) => {
        prefetchPixelationControls();
        return manager.open(file);
      }}
      onExample={() => {
        prefetchPixelationControls();
        return manager.openExample();
      }}
      onReset={() => manager.clear()}
      flow={{
        exportDisabled: !ready,
        editMore: { run: () => void manager.edit(), label: host?.shareLabel },
        exportAction: host && {
          label: host.saveLabel,
          run: () => {
            host.onSave?.();
            void manager.download();
          },
        },
        adjust: state.source && (
          <LazyPixelationBaseControls
            paletteResources={{
              choices: state.paletteChoices,
              previewPalette: state.palettePreview,
              refresh: manager.refreshPalettes,
            }}
            algorithm={state.algorithm}
            grid={state.grid ?? undefined}
            settings={state.settings}
            sourceSize={state.source}
            busy={busy}
            aiMode={state.aiEnabled}
            translate={(text, values) =>
              t(text).replace(/\{([^}]+)\}/g, (match, key: string) =>
                String(values?.[key] ?? match),
              )
            }
            onChange={manager.changeSettings}
            onAlgorithm={(algorithm, size) => void manager.changeAlgorithm(algorithm, size)}
          >
            {(workMode) => (
              <PixelationExtraControls
                mode={workMode}
                settings={state.settings}
                grid={state.grid ?? undefined}
                disabled={busy}
                aiAvailable={state.aiAvailable}
                aiEnabled={state.aiEnabled}
                aiOutlineMode={state.aiOutlineMode}
                aiSeed={state.aiSeed}
                onChange={manager.changeSettings}
                onAiEnabledChange={manager.setAiEnabled}
                onAiOutlineModeChange={manager.setAiOutlineMode}
                onAiReroll={manager.rerollAiSeed}
              />
            )}
          </LazyPixelationBaseControls>
        ),
        exportFormats: [
          {
            id: "png",
            label: t("PNG image (.png)"),
            disabled: !ready,
            run: () => void manager.download(),
          },
        ],
      }}
    >
      {state.source && (
        <ToolResultWindow
          title={state.name}
          tabs={[
            {
              id: "comparison",
              label: t("Comparison"),
              content: (
                <PixelationCompare
                  navigation={manager.navigation}
                  identity={state.identity}
                  source={state.source}
                  result={state.result}
                  preparing={state.loading || state.converting}
                  status={aiStatus}
                  resultName={t(
                    state.aiEnabled ? "AI pixelated" : restored ? "Restored" : "Pixelated",
                  )}
                  resultImageLabel={t(
                    state.aiEnabled
                      ? "AI pixelated image"
                      : restored
                        ? "Restored image"
                        : "Pixelated image",
                  )}
                />
              ),
            },
            {
              id: "palette",
              label: t("Palette"),
              content: (
                <ToolListPane>
                  {state.result ? <PixelationPalette pixels={state.result} /> : null}
                </ToolListPane>
              ),
            },
          ]}
        />
      )}
    </FileToolShell>
  );
}
