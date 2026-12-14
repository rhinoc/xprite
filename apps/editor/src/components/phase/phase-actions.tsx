import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { lazyChunk } from "$/components/shared/lazy-chunk";
import { usePhaseManager } from "$/managers/phase/phase-manager";

const PhaseDialog = lazyChunk(() =>
  import("$/components/phase/phase-dialog").then((module) => ({
    default: module.PhaseDialog,
  })),
);

interface Actions {
  open(): void;
  canOpen: boolean;
}

interface Registry {
  actions: Actions | null;
  register(actions: Actions): () => void;
}

const Context = createContext<Registry | null>(null);

export function PhaseActionsProvider({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<Actions | null>(null);
  const register = useCallback((next: Actions) => {
    setActions(next);
    return () => setActions((current) => (current === next ? null : current));
  }, []);
  const value = useMemo(() => ({ actions, register }), [actions, register]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const usePhaseActions = () => useContext(Context)?.actions ?? null;

export function PhaseDialogsHost({ enabled }: { enabled: boolean }) {
  const registry = useContext(Context);
  const manager = usePhaseManager(enabled);
  const latest = useRef(manager);
  latest.current = manager;

  useEffect(
    () =>
      registry?.register({
        open: () => latest.current.openDialog(),
        canOpen: manager.canOpen,
      }),
    [registry?.register, manager.canOpen],
  );

  return <Suspense fallback={null}>{manager.open && <PhaseDialog manager={manager} />}</Suspense>;
}
