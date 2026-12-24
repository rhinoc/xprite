import { createReactSsgRenderer, cursorStylesheet } from "../../../infra/react-ssg-renderer.ts";
import type {
  landingStylesheet as landingOnlyStylesheet,
  prepareLandingThemeStylesheet,
  publicCursorVariables as landingCursorVariables,
} from "../src/landing-ssg.tsx";
import type {
  articleStyleClasses,
  landingStylesheet,
  preparePublicUi,
  publicCursorVariables,
} from "../src/public-ssg.tsx";

export const PUBLIC_UI_ASSET_PREFIX = "/theme/ssg-assets/";
let render: Awaited<ReturnType<typeof preparePublicUi>>["render"] | undefined;
let articleClasses: ReturnType<typeof articleStyleClasses> | undefined;
type PublicUiKind = Parameters<NonNullable<typeof render>>[0];
const PUBLIC_UI_PLACEHOLDER = /<!--public-ui:(\d+)-->/g;
const fragments = new Map<number, { kind: PublicUiKind; props: Record<string, unknown> }>();
let fragmentId = 0;
const PUBLIC_EXCLUDED_CSS = [
  "packages/ui/assets/fonts/aseprite/cjk-fonts.css",
  "packages/ui/src/components/pattern/pattern.module.css",
  "packages/ui/src/components/curve-editor/",
  "packages/ui/src/components/color-selector/",
  "packages/ui/src/components/slider/",
  "packages/ui/src/components/progress-bar/",
  "packages/ui/src/components/splitter/",
  "packages/ui/src/components/tabs/",
  "packages/ui/src/components/combobox/",
  "packages/ui/src/components/checkbox/",
  "packages/ui/src/components/input/",
  "packages/ui/src/components/panel/note.module.css",
  "packages/ui/src/components/panel/scene-frame.module.css",
  "packages/ui/src/components/toast/",
  "packages/ui/src/components/button/variants/color/",
  "packages/ui/src/components/button/variants/split/",
  "packages/ui/src/components/button/variants/tool/",
  "packages/ui/src/base/components/theme-controls.module.css",
];

const LANDING_INCLUDED_CSS_PREFIXES = [
  "apps/growth/src/components/landing/",
  "packages/site-shell/src/",
  "packages/ui/assets/fonts/",
  "packages/ui/src/base/components/cursor/",
  "packages/ui/src/base/theme/",
  "packages/ui/src/components/button/button.module.css",
  "packages/ui/src/components/button/content/",
  "packages/ui/src/components/button/variants/flat-icon/",
  "packages/ui/src/components/button/variants/icon/",
  "packages/ui/src/components/disclosure/",
  "packages/ui/src/components/divider/",
  "packages/ui/src/components/icon/",
  "packages/ui/src/components/menu/",
  "packages/ui/src/components/popover/",
  "packages/ui/src/components/rich-text/",
  "packages/ui/src/components/scrollbar/",
  "packages/ui/src/components/surface/",
  "packages/ui/src/components/text/",
  "packages/ui/src/components/theme/",
  "packages/ui/src/components/tooltip/",
];

const includePublicCss = (file: string) =>
  !PUBLIC_EXCLUDED_CSS.some((prefix) => file.startsWith(prefix));
const includeLandingCss = (file: string) =>
  file !== "packages/ui/assets/fonts/aseprite/cjk-fonts.css" &&
  LANDING_INCLUDED_CSS_PREFIXES.some((prefix) => file.startsWith(prefix));

export async function createPublicUiRenderer() {
  const [result, landing] = await Promise.all([
    createReactSsgRenderer<{
      preparePublicUi: typeof preparePublicUi;
      articleStyleClasses: typeof articleStyleClasses;
      publicCursorVariables: typeof publicCursorVariables;
      landingStylesheet: typeof landingStylesheet;
    }>({
      entry: "apps/growth/src/public-ssg.tsx",
      assetPrefix: PUBLIC_UI_ASSET_PREFIX,
      cacheDirectory: ".tmp/growth-ssg",
      includeCss: includePublicCss,
    }),
    createReactSsgRenderer<{
      prepareLandingThemeStylesheet: typeof prepareLandingThemeStylesheet;
      publicCursorVariables: typeof landingCursorVariables;
      landingStylesheet: typeof landingOnlyStylesheet;
    }>({
      entry: "apps/growth/src/landing-ssg.tsx",
      assetPrefix: PUBLIC_UI_ASSET_PREFIX,
      cacheDirectory: ".tmp/growth-landing-ssg",
      includeCss: includeLandingCss,
    }),
  ]);
  for (const [name, asset] of landing.assets) result.assets.set(name, asset);
  for (const file of landing.files) result.files.add(file);
  const [prepared, landingThemeStylesheet] = await Promise.all([
    result.renderer.preparePublicUi(),
    landing.renderer.prepareLandingThemeStylesheet(),
  ]);
  render = prepared.render;
  articleClasses = result.renderer.articleStyleClasses();
  const cursors = cursorStylesheet(
    result.renderer.publicCursorVariables,
    result.assets,
    PUBLIC_UI_ASSET_PREFIX,
  );
  return {
    ...result,
    css: `${result.css}\n${prepared.themeStylesheet}\n${cursors}\n${result.renderer.landingStylesheet()}`,
    landingCss: `${landing.css}\n${landingThemeStylesheet}\n${cursors}\n${landing.renderer.landingStylesheet()}`,
  };
}

export function publicArticleClasses() {
  if (!articleClasses)
    throw new Error("Public UI renderer must be initialized before rendering articles.");
  return articleClasses;
}
export function renderPublicUi(kind: PublicUiKind, props: Record<string, unknown>) {
  if (!render) throw new Error("Public UI renderer must be initialized before rendering pages.");
  if (kind !== "page") {
    const id = fragmentId++;
    fragments.set(id, { kind, props });
    return `<!--public-ui:${id}-->`;
  }
  const resolveValue = (value: unknown): unknown => {
    if (typeof value === "string")
      return value.replace(PUBLIC_UI_PLACEHOLDER, (_match, id) => {
        const fragment = fragments.get(Number(id));
        if (!fragment) throw new Error(`Missing public UI fragment ${id}`);
        return render!(
          fragment.kind,
          {
            language: props.language,
            ...(resolveValue(fragment.props) as Record<string, unknown>),
          },
          "light",
        );
      });
    if (Array.isArray(value)) return value.map((item) => resolveValue(item));
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, resolveValue(item)]),
      );
    return value;
  };
  try {
    return render(kind, resolveValue(props) as Record<string, unknown>, "light");
  } finally {
    fragments.clear();
    fragmentId = 0;
  }
}
