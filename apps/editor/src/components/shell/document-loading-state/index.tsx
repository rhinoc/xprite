import { useLayoutEffect, useRef } from "react";

import { startStartupAnimation } from "$/components/shell/startup-animation";
import { tUi } from "$/i18n";

import styles from "$/components/shell/document-loading-state/document-loading-state.module.css";

const LOADING_CANVAS_SIZE = 7;

/** Centered in-tab loading indicator shown while a document stage chunk or project payload loads. */
export function DocumentLoadingState() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startStartupAnimation(canvas);
  }, []);

  return (
    <div className={styles.root} role="status" aria-live="polite" aria-label={tUi("ui.loading")}>
      <div className={styles.sprite} aria-hidden="true">
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          width={LOADING_CANVAS_SIZE}
          height={LOADING_CANVAS_SIZE}
        />
      </div>
    </div>
  );
}
