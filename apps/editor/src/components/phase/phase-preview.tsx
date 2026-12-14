import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { EditorPanSurface } from "$/components/canvas/pan-surface";
import {
  clampSplit,
  originalClipRight,
  resultClipLeft,
  splitFromKey,
  splitFromPointer,
  SPLIT_MAX,
  SPLIT_MIN,
  SPLIT_START,
} from "$/components/dialogs/pixelation-dialog/compare-split";
import { tUi } from "$/i18n";
import { CanvasPinchZoomController } from "$/managers/canvas/canvas-manager";
import { clampCanvasPan, documentToScreen, stepZoom } from "$/managers/canvas/canvas-presentation";
import {
  fitImagePreview,
  IMAGE_PREVIEW_FIT_ZOOM,
  IMAGE_PREVIEW_ZOOMS,
  limitImagePreviewZoom,
  zoomImagePreviewAt,
  type ImagePreviewView,
} from "$/managers/canvas/image-preview-view";
import { EditorWheelAction, wheelZoomSteps } from "$/managers/input/use-wheel-input";
import { PhasePreviewView, type PhaseManager } from "$/managers/phase/phase-manager";
import { usePhasePreviewSurface } from "$/managers/phase/use-phase-preview-surface";
import { useTouchInputPreferences } from "$/managers/preferences/use-touch-input-preferences";
import { CanvasSurface, Combobox, ProgressBar, ScrollbarStyle, ScrollbarThumb } from "@xprite/ui";
import { clientPoint, clientRect, useElementSize } from "@xprite/ui/utils";

import styles from "$/components/phase/phase.module.css";

const ZOOM_WIDTH = 72;
const PERCENT = 100;
const PAN_BUTTONS = [0, 1];
const NATIVE_PAN_CURSOR = { hand: "grab", dragging: "grabbing" } as const;

