import { createElement, type ComponentType, type ReactNode } from "react";

import { tUi, type UiMessageKey } from "$/i18n";
import type { ExportExecutionPorts } from "$/managers/files/export-errors";
import type { DocumentExportPreferences } from "$/managers/files/export-preferences";
import type { EditorPlatformPorts } from "$/managers/ports/platform";
import type { FilePreferences } from "$/managers/preferences/file-preferences";
import type { PixelBuffer, Rgba } from "@xprite/editor-core/base";
import type { EditorDocument } from "@xprite/editor-core/document";

export enum ExporterGroup {
  Sheets = "sheets",
  Crafts = "crafts",
}

export interface ExporterContext {
  document: EditorDocument;
  documentKey: string;
  platform: EditorPlatformPorts;
  preferences: DocumentExportPreferences;
  preview(pixels: PixelBuffer | null): void;
}

export interface ExporterResult {
  names: string[];
  generated?: { pixels: PixelBuffer; palette?: Rgba[]; name: string };
}

export interface ExporterChoice {
  id: string;
  /** Readable translation key, resolved with tUi when rendered. */
  label: UiMessageKey;
  disabled?: boolean;
}

export interface ExporterViewProps<Source, Options> {
  source: Source;
  active: boolean;
  busy: boolean;
  filePreferences: FilePreferences;
  choiceRequest?: { id: string };
  draft?: unknown;
  onDraftChange?(draft: unknown): void;
  onChoiceChange(id: string): void;
  onChoicesChange(choices: readonly ExporterChoice[]): void;
  onLayoutSizeChange(size: { width: number; height: number }): void;
  onBusyChange(busy: boolean): void;
  onExported(options: Options): void;
  onClose(): void;
  execute(options: Options): void;
}

export interface ExporterDefinition<Source, Options> {
  id: string;
  label(): string;
  group?: ExporterGroup;
  initialSize: { width: number; height: number };
  helpUrl?: string;
  initialChoices?: readonly ExporterChoice[];
  resolveChoices?(context: ExporterContext): Promise<readonly ExporterChoice[]>;
  available(context: ExporterContext): boolean;
  normalizeOptions(value: unknown): Options | null;
  canRepeat?(context: ExporterContext, options: Options): boolean;
  createSource(context: ExporterContext, remembered: Options | null): Source;
  execute(
    context: ExporterContext,
    options: Options,
    ports: ExportExecutionPorts,
  ): Promise<ExporterResult>;
}

export interface ExporterPanelProps extends Omit<ExporterViewProps<unknown, unknown>, "source"> {
  context: ExporterContext;
}

export interface RegisteredExporter extends Omit<
  ExporterDefinition<unknown, unknown>,
  "createSource" | "canRepeat"
> {
  canRepeat(context: ExporterContext, value: unknown): boolean;
  createPanel(context: ExporterContext): (props: Omit<ExporterPanelProps, "context">) => ReactNode;
}

/** Erase module types once at registration; source/settings stay typed inside its view. */
export function registerExporter<Source, Options>(
  definition: ExporterDefinition<Source, Options>,
  View: ComponentType<ExporterViewProps<Source, Options>>,
): RegisteredExporter {
  return {
    ...definition,
    canRepeat(context, value) {
      const options = definition.normalizeOptions(value);
      return (
        options !== null &&
        definition.available(context) &&
        (definition.canRepeat?.(context, options) ?? true)
      );
    },
    createPanel(context) {
      const source = definition.createSource(
        context,
        definition.normalizeOptions(context.preferences.options?.[definition.id]),
      );
      return (props) => createElement(View, { ...props, source });
    },
    async execute(context, value, ports) {
      const options = definition.normalizeOptions(value);
      if (!options) throw new Error(tUi("ui.export.invalid.settings"));
      return definition.execute(context, options, ports);
    },
  };
}

export class ExporterRegistry {
  private currentEntries: readonly RegisteredExporter[];
  private readonly loadEntries?: () => Promise<readonly RegisteredExporter[]>;
  private loadingPromise: Promise<void> | null = null;
  private isLoaded: boolean;
  private readonly listeners = new Set<() => void>();

  constructor(
    entries: readonly RegisteredExporter[],
    loadEntries?: () => Promise<readonly RegisteredExporter[]>,
  ) {
    if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
      throw new Error(tUi("ui.export.registry.duplicate"));
    this.currentEntries = Object.freeze([...entries]);
    this.loadEntries = loadEntries;
    this.isLoaded = !loadEntries;
  }

  static lazy(load: () => Promise<readonly RegisteredExporter[]>): ExporterRegistry {
    return new ExporterRegistry([], load);
  }

  get entries(): readonly RegisteredExporter[] {
    return this.currentEntries;
  }

  get loaded(): boolean {
    return this.isLoaded;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  ensureLoaded(): Promise<void> {
    if (this.isLoaded || !this.loadEntries) return Promise.resolve();
    if (!this.loadingPromise) {
      this.loadingPromise = this.loadEntries().then(
        (loaded) => {
          if (new Set(loaded.map((entry) => entry.id)).size !== loaded.length)
            throw new Error(tUi("ui.export.registry.duplicate"));
          this.currentEntries = Object.freeze([...loaded]);
          this.isLoaded = true;
          this.loadingPromise = null;
          for (const listener of this.listeners) listener();
        },
        (error) => {
          this.loadingPromise = null;
          throw error;
        },
      );
    }
    return this.loadingPromise;
  }

  get(id: string | undefined) {
    return this.currentEntries.find((entry) => entry.id === id);
  }
  available(id: string | undefined, context: ExporterContext) {
    return this.get(id)?.available(context) ?? false;
  }
  async execute(id: string, context: ExporterContext, value: unknown, ports: ExportExecutionPorts) {
    if (!this.isLoaded) await this.ensureLoaded();
    const entry = this.get(id);
    if (!entry?.available(context)) throw new Error(tUi("ui.export.unavailable"));
    const options = entry.normalizeOptions(value);
    if (options === null) throw new Error(tUi("ui.export.invalid.settings"));
    const captured = structuredClone(options);
    const result = await entry.execute(context, captured, ports);
    ports.rememberExport?.({ exporter: id, options: captured });
    return result;
  }
  firstAvailable(context: ExporterContext) {
    return this.currentEntries.find((entry) => entry.available(context));
  }
}
