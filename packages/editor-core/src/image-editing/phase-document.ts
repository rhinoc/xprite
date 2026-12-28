import { UINT8_MAX } from "$/base/numeric-constants";
import type { PixelBuffer, PixelMask } from "$/base/primitives";
import { convertPixelsToSrgb, workingColorProfile } from "$/color/icc-profile";
import { activateTimelineCel } from "$/document/document";
import { assertPixelBuffer } from "$/document/pixel-validation";
import type { EditorProject } from "$/document/project";
import type { EditorDocument } from "$/document/types";
import { AsepriteTagDirection, type AsepriteTag } from "$/import-export/aseprite/model";
import {
  createLayerUuid,
  effectiveLayerVisible,
  isBackgroundLayer,
  layerAncestors,
  layerEditable,
  layerSubtree,
  LAYER_EDITABLE,
  LAYER_REFERENCE,
  LAYER_VISIBLE,
  MAX_TIMELINE_FRAMES,
  MAX_TIMELINE_LAYERS,
  renderTimelineFrame,
  timelineTags,
  withTimelineTags,
  type SpriteTimeline,
  type TimelineLayer,
} from "$/timeline";
import type {
  LayerRole as LayerRoleType,
  PhaseMaskHint as PhaseMaskHintType,
  SceneLayerInput,
} from "@xprite/phase";

// Keep enum value maps local so core document helpers do not statically pull @xprite/phase.
const LayerRole = {
  Backdrop: "backdrop" as LayerRoleType.Backdrop,
  Ground: "ground" as LayerRoleType.Ground,
  Water: "water" as LayerRoleType.Water,
  Path: "path" as LayerRoleType.Path,
  WaterProp: "water-prop" as LayerRoleType.WaterProp,
  Prop: "prop" as LayerRoleType.Prop,
  Canopy: "canopy" as LayerRoleType.Canopy,
  Auto: "auto" as LayerRoleType.Auto,
} as const;
type LayerRole = LayerRoleType;

const PhaseMaskHint = {
  Exclude: 0 as PhaseMaskHintType.Exclude,
  Auto: 1 as PhaseMaskHintType.Auto,
  Catch: 2 as PhaseMaskHintType.Catch,
} as const;

const PHASE_LAYER_ID_PREFIX = "phase-layer-";
const PHASE_GROUP_ID_PREFIX = "phase-group-";
const PHASE_MAP_LAYER_ID_PREFIX = "phase-map-";
const UUID_HEX_RADIX = 16;
const UUID_HEX_BYTE_WIDTH = 2;
const DEFAULT_TAG_COLOR: [number, number, number, number] = [96, 165, 250, UINT8_MAX];
const PHASE_USER_DATA_ROLE_PATTERN =
  /@phase\s*:\s*(backdrop|ground|water-prop|water|path|prop|canopy|auto)\b/i;

const WATER_PROP_NAME_PATTERN =
  /(?:water[-_\s]?prop|buoy|lily|lotus|reef|dock[-_\s]?post|pillar|水景|水中|礁石|睡莲|浮木|桥墩)/i;
const WATER_NAME_PATTERN =
  /(?:water|river|lake|pond|sea|ocean|stream|pool|canal|shore|水|河|湖|池|海|溪)/i;
const PATH_NAME_PATTERN =
  /(?:path|road|bridge|street|trail|walkway|pier|dock|cobble|pavement|路|道|桥|栈道|码头)/i;
const CANOPY_NAME_PATTERN =
  /(?:canopy|foliage|leaves|leaf|crown|treetop|bough|tree[-_\s]?top|树冠|树叶|枝叶|冠层)/i;
const BACKDROP_NAME_PATTERN =
  /(?:^bg$|backdrop|background|sky|horizon|far[-_\s]?bg|天空|远景|背景)/i;
const GROUND_NAME_PATTERN =
  /(?:ground|terrain|floor|grass|meadow|earth|soil|sand|field|turf|land|地面|地形|草地|地板|泥土|草坪)/i;

export enum PhaseDocumentErrorCode {
  SourceMissing = "source-missing",
  OutputLocked = "output-locked",
  LayerLimit = "layer-limit",
  FrameLimit = "frame-limit",
}

export class PhaseDocumentError extends Error {
  constructor(
    readonly code: PhaseDocumentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PhaseDocumentError";
  }
}

