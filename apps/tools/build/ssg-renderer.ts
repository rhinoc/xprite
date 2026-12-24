import { createReactSsgRenderer } from "../../../infra/react-ssg-renderer.ts";
import type { renderToolPage, toolCursorVariables } from "../src/ssg.tsx";

const TOOLS_EXCLUDED_CSS = [
  "packages/ui/assets/fonts/aseprite/cjk-fonts.css",
  "packages/ui/src/components/pattern/pattern.module.css",
  "packages/ui/src/components/curve-editor/",
  "packages/ui/src/components/color-selector/",
  "packages/ui/src/components/slider/variants/filmstrip/",
  "packages/ui/src/components/slider/variants/threshold/",
];

export async function createSsgRenderer() {
  const result = await createReactSsgRenderer<{
    renderToolPage: typeof renderToolPage;
    toolCursorVariables: typeof toolCursorVariables;
  }>({
    entry: "apps/tools/src/ssg.tsx",
    assetPrefix: "/tools/ssg-assets/",
    cacheDirectory: ".tmp/tools-ssg",
    includeCss: (file) => !TOOLS_EXCLUDED_CSS.some((prefix) => file.startsWith(prefix)),
  });
  return {
    ...result,
    render: result.renderer.renderToolPage,
    cursorVariables: result.renderer.toolCursorVariables,
  };
}
