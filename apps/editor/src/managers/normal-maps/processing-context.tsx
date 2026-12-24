import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type {
  NormalMapProcessingFactory,
  NormalMapProcessingInput,
  NormalMapProcessingPort,
} from "$/managers/ports/normal-map-processing";
import type { NormalMapLightRendererFactory } from "$/managers/ports/normal-map-rendering";

interface LightRendererSource {
  factory?: NormalMapLightRendererFactory;
  load?: () => Promise<NormalMapLightRendererFactory>;
}

const Context = createContext<NormalMapProcessingFactory | null>(null);
const RenderingContext = createContext<LightRendererSource | null>(null);
export function NormalMapProcessingProvider({
  createProcessor,
  createLightRenderer,
  loadLightRenderer,
  children,
}: {
  createProcessor: NormalMapProcessingFactory;
  createLightRenderer?: NormalMapLightRendererFactory;
  loadLightRenderer?: () => Promise<NormalMapLightRendererFactory>;
  children: ReactNode;
}) {
  const source = useRef<LightRendererSource>({});
  source.current = { factory: createLightRenderer, load: loadLightRenderer };
  return (
    <Context.Provider value={createProcessor}>
      <RenderingContext.Provider value={source.current}>{children}</RenderingContext.Provider>
    </Context.Provider>
  );
}
export const useNormalMapProcessorFactory = () => useContext(Context);
export function useNormalMapLightRendererFactory(): NormalMapLightRendererFactory | null {
  const source = useContext(RenderingContext);
  const [loaded, setLoaded] = useState<NormalMapLightRendererFactory | null>(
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
export function useNormalMapProcessor(enabled: boolean) {
  const create = useContext(Context);
  const processor = useRef<NormalMapProcessingPort | null>(null);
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
  return useCallback((input: NormalMapProcessingInput) => {
    if (failure.current) return Promise.reject(failure.current);
    return (
      processor.current?.process(input) ??
      Promise.reject(new Error("Normal map processing is unavailable"))
    );
  }, []);
}
