import { useEffect, useRef } from "react";

import { NormalMapGenerationDialog } from "$/components/normal-maps/normal-map-generation-dialog";
import { NormalMapLightingPreview } from "$/components/normal-maps/normal-map-lighting-preview";
import { useNormalMapManager } from "$/managers/normal-maps/normal-map-manager";

export type NormalMapDialogRequest = {
  id: number;
  kind: "generation" | "mask" | "lighting";
};

export function NormalMapDialogsSession({
  enabled,
  request,
  onIdle,
}: {
  enabled: boolean;
  request: NormalMapDialogRequest | null;
  onIdle: () => void;
}) {
  const manager = useNormalMapManager(enabled);
  const latest = useRef(manager);
  latest.current = manager;
  const handledId = useRef(0);
  const openedAny = useRef(false);

  useEffect(() => {
    if (!request || request.id === handledId.current) return;
    handledId.current = request.id;
    openedAny.current = true;
    if (request.kind === "generation") latest.current.openGeneration();
    else if (request.kind === "mask") latest.current.openGeneration(true);
    else latest.current.openLighting();
  }, [request]);

  useEffect(() => {
    if (openedAny.current && !manager.generationOpen && !manager.lightingOpen) {
      openedAny.current = false;
      onIdle();
    }
  }, [manager.generationOpen, manager.lightingOpen, onIdle]);

  return (
    <>
      {manager.lightingOpen && <NormalMapLightingPreview manager={manager} />}
      {manager.generationOpen && <NormalMapGenerationDialog manager={manager} />}
    </>
  );
}
