import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { basename, join } from "node:path";

const MODEL_ENDPOINT = "/__local-ai-models";
const MODEL_VERSION = "xpixel-v5";
const DEFAULT_LOCAL_MODEL_DIR = "/Volumes/P41/dev/rd-flow-pixelate/runs/xpixel_v5_onnx";
const ALLOWED_MODEL_FILE =
  /^(?:(?:cond_encoder|flow_unet)_(?:q8f16|q8|fp16|fp32)|refine_head_fp32)\.onnx$/;

/**
 * Vite dev-only middleware that serves locally exported ONNX models under
 * `/__local-ai-models/xpixel-v5/*.onnx` so `pnpm dev` runs end-to-end
 * without committing ~100 MB weights into Git. No-op during production builds.
 */
export function localAiModelDevProxy() {
  const prefix = `${MODEL_ENDPOINT}/${MODEL_VERSION}/`;
  return {
    name: "xprite-local-ai-model-dev-proxy",
    configureServer(server: {
      middlewares: { use: (handler: (req: any, res: any, next: () => void) => void) => void };
    }) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? "").split("?", 1)[0];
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
