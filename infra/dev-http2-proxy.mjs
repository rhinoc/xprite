import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import http2 from "node:http2";
import net from "node:net";
import { resolve } from "node:path";

const TAILSCALE_TIMEOUT_MS = 10_000;
const CERT_REFRESH_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const UPSTREAM_MAX_SOCKETS = 256;
const UPSTREAM_MAX_FREE_SOCKETS = 64;
const DEFAULT_HTTPS_PORT_OFFSET = 270;
const HTTP2_FORBIDDEN_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-connection",
  "transfer-encoding",
  "upgrade",
  "http2-settings",
]);
const SELF_SIGNED_DAYS = "30";

function sanitizeHostForFilename(host) {
  return host.replace(/[^a-z0-9.-]/gi, "_");
}

function readTailscaleCertDomain() {
  try {
    const raw = execFileSync("tailscale", ["status", "--json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: TAILSCALE_TIMEOUT_MS,
    });
    const parsed = JSON.parse(raw);
    const domain = parsed?.CertDomains?.[0];
    return typeof domain === "string" && domain.length > 0 ? domain.replace(/\.$/, "") : null;
  } catch {
    return null;
  }
}

function isCertFresh(certPath, keyPath) {
  if (!existsSync(certPath) || !existsSync(keyPath)) return false;
  try {
    const certStat = statSync(certPath);
    const keyStat = statSync(keyPath);
    if (certStat.size === 0 || keyStat.size === 0) return false;
    return Date.now() - certStat.mtimeMs < CERT_REFRESH_AGE_MS;
  } catch {
    return false;
  }
}

function ensureTailscaleCert(repositoryRoot, domain) {
  const dir = resolve(repositoryRoot, ".tmp/dev-certs");
  mkdirSync(dir, { recursive: true });
  const base = sanitizeHostForFilename(domain);
  const certPath = resolve(dir, `${base}.crt`);
  const keyPath = resolve(dir, `${base}.key`);
  if (!isCertFresh(certPath, keyPath)) {
    try {
      execFileSync("tailscale", ["cert", "--cert-file", certPath, "--key-file", keyPath, domain], {
        stdio: ["ignore", "ignore", "pipe"],
        timeout: TAILSCALE_TIMEOUT_MS,
      });
    } catch {
      if (!existsSync(certPath) || !existsSync(keyPath)) return null;
    }
  }
  return {
    host: domain,
    cert: readFileSync(certPath),
    key: readFileSync(keyPath),
  };
}

function ensureSelfSignedCert(repositoryRoot) {
  const dir = resolve(repositoryRoot, ".tmp/dev-certs");
  mkdirSync(dir, { recursive: true });
  const certPath = resolve(dir, "localhost.crt");
  const keyPath = resolve(dir, "localhost.key");
  if (!isCertFresh(certPath, keyPath)) {
    try {
      execFileSync(
        "openssl",
        [
          "req",
          "-x509",
          "-newkey",
          "ec",
          "-pkeyopt",
          "ec_paramgen_curve:prime256v1",
          "-nodes",
          "-keyout",
          keyPath,
          "-out",
          certPath,
          "-days",
          SELF_SIGNED_DAYS,
          "-subj",
          "/CN=localhost",
          "-addext",
          "subjectAltName=DNS:localhost,IP:127.0.0.1",
        ],
        { stdio: ["ignore", "ignore", "ignore"], timeout: TAILSCALE_TIMEOUT_MS },
      );
    } catch {
      return null;
    }
  }
  return {
    host: "localhost",
    cert: readFileSync(certPath),
    key: readFileSync(keyPath),
  };
}

export function resolveDevTlsConfig(repositoryRoot) {
  if (process.env.XPRITE_DEV_HTTPS === "0") return null;
  const customCert = process.env.XPRITE_DEV_HTTPS_CERT;
  const customKey = process.env.XPRITE_DEV_HTTPS_KEY;
  if (customCert && customKey && existsSync(customCert) && existsSync(customKey)) {
    return {
      host: process.env.XPRITE_DEV_HTTPS_HOST || "localhost",
      cert: readFileSync(customCert),
      key: readFileSync(customKey),
    };
  }
  const tailscaleDomain = readTailscaleCertDomain();
  if (tailscaleDomain) {
    const config = ensureTailscaleCert(repositoryRoot, tailscaleDomain);
    if (config) return config;
  }
  if (process.env.XPRITE_DEV_HTTPS === "1") return ensureSelfSignedCert(repositoryRoot);
  return null;
}

