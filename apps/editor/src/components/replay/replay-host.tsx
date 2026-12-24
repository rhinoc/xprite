import { Suspense } from "react";

import { RecordingBar } from "$/components/replay/recording-bar";
import { lazyChunk } from "$/components/shared/lazy-chunk";
import { useReplay } from "$/managers/replay/replay-context";

const ReplayPreview = lazyChunk(() =>
  import("$/components/replay/replay-preview").then((module) => ({
    default: module.ReplayPreview,
  })),
);

export function ReplayHost() {
  const { snapshot } = useReplay();
  return (
    <>
      <RecordingBar />
      {snapshot.open && (
        <Suspense fallback={null}>
          <ReplayPreview />
        </Suspense>
      )}
    </>
  );
}
