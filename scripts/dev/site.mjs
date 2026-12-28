import { spawn } from "node:child_process";
import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import {
  resolveDevHttpsPort,
  resolveDevTlsConfig,
  startDevHttp2Proxy,
} from "../../infra/dev-http2-proxy.mjs";
import configuration from "../../infra/dev-site.json" with { type: "json" };

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const SERVER_START_TIMEOUT_MS = 30_000;
const REQUEST_TIMEOUT_MS = 2_000;
const START_POLL_INTERVAL_MS = 250;
const IS_WINDOWS = process.platform === "win32";
const apps = Object.keys(configuration.ports);
const portBase = process.env.XPRITE_DEV_PORT_BASE;
let ports = configuration.ports;
if (portBase !== undefined) {
  const base = Number(portBase);
  if (!Number.isInteger(base) || base < 1024 || base + apps.length - 1 > 65535)
    throw new Error("XPRITE_DEV_PORT_BASE must be an integer from 1024 to 65532.");
  ports = Object.fromEntries(apps.map((app, index) => [app, base + index]));
}
const children = new Set();
let httpsProxy = null;
let stopping = false;

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  httpsProxy?.close();
  httpsProxy = null;
  for (const child of children) {
    if (IS_WINDOWS) child.kill("SIGTERM");
    else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch (error) {
        if (error.code !== "ESRCH") console.error(error.message);
      }
    }
  }
}

process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));

function isListening(port) {
  return new Promise((resolveListening, reject) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.setTimeout(REQUEST_TIMEOUT_MS);
    socket.once("connect", () => {
      socket.destroy();
      resolveListening(true);
    });
    socket.once("error", (error) => {
      if (error.code === "ECONNREFUSED") resolveListening(false);
      else reject(error);
    });
    socket.once("timeout", () => {
      socket.destroy();
      reject(new Error(`Port ${port} did not respond.`));
    });
  });
}

async function assertServer(app) {
  const port = ports[app];
  const response = await fetch(`http://127.0.0.1:${port}${configuration.identityPath}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const identity = await response.json();
  if (!response.ok || identity.app !== app || identity.root !== repositoryRoot)
    throw new Error(
      `Port ${port} is occupied by a different server; it cannot be reused for ${app}.`,
    );
}

async function start(app) {
  const port = ports[app];
  if (await isListening(port)) {
    try {
      await assertServer(app);
    } catch (error) {
      throw new Error(`Cannot reuse port ${port} for ${app}: ${error.message}`);
    }
    console.log(`Reusing ${app} on port ${port}.`);
    return;
  }
  if (stopping) return;
  // Execute Vite directly through the workspace command: development does not run builds.
  const child = spawn("pnpm", ["--filter", `@xprite/${app}-app`, "exec", "vite"], {
    cwd: repositoryRoot,
    stdio: "inherit",
    detached: !IS_WINDOWS,
  });
  children.add(child);
  child.once("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.once("exit", (code) => {
    children.delete(child);
    if (!stopping) {
      console.error(`${app} stopped (exit ${code}).`);
      stop(1);
    }
  });
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  while (!stopping && Date.now() < deadline) {
    try {
      await assertServer(app);
      return;
    } catch {
      await delay(START_POLL_INTERVAL_MS);
    }
  }
  if (!stopping) throw new Error(`${app} did not start on port ${port}.`);
}

try {
  await Promise.all(Object.keys(configuration.ports).map(start));
  if (!stopping) {
    const tls = resolveDevTlsConfig(repositoryRoot);
    if (tls) {
      const httpsPort = resolveDevHttpsPort(configuration.httpsPort, ports.editor, portBase);
      try {
        httpsProxy = await startDevHttp2Proxy({
          port: httpsPort,
          targetPort: ports.editor,
          cert: tls.cert,
          key: tls.key,
          host: tls.host,
        });
      } catch (error) {
        console.warn(`HTTP/2 dev proxy skipped on port ${httpsPort}: ${error.message}`);
      }
    }
    const hosts = new Set([
      "127.0.0.1",
      ...Object.values(networkInterfaces())
        .flat()
        .filter((address) => address?.family === "IPv4" && !address.internal)
        .map((address) => address.address),
    ]);
    console.log("Unified development entry points:");
    if (httpsProxy) {
      const origin = `https://${httpsProxy.host}:${httpsProxy.port}`;
      console.log(`  ${origin}/editor (HTTP/2)`);
      console.log(`  ${origin}/about/ (HTTP/2)`);
      console.log(`  ${origin}/tools/viewer/ (HTTP/2)`);
      console.log(`  ${origin}/components/ (HTTP/2)`);
    }
    for (const host of hosts) {
      const origin = `http://${host}:${ports.editor}`;
      console.log(`  ${origin}/editor`);
      console.log(`  ${origin}/about/`);
      console.log(`  ${origin}/compare/`);
      console.log(`  ${origin}/zh-CN/help/`);
      console.log(`  ${origin}/tools/viewer/`);
      console.log(`  ${origin}/components/`);
    }
  }
} catch (error) {
  console.error(error.message);
  stop(1);
}
