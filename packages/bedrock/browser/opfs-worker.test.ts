import assert from "node:assert/strict";

import { afterEach, describe, it, vi } from "vitest";

import type { OpfsRequest, OpfsResponse } from "$/opfs-worker";

afterEach(() => vi.unstubAllGlobals());

describe("OPFS failed-write cleanup", () => {
  it("removes a newly created partial payload but never removes an existing key on collision", async () => {
    const keys = new Set<string>(["existing"]);
    const removed: string[] = [];
    let fail = true;
    let closed = 0;
    const directory = {
      async getFileHandle(key: string, options?: { create: boolean }) {
        if (!keys.has(key) && !options?.create) throw new DOMException("Missing", "NotFoundError");
        keys.add(key);
        return {
          async createSyncAccessHandle() {
            return {
              write(bytes: Uint8Array) {
                if (fail) throw new DOMException("Full", "QuotaExceededError");
                return bytes.length;
              },
              truncate() {},
              flush() {},
              close() {
                closed++;
              },
            };
          },
        };
      },
      async removeEntry(key: string) {
        removed.push(key);
        keys.delete(key);
      },
    };
    vi.stubGlobal("navigator", {
      storage: {
        async getDirectory() {
          return {
            async getDirectoryHandle() {
              return directory;
            },
          };
        },
      },
      locks: { request: async (_name: string, operation: () => Promise<void>) => operation() },
    });
    vi.stubGlobal("onmessage", undefined);
    vi.stubGlobal("postMessage", undefined);
    await import("$/opfs-worker");
    const scope = globalThis as unknown as {
      onmessage(event: { data: OpfsRequest }): void;
      postMessage(message: OpfsResponse): void;
    };
    const write = (key: string) =>
      new Promise<OpfsResponse>((resolve) => {
        scope.postMessage = resolve;
        scope.onmessage({
          data: {
            id: 1,
            operation: "write",
            key,
            namespace: "test",
            bytes: new Uint8Array([1, 2]).buffer,
          },
        });
      });
    const failed = await write("new");
    assert.equal(failed.ok, false);
    if (!failed.ok) assert.equal(failed.name, "QuotaExceededError");
    assert.equal(keys.has("new"), false);
    assert.equal(closed, 1);
    assert.deepEqual(removed, ["new"]);
    const collision = await write("existing");
    assert.equal(collision.ok, false);
    assert.equal(keys.has("existing"), true);
    assert.deepEqual(removed, ["new"]);
    fail = false;
    assert.equal((await write("new")).ok, true);
    assert.equal(keys.has("new"), true);
  });
});

describe("OPFS snapshot read fallback", () => {
  it("uses getFile().arrayBuffer() without opening a sync handle on healthy reads", async () => {
    const { readSnapshot } = await import("$/opfs-worker");
    const createSyncAccessHandle = vi.fn();
    const handle = {
      async getFile() {
        return {
          async arrayBuffer() {
            return new Uint8Array([4, 5, 6]).buffer;
          },
        };
      },
      createSyncAccessHandle,
    } as unknown as Parameters<typeof readSnapshot>[0];

    const bytes = await readSnapshot(handle);
    assert.deepEqual([...new Uint8Array(bytes)], [4, 5, 6]);
    assert.equal(createSyncAccessHandle.mock.calls.length, 0);
  });

  it("falls back to createSyncAccessHandle when getFile or arrayBuffer fails transiently", async () => {
    const { readSnapshot } = await import("$/opfs-worker");
    const payload = new Uint8Array([10, 20, 30, 40, 50]);
    for (const [errorName, failStage] of [
      ["NotReadableError", "arrayBuffer"],
      ["InvalidStateError", "arrayBuffer"],
      ["NotReadableError", "getFile"],
    ] as const) {
      let closed = 0;
      const readOffsets: number[] = [];
      const handle = {
        async getFile() {
          if (failStage === "getFile") {
            throw new DOMException("The I/O read operation failed.", errorName);
          }
          return {
            async arrayBuffer() {
              throw new DOMException("The I/O read operation failed.", errorName);
            },
          };
        },
        async createSyncAccessHandle() {
          return {
            getSize: () => payload.byteLength,
            read(buffer: ArrayBufferView, options?: { at: number }) {
              const offset = options?.at ?? 0;
              readOffsets.push(offset);
              const chunkLen = Math.min(2, payload.byteLength - offset);
              const target = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
              target.set(payload.subarray(offset, offset + chunkLen), 0);
              return chunkLen;
            },
            write: () => 0,
            truncate() {},
            flush() {},
            close() {
              closed++;
            },
          };
        },
      } as unknown as Parameters<typeof readSnapshot>[0];

      const bytes = await readSnapshot(handle);
      assert.deepEqual([...new Uint8Array(bytes)], [...payload]);
      assert.deepEqual(readOffsets, [0, 2, 4]);
      assert.equal(closed, 1);
    }
  });

  it("handles zero-byte files via sync access fallback and closes the handle", async () => {
    const { readSnapshot } = await import("$/opfs-worker");
    let closed = 0;
    const handle = {
      async getFile() {
        return {
          async arrayBuffer() {
            throw new DOMException("The I/O read operation failed.", "NotReadableError");
          },
        };
      },
      async createSyncAccessHandle() {
        return {
          getSize: () => 0,
          read: () => 0,
          write: () => 0,
          truncate() {},
          flush() {},
          close() {
            closed++;
          },
        };
      },
    } as unknown as Parameters<typeof readSnapshot>[0];

    const bytes = await readSnapshot(handle);
    assert.equal(bytes.byteLength, 0);
    assert.equal(closed, 1);
  });

  it("does not fall back for non-transient errors such as NotFoundError", async () => {
    const { readSnapshot } = await import("$/opfs-worker");
    const createSyncAccessHandle = vi.fn();
    const handle = {
      async getFile() {
        throw new DOMException("Missing", "NotFoundError");
      },
      createSyncAccessHandle,
    } as unknown as Parameters<typeof readSnapshot>[0];

    await assert.rejects(
      readSnapshot(handle),
      (error) => error instanceof DOMException && error.name === "NotFoundError",
    );
    assert.equal(createSyncAccessHandle.mock.calls.length, 0);
  });

  it("rethrows the original transient error when sync fallback fails or is locked", async () => {
    const { readSnapshot } = await import("$/opfs-worker");
    const original = new DOMException("The I/O read operation failed.", "NotReadableError");
    const lockedHandle = {
      async getFile() {
        return {
          async arrayBuffer() {
            throw original;
          },
        };
      },
      async createSyncAccessHandle() {
        throw new DOMException("Locked", "NoModificationAllowedError");
      },
    } as unknown as Parameters<typeof readSnapshot>[0];

    await assert.rejects(readSnapshot(lockedHandle), (error) => error === original);

    let closed = 0;
    const stalledHandle = {
      async getFile() {
        return {
          async arrayBuffer() {
            throw original;
          },
        };
      },
      async createSyncAccessHandle() {
        return {
          getSize: () => 4,
          read: () => 0,
          write: () => 0,
          truncate() {},
          flush() {},
          close() {
            closed++;
          },
        };
      },
    } as unknown as Parameters<typeof readSnapshot>[0];

    await assert.rejects(readSnapshot(stalledHandle), (error) => error === original);
    assert.equal(closed, 1);
  });
});
