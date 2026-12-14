import type { AiPixelationPort } from "$/managers/ports/ai-pixelation";
import { createLocalAiPixelator, type LocalAiPixelator } from "@xprite/local-ai-pixelate";

export function createBrowserAiPixelator(): AiPixelationPort {
  let engine: LocalAiPixelator | null = null;
  const ensure = () => {
    if (!engine) engine = createLocalAiPixelator();
    return engine;
  };
  return {
    async checkSupport() {
      const support = await ensure().checkSupport();
      return support.supported;
    },
    redraw(image, options, callbacks) {
      return ensure().redraw(image, options, callbacks);
    },
    dispose() {
      const current = engine;
      engine = null;
      return current?.dispose();
    },
  };
}
