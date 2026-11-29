import type { PhaseWebGLRendererPort } from "$/managers/ports/phase-rendering";
import type { PixelBuffer } from "@xprite/editor-core/base";
import type { PhaseEvaluateOptions, ScenePhaseBake } from "@xprite/editor-core/image-editing";
import { createPhaseWebGLRenderer } from "@xprite/phase/webgl";

/** Browser adapter around `@xprite/phase/webgl` for real-time 60fps preview rendering. */
export function createBrowserPhaseWebGLRenderer(
  canvas: HTMLCanvasElement,
): PhaseWebGLRendererPort | null {
  try {
    const renderer = createPhaseWebGLRenderer(canvas);
    if (!renderer) return null;
    let disposed = false;
    const onContextLost = (event: Event) => {
      event.preventDefault();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    return {
      setScene(scene: ScenePhaseBake, original?: PixelBuffer) {
        if (disposed) return;
        renderer.setScene(scene, original);
      },
      render(options: PhaseEvaluateOptions) {
        if (disposed) return;
        renderer.render(options);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        canvas.removeEventListener("webglcontextlost", onContextLost);
        renderer.dispose();
      },
    };
  } catch {
    return null;
  }
}