export enum PhaseSourceMode {
  Layered = "layered",
  Merged = "merged",
  Layer = "layer",
}

export enum PhaseSelectionMaskMode {
  Inside = "inside",
  Catch = "catch",
  Ignore = "ignore",
}

export interface PhaseLayerRoleAssignment {
  included: boolean;
  role: LayerRole;
  grounded: boolean;
}

export interface ExtractPhaseSceneOptions {
  mode: PhaseSourceMode;
  layerId?: string | null;
  excludedIds?: readonly string[];
  layerOverrides?: Readonly<Record<string, Partial<PhaseLayerRoleAssignment>>>;
  selectionMode?: PhaseSelectionMaskMode;
}

export interface ExtractedPhaseScene {
  layers: SceneLayerInput[];
  original: PixelBuffer;
}

export interface PhaseFrameOutput {
  frame: number;
  pixels: PixelBuffer | null;
}

export interface PhaseAnimationFrame {
  pixels: PixelBuffer;
  duration: number;
}

export interface PhaseMapLayerEntry {
  name: string;
  pixels: PixelBuffer;
}

function createPhaseUuid(prefix: string): string {
  return `${prefix}${Array.from(createLayerUuid(), (value) =>
    value.toString(UUID_HEX_RADIX).padStart(UUID_HEX_BYTE_WIDTH, "0"),
  ).join("")}`;
}

/** Data and RGB phase layers can share a document only when its color mode preserves RGB bytes. */
export function canStorePhaseLayer(document: EditorDocument): boolean {
  const profile = workingColorProfile(document.timeline);
  return (
    (document.timeline?.colorDepth ?? 32) === 32 &&
    (!profile ||
      profile.type === "none" ||
      (profile.type === "srgb" && profile.gamma === undefined))
  );
}

/** Infer a sensible 2.5D semantic role from optional `@phase:<role>` userData or layer name. */
export function inferLayerPhaseRole(
  layer: TimelineLayer,
  index: number,
  totalLayers: number,
): LayerRole {
  const userDataMatch = layer.userData?.text?.match(PHASE_USER_DATA_ROLE_PATTERN);
  if (userDataMatch) {
    const token = userDataMatch[1].toLowerCase() as LayerRole;
    if (Object.values(LayerRole).includes(token)) return token;
  }
  if (totalLayers <= 1) return LayerRole.Auto;
  const name = layer.name;
  if (WATER_PROP_NAME_PATTERN.test(name)) return LayerRole.WaterProp;
  if (WATER_NAME_PATTERN.test(name)) return LayerRole.Water;
  if (PATH_NAME_PATTERN.test(name)) return LayerRole.Path;
  if (CANOPY_NAME_PATTERN.test(name)) return LayerRole.Canopy;
  if (BACKDROP_NAME_PATTERN.test(name)) return LayerRole.Backdrop;
  if (GROUND_NAME_PATTERN.test(name)) return LayerRole.Ground;
  if (isBackgroundLayer(layer) || index === 0) return LayerRole.Ground;
  return LayerRole.Prop;
}

/** Convert an active editor PixelMask selection into a per-pixel `@xprite/phase` PhaseMaskHint array. */
export function buildPhaseMaskFromSelection(
  width: number,
  height: number,
  selection: PixelMask | null,
  mode: PhaseSelectionMaskMode,
): Uint8Array | undefined {
  if (!selection || mode === PhaseSelectionMaskMode.Ignore) return undefined;
  const count = width * height;
  const mask = new Uint8Array(count);
  if (mode === PhaseSelectionMaskMode.Catch) {
    mask.fill(PhaseMaskHint.Auto);
  }
  const value = mode === PhaseSelectionMaskMode.Catch ? PhaseMaskHint.Catch : PhaseMaskHint.Auto;
  for (let sy = 0; sy < selection.height; sy++) {
    const dy = selection.y + sy;
    if (dy < 0 || dy >= height) continue;
    const srcRow = sy * selection.width;
    const dstRow = dy * width;
    for (let sx = 0; sx < selection.width; sx++) {
      const dx = selection.x + sx;
      if (dx < 0 || dx >= width) continue;
      if (selection.data[srcRow + sx]) mask[dstRow + dx] = value;
    }
  }
  return mask;
}

