export interface OpfsRequest {
  id: number;
  operation: "read" | "write" | "remove";
  key: string;
  namespace: string;
  bytes?: ArrayBuffer;
}

export type OpfsResponse =
  | { id: number; ok: true; bytes?: ArrayBuffer }
  | { id: number; ok: false; name: string; message: string };

const OPFS_NOT_READABLE_ERROR = "NotReadableError";
const OPFS_INVALID_STATE_ERROR = "InvalidStateError";

interface SyncAccessHandle {
  getSize?(): number;
  read?(buffer: ArrayBufferView, options?: { at: number }): number;
  write(buffer: ArrayBufferView, options?: { at: number }): number;
  truncate(size: number): void;
  flush(): void;
  close(): void;
}

type WritableFileHandle = FileSystemFileHandle & {
  createSyncAccessHandle?: () => Promise<SyncAccessHandle>;
};

function isTransientSnapshotReadError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("name" in error)) return false;
  const name = (error as { name?: unknown }).name;
  return name === OPFS_NOT_READABLE_ERROR || name === OPFS_INVALID_STATE_ERROR;
}

async function readSnapshotViaSyncAccessHandle(file: WritableFileHandle): Promise<ArrayBuffer> {
  const access = await file.createSyncAccessHandle!();
  try {
    if (typeof access.getSize !== "function" || typeof access.read !== "function") {
      throw new DOMException("OPFS sync access reads are unavailable", "NotSupportedError");
    }
    const size = access.getSize();
    if (!Number.isSafeInteger(size) || size < 0) {
      throw new Error("OPFS read returned an invalid file size");
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    while (offset < size) {
      const read = access.read(bytes.subarray(offset), { at: offset });
      if (!Number.isInteger(read) || read <= 0 || read > size - offset) {
        throw new Error("OPFS read made invalid progress");
      }
      offset += read;
    }
    return bytes.buffer;
  } finally {
    access.close();
  }
}

/**
 * Prefer zero-lock Blob reads on the happy path, and fall back to a dedicated-worker
 * sync access handle when WebKit fails `getFile().arrayBuffer()` with a transient
 * NotReadableError/InvalidStateError (for example during Safari file-download handoffs).
 */
export async function readSnapshot(file: WritableFileHandle): Promise<ArrayBuffer> {
  try {
    return await (await file.getFile()).arrayBuffer();
  } catch (error) {
    if (!isTransientSnapshotReadError(error) || typeof file.createSyncAccessHandle !== "function") {
      throw error;
    }
    try {
      return await readSnapshotViaSyncAccessHandle(file);
    } catch {
      throw error;
    }
  }
}

export async function writeSnapshot(file: WritableFileHandle, bytes: ArrayBuffer): Promise<void> {
  if (typeof file.createSyncAccessHandle === "function") {
    const access = await file.createSyncAccessHandle();
    try {
      const data = new Uint8Array(bytes);
      let offset = 0;
      while (offset < data.byteLength) {
        const written = access.write(data.subarray(offset), { at: offset });
        if (!Number.isInteger(written) || written <= 0 || written > data.byteLength - offset)
          throw new Error("OPFS write made invalid progress");
        offset += written;
      }
      access.truncate(data.byteLength);
      access.flush();
    } finally {
      access.close();
    }
    return;
  }
  if (typeof file.createWritable !== "function")
    throw new DOMException("OPFS writable handles are unavailable", "NotSupportedError");
  const writable = await file.createWritable();
  try {
    await writable.write(bytes);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
}

const scope = globalThis as unknown as {
  navigator: Navigator;
  onmessage: ((event: MessageEvent<OpfsRequest>) => void) | null;
  postMessage(message: OpfsResponse, transfer?: Transferable[]): void;
};

async function perform(request: OpfsRequest): Promise<ArrayBuffer | undefined> {
  if (!/^[a-zA-Z0-9_-]+$/.test(request.key)) throw new TypeError("Invalid OPFS key");
  const root = await scope.navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(encodeURIComponent(request.namespace), {
    create: true,
  });
  if (request.operation === "remove") {
    await directory.removeEntry(request.key);
    return;
  }
  if (request.operation === "read") {
    const file = await directory.getFileHandle(request.key);
    return readSnapshot(file);
  }

  let aborted = false;
  let started = false;
  let innerWrite: Promise<void> | undefined;
  const write = async () => {
    try {
      await directory.getFileHandle(request.key);
      throw new DOMException("OPFS key already exists", "InvalidModificationError");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
    }
    if (aborted) {
      throw new DOMException(
        "Promise was rejected because the browsing context is going away",
        "AbortError",
      );
    }
    const file = await directory.getFileHandle(request.key, { create: true });
    try {
      await writeSnapshot(file, request.bytes!);
    } catch (error) {
      // This key was created under the write lock. A failed partial write has
      // no owner yet and must not accumulate more disk usage on every retry.
      await directory.removeEntry(request.key).catch(() => {});
      throw error;
    }
  };
  try {
    await scope.navigator.locks.request(
      `opfs-write:${encodeURIComponent(request.namespace)}:${request.key}`,
      () => {
        started = true;
        innerWrite = write();
        void innerWrite.catch(() => {});
        return innerWrite;
      },
    );
  } catch (error) {
    if (started && innerWrite) {
      aborted = true;
      await innerWrite;
      return;
    }
    throw error;
  }
}

scope.onmessage = (event) => {
  const request = event.data;
  void perform(request).then(
    (bytes) => {
      scope.postMessage({ id: request.id, ok: true, bytes }, bytes ? [bytes] : []);
    },
    (error) => {
      scope.postMessage({
        id: request.id,
        ok: false,
        name: error instanceof Error ? error.name : "Error",
        message: error instanceof Error ? error.message : String(error),
      });
    },
  );
};
