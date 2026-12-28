import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { AiPixelationFactory, AiPixelationPort } from "$/managers/ports/ai-pixelation";

export interface AiPixelationContextValue {
  available: boolean;
  getPixelator: AiPixelationFactory;
}

export const AiPixelationContext = createContext<AiPixelationContextValue | null>(null);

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

  return <AiPixelationContext.Provider value={value}>{children}</AiPixelationContext.Provider>;
}