/** Return visible leaf layers eligible for multi-layer 2.5D phase composition, bottom-to-top. */
export function listPhaseSourceLayers(
  document: EditorDocument,
  excludedIds: readonly string[] = [],
): TimelineLayer[] {
  const timeline = document.timeline;
  if (!timeline) return [];
  const excluded = new Set(excludedIds);
  const result: TimelineLayer[] = [];
  for (let index = 0; index < timeline.layers.length; index++) {
    const layer = timeline.layers[index];
    if (layer.kind === "group") continue;
    if (layer.flags & LAYER_REFERENCE) continue;
    if (excluded.has(layer.id)) continue;
    const ancestors = layerAncestors(timeline, index);
    if (ancestors.some((ancestor) => excluded.has(ancestor.id))) continue;
    if (!effectiveLayerVisible(timeline, index)) continue;
    result.push(layer);
  }
  return result;
}

function renderIsolatedLayer(
  document: EditorDocument,
  frame: number,
  layerIndex: number,
  excluded: ReadonlySet<string>,
): PixelBuffer {
  const timeline = document.timeline!;
  const selected = new Set([
    ...layerSubtree(timeline, layerIndex),
    ...layerAncestors(timeline, layerIndex).map((layer) => timeline.layers.indexOf(layer)),
  ]);
  const ancestors = new Set(layerAncestors(timeline, layerIndex).map((layer) => layer.id));
  const rendered = renderTimelineFrame(
    {
      ...timeline,
      layers: timeline.layers.map((layer, at) => ({
        ...layer,
        visible:
          !excluded.has(layer.id) &&
          !(layer.flags & LAYER_REFERENCE) &&
          selected.has(at) &&
          (at === layerIndex || ancestors.has(layer.id) || layer.visible),
      })),
    },
    document.width,
    document.height,
    frame,
    undefined,
    false,
  );
  return convertPixelsToSrgb(rendered, workingColorProfile(timeline));
}

function renderComposite(
  document: EditorDocument,
  frame: number,
  includedIds: ReadonlySet<string> | null,
  excluded: ReadonlySet<string>,
): PixelBuffer {
  const timeline = document.timeline!;
  const visibleGroupIds = new Set<string>();
  if (includedIds) {
    for (let index = 0; index < timeline.layers.length; index++) {
      const layer = timeline.layers[index];
      if (includedIds.has(layer.id)) {
        for (const ancestor of layerAncestors(timeline, index)) visibleGroupIds.add(ancestor.id);
      }
    }
  }
  const rendered = renderTimelineFrame(
    {
      ...timeline,
      layers: timeline.layers.map((layer) => ({
        ...layer,
        visible:
          !excluded.has(layer.id) &&
          !(layer.flags & LAYER_REFERENCE) &&
          (includedIds
            ? layer.kind === "group"
              ? visibleGroupIds.has(layer.id) && layer.visible
              : includedIds.has(layer.id)
            : layer.visible),
      })),
    },
    document.width,
    document.height,
    frame,
    undefined,
    false,
  );
  return convertPixelsToSrgb(rendered, workingColorProfile(timeline));
}

