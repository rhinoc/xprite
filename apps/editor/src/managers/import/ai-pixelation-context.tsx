import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { postprocessAiPixels, type AiPostprocessSettings } from "$/managers/import/postprocess-ai";
import type {
  AiPixelationFactory,
  AiPixelationOutlineMode,
  AiPixelationPort,
  AiPixelationProgress,
} from "$/managers/ports/ai-pixelation";
import type { PixelBuffer } from "@xprite/editor-core/base";
import {
  AI_PIXELATE_DEFAULT_SEED,
  clampAiPixelateSize,
  nextAiPixelateSeed,
} from "@xprite/local-ai-pixelate";

interface AiPixelationContextValue {
  available: boolean;
  getPixelator: AiPixelationFactory;
}

const Context = createContext<AiPixelationContextValue | null>(null);

export function AiPixelationProvider({
  createPixelator,
  children,
}: {
  createPixelator: AiPixelationFactory;
  children: ReactNode;
}) {
  const shared = useRef<AiPixelationPort | null>(null);
  const [supported, setSupported] = useState(false);

  const getPixelator = useCallback<AiPixelationFactory>(() => {
    if (!shared.current) shared.current = createPixelator();
    return shared.current;
  }, [createPixelator]);

  useEffect(() => {
    let alive = true;
    void getPixelator()
      .checkSupport()
      .then((ok) => {
        if (alive) setSupported(ok);
      })
      .catch(() => {
        if (alive) setSupported(false);
      });
    return () => {
      alive = false;
      void shared.current?.dispose();
      shared.current = null;
    };
  }, [getPixelator]);

  const value = useMemo<AiPixelationContextValue>(
    () => ({ available: supported, getPixelator }),
    [supported, getPixelator],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

interface RawAiCacheEntry {
  source: PixelBuffer;
  targetLong: number;
  outlineMode: AiPixelationOutlineMode;
  seed: number;
  pixels: PixelBuffer;
}

export interface AiPixelationSession {
  available: boolean;
  outlineMode: AiPixelationOutlineMode;
  setOutlineMode(mode: AiPixelationOutlineMode): void;
  seed: number;
  reroll(): void;
  loading: boolean;
  progress: AiPixelationProgress | null;
  error: string | null;
  preview: PixelBuffer | null;
}

/**
 * Manager-layer AI pixelation workflow for the import dialog:
 * owns WebGPU capability, async redraw lifecycle, raw-output caching across mode switches and
 * post-process toggles, and palette/noise post-processing.
 */
export function useAiPixelationSession({
  active,
  source,
  targetWidth,
  targetHeight,
  postprocessSettings,
}: {
  active: boolean;
  source: PixelBuffer | null;
  targetWidth: number;
  targetHeight: number;
  postprocessSettings: AiPostprocessSettings;
}): AiPixelationSession {
  const ctx = useContext(Context);
  const available = ctx?.available ?? false;
  const getPixelator = ctx?.getPixelator ?? null;

  const [outlineMode, setOutlineMode] = useState<AiPixelationOutlineMode>(2);
  const [seed, setSeed] = useState(AI_PIXELATE_DEFAULT_SEED);
  const [rawPreview, setRawPreview] = useState<PixelBuffer | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<AiPixelationProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef<RawAiCacheEntry | null>(null);
  const prevSourceRef = useRef<PixelBuffer | null>(null);

  const clamped = source ? clampAiPixelateSize(source, targetWidth, targetHeight) : null;
  const targetLong = clamped?.longSide ?? 0;

  useEffect(() => {
    const isNewSource = prevSourceRef.current !== source;
    prevSourceRef.current = source;
    if (isNewSource) {
      cacheRef.current = null;
      setRawPreview(null);
      setError(null);
      setOutlineMode(2);
      setSeed(AI_PIXELATE_DEFAULT_SEED);
    }
    if (!source || !active || !available || !getPixelator) {
      setLoading(false);
      setProgress(null);
      setError(null);
      return;
    }

    const cached = cacheRef.current;
    if (
      cached &&
      cached.source === source &&
      cached.targetLong === targetLong &&
      cached.outlineMode === outlineMode &&
      cached.seed === seed
    ) {
      setRawPreview(cached.pixels);
      setLoading(false);
      setProgress(null);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void getPixelator()
      .redraw(
        source,
        { targetLong, outlineMode, seed },
        {
          signal: controller.signal,
          onProgress: (next) => {
            if (!controller.signal.aborted) setProgress(next);
          },
        },
      )
      .then((result) => {
        if (controller.signal.aborted) return;
        cacheRef.current = { source, targetLong, outlineMode, seed, pixels: result.pixels };
        setRawPreview(result.pixels);
        setLoading(false);
        setProgress(null);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setRawPreview(null);
        setLoading(false);
        setProgress(null);
        setError(reason instanceof Error ? reason.message : String(reason));
      });

    return () => {
      controller.abort();
    };
  }, [active, available, getPixelator, outlineMode, seed, source, targetLong]);

  const preview = useMemo(() => {
    if (!active || !rawPreview) return null;
    return postprocessAiPixels(rawPreview, postprocessSettings);
  }, [
    active,
    rawPreview,
    postprocessSettings.reduceColors,
    postprocessSettings.maxColors,
    postprocessSettings.paletteColorMode,
    postprocessSettings.palette,
    postprocessSettings.dither,
    postprocessSettings.removeNoise,
  ]);

  const reroll = useCallback(() => {
    setSeed((prev) => nextAiPixelateSeed(prev));
  }, []);

  return {
    available,
    outlineMode,
    setOutlineMode,
    seed,
    reroll,
    loading,
    progress,
    error,
    preview,
  };
}