export function resolveDevHttpsPort(configuredPort, editorPort, portBase) {
  const explicit = process.env.XPRITE_DEV_HTTPS_PORT;
  if (explicit !== undefined) {
    const parsed = Number(explicit);
    if (Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535) return parsed;
  }
  if (portBase !== undefined) return editorPort + DEFAULT_HTTPS_PORT_OFFSET;
  return configuredPort;
}

function buildUpstreamHeaders(req, targetPort) {
  const headers = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (name.startsWith(":") || value === undefined) continue;
    const lower = name.toLowerCase();
    if (lower === "connection" || lower === "keep-alive" || lower === "upgrade") continue;
    headers[lower] = value;
  }
  const originalHost = req.headers[":authority"] || req.headers.host;
  headers.host = `127.0.0.1:${targetPort}`;
  if (originalHost) headers["x-forwarded-host"] = String(originalHost);
  headers["x-forwarded-proto"] = "https";
  return headers;
}

function filterResponseHeaders(upstreamHeaders, isHttp2) {
  const headers = {};
  for (const [name, value] of Object.entries(upstreamHeaders)) {
    if (value === undefined) continue;
    const lower = name.toLowerCase();
    if (isHttp2 && HTTP2_FORBIDDEN_RESPONSE_HEADERS.has(lower)) continue;
    headers[lower] = value;
  }
  return headers;
}

export async function startDevHttp2Proxy({ port, targetPort, cert, key, host }) {
  const agent = new http.Agent({
    keepAlive: true,
    maxSockets: UPSTREAM_MAX_SOCKETS,
    maxFreeSockets: UPSTREAM_MAX_FREE_SOCKETS,
  });

  const server = http2.createSecureServer({ key, cert, allowHTTP1: true }, (req, res) => {
    const isHttp2 = req.httpVersionMajor >= 2;
    const upstreamReq = http.request(
      {
        hostname: "127.0.0.1",
        port: targetPort,
        method: req.method,
        path: req.url,
        headers: buildUpstreamHeaders(req, targetPort),
        agent,
      },
      (upstreamRes) => {
        if (res.destroyed || res.writableEnded) {
          upstreamRes.resume();
          return;
        }
        res.writeHead(
          upstreamRes.statusCode ?? 502,
          filterResponseHeaders(upstreamRes.headers, isHttp2),
        );
        upstreamRes.pipe(res);
      },
    );

    upstreamReq.on("error", () => {
      if (!res.headersSent && !res.destroyed) {
        res.writeHead(502, { "content-type": "text/plain" });
        res.end("Upstream development server is unavailable.");
      } else if (!res.destroyed) {
        res.destroy();
      }
    });

    req.on("aborted", () => upstreamReq.destroy());
    res.on("close", () => {
      if (!res.writableEnded) upstreamReq.destroy();
    });

    if (req.method === "GET" || req.method === "HEAD") {
      upstreamReq.end();
    } else {
      req.pipe(upstreamReq);
    }
  });

  // Forward WebSocket upgrades (Vite HMR) over HTTP/1.1 to the upstream Vite server.
  server.on("upgrade", (req, socket, head) => {
    const upstream = net.connect(targetPort, "127.0.0.1", () => {
      const headerLines = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        const name = req.rawHeaders[i];
        const value = req.rawHeaders[i + 1];
        if (name.toLowerCase() === "host") {
          headerLines.push(`Host: 127.0.0.1:${targetPort}`);
        } else {
          headerLines.push(`${name}: ${value}`);
        }
      }
      upstream.write(
        `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${headerLines.join("\r\n")}\r\n\r\n`,
      );
      if (head?.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    const cleanup = () => {
      upstream.destroy();
      socket.destroy();
    };
    upstream.on("error", cleanup);
    socket.on("error", cleanup);
  });

  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, "0.0.0.0", () => {
      server.off("error", rejectListen);
      resolveListen();
    });
  });

  return {
    host,
    port,
    close() {
      agent.destroy();
      server.close();
    },
  };
}
