import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

import type {
  PhaseProcessingFactory,
  PhaseProcessingPort,
} from "$/managers/ports/phase-processing";
import type { PhaseWebGLRendererFactory } from "$/managers/ports/phase-rendering";

const ProcessingContext = createContext<PhaseProcessingFactory | null>(null);
const RenderingContext = createContext<PhaseWebGLRendererFactory | null>(null);

export function PhaseProcessingProvider({
  createProcessor,
  createWebGLRenderer,
  children,
}: {
  createProcessor: PhaseProcessingFactory;
  createWebGLRenderer: PhaseWebGLRendererFactory;
  children: ReactNode;
}) {
  return (
    <ProcessingContext.Provider value={createProcessor}>
      <RenderingContext.Provider value={createWebGLRenderer}>{children}</RenderingContext.Provider>
    </ProcessingContext.Provider>
  );
}

export const usePhaseProcessorFactory = () => useContext(ProcessingContext);
export const usePhaseWebGLRendererFactory = () => useContext(RenderingContext);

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
