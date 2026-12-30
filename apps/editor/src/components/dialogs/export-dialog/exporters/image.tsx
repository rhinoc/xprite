import { useEffect, useMemo } from "react";

import type { ExportFileDialogDraft } from "$/components/dialogs/export-file-dialog";
import { preloadableLazy } from "$/components/shared/preloadable-lazy";
import {
  useImageExportCapabilities,
  type ExportFileDialogOptions,
} from "$/managers/dialogs/export-file-dialog-model";
import { ExportOutputFormat } from "$/managers/files/export-file-options";
import { registerExporter, type ExporterViewProps } from "$/managers/files/exporter-registry";
import {
  imageExporterDefinition,
  type ImageExporterSource,
} from "$/managers/files/exporters/image";

const exportFileDialog = preloadableLazy(() =>
  import("$/components/dialogs/export-file-dialog").then((module) => module.ExportFileDialog),
);
const Dialog = exportFileDialog.Component;

/** Preload the default image export panel so the Export window renders synchronously. */
export function preloadImageExporterPanel() {
  return exportFileDialog.preload().then(() => undefined);
}

function ImageExporterView(props: ExporterViewProps<ImageExporterSource, ExportFileDialogOptions>) {
  const capabilities = useImageExportCapabilities();
  const request = useMemo(
    () =>
      props.choiceRequest ? { format: props.choiceRequest.id as ExportOutputFormat } : undefined,
    [props.choiceRequest],
  );
  const onChoicesChange = props.onChoicesChange;
  useEffect(() => {
    if (!capabilities.checked) return;
    onChoicesChange(
      imageExporterDefinition.initialChoices!.map((choice) => ({
        ...choice,
        disabled:
          choice.id === ExportOutputFormat.Jpeg
            ? !capabilities.jpeg
            : choice.id === ExportOutputFormat.Webp
              ? !capabilities.webp
              : false,
      })),
    );
  }, [capabilities.checked, capabilities.jpeg, capabilities.webp, onChoicesChange]);
  return (
    <Dialog
      embedded
      documentKey={props.source.documentKey}
      filePreferences={props.filePreferences}
      busy={props.busy}
      formatRequest={request}
      initialDraft={props.draft as ExportFileDialogDraft | undefined}
      onDraftChange={props.onDraftChange}
      imageCapabilities={capabilities}
      onFormatChange={props.onChoiceChange}
      onLayoutSizeChange={props.onLayoutSizeChange}
      onClose={props.onClose}
      onExport={props.execute}
    />
  );
}

export const imageExporter = registerExporter(imageExporterDefinition, ImageExporterView);
