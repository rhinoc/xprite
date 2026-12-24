import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import type {
  PhaseProcessingFactory,
  PhaseProcessingPort,
} from "$/managers/ports/phase-processing";
import type { PhaseWebGLRendererFactory } from "$/managers/ports/phase-rendering";

interface WebGLRendererSource {
  factory?: PhaseWebGLRendererFactory;
  load?: () => Promise<PhaseWebGLRendererFactory>;
}

const ProcessingContext = createContext<PhaseProcessingFactory | null>(null);
const RenderingContext = createContext<WebGLRendererSource | null>(null);

export function PhaseProcessingProvider({
  createProcessor,
  createWebGLRenderer,
  loadWebGLRenderer,
  children,
}: {
  createProcessor: PhaseProcessingFactory;
  createWebGLRenderer?: PhaseWebGLRendererFactory;
  loadWebGLRenderer?: () => Promise<PhaseWebGLRendererFactory>;
  children: ReactNode;
}) {
  const source = useRef<WebGLRendererSource>({});
  source.current = { factory: createWebGLRenderer, load: loadWebGLRenderer };
  return (
    <ProcessingContext.Provider value={createProcessor}>
      <RenderingContext.Provider value={source.current}>{children}</RenderingContext.Provider>
    </ProcessingContext.Provider>
  );
}

export const usePhaseProcessorFactory = () => useContext(ProcessingContext);
export function usePhaseWebGLRendererFactory(): PhaseWebGLRendererFactory | null {
  const source = useContext(RenderingContext);
  const [loaded, setLoaded] = useState<PhaseWebGLRendererFactory | null>(
    () => source?.factory ?? null,
  );
  useEffect(() => {
    if (source?.factory) {
      setLoaded(() => source.factory!);
      return;
    }
    if (!source?.load) return;
    let active = true;
    void source
      .load()
      .then((factory) => {
        if (active) setLoaded(() => factory);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [source?.factory, source?.load]);
  return source?.factory ?? loaded;
}

export function usePhaseProcessor(enabled: boolean) {
  const create = useContext(ProcessingContext);
  const processor = useRef<PhaseProcessingPort | null>(null);
  const failure = useRef<unknown>(null);

  useEffect(() => {
    if (!enabled) return;
    try {
      failure.current = null;
      processor.current = create?.() ?? null;
    } catch (error) {
      failure.current = error;
    }
    return () => {
      processor.current?.dispose();
      processor.current = null;
    };
  }, [create, enabled]);

  return { processor, failure };
}
