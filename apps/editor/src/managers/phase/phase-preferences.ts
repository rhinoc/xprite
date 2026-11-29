import {
  isNormalMapRememberedFrameScope,
  NormalMapFrameScope,
  type NormalMapRememberedFrameScope,
} from "$/managers/normal-maps/normal-map-batch";
import {
  defaultPhaseOutputSettings,
  defaultPhaseSettings,
  normalizePhaseOutputSettings,
  normalizePhaseSettings,
  type PhaseOutputSettings,
  type PhaseSettings,
} from "$/managers/phase/phase-draft";
import type { PreferenceStoragePort } from "$/managers/ports/platform";

const STORAGE_KEY = "xse.phase.preferences.v1";

export class PhasePreferences {
  private settingsValue: PhaseSettings = defaultPhaseSettings();
  private outputValue: PhaseOutputSettings = defaultPhaseOutputSettings();
  private scope: NormalMapRememberedFrameScope = NormalMapFrameScope.Current;

  constructor(private readonly storage?: PreferenceStoragePort) {
    try {
      const saved = storage?.readJson(STORAGE_KEY);
      if (saved && typeof saved === "object") {
        this.settingsValue = normalizePhaseSettings(saved.settings);
        this.outputValue = normalizePhaseOutputSettings(saved.output);
        if (isNormalMapRememberedFrameScope(saved.frameScope)) this.scope = saved.frameScope;
      }
    } catch {
      /* Use defaults when preferences are unavailable. */
    }
  }

  get settings(): PhaseSettings {
    return { ...this.settingsValue, surface: {} };
  }

  get output(): PhaseOutputSettings {
    return { ...this.outputValue };
  }

  get frameScope(): NormalMapRememberedFrameScope {
    return this.scope;
  }

  private persist(): void {
    try {
      this.storage?.writeJson(STORAGE_KEY, {
        settings: this.settingsValue,
        output: this.outputValue,
        frameScope: this.scope,
      });
    } catch {
      /* Accepted settings remain available for this workspace. */
    }
  }

  accepted(settings: PhaseSettings, output: PhaseOutputSettings, scope?: string): void {
    this.settingsValue = normalizePhaseSettings(settings);
    this.outputValue = normalizePhaseOutputSettings(output);
    if (isNormalMapRememberedFrameScope(scope)) this.scope = scope;
    this.persist();
  }

  reset(): void {
    this.settingsValue = defaultPhaseSettings();
    this.outputValue = defaultPhaseOutputSettings();
    this.scope = NormalMapFrameScope.Current;
    this.persist();
  }
}
