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
import { useEditorDocumentView } from "$/managers/shell/editor-document-view";

const PhaseDialogsSession = lazyChunk(() =>
  import("$/components/phase/phase-dialogs-session").then((module) => ({
    default: module.PhaseDialogsSession,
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
  const { document } = useEditorDocumentView();
  const canOpen = enabled && !!document;
  const [requestId, setRequestId] = useState(0);
  const [mounted, setMounted] = useState(false);
  const nextId = useRef(0);

  const open = useCallback(() => {
    setMounted(true);
    setRequestId(++nextId.current);
  }, []);

  const handleIdle = useCallback(() => {
    setRequestId(0);
  }, []);

  useEffect(
    () =>
      registry?.register({
        open,
        canOpen,
      }),
    [registry?.register, open, canOpen],
  );

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <PhaseDialogsSession enabled={enabled} requestId={requestId} onIdle={handleIdle} />
    </Suspense>
  );
}