/** Extract single-layer, merged, or multi-layer 2.5D scene inputs plus the matching original composite. */
export function extractPhaseSceneInputs(
  document: EditorDocument,
  frame: number,
  options: ExtractPhaseSceneOptions,
): ExtractedPhaseScene {
  const timeline = document.timeline;
  if (!timeline) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.SourceMissing,
      "A sprite timeline is required",
    );
  }
  const excluded = new Set(options.excludedIds ?? []);
  const phaseMask = buildPhaseMaskFromSelection(
    document.width,
    document.height,
    document.selection,
    options.selectionMode ?? PhaseSelectionMaskMode.Inside,
  );

  if (options.mode === PhaseSourceMode.Layer) {
    const layerIndex = options.layerId
      ? timeline.layers.findIndex((layer) => layer.id === options.layerId)
      : -1;
    if (layerIndex < 0) {
      throw new PhaseDocumentError(
        PhaseDocumentErrorCode.SourceMissing,
        "The source layer no longer exists",
      );
    }
    const target = timeline.layers[layerIndex];
    const pixels = renderIsolatedLayer(document, frame, layerIndex, excluded);
    return {
      original: pixels,
      layers: [
        {
          id: target.id,
          name: target.name,
          role: LayerRole.Auto,
          zIndex: 0,
          visible: true,
          phaseMask,
          pixels,
        },
      ],
    };
  }

  if (options.mode === PhaseSourceMode.Merged) {
    const pixels = renderComposite(document, frame, null, excluded);
    return {
      original: pixels,
      layers: [
        {
          id: "visible",
          name: document.name,
          role: LayerRole.Auto,
          zIndex: 0,
          visible: true,
          phaseMask,
          pixels,
        },
      ],
    };
  }

  const candidates = listPhaseSourceLayers(document, options.excludedIds);
  if (!candidates.length) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.SourceMissing,
      "No visible layers are available",
    );
  }
  const includedLayers = candidates.filter(
    (layer) => options.layerOverrides?.[layer.id]?.included !== false,
  );
  if (!includedLayers.length) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.SourceMissing,
      "Select at least one visible layer",
    );
  }
  const includedIds = new Set(includedLayers.map((layer) => layer.id));
  const original = renderComposite(document, frame, includedIds, excluded);
  const total = includedLayers.length;
  const layers: SceneLayerInput[] = includedLayers.map((layer, stackIndex) => {
    const layerIndex = timeline.layers.findIndex((candidate) => candidate.id === layer.id);
    const override = options.layerOverrides?.[layer.id];
    const role = override?.role ?? inferLayerPhaseRole(layer, stackIndex, total);
    const grounded =
      role === LayerRole.Prop || role === LayerRole.Auto ? (override?.grounded ?? true) : undefined;
    return {
      id: layer.id,
      name: layer.name,
      role,
      zIndex: stackIndex,
      visible: true,
      grounded,
      phaseMask,
      pixels: renderIsolatedLayer(document, frame, layerIndex, excluded),
    };
  });
  return { layers, original };
}

/** Write 1..N phase frames into a new or existing image layer inside the caller's single history transaction. */
export function writePhaseLayer(
  document: EditorDocument,
  outputs: readonly PhaseFrameOutput[],
  name: string,
  layerId?: string,
): string {
  const timeline = document.timeline;
  if (!timeline || !canStorePhaseLayer(document))
    throw new Error("Phase layers require RGB with a standard sRGB profile");
  if (!outputs.length) throw new Error("No phase frames were generated");
  for (const { frame, pixels } of outputs) {
    if (!timeline.frames[frame])
      throw new RangeError("Phase frame dimensions do not match the sprite");
    if (pixels !== null) {
      assertPixelBuffer(pixels);
      if (pixels.width !== document.width || pixels.height !== document.height)
        throw new RangeError("Phase frame dimensions do not match the sprite");
    }
  }
  let index = layerId ? timeline.layers.findIndex((layer) => layer.id === layerId) : -1;
  if (index >= 0 && (timeline.layers[index].kind !== "image" || !layerEditable(timeline, index))) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.OutputLocked,
      "The phase output layer is locked or unavailable",
    );
  }
  const layers = [...timeline.layers];
  let frames = [...timeline.frames];
  if (index < 0) {
    if (layers.length >= MAX_TIMELINE_LAYERS) {
      throw new PhaseDocumentError(
        PhaseDocumentErrorCode.LayerLimit,
        "The sprite has reached its layer limit",
      );
    }
    const identifier = createPhaseUuid(PHASE_LAYER_ID_PREFIX);
    index = layers.length;
    layers.push({
      id: identifier,
      name,
      kind: "image",
      parentId: null,
      blendMode: 0,
      opacity: UINT8_MAX,
      visible: true,
      locked: false,
      flags: LAYER_VISIBLE | LAYER_EDITABLE,
    });
    frames = frames.map((frame) => ({ ...frame, cels: [...frame.cels, null] }));
  } else {
    layers[index] = { ...layers[index], name };
  }
  const byFrame = new Map(outputs.map((output) => [output.frame, output.pixels]));
  frames = frames.map((frame, at) => {
    if (!byFrame.has(at)) return frame;
    const pixels = byFrame.get(at) ?? null;
    const cels = [...frame.cels];
    cels[index] = pixels
      ? {
          pixels: { ...pixels, data: pixels.data.slice() },
          x: 0,
          y: 0,
          opacity: UINT8_MAX,
          zIndex: 0,
        }
      : null;
    return { ...frame, cels };
  });
  document.timeline = { ...timeline, layers, frames, activeLayer: index, range: undefined };
  activateTimelineCel(document, timeline.activeFrame, index);
  return layers[index].id;
}

