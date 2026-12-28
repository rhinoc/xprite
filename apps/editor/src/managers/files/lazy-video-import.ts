import type { VideoImportManager } from "$/managers/files/video-import-manager";
import {
  IDLE_VIDEO_IMPORT_SNAPSHOT,
  type VideoImportSnapshot,
} from "$/managers/files/video-import-state";
import type { VideoImportPort } from "$/managers/ports/video-import";
import type { SessionProject, SessionSource } from "@xprite/editor-core/session";
import type { CellColorPicker } from "@xprite/pixelate";

/** Defers loading the video-import manager and pixelation engine until a video file is opened. */
export class LazyVideoImportManager {
  private instance: VideoImportManager | null = null;
  private loading: Promise<VideoImportManager> | null = null;
  private readonly listeners = new Set<() => void>();
  private unsubscribeInstance: (() => void) | null = null;

  constructor(
    private readonly port: VideoImportPort | undefined,
    private readonly readDefaultColorPicker?: () => CellColorPicker,
  ) {}

  get active(): VideoImportManager | null {
    return this.instance;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): VideoImportSnapshot =>
    this.instance ? this.instance.getSnapshot() : IDLE_VIDEO_IMPORT_SNAPSHOT;

  isVideoSource(source: string): boolean {
    return this.port?.isVideoSource(source) ?? false;
  }

  private ensureManager(): Promise<VideoImportManager> {
    if (this.instance) return Promise.resolve(this.instance);
    return (this.loading ??= import("$/managers/files/video-import-manager").then(
      ({ VideoImportManager: Manager }) => {
        const manager = new Manager(this.port, this.readDefaultColorPicker);
        this.instance = manager;
        this.unsubscribeInstance = manager.subscribe(() => {
          for (const listener of this.listeners) listener();
        });
        for (const listener of this.listeners) listener();
        return manager;
      },
      (error: unknown) => {
        this.loading = null;
        throw error;
      },
    ));
  }

  async request(
    source: SessionSource<string>,
    signal: AbortSignal,
  ): Promise<SessionProject | null> {
    const manager = await this.ensureManager();
    return manager.request(source, signal);
  }

  dispose(): void {
    this.unsubscribeInstance?.();
    this.unsubscribeInstance = null;
    this.listeners.clear();
  }
}
