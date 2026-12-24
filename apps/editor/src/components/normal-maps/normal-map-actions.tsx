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

import type { NormalMapDialogRequest } from "$/components/normal-maps/normal-map-dialogs-session";
import { lazyChunk } from "$/components/shared/lazy-chunk";
import { useEditorDocumentView } from "$/managers/shell/editor-document-view";

const NormalMapDialogsSession = lazyChunk(() =>
  import("$/components/normal-maps/normal-map-dialogs-session").then((module) => ({
    default: module.NormalMapDialogsSession,
  })),
);

interface Actions {
  openGeneration(): void;
  openMaskGeneration(): void;
  openLighting(): void;
  canOpen: boolean;
}
interface Registry {
  actions: Actions | null;
  register(actions: Actions): () => void;
}
const Context = createContext<Registry | null>(null);
export function NormalMapActionsProvider({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<Actions | null>(null);
  const register = useCallback((next: Actions) => {
    setActions(next);
    return () => setActions((current) => (current === next ? null : current));
  }, []);
  const value = useMemo(() => ({ actions, register }), [actions, register]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useNormalMapActions = () => useContext(Context)?.actions ?? null;
export function NormalMapDialogsHost({ enabled }: { enabled: boolean }) {
  const registry = useContext(Context);
  const { document } = useEditorDocumentView();
  const canOpen = enabled && !!document;
  const [request, setRequest] = useState<NormalMapDialogRequest | null>(null);
  const [mounted, setMounted] = useState(false);
  const nextId = useRef(0);

  const dispatch = useCallback((kind: NormalMapDialogRequest["kind"]) => {
    setMounted(true);
    setRequest({ id: ++nextId.current, kind });
  }, []);

  const handleIdle = useCallback(() => {
    setRequest(null);
  }, []);

  useEffect(
    () =>
      registry?.register({
        openGeneration: () => dispatch("generation"),
        openMaskGeneration: () => dispatch("mask"),
        openLighting: () => dispatch("lighting"),
        canOpen,
      }),
    [registry?.register, dispatch, canOpen],
  );

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <NormalMapDialogsSession enabled={enabled} request={request} onIdle={handleIdle} />
    </Suspense>
  );
}