/** Append generated transition or looping animation frames onto a new layer and optional frame tag. */
export function writePhaseAnimationToDocument(
  document: EditorDocument,
  animationFrames: readonly PhaseAnimationFrame[],
  layerName: string,
  tagName?: string,
): string {
  const timeline = document.timeline;
  if (!timeline || !canStorePhaseLayer(document))
    throw new Error("Phase layers require RGB with a standard sRGB profile");
  if (!animationFrames.length) throw new Error("No phase animation frames were generated");
  if (timeline.layers.length >= MAX_TIMELINE_LAYERS) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.LayerLimit,
      "The sprite has reached its layer limit",
    );
  }
  const startFrame = timeline.frames.length;
  if (startFrame + animationFrames.length > MAX_TIMELINE_FRAMES) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.FrameLimit,
      "The sprite has reached its frame limit",
    );
  }
  for (const item of animationFrames) {
    assertPixelBuffer(item.pixels);
    if (item.pixels.width !== document.width || item.pixels.height !== document.height)
      throw new RangeError("Phase frame dimensions do not match the sprite");
  }
  const identifier = createPhaseUuid(PHASE_LAYER_ID_PREFIX);
  const layerIndex = timeline.layers.length;
  const layers: TimelineLayer[] = [
    ...timeline.layers,
    {
      id: identifier,
      name: layerName,
      kind: "image",
      parentId: null,
      blendMode: 0,
      opacity: UINT8_MAX,
      visible: true,
      locked: false,
      flags: LAYER_VISIBLE | LAYER_EDITABLE,
    },
  ];
  const existingFrames = timeline.frames.map((frame) => ({
    ...frame,
    cels: [...frame.cels, null],
  }));
  const appendedFrames = animationFrames.map((item) => ({
    duration: item.duration,
    cels: layers.map((_, at) =>
      at === layerIndex
        ? {
            pixels: { ...item.pixels, data: item.pixels.data.slice() },
            x: 0,
            y: 0,
            opacity: UINT8_MAX,
            zIndex: 0,
          }
        : null,
    ),
  }));
  let nextTimeline: SpriteTimeline = {
    ...timeline,
    layers,
    frames: [...existingFrames, ...appendedFrames],
    activeLayer: layerIndex,
    activeFrame: startFrame,
    range: undefined,
  };
  if (tagName) {
    const tag: AsepriteTag = {
      name: tagName,
      from: startFrame,
      to: startFrame + animationFrames.length - 1,
      direction: AsepriteTagDirection.Forward,
      repeat: 0,
      color: [...DEFAULT_TAG_COLOR],
    };
    nextTimeline = withTimelineTags(nextTimeline, [...timelineTags(nextTimeline), tag]);
  }
  document.timeline = nextTimeline;
  activateTimelineCel(document, startFrame, layerIndex);
  return identifier;
}

/** Write game-engine PhaseMap (and optional NormalMap) textures as a layer group on the active frame. */
export function writePhaseMapGroup(
  document: EditorDocument,
  entries: readonly PhaseMapLayerEntry[],
  groupName: string,
  frame: number,
): string {
  const timeline = document.timeline;
  if (!timeline || !canStorePhaseLayer(document))
    throw new Error("Phase layers require RGB with a standard sRGB profile");
  if (!entries.length) throw new Error("No phase maps were generated");
  if (!timeline.frames[frame])
    throw new RangeError("Phase frame dimensions do not match the sprite");
  const needed = entries.length + (entries.length > 1 ? 1 : 0);
  if (timeline.layers.length + needed > MAX_TIMELINE_LAYERS) {
    throw new PhaseDocumentError(
      PhaseDocumentErrorCode.LayerLimit,
      "The sprite has reached its layer limit",
    );
  }
  for (const entry of entries) {
    assertPixelBuffer(entry.pixels);
    if (entry.pixels.width !== document.width || entry.pixels.height !== document.height)
      throw new RangeError("Phase map dimensions do not match the sprite");
  }
  const layers = [...timeline.layers];
  const groupId = entries.length > 1 ? createPhaseUuid(PHASE_GROUP_ID_PREFIX) : null;
  if (groupId) {
    layers.push({
      id: groupId,
      name: groupName,
      kind: "group",
      parentId: null,
      blendMode: 0,
      opacity: UINT8_MAX,
      visible: true,
      locked: false,
      flags: LAYER_VISIBLE | LAYER_EDITABLE,
    });
  }
  const addedIndices: number[] = [];
  for (const entry of entries) {
    const layerId = createPhaseUuid(PHASE_MAP_LAYER_ID_PREFIX);
    addedIndices.push(layers.length);
    layers.push({
      id: layerId,
      name: entry.name,
      kind: "image",
      parentId: groupId,
      blendMode: 0,
      opacity: UINT8_MAX,
      visible: true,
      locked: false,
      flags: LAYER_VISIBLE | LAYER_EDITABLE,
    });
  }
  const frames = timeline.frames.map((currentFrame, at) => {
    const cels = [...currentFrame.cels];
    if (groupId) cels.push(null);
    for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
      cels.push(
        at === frame
          ? {
              pixels: {
                ...entries[entryIndex].pixels,
                data: entries[entryIndex].pixels.data.slice(),
              },
              x: 0,
              y: 0,
              opacity: UINT8_MAX,
              zIndex: 0,
            }
          : null,
      );
    }
    return { ...currentFrame, cels };
  });
  const activeLayer = addedIndices[addedIndices.length - 1] ?? timeline.activeLayer;
  document.timeline = { ...timeline, layers, frames, activeLayer, range: undefined };
  activateTimelineCel(document, timeline.activeFrame, activeLayer);
  return groupId ?? layers[activeLayer].id;
}

