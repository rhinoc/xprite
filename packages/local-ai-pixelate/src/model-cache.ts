const CACHE_PREFIX = "xprite-local-ai-models";
const MIN_VALID_MODEL_BYTES = 1024 * 1024;

async function openModelCache(modelVersion: string): Promise<Cache | null> {
  if (typeof caches === "undefined") return null;
  try {
    return await caches.open(`${CACHE_PREFIX}-${modelVersion}`);
  } catch {
    return null;
  }
}

export async function fetchModelBytesWithCache(options: {
  url: string;
  modelVersion: string;
  expectedBytes: number;
  minValidBytes?: number;
  onBytes?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<Uint8Array> {
  const {
    url,
    modelVersion,
    expectedBytes,
    minValidBytes = MIN_VALID_MODEL_BYTES,
    onBytes,
    signal,
  } = options;
  const cache = await openModelCache(modelVersion);

  if (cache) {
    try {
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        const buffer = await cached.arrayBuffer();
        if (buffer.byteLength >= minValidBytes) {
          onBytes?.(buffer.byteLength, buffer.byteLength);
          return new Uint8Array(buffer);
        }
      }
    } catch {
      // Ignore cache read failures and fetch fresh bytes.
    }
  }

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Failed to download AI model (${response.status}): ${url}`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/html")) {
    throw new Error(
      `AI model server returned HTML instead of ONNX binary (${url}). Check model host configuration.`,
    );
  }

  const headerLength = Number(response.headers.get("content-length") ?? 0);
  const totalBytes = headerLength > 0 ? headerLength : expectedBytes;

  let bytes: Uint8Array;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onBytes?.(loaded, Math.max(totalBytes, loaded));
      }
    }
    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    const buffer = await response.arrayBuffer();
    bytes = new Uint8Array(buffer);
    onBytes?.(bytes.byteLength, bytes.byteLength);
  }

  if (bytes.byteLength < minValidBytes) {
    throw new Error(`Downloaded AI model is unexpectedly small (${bytes.byteLength} bytes).`);
  }

  if (cache) {
    try {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await cache.put(
        url,
        new Response(copy, {
          status: 200,
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Length": String(bytes.byteLength),
          },
        }),
      );
    } catch {
      // Quota or private-browsing storage failure should never block inference.
    }
  }

  return bytes;
}
