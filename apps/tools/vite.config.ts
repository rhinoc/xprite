import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { contentVersionedOutput } from "../../infra/content-versions.ts";
import {
  DEVELOPMENT_PORTS,
  DevelopmentApp,
  developmentServerIdentity,
  developmentSiteProxy,
} from "../../infra/dev-site.ts";
import { importMetaPackageUrl } from "../../infra/import-meta-package-url.ts";
import { packageLocalAliases } from "../../infra/package-local-aliases.ts";
import { publicPackageAssets } from "../../infra/public-package-assets.ts";
import { ssgScopedName } from "../../infra/react-ssg-style-names.ts";
import { siteHtml } from "../../infra/site-html.ts";
import { siteTelemetryDefines } from "../../infra/site-telemetry.ts";
import { localAiModelDevProxy } from "../../packages/local-ai-pixelate/src/vite-dev-models.ts";
import { FEATURES_PATH } from "../growth/content/features/index.ts";
import {
  LOCALIZED_PREFIX,
  localizedSiteHref,
  publicLanguage,
  PublicLanguage,
  unlocalizedPath,
} from "../growth/content/site/language.ts";
import { localizedToolPage } from "./build/localized-pages.ts";
import { toolsStartupPages } from "./build/startup-pages.ts";

const root = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(root, "../..");
const uiSource = resolve(repositoryRoot, "packages/ui/src");
const PREVIEW_PORT = 4176;
const TOOLS_BASE_PATH = "/tools/";
const VIEWER_PATH = "/tools/viewer/";
const PIXELATE_PATH = "/tools/pixelate/";
const FIX_AI_PATH = "/tools/fix-ai-pixel-art/";
const ANIMAL_CROSSING_PATH = "/tools/animal-crossing-qr/";
const BEADS_PATH = "/tools/fuse-beads/";
const GIF_PATH = "/tools/gif-to-sprite-sheet/";
const NORMAL_MAP_PATH = "/tools/normal-map/";

export default defineConfig(({ command }) => ({
  optimizeDeps: { exclude: ["onnxruntime-web"] },
  root,
  define: siteTelemetryDefines(),
  appType: "mpa",
  base: TOOLS_BASE_PATH,
  publicDir: false,
  css: { modules: { generateScopedName: ssgScopedName } },
  plugins: [
    localAiModelDevProxy(),
    contentVersionedOutput({ sharedFontDirectory: "ssg-assets" }),
    developmentServerIdentity(DevelopmentApp.Tools, repositoryRoot),
    importMetaPackageUrl(),
    packageLocalAliases(),
    siteHtml(),
    publicPackageAssets(import.meta.url, "@xprite/site-assets", ["menu-icon.svg"]),
    toolsStartupPages(),
    react(),
    {
      name: "tools-public-entries",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url ?? "/", "http://localhost");
          response.setHeader("X-Robots-Tag", "noindex, follow");
          if (
            [
              TOOLS_BASE_PATH,
              TOOLS_BASE_PATH.slice(0, -1),
              `${TOOLS_BASE_PATH}index.html`,
            ].includes(url.pathname)
          ) {
            const language = url.searchParams.get("lang") ?? PublicLanguage.English;
            url.searchParams.delete("lang");
            response.writeHead(301, {
              Location: `${localizedSiteHref(FEATURES_PATH, language)}${url.search}`,
            });
            response.end();
            return;
          }
          const prefix = LOCALIZED_PREFIX.exec(url.pathname)?.[0] ?? "";
          const pathname = unlocalizedPath(url.pathname);
          for (const path of [
            VIEWER_PATH,
            GIF_PATH,
            PIXELATE_PATH,
            NORMAL_MAP_PATH,
            FIX_AI_PATH,
            ANIMAL_CROSSING_PATH,
            BEADS_PATH,
          ]) {
            if (pathname === path.slice(0, -1) || pathname === `${path}index.html`) {
              response.writeHead(301, { Location: `${prefix}${path}${url.search}` });
              response.end();
              return;
            }
            // Assembly derives localized pages from the English build; serve the same in dev.
            if (prefix && pathname === path) {
              void readFile(resolve(root, path.slice(TOOLS_BASE_PATH.length), "index.html"), "utf8")
                .then((html) => server.transformIndexHtml(path, html, request.originalUrl))
                .then((html) => {
                  response.setHeader("Content-Type", "text/html; charset=utf-8");
                  response.end(localizedToolPage(html, publicLanguage(prefix.slice(1))));
                })
                .catch(next);
              return;
            }
          }
          next();
        });
      },
      transformIndexHtml: {
        order: "post",
        handler(html) {
          return command === "build" && process.env.EDGEONE_ENV !== "preview"
            ? html
            : html
                .replace('content="index, follow"', 'content="noindex, follow"')
                .replace(/\s*<link\b[^>]*rel="canonical"[^>]*>/, "");
        },
      },
    },
  ],
  resolve: {
    alias: [
      {
        find: "@xprite/ui/pattern-data",
        replacement: resolve(repositoryRoot, "packages/ui/assets/patterns/macintosh/catalog.json"),
      },
      {
        find: /^@xprite\/growth-content\/tools$/,
        replacement: resolve(repositoryRoot, "apps/growth/content/tools/index.ts"),
      },
      {
        find: /^@xprite\/growth-content\/tools-locale$/,
        replacement: resolve(repositoryRoot, "apps/growth/content/tools/runtime-locale.ts"),
      },
      {
        find: /^@xprite\/editor-ui$/,
        replacement: resolve(repositoryRoot, "packages/editor-ui/src/index.ts"),
      },
      {
        find: "@xprite/editor-ui/",
        replacement: `${resolve(repositoryRoot, "packages/editor-ui/src")}/`,
      },
      {
        find: /^@xprite\/ui\/style\.css$/,
        replacement: resolve(repositoryRoot, "packages/ui/dist/style.css"),
      },
      { find: /^@xprite\/ui$/, replacement: `${uiSource}/index.ts` },
      { find: "@xprite/ui/", replacement: `${uiSource}/` },
      {
        find: /^@xprite\/editor-core$/,
        replacement: resolve(repositoryRoot, "packages/editor-core/src/index.ts"),
      },
      {
        find: "@xprite/editor-core/",
        replacement: `${resolve(repositoryRoot, "packages/editor-core/src")}/`,
      },
      { find: "@xprite/bedrock/", replacement: `${resolve(repositoryRoot, "packages/bedrock")}/` },
    ],
  },
  server: {
    host: "0.0.0.0",
    port: DEVELOPMENT_PORTS[DevelopmentApp.Tools],
    strictPort: true,
    fs: { allow: [repositoryRoot] },
    proxy: developmentSiteProxy(DevelopmentApp.Tools),
  },
  preview: { host: "0.0.0.0", port: PREVIEW_PORT, strictPort: true },
  worker: {
    format: "es",
    plugins: () => [importMetaPackageUrl(), packageLocalAliases()],
  },
  build: {
    outDir: resolve(root, "dist"),
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        beads: resolve(root, "fuse-beads/index.html"),
        pixelate: resolve(root, "pixelate/index.html"),
        normalMap: resolve(root, "normal-map/index.html"),
        fixAiPixelArt: resolve(root, "fix-ai-pixel-art/index.html"),
        animalCrossing: resolve(root, "animal-crossing-qr/index.html"),
        viewer: resolve(root, "viewer/index.html"),
        gifToSpriteSheet: resolve(root, "gif-to-sprite-sheet/index.html"),
      },
    },
  },
}));