/** Build a standalone sRGB EditorProject from generated phase animation or static frames. */
export function createPhaseProject(
  frames: readonly PhaseAnimationFrame[],
  layerName: string,
  tagName?: string,
): EditorProject {
  if (!frames.length) throw new Error("No phase frames were generated");
  const first = frames[0].pixels;
  assertPixelBuffer(first);
  for (const item of frames) {
    assertPixelBuffer(item.pixels);
    if (item.pixels.width !== first.width || item.pixels.height !== first.height)
      throw new RangeError("Phase frame dimensions do not match the sprite");
  }
  const tags: AsepriteTag[] | undefined =
    tagName && frames.length > 1
      ? [
          {
            name: tagName,
            from: 0,
            to: frames.length - 1,
            direction: AsepriteTagDirection.Forward,
            repeat: 0,
            color: [...DEFAULT_TAG_COLOR],
          },
        ]
      : undefined;
  return {
    image: { ...first, data: first.data.slice() },
    timeline: {
      colorDepth: 32,
      colorProfile: { type: "srgb" },
      activeLayer: 0,
      activeFrame: 0,
      ...(tags ? { tags } : {}),
      layers: [
        {
          id: "layer-1",
          name: layerName,
          kind: "image",
          visible: true,
          locked: false,
          opacity: UINT8_MAX,
          flags: LAYER_VISIBLE | LAYER_EDITABLE,
        },
      ],
      frames: frames.map((item) => ({
        duration: item.duration,
        cels: [
          {
            pixels: { ...item.pixels, data: item.pixels.data.slice() },
            x: 0,
            y: 0,
            opacity: UINT8_MAX,
            zIndex: 0,
          },
        ],
      })),
    },
  };
}

/** Build a standalone sRGB EditorProject containing baked game-engine PhaseMap layers. */
export function createPhaseMapProject(
  entries: readonly PhaseMapLayerEntry[],
  duration = 100,
): EditorProject {
  if (!entries.length) throw new Error("No phase maps were generated");
  const first = entries[0].pixels;
  assertPixelBuffer(first);
  for (const entry of entries) {
    assertPixelBuffer(entry.pixels);
    if (entry.pixels.width !== first.width || entry.pixels.height !== first.height)
      throw new RangeError("Phase map dimensions do not match the sprite");
  }
  return {
    image: { ...first, data: first.data.slice() },
    timeline: {
      colorDepth: 32,
      colorProfile: { type: "srgb" },
      activeLayer: entries.length - 1,
      activeFrame: 0,
      layers: entries.map((entry, index) => ({
        id: `layer-${index + 1}`,
        name: entry.name,
        kind: "image",
        visible: true,
        locked: false,
        opacity: UINT8_MAX,
        flags: LAYER_VISIBLE | LAYER_EDITABLE,
      })),
      frames: [
        {
          duration,
          cels: entries.map((entry) => ({
            pixels: { ...entry.pixels, data: entry.pixels.data.slice() },
            x: 0,
            y: 0,
            opacity: UINT8_MAX,
            zIndex: 0,
          })),
        },
      ],
    },
  };
}
