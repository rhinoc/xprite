import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, join } from "node:path";

const MODEL_ENDPOINT = "/__local-ai-models";
const MODEL_VERSION = "xpixel-v5";
const DEFAULT_PROD_BASE_URL = "https://models.xprite.cc";
const ORT_WASM_RELATIVE_PATH = "ort/1.31.1/ort-wasm-simd-threaded.asyncify.wasm";
const ORT_WASM_ROUTE = `${MODEL_ENDPOINT}/${ORT_WASM_RELATIVE_PATH}`;
const ORT_WASM_NEW_URL_RE =
  /new URL\(\s*["']ort-wasm-simd-threaded\.asyncify\.wasm["']\s*,\s*import\.meta\.url\s*\)/g;
const DEFAULT_LOCAL_MODEL_DIR = "/Volumes/P41/dev/rd-flow-pixelate/runs/xpixel_v5_onnx";
const ALLOWED_MODEL_FILE =
  /^(?:(?:cond_encoder|flow_unet)_(?:q8f16|q8|fp16|fp32)|refine_head_fp32)\.onnx$/;

function resolveLocalOrtWasmPath(): string {
  const require = createRequire(import.meta.url);
  return require.resolve("onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm");
}

/**
 * Vite dev-only middleware that serves locally exported ONNX models and the ORT WebGPU WASM
 * runtime under `/__local-ai-models/...` so `pnpm dev` runs end-to-end without committing
 * large binaries into Git or bundling the >25 MiB WASM into EdgeOne Pages.
 */
export function localAiModelDevProxy() {
  const prefix = `${MODEL_ENDPOINT}/${MODEL_VERSION}/`;
  let isBuild = false;
  return {
    name: "xprite-local-ai-model-dev-proxy",
    configResolved(config: { command?: string }) {
      isBuild = config.command === "build";
    },
    transform(code: string, id: string) {
      if (!isBuild || !id.includes("onnxruntime-web")) return null;
      if (!code.includes("ort-wasm-simd-threaded.asyncify.wasm")) return null;
      const base = (
        process.env.VITE_AI_PIXELATE_MODEL_BASE_URL?.trim() || DEFAULT_PROD_BASE_URL
      ).replace(/\/+$/, "");
      const remoteUrl = JSON.stringify(`${base}/${ORT_WASM_RELATIVE_PATH}`);
      const next = code.replace(ORT_WASM_NEW_URL_RE, `new URL(${remoteUrl})`);
      return next === code ? null : { code: next, map: null };
    },
    configureServer(server: {
      middlewares: { use: (handler: (req: any, res: any, next: () => void) => void) => void };
    }) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? "").split("?", 1)[0];
        if (pathname === ORT_WASM_ROUTE) {
          try {
            const fullPath = resolveLocalOrtWasmPath();
            const info = await stat(fullPath);
            res.setHeader("Content-Type", "application/wasm");
            res.setHeader("Content-Length", String(info.size));
            res.setHeader("Cache-Control", "public, max-age=3600");
            res.setHeader("Access-Control-Allow-Origin", "*");
            if (req.method === "HEAD") {
              res.statusCode = 200;
              res.end();
              return;
            }
            createReadStream(fullPath).pipe(res);
          } catch {
            res.statusCode = 404;
            res.end("Local ORT WebGPU WASM not found in node_modules.");
          }
          return;
        }
        if (!pathname.startsWith(prefix)) {
          next();
          return;
        }
        const filename = basename(pathname.slice(prefix.length));
        if (!ALLOWED_MODEL_FILE.test(filename)) {
          res.statusCode = 404;
          res.end("Unknown AI model artifact");
          return;
        }
        const dir = process.env.XPRITE_AI_MODEL_DIR?.trim() || DEFAULT_LOCAL_MODEL_DIR;
        const fullPath = join(dir, filename);
        try {
          const info = await stat(fullPath);
          res.setHeader("Content-Type", "application/octet-stream");
          res.setHeader("Content-Length", String(info.size));
          res.setHeader("Cache-Control", "public, max-age=3600");
          res.setHeader("Access-Control-Allow-Origin", "*");
          if (req.method === "HEAD") {
            res.statusCode = 200;
            res.end();
            return;
          }
          createReadStream(fullPath).pipe(res);
        } catch {
          res.statusCode = 404;
          res.end(
            `Local AI model not found at ${fullPath}. Set XPRITE_AI_MODEL_DIR or VITE_AI_PIXELATE_MODEL_BASE_URL.`,
          );
        }
      });
    },
  };
}
