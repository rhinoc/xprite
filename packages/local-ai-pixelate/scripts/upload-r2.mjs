#!/usr/bin/env node
/**
 * Provision Cloudflare R2 (`xprite-models`), apply CORS, upload XPixel-v5 ONNX
 * weights with immutable 1-year caching, and optionally bind `models.xprite.cc`.
 *
 * One-time prerequisite:
 *   1. Enable R2 once in Cloudflare Dashboard (Free tier: 10 GB storage, $0 egress):
 *      https://dash.cloudflare.com/?to=/:account/r2/overview
 *   2. Ensure wrangler is logged in (`pnpm --dir services/share exec wrangler login`).
 *
 * Usage:
 *   node packages/local-ai-pixelate/scripts/upload-r2.mjs
 *
 * Optional env vars:
 *   XPRITE_AI_R2_BUCKET=xprite-models
 *   XPRITE_AI_R2_DOMAIN=models.xprite.cc
 *   XPRITE_CF_ZONE_ID=<cloudflare-zone-id-for-xprite.cc>   # binds custom domain automatically
 *   XPRITE_AI_MODEL_DIR=/Volumes/P41/dev/rd-flow-pixelate/runs/xpixel_v5_onnx
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "../../..");
const WRANGLER_DIR = resolve(REPO_ROOT, "services/share");
const CORS_FILE = join(SCRIPT_DIR, "r2-cors.json");

const BUCKET = process.env.XPRITE_AI_R2_BUCKET || "xprite-models";
const CUSTOM_DOMAIN = process.env.XPRITE_AI_R2_DOMAIN || "models.xprite.cc";
const ZONE_ID = process.env.XPRITE_CF_ZONE_ID?.trim() || "";
const VERSION = "xpixel-v5";
const SOURCE_DIR =
  process.env.XPRITE_AI_MODEL_DIR || "/Volumes/P41/dev/rd-flow-pixelate/runs/xpixel_v5_onnx";

const FILES = [
  "cond_encoder_q8f16.onnx",
  "flow_unet_q8f16.onnx",
  "cond_encoder_q8.onnx",
  "flow_unet_q8.onnx",
  "refine_head_fp32.onnx",
];
const ORT_WASM_KEY = "ort/1.31.1/ort-wasm-simd-threaded.asyncify.wasm";
const ORT_WASM_PATH = createRequire(import.meta.url).resolve(
  "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm",
);

function runWrangler(args, { ignoreFailure = false } = {}) {
  try {
    return execFileSync("pnpm", ["--dir", WRANGLER_DIR, "exec", "wrangler", ...args], {
      stdio: ignoreFailure ? "pipe" : "inherit",
      encoding: "utf8",
    });
  } catch (error) {
    if (ignoreFailure) {
      return String(error?.stderr || error?.stdout || error?.message || "");
    }
    throw error;
  }
}

for (const file of FILES) {
  const fullPath = join(SOURCE_DIR, file);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing model file: ${fullPath}`);
  }
}

console.log(`[R2] Ensuring bucket "${BUCKET}" exists...`);
const createOut = runWrangler(["r2", "bucket", "create", BUCKET], { ignoreFailure: true });
if (createOut.includes("code: 10042") || createOut.includes("enable R2")) {
  console.error(
    "\n[R2] Cloudflare R2 is not enabled yet on this account.\n" +
      "Enable it once (Free tier, $0 egress) in Cloudflare Dashboard -> R2 Object Storage,\n" +
      "then re-run: node packages/local-ai-pixelate/scripts/upload-r2.mjs\n",
  );
  process.exit(1);
}
if (createOut && !createOut.includes("already exists") && !createOut.includes("Created bucket")) {
  process.stdout.write(createOut);
}

console.log(`[R2] Applying CORS policy from ${CORS_FILE} ...`);
runWrangler(["r2", "bucket", "cors", "set", BUCKET, "--file", CORS_FILE, "-y"]);

for (const file of FILES) {
  const fullPath = join(SOURCE_DIR, file);
  const key = `${BUCKET}/${VERSION}/${file}`;
  console.log(`[R2] Uploading ${file} -> r2://${key} ...`);
  runWrangler([
    "r2",
    "object",
    "put",
    key,
    "--file",
    fullPath,
    "--content-type",
    "application/octet-stream",
    "--cache-control",
    "public, max-age=31536000, immutable",
    "--remote",
  ]);
}

console.log(`[R2] Uploading ORT WebGPU WASM -> r2://${BUCKET}/${ORT_WASM_KEY} ...`);
runWrangler([
  "r2",
  "object",
  "put",
  `${BUCKET}/${ORT_WASM_KEY}`,
  "--file",
  ORT_WASM_PATH,
  "--content-type",
  "application/wasm",
  "--cache-control",
  "public, max-age=31536000, immutable",
  "--remote",
]);

if (ZONE_ID) {
  console.log(`[R2] Binding custom domain https://${CUSTOM_DOMAIN} (zone ${ZONE_ID})...`);
  const domainOut = runWrangler(
    [
      "r2",
      "bucket",
      "domain",
      "add",
      BUCKET,
      "--domain",
      CUSTOM_DOMAIN,
      "--zone-id",
      ZONE_ID,
      "--min-tls",
      "1.2",
      "-y",
    ],
    { ignoreFailure: true },
  );
  if (domainOut) process.stdout.write(domainOut);
} else {
  console.log(
    `\n[R2] Custom domain step:\n` +
      `  Either bind "${CUSTOM_DOMAIN}" in Cloudflare Dashboard -> R2 -> ${BUCKET} -> Settings -> Custom Domains,\n` +
      `  or re-run with XPRITE_CF_ZONE_ID=<xprite.cc zone id> to bind via CLI.\n`,
  );
}

console.log(
  `[R2] Done! Uploaded ${FILES.length} ONNX files to r2://${BUCKET}/${VERSION}/\n` +
    `     Expected public URLs:\n` +
    FILES.map((f) => `       https://${CUSTOM_DOMAIN}/${VERSION}/${f}`).join("\n"),
);
