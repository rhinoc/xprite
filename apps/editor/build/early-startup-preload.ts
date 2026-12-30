import type { Plugin } from "vite";

import { prependSiteHeadContent } from "../../../infra/site-html.ts";

const PRELOAD_LOCALE_NAMES = new Set(["zh-CN", "ja", "ko", "ru", "pt-BR", "es"]);
const LANGUAGE_STORAGE_KEY = "xse.ui.language.v1";
const APPEARANCE_MODE_STORAGE_KEY = "xse.ui.appearance-mode.v1";
const APPEARANCE_THEME_STORAGE_KEY = "xse.ui.theme.v1";
const MODULE_PRELOAD_TAG = /[ \t]*<link\b[^>]*\brel="modulepreload"[^>]*>\r?\n?/g;
const HREF_ATTRIBUTE = /\bhref="([^"]+)"/;

interface StartupPreloadManifest {
  base: string;
  entryModules: string[];
  locales: Record<string, string>;
  asepriteFontsCss?: string;
  asepriteFont?: string;
  asepriteCjkFont?: string;
  asepriteThemes: Partial<Record<"light" | "dark", { js?: string; sheet?: string }>>;
}

function buildPreloadScript(manifest: StartupPreloadManifest): string {
  const serialized = JSON.stringify(manifest).replace(/</g, "\\u003c");
  return `<script>(()=>{const m=${serialized},r=k=>{try{return localStorage.getItem(k)}catch{return null}},n=v=>{if(!v)return null;const s=String(v).toLowerCase().replace(/_/g,"-");if(s==="en"||s.startsWith("en-"))return"en";if(s==="zh"||s.startsWith("zh-"))return"zh-CN";if(s==="ja"||s.startsWith("ja-"))return"ja";if(s==="ko"||s.startsWith("ko-"))return"ko";if(s==="ru"||s.startsWith("ru-"))return"ru";if(s==="pt"||s.startsWith("pt-"))return"pt-BR";if(s==="es"||s.startsWith("es-"))return"es";return null};let l=n(new URLSearchParams(location.search).get("lang"))||n(r("${LANGUAGE_STORAGE_KEY}"));if(!l){const ps=navigator.languages&&navigator.languages.length?navigator.languages:navigator.language?[navigator.language]:[];for(const p of ps){l=n(p);if(l)break}}l=l||"en";const th=r("${APPEARANCE_THEME_STORAGE_KEY}")||"aseprite",md=r("${APPEARANCE_MODE_STORAGE_KEY}")||"light",sc=md==="dark"||(md==="system"&&matchMedia("(prefers-color-scheme:dark)").matches)?"dark":"light",sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller),add=a=>{const e=document.createElement("link");for(const[k,v]of Object.entries(a))if(v!=null)e.setAttribute(k,v);document.head.appendChild(e)};if(!sw){for(const h of m.entryModules)add({rel:"modulepreload",crossorigin:"",href:h});if(m.locales[l])add({rel:"modulepreload",href:m.base+m.locales[l]})}if(th==="aseprite"){const t=m.asepriteThemes[sc];if(!sw&&t&&t.js)add({rel:"modulepreload",href:m.base+t.js});if(m.asepriteFontsCss){const h=m.base+m.asepriteFontsCss;add({rel:"stylesheet",href:h,"data-xprite-href":h})}if(!sw){if(t&&t.sheet)add({rel:"preload",as:"image",href:m.base+t.sheet});if(m.asepriteFont)add({rel:"preload",as:"font",type:"font/woff2",crossorigin:"",href:m.base+m.asepriteFont});if(/^(?:zh|ja|ko)/.test(l)&&m.asepriteCjkFont)add({rel:"preload",as:"font",type:"font/woff2",crossorigin:"",href:m.base+m.asepriteCjkFont})}}})();</script>`;
}

/**
 * Inject an inline early-preload script into editor `index.html` so entry chunks, locale, theme
 * module, theme sprite sheet, pixel font, and primary CJK font start downloading in parallel on
 * cold visits, while skipping redundant preload hints when an active service worker already
 * controls the page (avoiding Chromium cross-world service-worker preload mismatches).
 */
export function earlyStartupPreload(): Plugin {
  let base = "/";
  return {
    name: "xprite-early-startup-preload",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        const entryModules: string[] = [];
        const strippedHtml = html.replace(MODULE_PRELOAD_TAG, (tag) => {
          const href = HREF_ATTRIBUTE.exec(tag)?.[1];
          if (href) entryModules.push(href);
          return "";
        });
        const manifest: StartupPreloadManifest = {
          base,
          entryModules,
          locales: {},
          asepriteThemes: {},
        };
        for (const item of Object.values(bundle)) {
          if (item.type === "chunk") {
            if (PRELOAD_LOCALE_NAMES.has(item.name)) {
              manifest.locales[item.name] = item.fileName;
            } else if (item.name === "aseprite-light") {
              manifest.asepriteThemes.light = {
                ...manifest.asepriteThemes.light,
                js: item.fileName,
              };
            } else if (item.name === "aseprite-dark") {
              manifest.asepriteThemes.dark = {
                ...manifest.asepriteThemes.dark,
                js: item.fileName,
              };
            }
          } else if (item.type === "asset") {
            const file = item.fileName;
            if (/\/aseprite-theme-sheet-[^/]+\.webp$/.test(file)) {
              manifest.asepriteThemes.light = {
                ...manifest.asepriteThemes.light,
                sheet: file,
              };
            } else if (/\/aseprite-dark-sheet-[^/]+\.webp$/.test(file)) {
              manifest.asepriteThemes.dark = {
                ...manifest.asepriteThemes.dark,
                sheet: file,
              };
            } else if (/\/aseprite-[^/]+\.woff2$/.test(file)) {
              manifest.asepriteFont = file;
            } else if (/\/fusion-10-aseprite-ui-[^/]+\.woff2$/.test(file)) {
              manifest.asepriteCjkFont = file;
            } else if (
              /\/editor-fonts-[^/]+\.css$/.test(file) &&
              typeof item.source === "string" &&
              item.source.includes("Aseprite")
            ) {
              manifest.asepriteFontsCss = file;
            }
          }
        }
        const script = buildPreloadScript(manifest);
        return prependSiteHeadContent(strippedHtml, `    ${script}`);
      },
    },
  };
}
