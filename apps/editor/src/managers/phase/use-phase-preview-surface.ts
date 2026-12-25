import { useCallback, useEffect, useRef, useState } from "react";

import { usePhaseWebGLRendererFactory } from "$/managers/phase/processing-context";
import type { PhaseWebGLRendererPort } from "$/managers/ports/phase-rendering";
import type { PixelBuffer } from "@xprite/editor-core/base";
import type { PhaseEvaluateOptions, ScenePhaseBake } from "@xprite/editor-core/image-editing";

const MAX_FRAME_DELTA_SECONDS = 0.05;
const CPU_PLAYBACK_INTERVAL_MS = 100;

/**
 * Drives real-time WebGL2 preview rendering for a baked `@xprite/phase` scene,
 * keeping animation time off React state for 60fps playback and falling back to CPU evaluation
 * when WebGL2 is unavailable.
 */
export function usePhasePreviewSurface({
  canvas,
  gpuScene,
  original,
  evaluateOptions,
  playing,
  loopDuration,
  active,
  onCpuEvaluate,
}: {
  canvas: HTMLCanvasElement | null;
  gpuScene: ScenePhaseBake | null;
  original: PixelBuffer | null;
  evaluateOptions: PhaseEvaluateOptions;
  playing: boolean;
  loopDuration?: number;
  active: boolean;
  onCpuEvaluate: (options: PhaseEvaluateOptions) => void;
}) {
  const createRenderer = usePhaseWebGLRendererFactory();
  const rendererRef = useRef<PhaseWebGLRendererPort | null>(null);
  const uploadedSceneRef = useRef<ScenePhaseBake | null>(null);
  const timeRef = useRef(0);
  const latestRef = useRef({
    gpuScene,
    original,
    evaluateOptions,
    playing,
    loopDuration,
    active,
    onCpuEvaluate,
  });
  latestRef.current = {
    gpuScene,
    original,
    evaluateOptions,
    playing,
    loopDuration,
    active,
    onCpuEvaluate,
  };
  const [fallback, setFallback] = useState(false);
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  const renderWebGL = useCallback(() => {
    const renderer = rendererRef.current;
    const current = latestRef.current;
    if (!renderer || !current.gpuScene || !current.active) return;
    try {
      if (uploadedSceneRef.current !== current.gpuScene) {
        renderer.setScene(current.gpuScene, current.original ?? undefined);
        uploadedSceneRef.current = current.gpuScene;
      }
      renderer.render({
        ...current.evaluateOptions,
        time: timeRef.current,
        ...(current.loopDuration !== undefined ? { loopDuration: current.loopDuration } : {}),
      });
    } catch {
      renderer.dispose();
      rendererRef.current = null;
      uploadedSceneRef.current = null;
      setFallback(true);
    }
  }, []);

  useEffect(() => {
    if (!canvas || !active) return;
    let instance: PhaseWebGLRendererPort | null = null;
    try {
      instance = createRenderer?.(canvas) ?? null;
    } catch {
      instance = null;
    }
    rendererRef.current = instance;
    uploadedSceneRef.current = null;
    setFallback(!instance);
    if (instance) renderWebGL();
    return () => {
      instance?.dispose();
      rendererRef.current = null;
      uploadedSceneRef.current = null;
    };
  }, [canvas, active, createRenderer, renderWebGL]);

  // Upload scene and redraw immediately when bake or evaluate options change.
  useEffect(() => {
    if (!active) return;
    if (!fallbackRef.current && rendererRef.current && gpuScene) {
      renderWebGL();
      return;
    }
    if (fallbackRef.current && gpuScene) {
      onCpuEvaluate({
        ...evaluateOptions,
        time: timeRef.current,
        ...(loopDuration !== undefined ? { loopDuration } : {}),
      });
    }
  }, [
    active,
    fallback,
    gpuScene,
    original,
    evaluateOptions,
    loopDuration,
    renderWebGL,
    onCpuEvaluate,
  ]);

  // Continuous playback loop: 60fps on WebGL2, throttled in CPU fallback mode.
  useEffect(() => {
    if (!active || !playing || !gpuScene) return;
    let rafId = 0;
    let lastTimestamp = performance.now();
    let cpuElapsedMs = 0;

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const deltaSeconds = Math.min(
        MAX_FRAME_DELTA_SECONDS,
        Math.max(0, (now - lastTimestamp) / 1000),
      );
      lastTimestamp = now;
      const current = latestRef.current;
      let nextTime = timeRef.current + deltaSeconds;
      if (current.loopDuration && current.loopDuration > 0 && nextTime >= current.loopDuration) {
        nextTime %= current.loopDuration;
      }
      timeRef.current = nextTime;

      if (!fallbackRef.current && rendererRef.current) {
        renderWebGL();
      } else {
        cpuElapsedMs += deltaSeconds * 1000;
        if (cpuElapsedMs >= CPU_PLAYBACK_INTERVAL_MS) {
          cpuElapsedMs = 0;
          current.onCpuEvaluate({
            ...current.evaluateOptions,
            time: timeRef.current,
            ...(current.loopDuration !== undefined ? { loopDuration: current.loopDuration } : {}),
          });
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId || document.hidden) return;
      lastTimestamp = performance.now();
      rafId = requestAnimationFrame(tick);
    };
    const visibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else start();
    };
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      cancelAnimationFrame(rafId);
    };
  }, [active, playing, gpuScene, renderWebGL]);

  const getCurrentTime = useCallback(() => timeRef.current, []);

  return {
    fallback,
    getCurrentTime,
  };
}
