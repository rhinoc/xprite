import { useEffect, useRef } from "react";

import { PhaseDialog } from "$/components/phase/phase-dialog";
import { usePhaseManager } from "$/managers/phase/phase-manager";

export function PhaseDialogsSession({
  enabled,
  requestId,
  onIdle,
}: {
  enabled: boolean;
  requestId: number;
  onIdle: () => void;
}) {
  const manager = usePhaseManager(enabled);
  const latest = useRef(manager);
  latest.current = manager;
  const handledId = useRef(0);
  const openedAny = useRef(false);

  useEffect(() => {
    if (!requestId || requestId === handledId.current) return;
    handledId.current = requestId;
    openedAny.current = true;
    latest.current.openDialog();
  }, [requestId]);

  useEffect(() => {
    if (openedAny.current && !manager.open) {
      openedAny.current = false;
      onIdle();
    }
  }, [manager.open, onIdle]);

  return manager.open ? <PhaseDialog manager={manager} /> : null;
}
