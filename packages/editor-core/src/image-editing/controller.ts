import type { Rect, Rgba } from "$/base/primitives";
import { PixelResizeMethod } from "$/base/primitives";
import {
  convertDocumentColorMode,
  type ColorModeConversionOptions,
  type SpriteColorDepth,
} from "$/color/conversion";
import type { EditorDocument } from "$/document/types";
import {
  applyDocumentEffect,
  canOpenEffect,
  EffectTarget,
  previewDocumentEffect,
  type EffectSpec,
} from "$/image-editing/effects";
import {
  writeNormalMapLayer,
  type NormalMapFrameOutput,
} from "$/image-editing/normal-map-document";
import {
  writePhaseAnimationToDocument,
  writePhaseLayer,
  writePhaseMapGroup,
  type PhaseAnimationFrame,
  type PhaseFrameOutput,
  type PhaseMapLayerEntry,
} from "$/image-editing/phase-document";
import {
  resizeDocumentCanvas,
  resizeDocumentSprite,
  rotateDocumentCanvas,
  trimDocumentCanvas,
  type SpriteResizeMethod,
} from "$/image-editing/size";
import {
  canFlipSelectedCels,
  flipDocumentCanvas,
  flipSelectedCels,
  type FlipOrientation,
} from "$/image-editing/transform";
import type { TilesetMode } from "$/tilemap/types";

// Keep the default layer label local so core editing does not statically pull @xprite/lighter.
const DEFAULT_LIGHT_MASK_LAYER_NAME = "Light Mask";

export interface ImageEditingSettings {
  background: Rgba;
  backgroundIndex?: number | null;
  tilesetMode?: TilesetMode;
}

export interface ImageEditingControllerPort {
  getDocument(): EditorDocument | null;
  getSettings(): ImageEditingSettings;
  prepareEffect(): boolean;
  commitDocumentEdit(label: string, change: (document: EditorDocument) => void): void;
  publish(pixelsChanged?: boolean): void;
}

/** Document-wide raster edits and effect preview state. */
export class ImageEditingController {
  private effectPreview: EditorDocument | null = null;

  constructor(private readonly port: ImageEditingControllerPort) {}

  getEffectPreview(): EditorDocument | null {
    return this.effectPreview;
  }

  clearPreview(): void {
    this.effectPreview = null;
  }

  beginEffect(): boolean {
    return this.port.prepareEffect() && canOpenEffect(this.port.getDocument());
  }

  beginNormalMap(): boolean {
    return !!this.port.getDocument() && this.port.prepareEffect();
  }

  beginPhase(): boolean {
    return !!this.port.getDocument() && this.port.prepareEffect();
  }

  applyPhaseLayer(
    outputs: readonly PhaseFrameOutput[],
    name: string,
    layerId?: string,
  ): string | null {
    if (!this.port.getDocument() || !this.port.prepareEffect()) return null;
    let result: string | null = null;
    this.port.commitDocumentEdit("Environment Phase", (document) => {
      result = writePhaseLayer(document, outputs, name, layerId);
    });
    return result;
  }

  applyPhaseAnimation(
    frames: readonly PhaseAnimationFrame[],
    layerName: string,
    tagName?: string,
  ): string | null {
    if (!this.port.getDocument() || !this.port.prepareEffect()) return null;
    let result: string | null = null;
    this.port.commitDocumentEdit("Environment Phase Animation", (document) => {
      result = writePhaseAnimationToDocument(document, frames, layerName, tagName);
    });
    return result;
  }

  applyPhaseMapGroup(
    entries: readonly PhaseMapLayerEntry[],
    groupName: string,
    frame: number,
  ): string | null {
    if (!this.port.getDocument() || !this.port.prepareEffect()) return null;
    let result: string | null = null;
    this.port.commitDocumentEdit("Generate Phase Maps", (document) => {
      result = writePhaseMapGroup(document, entries, groupName, frame);
    });
    return result;
  }

  applyNormalMap(
    outputs: readonly NormalMapFrameOutput[],
    name?: string,
    layerId?: string,
  ): string | null {
    return this.applyLightingMap("Generate Normal Map", outputs, name, layerId);
  }

  applyLightMask(
    outputs: readonly NormalMapFrameOutput[],
    name = DEFAULT_LIGHT_MASK_LAYER_NAME,
    layerId?: string,
  ): string | null {
    return this.applyLightingMap("Generate Light Mask", outputs, name, layerId);
  }

  private applyLightingMap(
    label: string,
    outputs: readonly NormalMapFrameOutput[],
    name?: string,
    layerId?: string,
  ): string | null {
    if (!this.port.getDocument() || !this.port.prepareEffect()) return null;
    let result: string | null = null;
    this.port.commitDocumentEdit(label, (document) => {
      result = writeNormalMapLayer(document, outputs, name, layerId);
    });
    return result;
  }

  applyEffect(spec: EffectSpec, target = EffectTarget.Selected): void {
    const document = this.port.getDocument();
    if (!canOpenEffect(document)) return;
    this.effectPreview = null;
    const { tilesetMode } = this.port.getSettings();
    this.port.commitDocumentEdit(
      spec.kind.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
      (current) => {
        const next = applyDocumentEffect(current, spec, target, false, tilesetMode);
        if (next !== current) Object.assign(current, next);
      },
    );
  }

  previewEffect(spec: EffectSpec | null, target = EffectTarget.Selected): void {
    const document = this.port.getDocument();
    const { tilesetMode } = this.port.getSettings();
    this.effectPreview =
      spec && document && canOpenEffect(document)
        ? previewDocumentEffect(document, spec, tilesetMode, target)
        : null;
    this.port.publish(true);
  }

  resizeSprite(
    width: number,
    height: number,
    method: SpriteResizeMethod = PixelResizeMethod.Nearest,
  ): void {
    this.port.commitDocumentEdit("Sprite Size", (document) =>
      resizeDocumentSprite(document, width, height, method),
    );
  }

  resizeCanvas(bounds: Rect, trimOutside = false): void {
    const { background, backgroundIndex } = this.port.getSettings();
    this.port.commitDocumentEdit("Canvas Size", (document) =>
      resizeDocumentCanvas(document, bounds, trimOutside, background, backgroundIndex ?? undefined),
    );
  }

  cropSprite(): void {
    const selection = this.port.getDocument()?.selection;
    if (selection)
      this.resizeCanvas(
        { x: selection.x, y: selection.y, width: selection.width, height: selection.height },
        false,
      );
  }

  trimSprite(): void {
    this.port.commitDocumentEdit("Trim Sprite", (document) => trimDocumentCanvas(document));
  }

  rotateCanvas(angle: 90 | -90 | 180): void {
    this.port.commitDocumentEdit("Rotate Canvas", (document) =>
      rotateDocumentCanvas(document, angle),
    );
  }

  flipCanvas(orientation: FlipOrientation): void {
    this.port.commitDocumentEdit("Flip Canvas", (document) =>
      flipDocumentCanvas(document, orientation),
    );
  }

  /** Flip(target=mask) with no selection mirrors the selected cels' whole images. */
  flipCels(orientation: FlipOrientation): boolean {
    if (!canFlipSelectedCels(this.port.getDocument())) return false;
    this.port.commitDocumentEdit("Flip", (document) => {
      flipSelectedCels(document, orientation);
    });
    return true;
  }

  convertColorMode(depth: SpriteColorDepth, options: ColorModeConversionOptions = {}): void {
    this.port.commitDocumentEdit("Color Mode", (document) =>
      convertDocumentColorMode(document, depth, options),
    );
  }
}