export function PhasePreview({ manager }: { manager: PhaseManager }) {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const size = useElementSize(root);
  const touch = useTouchInputPreferences();
  const [glCanvas, setGlCanvas] = useState<HTMLCanvasElement | null>(null);
  const [split, setSplit] = useState(SPLIT_START);
  const [hot, setHot] = useState(false);
  const draggingSplit = useRef<number | null>(null);
  const pinch = useRef<CanvasPinchZoomController | null>(null);

  const referencePixels = manager.originalPixels ?? manager.resultPixels;
  const viewport = { width: size.width, height: size.height };
  const documentSize = {
    width: referencePixels?.width ?? 1,
    height: referencePixels?.height ?? 1,
  };
  const [view, setView] = useState<ImagePreviewView>(() => fitImagePreview(viewport, documentSize));
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    setView(fitImagePreview(viewport, documentSize));
  }, [size.width, size.height, documentSize.width, documentSize.height]);

  const showLiveResult =
    manager.view === PhasePreviewView.Result || manager.view === PhasePreviewView.Compare;
  const comparing = manager.view === PhasePreviewView.Compare;

  const surface = usePhasePreviewSurface({
    canvas: glCanvas,
    gpuScene: manager.gpuScene,
    original: manager.originalPixels,
    evaluateOptions: manager.evaluateOptions,
    playing: manager.playing && manager.supportsParticles && showLiveResult,
    loopDuration: manager.loopDuration,
    active: manager.open && showLiveResult,
    onCpuEvaluate: manager.evaluateOnCpu,
  });

  useEffect(() => {
    manager.registerTimeGetter(surface.getCurrentTime);
  }, [manager.registerTimeGetter, surface.getCurrentTime]);

  const origin = documentToScreen({ x: 0, y: 0 }, viewport, documentSize, view);
  const layerRect = {
    left: origin.x,
    top: origin.y,
    width: documentSize.width * view.zoom,
    height: documentSize.height * view.zoom,
  };

  const zoomValue = view.fit ? IMAGE_PREVIEW_FIT_ZOOM : view.zoom;
  const zoomChoices = [IMAGE_PREVIEW_FIT_ZOOM, ...IMAGE_PREVIEW_ZOOMS];
  if (!zoomChoices.includes(zoomValue)) zoomChoices.push(zoomValue);
  const maxZoom = limitImagePreviewZoom(Number.POSITIVE_INFINITY, documentSize);

  const moveSplit = (event: ReactPointerEvent) => {
    const rect = clientRect(box.current);
    const next = rect ? splitFromPointer(clientPoint(event).x, rect) : null;
    if (next !== null) setSplit(next);
  };

  const onSplitKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = splitFromKey(split, event.key, event.shiftKey);
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    setSplit(next);
  };

  const useWebGLCanvas = showLiveResult && !surface.fallback && !!manager.gpuScene;
  const resultClip = comparing
    ? `inset(0 0 0 ${resultClipLeft(split, size.width, layerRect)}px)`
    : undefined;
  const originalClip = comparing
    ? `inset(0 ${originalClipRight(split, size.width, layerRect)}px 0 0)`
    : undefined;

  return (
    <div ref={root} className={styles.imagePanel}>
      <EditorPanSurface
        className={styles.imageViewport}
        enabled
        preserveChildFocus
        handTool
        touchPan
        panButtons={PAN_BUTTONS}
        cursor={NATIVE_PAN_CURSOR}
        pan={view.pan}
        onPan={(pan) =>
          setView((current) => ({
            ...current,
            fit: false,
            pan: clampCanvasPan(pan, viewport, documentSize, current.zoom),
          }))
        }
        onDoubleClick={() => setView(fitImagePreview(viewport, documentSize))}
        onWheelAction={(decision, delta, anchor) => {
          if (decision.action === EditorWheelAction.Zoom) {
            const steps = wheelZoomSteps(decision, delta);
            if (steps) {
              setView((current) =>
                zoomImagePreviewAt(
                  current,
                  stepZoom(current.zoom, steps),
                  anchor,
                  viewport,
                  documentSize,
                ),
              );
            }
          } else if (
            decision.action === EditorWheelAction.Horizontal ||
            decision.action === EditorWheelAction.Vertical
          ) {
            setView((current) => ({
              ...current,
              fit: false,
              pan: clampCanvasPan(
                { x: current.pan.x - delta.x, y: current.pan.y - delta.y },
                viewport,
                documentSize,
                current.zoom,
              ),
            }));
          }
        }}
        onPinchStart={(gesture) => {
          pinch.current = new CanvasPinchZoomController({
            center: gesture.center,
            screenCenter: gesture.center,
            distance: gesture.distance,
            viewport,
            document: documentSize,
            view: { zoom: viewRef.current.zoom, pan: viewRef.current.pan, tiledMode: undefined },
            mode: touch.pinchZoomMode,
          });
        }}
        onPinch={(gesture) => {
          const next = pinch.current?.update(gesture.center, gesture.distance, viewport);
          if (next) {
            setView({
              zoom: next.zoom,
              pan: clampCanvasPan(next.pan, viewport, documentSize, next.zoom),
              fit: false,
            });
          }
        }}
        onPinchEnd={() => {
          const finished = pinch.current?.finish(viewport, {
            zoom: viewRef.current.zoom,
            pan: viewRef.current.pan,
            tiledMode: undefined,
          });
          pinch.current = null;
          if (finished) {
            const next = {
              zoom: finished.zoom,
              pan: clampCanvasPan(finished.pan, viewport, documentSize, finished.zoom),
              fit: false,
            };
            setView(next);
            return next.pan;
          }
          return viewRef.current.pan;
        }}
        aria-label={tUi("phase.preview.label")}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div ref={box} className={styles.layers}>
          {size.ready &&
            manager.originalPixels &&
            (manager.view === PhasePreviewView.Original || comparing) && (
              <CanvasSurface
                bounds={{
                  x: 0,
                  y: 0,
                  width: manager.originalPixels.width,
                  height: manager.originalPixels.height,
                }}
                viewport={{
                  sceneWidth: manager.originalPixels.width,
                  sceneHeight: manager.originalPixels.height,
                  width: layerRect.width,
                  height: layerRect.height,
                }}
                pixels={manager.originalPixels}
                aria-label={tUi("phase.view.original")}
                style={{
                  position: "absolute",
                  left: layerRect.left,
                  top: layerRect.top,
                  width: layerRect.width,
                  height: layerRect.height,
                  pointerEvents: "none",
                  ...(originalClip ? { clipPath: originalClip } : {}),
                }}
              />
            )}

          {showLiveResult && (
            <canvas
              ref={setGlCanvas}
              className={styles.layerCanvas}
              data-renderer={useWebGLCanvas ? "webgl2" : "cpu"}
              aria-label={tUi("phase.view.result")}
              style={{
                left: layerRect.left,
                top: layerRect.top,
                width: layerRect.width,
                height: layerRect.height,
                display: useWebGLCanvas && size.ready ? "block" : "none",
                ...(resultClip ? { clipPath: resultClip } : {}),
              }}
            />
          )}

          {size.ready && showLiveResult && !useWebGLCanvas && manager.resultPixels && (
            <CanvasSurface
              bounds={{
                x: 0,
                y: 0,
                width: manager.resultPixels.width,
                height: manager.resultPixels.height,
              }}
              viewport={{
                sceneWidth: manager.resultPixels.width,
                sceneHeight: manager.resultPixels.height,
                width: layerRect.width,
                height: layerRect.height,
              }}
              pixels={manager.resultPixels}
              aria-label={tUi("phase.view.result")}
              style={{
                position: "absolute",
                left: layerRect.left,
                top: layerRect.top,
                width: layerRect.width,
                height: layerRect.height,
                pointerEvents: "none",
                ...(resultClip ? { clipPath: resultClip } : {}),
              }}
            />
          )}

          {size.ready && manager.view === PhasePreviewView.PhaseMap && manager.phaseMapPixels && (
            <CanvasSurface
              bounds={{
                x: 0,
                y: 0,
                width: manager.phaseMapPixels.width,
                height: manager.phaseMapPixels.height,
              }}
              viewport={{
                sceneWidth: manager.phaseMapPixels.width,
                sceneHeight: manager.phaseMapPixels.height,
                width: layerRect.width,
                height: layerRect.height,
              }}
              pixels={manager.phaseMapPixels}
              aria-label={tUi("phase.view.phaseMap")}
              style={{
                position: "absolute",
                left: layerRect.left,
                top: layerRect.top,
                width: layerRect.width,
                height: layerRect.height,
                pointerEvents: "none",
              }}
            />
          )}

          {comparing && (
            <div
              ref={bar}
              className={styles.compareBar}
              style={{ left: `${clampSplit(split)}%` }}
              role="slider"
              tabIndex={0}
              aria-label={tUi("import.dialog.slider")}
              aria-valuemin={SPLIT_MIN}
              aria-valuemax={SPLIT_MAX}
              aria-valuenow={Math.round(split)}
              onKeyDown={onSplitKey}
              onPointerEnter={() => setHot(true)}
              onPointerLeave={() => setHot(false)}
              onFocus={() => setHot(true)}
              onBlur={() => setHot(false)}
              onPointerDown={(event) => {
                if (!event.isPrimary || (event.button !== 0 && event.pointerType === "mouse"))
                  return;
                event.preventDefault();
                event.stopPropagation();
                bar.current?.focus({ preventScroll: true });
                event.currentTarget.setPointerCapture(event.pointerId);
                draggingSplit.current = event.pointerId;
                moveSplit(event);
              }}
              onPointerMove={(event) => {
                if (draggingSplit.current === event.pointerId) moveSplit(event);
              }}
              onPointerUp={(event) => {
                if (draggingSplit.current === event.pointerId) draggingSplit.current = null;
              }}
              onPointerCancel={() => {
                draggingSplit.current = null;
              }}
              onLostPointerCapture={() => {
                draggingSplit.current = null;
              }}
            >
              <ScrollbarThumb
                scrollbarStyle={ScrollbarStyle.Classic}
                className={styles.compareGrip}
                hovered={hot}
              />
            </div>
          )}
        </div>
      </EditorPanSurface>

      {comparing && (
        <span className={`${styles.compareTag} ${styles.compareTagLeft}`}>
          {tUi("phase.view.original")}
        </span>
      )}
      {comparing && (
        <span className={`${styles.compareTag} ${styles.compareTagRight}`}>
          {tUi("phase.view.result")}
        </span>
      )}

      {manager.baking && (
        <ProgressBar className={styles.progress} label={tUi("phase.processing")} />
      )}

      <div className={styles.zoom}>
        <Combobox
          pixelWidth={ZOOM_WIDTH}
          value={String(zoomValue)}
          aria-label={tUi("import.dialog.zoom.preview")}
          onValueChange={(next) => {
            const zoom = Number(next);
            if (zoom === IMAGE_PREVIEW_FIT_ZOOM) setView(fitImagePreview(viewport, documentSize));
            else {
              setView(
                zoomImagePreviewAt(
                  viewRef.current,
                  zoom,
                  { x: size.width / 2, y: size.height / 2 },
                  viewport,
                  documentSize,
                ),
              );
            }
          }}
          options={zoomChoices.map((zoom) => ({
            value: String(zoom),
            label:
              zoom === IMAGE_PREVIEW_FIT_ZOOM
                ? tUi("import.dialog.zoom.fit")
                : `${Math.round(zoom * PERCENT)}%`,
            disabled: zoom !== IMAGE_PREVIEW_FIT_ZOOM && zoom > maxZoom,
          }))}
        />
      </div>
    </div>
  );
}
